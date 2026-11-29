/**
 * Plan facts: the sentences the model is allowed to know about one planned day.
 *
 * Responsibility: one self-contained sentence per fact, every number printed as the screen prints
 * it (the plan's own rounded values), so a model can only repeat the engine and the faithfulness
 * guard accepts exactly these numbers; the same sentences grouped by topic for the offline
 * explainer. Boundary: pure; the order of `lines` is the order the prompts show.
 */
import { categoryLabel } from '../domain/air/naqi.js';
import { DAY_WORD_BY_LANGUAGE, MASK_TEXT, POLLUTANT_LABEL } from '../domain/copy.js';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { savingRange } from '../range.js';
import { clockOf, MINUTES_PER_HOUR, type PlanDay, type Range } from '../schemas/common.js';
import type {
  AirWindow,
  DaySummary,
  Decision,
  Grap,
  HouseholdPlan,
  IndoorPlan,
  Swap,
} from '../schemas/plan.js';
import { airingAction, purifierAction } from './day/summary.js';
import type { PlanFacts } from './facts.js';
import { orderSwaps } from './impact/rank.js';
import { lessOrMore, noChangeIn, runningCost } from './impact/words.js';
import { highHoursOn } from './indoor.js';
import { windowPhrase } from './windows.js';

/** The swaps the model sees: the same top three the Swaps tab starts with. */
const TOP_SWAPS = 3;

const spread = (range: Range, unit: string): string =>
  `${range.mid} ${unit} (range ${range.low} to ${range.high})`;

function windowLine(kind: string, window: AirWindow): string {
  return `${kind} window on ${window.day}: ${windowPhrase(window)}.`;
}

function aqiLine(summary: DaySummary): string {
  return `AQI estimate on ${summary.day}: ${summary.aqi} (${categoryLabel(summary.category)}), mainly ${POLLUTANT_LABEL[summary.dominant]}, from a 24-hour mean PM2.5 of ${summary.meanPm25} µg/m³ for the 24 hours ending 16:00.`;
}

function hourlyLine(plan: HouseholdPlan, day: PlanDay): string {
  const hourly = plan.hours
    .filter((hour) => hour.day === day)
    .map((hour) => `${clockOf(hour.hour * MINUTES_PER_HOUR)} ${hour.pm25} (AQI ${hour.aqi})`)
    .join('; ');
  return `Hourly PM2.5 in µg/m³ on ${day} with the hourly AQI estimate: ${hourly}.`;
}

/** A decision in one sentence; `name` is how the outing is named ("Outing r1" for the model, "Plan" for a family). */
function decisionLine(decision: Decision, name: string): string {
  const { current, suggested } = decision;
  const saved = savingRange(current.doseUg, suggested.doseUg);
  const how = `${MODE_EMISSION[current.mode].label} at ${current.start} now, ${MODE_EMISSION[suggested.mode].label} at ${suggested.start} suggested`;
  const dose = saved.mid === 0 ? noChangeIn('dose') : `dose saved about ${spread(saved, 'µg')}`;
  return `${decision.reason} ${name}: ${how}; ${dose}; street PM2.5 ${suggested.emitPm25G.mid} g; mask: ${MASK_TEXT[decision.mask]}.`;
}

function doseLines(plan: HouseholdPlan, day: PlanDay): string[] {
  return plan.doses
    .filter((line) => line.day === day)
    .map(
      (line) =>
        `Person ${line.personId} (age band ${line.ageBand}) inhales about ${spread(line.currentUg, 'µg')} of PM2.5 over ${day} as now and ${spread(line.planUg, 'µg')} with the plan, ${line.savedPct}% less; roughly ${line.cigarettesCurrent} cigarettes a day now against ${line.cigarettesPlan} (rough).`,
    );
}

/** The room's facts (bedroom air, airing slot, purifier hours) and the day's actions about them. */
function homeLines(indoor: IndoorPlan, summary: DaySummary): { room: string[]; actions: string[] } {
  const { day } = summary;
  const airing = indoor.airing.find((window) => window.day === day);
  const highHours = highHoursOn(indoor, day);
  const room = [
    `Bedroom PM2.5 overnight is about ${indoor.bedroomPm25Without.mid} µg/m³ without the purifier plan and ${indoor.bedroomPm25With.mid} µg/m³ with it; the purifier is ${indoor.purifierStatus} and the bedroom needs ${indoor.neededCadrM3h} m³/h.`,
  ];
  const actions: string[] = [];
  if (airing !== undefined) {
    room.push(`Air each room for ${indoor.airingMinutes} minutes at ${airing.start} on ${day}.`);
    actions.push(airingAction(airing, summary.category));
  }
  if (highHours > 0) {
    room.push(
      `Run the purifier on high for ${highHours} hours today, starting ${indoor.runOnHigh[0]}.`,
    );
    actions.push(purifierAction(highHours));
  }
  return { room, actions };
}

function cutLines(indoor: IndoorPlan): string[] {
  return indoor.sourceCuts.map(
    (cut) =>
      `${HABIT_PROFILE[cut.habit].cutTitle}: it adds about ${cut.addsPm25.mid} µg/m³ to home air. ${cut.advice}`,
  );
}

function grapLines(grap: Grap): string[] {
  if (!grap.applies) return [];
  return [
    `GRAP (Delhi NCR): the forecast implies Stage ${grap.impliedStage} from a worst daily AQI estimate of ${grap.basisAqi}; CAQM announces the actual stage. ${grap.restrictions.join(' ')}`.trim(),
  ];
}

function swapLine(swap: Swap, rank: number): string {
  return `Swap ${rank}: ${swap.title}. Per week: ${lessOrMore(swap.breatheLessUgPerWeek.mid, 'µg', 'inhaled PM2.5')}, ${lessOrMore(swap.emitLessPm25GPerWeek.mid, 'g', 'street PM2.5')}, ${lessOrMore(swap.emitLessCo2KgPerWeek.mid, 'kg', 'CO₂')}; ${runningCost(swap.costInrPerWeek)}; effort ${swap.effort}.`;
}

function ledgerLine(ledger: HouseholdPlan['ledger']): string {
  const breathe = ledger.breatheLessUgPerWeek;
  // A zero middle estimate reads "no change", without a range around it (as the decision line).
  const range = breathe.mid === 0 ? '' : ` (range ${breathe.low} to ${breathe.high})`;
  return `Whole plan per week: ${lessOrMore(breathe.mid, 'µg', 'inhaled PM2.5')}${range}, ${lessOrMore(ledger.emitLessPm25GPerWeek.mid, 'g', 'street PM2.5')}, ${lessOrMore(ledger.emitLessCo2KgPerWeek.mid, 'kg', 'CO₂')}.`;
}

function missingDay(day: PlanDay): PlanFacts {
  const line = `${DAY_WORD_BY_LANGUAGE.en[day]} is not in the forecast, so there is no plan for it.`;
  const sections = {
    headline: [line],
    actions: [],
    aqi: [],
    windows: [],
    outings: [],
    home: [],
    week: [],
  };
  return { day, lines: [line], sections };
}

/**
 * The facts for one planned day (a single "not in the forecast" sentence when the day is missing).
 * @example
 * planFacts(plan, 'today').lines[0]; // 'Today: poor air. AQI estimate 245 (mainly PM2.5), …'
 */
export function planFacts(plan: HouseholdPlan, day: PlanDay): PlanFacts {
  const summary = plan.days.find((entry) => entry.day === day);
  if (summary === undefined) return missingDay(day);
  const ofDay = (window: AirWindow): boolean => window.day === day;
  const windows = [
    ...plan.cleanest.filter(ofDay).map((window) => windowLine('Cleanest', window)),
    ...plan.worst.filter(ofDay).map((window) => windowLine('Worst', window)),
  ];
  const decisions = plan.decisions.filter((decision) => decision.day === day);
  const home = homeLines(plan.indoor, summary);
  const aqi = aqiLine(summary);
  const grap = grapLines(plan.grap);
  const ledger = ledgerLine(plan.ledger);
  const lines = [
    summary.headline,
    ...summary.actions,
    aqi,
    hourlyLine(plan, day),
    ...windows,
    `Calibration: ${plan.calibration.note}`,
    ...decisions.map((decision) => decisionLine(decision, `Outing ${decision.routineId}`)),
    ...doseLines(plan, day),
    ...home.room,
    ...cutLines(plan.indoor),
    ...grap,
    ...plan.sensitiveNotes,
    ...orderSwaps(plan.swaps)
      .slice(0, TOP_SWAPS)
      .map((swap, index) => swapLine(swap, index + 1)),
    ledger,
  ];
  const sections = {
    headline: [summary.headline],
    actions: summary.actions,
    aqi: [aqi],
    windows,
    outings: decisions.map((decision) => decisionLine(decision, 'Plan')),
    home: [...home.actions, ...home.room],
    week: [...grap, ledger],
  };
  return { day, lines, sections };
}
