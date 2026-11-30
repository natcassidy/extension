import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { BossInfo, Card, LifeWin, Stage } from '../content/schema.ts';
import { KIND_OF_TYPE, STAGES } from '../content/constants.ts';
import { bossById, bosses, cardById, cards, dailyQuestPool, exam, lines, pipConfig, raids, rules, skills, traitById, traits, unlocks, voiceLines } from '../content/data.ts';
import type { PipEvent, PipEventInput, UserCard } from '../engine/events.ts';
import { unreadLetter, type Letter } from '../engine/letter.ts';
import { freshReveals, revealEvent } from '../engine/moments.ts';
import { adventState, isNightMode, raidState } from '../engine/seasonal.ts';
import { lockedTypes, nextUnlock, openUnlocks, screenOpen } from '../engine/unlocks.ts';
import { userCards } from '../engine/userCards.ts';
import { activeBoss, bossResult, dailyQuests, isoWeek, minuteBank, offerableBosses, pickBossCards } from '../engine/game.ts';
import { dayKey } from '../engine/habits.ts';
import { questCards, researchState } from '../engine/research.ts';
import { cardSize, scheduleContext } from '../engine/schedule.ts';
import { openingExtra, pickLine, pickVoiced, situationFor, type Moment, type Spoken } from '../engine/lines.ts';
import { computePip, pendingReveals, stageIndex, type PipState, type Reveal, type Wardrobe as WardrobeSettings } from '../engine/pip.ts';
import { pickNextCard } from '../engine/picker.ts';
import { shuffled, type Rng } from '../engine/rng.ts';
import { comboMultiplier, computeStats, sessionState as baseSessionState } from '../engine/stats.ts';
import type { BirdStage } from '../sprites/bird.ts';
import { appendEvent } from '../storage/eventLog.ts';
import { saveSettings, type Settings } from '../storage/settings.ts';
import { BossOffer, BossResult, type BossOutcome } from './BossPanels.tsx';
import { BottomRow } from './BottomRow.tsx';
import { CardPanel, type Answer, type Outcome } from './CardPanel.tsx';
import type { ExamPanelProps } from './ExamPanel.tsx';
import { OfferPanel } from './OfferPanel.tsx';
import type { QuestLog } from './QuestForm.tsx';
import type { ResearchProps } from './Research.tsx';
import { pixelBurst, setSoundOptions, sounds } from './fx.ts';
import type { AdventProps } from './AdventCalendar.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { KeysDialog } from './KeysDialog.tsx';
import { Onboarding, type OnboardingResult } from './Onboarding.tsx';
import { SceneExtras } from './SceneExtras.tsx';
import type { TeachProps } from './Teach.tsx';
import { Header } from './Header.tsx';
import type { JournalProps } from './Journal.tsx';
import { LifeWins } from './LifeWins.tsx';
import { pipLook } from './look.ts';
import { closest, nextText } from './progress.ts';
import { QuestPanel } from './QuestPanel.tsx';
import { RevealPanel } from './RevealPanel.tsx';
import { Scene, type Feed, type Growth, type Reaction } from './Scene.tsx';
import type { WardrobeProps } from './Wardrobe.tsx';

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
  /** Dealt as a rare card. */
  rare: boolean;
  /** Part of this boss run. */
  boss?: string;
  /** A gift-wrapped advent card: answering it opens this door. */
  advent?: { door: number; cost: number };
  /** Think first: a choice card's options stay hidden until the user asks (never on a session's first card or in a boss run). */
  thinking: boolean;
}

/** Long cards and research quests reset the "since last long card" count. */
const isLong = (id: string) => id.startsWith('research-') || (cardById.has(id) && cardSize(cardById.get(id)!, rules) === 'long');
const sessionState = (events: readonly PipEvent[], now: number) => baseSessionState(events, now, rules, isLong);
const momentConfig = { rules, raids, unlocks };

/** Every reveal waiting: growth, traits, moults, loot, then unlocks and raid wins. */
function revealsFor(log: readonly PipEvent[], at: number): Reveal[] {
  const state = computePip(log, at, pipConfig);
  const level = computeStats(log, at, rules).level.level;
  return [...pendingReveals(state, log, { now: at, rules, traits }), ...freshReveals(log, at, state, level, momentConfig)];
}

/** The built-in cards plus the user's own. */
function deckLookup(log: readonly PipEvent[]): Map<string, Card> {
  const mine = userCards(log);
  if (mine.length === 0) return cardById;
  return new Map([...cardById, ...mine.map((c): [string, Card] => [c.id, c])]);
}
const JINGLE_NOTES = { common: 3, uncommon: 4, rare: 5, epic: 6, legendary: 6 } as const;
const PUN_CHANCE = 0.08;
const domainWeights = Object.fromEntries(exam.domains.map((d) => [d.id, d.weight]));

/** The stage the user has seen: the highest one whose reveal has been shown. */
function revealedStage(state: PipState, events: readonly PipEvent[]): Stage {
  let best = 0;
  for (const e of events) if (e.type === 'stage_reached') best = Math.max(best, stageIndex(e.stage));
  return STAGES[Math.min(best, stageIndex(state.stage))]!;
}

/** The user's own research notes, for Scholar. */
function notesOf(events: readonly PipEvent[]): string[] {
  return events.flatMap((e) => (e.type === 'research_logged' && (e.kind === 'quote' || e.kind === 'answer') && e.text.trim() ? [e.text.trim()] : []));
}

export function App({ initialEvents, initialSettings, rng = Math.random, now = Date.now }: Props) {
  const [events, setEvents] = useState(initialEvents);
  const eventsRef = useRef(initialEvents);
  const [settings, setSettings] = useState(initialSettings);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [revealing, setRevealing] = useState<Reveal | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [revealLine, setRevealLine] = useState<Spoken | null>(null);
  const [bossOffer, setBossOffer] = useState<BossInfo | null>(null);
  const [bossOutcome, setBossOutcome] = useState<BossOutcome | null>(null);
  const [justDone, setJustDone] = useState<string[]>([]);
  const [Journal, setJournal] = useState<ComponentType<JournalProps> | null>(null);
  const [Exam, setExam] = useState<ComponentType<ExamPanelProps> | null>(null);
  const [Research, setResearch] = useState<ComponentType<ResearchProps> | null>(null);
  const [Wardrobe, setWardrobe] = useState<ComponentType<WardrobeProps> | null>(null);
  const [Advent, setAdvent] = useState<ComponentType<AdventProps> | null>(null);
  const [LetterView, setLetterView] = useState<ComponentType<{ letter: Letter; onClose: () => void }> | null>(null);
  const [Teach, setTeach] = useState<ComponentType<TeachProps> | null>(null);
  const [dialog, setDialog] = useState<'journal' | 'exam' | 'research' | 'wardrobe' | 'advent' | 'letter' | 'teach' | 'keys' | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [openedLetter, setOpenedLetter] = useState<Letter | null>(null);
  const [raidHit, setRaidHit] = useState(0);
  const [announce, setAnnounce] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const [, setTick] = useState(0);
  const recentLines = useRef<string[]>([]);
  const keyCounter = useRef(0);
  const nextKey = () => ++keyCounter.current;

  const [drill, setDrill] = useState<string[]>([]);

  const deal = useCallback(
    (log: readonly PipEvent[], exclude?: ReadonlySet<string>, queue: readonly string[] = drill): Shown | null => {
      const t = now();
      const make = (card: Card, accepted: boolean, extra: Partial<Shown> = {}): Shown => ({
        card,
        order: card.choices ? shuffled(card.choices.map((_, i) => i), rng) : [],
        shownAt: t,
        accepted,
        rare: false,
        thinking: KIND_OF_TYPE[card.type] === 'choice' && !extra.boss && sessionState(log, t).answered > 0,
        ...extra,
      });
      const lookup = deckLookup(log);
      // A boss run in progress deals its own cards, in order.
      const run = activeBoss(log, t);
      if (run) {
        const done = new Set(run.answers.map((a) => a.cardId));
        const id = run.cardIds.find((c) => !done.has(c) && lookup.has(c));
        if (id) return make(lookup.get(id)!, true, { boss: run.tag });
      }
      // A weak-spot drill from the Exam focus panel comes next.
      const queued = queue.map((id) => lookup.get(id)).find((c) => c && !exclude?.has(c.id));
      if (queued) {
        const rest = queue.filter((id) => id !== queued.id);
        if (rest.length > 0 || drill.length > 0) setDrill(rest);
        return make(queued, true);
      }
      // Gradual unlocks: only card types opened by Pip's level (or found before).
      const locked = lockedTypes(openUnlocks(computeStats(log, t, rules).level.level, log, unlocks), unlocks);
      const all = [...lookup.values()];
      const full = [...all, ...questCards(researchState(log, rules), rules)];
      const open = full.filter((c) => !locked.has(c.type));
      const pick = (deck: Card[]) =>
        pickNextCard({
          cards: deck,
          session: sessionState(log, t),
          priority: settings.priority,
          rules,
          rng,
          exclude,
          schedule: scheduleContext(log, all, t, rules),
        });
      const card = pick(open) ?? pick(full);
      if (!card) return null;
      const kind = KIND_OF_TYPE[card.type];
      const rare = (kind === 'choice' || kind === 'typed' || kind === 'craft' || kind === 'line' || kind === 'sort') && rng() < rules.loot.rareCard;
      return make(card, cardSize(card, rules) !== 'long', { rare });
    },
    [settings.priority, rng, now, drill],
  );

  // The first card is dealt synchronously, so it is face up on first paint.
  // newtab.html#card=<id> opens with that card: handy for previewing a card and for the e2e test.
  const hashCard = (log: readonly PipEvent[]) => {
    const id = typeof location !== 'undefined' ? /^#card=([a-z0-9-]+)$/.exec(location.hash)?.[1] : undefined;
    return id && deckLookup(log).has(id) ? id : null;
  };
  const [shown, setShown] = useState<Shown | null>(() => {
    const id = hashCard(initialEvents);
    return id ? deal(initialEvents, undefined, [id]) : deal(initialEvents);
  });
  const hashDeal = useRef(() => {});
  hashDeal.current = () => {
    const id = hashCard(events);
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
  const pip = useMemo(() => computePip(events, t, pipConfig), [events, t]);
  const stage = revealing?.kind === 'stage' ? revealing.stage : revealedStage(pip, events);
  const pending = useMemo(
    () => [...pendingReveals(pip, events, { now: t, rules, traits }), ...freshReveals(events, t, pip, stats.level.level, momentConfig)],
    [pip, events, t, stats.level.level],
  );
  const opened = useMemo(() => openUnlocks(stats.level.level, events, unlocks), [stats.level.level, events]);
  const raid = useMemo(() => (stageIndex(stage) >= stageIndex('fledgling') ? raidState(events, t, rules, raids, pip.stageAt.fledgling) : null), [events, t, stage, pip.stageAt.fledgling]);
  const advent = useMemo(() => adventState(events, t, rules), [events, t]);
  const look = useMemo(() => pipLook(pip, events, settings.wardrobe, t, revealing), [pip, events, settings.wardrobe, t, revealing]);
  const quests = useMemo(() => dailyQuests(events, t, dailyQuestPool, rules), [events, t]);
  const run = useMemo(() => activeBoss(events, t), [events, t]);
  const nearest = useMemo(() => closest(pip, 1)[0], [pip]);
  const nearestText = nearest && stageIndex(stage) >= stageIndex(rules.traitsFromStage) ? nextText(nearest.trait, nearest.progress) : null;
  const letter = useMemo(
    () => (stage === 'egg' ? null : unreadLetter(events, t, { pip: pipConfig, skills, raids, nearest: nearestText })),
    [events, t, stage, nearestText],
  );

  const say = useCallback(
    (moment: Moment, state: PipState, shownStage: Stage, at: number, log: readonly PipEvent[]): Spoken | null => {
      const s = { ...state, stage: shownStage };
      const voice = pipLook(state, log, settings.wardrobe, at).voice;
      if (moment === 'open') {
        const extra = openingExtra(s, lines, { notes: notesOf(log), punChance: PUN_CHANCE }, recentLines.current, rng);
        if (extra) return extra;
      }
      const situation = situationFor(moment, s, at, rules);
      return situation ? pickVoiced(lines, voiceLines, voice, situation, recentLines.current, rng) : null;
    },
    [rng, settings.wardrobe],
  );

  // Pip greets you when the tab opens (an egg just sits there; a napping bird says nothing).
  const [speech, setSpeech] = useState<Spoken | null>(() => {
    const state = computePip(initialEvents, t, pipConfig);
    return say('open', state, revealedStage(state, initialEvents), t, initialEvents);
  });

  /** Saves events in order and returns the new log. Safe to call more than once in a tick. */
  const record = useCallback(
    (...inputs: PipEventInput[]): PipEvent[] => {
      const ts = now();
      const added = inputs.map((input) => ({ ...input, v: 1, ts }) as PipEvent);
      const next = [...eventsRef.current, ...added];
      eventsRef.current = next;
      setEvents(next);
      for (const input of inputs) {
        appendEvent(input, ts).catch((err) => {
          console.warn('Pip: could not save event', err);
          setSaveFailed(true);
        });
      }
      return next;
    },
    [now],
  );

  /** Logs any daily quest that just reached its goal. */
  const completeQuests = useCallback(
    (log: PipEvent[]): PipEvent[] => {
      const at = now();
      const ready = dailyQuests(log, at, dailyQuestPool, rules).filter((q) => q.ready && !q.done);
      if (ready.length === 0) return log;
      if (settings.sound) sounds.jingle(3);
      setJustDone(ready.map((q) => q.info.id));
      return record(...ready.map((q): PipEventInput => ({ type: 'quest_completed', questId: q.info.id, day: dayKey(at), xp: q.info.xp })));
    },
    [now, record, settings.sound],
  );

  // A quest finished elsewhere (another tab, the toll page) is logged when Pip opens.
  useEffect(() => {
    completeQuests(eventsRef.current);
  }, []);

  /** Feedback first (same frame), saving second. Shared by every kind of card. */
  const finish = useCallback(
    (input: PipEventInput, correct: boolean, from: HTMLElement | null, extra: Partial<Answer> = {}) => {
      if (!shown) return;
      const { card } = shown;
      const at = now();
      const wasAsleep = pip.mood === 'asleep' && stage !== 'egg';
      const before = stats.xp;
      setWobbleKey((k) => k + 1);
      const r = from?.getBoundingClientRect();
      const point = { x: r ? r.left + r.width / 2 : innerWidth / 2, y: r ? r.top + r.height / 2 : innerHeight / 2 };
      if (correct) {
        pixelBurst(point.x, point.y);
        if (shown.rare) pixelBurst(point.x, point.y);
        setFeed({ key: nextKey(), food: card.food, from: point });
      }
      if (settings.sound) (correct ? sounds.correct : sounds.miss)();
      const moment: Moment = wasAsleep ? 'wake' : correct ? 'win' : 'miss';
      setReaction({ key: nextKey(), kind: moment === 'wake' ? 'wake' : correct ? 'win' : 'miss' });
      if (correct && raid?.here && !raid.wonThisWeekend) {
        setRaidHit((k) => k + 1);
        if (settings.sound) window.setTimeout(sounds.hit, 450);
      }
      const gift: PipEventInput[] = shown.advent
        ? [{ type: 'advent_opened', year: new Date(at).getFullYear(), door: shown.advent.door, cost: shown.advent.cost, cardId: card.id, xp: rules.advent.xp }]
        : [];
      const log = record(input, ...gift);
      const after0 = computeStats(log, at, rules);
      const xp = after0.xp - before;
      setAnswer({ choice: -1, correct, xp, ...extra });
      const s0 = sessionState(log, at);
      // The card's own feedback region reads the result; this adds what happened around it.
      const hit = correct && raid?.here && !raid.wonThisWeekend ? `Hit! ${raid.raid.name} has ${Math.max(0, raid.hp - raid.damage - 1)} health left. ` : '';
      setAnnounce(`${hit}${shown.advent ? `Door ${shown.advent.door} is open. ` : ''}${s0.combo >= 2 ? `Combo ${s0.combo}.` : ''}`);
      completeQuests(log);
      const after = computePip(log, at, pipConfig);
      setSpeech(say(moment, after, revealedStage(after, log), at, log));
    },
    [shown, settings.sound, record, now, pip.mood, stage, say, stats.xp, completeQuests, raid],
  );

  const answeredInput = (card: Card, correct: boolean, choice: number, extra: { attempts?: number; revealed?: boolean } = {}): PipEventInput => ({
    type: 'card_answered',
    cardId: card.id,
    skill: card.skill,
    difficulty: card.difficulty,
    correct,
    choice,
    ms: Math.max(0, now() - (shown?.shownAt ?? now())),
    cardType: card.type,
    seconds: card.seconds,
    ...(shown?.rare ? { rare: true } : {}),
    ...(shown?.boss ? { boss: shown.boss } : {}),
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

  /** Think first: show a choice card's options. */
  const think = useCallback(() => setShown((s) => (s && s.thinking ? { ...s, thinking: false } : s)), []);

  const outcome = useCallback(
    (o: Outcome, from: HTMLElement | null) => {
      if (!shown || answer) return;
      finish(answeredInput(shown.card, o.correct, o.choice ?? -1, o), o.correct, from, {
        ...(o.choice !== undefined ? { choice: o.choice } : {}),
        typed: o.typed,
        accentNote: o.accentNote,
        revealed: o.revealed,
        sorted: o.sorted,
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
        return;
      }
      if (reveal.kind === 'species') {
        setGrowth({ key: nextKey(), from: 'songbird', to: 'adult' });
        if (settings.sound) sounds.hatch();
      }
      const rarity =
        reveal.kind === 'trait'
          ? (traitById.get(reveal.traitId)?.rarity ?? 'common')
          : reveal.kind === 'species' || reveal.kind === 'raid'
            ? 'epic'
            : reveal.kind === 'unlock'
              ? 'uncommon'
              : 'rare';
      if (settings.sound) sounds.jingle(JINGLE_NOTES[rarity]);
      const line = pickLine(lines, reveal.kind === 'species' ? 'moult' : reveal.kind === 'raid' ? 'win' : reveal.kind === 'unlock' ? 'chirp' : 'trait', recentLines.current, rng);
      setRevealLine(line);
      setSpeech(line);
      const bursts = rarity === 'legendary' ? 4 : rarity === 'epic' ? 3 : 1;
      const delay = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' ? 700 : 0;
      window.setTimeout(() => {
        const el = document.querySelector('[data-testid="reveal"] canvas');
        const box = el?.getBoundingClientRect();
        if (!box) return;
        for (let i = 0; i < bursts; i++) {
          window.setTimeout(() => pixelBurst(box.left + box.width * (0.3 + 0.2 * i), box.top + box.height / 2), i * 160);
        }
      }, delay);
    },
    [rng, settings.sound],
  );

  /** If the boss run's last card has been answered, logs the result and shows it. */
  const finishBossIfDone = useCallback((): boolean => {
    const log = eventsRef.current;
    const current = activeBoss(log, now());
    if (!current || current.answers.length < current.cardIds.filter((id) => cardById.has(id)).length) return false;
    const boss = bossById.get(current.bossId);
    if (!boss) return false;
    const r = bossResult(current, boss);
    record({ type: 'boss_finished', bossId: boss.id, week: current.week, ...r, xp: r.won ? boss.xp : 0 });
    if (settings.sound) (r.won ? () => sounds.jingle(6) : sounds.miss)();
    setAnswer(null);
    setShown(null);
    setBossOutcome({ boss, ...r });
    return true;
  }, [now, record, settings.sound]);

  const next = useCallback(() => {
    if (pending.length > 0) {
      startReveal(pending[0]!, stage);
      return;
    }
    if (finishBossIfDone()) return;
    setAnswer(null);
    const log = eventsRef.current;
    const at = now();
    const s = sessionState(log, at);
    if (!run && drill.length === 0 && s.lastWasWin && s.answered >= 3 && stage !== 'egg') {
      const offer = offerableBosses(log, at, bosses).filter((b) => settings.priority[b.skill] !== 'treat');
      if (offer.length > 0 && rng() < rules.bosses.offerChance) {
        setShown(null);
        setBossOffer(offer[Math.floor(rng() * offer.length)]!);
        return;
      }
    }
    setShown(deal(log));
  }, [deal, pending, startReveal, stage, finishBossIfDone, now, run, drill.length, settings.priority, rng]);

  const startBoss = useCallback(
    (boss: BossInfo) => {
      const at = now();
      const ids = pickBossCards(boss, cards, rng, boss.byDomain ? domainWeights : undefined);
      const week = boss.weekly ? isoWeek(at) : dayKey(at);
      const log = record({ type: 'boss_started', bossId: boss.id, week, cardIds: ids });
      setBossOffer(null);
      setAnswer(null);
      setShown(deal(log));
    },
    [now, rng, record, deal],
  );

  const declineBoss = useCallback(() => {
    if (!bossOffer) return;
    const log = record({ type: 'offer_declined', cardId: `boss-${bossOffer.id}`, skill: bossOffer.skill });
    setBossOffer(null);
    setShown(deal(log));
  }, [bossOffer, record, deal]);

  const leaveBossResult = useCallback(() => {
    setBossOutcome(null);
    const log = eventsRef.current;
    const rest = revealsFor(log, now());
    if (rest.length > 0) return startReveal(rest[0]!, stage);
    setShown(deal(log));
  }, [now, startReveal, stage, deal]);

  const continueReveal = useCallback(() => {
    if (!revealing) return;
    const log = record(revealEvent(revealing, rules));
    const rest = revealsFor(log, now());
    const shownStage = revealing.kind === 'stage' ? revealing.stage : stage;
    if (rest.length > 0) {
      startReveal(rest[0]!, shownStage);
      return;
    }
    setRevealing(null);
    setRevealLine(null);
    // Right after the hatch: two quick questions, then cards again.
    if (!settings.onboarded && log.some((e) => e.type === 'stage_reached' && e.stage === 'hatchling')) {
      setShown(null);
      setOnboarding(true);
      return;
    }
    setShown(deal(log));
  }, [revealing, record, now, startReveal, stage, deal, settings.onboarded]);

  const skip = useCallback(() => {
    if (!shown || answer) return;
    const { card } = shown;
    // In a boss run, passing on a card counts as a miss for the run (and nothing else).
    if (shown.boss) {
      record(answeredInput(card, false, -1));
      if (finishBossIfDone()) return;
      setShown(deal(eventsRef.current));
      return;
    }
    const log = record({ type: 'card_skipped', cardId: card.id, skill: card.skill, difficulty: card.difficulty });
    setShown(deal(log, new Set([card.id])));
  }, [shown, answer, record, deal, finishBossIfDone]);

  const logLifeWin = useCallback(
    (kind: LifeWin, note: string, published: boolean, from: HTMLElement | null) => {
      const at = now();
      const r = from?.getBoundingClientRect() ?? document.querySelector(`[data-berry="${kind}"]`)?.getBoundingClientRect();
      const point = { x: r ? r.left + r.width / 2 : innerWidth / 2, y: r ? r.top + r.height / 2 : innerHeight / 2 };
      pixelBurst(point.x, point.y);
      if (stage !== 'egg') setFeed({ key: nextKey(), food: 'ink', berry: kind, from: point });
      if (settings.sound) sounds.correct();
      setReaction({ key: nextKey(), kind: 'win' });
      const log = completeQuests(record({ type: 'life_win_logged', kind, ...(note ? { note } : {}), ...(published ? { published: true } : {}) }));
      const after = computePip(log, at, pipConfig);
      setSpeech(say('win', after, revealedStage(after, log), at, log));
    },
    [now, stage, settings.sound, record, completeQuests, say],
  );

  const laugh = useCallback(() => {
    record({ type: 'pun_laughed' });
    setSpeech(pickLine(lines, 'chirp', recentLines.current, rng));
    setReaction({ key: nextKey(), kind: 'win' });
  }, [record, rng]);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const updated = { ...settings, ...patch };
      setSettings(updated);
      void saveSettings(updated);
    },
    [settings],
  );
  const toggleSound = useCallback(() => updateSettings({ sound: !settings.sound }), [settings, updateSettings]);

  const finishOnboarding = useCallback(
    (r: OnboardingResult) => {
      const priority = { ...settings.priority };
      for (const k of Object.keys(priority) as (keyof typeof priority)[]) if (priority[k] === 'main' && k !== r.main) priority[k] = 'steady';
      priority[r.main] = 'main';
      updateSettings({ priority, onboarded: true, toll: { ...settings.toll, enabled: r.tollEnabled, sites: r.sites } });
      setOnboarding(false);
      setShown(deal(eventsRef.current));
    },
    [settings, updateSettings, deal],
  );

  // Night palette, motion and sound follow the settings (and the clock).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.night = isNightMode(t, rules, settings.night) ? 'on' : 'off';
    root.dataset.motion = settings.motion;
    setSoundOptions(settings.soundPack, settings.volume / 100);
  });
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // The small Chrome sync backup, when it's on: at most twice a day, after first paint.
  useEffect(() => {
    if (!settings.syncBackup) return;
    const id = window.setTimeout(() => {
      void import('../storage/backup.ts')
        .then(async (b) => {
          if (b.backupDue(await b.readBackupMeta(), Date.now())) await b.writeSyncBackup(eventsRef.current, settings);
        })
        .catch((err) => console.warn('Pip: sync backup failed', err));
    }, 3000);
    return () => clearTimeout(id);
  }, [settings.syncBackup]);
  const setWardrobeSettings = useCallback((w: WardrobeSettings) => updateSettings({ wardrobe: w }), [updateSettings]);

  // Dialogs are loaded on demand, after first paint.
  const opener = <P,>(loaded: ComponentType<P> | null, set: (c: () => ComponentType<P>) => void, name: NonNullable<typeof dialog>, load: () => Promise<ComponentType<P>>) => () => {
    if (loaded) return setDialog(name);
    void load().then((C) => {
      set(() => C);
      setDialog(name);
    });
  };
  const openJournal = opener(Journal, setJournal, 'journal', () => import('./Journal.tsx').then((m) => m.Journal));
  const openExam = opener(Exam, setExam, 'exam', () => import('./ExamPanel.tsx').then((m) => m.ExamPanel));
  const openResearch = opener(Research, setResearch, 'research', () => import('./Research.tsx').then((m) => m.Research));
  const openWardrobe = opener(Wardrobe, setWardrobe, 'wardrobe', () => import('./Wardrobe.tsx').then((m) => m.Wardrobe));
  const openAdvent = opener(Advent, setAdvent, 'advent', () => import('./AdventCalendar.tsx').then((m) => m.AdventCalendar));
  const openTeach = opener(Teach, setTeach, 'teach', () => import('./Teach.tsx').then((m) => m.Teach));
  const showLetter = opener(LetterView, setLetterView, 'letter', () => import('./LetterDialog.tsx').then((m) => m.LetterDialog));
  const openLetter = () => {
    if (!letter) return;
    setOpenedLetter(letter);
    record({ type: 'letter_read', week: letter.week });
    if (settings.sound) sounds.open();
    showLetter();
  };

  /** A door opens: its gift-wrapped card comes next (or replaces the face-up card). */
  const openDoor = useCallback(
    (door: number, cost: number) => {
      setDialog(null);
      if (revealing || run || bossOutcome || onboarding) return;
      const card = deal(eventsRef.current, shown ? new Set([shown.card.id]) : undefined);
      if (!card) return;
      if (settings.sound) sounds.open();
      setBossOffer(null);
      setAnswer(null);
      setShown({ ...card, accepted: true, rare: false, advent: { door, cost } });
    },
    [revealing, run, bossOutcome, onboarding, deal, shown, settings.sound],
  );

  const startDrill = useCallback(
    (ids: string[]) => {
      setDialog(null);
      if (ids.length === 0 || run) return;
      setDrill(ids);
      // Swap the current card for the first drill card unless it's mid-answer.
      if (!answer && !revealing && !bossOutcome) {
        setBossOffer(null);
        setShown(deal(events, undefined, ids));
      }
    },
    [answer, revealing, deal, events, run, bossOutcome],
  );

  const startPractice = useCallback(
    (bossId: string) => {
      setDialog(null);
      const boss = bossById.get(bossId);
      if (!boss || run || revealing || bossOutcome) return;
      startBoss(boss);
    },
    [run, revealing, bossOutcome, startBoss],
  );

  // Keyboard first: 1–4 answer, Enter continues, Escape skips.
  const openKeys = () => setDialog('keys');
  const keys = useRef({ choose, think, next, skip, shown, answer, revealing, continueReveal, dialog, acceptOffer, declineOffer, bossOffer, startBoss, declineBoss, bossOutcome, leaveBossResult, onboarding, openKeys });
  keys.current = { choose, think, next, skip, shown, answer, revealing, continueReveal, dialog, acceptOffer, declineOffer, bossOffer, startBoss, declineBoss, bossOutcome, leaveBossResult, onboarding, openKeys };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const k = keys.current;
      if (k.dialog || k.onboarding) return; // the dialog (or onboarding) handles its own keys
      if (e.key === '?') {
        e.preventDefault();
        k.openKeys();
        return;
      }
      const onButton = el?.tagName === 'BUTTON' || el?.tagName === 'A';
      if (k.revealing || k.bossOutcome) {
        if (e.key === 'Enter' || e.key === 'Escape') {
          if (e.key === 'Enter' && onButton) return;
          e.preventDefault();
          if (k.revealing) k.continueReveal();
          else k.leaveBossResult();
        }
        return;
      }
      if (k.bossOffer) {
        if (e.key === 'Enter' && !onButton) {
          e.preventDefault();
          k.startBoss(k.bossOffer);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          k.declineBoss();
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
      if (k.shown.thinking && !k.answer && (e.key === ' ' || e.key === 'Enter' || /^[1-4]$/.test(e.key))) {
        if (onButton && e.key === 'Enter') return; // native activation handles it
        e.preventDefault();
        k.think();
        return;
      }
      if (/^[1-4]$/.test(e.key) && !k.answer && k.shown.order.length > 0) {
        const pos = Number(e.key) - 1;
        const original = k.shown.order[pos];
        if (original === undefined) return;
        e.preventDefault();
        k.choose(original, document.querySelector(`[data-testid="choice-${pos + 1}"]`));
      } else if (e.key === 'Enter' && k.answer) {
        if (onButton) return; // native activation handles it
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
  const bossInfo = shown?.boss && run ? bossById.get(run.bossId) : undefined;
  const bank = settings.toll.enabled ? minuteBank(events, t, rules, settings.toll.dailyCap).balance : null;
  const sameReveal = (a: Reveal, b: Reveal) => JSON.stringify(a) === JSON.stringify(b);

  let panel;
  if (onboarding && !revealing) {
    panel = <Onboarding priority={settings.priority} sites={settings.toll.sites} onDone={finishOnboarding} />;
  } else if (revealing) {
    panel = (
      <RevealPanel
        reveal={revealing}
        trait={revealTrait}
        birdStage={revealTrait ? (stage === 'egg' || stage === 'hatchling' ? 'fledgling' : birdStage) : birdStage}
        species={look.species}
        palette={look.palette}
        line={revealLine}
        more={Math.max(0, pending.length - (pending.some((p) => sameReveal(p, revealing)) ? 1 : 0))}
        onContinue={continueReveal}
      />
    );
  } else if (bossOutcome) {
    panel = <BossResult result={bossOutcome} onContinue={leaveBossResult} />;
  } else if (bossOffer) {
    panel = <BossOffer boss={bossOffer} onAccept={() => startBoss(bossOffer)} onDecline={declineBoss} />;
  } else if (shown && !shown.accepted) {
    panel = <OfferPanel card={shown.card} onAccept={acceptOffer} onDecline={declineOffer} />;
  } else if (shown) {
    panel = (
      <CardPanel
        card={shown.card}
        order={shown.order}
        answer={answer}
        combo={session.combo}
        rare={shown.rare}
        gift={!!shown.advent}
        boss={
          bossInfo && run
            ? { name: bossInfo.name, index: Math.min(run.cardIds.length, run.answers.length + (answer ? 0 : 1)), total: run.cardIds.length }
            : undefined
        }
        onChoose={choose}
        onOutcome={outcome}
        onLog={logQuest}
        onNext={next}
        onSkip={skip}
        thinking={shown.thinking}
        onThink={think}
      />
    );
  } else {
    panel = (
      <section class="panel card-panel">
        <div class="card-body">
          <h2 class="prompt">No cards found. Add some under content/cards/.</h2>
        </div>
      </section>
    );
  }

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
          onOpenWardrobe={openWardrobe}
          onOpenTeach={openTeach}
          onOpenKeys={openKeys}
          screens={{
            exam: screenOpen('exam', opened, unlocks),
            research: screenOpen('research', opened, unlocks),
            wardrobe: screenOpen('wardrobe', opened, unlocks),
            teach: screenOpen('teach', opened, unlocks),
          }}
        />
        {saveFailed && (
          <p class="notice" role="alert">
            Pip can’t save right now, so answers from this tab may not be kept. Reloading the tab usually fixes it.
          </p>
        )}
        <main class="main">
          <Scene
            stage={stage}
            cracks={stats.eggCracks}
            eggCaption={caption}
            speech={speech}
            mood={pip.mood}
            traits={look.traits}
            species={look.species}
            palette={look.palette}
            nest={look.nest}
            foods={stats.foods}
            wobbleKey={wobbleKey}
            feed={feed}
            reaction={reaction}
            growth={growth}
            sound={settings.sound}
            onLaugh={laugh}
            overlay={
              <SceneExtras
                raid={raid}
                hitKey={raidHit}
                letter={!!letter}
                advent={advent.active && stage !== 'egg' ? { doorsLeft: advent.doors.filter((d) => d.available && !d.opened && d.today).length } : null}
                onLetter={openLetter}
                onAdvent={openAdvent}
                onRaid={() =>
                  raid &&
                  setSpeech({
                    text: raid.wonThisWeekend ? `We beat ${raid.raid.name}! Next weekend, another.` : `${raid.raid.name}! ${raid.hp - raid.damage} more right answers.`,
                    situation: 'chirp',
                  } as Spoken)
                }
              />
            }
          >
            <LifeWins counts={stats.berries} onLog={logLifeWin} />
          </Scene>
          <ErrorBoundary what="this card" onReset={() => setShown(deal(eventsRef.current))}>
            {panel}
          </ErrorBoundary>
        </main>
        <p class="sr-only" aria-live="polite" data-testid="announce">
          {announce}
        </p>
        <BottomRow
          today={stats.today}
          reps={stats.reps}
          target={session.target}
          max={rules.warmup.max}
          combo={session.combo}
          multiplier={comboMultiplier(session.combo + 1, rules)}
          maxMultiplier={rules.combo.maxMultiplier}
          bank={bank}
          nextUnlock={stage === 'egg' ? null : nextUnlock(stats.level.level, events, unlocks)}
        >
          <QuestPanel
            quests={quests}
            justDone={justDone}
            next={nearest && nearestText ? { name: nearest.trait.name, text: nearestText } : null}
          />
        </BottomRow>
      </div>
      {Advent && dialog === 'advent' && (
        <ErrorBoundary what="the advent calendar" onReset={() => setDialog(null)}>
          <Advent events={events} now={t} busy={!!(revealing || run || bossOutcome || onboarding || shown?.advent)} onOpen={openDoor} onClose={() => setDialog(null)} />
        </ErrorBoundary>
      )}
      {LetterView && dialog === 'letter' && openedLetter && <LetterView letter={openedLetter} onClose={() => setDialog(null)} />}
      {Teach && dialog === 'teach' && (
        <ErrorBoundary what="the card editor" onReset={() => setDialog(null)}>
          <Teach
            events={events}
            now={now}
            onSave={(card: UserCard) => record({ type: 'card_made', card })}
            onRemove={(cardId) => record({ type: 'card_removed', cardId })}
            onClose={() => setDialog(null)}
          />
        </ErrorBoundary>
      )}
      {dialog === 'keys' && <KeysDialog onClose={() => setDialog(null)} />}
      {Journal && dialog === 'journal' && (
        <Journal state={pip} stage={stage} events={events} onClose={() => setDialog(null)} onExamPassed={() => record({ type: 'exam_passed' })} />
      )}
      {Exam && dialog === 'exam' && <Exam events={events} now={t} onDrill={startDrill} onPractice={startPractice} onClose={() => setDialog(null)} />}
      {Research && dialog === 'research' && (
        <Research events={events} rng={rng} now={now} onRecord={(input) => record(input)} onClose={() => setDialog(null)} />
      )}
      {Wardrobe && dialog === 'wardrobe' && (
        <Wardrobe
          state={pip}
          events={events}
          stage={stage === 'egg' || stage === 'hatchling' ? 'fledgling' : (stage as BirdStage)}
          wardrobe={settings.wardrobe}
          now={t}
          onChange={setWardrobeSettings}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
