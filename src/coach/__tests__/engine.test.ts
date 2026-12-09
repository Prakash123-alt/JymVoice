import {
  allocate,
  buildSession,
  computeProgress,
  healthFlagsFromNotes,
  hissCount,
  intensityFor,
  isFirstWeek,
  planExerciseIds,
  usageFor,
  withoutBreathAfter,
  type BuildInput,
} from '../engine';
import { EXERCISES } from '../library';
import type { CheckIn, CoachProfile, ExerciseId, FeedbackEntry, HistoryEntry, SessionPlan } from '../types';

const profile = (over: Partial<CoachProfile> = {}): CoachProfile => ({
  name: 'Asha',
  goal: 'speaking',
  level: 'intermediate',
  voiceRange: '',
  language: 'en',
  minutes: 10,
  equipment: [],
  healthFlags: [],
  healthNotes: '',
  useSaDrone: false,
  transferLine: '',
  ...over,
});

const checkIn = (over: Partial<CheckIn> = {}): CheckIn => ({
  voiceScore: 3,
  body: 'normal',
  redFlags: [],
  dizzy: false,
  heavyUseToday: false,
  minutes: 10,
  ...over,
});

const input = (over: Partial<BuildInput> = {}): BuildInput => ({
  profile: profile(),
  checkIn: checkIn(),
  history: [],
  feedback: [],
  date: '2026-12-09',
  sessionId: 's1',
  ...over,
});

function plan(over: Partial<BuildInput> = {}): SessionPlan {
  const r = buildSession(input(over));
  if (r.kind !== 'plan') throw new Error('expected a plan');
  return r.plan;
}

const ids = (p: SessionPlan) => planExerciseIds(p);
const blockNames = (p: SessionPlan) => p.blocks.map((b) => b.block);

describe('check-in → intensity', () => {
  it('maps the voice score', () => {
    expect(intensityFor(checkIn({ voiceScore: 1 }))).toBe('GENTLE');
    expect(intensityFor(checkIn({ voiceScore: 2 }))).toBe('GENTLE');
    expect(intensityFor(checkIn({ voiceScore: 3 }))).toBe('NORMAL');
    expect(intensityFor(checkIn({ voiceScore: 4 }))).toBe('CHALLENGE');
    expect(intensityFor(checkIn({ voiceScore: 5 }))).toBe('CHALLENGE');
  });

  it('a tense body is always gentle', () => {
    expect(intensityFor(checkIn({ voiceScore: 5, body: 'tense' }))).toBe('GENTLE');
  });

  it('a performance later today caps intensity at NORMAL', () => {
    expect(intensityFor(checkIn({ voiceScore: 5, heavyUseToday: true }))).toBe('NORMAL');
    expect(intensityFor(checkIn({ voiceScore: 1, heavyUseToday: true }))).toBe('GENTLE');
  });
});

describe('safety', () => {
  it.each(['pain', 'burning', 'lump', 'voice_loss', 'blood', 'hoarse_long'] as const)(
    'stops the session with no exercises on %s',
    (flag) => {
      const r = buildSession(input({ checkIn: checkIn({ redFlags: [flag] }) }));
      expect(r.kind).toBe('stop');
      if (r.kind === 'stop') expect(r.message).toMatch(/ENT doctor|speech-language pathologist/);
    },
  );

  it('dizzy today: no breath block, gentle, and a note', () => {
    const p = plan({ checkIn: checkIn({ voiceScore: 5, dizzy: true }) });
    expect(blockNames(p)).not.toContain('breath');
    expect(p.intensity).toBe('GENTLE');
    expect(p.safety_note).toMatch(/dizzy/);
  });

  it('breath-hold walking is CHALLENGE-only and blocked by any health flag', () => {
    const challengeIds = new Set<ExerciseId>();
    for (let d = 1; d <= 20; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const p = plan({ date, checkIn: checkIn({ voiceScore: 5, minutes: 20 }) });
      ids(p).forEach((i) => challengeIds.add(i));
      expect(ids(plan({ date, checkIn: checkIn({ voiceScore: 3, minutes: 20 }) }))).not.toContain('BR4');
      expect(
        ids(plan({ date, profile: profile({ healthFlags: ['heart'] }), checkIn: checkIn({ voiceScore: 5, minutes: 20 }) })),
      ).not.toContain('BR4');
    }
    expect(challengeIds.has('BR4')).toBe(true);
  });

  it('always carries the safety reminder (water, rest, never push)', () => {
    expect(plan().safety_note).toMatch(/Drink water/);
  });
});

describe('session builder', () => {
  it('orders blocks body → breath → resonance → range → transfer → cool down', () => {
    expect(blockNames(plan())).toEqual(['body', 'breath', 'resonance', 'range', 'transfer', 'cool_down']);
  });

  it('BR1 is always the first breath exercise', () => {
    for (const voiceScore of [1, 3, 5] as const) {
      const breath = plan({ checkIn: checkIn({ voiceScore }) }).blocks.find((b) => b.block === 'breath');
      expect(breath?.exercises[0]?.id).toBe('BR1');
    }
  });

  it('skips range on GENTLE days', () => {
    expect(blockNames(plan({ checkIn: checkIn({ voiceScore: 1 }) }))).not.toContain('range');
  });

  it('skips range for beginners in week 1, not after', () => {
    const beginner = profile({ level: 'beginner' });
    expect(blockNames(plan({ profile: beginner }))).not.toContain('range');
    const history: HistoryEntry[] = [{ date: '2026-12-01', exerciseIds: ['B1'] }];
    expect(blockNames(plan({ profile: beginner, history, date: '2026-12-09' }))).toContain('range');
  });

  it('only offers Messa di Voce to intermediate / advanced', () => {
    for (let d = 1; d <= 20; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const history: HistoryEntry[] = [{ date: '2026-11-01', exerciseIds: [] }];
      expect(
        ids(plan({ date, history, profile: profile({ level: 'beginner' }), checkIn: checkIn({ voiceScore: 5, minutes: 20 }) })),
      ).not.toContain('RA2');
    }
  });

  it('without a straw, never plans straw exercises and gives the puffy-cheeks tip', () => {
    for (let d = 1; d <= 20; d++) {
      const p = plan({ date: `2026-12-${String(d).padStart(2, '0')}`, checkIn: checkIn({ voiceScore: 1 }) });
      expect(ids(p)).not.toEqual(expect.arrayContaining(['R2']));
      expect(ids(p)).not.toContain('BR3');
      expect(ids(p)).not.toContain('C2');
      for (const e of p.blocks.flatMap((b) => b.exercises)) expect(e.equipment).not.toContain('straw');
    }
  });

  it('prefers straw work on GENTLE days when a straw is available', () => {
    const p = plan({ profile: profile({ equipment: ['straw', 'glass_of_water'] }), checkIn: checkIn({ voiceScore: 1 }) });
    expect(ids(p)).toEqual(expect.arrayContaining(['R2']));
  });

  it('roughly matches the requested length', () => {
    for (const minutes of [5, 10, 15, 20]) {
      for (const voiceScore of [1, 3, 5] as const) {
        const p = plan({ checkIn: checkIn({ minutes, voiceScore }) });
        expect(p.total_minutes).toBeGreaterThan(minutes * 0.7);
        expect(p.total_minutes).toBeLessThan(minutes * 1.4);
      }
    }
  });

  it('transfer uses a spoken line for speakers and a song phrase for singers', () => {
    const t = (p: SessionPlan) => p.blocks.find((b) => b.block === 'transfer')?.exercises[0]?.steps.join(' ') ?? '';
    expect(t(plan({ profile: profile({ transferLine: 'Hello class' }) }))).toMatch(/say your line.*Hello class/);
    expect(t(plan({ profile: profile({ goal: 'singing' }) }))).toMatch(/sing your phrase.*Twinkle/);
  });

  it('adds the Sa drone cue to pitch work only when enabled', () => {
    const all = (p: SessionPlan) => p.blocks.flatMap((b) => b.exercises.flatMap((e) => e.steps)).join(' ');
    expect(all(plan({ profile: profile({ useSaDrone: true }) }))).toMatch(/tanpura/);
    expect(all(plan())).not.toMatch(/tanpura/);
  });

  it('shows the breath hold step only on CHALLENGE days', () => {
    const br1 = (voiceScore: 1 | 3 | 5) =>
      plan({ checkIn: checkIn({ voiceScore }) }).blocks[1]?.exercises[0]?.steps.join(' ') ?? '';
    expect(br1(5)).toMatch(/Hold gently for 4 counts/);
    expect(br1(3)).not.toMatch(/Hold gently/);
  });

  it('writes the whole plan in the chosen language', () => {
    const hi = plan({ profile: profile({ language: 'hi' }) });
    const te = plan({ profile: profile({ language: 'te' }) });
    expect(hi.blocks[0]?.exercises[0]?.name).toMatch(/[ऀ-ॿ]/); // Devanagari
    expect(te.blocks[0]?.exercises[0]?.name).toMatch(/[ఀ-౿]/); // Telugu
    expect(te.safety_note).toMatch(/[ఀ-౿]/);
  });

  it('returns JSON that matches the schema shape', () => {
    const p = JSON.parse(JSON.stringify(plan())) as SessionPlan;
    expect(p).toEqual(
      expect.objectContaining({
        session_id: 's1',
        date: '2026-12-09',
        intensity: 'NORMAL',
        total_minutes: expect.any(Number),
        check_in_summary: expect.any(String),
        feedback_questions: expect.any(Array),
        safety_note: expect.any(String),
        next_session_hint: expect.any(String),
      }),
    );
    for (const e of p.blocks.flatMap((b) => b.exercises)) {
      expect(e.steps.length).toBeGreaterThan(0);
      expect(e.steps.join(' ')).not.toMatch(/\{\w+\}/); // every placeholder filled
      expect(e.duration_seconds).toBeGreaterThan(0);
    }
  });
});

describe('rotation', () => {
  const simulate = (voiceScore: 1 | 3 | 5, minutes: number, days = 21) => {
    let history: HistoryEntry[] = [];
    const sets: string[] = [];
    for (let d = 1; d <= days; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const used = ids(plan({ date, history, checkIn: checkIn({ voiceScore, minutes }) }));
      sets.push([...used].sort().join(','));
      history = [...history, { date, exerciseIds: used }];
    }
    return { history, sets };
  };

  it.each([
    [1, 5],
    [1, 10],
    [3, 10],
    [5, 10],
    [5, 20],
  ] as const)('never repeats the same exercise set more than 3 days in a row (score %i, %i min)', (score, minutes) => {
    const { sets } = simulate(score, minutes);
    for (let i = 3; i < sets.length; i++) {
      const same = sets[i] === sets[i - 1] && sets[i] === sets[i - 2] && sets[i] === sets[i - 3];
      expect(same).toBe(false);
    }
  });

  it('rotates single exercises when an alternative exists (NORMAL, 10 min)', () => {
    const { history } = simulate(3, 10);
    // BR1 and T1 are mandatory; without a straw BR2 and C1 are the only breath / cool-down options.
    const exempt = new Set<ExerciseId>(['BR1', 'T1', 'BR2', 'C1']);
    const streaks = new Map<ExerciseId, number>();
    for (const h of history) {
      for (const id of Object.keys(EXERCISES) as ExerciseId[]) {
        streaks.set(id, h.exerciseIds.includes(id) ? (streaks.get(id) ?? 0) + 1 : 0);
        if (!exempt.has(id)) expect({ id, streak: Math.min(streaks.get(id) ?? 0, 3) }).toEqual({ id, streak: streaks.get(id) });
      }
    }
  });

  it('computes usage streaks from calendar days', () => {
    const history: HistoryEntry[] = [
      { date: '2026-12-06', exerciseIds: ['R1'] },
      { date: '2026-12-07', exerciseIds: ['R1'] },
      { date: '2026-12-08', exerciseIds: ['R1', 'R3'] },
    ];
    const u = usageFor(history, '2026-12-09');
    expect(u.get('R1')).toEqual({ lastDaysAgo: 1, streak: 3 });
    expect(u.get('R3')).toEqual({ lastDaysAgo: 1, streak: 1 });
  });

  it('first week detection', () => {
    expect(isFirstWeek([], '2026-12-09')).toBe(true);
    expect(isFirstWeek([{ date: '2026-12-03', exerciseIds: [] }], '2026-12-09')).toBe(true);
    expect(isFirstWeek([{ date: '2026-12-02', exerciseIds: [] }], '2026-12-09')).toBe(false);
  });
});

describe('progression', () => {
  const fb = (id: ExerciseId, answers: ('yes' | 'mostly' | 'no')[]): FeedbackEntry[] =>
    answers.map((answer, i) => ({ exerciseId: id, answer, createdAt: i }));

  it('levels up after 3 easy sessions in a row', () => {
    expect(computeProgress(fb('R1', ['yes', 'yes'])).get('R1')).toEqual({ level: 0, easyStreak: 2 });
    expect(computeProgress(fb('R1', ['yes', 'yes', 'yes'])).get('R1')).toEqual({ level: 1, easyStreak: 0 });
  });

  it('the hiss ladder moves up after each even session (spec: when the previous count stayed even)', () => {
    expect(computeProgress(fb('BR2', ['yes'])).get('BR2')).toEqual({ level: 1, easyStreak: 0 });
    expect(computeProgress(fb('BR2', ['yes', 'mostly', 'yes'])).get('BR2')).toEqual({ level: 2, easyStreak: 0 });
  });

  it('any "mostly" or "no" resets the streak', () => {
    expect(computeProgress(fb('R1', ['yes', 'yes', 'mostly', 'yes'])).get('R1')).toEqual({
      level: 0,
      easyStreak: 1,
    });
  });

  it('hiss ladder: 12 → 16 → 20 → 24, one rung lower on gentle days', () => {
    expect([0, 1, 2, 3, 4].map((l) => hissCount(l, 'NORMAL'))).toEqual([12, 16, 20, 24, 24]);
    expect(hissCount(2, 'GENTLE')).toBe(16);
    expect(hissCount(0, 'GENTLE')).toBe(12);
  });

  it('the hiss count in the plan follows progress', () => {
    const feedback = fb('BR2', ['yes']);
    const hiss = (f: FeedbackEntry[]) => {
      for (let d = 1; d <= 10; d++) {
        const p = plan({ feedback: f, date: `2026-12-${String(d).padStart(2, '0')}` });
        const e = p.blocks.flatMap((b) => b.exercises).find((x) => x.id === 'BR2');
        if (e) return e.steps.join(' ');
      }
      return '';
    };
    expect(hiss([])).toMatch(/for 12 counts/);
    expect(hiss(feedback)).toMatch(/for 16 counts/);
  });

  it('hints at the next level-up', () => {
    for (let d = 1; d <= 10; d++) {
      const p = plan({ feedback: fb('BR1', ['yes', 'yes']), date: `2026-12-${String(d).padStart(2, '0')}` });
      expect(p.next_session_hint).toMatch(/Low Breath Setup|moves up/);
    }
  });
});

describe('helpers', () => {
  it('allocate respects min/max and the block budget', () => {
    const [a, b] = allocate([EXERCISES.BR1, EXERCISES.BR2], 180);
    expect((a ?? 0) + (b ?? 0)).toBeLessThanOrEqual(185);
    expect(a).toBeGreaterThanOrEqual(60);
    expect(b).toBeGreaterThanOrEqual(90);
  });

  it('withoutBreathAfter drops the remaining breath exercises only', () => {
    const p = plan({ checkIn: checkIn({ voiceScore: 3 }) });
    const flat = ids(p);
    const br1Index = flat.indexOf('BR1');
    const trimmed = withoutBreathAfter(p, br1Index);
    expect(ids(trimmed).filter((i) => EXERCISES[i].block === 'breath')).toEqual(['BR1']);
    expect(ids(trimmed).filter((i) => EXERCISES[i].block !== 'breath')).toEqual(
      flat.filter((i) => EXERCISES[i].block !== 'breath'),
    );
  });
});

describe('profile extras', () => {
  it.each([
    ['I have asthma', 'lung'],
    ['high BP', 'blood_pressure'],
    ['मुझे दमा है', 'lung'],
    ['గర్భవతిని', 'pregnancy'],
    ['sometimes I feel dizzy', 'dizziness'],
  ] as const)('reads health notes: %s', (notes, flag) => {
    expect(healthFlagsFromNotes(notes)).toContain(flag);
  });

  it('does not flag harmless notes', () => {
    expect(healthFlagsFromNotes('I teach music to kids')).toEqual([]);
  });

  it('health notes switch off breath-hold walking like a ticked box', () => {
    for (let d = 1; d <= 20; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const p = plan({ date, profile: profile({ healthNotes: 'mild asthma' }), checkIn: checkIn({ voiceScore: 5, minutes: 20 }) });
      expect(ids(p)).not.toContain('BR4');
    }
  });

  it('adds mirror checks only when the user has a mirror', () => {
    const all = (p: SessionPlan) => p.blocks.flatMap((b) => b.exercises.flatMap((e) => e.steps)).join(' ');
    expect(all(plan({ profile: profile({ equipment: ['mirror'] }) }))).toMatch(/mirror/);
    expect(all(plan())).not.toMatch(/mirror/);
  });
});
