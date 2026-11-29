// Export, import and the small chrome.storage.sync backup.
//
// chrome.storage.sync holds about 100 kB in all and 8 kB per item, so the
// backup is gzipped, base64'd and split into items. It always keeps the
// events that can't be recomputed (revealed traits, stages, moults, loot,
// your own cards, research notes, raid wins...) and as much card history as
// fits, newest first. The full JSON export is the real backup.
import type { PipEvent } from '../engine/events.ts';
import { migrateEvents } from './migrate.ts';
import { normalizeSettings, type Settings } from './settings.ts';

export const EXPORT_FORMAT = 1;

export interface ExportFile {
  app: 'pip';
  format: number;
  exportedAt: string;
  settings: Settings;
  events: PipEvent[];
}

export function makeExport(events: readonly PipEvent[], settings: Settings, now: number = Date.now()): ExportFile {
  return { app: 'pip', format: EXPORT_FORMAT, exportedAt: new Date(now).toISOString(), settings, events: events.map(stripId) };
}

export interface ParsedImport {
  events: PipEvent[];
  settings: Settings;
  /** Records that couldn't be used. */
  dropped: number;
  exportedAt: string | null;
}

/** Reads an export file's text. Throws an Error with a plain message when it isn't one. */
export function parseImport(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t JSON. Pick a file made by EXPORT JSON.');
  }
  const d = data as Partial<ExportFile> | null;
  if (!d || typeof d !== 'object' || d.app !== 'pip' || !Array.isArray(d.events)) {
    throw new Error('That file doesn’t look like a Pip export.');
  }
  if (typeof d.format === 'number' && d.format > EXPORT_FORMAT) {
    throw new Error('That export comes from a newer version of Pip. Update Pip first.');
  }
  const { events, dropped } = migrateEvents(d.events);
  return { events, settings: normalizeSettings(d.settings), dropped, exportedAt: typeof d.exportedAt === 'string' ? d.exportedAt : null };
}

function stripId(e: PipEvent): PipEvent {
  const { id: _id, ...rest } = e;
  return rest as PipEvent;
}

// ---------- Sync backup ----------

/** Events that can't be recomputed from card answers. Always kept. */
const KEEPSAKES = new Set<PipEvent['type']>([
  'trait_unlocked',
  'stage_reached',
  'species_revealed',
  'loot_found',
  'exam_passed',
  'research_video_added',
  'research_question_added',
  'research_logged',
  'research_video_done',
  'card_made',
  'card_removed',
  'raid_won',
  'advent_opened',
  'feature_unlocked',
  'boss_finished',
  'life_win_logged',
]);

export const SYNC_PREFIX = 'pipBackup:';
const META_KEY = `${SYNC_PREFIX}meta`;
/** Leave headroom under the 102,400-byte quota for settings and other keys. */
export const SYNC_BUDGET = 90_000;
/** Under the 8,192-byte item limit, counting the key and JSON quotes. */
const CHUNK = 7_900;

export interface BackupMeta {
  v: 1;
  at: number;
  chunks: number;
  /** Events in the backup, and in the log when it was made. */
  kept: number;
  total: number;
  bytes: number;
}

async function gzip(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function gunzip(b64: string): Promise<string> {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/** Packs a backup into sync items that fit `budget` bytes in total. */
export async function packBackup(events: readonly PipEvent[], settings: Settings, now: number, budget = SYNC_BUDGET): Promise<{ items: Record<string, unknown>; meta: BackupMeta }> {
  const keep = events.filter((e) => KEEPSAKES.has(e.type));
  const rest = events.filter((e) => !KEEPSAKES.has(e.type));
  const build = async (n: number) => {
    const chosen = [...keep, ...rest.slice(rest.length - n)].sort((a, b) => a.ts - b.ts).map(stripId);
    const packed = await gzip(JSON.stringify({ settings, events: chosen }));
    return { packed, kept: chosen.length };
  };
  // Most recent card history that fits: binary search on how many to keep.
  let best = await build(0);
  if (best.packed.length > budget) throw new Error('Too much to back up in Chrome sync. Use EXPORT JSON instead.');
  let lo = 0;
  let hi = rest.length;
  const all = await build(hi);
  if (all.packed.length <= budget) best = all;
  else {
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      const tryIt = await build(mid);
      if (tryIt.packed.length <= budget) {
        lo = mid;
        best = tryIt;
      } else hi = mid;
    }
  }
  const items: Record<string, unknown> = {};
  const chunks = Math.ceil(best.packed.length / CHUNK);
  for (let i = 0; i < chunks; i++) items[`${SYNC_PREFIX}${i}`] = best.packed.slice(i * CHUNK, (i + 1) * CHUNK);
  const meta: BackupMeta = { v: 1, at: now, chunks, kept: best.kept, total: events.length, bytes: best.packed.length };
  items[META_KEY] = meta;
  return { items, meta };
}

export async function unpackBackup(items: Record<string, unknown>): Promise<{ meta: BackupMeta; events: PipEvent[]; settings: Settings }> {
  const meta = items[META_KEY] as BackupMeta | undefined;
  if (!meta || meta.v !== 1 || typeof meta.chunks !== 'number') throw new Error('No backup found in Chrome sync.');
  let packed = '';
  for (let i = 0; i < meta.chunks; i++) {
    const part = items[`${SYNC_PREFIX}${i}`];
    if (typeof part !== 'string') throw new Error('The backup in Chrome sync is incomplete. Try again after Chrome finishes syncing.');
    packed += part;
  }
  const data = JSON.parse(await gunzip(packed)) as { settings?: unknown; events?: unknown[] };
  return { meta, events: migrateEvents(data.events ?? []).events, settings: normalizeSettings(data.settings) };
}

const sync = () => (typeof chrome !== 'undefined' ? chrome.storage?.sync : undefined);

export async function readBackupMeta(): Promise<BackupMeta | null> {
  const area = sync();
  if (!area) return null;
  const got = await area.get(META_KEY);
  return (got[META_KEY] as BackupMeta | undefined) ?? null;
}

/** Writes the backup and removes leftover chunks from a bigger, older one. */
export async function writeSyncBackup(events: readonly PipEvent[], settings: Settings, now: number = Date.now()): Promise<BackupMeta> {
  const area = sync();
  if (!area) throw new Error('Chrome sync isn’t available here.');
  const { items, meta } = await packBackup(events, settings, now);
  const old = await area.get(null);
  const stale = Object.keys(old).filter((k) => k.startsWith(SYNC_PREFIX) && !(k in items));
  await area.set(items);
  if (stale.length > 0) await area.remove(stale);
  return meta;
}

export async function readSyncBackup(): Promise<{ meta: BackupMeta; events: PipEvent[]; settings: Settings }> {
  const area = sync();
  if (!area) throw new Error('Chrome sync isn’t available here.');
  return unpackBackup(await area.get(null));
}

export async function clearSyncBackup(): Promise<void> {
  const area = sync();
  if (!area) return;
  const old = await area.get(null);
  const keys = Object.keys(old).filter((k) => k.startsWith(SYNC_PREFIX));
  if (keys.length > 0) await area.remove(keys);
}

/** The new tab backs up at most this often. */
export const BACKUP_EVERY_MS = 12 * 3_600_000;

export function backupDue(meta: BackupMeta | null, now: number): boolean {
  return !meta || now - meta.at >= BACKUP_EVERY_MS;
}
