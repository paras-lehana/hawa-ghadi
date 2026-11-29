/**
 * The community advisory: when a society, school or office should hold its outdoor activities,
 * what the implied GRAP stage restricts, and what the group keeps off the street if some
 * households switch how they travel.
 *
 * Responsibility: the cleanest slot of each activity's own length inside its allowed hours, the
 * group's weekly totals and a ready-to-share notice. Boundary: pure; it reads the plan already built
 * for the same place and adds no number the engines did not compute.
 */
import { GRAP_STAGES } from '../domain/air/grap.js';
import {
  DISCLAIMER,
  GROUP_ACTIVITY_PROFILE,
  type GroupActivityProfile,
  SLOT_ADVICE,
} from '../domain/copy.js';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import { roundRange, savingRange, scaleRange } from '../range.js';
import type { CommunityAdvisory, CommunityInput } from '../schemas/community.js';
import { MAX_NOTICE_LINES, MAX_TRACE_REFS } from '../schemas/limits.js';
import type { AirWindow, HouseholdPlan } from '../schemas/plan.js';
import { tripEmission } from './emissions.js';
import { lessOrMore } from './impact/words.js';
import { TRACE_IDS } from './trace.js';
import { cleanestWindow, windowPhrase } from './windows.js';

/** A household makes the trip twice a day (there and back) on five days a week: a school or office week. */
const TRIPS_PER_DAY = 2;
const WORKDAYS_PER_WEEK = 5;
/** The plan entries a notice cites: how the air numbers were calibrated, and the GRAP stage. */
const ADVISORY_TRACE_IDS: ReadonlySet<string> = new Set([TRACE_IDS.calibration, TRACE_IDS.grap]);
/** One traveller per switching household: the collective ledger counts households, not passengers. */
const TRAVELLERS_PER_HOUSEHOLD = 1;

function slotLine(profile: GroupActivityProfile, day: string, window: AirWindow): string {
  return `${profile.label}, ${day}: ${windowPhrase(window)}. ${SLOT_ADVICE[window.category]}`;
}

/**
 * The advisory for an organiser's group, from the plan for the same place.
 * @example
 * buildAdvisory({ kind: 'society', name: 'Green Valley', households: 200, adoption: 0.2, activities: ['walking-group'], usualMode: 'car-windows-open', switchTo: 'metro', tripKm: 12 }, plan).collective.switchingHouseholds; // 40
 */
export function buildAdvisory(input: CommunityInput, plan: HouseholdPlan): CommunityAdvisory {
  const activityWindows = input.activities.flatMap((activity) => {
    const profile = GROUP_ACTIVITY_PROFILE[activity];
    return plan.days.flatMap(({ day }) => {
      const window = cleanestWindow(plan.hours, day, profile);
      return window === undefined
        ? []
        : [{ activity, day, window, advice: slotLine(profile, day, window) }];
    });
  });
  const switching = Math.round(input.households * input.adoption);
  const now = tripEmission(input.usualMode, input.tripKm, TRAVELLERS_PER_HOUSEHOLD);
  const next = tripEmission(input.switchTo, input.tripKm, TRAVELLERS_PER_HOUSEHOLD);
  const trips = switching * TRIPS_PER_DAY * WORKDAYS_PER_WEEK;
  const collective = {
    switchingHouseholds: switching,
    emitLessPm25GPerWeek: roundRange(scaleRange(savingRange(now.pm25G, next.pm25G), trips), 1),
    emitLessCo2KgPerWeek: roundRange(scaleRange(savingRange(now.co2Kg, next.co2Kg), trips), 1),
  };
  const { grap } = plan;
  const stage = grap.impliedStage === 0 ? undefined : GRAP_STAGES[grap.impliedStage];
  const grapLine = !grap.applies
    ? []
    : [
        stage === undefined
          ? `GRAP (Delhi NCR): the forecast implies no stage (worst daily AQI estimate ${grap.basisAqi}).`
          : `GRAP (Delhi NCR): the forecast implies ${stage.name}. CAQM announces the actual stage; check caqm.nic.in.`,
      ];
  const groupLine = `If ${switching} of ${input.households} households go ${MODE_EMISSION[input.switchTo].label} instead of ${MODE_EMISSION[input.usualMode].label} for a ${input.tripKm} km trip (${TRIPS_PER_DAY} trips a day, ${WORKDAYS_PER_WEEK} days a week), the street gets about ${lessOrMore(collective.emitLessPm25GPerWeek.mid, 'g', 'PM2.5')} and ${lessOrMore(collective.emitLessCo2KgPerWeek.mid, 'kg', 'CO2')} a week.`;
  const head = [`Smog notice: ${input.name}`, ...plan.days.map((day) => day.headline)];
  const tail = [...grapLine, groupLine, DISCLAIMER];
  // The notice fits one printed page: the activity lines take whatever room the fixed lines leave.
  const windowLines = activityWindows
    .map((entry) => entry.advice)
    .slice(0, MAX_NOTICE_LINES - head.length - tail.length);
  return {
    title: `Smog advisory for ${input.name}`,
    activityWindows,
    grap,
    collective,
    notice: [...head, ...windowLines, ...tail],
    traceIds: plan.trace
      .filter((entry) => ADVISORY_TRACE_IDS.has(entry.id))
      .map((entry) => entry.id)
      .slice(0, MAX_TRACE_REFS),
  };
}
