/**
 * Tests for the swaps and the weekly ledger (impact/*).
 *
 * Responsibility: pin which swaps apply and fit the budget, their weekly pricing, the ordering, and that no change is counted twice. Boundary: swaps are priced from the real sample plan; expected totals are rebuilt from its decisions.
 */
import { describe, expect, it } from 'vitest';
import { BUDGET_CAP_INR } from '../domain/exposure/indoor-model.js';
import { ROUTINE_KIND_DEFAULTS } from '../domain/exposure/routine-kinds.js';
import { HOME_SWAPS } from '../domain/home/swaps.js';
import { buildLedger } from '../engine/impact/ledger.js';
import { betterLedgers, orderSwaps } from '../engine/impact/rank.js';
import { homeSwaps, type HomeSwapInput } from '../engine/impact/swaps-home.js';
import { routineGroup, routineSwaps } from '../engine/impact/swaps-routine.js';
import { planRoutineDay, type RoutineDayResult } from '../engine/routine.js';
import { createTrace } from '../engine/trace.js';
import { pointRange } from '../range.js';
import type { Routine } from '../schemas/household.js';
import type { Swap } from '../schemas/plan.js';
import { dwarka, planOf, withHome } from './helpers.js';

const plan = planOf(dwarka());
const swapOf = (id: string, mids: [number, number, number], group = `home:${id}`): Swap => ({
  id,
  group,
  title: id,
  detail: id,
  breatheLessUgPerWeek: pointRange(mids[0]),
  emitLessPm25GPerWeek: pointRange(mids[1]),
  emitLessCo2KgPerWeek: pointRange(mids[2]),
  costInrPerWeek: null,
  effort: 'easy',
  traceIds: [],
});
const homeInput = (home: HomeSwapInput['home']): HomeSwapInput => ({
  home,
  people: dwarka().people,
  days: ['today', 'tomorrow'],
  outdoor: plan.hours.map((hour) => hour.pm25),
  outingsOf: () => [],
  trace: createTrace(),
});
const idsFor = (home: HomeSwapInput['home']): string[] =>
  homeSwaps(homeInput(home)).map((swap) => swap.id);

describe('orderSwaps', () => {
  it('puts the swap that improves more ledgers first, then the larger inhaled saving, and keeps the input intact', () => {
    const input = [
      swapOf('b', [10, 0, 0]),
      swapOf('a', [10, 0, 0]),
      swapOf('two', [1, 1, 0]),
      swapOf('big', [99, 0, 0]),
      swapOf('none', [-5, 0, -1]),
    ];
    expect(orderSwaps(input).map((swap) => swap.id)).toEqual(['two', 'big', 'a', 'b', 'none']);
    expect(input[0]?.id).toBe('b');
    expect(betterLedgers([pointRange(1), pointRange(0), pointRange(-1)])).toBe(1);
  });
});

describe('homeSwaps', () => {
  const base = withHome(dwarka(), {
    cooking: 'lpg',
    habits: ['incense'],
    windowSeal: 'average',
    purifierCadrM3h: 0,
    budget: 'any',
  }).home;
  it('offers the swaps that apply to this home: a fuel change, a purifier, the habit cut', () => {
    const ids = idsFor(base);
    expect(ids).toEqual(expect.arrayContaining(['cook-induction', 'purifier-buy', 'cut-incense']));
    expect(ids).not.toContain('cook-lpg');
    expect(idsFor({ ...base, cooking: 'biomass' })).toContain('cook-lpg');
    expect(idsFor({ ...base, cooking: 'biomass' })).not.toContain('cook-induction');
  });
  it('stops offering a purifier once big enough, and sealing to a home whose smoke it would trap', () => {
    expect(idsFor({ ...base, purifierCadrM3h: 2000 }).some((id) => id.startsWith('purifier'))).toBe(
      false,
    );
    expect(idsFor(base)).not.toContain('seal-gaps');
    expect(idsFor({ ...base, cooking: 'induction', habits: [] })).toContain('seal-gaps');
  });
  it.each(['no-spend', 'under-2000', 'under-10000', 'any'] as const)(
    'respects the %s budget',
    (budget) => {
      const cap = BUDGET_CAP_INR[budget];
      const specs = HOME_SWAPS.filter((spec) => idsFor({ ...base, budget }).includes(spec.id));
      expect(specs.every((spec) => (spec.capexInr === null ? cap > 0 : spec.capexInr <= cap))).toBe(
        true,
      );
    },
  );
  it('prices each swap per week in order, with a trace entry and the trade-off signs from the catalogue', () => {
    const input = homeInput(base);
    const swaps = homeSwaps(input);
    const induction = swaps.find((swap) => swap.id === 'cook-induction');
    expect(induction?.group).toBe('home:cooking');
    expect(induction?.breatheLessUgPerWeek.mid).toBeGreaterThan(0);
    expect(induction?.emitLessCo2KgPerWeek.mid).toBeLessThan(0);
    expect(induction?.costInrPerWeek).toBeGreaterThan(0);
    for (const swap of swaps) {
      expect(swap.breatheLessUgPerWeek.low).toBeLessThanOrEqual(swap.breatheLessUgPerWeek.high);
      expect(swap.traceIds).toEqual([`swap-${swap.id}`]);
      expect(
        betterLedgers([
          swap.breatheLessUgPerWeek,
          swap.emitLessPm25GPerWeek,
          swap.emitLessCo2KgPerWeek,
        ]),
      ).toBeGreaterThan(0);
    }
    expect(input.trace.entries().map((entry) => entry.id)).toEqual(
      swaps.map((swap) => `swap-${swap.id}`),
    );
    expect(swaps.find((swap) => swap.id === 'purifier-buy')?.detail).not.toContain('One-off');
  });
  it('mentions the one-off cost and leaves the running cost empty where no price exists', () => {
    const swaps = homeSwaps(
      homeInput({ ...base, cooking: 'induction', habits: [], purifierCadrM3h: 0 }),
    );
    expect(swaps.find((swap) => swap.id.startsWith('purifier-diy'))?.detail).toContain(
      'One-off cost about ₹',
    );
    expect(
      homeSwaps(homeInput({ ...base, cooking: 'biomass' })).find((swap) => swap.id === 'cook-lpg')
        ?.costInrPerWeek,
    ).toBeNull();
  });
});

describe('routineSwaps', () => {
  const pm = plan.hours.map((hour) => hour.pm25);
  const aqi = plan.hours.map((hour) => hour.aqi);
  const routineOf = (id: string): Routine => {
    const found = dwarka().routines.find((entry) => entry.id === id);
    if (found === undefined) throw new Error(`sample has no routine ${id}`);
    return found;
  };
  const resultsFor = (routine: Routine): RoutineDayResult[] => {
    const people = dwarka().people.filter((person) => routine.personIds.includes(person.id));
    return (['today', 'tomorrow'] as const).flatMap(
      (day) =>
        planRoutineDay({ routine, people, day, pm, aqi, metro: true, trace: createTrace() }) ?? [],
    );
  };
  const commute = routineOf('r2');
  const results = resultsFor(commute);
  it('offers up to two other modes for the outing, each in the outing’s group and each better on some ledger', () => {
    const trace = createTrace();
    const swaps = routineSwaps([{ routine: commute, results }], trace);
    expect(swaps.length).toBeGreaterThan(0);
    expect(swaps.length).toBeLessThanOrEqual(2);
    for (const swap of swaps) {
      expect(swap.group).toBe(routineGroup('r2'));
      expect(swap.id).not.toBe(`r2-${commute.mode}`);
      expect(
        betterLedgers([
          swap.breatheLessUgPerWeek,
          swap.emitLessPm25GPerWeek,
          swap.emitLessCo2KgPerWeek,
        ]),
      ).toBeGreaterThan(0);
    }
    expect(trace.entries()).toHaveLength(swaps.length);
  });
  it('counts the saving over the days the outing happens each week, from the planned days’ mean', () => {
    const [swap] = routineSwaps([{ routine: commute, results }], createTrace());
    const mode = swap?.id.slice('r2-'.length);
    const pairs = results.flatMap((result) =>
      result.byMode
        .filter((candidate) => candidate.mode === mode)
        .map((option) => ({ now: result.current, option })),
    );
    const mean =
      pairs.reduce((sum, pair) => sum + pair.now.dose.mid - pair.option.dose.mid, 0) / pairs.length;
    expect(swap?.breatheLessUgPerWeek.mid).toBeCloseTo(
      mean * ROUTINE_KIND_DEFAULTS[commute.kind].daysPerWeek,
      0,
    );
  });
  it('states every trade-off in words and sets the effort from the extra minutes', () => {
    const swaps = routineSwaps(
      [
        { routine: routineOf('r1'), results: resultsFor(routineOf('r1')) },
        { routine: commute, results },
      ],
      createTrace(),
    );
    const worse = swaps.filter(
      (swap) =>
        swap.breatheLessUgPerWeek.mid < 0 ||
        swap.emitLessPm25GPerWeek.mid < 0 ||
        swap.emitLessCo2KgPerWeek.mid < 0,
    );
    expect(worse.every((swap) => swap.detail.includes('Trade-off'))).toBe(true);
    expect(swaps.every((swap) => ['easy', 'medium', 'hard'].includes(swap.effort))).toBe(true);
  });
  it('offers nothing for an outing with no results, or one the family cannot change', () => {
    expect(routineSwaps([{ routine: commute, results: [] }], createTrace())).toEqual([]);
    const walk = routineOf('r3');
    expect(routineSwaps([{ routine: walk, results: resultsFor(walk) }], createTrace())).toEqual([]);
  });
});

describe('buildLedger', () => {
  const routines = dwarka().routines;
  const weekMid = (pick: (d: (typeof plan.decisions)[number]) => number): number =>
    routines.reduce((total, routine) => {
      const own = plan.decisions.filter((decision) => decision.routineId === routine.id);
      const days = ROUTINE_KIND_DEFAULTS[routine.kind].daysPerWeek;
      return (
        total +
        (own.reduce((sum, decision) => sum + pick(decision), 0) / Math.max(1, own.length)) * days
      );
    }, 0);
  it('counts each outing once a week: the mean of its planned days times the days it happens', () => {
    const ledger = buildLedger({ decisions: plan.decisions, routines, homeSwaps: [] });
    expect(ledger.breatheLessUgPerWeek.mid).toBeCloseTo(
      weekMid((d) => d.current.doseUg.mid - d.suggested.doseUg.mid),
      0,
    );
    expect(ledger.emitLessPm25GPerWeek.mid).toBeCloseTo(
      weekMid((d) => d.current.emitPm25G.mid - d.suggested.emitPm25G.mid),
      1,
    );
  });
  it('adds only the first, best swap of each group and leaves routine swaps out', () => {
    const better = swapOf('better', [100, 1, 1], 'home:purifier');
    const worse = swapOf('worse', [50, 2, 2], 'home:purifier');
    const other = swapOf('other', [10, 0, 0], 'home:cooking');
    const none = buildLedger({ decisions: plan.decisions, routines, homeSwaps: [] });
    const some = buildLedger({
      decisions: plan.decisions,
      routines,
      homeSwaps: [better, worse, other],
    });
    expect(some.breatheLessUgPerWeek.mid - none.breatheLessUgPerWeek.mid).toBeCloseTo(110, 0);
    expect(some.emitLessPm25GPerWeek.mid - none.emitLessPm25GPerWeek.mid).toBeCloseTo(1, 1);
  });
  it('is zero with nothing to count', () => {
    expect(buildLedger({ decisions: [], routines, homeSwaps: [] }).breatheLessUgPerWeek).toEqual(
      pointRange(0),
    );
  });
  it('matches the plan’s own ledger', () => {
    const homeList = plan.swaps.filter((swap) => swap.group.startsWith('home:'));
    expect(buildLedger({ decisions: plan.decisions, routines, homeSwaps: homeList })).toEqual(
      plan.ledger,
    );
  });
});
