import { useEffect, useState } from 'preact/hooks';
import type { Priority, Skill } from '../content/schema.ts';
import { cards, skills } from '../content/data.ts';
import { loadEvents, replaceAllEvents } from '../storage/eventLog.ts';
import { clearSyncBackup, makeExport, parseImport, readBackupMeta, readSyncBackup, writeSyncBackup, type BackupMeta } from '../storage/backup.ts';
import { setSoundOptions, sounds } from '../ui/fx.ts';
import { askForSite, releaseSite } from '../toll/permissions.ts';
import { SOUND_PACKS, cleanSite, saveSettings, type MotionSetting, type NightSetting, type Settings, type SoundPack, type TollSettings } from '../storage/settings.ts';


const PACK_LABEL: Record<SoundPack, { name: string; hint: string }> = {
  chiptune: { name: 'Chiptune', hint: 'bright square-wave blips' },
  soft: { name: 'Soft', hint: 'low, gentle tones' },
  bubbly: { name: 'Bubbly', hint: 'rising pops' },
};
const NIGHT_OPTIONS: { id: NightSetting; label: string; hint: string }[] = [
  { id: 'auto', label: 'Automatic', hint: 'from 10 PM until morning' },
  { id: 'on', label: 'Always', hint: 'dark all day' },
  { id: 'off', label: 'Never', hint: 'always the day palette' },
];
const MOTION_OPTIONS: { id: MotionSetting; label: string; hint: string }[] = [
  { id: 'system', label: 'Follow my system', hint: 'uses your reduced-motion setting' },
  { id: 'reduce', label: 'Reduce', hint: 'no bobbing, shaking or flying food' },
  { id: 'full', label: 'Full', hint: 'every animation' },
];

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
    const data = makeExport(events, settings);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `pip-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Exported ${events.length} events.`);
  };

  const importData = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const parsed = parseImport(await file.text());
      const when = parsed.exportedAt ? ` from ${new Date(parsed.exportedAt).toLocaleDateString()}` : '';
      const ok = confirm(
        `Replace everything on this device with the ${parsed.events.length} events${when}? ` +
          'Pip on this device will become the Pip in the file. Export first if you want to keep a copy of the current one.',
      );
      if (!ok) return setStatus('Import cancelled. Nothing changed.');
      await replaceAllEvents(parsed.events);
      setSettings(parsed.settings);
      await saveSettings(parsed.settings);
      setStatus(`Imported ${parsed.events.length} events${parsed.dropped ? ` (${parsed.dropped} unreadable records skipped)` : ''}. Open a new tab to see Pip.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'That file couldn’t be imported.');
    }
  };

  const [backup, setBackup] = useState<BackupMeta | null>(null);
  const hasSync = typeof chrome !== 'undefined' && !!chrome.storage?.sync;
  useEffect(() => {
    if (hasSync) void readBackupMeta().then(setBackup).catch(() => setBackup(null));
  }, []);
  const backUpNow = async () => {
    try {
      const meta = await writeSyncBackup(await loadEvents(), settings);
      setBackup(meta);
      setStatus(`Backed up ${meta.kept} of ${meta.total} events to Chrome sync (${Math.round(meta.bytes / 1024)} kB).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'The backup didn’t work.');
    }
  };
  const setSyncBackup = async (on: boolean) => {
    update({ ...settings, syncBackup: on });
    if (on) await backUpNow();
    else {
      await clearSyncBackup().catch(() => {});
      setBackup(null);
      setStatus('Sync backup is off, and the copy in Chrome sync was removed.');
    }
  };
  const restore = async () => {
    try {
      const b = await readSyncBackup();
      const ok = confirm(
        `Restore the backup from ${new Date(b.meta.at).toLocaleString()} (${b.meta.kept} events)? ` +
          'It replaces everything on this device. Traits, stages and your own cards come back; older card history may be shorter.',
      );
      if (!ok) return setStatus('Restore cancelled. Nothing changed.');
      await replaceAllEvents(b.events);
      setSettings({ ...b.settings, syncBackup: true });
      await saveSettings({ ...b.settings, syncBackup: true });
      setStatus(`Restored ${b.events.length} events. Open a new tab to see Pip.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'The restore didn’t work.');
    }
  };

  const preview = (pack: SoundPack, volume: number) => {
    setSoundOptions(pack, volume / 100);
    sounds.correct();
    window.setTimeout(sounds.jingle, 300);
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
    releaseSite(site);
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
                    <span class="muted"> · {n > 0 ? `${n} cards` : s.id === 'research' ? 'quests from your video questions' : 'no cards yet'}</span>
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
            Blips on answers, crunches and jingles (off by default; the SOUND button on the new tab toggles it too)
          </label>
          <fieldset class="dial-row">
            <legend>Sound pack</legend>
            <div class="dial-options">
              {SOUND_PACKS.map((p) => (
                <label key={p} class={`dial-option ${settings.soundPack === p ? 'on' : ''}`}>
                  <input type="radio" name="sound-pack" checked={settings.soundPack === p} onChange={() => update({ ...settings, soundPack: p })} />
                  <span class="label">{PACK_LABEL[p].name}</span>
                  <span class="muted">{PACK_LABEL[p].hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div class="number-row">
            <label>
              Volume{' '}
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={settings.volume}
                aria-valuetext={`${settings.volume} percent`}
                onChange={(e) => update({ ...settings, volume: Number((e.target as HTMLInputElement).value) })}
              />{' '}
              {settings.volume}%
            </label>
            <button type="button" class="btn" onClick={() => preview(settings.soundPack, settings.volume)}>
              PLAY A SAMPLE
            </button>
          </div>
        </section>

        <section class="panel settings-panel" aria-labelledby="look">
          <h2 id="look" class="label">Look and motion</h2>
          <fieldset class="dial-row">
            <legend>Night mode: a darker palette</legend>
            <div class="dial-options">
              {NIGHT_OPTIONS.map((o) => (
                <label key={o.id} class={`dial-option ${settings.night === o.id ? 'on' : ''}`}>
                  <input type="radio" name="night" checked={settings.night === o.id} onChange={() => update({ ...settings, night: o.id })} />
                  <span class="label">{o.label}</span>
                  <span class="muted">{o.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset class="dial-row">
            <legend>Motion</legend>
            <div class="dial-options">
              {MOTION_OPTIONS.map((o) => (
                <label key={o.id} class={`dial-option ${settings.motion === o.id ? 'on' : ''}`}>
                  <input type="radio" name="motion" checked={settings.motion === o.id} onChange={() => update({ ...settings, motion: o.id })} data-testid={`motion-${o.id}`} />
                  <span class="label">{o.label}</span>
                  <span class="muted">{o.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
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
          <p>Everything stays on this device unless you turn on the sync backup below. Export a copy any time.</p>
          <div class="number-row">
            <button type="button" class="btn go" onClick={() => void exportData()}>
              EXPORT JSON
            </button>
            <label class="btn file-btn">
              IMPORT JSON
              <input type="file" accept="application/json,.json" class="sr-only" onChange={(e) => void importData(e)} data-testid="import-file" />
            </label>
          </div>
          <p class="muted">Importing replaces everything on this device with the file’s Pip. You’ll be asked first.</p>
          {hasSync && (
            <>
              <label class="check">
                <input type="checkbox" checked={settings.syncBackup} onChange={(e) => void setSyncBackup((e.target as HTMLInputElement).checked)} />
                Keep a small backup in Chrome sync (off by default)
              </label>
              <p class="muted">
                Chrome sync holds about 100 kB, and Google stores it with your Chrome profile. The backup keeps Pip’s traits, stages, your own cards and research
                notes, plus as much recent card history as fits. It updates at most twice a day.
                {backup && ` Last backup: ${new Date(backup.at).toLocaleString()}, ${backup.kept} of ${backup.total} events.`}
              </p>
              <div class="number-row">
                <button type="button" class="btn" onClick={() => void backUpNow()} disabled={!settings.syncBackup}>
                  BACK UP NOW
                </button>
                <button type="button" class="btn" onClick={() => void restore()} disabled={!backup}>
                  RESTORE FROM BACKUP
                </button>
              </div>
            </>
          )}
        </section>

        <p class="status" role="status">
          {status}
        </p>
      </div>
    </div>
  );
}
