/**
 * Tests for the plan facts (plan-facts.ts).
 *
 * Responsibility: pin one sentence per fact with the plan's own numbers, the right day's lines and nothing the engine did not compute. Boundary: expected numbers are read from the plan, never retyped.
 */
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../domain/samples.js';
import { planFacts } from '../engine/plan-facts.js';
import { savingRange } from '../range.js';
import { dwarka, flatAir, planOf } from './helpers.js';

const plan = planOf(dwarka());
const today = planFacts(plan, 'today');
const text = today.lines.join('\n');

describe('planFacts', () => {
  it('opens with the day headline and carries the day, index estimate and calibration note', () => {
    expect(today.day).toBe('today');
    expect(today.lines[0]).toBe(plan.days[0]?.headline);
    expect(text).toContain(`AQI estimate on today: ${plan.days[0]?.aqi}`);
    expect(text).toContain(`Calibration: ${plan.calibration.note}`);
  });
  it('lists all 24 hours of the day with their PM2.5 and hourly index estimate', () => {
    const hourly = today.lines.find((line) => line.startsWith('Hourly PM2.5'));
    expect(hourly?.match(/\d\d:00 /g)).toHaveLength(24);
    const noon = plan.hours[12];
    expect(hourly).toContain(`12:00 ${noon?.pm25} (AQI ${noon?.aqi})`);
  });
  it('gives the cleanest and worst windows of that day with their PM2.5', () => {
    const cleanest = plan.cleanest[0];
    expect(text).toContain(
      `Cleanest window on today: ${cleanest?.start} to ${cleanest?.end}, PM2.5 about ${cleanest?.meanPm25} µg/m³`,
    );
    expect(today.lines.filter((line) => line.startsWith('Worst window'))).toHaveLength(1);
  });
  it('states each decision with both start times and the dose saved, as the card prints it', () => {
    const decisions = plan.decisions.filter((decision) => decision.day === 'today');
    for (const decision of decisions) {
      const saved = savingRange(decision.current.doseUg, decision.suggested.doseUg);
      const line = today.lines.find((entry) => entry.startsWith(decision.reason));
      expect(line).toContain(`${decision.current.start} now`);
      expect(line).toContain(`${decision.suggested.start} suggested`);
      expect(line).toContain(
        `dose saved about ${saved.mid} µg (range ${saved.low} to ${saved.high})`,
      );
    }
    expect(today.lines.filter((line) => line.includes(' suggested; dose saved'))).toHaveLength(
      decisions.length,
    );
  });
  it('gives each person their dose line, the indoor plan, GRAP, safety notes, the top three swaps and the ledger', () => {
    expect(today.lines.filter((line) => line.startsWith('Person '))).toHaveLength(
      dwarka().people.length,
    );
    expect(text).toContain(`the bedroom needs ${plan.indoor.neededCadrM3h} m³/h`);
    expect(text).toContain(
      `GRAP (Delhi NCR): the forecast implies Stage ${plan.grap.impliedStage}`,
    );
    for (const note of plan.sensitiveNotes) expect(today.lines).toContain(note);
    expect(today.lines.filter((line) => line.startsWith('Swap '))).toHaveLength(3);
    expect(today.lines.at(-1)).toContain(
      `range ${plan.ledger.breatheLessUgPerWeek.low} to ${plan.ledger.breatheLessUgPerWeek.high}`,
    );
  });
  it('words a trade-off as "more" and never as a saving', () => {
    const swap = plan.swaps.find((entry) => entry.emitLessCo2KgPerWeek.mid < 0);
    expect(swap).toBeDefined();
    expect(text).toContain(
      plan.ledger.emitLessCo2KgPerWeek.mid < 0 ? 'kg more CO2' : 'kg less CO2',
    );
  });
  it('speaks of tomorrow in tomorrow’s numbers and runs the purifier on high for today only', () => {
    const owned = planOf(SAMPLES[2]?.household ?? dwarka());
    const tomorrow = planFacts(owned, 'tomorrow');
    expect(tomorrow.lines[0]).toBe(owned.days[1]?.headline);
    expect(tomorrow.lines.join(' ')).not.toContain('Run the purifier on high');
    expect(planFacts(owned, 'today').lines.join(' ')).toContain('Run the purifier on high');
  });
  it('leaves GRAP and the purifier out for a home outside the NCR without one', () => {
    const lucknow = planFacts(planOf(SAMPLES[1]?.household ?? dwarka()), 'today').lines.join(' ');
    expect(lucknow).not.toContain('GRAP');
    expect(lucknow).not.toContain('Run the purifier on high');
  });
  it('says so, in one line, when the day is not in the forecast', () => {
    const short = planOf(dwarka(), flatAir(150, { count: 30 }));
    expect(planFacts(short, 'tomorrow').lines).toEqual([
      'Tomorrow is not in the forecast, so there is no plan for it.',
    ]);
  });
  it('has no empty, undefined or NaN sentence, and is the same every time', () => {
    expect(today.lines.every((line) => line.trim() !== '' && !/undefined|NaN/.test(line))).toBe(
      true,
    );
    expect(planFacts(plan, 'today')).toEqual(today);
  });
});
