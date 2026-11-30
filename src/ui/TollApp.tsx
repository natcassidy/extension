// The toll: a listed site was opened, so Pip shows one quick card first.
// Finishing it banks minutes; "go" spends them. "Skip anyway" is always on
// screen and lets you straight through. Banked minutes are a reward, not a fee.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Card } from '../content/schema.ts';
import { KIND_OF_TYPE } from '../content/constants.ts';
import { cards, pipConfig, rules } from '../content/data.ts';
import type { PipEvent, PipEventInput } from '../engine/events.ts';
import { minuteBank } from '../engine/game.ts';
import { computePip } from '../engine/pip.ts';
import { pickNextCard } from '../engine/picker.ts';
import { shuffled } from '../engine/rng.ts';
import { cardSize, scheduleContext } from '../engine/schedule.ts';
import { sessionState } from '../engine/stats.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { pipLayers } from '../sprites/compose.ts';
import { appendEvent } from '../storage/eventLog.ts';
import type { Settings } from '../storage/settings.ts';
import { grantPass, siteOf } from '../toll/rules.ts';
import { CardPanel, type Answer, type Outcome } from './CardPanel.tsx';
import { pixelBurst, sounds } from './fx.ts';
import { pipLook } from './look.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface Props {
  initialEvents: PipEvent[];
  settings: Settings;
  /** The page the user was heading to. */
  target: string;
}

/** Only quick cards at the toll: nothing that needs a code runner or a form. */
const tollDeck = cards.filter((c) => cardSize(c, rules) === 'tiny' && ['choice', 'typed', 'craft', 'line', 'sort'].includes(KIND_OF_TYPE[c.type]));

export function TollApp({ initialEvents, settings, target }: Props) {
  const [events, setEvents] = useState(initialEvents);
  const eventsRef = useRef(initialEvents);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [going, setGoing] = useState(false);
  /** One card first: the banked minutes unlock once a card is answered on this visit. */
  const [paid, setPaid] = useState(false);
  const toll = settings.toll;
  const site = siteOf(target, toll.sites) ?? toll.sites[0] ?? 'the site';
  const safeTarget = /^https?:\/\//.test(target) ? target : `https://${site}/`;

  const record = useCallback((input: PipEventInput): PipEvent[] => {
    const ts = Date.now();
    const next = [...eventsRef.current, { ...input, v: 1, ts } as PipEvent];
    eventsRef.current = next;
    setEvents(next);
    appendEvent(input, ts).catch((err) => console.warn('Pip: could not save event', err));
    return next;
  }, []);

  const deal = useCallback((log: readonly PipEvent[], exclude?: ReadonlySet<string>) => {
    const t = Date.now();
    const session = sessionState(log, t, rules);
    // The toll starts easy: a fresh warm-up, whatever happened before.
    const card = pickNextCard({
      cards: tollDeck,
      session: { ...session, target: Math.min(session.target, 2), lastWasWin: false },
      priority: settings.priority,
      rules,
      rng: Math.random,
      exclude,
      schedule: scheduleContext(log, cards, t, rules),
    });
    return card ? { card, order: card.choices ? shuffled(card.choices.map((_, i) => i), Math.random) : [], shownAt: t } : null;
  }, [settings.priority]);

  const [shown, setShown] = useState(() => deal(initialEvents));

  useEffect(() => {
    record({ type: 'toll_shown', site });
  }, []);

  const bank = useMemo(() => minuteBank(events, Date.now(), rules, toll.dailyCap), [events, toll.dailyCap]);
  const pip = useMemo(() => computePip(events, Date.now(), pipConfig), [events]);
  const look = useMemo(() => pipLook(pip, events, settings.wardrobe, Date.now()), [pip, events, settings.wardrobe]);
  const bird: BirdStage | null = pip.stage === 'egg' ? null : (pip.stage as BirdStage);

  const finish = (card: Card, correct: boolean, choice: number, from: HTMLElement | null, extra: Partial<Answer> = {}) => {
    const before = minuteBank(eventsRef.current, Date.now(), rules, toll.dailyCap).balance;
    const log = record({
      type: 'card_answered',
      cardId: card.id,
      skill: card.skill,
      difficulty: card.difficulty,
      correct,
      choice,
      ms: Math.max(0, Date.now() - (shown?.shownAt ?? Date.now())),
      cardType: card.type,
      seconds: card.seconds,
      at: 'toll',
    });
    const after = minuteBank(log, Date.now(), rules, toll.dailyCap).balance;
    if (correct && from) {
      const r = from.getBoundingClientRect();
      pixelBurst(r.left + r.width / 2, r.top + r.height / 2);
    }
    if (settings.sound) (correct ? sounds.correct : sounds.miss)();
    setAnswer({ choice: -1, correct, xp: after - before, ...extra });
    setPaid(true);
  };

  const go = async (minutes: number, kind: 'pass' | 'skip') => {
    if (going) return;
    setGoing(true);
    record(kind === 'pass' ? { type: 'toll_passed', site, minutes } : { type: 'toll_skipped', site, minutes });
    try {
      await grantPass(toll.sites, minutes);
    } catch (err) {
      console.warn('Pip: could not open the site', err);
    }
    location.replace(safeTarget);
  };

  const another = () => {
    setAnswer(null);
    setShown(deal(eventsRef.current, shown ? new Set([shown.card.id]) : undefined));
  };

  // Enter goes on after answering; Escape is "skip anyway".
  const keys = useRef({ answer, another, go, bank, toll });
  keys.current = { answer, another, go, bank, toll };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        void keys.current.go(keys.current.toll.skipMinutes, 'skip');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const choose = (choice: number, from: HTMLElement | null) => {
    if (!shown || answer) return;
    finish(shown.card, choice === shown.card.answer, choice, from, { choice });
  };
  const outcome = (o: Outcome, from: HTMLElement | null) => {
    if (!shown || answer) return;
    finish(shown.card, o.correct, o.choice ?? -1, from, {
      ...(o.choice !== undefined ? { choice: o.choice } : {}),
      typed: o.typed,
      accentNote: o.accentNote,
      sorted: o.sorted,
    });
  };

  // Number keys answer choice cards.
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!shown || answer || shown.order.length === 0 || !/^[1-4]$/.test(e.key)) return;
      const el = e.target as HTMLElement | null;
      if (el && el.tagName === 'INPUT') return;
      const original = shown.order[Number(e.key) - 1];
      if (original === undefined) return;
      e.preventDefault();
      chooseRef.current(original, document.querySelector(`[data-testid="choice-${e.key}"]`));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shown, answer]);

  return (
    <div class="page toll-page">
      <div class="wrap">
        <header class="header toll-head">
          <div class="brand">
            <h1 class="logo">PIP</h1>
            <p class="toll-kicker" data-testid="toll-site">
              {site} is next. One quick card first?
            </p>
          </div>
          {bird && (
            <PixelSprite
              layers={pipLayers({ stage: bird, traits: look.traits, species: look.species, palette: look.palette, pose: { eyes: 'happy', beakOpen: false } })}
              w={32}
              h={32}
              scale={3}
              label="Pip"
            />
          )}
          <a
            href={safeTarget}
            class="tool skip-anyway"
            data-testid="skip-anyway"
            onClick={(e) => {
              e.preventDefault();
              void go(toll.skipMinutes, 'skip');
            }}
          >
            SKIP ANYWAY ▸
          </a>
        </header>

        <main class="main toll-main">
          {shown ? (
            <CardPanel
              card={shown.card}
              order={shown.order}
              answer={answer}
              combo={0}
              onChoose={choose}
              onOutcome={outcome}
              onLog={() => {}}
              onNext={another}
              onSkip={another}
            />
          ) : (
            <section class="panel card-panel">
              <div class="card-body">
                <h2 class="prompt">No quick cards found.</h2>
              </div>
            </section>
          )}
          <section class="panel toll-bank" aria-label="Minute bank" data-testid="toll-bank">
            <h2 class="label">Minute bank</h2>
            <p class="bank-number" data-testid="bank-balance">
              {bank.balance} <span>min</span>
            </p>
            <p class="muted">
              Each card banks {rules.toll.tinyMinutes} minute ({rules.toll.longerMinutes} for longer ones), up to {toll.dailyCap} a day.
            </p>
            {answer && (
              <p class="toast" data-testid="bank-toast">
                +{answer.xp} MIN BANKED
              </p>
            )}
            <button type="button" class="btn go" disabled={!paid || bank.balance <= 0 || going} onClick={() => void go(bank.balance, 'pass')} data-testid="toll-go">
              {paid ? `OPEN ${site.toUpperCase()} · ${bank.balance} MIN` : 'ANSWER THE CARD TO OPEN'}
            </button>
            <a class="btn back-to-pip" href="newtab.html" data-testid="toll-back">
              STAY WITH PIP
            </a>
          </section>
        </main>
        <p class="muted toll-note">
          The toll only looks at the sites you list in Settings, and never reads them. When the minutes run out, the next fresh visit shows a card again.
        </p>
      </div>
    </div>
  );
}
