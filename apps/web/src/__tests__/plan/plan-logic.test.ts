/**
 * Responsibility: the plan page's decision logic: applying an Ask proposal to the household, the
 * Swaps what-if rules and the community form's parse. Inputs are core's own sample household and
 * the plan its engine builds; only the proposals and ticks are pinned here.
 * Boundary: pure functions; the components that use them are tested separately.
 */
import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_FIELDS,
  COMMUNITY_DEFAULTS,
  parseCommunityDraft,
} from '../../lib/plan/community-form';
import {
  PROPOSAL_INVALID_MESSAGE,
  PROPOSAL_STALE_MESSAGE,
  applyProposal,
} from '../../lib/plan/proposal';
import { rankSwaps, swapTotals, toggleSwap } from '../../lib/plan/swap-totals';
import { planFor, sampleHousehold } from './plan-fixture';

const household = sampleHousehold();
const routine = household.routines[0];
const plan = planFor(household);

describe('applyProposal', () => {
  it('changes only the named outing and keeps the household valid', () => {
    if (routine === undefined) throw new Error('the sample has no outing');
    const result = applyProposal(household, {
      summary: 'Walk at 15:00',
      routineId: routine.id,
      start: '15:00',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const changed = result.value.routines.find((item) => item.id === routine.id);
    expect(changed?.start).toBe('15:00');
    expect(changed?.mode).toBe(routine.mode);
    expect(result.value.routines.filter((item) => item.id !== routine.id)).toEqual(
      household.routines.filter((item) => item.id !== routine.id),
    );
  });

  it('can change the travel mode alone', () => {
    if (routine === undefined) throw new Error('the sample has no outing');
    const result = applyProposal(household, {
      summary: 'Cycle',
      routineId: routine.id,
      mode: 'cycle',
    });
    expect(result.ok && result.value.routines.find((item) => item.id === routine.id)?.mode).toBe(
      'cycle',
    );
  });

  it.each([
    [
      'an outing that is no longer there',
      { routineId: 'gone', start: '15:00' },
      PROPOSAL_STALE_MESSAGE,
    ],
    [
      'a start that runs past midnight',
      { routineId: routine?.id ?? '', start: '23:59' },
      PROPOSAL_INVALID_MESSAGE,
    ],
  ])('refuses %s with a plain message and changes nothing', (_name, change, message) => {
    const result = applyProposal(household, { summary: 'x', ...change });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe(message);
  });
});

describe('swap what-if', () => {
  const first = plan.swaps[0];
  if (first === undefined) throw new Error('the sample plan has no swaps');
  const rival = { ...first, id: `${first.id}-rival` };
  const other = { ...first, id: 'other-choice', group: 'home:other' };
  const swaps = [first, rival, other];

  it('ranks the biggest breathing win first', () => {
    const mids = rankSwaps(plan.swaps).map((swap) => swap.breatheLessUgPerWeek.mid);
    expect(mids).toEqual([...mids].sort((a, b) => b - a));
  });

  it('ticks at most one swap per group, and clearing one leaves the rest', () => {
    const both = toggleSwap(toggleSwap(new Set(), first, swaps, true), rival, swaps, true);
    expect([...both]).toEqual([rival.id]);
    const withOther = toggleSwap(both, other, swaps, true);
    expect(new Set(withOther)).toEqual(new Set([rival.id, other.id]));
    expect([...toggleSwap(withOther, rival, swaps, false)]).toEqual([other.id]);
  });

  it('adds the ticked swaps’ weekly ranges and counts the ones with no price', () => {
    const unpriced = { ...other, costInrPerWeek: null };
    const totals = swapTotals([first, unpriced], new Set([first.id, unpriced.id]));
    expect(totals.count).toBe(2);
    expect(totals.ledger.breatheLessUgPerWeek.mid).toBeCloseTo(first.breatheLessUgPerWeek.mid * 2);
    expect(totals.ledger.emitLessCo2KgPerWeek.high).toBeCloseTo(
      first.emitLessCo2KgPerWeek.high * 2,
    );
    expect(totals.cost).toEqual({ inrPerWeek: first.costInrPerWeek ?? 0, unpriced: 1 });
    const none = swapTotals(swaps, new Set());
    expect(none.count).toBe(0);
    expect(none.ledger.breatheLessUgPerWeek).toEqual({ low: 0, mid: 0, high: 0 });
  });
});

describe('community form', () => {
  it('parses the defaults once the community has a name', () => {
    const result = parseCommunityDraft({ ...COMMUNITY_DEFAULTS, name: 'Sunrise RWA' });
    expect(result.ok && result.value.adoption).toBeCloseTo(0.2);
    expect(result.ok && result.value.households).toBe(200);
  });

  it('names every field that is wrong, keyed by the control that shows it', () => {
    const result = parseCommunityDraft({
      ...COMMUNITY_DEFAULTS,
      households: '',
      adoptionPct: '140',
      activities: [],
      tripKm: 'far',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.error).sort()).toEqual(
      [
        COMMUNITY_FIELDS.name.id,
        COMMUNITY_FIELDS.households.id,
        COMMUNITY_FIELDS.adoption.id,
        COMMUNITY_FIELDS.activities.id,
        COMMUNITY_FIELDS.tripKm.id,
      ].sort(),
    );
    expect(result.error[COMMUNITY_FIELDS.adoption.id]).toMatch(/0 and 100/);
  });
});
