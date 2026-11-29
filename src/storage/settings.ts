// Settings live in chrome.storage.local. Outside the extension (vite dev
// server, tests) they fall back to localStorage.
import type { Priority, Skill, Slot } from '../content/schema.ts';
import { SKILLS, SLOTS } from '../content/constants.ts';
import { rules } from '../content/data.ts';
import type { Wardrobe } from '../engine/pip.ts';

export interface TollSettings {
  /** Off by default. */
  enabled: boolean;
  /** Domains that show the toll, e.g. "reddit.com" (subdomains included). */
  sites: string[];
  /** Most minutes cards can bank in one day. */
  dailyCap: number;
  /** How long "skip anyway" opens a site for. */
  skipMinutes: number;
}

export type SoundPack = 'chiptune' | 'soft' | 'bubbly';
export const SOUND_PACKS: readonly SoundPack[] = ['chiptune', 'soft', 'bubbly'];
export type MotionSetting = 'system' | 'reduce' | 'full';
export type NightSetting = 'auto' | 'on' | 'off';

export interface Settings {
  priority: Record<Skill, Priority>;
  sound: boolean;
  /** Which set of blips plays. */
  soundPack: SoundPack;
  /** 0 to 100. */
  volume: number;
  /** 'system' follows prefers-reduced-motion. */
  motion: MotionSetting;
  /** The darker palette after 10 PM. */
  night: NightSetting;
  wardrobe: Wardrobe;
  toll: TollSettings;
  /** The two quick questions after the hatch have been asked. */
  onboarded: boolean;
  /** Keep a small copy in chrome.storage.sync (off by default). */
  syncBackup: boolean;
}

const KEY = 'settings';

export function defaultSettings(): Settings {
  return {
    priority: { ...rules.defaultPriority },
    sound: false,
    soundPack: 'chiptune',
    volume: 60,
    motion: 'system',
    night: 'auto',
    wardrobe: { mode: 'auto', picks: {} },
    toll: { enabled: false, sites: ['reddit.com'], dailyCap: rules.toll.defaultDailyCap, skipMinutes: rules.toll.defaultSkipMinutes },
    onboarded: false,
    syncBackup: false,
  };
}

/** A bare domain from whatever the user typed ("https://www.Reddit.com/r/x" → "reddit.com"). */
export function cleanSite(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#:].*$/, '')
    .replace(/^www\./, '');
  return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host) ? host : null;
}

const int = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback;

/** Fills in anything missing or invalid, so old saved data never breaks the page. */
export function normalizeSettings(raw: unknown): Settings {
  const base = defaultSettings();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Settings>;
  const priority = { ...base.priority };
  for (const s of SKILLS) {
    const p = r.priority?.[s];
    if (p === 'main' || p === 'steady' || p === 'treat') priority[s] = p;
  }
  const picks: Wardrobe['picks'] = {};
  const rawPicks = (r.wardrobe?.picks ?? {}) as Record<string, unknown>;
  for (const slot of SLOTS) {
    const v = rawPicks[slot];
    if (v === null || typeof v === 'string') picks[slot as Slot] = v;
  }
  const t = (r.toll ?? {}) as Partial<TollSettings>;
  const sites = Array.isArray(t.sites) ? t.sites.map((s) => (typeof s === 'string' ? cleanSite(s) : null)).filter((s): s is string => !!s) : base.toll.sites;
  return {
    priority,
    sound: typeof r.sound === 'boolean' ? r.sound : base.sound,
    soundPack: SOUND_PACKS.includes(r.soundPack as SoundPack) ? (r.soundPack as SoundPack) : base.soundPack,
    volume: int(r.volume, 0, 100, base.volume),
    motion: r.motion === 'reduce' || r.motion === 'full' ? r.motion : 'system',
    night: r.night === 'on' || r.night === 'off' ? r.night : 'auto',
    onboarded: r.onboarded === true,
    syncBackup: r.syncBackup === true,
    wardrobe: { mode: r.wardrobe?.mode === 'surprise' ? 'surprise' : 'auto', picks },
    toll: {
      enabled: t.enabled === true,
      sites: [...new Set(sites)],
      dailyCap: int(t.dailyCap, 1, 240, base.toll.dailyCap),
      skipMinutes: int(t.skipMinutes, 1, 120, base.toll.skipMinutes),
    },
  };
}

const hasChromeStorage = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;

export async function loadSettings(): Promise<Settings> {
  if (hasChromeStorage()) {
    const got = await chrome.storage.local.get(KEY);
    return normalizeSettings(got[KEY]);
  }
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return defaultSettings();
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [KEY]: settings });
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: settings just won't persist.
  }
}

// ---------- Saved-data version (see migrate.ts) ----------

const VERSION_KEY = 'dataVersion';

export async function loadDataVersion(): Promise<number> {
  try {
    if (hasChromeStorage()) {
      const got = await chrome.storage.local.get(VERSION_KEY);
      return typeof got[VERSION_KEY] === 'number' ? got[VERSION_KEY] : 0;
    }
    return Number(localStorage.getItem(VERSION_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export async function saveDataVersion(v: number): Promise<void> {
  try {
    if (hasChromeStorage()) await chrome.storage.local.set({ [VERSION_KEY]: v });
    else localStorage.setItem(VERSION_KEY, String(v));
  } catch {
    // Not saved: the upgrade runs again next time, and it is safe to repeat.
  }
}
