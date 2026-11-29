import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { Card, Stage } from '../content/schema.ts';
import { KIND_OF_TYPE, STAGES } from '../content/constants.ts';
import { cardById, cards, lines, rules, traitById, traits } from '../content/data.ts';
import type { PipEvent, PipEventInput } from '../engine/events.ts';
import { questCards, researchState } from '../engine/research.ts';
import { cardSize, scheduleContext } from '../engine/schedule.ts';
import { pickLine, situationFor, type Moment, type Spoken } from '../engine/lines.ts';
import { chooseShown, computePip, pendingReveals, stageIndex, traitLook, type PipState, type Reveal } from '../engine/pip.ts';
import { pickNextCard } from '../engine/picker.ts';
import { shuffled, type Rng } from '../engine/rng.ts';
import { computeStats, sessionState as baseSessionState, xpForEvent } from '../engine/stats.ts';
import type { BirdStage } from '../sprites/bird.ts';
import type { ShownTrait } from '../sprites/compose.ts';
import { appendEvent } from '../storage/eventLog.ts';
import { saveSettings, type Settings } from '../storage/settings.ts';
import { BottomRow } from './BottomRow.tsx';
import { CardPanel, type Answer, type Outcome } from './CardPanel.tsx';
import type { ExamPanelProps } from './ExamPanel.tsx';
import { OfferPanel } from './OfferPanel.tsx';
import type { QuestLog } from './QuestForm.tsx';
import type { ResearchProps } from './Research.tsx';
import { pixelBurst, sounds } from './fx.ts';
import { Header } from './Header.tsx';
import type { JournalProps } from './Journal.tsx';
import { RevealPanel } from './RevealPanel.tsx';
import { Scene, type Feed, type Growth, type Reaction } from './Scene.tsx';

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
  /** Long cards start as an offer; this is true once the user takes it (or for any other card). */
  accepted: boolean;
}

const config = { rules, traits };

/** Long cards and research quests reset the "since last long card" count. */
const isLong = (id: string) => id.startsWith('research-') || (cardById.has(id) && cardSize(cardById.get(id)!, rules) === 'long');
const sessionState = (events: readonly PipEvent[], now: number) => baseSessionState(events, now, rules, isLong);
const JINGLE_NOTES = { common: 3, uncommon: 4, rare: 5, epic: 6, legendary: 6 } as const;

/** The stage the user has seen: the highest one whose reveal has been shown. */
function revealedStage(state: PipState, events: readonly PipEvent[]): Stage {
  let best = 0;
  for (const e of events) if (e.type === 'stage_reached') best = Math.max(best, stageIndex(e.stage));
  return STAGES[Math.min(best, stageIndex(state.stage))]!;
}

/** Traits whose reveal has been shown (plus the one being revealed), as drawn on the bird. */
function visibleTraits(state: PipState, events: readonly PipEvent[], revealing: Reveal | null): ShownTrait[] {
  const seen = new Set<string>();
  for (const e of events) if (e.type === 'trait_unlocked') seen.add(e.traitId);
  if (revealing?.kind === 'trait') seen.add(revealing.traitId);
  const shown = chooseShown(
    state.earned.filter((e) => seen.has(e.id)),
    traits,
  );
  return Object.entries(shown).flatMap(([slot, id]) => {
    const t = traitById.get(id!);
    return t ? [{ id: t.id, slot: slot as ShownTrait['slot'], look: traitLook(t, state) }] : [];
  });
}

export function App({ initialEvents, initialSettings, rng = Math.random, now = Date.now }: Props) {
  const [events, setEvents] = useState(initialEvents);
  const [settings, setSettings] = useState(initialSettings);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [revealing, setRevealing] = useState<Reveal | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [revealLine, setRevealLine] = useState<Spoken | null>(null);
  const [Journal, setJournal] = useState<ComponentType<JournalProps> | null>(null);
  const [Exam, setExam] = useState<ComponentType<ExamPanelProps> | null>(null);
  const [Research, setResearch] = useState<ComponentType<ResearchProps> | null>(null);
  const [dialog, setDialog] = useState<'journal' | 'exam' | 'research' | null>(null);
  const recentLines = useRef<string[]>([]);
  const keyCounter = useRef(0);
  const nextKey = () => ++keyCounter.current;

  const [drill, setDrill] = useState<string[]>([]);

  const deal = useCallback(
    (log: readonly PipEvent[], exclude?: ReadonlySet<string>, queue: readonly string[] = drill): Shown | null => {
      const t = now();
      const make = (card: Card, accepted: boolean): Shown => ({
        card,
        order: card.choices ? shuffled(card.choices.map((_, i) => i), rng) : [],
        shownAt: t,
        accepted,
      });
      // A weak-spot drill from the Exam focus panel comes first.
      const queued = queue.map((id) => cardById.get(id)).find((c) => c && !exclude?.has(c.id));
      if (queued) {
        const rest = queue.filter((id) => id !== queued.id);
        if (rest.length > 0 || drill.length > 0) setDrill(rest);
        return make(queued, true);
      }
      const deck = [...cards, ...questCards(researchState(log, rules), rules)];
      const card = pickNextCard({
        cards: deck,
        session: sessionState(log, t),
        priority: settings.priority,
        rules,
        rng,
        exclude,
        schedule: scheduleContext(log, cards, t, rules),
      });
      if (!card) return null;
      return make(card, cardSize(card, rules) !== 'long');
    },
    [settings.priority, rng, now, drill],
  );

  // The first card is dealt synchronously, so it is face up on first paint.
  // newtab.html#card=<id> opens with that card: handy for previewing a card and for the e2e test.
  const hashCard = () => {
    const id = typeof location !== 'undefined' ? /^#card=([a-z0-9-]+)$/.exec(location.hash)?.[1] : undefined;
    return id && cardById.has(id) ? id : null;
  };
  const [shown, setShown] = useState<Shown | null>(() => {
    const id = hashCard();
    return id ? deal(initialEvents, undefined, [id]) : deal(initialEvents);
  });
  const hashDeal = useRef(() => {});
  hashDeal.current = () => {
    const id = hashCard();
    if (!id || revealing) return;
    setAnswer(null);
    setShown(deal(events, undefined, [id]));
  };
  useEffect(() => {
    const on = () => hashDeal.current();
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  const t = now();
  const stats = useMemo(() => computeStats(events, t, rules), [events, t]);
  const session = useMemo(() => sessionState(events, t), [events, t]);
  const pip = useMemo(() => computePip(events, t, config), [events, t]);
  const stage = revealing?.kind === 'stage' ? revealing.stage : revealedStage(pip, events);
  const pending = useMemo(() => pendingReveals(pip, events), [pip, events]);
  const visible = useMemo(() => visibleTraits(pip, events, revealing), [pip, events, revealing]);

  const say = useCallback(
    (moment: Moment, state: PipState, shownStage: Stage, at: number): Spoken | null => {
      const situation = situationFor(moment, { ...state, stage: shownStage }, at, rules);
      return situation ? pickLine(lines, situation, recentLines.current, rng) : null;
    },
    [rng],
  );

  // Pip greets you when the tab opens (an egg just sits there; a napping bird says nothing).
  const [speech, setSpeech] = useState<Spoken | null>(() => {
    const state = computePip(initialEvents, t, config);
    return say('open', state, revealedStage(state, initialEvents), t);
  });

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

  /** Feedback first (same frame), saving second. Shared by every kind of card. */
  const finish = useCallback(
    (input: PipEventInput, correct: boolean, from: HTMLElement | null, extra: Partial<Answer> = {}) => {
      if (!shown) return;
      const { card } = shown;
      const at = now();
      const xp = xpForEvent({ ...input, v: 1, ts: 0 } as PipEvent, rules);
      const wasAsleep = pip.mood === 'asleep' && stage !== 'egg';
      setAnswer({ choice: -1, correct, xp, ...extra });
      setWobbleKey((k) => k + 1);
      const r = from?.getBoundingClientRect();
      const point = { x: r ? r.left + r.width / 2 : innerWidth / 2, y: r ? r.top + r.height / 2 : innerHeight / 2 };
      if (correct) {
        pixelBurst(point.x, point.y);
        setFeed({ key: nextKey(), food: card.food, from: point });
      }
      if (settings.sound) (correct ? sounds.correct : sounds.miss)();
      const moment: Moment = wasAsleep ? 'wake' : correct ? 'win' : 'miss';
      setReaction({ key: nextKey(), kind: moment === 'wake' ? 'wake' : correct ? 'win' : 'miss' });
      const log = record(input);
      const after = computePip(log, at, config);
      setSpeech(say(moment, after, revealedStage(after, log), at));
    },
    [shown, settings.sound, record, now, pip.mood, stage, say],
  );

  const answeredInput = (card: Card, correct: boolean, choice: number, extra: { attempts?: number; revealed?: boolean } = {}): PipEventInput => ({
    type: 'card_answered',
    cardId: card.id,
    skill: card.skill,
    difficulty: card.difficulty,
    correct,
    choice,
    ms: Math.max(0, now() - (shown?.shownAt ?? now())),
    ...(extra.attempts !== undefined ? { attempts: extra.attempts } : {}),
    ...(extra.revealed ? { revealed: true } : {}),
  });

  const choose = useCallback(
    (choice: number, from: HTMLElement | null) => {
      if (!shown || answer || KIND_OF_TYPE[shown.card.type] !== 'choice') return;
      const correct = choice === shown.card.answer;
      finish(answeredInput(shown.card, correct, choice), correct, from, { choice });
    },
    [shown, answer, finish],
  );

  const outcome = useCallback(
    (o: Outcome, from: HTMLElement | null) => {
      if (!shown || answer) return;
      finish(answeredInput(shown.card, o.correct, -1, o), o.correct, from, {
        typed: o.typed,
        accentNote: o.accentNote,
        revealed: o.revealed,
      });
    },
    [shown, answer, finish],
  );

  const logQuest = useCallback(
    (q: QuestLog, from: HTMLElement | null) => {
      if (!shown?.card.quest || answer) return;
      const { videoId, questionId, kind } = shown.card.quest;
      finish({ type: 'research_logged', videoId, questionId, kind, text: q.text, title: q.title, url: q.url }, true, from);
    },
    [shown, answer, finish],
  );

  const acceptOffer = useCallback(() => {
    setShown((s) => (s ? { ...s, accepted: true, shownAt: now() } : s));
  }, [now]);

  const declineOffer = useCallback(() => {
    if (!shown) return;
    const { card } = shown;
    const log = record({ type: 'offer_declined', cardId: card.id, skill: card.skill });
    setShown(deal(log, new Set([card.id])));
  }, [shown, record, deal]);

  const startReveal = useCallback(
    (reveal: Reveal, from: Stage) => {
      setRevealing(reveal);
      setAnswer(null);
      if (reveal.kind === 'stage') {
        setGrowth({ key: nextKey(), from, to: reveal.stage });
        if (settings.sound) sounds.hatch();
        const line = pickLine(lines, reveal.stage === 'hatchling' ? 'hatch' : 'grow', recentLines.current, rng);
        setRevealLine(line);
        setSpeech(line);
      } else {
        const trait = traitById.get(reveal.traitId);
        if (settings.sound) sounds.jingle(JINGLE_NOTES[trait?.rarity ?? 'common']);
        const line = pickLine(lines, 'trait', recentLines.current, rng);
        setRevealLine(line);
        setSpeech(line);
        requestAnimationFrame(() => {
          const el = document.querySelector('[data-testid="reveal"] canvas');
          const box = el?.getBoundingClientRect();
          if (box) pixelBurst(box.left + box.width / 2, box.top + box.height / 2);
        });
      }
    },
    [rng, settings.sound],
  );

  const next = useCallback(() => {
    if (pending.length > 0) {
      startReveal(pending[0]!, stage);
      return;
    }
    setAnswer(null);
    setShown(deal(events));
  }, [deal, events, pending, startReveal, stage]);

  const continueReveal = useCallback(() => {
    if (!revealing) return;
    const log = record(
      revealing.kind === 'stage'
        ? { type: 'stage_reached', stage: revealing.stage }
        : { type: 'trait_unlocked', traitId: revealing.traitId },
    );
    const after = computePip(log, now(), config);
    const rest = pendingReveals(after, log);
    const shownStage = revealing.kind === 'stage' ? revealing.stage : stage;
    if (rest.length > 0) {
      startReveal(rest[0]!, shownStage);
      return;
    }
    setRevealing(null);
    setRevealLine(null);
    setShown(deal(log));
  }, [revealing, record, now, startReveal, stage, deal]);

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

  // Dialogs are loaded on demand, after first paint.
  const openJournal = useCallback(() => {
    if (Journal) return setDialog('journal');
    void import('./Journal.tsx').then((m) => {
      setJournal(() => m.Journal);
      setDialog('journal');
    });
  }, [Journal]);
  const openExam = useCallback(() => {
    if (Exam) return setDialog('exam');
    void import('./ExamPanel.tsx').then((m) => {
      setExam(() => m.ExamPanel);
      setDialog('exam');
    });
  }, [Exam]);
  const openResearch = useCallback(() => {
    if (Research) return setDialog('research');
    void import('./Research.tsx').then((m) => {
      setResearch(() => m.Research);
      setDialog('research');
    });
  }, [Research]);

  const startDrill = useCallback(
    (ids: string[]) => {
      setDialog(null);
      if (ids.length === 0) return;
      setDrill(ids);
      // Swap the current card for the first drill card unless it's mid-answer.
      if (!answer && !revealing) setShown(deal(events, undefined, ids));
    },
    [answer, revealing, deal, events],
  );

  // Keyboard first: 1–4 answer, Enter continues, Escape skips.
  const keys = useRef({ choose, next, skip, shown, answer, revealing, continueReveal, dialog, acceptOffer, declineOffer });
  keys.current = { choose, next, skip, shown, answer, revealing, continueReveal, dialog, acceptOffer, declineOffer };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const k = keys.current;
      if (k.dialog) return; // the dialog handles its own keys
      if (k.revealing) {
        if (e.key === 'Enter' || e.key === 'Escape') {
          if (e.key === 'Enter' && (el?.tagName === 'BUTTON' || el?.tagName === 'A')) return;
          e.preventDefault();
          k.continueReveal();
        }
        return;
      }
      if (!k.shown) return;
      if (!k.shown.accepted) {
        if (e.key === 'Enter' && el?.tagName !== 'BUTTON') {
          e.preventDefault();
          k.acceptOffer();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          k.declineOffer();
        }
        return;
      }
      if (/^[1-4]$/.test(e.key) && !k.answer && k.shown.order.length > 0) {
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
  const hatchWaiting = stage === 'egg' && pip.stage !== 'egg';
  const caption = hatchWaiting
    ? "IT'S HATCHING! FINISH THIS CARD TO WATCH."
    : captions[Math.min(stats.eggCracks, captions.length - 1)]!;
  const birdStage: BirdStage = stage === 'egg' ? 'hatchling' : (stage as BirdStage);
  const revealTrait = revealing?.kind === 'trait' ? traitById.get(revealing.traitId) : undefined;

  return (
    <div class="page">
      <div class="wrap">
        <Header
          xp={stats.xp}
          level={stats.level}
          stage={stage}
          sound={settings.sound}
          onToggleSound={toggleSound}
          onOpenJournal={openJournal}
          onOpenExam={openExam}
          onOpenResearch={openResearch}
        />
        <main class="main">
          <Scene
            stage={stage}
            cracks={stats.eggCracks}
            eggCaption={caption}
            speech={speech}
            mood={pip.mood}
            traits={visible}
            foods={stats.foods}
            wobbleKey={wobbleKey}
            feed={feed}
            reaction={reaction}
            growth={growth}
            sound={settings.sound}
          />
          {revealing ? (
            <RevealPanel
              reveal={revealing}
              trait={revealTrait}
              birdStage={revealTrait ? (stage === 'egg' || stage === 'hatchling' ? 'fledgling' : birdStage) : birdStage}
              line={revealLine}
              more={Math.max(0, pending.length - (pending.some((p) => sameReveal(p, revealing)) ? 1 : 0))}
              onContinue={continueReveal}
            />
          ) : shown && !shown.accepted ? (
            <OfferPanel card={shown.card} onAccept={acceptOffer} onDecline={declineOffer} />
          ) : shown ? (
            <CardPanel
              card={shown.card}
              order={shown.order}
              answer={answer}
              combo={session.combo}
              onChoose={choose}
              onOutcome={outcome}
              onLog={logQuest}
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
      {Journal && dialog === 'journal' && <Journal state={pip} stage={stage} events={events} onClose={() => setDialog(null)} />}
      {Exam && dialog === 'exam' && <Exam events={events} now={t} onDrill={startDrill} onClose={() => setDialog(null)} />}
      {Research && dialog === 'research' && (
        <Research events={events} rng={rng} now={now} onRecord={record} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function sameReveal(a: Reveal, b: Reveal): boolean {
  return a.kind === 'stage' ? b.kind === 'stage' && a.stage === b.stage : b.kind === 'trait' && a.traitId === b.traitId;
}
