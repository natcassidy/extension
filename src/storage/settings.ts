// Settings live in chrome.storage.local. Outside the extension (vite dev
// server, tests) they fall back to localStorage.
import type { Priority, Skill } from '../content/schema.ts';
import { SKILLS } from '../content/constants.ts';
import { rules } from '../content/data.ts';

export interface Settings {
  priority: Record<Skill, Priority>;
  sound: boolean;
}

const KEY = 'settings';

export function defaultSettings(): Settings {
  return { priority: { ...rules.defaultPriority }, sound: false };
}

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
  return { priority, sound: typeof r.sound === 'boolean' ? r.sound : base.sound };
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
