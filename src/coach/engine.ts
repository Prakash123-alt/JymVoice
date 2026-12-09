/**
 * The Voice Gym Coach, as deterministic on-device rules (no AI, no network).
 *
 *   check-in  → safety gate → intensity
 *   profile + intensity + history + feedback → session plan (in the user's language)
 *
 * Pure functions only, so every rule is unit-testable.
 */
import { pick, type Lang } from '@/i18n';

import { DEFAULT_LINES, EXERCISES, GLIDE_WIDTHS, HISS_LADDER, type ExerciseDef, type Step } from './library';
import { BODY_SUMMARY, INTENSITY_LABEL, MSG } from './messages';
import {
  BLOCK_ORDER,
  HEALTH_FLAGS,
  type HealthFlag,
  type BlockName,
  type CheckIn,
  type CoachProfile,
  type ExerciseId,
  type FeedbackEntry,
  type HistoryEntry,
  type Intensity,
  type Level,
  type PlanBlock,
  type PlanEquipment,
  type PlannedExercise,
  type SessionPlan,
} from './types';

// ---------------------------------------------------------------------------
// Check-in → safety and intensity
// ---------------------------------------------------------------------------

/** Red flags stop the session entirely: no exercises, see a doctor. */
export function mustStop(checkIn: CheckIn): boolean {
  return checkIn.redFlags.length > 0;
}

export function intensityFor(checkIn: CheckIn): Intensity {
  let intensity: Intensity;
  if (checkIn.voiceScore <= 2 || checkIn.body === 'tense') intensity = 'GENTLE';
  else if (checkIn.voiceScore === 3) intensity = 'NORMAL';
  else intensity = 'CHALLENGE';
  // A performance later today: save the voice.
  if (checkIn.heavyUseToday && intensity === 'CHALLENGE') intensity = 'NORMAL';
  // Dizziness: no pushing at all today.
  if (checkIn.dizzy) intensity = 'GENTLE';
  return intensity;
}

// ---------------------------------------------------------------------------
// Progression (replayed from the stored yes / mostly / no answers)
// ---------------------------------------------------------------------------

export type ExerciseProgress = { level: number; easyStreak: number };

/** Sessions in a row that must feel easy and even before an exercise levels up. */
export const SESSIONS_TO_LEVEL_UP = 3;

/** Per exercise: the hiss ladder moves up after one even session; everything else after three. */
export function sessionsToLevelUp(id: ExerciseId): number {
  return EXERCISES[id].levelUpAfter ?? SESSIONS_TO_LEVEL_UP;
}

export function computeProgress(feedback: readonly FeedbackEntry[]): Map<ExerciseId, ExerciseProgress> {
  const progress = new Map<ExerciseId, ExerciseProgress>();
  const ordered = [...feedback].sort((a, b) => a.createdAt - b.createdAt);
  for (const f of ordered) {
    const p = progress.get(f.exerciseId) ?? { level: 0, easyStreak: 0 };
    if (f.answer === 'yes') {
      p.easyStreak += 1;
      if (p.easyStreak >= sessionsToLevelUp(f.exerciseId)) {
        p.level += 1;
        p.easyStreak = 0;
      }
    } else {
      p.easyStreak = 0;
    }
    progress.set(f.exerciseId, p);
  }
  return progress;
}

export function hissCount(level: number, intensity: Intensity): number {
  const rung = Math.max(0, Math.min(level, HISS_LADDER.length - 1) - (intensity === 'GENTLE' ? 1 : 0));
  return HISS_LADDER[rung] ?? HISS_LADDER[0];
}

export function glideLevel(level: number, intensity: Intensity): number {
  if (intensity === 'GENTLE') return 0; // small range on gentle days
  return Math.min(level, GLIDE_WIDTHS.length - 1);
}

// ---------------------------------------------------------------------------
// Dates and rotation
// ---------------------------------------------------------------------------

/** Days since the epoch for a YYYY-MM-DD key (calendar arithmetic, no DST issues). */
export function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

/** True in the user's first 7 days (or before their first session). */
export function isFirstWeek(history: readonly HistoryEntry[], date: string): boolean {
  if (history.length === 0) return true;
  const first = Math.min(...history.map((h) => dayNumber(h.date)));
  return dayNumber(date) - first < 7;
}

type Usage = { lastDaysAgo: number; streak: number };

/**
 * For each exercise: how many days ago it was last used, and on how many
 * consecutive days (ending yesterday, or today if already done today) it was used.
 */
export function usageFor(history: readonly HistoryEntry[], date: string): Map<ExerciseId, Usage> {
  const today = dayNumber(date);
  const daysById = new Map<ExerciseId, Set<number>>();
  for (const h of history) {
    const day = dayNumber(h.date);
    if (day > today) continue;
    for (const id of h.exerciseIds) {
      const set = daysById.get(id) ?? new Set<number>();
      set.add(day);
      daysById.set(id, set);
    }
  }
  const usage = new Map<ExerciseId, Usage>();
  for (const [id, days] of daysById) {
    let streak = days.has(today) ? 1 : 0;
    for (let d = today - 1; days.has(d); d--) streak++;
    usage.set(id, { lastDaysAgo: today - Math.max(...days), streak });
  }
  return usage;
}

/** Never use the same exercise more than this many days in a row (when there is an alternative). */
export const MAX_DAYS_IN_A_ROW = 3;

/** Small deterministic hash so ties rotate by date instead of always picking the same one. */
function tieBreak(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Time allocation
// ---------------------------------------------------------------------------

/** Minutes per block for a 10-minute session; scaled to the session length. */
export const TIME_TABLE: Record<Intensity, Record<BlockName, number>> = {
  GENTLE: { body: 2.5, breath: 3, resonance: 3, range: 0, transfer: 0.5, cool_down: 1 },
  NORMAL: { body: 1.5, breath: 3, resonance: 3, range: 1, transfer: 0.5, cool_down: 1 },
  CHALLENGE: { body: 1, breath: 3, resonance: 3, range: 2, transfer: 0.5, cool_down: 0.5 },
};

const MAX_PER_BLOCK: Record<BlockName, number> = {
  body: 2,
  breath: 3, // BR1 + up to 2
  resonance: 3,
  range: 2,
  transfer: 1,
  cool_down: 1,
};

const roundTo5 = (s: number) => Math.max(5, Math.round(s / 5) * 5);

/** Spread a block's time over the chosen exercises, respecting each one's min/max. */
export function allocate(chosen: readonly ExerciseDef[], seconds: number): number[] {
  const mins = chosen.map((e) => e.minSeconds);
  const minTotal = mins.reduce((a, b) => a + b, 0);
  if (minTotal >= seconds) {
    // Not enough time for the full minimum: shrink proportionally (never below 20 s).
    return mins.map((m) => roundTo5(Math.max(20, (m * seconds) / minTotal)));
  }
  const room = chosen.map((e) => e.maxSeconds - e.minSeconds);
  const roomTotal = room.reduce((a, b) => a + b, 0);
  const extra = Math.min(seconds - minTotal, roomTotal);
  return chosen.map((e, i) => roundTo5(e.minSeconds + (roomTotal > 0 ? (extra * (room[i] ?? 0)) / roomTotal : 0)));
}

// ---------------------------------------------------------------------------
// Session builder
// ---------------------------------------------------------------------------

export type BuildInput = {
  profile: CoachProfile;
  checkIn: CheckIn;
  history: readonly HistoryEntry[];
  feedback: readonly FeedbackEntry[];
  /** YYYY-MM-DD, local. */
  date: string;
  sessionId: string;
};

export type BuildResult = { kind: 'stop'; message: string } | { kind: 'plan'; plan: SessionPlan };

const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/**
 * Health keywords in the free-text notes (English, Hindi, Telugu). Any match
 * counts like a ticked health box: breath-hold work is switched off.
 */
const HEALTH_KEYWORDS: Record<HealthFlag, RegExp> = {
  pregnancy: /pregnan|गर्भ|గర్భ/i,
  heart: /heart|cardiac|हृदय|दिल|గుండె/i,
  blood_pressure: /blood\s*pressure|hypertension|\bb\.?p\b|ब्लड\s*प्रेशर|रक्तचाप|बीपी|రక్తపోటు|బీపీ/i,
  lung: /lung|asthma|copd|bronch|फेफड़|दमा|अस्थमा|ఊపిరితిత్తు|ఆస్తమా|ఉబ్బసం/i,
  dizziness: /dizz|vertigo|faint|चक्कर|बेहोश|తల\s*తిరుగు|కళ్ళు\s*తిరుగు/i,
};

export function healthFlagsFromNotes(notes: string): HealthFlag[] {
  return HEALTH_FLAGS.filter((f) => HEALTH_KEYWORDS[f].test(notes));
}

export function effectiveHealthFlags(profile: CoachProfile): HealthFlag[] {
  return [...new Set([...profile.healthFlags, ...healthFlagsFromNotes(profile.healthNotes)])];
}

type Ctx = {
  lang: Lang;
  intensity: Intensity;
  profile: CoachProfile;
  checkIn: CheckIn;
  hasStraw: boolean;
  hasGlass: boolean;
  healthFlags: HealthFlag[];
  usage: Map<ExerciseId, Usage>;
  progress: Map<ExerciseId, ExerciseProgress>;
  date: string;
};

function isEligible(def: ExerciseDef, ctx: Ctx): boolean {
  if (def.needs.includes('straw') && !ctx.hasStraw) return false;
  if (def.needs.includes('glass_of_water') && !ctx.hasGlass) return false;
  if (def.challengeOnly && ctx.intensity !== 'CHALLENGE') return false;
  if (def.minLevel && LEVEL_RANK[ctx.profile.level] < LEVEL_RANK[def.minLevel]) return false;
  if (def.healthSensitive && (ctx.healthFlags.length > 0 || ctx.checkIn.dizzy)) return false;
  return true;
}

/** Order candidates: avoid 4-days-in-a-row, prefer gentle ones on GENTLE days, then least recently used. */
function rank(cands: ExerciseDef[], ctx: Ctx): ExerciseDef[] {
  const key = (d: ExerciseDef) => {
    const u = ctx.usage.get(d.id);
    return {
      overused: u && u.streak >= MAX_DAYS_IN_A_ROW ? 1 : 0,
      notGentle: ctx.intensity === 'GENTLE' && !d.gentle ? 1 : 0,
      recency: -(u?.lastDaysAgo ?? Number.POSITIVE_INFINITY),
      tie: tieBreak(ctx.date + d.id),
    };
  };
  return [...cands].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    return ka.overused - kb.overused || ka.notGentle - kb.notGentle || ka.recency - kb.recency || ka.tie - kb.tie;
  });
}

/**
 * Take ranked exercises while their minimum durations fit the block. Fresh
 * exercises win over overused ones even if they must be shortened to fit;
 * an overused one is only used when there is no alternative at all.
 */
function choose(
  ranked: ExerciseDef[],
  seconds: number,
  max: number,
  ctx: Ctx,
  forced: ExerciseDef[] = [],
): ExerciseDef[] {
  const overused = (e: ExerciseDef) => (ctx.usage.get(e.id)?.streak ?? 0) >= MAX_DAYS_IN_A_ROW;
  const fresh = ranked.filter((e) => !overused(e));
  const chosen = [...forced];
  let used = chosen.reduce((a, e) => a + e.minSeconds, 0);
  for (const e of fresh) {
    if (chosen.length >= max) break;
    if (used + e.minSeconds <= seconds) {
      chosen.push(e);
      used += e.minSeconds;
    }
  }
  if (chosen.length === forced.length) {
    // Nothing fresh fits: take the shortest fresh one (shrunk to fit), else the shortest at all.
    const pool = fresh.length > 0 ? fresh : ranked;
    if (pool.length > 0 && (forced.length === 0 || used < seconds)) {
      chosen.push(pool.reduce((best, e) => (e.minSeconds < best.minSeconds ? e : best)));
    }
  }
  return chosen;
}

function stepApplies(step: Step, ctx: Ctx): boolean {
  if (step.only && !step.only.includes(ctx.intensity)) return false;
  switch (step.if) {
    case undefined:
      return true;
    case 'sa':
      return ctx.profile.useSaDrone;
    case 'straw':
      return ctx.hasStraw;
    case 'no_straw':
      return !ctx.hasStraw;
    case 'spoken':
      return ctx.profile.goal !== 'singing';
    case 'sung':
      return ctx.profile.goal === 'singing';
    case 'mirror':
      return ctx.profile.equipment.includes('mirror');
  }
}

function render(def: ExerciseDef, seconds: number, ctx: Ctx): PlannedExercise {
  const { lang, intensity, profile } = ctx;
  const level = ctx.progress.get(def.id)?.level ?? 0;
  const reps = def.reps ? def.reps[intensity] : null;
  const lineSource = profile.goal === 'singing' ? DEFAULT_LINES.sung : DEFAULT_LINES.spoken;
  const glide = GLIDE_WIDTHS[glideLevel(level, intensity)] ?? GLIDE_WIDTHS[0];
  const vars = {
    reps: reps ?? '',
    hiss: hissCount(level, intensity),
    glide: glide ? pick(glide, lang) : '',
    range: profile.voiceRange.trim() ? ` (${profile.voiceRange.trim()})` : '',
    line: profile.transferLine.trim() || pick(lineSource, lang),
  };
  const steps = def.steps.filter((s) => stepApplies(s, ctx));

  const equipment = new Set<PlanEquipment>();
  for (const n of def.needs) if (n !== 'mirror') equipment.add(n);
  // The mirror isn't in the plan schema's equipment list; its steps simply appear when the user has one.
  if (steps.some((s) => s.if === 'straw')) equipment.add('straw');

  return {
    id: def.id,
    name: pick(def.name, lang),
    duration_seconds: seconds,
    reps,
    why: pick(def.why, lang),
    steps: steps.map((s) => pick(s.t, lang, vars)),
    sensory_cue: pick(def.cue, lang),
    watch_out_for: def.mistakes.map((m) => pick(m, lang)),
    equipment: equipment.size > 0 ? [...equipment] : ['none'],
    feedback_question: pick(def.feedback, lang),
  };
}

function checkInSummary(checkIn: CheckIn, intensity: Intensity, lang: Lang): string {
  const parts = [
    pick(MSG.voiceScore, lang, { n: checkIn.voiceScore }),
    pick(BODY_SUMMARY[checkIn.body], lang),
    pick(MSG.noPain, lang),
  ];
  if (checkIn.dizzy) parts.push(pick(MSG.dizzy, lang));
  if (checkIn.heavyUseToday) parts.push(pick(MSG.heavyUse, lang));
  return pick(MSG.summaryEnd, lang, { parts: parts.join(' · '), intensity: pick(INTENSITY_LABEL[intensity], lang) });
}

function nextHint(blocks: PlanBlock[], ctx: Ctx): string {
  const { lang } = ctx;
  if (ctx.intensity === 'GENTLE') return pick(MSG.hintGentle, lang);
  for (const b of blocks) {
    for (const e of b.exercises) {
      const p = ctx.progress.get(e.id);
      if (!p || p.easyStreak !== sessionsToLevelUp(e.id) - 1) continue;
      if (e.id === 'BR2') {
        const next = hissCount(p.level + 1, ctx.intensity);
        if (next > hissCount(p.level, ctx.intensity)) return pick(MSG.hintHiss, lang, { count: next });
        continue;
      }
      return pick(MSG.hintLevelUp, lang, { name: e.name });
    }
  }
  return pick(MSG.hintDefault, lang);
}

export function buildSession(input: BuildInput): BuildResult {
  const { profile, checkIn, history, feedback, date, sessionId } = input;
  const lang = profile.language;
  if (mustStop(checkIn)) return { kind: 'stop', message: pick(MSG.stopRedFlag, lang) };

  const intensity = intensityFor(checkIn);
  const ctx: Ctx = {
    lang,
    intensity,
    profile,
    checkIn,
    hasStraw: profile.equipment.includes('straw'),
    hasGlass: profile.equipment.includes('glass_of_water'),
    healthFlags: effectiveHealthFlags(profile),
    usage: usageFor(history, date),
    progress: computeProgress(feedback),
    date,
  };

  // Block budgets in seconds.
  const scale = (checkIn.minutes / 10) * 60;
  const budget = Object.fromEntries(
    BLOCK_ORDER.map((b) => [b, TIME_TABLE[intensity][b] * scale]),
  ) as Record<BlockName, number>;

  // Dizzy today: no breath work; spend that time on release.
  if (checkIn.dizzy) {
    budget.body += budget.breath;
    budget.breath = 0;
  }
  // Beginners skip range in their first week; give the time to resonance.
  if (profile.level === 'beginner' && isFirstWeek(history, date)) {
    budget.resonance += budget.range;
    budget.range = 0;
  }

  const blocks: PlanBlock[] = [];
  for (const block of BLOCK_ORDER) {
    const seconds = budget[block];
    if (seconds <= 0) continue;

    let chosen: ExerciseDef[];
    if (block === 'breath') {
      // BR1 always comes first.
      const others = Object.values(EXERCISES).filter(
        (e) => e.block === 'breath' && e.id !== 'BR1' && isEligible(e, ctx),
      );
      chosen = choose(rank(others, ctx), seconds, MAX_PER_BLOCK.breath, ctx, [EXERCISES.BR1]);
    } else if (block === 'transfer') {
      chosen = [EXERCISES.T1];
    } else {
      const cands = Object.values(EXERCISES).filter((e) => e.block === block && isEligible(e, ctx));
      chosen = choose(rank(cands, ctx), seconds, MAX_PER_BLOCK[block], ctx);
    }
    if (chosen.length === 0) continue;

    const durations = allocate(chosen, seconds);
    blocks.push({
      block,
      exercises: chosen.map((def, i) => render(def, durations[i] ?? def.minSeconds, ctx)),
    });
  }

  const totalSeconds = blocks.flatMap((b) => b.exercises).reduce((a, e) => a + e.duration_seconds, 0);
  const safety = [pick(MSG.safetyBase, lang)];
  if (checkIn.heavyUseToday) safety.push(pick(MSG.safetyHeavyUse, lang));
  if (checkIn.dizzy) safety.push(pick(MSG.safetyDizzy, lang));

  return {
    kind: 'plan',
    plan: {
      session_id: sessionId,
      date,
      intensity,
      total_minutes: Math.round(totalSeconds / 30) / 2,
      check_in_summary: checkInSummary(checkIn, intensity, lang),
      blocks,
      feedback_questions: blocks.flatMap((b) => b.exercises.map((e) => e.feedback_question)),
      safety_note: safety.join(' '),
      next_session_hint: nextHint(blocks, ctx),
    },
  };
}

/** Exercise ids used in a plan (for history / rotation). */
export function planExerciseIds(plan: SessionPlan): ExerciseId[] {
  return plan.blocks.flatMap((b) => b.exercises.map((e) => e.id));
}

/** After a dizzy report mid-session: drop the remaining breath exercises. */
export function withoutBreathAfter(plan: SessionPlan, index: number): SessionPlan {
  let i = 0;
  const blocks = plan.blocks
    .map((b) => ({
      ...b,
      exercises: b.exercises.filter(() => {
        const keep = b.block !== 'breath' || i <= index;
        i++;
        return keep;
      }),
    }))
    .filter((b) => b.exercises.length > 0);
  return { ...plan, blocks };
}
