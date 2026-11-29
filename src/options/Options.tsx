import { useState } from 'preact/hooks';
import type { Priority, Skill } from '../content/schema.ts';
import { cards, skills } from '../content/data.ts';
import { loadEvents } from '../storage/eventLog.ts';
import { cleanSite, saveSettings, type Settings, type TollSettings } from '../storage/settings.ts';

/** Sites with a host permission in the manifest; others are asked for when added. */
const BUILT_IN = ['reddit.com'];
const originsFor = (site: string) => [`*://*.${site}/*`];

async function askForSite(site: string): Promise<boolean> {
  if (BUILT_IN.includes(site) || typeof chrome === 'undefined' || !chrome.permissions) return true;
  try {
    return await chrome.permissions.request({ origins: originsFor(site) });
  } catch {
    return false;
  }
}

const LEVELS: { id: Priority; label: string; hint: string }[] = [
  { id: 'main', label: 'Main', hint: 'most cards' },
  { id: 'steady', label: 'Steady', hint: 'a regular share' },
  { id: 'treat', label: 'Treat', hint: 'now and then' },
];

export function Options({ initial }: { initial: Settings }) {
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState('');

  const update = (next: Settings) => {
    setSettings(next);
    void saveSettings(next).then(() => setStatus('Saved.'));
  };

  const setPriority = (skill: Skill, p: Priority) => update({ ...settings, priority: { ...settings.priority, [skill]: p } });

  const exportData = async () => {
    const events = await loadEvents();
    const data = { app: 'pip', format: 1, exportedAt: new Date().toISOString(), settings, events };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `pip-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Exported ${events.length} events.`);
  };

  const cardCount = (s: Skill) => cards.filter((c) => c.skill === s).length;
  const [newSite, setNewSite] = useState('');
  const setToll = (patch: Partial<TollSettings>) => update({ ...settings, toll: { ...settings.toll, ...patch } });
  const addSite = async (e: Event) => {
    e.preventDefault();
    const site = cleanSite(newSite);
    if (!site) return setStatus('That doesn’t look like a domain. Try something like reddit.com.');
    if (settings.toll.sites.includes(site)) return setStatus(`${site} is already on the list.`);
    if (!(await askForSite(site))) return setStatus(`Chrome didn’t allow ${site}, so it wasn’t added.`);
    setNewSite('');
    setToll({ sites: [...settings.toll.sites, site] });
  };
  const removeSite = (site: string) => {
    setToll({ sites: settings.toll.sites.filter((s) => s !== site) });
    if (!BUILT_IN.includes(site) && typeof chrome !== 'undefined') void chrome.permissions?.remove({ origins: originsFor(site) });
  };

  return (
    <div class="page">
      <div class="wrap settings">
        <header class="header">
          <div class="brand">
            <h1 class="logo">PIP · SETTINGS</h1>
          </div>
          <div class="tools">
            <a class="tool" href="newtab.html">
              BACK TO PIP
            </a>
          </div>
        </header>

        <section class="panel settings-panel" aria-labelledby="dial">
          <h2 id="dial" class="label">Priority dial</h2>
          <p>How often each skill turns up. Pip still starts every session with an easy card.</p>
          <div class="dial">
            {skills.map((s) => {
              const n = cardCount(s.id);
              return (
                <fieldset key={s.id} class="dial-row">
                  <legend>
                    {s.label}
                    <span class="muted"> · {n > 0 ? `${n} cards` : 'cards arrive in a later stage'}</span>
                  </legend>
                  <div class="dial-options">
                    {LEVELS.map((l) => (
                      <label key={l.id} class={`dial-option ${settings.priority[s.id] === l.id ? 'on' : ''}`}>
                        <input
                          type="radio"
                          name={`priority-${s.id}`}
                          value={l.id}
                          checked={settings.priority[s.id] === l.id}
                          onChange={() => setPriority(s.id, l.id)}
                        />
                        <span class="label">{l.label}</span>
                        <span class="muted">{l.hint}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </section>

        <section class="panel settings-panel" aria-labelledby="sound">
          <h2 id="sound" class="label">Sound</h2>
          <label class="check">
            <input
              type="checkbox"
              checked={settings.sound}
              onChange={(e) => update({ ...settings, sound: (e.target as HTMLInputElement).checked })}
            />
            Chiptune blips on answers (off by default)
          </label>
        </section>

        <section class="panel settings-panel" aria-labelledby="toll">
          <h2 id="toll" class="label">The toll</h2>
          <p>
            When it’s on, opening a listed site shows one quick card first. Each card banks minutes; spend them to go through. A{' '}
            <strong>skip anyway</strong> link is always there and costs nothing. Pip only reacts to these domains and never reads the pages.
          </p>
          <label class="check">
            <input type="checkbox" checked={settings.toll.enabled} onChange={(e) => setToll({ enabled: (e.target as HTMLInputElement).checked })} data-testid="toll-enabled" />
            Show a card before the sites below (off by default)
          </label>
          <ul class="site-list">
            {settings.toll.sites.map((site) => (
              <li key={site}>
                <span>{site}</span>
                <button type="button" class="btn" onClick={() => removeSite(site)} aria-label={`Remove ${site}`}>
                  REMOVE
                </button>
              </li>
            ))}
            {settings.toll.sites.length === 0 && <li class="muted">No sites listed.</li>}
          </ul>
          <form class="site-add" onSubmit={(e) => void addSite(e)}>
            <label for="new-site">Add a site</label>
            <input id="new-site" type="text" placeholder="e.g. youtube.com" value={newSite} onInput={(e) => setNewSite((e.target as HTMLInputElement).value)} />
            <button type="submit" class="btn">
              ADD
            </button>
          </form>
          <div class="number-row">
            <label>
              Most minutes cards can bank in a day{' '}
              <input type="number" min={1} max={240} value={settings.toll.dailyCap} onChange={(e) => setToll({ dailyCap: Number((e.target as HTMLInputElement).value) || 1 })} />
            </label>
            <label>
              “Skip anyway” opens the site for{' '}
              <input type="number" min={1} max={120} value={settings.toll.skipMinutes} onChange={(e) => setToll({ skipMinutes: Number((e.target as HTMLInputElement).value) || 1 })} /> minutes
            </label>
          </div>
        </section>

        <section class="panel settings-panel" aria-labelledby="data">
          <h2 id="data" class="label">Your data</h2>
          <p>Everything stays on this device. Nothing is sent anywhere. Export a copy any time.</p>
          <div>
            <button type="button" class="btn go" onClick={() => void exportData()}>
              EXPORT JSON
            </button>
          </div>
        </section>

        <p class="status" role="status">
          {status}
        </p>
      </div>
    </div>
  );
}
