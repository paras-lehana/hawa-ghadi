/**
 * Plan facts: the sentences the model is allowed to know about one planned day.
 *
 * Responsibility: flatten a `HouseholdPlan` into one self-contained sentence per fact, with every
 * number printed exactly as the screen prints it (the plan's own rounded values, nothing
 * recomputed), so the explainer and Ask can only say what the engine computed and the faithfulness
 * guard can accept exactly the numbers found here. Order: day headline and actions, the air (index,
 * hourly values, cleanest and worst windows, calibration), each decision, each person's dose, the
 * indoor plan, GRAP, safety notes, the top three swaps and the weekly ledger. Boundary: pure; a
 * type lives in facts.ts, the words here.
 */
import { AQI_CATEGORY_INFO } from '../domain/air/naqi.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import type { MaskAdvice } from '../domain/exposure/masks.js';
import { savingRange } from '../range.js';
import { MINUTES_PER_HOUR, type PlanDay, type Range } from '../schemas/common.js';
import type { AirWindow, AqiCategory, Decision, HouseholdPlan, Swap } from '../schemas/plan.js';
import { clockOf } from '../dates.js';
import { DAY_WORD, POLLUTANT_LABEL } from './day/summary.js';
import type { PlanFacts } from './facts.js';
import { orderSwaps } from './impact/rank.js';
import { lessOrMore } from './impact/words.js';

/** The swaps the model sees: the same top three the Swaps tab starts with. */
const TOP_SWAPS = 3;

const MASK_TEXT: Readonly<Record<MaskAdvice, string>> = {
  'none-needed': 'no mask needed',
  'n95-recommended': 'a close-fitting N95 is recommended',
  'n95-strongly': 'a close-fitting N95 is strongly advised',
  'avoid-outing': 'avoid the outing',
};

const categoryWord = (category: AqiCategory): string =>
  AQI_CATEGORY_INFO[category].label.en.toLowerCase();
const spread = (range: Range, unit: string): string =>
  `${range.mid} ${unit} (range ${range.low} to ${range.high})`;

function windowLine(kind: string, window: AirWindow): string {
  return `${kind} window on ${window.day}: ${window.start} to ${window.end}, PM2.5 about ${window.meanPm25} µg/m³ (AQI estimate ${window.meanAqi}, ${categoryWord(window.category)}).`;
}

function decisionLine(decision: Decision): string {
  const { current, suggested } = decision;
  const saved = savingRange(current.doseUg, suggested.doseUg);
  const how = `${MODE_EMISSION[current.mode].label} at ${current.start} now, ${MODE_EMISSION[suggested.mode].label} at ${suggested.start} suggested`;
  return `${decision.reason} Outing ${decision.routineId}: ${how}; dose saved about ${spread(saved, 'µg')}; street PM2.5 ${suggested.emitPm25G.mid} g; mask: ${MASK_TEXT[decision.mask]}.`;
}

function swapLine(swap: Swap, rank: number): string {
  const cost =
    swap.costInrPerWeek === null
      ? 'cost not priced'
      : `running cost ₹${swap.costInrPerWeek} a week (negative saves)`;
  return `Swap ${rank}: ${swap.title}. Per week: ${lessOrMore(swap.breatheLessUgPerWeek.mid, 'µg', 'inhaled PM2.5')}, ${lessOrMore(swap.emitLessPm25GPerWeek.mid, 'g', 'street PM2.5')}, ${lessOrMore(swap.emitLessCo2KgPerWeek.mid, 'kg', 'CO2')}; ${cost}; effort ${swap.effort}.`;
}

/** The sentences about the home: bedroom air, purifier, airing and each smoky habit. */
function indoorLines(plan: HouseholdPlan, day: PlanDay): string[] {
  const { indoor } = plan;
  const airing = indoor.airing.find((window) => window.day === day);
  return [
    `Bedroom PM2.5 overnight is about ${indoor.bedroomPm25Without.mid} µg/m³ without the purifier plan and ${indoor.bedroomPm25With.mid} µg/m³ with it; the purifier is ${indoor.purifierStatus} and the bedroom needs ${indoor.neededCadrM3h} m³/h.`,
    ...(airing === undefined
      ? []
      : [`Air each room for ${indoor.airingMinutes} minutes at ${airing.start} on ${day}.`]),
    ...(day === 'today' && indoor.runOnHigh.length > 0
      ? [
          `Run the purifier on high for ${indoor.runOnHigh.length} hours today, starting ${indoor.runOnHigh[0]}.`,
        ]
      : []),
    ...indoor.sourceCuts.map(
      (cut) =>
        `${HABIT_PROFILE[cut.habit].cutTitle}: it adds about ${cut.addsPm25.mid} µg/m³ to home air. ${cut.advice}`,
    ),
  ];
}

/**
 * The facts for one planned day (a single "not in the forecast" line when the day is missing).
 * @example
 * planFacts(plan, 'today').lines[0]; // 'Today: poor air. AQI estimate 245 (mainly PM2.5), …'
 */
export function planFacts(plan: HouseholdPlan, day: PlanDay): PlanFacts {
  const summary = plan.days.find((entry) => entry.day === day);
  if (summary === undefined)
    return { day, lines: [`${DAY_WORD[day]} is not in the forecast, so there is no plan for it.`] };
  const dayHours = plan.hours.filter((hour) => hour.day === day);
  const hourly = dayHours
    .map((hour) => `${clockOf(hour.hour * MINUTES_PER_HOUR)} ${hour.pm25} (AQI ${hour.aqi})`)
    .join('; ');
  const { grap, ledger } = plan;
  const lines = [
    summary.headline,
    ...summary.actions,
    `AQI estimate on ${day}: ${summary.aqi} (${categoryWord(summary.category)}), mainly ${POLLUTANT_LABEL[summary.dominant]}, from a 24-hour mean PM2.5 of ${summary.meanPm25} µg/m³ for the 24 hours ending 16:00.`,
    `Hourly PM2.5 in µg/m³ on ${day} with the hourly AQI estimate: ${hourly}.`,
    ...plan.cleanest
      .filter((window) => window.day === day)
      .map((window) => windowLine('Cleanest', window)),
    ...plan.worst
      .filter((window) => window.day === day)
      .map((window) => windowLine('Worst', window)),
    `Calibration: ${plan.calibration.note}`,
    ...plan.decisions.filter((decision) => decision.day === day).map(decisionLine),
    ...plan.doses
      .filter((line) => line.day === day)
      .map(
        (line) =>
          `Person ${line.personId} (age band ${line.ageBand}) inhales about ${spread(line.currentUg, 'µg')} of PM2.5 over ${day} as now and ${spread(line.planUg, 'µg')} with the plan, ${line.savedPct}% less; roughly ${line.cigarettesCurrent} cigarettes a day now against ${line.cigarettesPlan} (rough).`,
      ),
    ...indoorLines(plan, day),
    ...(grap.applies
      ? [
          `GRAP (Delhi NCR): the forecast implies Stage ${grap.impliedStage} from a worst daily AQI estimate of ${grap.basisAqi}; CAQM announces the actual stage. ${grap.restrictions.join(' ')}`.trim(),
        ]
      : []),
    ...plan.sensitiveNotes,
    ...orderSwaps(plan.swaps)
      .slice(0, TOP_SWAPS)
      .map((swap, index) => swapLine(swap, index + 1)),
    `Whole plan per week: ${lessOrMore(ledger.breatheLessUgPerWeek.mid, 'µg', 'inhaled PM2.5')} (range ${ledger.breatheLessUgPerWeek.low} to ${ledger.breatheLessUgPerWeek.high}), ${lessOrMore(ledger.emitLessPm25GPerWeek.mid, 'g', 'street PM2.5')}, ${lessOrMore(ledger.emitLessCo2KgPerWeek.mid, 'kg', 'CO2')}.`,
  ];
  return { day, lines };
}
