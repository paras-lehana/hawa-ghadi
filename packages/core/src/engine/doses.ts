/**
 * Whole-day dose per person: the outings plus every hour at home, the way the family lives now and
 * the way the plan asks.
 *
 * Responsibility: dose = outings (from the exposure engine) + the hours not spent on an outing,
 * breathed at the home's indoor concentration (hour by hour, from the indoor model) at the sleep
 * rate overnight and the EPA background rate otherwise. Also the day's time-weighted exposure and
 * from it the rough cigarette equivalence (24-hour average / 22 µg/m³). Boundary: pure; masks
 * never reduce these numbers, and the cigarette figure is a communication device, not a risk.
 */
import { CIGARETTE_UGM3 } from '../domain/exposure/inhalation.js';
import { PERCENT } from '../domain/units.js';
import { roundTo } from '../format.js';
import { rangeOf, roundRange, type RangePick } from '../range.js';
import { HOURS_PER_DAY, MINUTES_PER_HOUR, type PlanDay, type Range } from '../schemas/common.js';
import type { AgeBand, Person } from '../schemas/household.js';
import type { DoseLine } from '../schemas/plan.js';
import { backgroundRate, breathingRate, type Exposure } from './exposure.js';
import { isNightHour, type IndoorByPick } from './room-air.js';
import type { TraceLog } from './trace.js';
import { dayOffsetHours } from './windows.js';

/** One outing of one person on one day. */
export interface PersonOuting {
  readonly startMin: number;
  readonly minutes: number;
  readonly exposure: Exposure;
}

/** Minutes of `hour` that the outings cover. */
function busyMinutes(outings: readonly PersonOuting[], hour: number): number {
  const from = hour * MINUTES_PER_HOUR;
  const to = from + MINUTES_PER_HOUR;
  return outings.reduce(
    (sum, outing) =>
      sum +
      Math.max(0, Math.min(to, outing.startMin + outing.minutes) - Math.max(from, outing.startMin)),
    0,
  );
}

/**
 * A person's dose over one day (µg) and time-weighted exposure (µg/m³ over 24 hours, middle scenario).
 * @example
 * dayExposure('16-60', 'today', [], indoorSeries).dose.mid; // the day indoors
 */
export function dayExposure(
  ageBand: AgeBand,
  day: PlanDay,
  outings: readonly PersonOuting[],
  indoor: IndoorByPick,
): { dose: Range; twa: number } {
  const offset = dayOffsetHours(day);
  const homeHours = Array.from({ length: HOURS_PER_DAY }, (_unused, hour) => ({
    hour,
    // Two outings of one person can overlap; the hour at home never goes below nothing.
    at: Math.max(0, MINUTES_PER_HOUR - busyMinutes(outings, hour)) / MINUTES_PER_HOUR,
  }));
  const home = (pick: RangePick): number =>
    homeHours.reduce((sum, { hour, at }) => {
      const rate = isNightHour(hour)
        ? breathingRate(ageBand, 'sleep', pick)
        : backgroundRate(ageBand, pick);
      return sum + (indoor[pick][offset + hour] ?? 0) * rate * at;
    }, 0);
  const outDose = (pick: RangePick): number =>
    outings.reduce((sum, o) => sum + o.exposure.dose[pick], 0);
  const homeExpo = homeHours.reduce(
    (sum, { hour, at }) => sum + (indoor.mid[offset + hour] ?? 0) * at,
    0,
  );
  const expo = outings.reduce((sum, o) => sum + o.exposure.expo, 0) + homeExpo;
  return { dose: rangeOf((pick) => outDose(pick) + home(pick)), twa: expo / HOURS_PER_DAY };
}

export interface DoseLineInput {
  readonly person: Person;
  readonly day: PlanDay;
  readonly current: readonly PersonOuting[];
  readonly planned: readonly PersonOuting[];
  readonly indoorNow: IndoorByPick;
  readonly indoorPlan: IndoorByPick;
  readonly trace: TraceLog;
}

/**
 * The Breathe-less line for one person and one day, with its trace entry.
 * @example
 * doseLine({ person, day: 'today', current, planned, indoorNow, indoorPlan, trace }).savedPct; // 11.2
 */
export function doseLine(input: DoseLineInput): DoseLine {
  const { person, day, trace } = input;
  const now = dayExposure(person.ageBand, day, input.current, input.indoorNow);
  const plan = dayExposure(person.ageBand, day, input.planned, input.indoorPlan);
  const savedPct =
    now.dose.mid > 0
      ? Math.min(PERCENT, Math.max(0, ((now.dose.mid - plan.dose.mid) / now.dose.mid) * PERCENT))
      : 0;
  const cigarettes = (twa: number): number => roundTo(twa / CIGARETTE_UGM3, 1);
  const id = trace.add({
    id: `dose-${person.id}-${day}`,
    rule: `${person.label} breathes in about ${Math.round(now.dose.mid)} µg of PM2.5 over ${day} as now, and about ${Math.round(plan.dose.mid)} µg with the plan (${roundTo(savedPct, 0)}% less); roughly ${cigarettes(now.twa)} cigarettes against ${cigarettes(plan.twa)} (rough).`,
    inputs: [
      { label: 'Age band', value: person.ageBand },
      { label: 'Indoor hours', value: 'every hour not on an outing, at the home concentration' },
      {
        label: '24-hour exposure',
        value: `${roundTo(now.twa, 0)} to ${roundTo(plan.twa, 0)} µg/m³ time-weighted`,
      },
    ],
    formula: `dose = outings + Σ hours at home × C_in × breathing rate; cigarettes = 24-hour average / ${CIGARETTE_UGM3}`,
    sourceIds: ['epa-efh', 'goel-2015', 'liao-2019', 'berkeley-earth'],
    grade: 'B',
  });
  return {
    personId: person.id,
    day,
    ageBand: person.ageBand,
    currentUg: roundRange(now.dose, 0),
    planUg: roundRange(plan.dose, 0),
    savedPct: roundTo(savedPct, 1),
    cigarettesCurrent: cigarettes(now.twa),
    cigarettesPlan: cigarettes(plan.twa),
    traceIds: [id],
  };
}
