/**
 * One planned day's headline and its short list of things to do.
 *
 * Responsibility: say, in plain sentences built only from the engine's own numbers, how the day's
 * air is (category, index estimate, 24-hour mean PM2.5, the cleanest two hours) and what to do first:
 * keep windows shut, air in the right slot, who skips the outing, who wears an N95, when the purifier
 * runs on high, what the implied GRAP stage restricts. Boundary: pure; most important action first,
 * at most six, and every number printed here is the number the screen prints.
 */
import { AIRING_MINUTES, NCDC_AIRING_HOURS } from '../../domain/exposure/indoor-model.js';
import { MASK_AQI_STEPS } from '../../domain/exposure/masks.js';
import { AQI_CATEGORY_INFO } from '../../domain/air/naqi.js';
import { clipText } from '../../format.js';
import type { Pollutant } from '../../schemas/air.js';
import { clockOf, MINUTES_PER_HOUR, type PlanDay } from '../../schemas/common.js';
import { MAX_LINE_CHARS, MAX_TRACE_REFS } from '../../schemas/limits.js';
import {
  AQI_CATEGORIES,
  type AirWindow,
  type DaySummary,
  type Decision,
  type Grap,
} from '../../schemas/plan.js';
import type { DayAqi } from './hours.js';

/** The words for the two planned days. */
export const DAY_WORD: Readonly<Record<PlanDay, string>> = { today: 'Today', tomorrow: 'Tomorrow' };

/** How a pollutant is written for a family. */
export const POLLUTANT_LABEL: Readonly<Record<Pollutant, string>> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO2',
  o3: 'ozone',
  co: 'CO',
  so2: 'SO2',
};

/** From this category up the day is poor: shut windows, air only in NCDC's hours. */
const POOR_FROM = AQI_CATEGORIES.indexOf('poor');
const MAX_DAY_ACTIONS = 6;

export interface DaySummaryInput {
  readonly day: DayAqi;
  readonly cleanest: AirWindow | undefined;
  readonly airing: AirWindow | undefined;
  /** The day's decisions. */
  readonly decisions: readonly Decision[];
  readonly labelOf: (routineId: string) => string;
  /** Hours the purifier runs on high today (0 for tomorrow or a home without one). */
  readonly purifierHighHours: number;
  readonly grap: Grap;
  readonly traceIds: readonly string[];
}

/** The outings of the day whose mask advice is one of `advice`, as a label list. */
function labelsWith(input: DaySummaryInput, advice: readonly Decision['mask'][]): string {
  return input.decisions
    .filter((decision) => advice.includes(decision.mask))
    .map((decision) => input.labelOf(decision.routineId))
    .join(', ');
}

/**
 * The day's headline, actions and trace ids.
 * @example
 * daySummary(input).headline; // 'Today: poor air. AQI estimate 245 (mainly PM2.5), 24-hour mean PM2.5 118 µg/m³. Best two hours outside: 14:00 to 16:00.'
 */
export function daySummary(input: DaySummaryInput): DaySummary {
  const { day, cleanest, airing, grap } = input;
  const poor = AQI_CATEGORIES.indexOf(day.category) >= POOR_FROM;
  const best =
    cleanest === undefined ? '' : ` Best two hours outside: ${cleanest.start} to ${cleanest.end}.`;
  const headline = `${DAY_WORD[day.day]}: ${AQI_CATEGORY_INFO[day.category].label.en.toLowerCase()} air. AQI estimate ${day.aqi} (mainly ${POLLUTANT_LABEL[day.dominant]}), 24-hour mean PM2.5 ${day.meanPm25} µg/m³.${best}`;
  const stay = labelsWith(input, ['avoid-outing']);
  const masks = labelsWith(input, ['n95-recommended', 'n95-strongly']);
  const slot = poor
    ? `between ${clockOf(NCDC_AIRING_HOURS.from * MINUTES_PER_HOUR)} and ${clockOf(NCDC_AIRING_HOURS.to * MINUTES_PER_HOUR)} (NCDC advice on days above AQI ${MASK_AQI_STEPS[0]})`
    : 'in the cleanest half hour';
  const actions = [
    poor ? 'Keep windows and doors shut except while airing.' : '',
    airing === undefined
      ? ''
      : `Air each room for ${AIRING_MINUTES} minutes at ${airing.start}, ${slot}.`,
    stay === '' ? '' : `Skip, shorten or move indoors: ${stay}.`,
    masks === '' ? '' : `Wear a close-fitting N95 (not a cloth or paper mask) for: ${masks}.`,
    input.purifierHighHours > 0
      ? `Run the purifier on high for ${input.purifierHighHours} hours today (night and the smoggiest hours).`
      : '',
    grap.applies && grap.impliedStage > 0
      ? `The forecast implies GRAP Stage ${grap.impliedStage}; CAQM announces the actual stage.`
      : '',
  ].filter((action) => action !== '');
  return {
    day: day.day,
    aqi: day.aqi,
    category: day.category,
    dominant: day.dominant,
    meanPm25: day.meanPm25,
    headline: clipText(headline, MAX_LINE_CHARS),
    actions: actions.slice(0, MAX_DAY_ACTIONS).map((action) => clipText(action, MAX_LINE_CHARS)),
    traceIds: input.traceIds.slice(0, MAX_TRACE_REFS),
  };
}
