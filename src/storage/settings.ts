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

export interface Settings {
  priority: Record<Skill, Priority>;
  sound: boolean;
  wardrobe: Wardrobe;
  toll: TollSettings;
}

const KEY = 'settings';

export function defaultSettings(): Settings {
  return {
    priority: { ...rules.defaultPriority },
    sound: false,
    wardrobe: { mode: 'auto', picks: {} },
    toll: { enabled: false, sites: ['reddit.com'], dailyCap: rules.toll.defaultDailyCap, skipMinutes: rules.toll.defaultSkipMinutes },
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
