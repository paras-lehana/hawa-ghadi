/**
 * Plan test fixtures: a household and its plan, both derived from core.
 *
 * Responsibility: give every plan test the same inputs and let core's own engine produce the plan
 * (never a hand-made plan, so the tests cannot drift from the contract): a sample household, the
 * labelled typical winter day for its place on a pinned date, and `buildPlan` over them. Boundary:
 * test-only; only the inputs are pinned here (the date, the sample, a reading to calibrate with).
 */
import { typicalWinterDay, SAMPLES } from '@hawa-ghadi/core/domain';
import { buildPlan } from '@hawa-ghadi/core/engine';
import type { AirSeries, Household, HouseholdPlan, Reading } from '@hawa-ghadi/core/schemas';

/** The pinned "today" of every plan test. */
export const TODAY = '2026-11-19';

/** A station reading dated today, high enough that calibration visibly changes the plan. */
export const READING: Reading = {
  kind: 'pm25',
  value: 180,
  date: TODAY,
  at: '07:30',
  source: 'cpcb-station',
};

/** A sample household by position (0 = the Dwarka family). */
export function sampleHousehold(index = 0): Household {
  const sample = SAMPLES[index];
  if (sample === undefined) throw new Error(`core ships no sample ${index}`);
  return sample.household;
}

/** The labelled typical winter day for a household's place. */
export function airFor(household: Household): AirSeries {
  return typicalWinterDay(household.place.lat, household.place.lon, TODAY);
}

/**
 * The plan core builds for a household on the typical winter day.
 * @example
 * const plan = planFor(sampleHousehold());
 */
export function planFor(household: Household): HouseholdPlan {
  const built = buildPlan({ household, air: airFor(household), today: TODAY });
  if (!built.ok) throw new Error(built.error.message);
  return built.value;
}
