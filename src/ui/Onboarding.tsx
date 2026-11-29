// Onboarding, right after the hatch (pillar 1: a card comes first). Two quick
// questions, each with a default, so Enter, Enter gets through.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Priority, Skill } from '../content/schema.ts';
import { skills } from '../content/data.ts';
import { cleanSite } from '../storage/settings.ts';
import { askForSite } from '../toll/permissions.ts';

export interface OnboardingResult {
  main: Skill;
  tollEnabled: boolean;
  sites: string[];
}

interface Props {
  priority: Record<Skill, Priority>;
  sites: string[];
  onDone: (r: OnboardingResult) => void;
}

export function Onboarding({ priority, sites: initialSites, onDone }: Props) {
  const firstMain = (Object.entries(priority).find(([, p]) => p === 'main')?.[0] as Skill | undefined) ?? 'aws';
  const [step, setStep] = useState<'goal' | 'toll'>('goal');
  const [main, setMain] = useState<Skill>(firstMain);
  const [sites, setSites] = useState(initialSites.length > 0 ? initialSites : ['reddit.com']);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [extra, setExtra] = useState('');
  const [note, setNote] = useState('');
  const go = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    go.current?.focus({ preventScroll: true });
  }, [step]);

  const choose = (s: Skill) => {
    setMain(s);
    setStep('toll');
  };

  // Keyboard first: 1-6 pick a goal. Attached before paint, so a quick key press is never lost.
  useLayoutEffect(() => {
    if (step !== 'goal') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      const s = skills[Number(e.key) - 1];
      if (/^[1-9]$/.test(e.key) && s) {
        e.preventDefault();
        choose(s.id);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [step]);

  const addSite = async (e: Event) => {
    e.preventDefault();
    const site = cleanSite(extra);
    if (!site) return setNote('That doesn’t look like a domain. Try something like youtube.com.');
    if (!(await askForSite(site))) return setNote(`Chrome didn’t allow ${site}.`);
    setSites((list) => (list.includes(site) ? list : [...list, site]));
    setPicked((p) => new Set(p).add(site));
    setExtra('');
    setNote('');
  };

  const toggle = (site: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(site)) n.delete(site);
      else n.add(site);
      return n;
    });

  if (step === 'goal') {
    return (
      <section class="panel card-panel onboarding" aria-labelledby="ob-title" data-testid="onboarding">
        <div class="card-bar">
          <span>HELLO! 1 OF 2</span>
          <span class="time">10 SEC</span>
        </div>
        <div class="card-body">
          <h2 id="ob-title" class="prompt">
            What should Pip feed you most?
          </h2>
          <p class="muted">The others still turn up now and then. Change it any time in Settings.</p>
          <div class="choices ob-goals">
            {skills.map((s, i) => (
              <button
                key={s.id}
                type="button"
                ref={s.id === main ? go : undefined}
                class={`choice ${s.id === main ? 'suggested' : ''}`}
                onClick={() => choose(s.id)}
                data-testid={`goal-${s.id}`}
              >
                <span class="key">{i + 1}</span>
                {s.label}
                {s.id === firstMain && <span class="muted"> · suggested</span>}
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section class="panel card-panel onboarding" aria-labelledby="ob-title2" data-testid="onboarding">
      <div class="card-bar">
        <span>HELLO! 2 OF 2</span>
        <span class="time">10 SEC</span>
      </div>
      <div class="card-body">
        <h2 id="ob-title2" class="prompt">
          Want a card before any of these sites?
        </h2>
        <p class="muted">
          Each card you answer banks a minute for them. A “skip anyway” link is always there. Off unless you tick one; Pip never reads the pages.
        </p>
        <ul class="ob-sites">
          {sites.map((site) => (
            <li key={site}>
              <label class="check">
                <input type="checkbox" checked={picked.has(site)} onChange={() => toggle(site)} data-testid={`ob-site-${site}`} /> {site}
              </label>
            </li>
          ))}
        </ul>
        <form class="site-add" onSubmit={(e) => void addSite(e)}>
          <label for="ob-new-site">Another site</label>
          <input id="ob-new-site" type="text" placeholder="e.g. youtube.com" value={extra} onInput={(e) => setExtra((e.target as HTMLInputElement).value)} />
          <button type="submit" class="btn">
            ADD
          </button>
        </form>
        {note && (
          <p class="muted" role="status">
            {note}
          </p>
        )}
      </div>
      <div class="card-body card-actions">
        <button
          type="button"
          ref={go}
          class="btn go"
          data-testid="ob-done"
          onClick={() => onDone({ main, tollEnabled: picked.size > 0, sites: picked.size > 0 ? sites.filter((s) => picked.has(s)) : sites })}
        >
          {picked.size > 0 ? 'TURN IT ON ▸' : 'NOT NOW, LET’S EAT ▸'}
        </button>
        <button type="button" class="btn" onClick={() => setStep('goal')}>
          BACK
        </button>
      </div>
    </section>
  );
}
