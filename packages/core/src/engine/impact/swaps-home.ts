/**
 * Home swaps priced per week: cooking fuel, purifier, sealing and the smoky habits.
 *
 * Responsibility: for each swap in the domain catalogue that applies to this home and fits its
 * budget, re-run the indoor model with the home the swap would make and price the difference: the
 * inhaled PM2.5 the household saves (planned outings kept, every person, every planned day, the
 * average day counted seven days a week), the street PM2.5 and CO2 per week, the running cost, and
 * the one-off cost in the text. Boundary: pure; effects and trade-offs come from the catalogue
 * (induction removes indoor smoke but adds CO2 on today's grid), never from here.
 */
import { BUDGET_CAP_INR } from '../../domain/exposure/indoor-model.js';
import { HOME_SWAPS, type HomeSwapSpec } from '../../domain/home/swaps.js';
import { clipText, formatInr, roundTo } from '../../format.js';
import { roundRange, savingRange, scaleRange, sumRanges } from '../../range.js';
import type { PlanDay, Range } from '../../schemas/common.js';
import type { Budget, Home, Person } from '../../schemas/household.js';
import { MAX_LINE_CHARS } from '../../schemas/limits.js';
import type { Swap } from '../../schemas/plan.js';
import { dayExposure, type PersonOuting } from '../doses.js';
import { indoorByPick } from '../indoor.js';
import type { TraceLog } from '../trace.js';
import { betterLedgers } from './rank.js';

/** A home change works every day of the week, whatever the planned days are. */
const HOME_DAYS_PER_WEEK = 7;

export interface HomeSwapInput {
  readonly home: Home;
  readonly people: readonly Person[];
  readonly days: readonly PlanDay[];
  /** Calibrated hourly PM2.5 over the plan hours. */
  readonly outdoor: readonly number[];
  /** A person's outings on a day under the plan (their doses at home are re-priced around them). */
  readonly outingsOf: (personId: string, day: PlanDay) => readonly PersonOuting[];
  readonly trace: TraceLog;
}

/** A priced one-off cost fits the budget; an unpriced one is offered unless the family wants to spend nothing. */
function affordable(spec: HomeSwapSpec, budget: Budget): boolean {
  const cap = BUDGET_CAP_INR[budget];
  return spec.capexInr === null ? cap > 0 : spec.capexInr <= cap;
}

/** The household's inhaled PM2.5 over the planned days (µg) in a home, planned outings kept. */
function householdDose(input: HomeSwapInput, home: Home): Range {
  // Efficiency: one indoor model run per home, shared by every person and day.
  const indoor = indoorByPick(input.outdoor, home, true);
  return sumRanges(
    input.days.flatMap((day) =>
      input.people.map(
        (person) => dayExposure(person.ageBand, day, input.outingsOf(person.id, day), indoor).dose,
      ),
    ),
  );
}

function oneOffText(spec: HomeSwapSpec): string {
  return spec.capexInr === null || spec.capexInr === 0
    ? ''
    : ` One-off cost about ${formatInr(spec.capexInr)}.`;
}

/**
 * Every applicable, affordable home swap with its weekly ledgers and a trace entry each, in
 * catalogue order (the caller ranks).
 * @example
 * homeSwaps(input).map((swap) => swap.id); // ['cook-induction', 'purifier-buy', 'seal-gaps', 'cut-incense']
 */
export function homeSwaps(input: HomeSwapInput): Swap[] {
  const { home, trace } = input;
  const before = householdDose(input, home);
  return HOME_SWAPS.filter((spec) => spec.applies(home) && affordable(spec, home.budget)).flatMap(
    (spec): Swap[] => {
      const after = householdDose(input, spec.apply(home));
      const effect = spec.effect(home);
      const breatheLess = roundRange(
        scaleRange(savingRange(before, after), HOME_DAYS_PER_WEEK / input.days.length),
        0,
      );
      const emitPm25 = roundRange(scaleRange(effect.pm25G, HOME_DAYS_PER_WEEK), 2);
      const emitCo2 = roundRange(scaleRange(effect.co2Kg, HOME_DAYS_PER_WEEK), 2);
      // Sealing a home that has its own smoke sources can trap more of it: a swap that helps no ledger is not offered.
      if (betterLedgers([breatheLess, emitPm25, emitCo2]) === 0) return [];
      // A saving is positive in the effect table; the contract's cost is positive when it costs more.
      const costInrPerWeek =
        effect.inr === null ? null : roundTo(0 - effect.inr * HOME_DAYS_PER_WEEK, 0);
      const id = trace.add({
        id: `swap-${spec.id}`,
        rule: `${spec.title}: about ${breatheLess.mid} µg less inhaled, ${emitPm25.mid} g less street PM2.5 and ${emitCo2.mid} kg less CO2 per week (negative means more).`,
        inputs: [
          {
            label: 'Home before',
            value: `${home.cooking}, ${home.windowSeal} windows, purifier ${home.purifierCadrM3h} m³/h`,
          },
          {
            label: 'Weekly running cost',
            value: costInrPerWeek === null ? 'no price found' : formatInr(costInrPerWeek),
          },
        ],
        formula:
          'saved dose = household dose now − with the swap (indoor model re-run, same outings) × 7 ÷ planned days; street = daily table value × 7',
        sourceIds: spec.sourceIds,
        grade: 'D',
      });
      return [
        {
          id: spec.id,
          group: spec.group,
          title: spec.title,
          detail: clipText(`${spec.detail(home)}${oneOffText(spec)}`, MAX_LINE_CHARS),
          breatheLessUgPerWeek: breatheLess,
          emitLessPm25GPerWeek: emitPm25,
          emitLessCo2KgPerWeek: emitCo2,
          costInrPerWeek,
          effort: spec.effort,
          traceIds: [id],
        },
      ];
    },
  );
}
