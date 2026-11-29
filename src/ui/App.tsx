import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { cards, rules } from '../content/data.ts';
import type { PipEvent, PipEventInput } from '../engine/events.ts';
import { pickNextCard } from '../engine/picker.ts';
import { shuffled, type Rng } from '../engine/rng.ts';
import { computeStats, sessionState, xpForEvent } from '../engine/stats.ts';
import { appendEvent } from '../storage/eventLog.ts';
import { saveSettings, type Settings } from '../storage/settings.ts';
import { BottomRow } from './BottomRow.tsx';
import { CardPanel, type Answer } from './CardPanel.tsx';
import { pixelBurst, sounds } from './fx.ts';
import { Header } from './Header.tsx';
import { Scene } from './Scene.tsx';

interface Props {
  initialEvents: PipEvent[];
  initialSettings: Settings;
  rng?: Rng;
  now?: () => number;
}

interface Shown {
  card: Card;
  order: number[];
  shownAt: number;
}

export function App({ initialEvents, initialSettings, rng = Math.random, now = Date.now }: Props) {
  const [events, setEvents] = useState(initialEvents);
  const [settings, setSettings] = useState(initialSettings);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [wobbleKey, setWobbleKey] = useState(0);

  const deal = useCallback(
    (log: readonly PipEvent[], exclude?: ReadonlySet<string>): Shown | null => {
      const t = now();
      const card = pickNextCard({
        cards,
        session: sessionState(log, t, rules),
        priority: settings.priority,
        rules,
        rng,
        exclude,
      });
      if (!card) return null;
      return { card, order: shuffled(card.choices.map((_, i) => i), rng), shownAt: t };
    },
    [settings.priority, rng, now],
  );

  // The first card is dealt synchronously, so it is face up on first paint.
  const [shown, setShown] = useState<Shown | null>(() => deal(initialEvents));

  const t = now();
  const stats = useMemo(() => computeStats(events, t, rules), [events, t]);
  const session = useMemo(() => sessionState(events, t, rules), [events, t]);

  const record = useCallback(
    (input: PipEventInput): PipEvent[] => {
      const event = { ...input, v: 1, ts: now() } as PipEvent;
      const next = [...events, event];
      setEvents(next);
      appendEvent(input, event.ts).catch((err) => console.warn('Pip: could not save event', err));
      return next;
    },
    [events, now],
  );

  const choose = useCallback(
    (choice: number, from: HTMLElement | null) => {
      if (!shown || answer) return;
      const { card } = shown;
      const correct = choice === card.answer;
      const input: PipEventInput = {
        type: 'card_answered',
        cardId: card.id,
        skill: card.skill,
        difficulty: card.difficulty,
        correct,
        choice,
        ms: Math.max(0, now() - shown.shownAt),
      };
      const xp = xpForEvent({ ...input, v: 1, ts: 0 }, rules);
      // Feedback first (same frame), saving second.
      setAnswer({ choice, correct, xp });
      setWobbleKey((k) => k + 1);
      if (correct) {
        const r = from?.getBoundingClientRect();
        pixelBurst(r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top + r.height / 2 : innerHeight / 2);
      }
      if (settings.sound) (correct ? sounds.correct : sounds.miss)();
      record(input);
    },
    [shown, answer, settings.sound, record, now],
  );

  const next = useCallback(() => {
    setAnswer(null);
    setShown(deal(events));
  }, [deal, events]);

  const skip = useCallback(() => {
    if (!shown || answer) return;
    const { card } = shown;
    const log = record({ type: 'card_skipped', cardId: card.id, skill: card.skill, difficulty: card.difficulty });
    setShown(deal(log, new Set([card.id])));
  }, [shown, answer, record, deal]);

  const toggleSound = useCallback(() => {
    const updated = { ...settings, sound: !settings.sound };
    setSettings(updated);
    void saveSettings(updated);
  }, [settings]);

  // Keyboard first: 1–4 answer, Enter continues, Escape skips.
  const keys = useRef({ choose, next, skip, shown, answer });
  keys.current = { choose, next, skip, shown, answer };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const k = keys.current;
      if (!k.shown) return;
      if (/^[1-4]$/.test(e.key) && !k.answer) {
        const pos = Number(e.key) - 1;
        const original = k.shown.order[pos];
        if (original === undefined) return;
        e.preventDefault();
        k.choose(original, document.querySelector(`[data-testid="choice-${pos + 1}"]`));
      } else if (e.key === 'Enter' && k.answer) {
        if (el?.tagName === 'BUTTON' || el?.tagName === 'A') return; // native activation handles it
        e.preventDefault();
        k.next();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (k.answer) k.next();
        else k.skip();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const captions = rules.egg.captions;
  const caption = captions[Math.min(stats.eggCracks, captions.length - 1)]!;

  return (
    <div class="page">
      <div class="wrap">
        <Header xp={stats.xp} level={stats.level} sound={settings.sound} onToggleSound={toggleSound} />
        <main class="main">
          <Scene cracks={stats.eggCracks} caption={caption} foods={stats.foods} wobbleKey={wobbleKey} />
          {shown ? (
            <CardPanel
              card={shown.card}
              order={shown.order}
              answer={answer}
              combo={session.combo}
              onChoose={choose}
              onNext={next}
              onSkip={skip}
            />
          ) : (
            <section class="panel card-panel">
              <div class="card-body">
                <h2 class="prompt">No cards found. Add some under content/cards/.</h2>
              </div>
            </section>
          )}
        </main>
        <BottomRow
          today={stats.today}
          reps={stats.reps}
          target={session.target}
          max={rules.warmup.max}
          combo={session.combo}
        />
      </div>
    </div>
  );
}
