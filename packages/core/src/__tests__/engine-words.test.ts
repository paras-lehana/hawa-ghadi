/**
 * Tests for the ledger and money wording (impact/words.ts) and for one spelling of CO₂.
 *
 * Responsibility: pin "less" for a saving, "more" for a cost and "no change" for a zero (non-zero
 * wording byte for byte), the running-cost words, the swaps' "Why this?" rule, and that nothing core
 * shows a family (plans, facts, notices, swap and habit text, mode notes, the sources register)
 * writes "CO2" for "CO₂". Boundary: plans come from the samples on their typical winter day.
 */
import { describe, expect, it } from 'vitest';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { HOME_SWAPS } from '../domain/home/swaps.js';
import { SAMPLES } from '../domain/samples.js';
import { SOURCES } from '../domain/sources.js';
import { buildAdvisory } from '../engine/community.js';
import { ledgerRule, lessOrMore, noChangeIn, runningCost } from '../engine/impact/words.js';
import { planFacts } from '../engine/plan-facts.js';
import type { CommunityInput } from '../schemas/community.js';
import { dwarka, planOf } from './helpers.js';

const society: CommunityInput = {
  kind: 'society',
  name: 'Green Valley',
  households: 200,
  adoption: 0.2,
  activities: ['walking-group'],
  usualMode: 'car-windows-open',
  switchTo: 'metro',
  tripKm: 8,
};

describe('lessOrMore', () => {
  it.each([
    [333, 'g', 'PM2.5', '333 g less PM2.5'],
    [-12, 'kg', 'CO₂', '12 kg more CO₂'],
    [0.35, 'g', 'street PM2.5', '0.35 g less street PM2.5'],
    [0, 'kg', 'CO₂', 'no change in CO₂'],
    [-0, 'µg', 'inhaled PM2.5', 'no change in inhaled PM2.5'],
  ])('words %d %s of %s as "%s"', (value, unit, what, words) => {
    expect(lessOrMore(value, unit, what)).toBe(words);
  });
  it('words a zero with the one "no change" phrase', () => {
    expect(lessOrMore(0, 'g', 'street PM2.5')).toBe(noChangeIn('street PM2.5'));
  });
});

describe('runningCost', () => {
  it.each<[number | null, string]>([
    [null, 'cost not priced'],
    [0, 'no extra running cost'],
    [23, 'running cost ₹23 a week (negative saves)'],
    [-105, 'running cost ₹-105 a week (negative saves)'],
  ])('words %j as "%s"', (inrPerWeek, words) => {
    expect(runningCost(inrPerWeek)).toBe(words);
  });
});

describe('ledgerRule', () => {
  it('keeps the signed amounts of a swap that moves every ledger', () => {
    expect(ledgerRule(184, 0.83, -7)).toBe(
      'about 184 µg less inhaled, 0.83 g less street PM2.5 and -7 kg less CO₂ per week (negative means more)',
    );
  });
  it('says "no change" for a zero ledger and puts "about" before the first amount', () => {
    expect(ledgerRule(7900, 0.28, 0)).toBe(
      'about 7900 µg less inhaled, 0.28 g less street PM2.5 and no change in CO₂ per week (negative means more)',
    );
    expect(ledgerRule(0, 0.12, -3.5)).toBe(
      'no change in inhaled PM2.5, about 0.12 g less street PM2.5 and -3.5 kg less CO₂ per week (negative means more)',
    );
    expect(ledgerRule(0, 0, 0)).toBe(
      'no change in inhaled PM2.5, no change in street PM2.5 and no change in CO₂ per week (negative means more)',
    );
  });
  it('is the rule every priced swap logs, with its own weekly numbers', () => {
    const plan = planOf(dwarka());
    expect(plan.swaps.length).toBeGreaterThan(0);
    for (const swap of plan.swaps) {
      const { breatheLessUgPerWeek, emitLessPm25GPerWeek, emitLessCo2KgPerWeek } = swap;
      expect(plan.trace.find((entry) => entry.id === swap.traceIds[0])?.rule).toBe(
        `${swap.title}: ${ledgerRule(breatheLessUgPerWeek.mid, emitLessPm25GPerWeek.mid, emitLessCo2KgPerWeek.mid)}.`,
      );
    }
  });
});

describe('CO₂ in what core shows a family', () => {
  it('is written with the subscript in plans, facts, notices and the copy tables, never "CO2"', () => {
    const shown = SAMPLES.flatMap(({ household }) => {
      const plan = planOf(household);
      return [
        JSON.stringify(plan),
        ...planFacts(plan, 'today').lines,
        ...planFacts(plan, 'tomorrow').lines,
        ...buildAdvisory(society, plan).notice,
        ...HOME_SWAPS.map((spec) => spec.detail(household.home)),
      ];
    });
    const tables = [MODE_EMISSION, HABIT_PROFILE, SOURCES].map((table) => JSON.stringify(table));
    const texts = [...shown, ...tables];
    expect(texts.filter((text) => text.includes('CO2'))).toEqual([]);
    expect(texts.filter((text) => text.includes('CO₂')).length).toBeGreaterThan(SAMPLES.length);
  });
});
