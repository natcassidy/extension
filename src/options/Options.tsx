import { useState } from 'preact/hooks';
import type { Priority, Skill } from '../content/schema.ts';
import { cards, skills } from '../content/data.ts';
import { loadEvents } from '../storage/eventLog.ts';
import { saveSettings, type Settings } from '../storage/settings.ts';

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
