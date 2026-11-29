import { render } from 'preact';
import './styles/base.css';
import { unlocks } from './content/data.ts';
import type { PipEvent } from './engine/events.ts';
import { isNightMode } from './engine/seasonal.ts';
import { rules } from './content/data.ts';
import { App } from './ui/App.tsx';
import { appendEvent, loadEventsWithReport } from './storage/eventLog.ts';
import { DATA_VERSION, upgrade } from './storage/migrate.ts';
import { defaultSettings, loadDataVersion, loadSettings, saveDataVersion, saveSettings, type Settings } from './storage/settings.ts';

/** Runs the saved-data upgrades once per version bump. Never blocks Pip from opening. */
async function upgradeData(events: PipEvent[], settings: Settings): Promise<{ events: PipEvent[]; settings: Settings }> {
  try {
    const from = await loadDataVersion();
    if (from >= DATA_VERSION) return { events, settings };
    const up = upgrade(from, events, unlocks);
    const added: PipEvent[] = [];
    for (const input of up.append) added.push(await appendEvent(input));
    const next = Object.keys(up.settings).length > 0 ? { ...settings, ...up.settings } : settings;
    if (next !== settings) await saveSettings(next);
    await saveDataVersion(DATA_VERSION);
    return { events: [...events, ...added], settings: next };
  } catch (err) {
    console.warn('Pip: upgrade step failed; it will try again next time', err);
    return { events, settings };
  }
}

async function start(): Promise<void> {
  const [loaded, loadedSettings] = await Promise.all([
    loadEventsWithReport().catch((err) => {
      console.warn('Pip: could not read the event log', err);
      return { events: [] as PipEvent[], dropped: 0 };
    }),
    loadSettings().catch(() => defaultSettings()),
  ]);
  if (loaded.dropped > 0) console.warn(`Pip: skipped ${loaded.dropped} saved records it couldn't read`);
  const { events, settings } = await upgradeData(loaded.events, loadedSettings);
  // Theme before first paint, so night mode doesn't flash the day palette.
  const root = document.documentElement;
  root.dataset.night = isNightMode(Date.now(), rules, settings.night) ? 'on' : 'off';
  root.dataset.motion = settings.motion;
  const app = document.getElementById('app')!;
  app.textContent = '';
  try {
    render(<App initialEvents={events} initialSettings={settings} />, app);
  } catch (err) {
    console.error('Pip: the page failed to start', err);
    app.innerHTML =
      '<section class="panel" style="margin:40px;padding:24px" role="alert"><h2>Pip tripped over something.</h2><p>Your progress is safe. Try opening a new tab. If it keeps happening, export your data from Settings.</p></section>';
  }
  performance.mark('pip-card-ready');
}

void start();
