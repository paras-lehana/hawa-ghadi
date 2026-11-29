/**
 * The findings behind "Why the hour matters": each figure computed from core's tables and tied to
 * its entry in the sources register, so the home page states nothing core does not hold.
 *
 * Responsibility: three facts (the day's swing, travel, breathing) as words, plus the numbers their
 * small charts draw. Boundary: pure; the words quote the tables' values, rounded for display only.
 */
import { HEAVY_SMOG_UGM3, INHALATION, MODE_EXPOSURE } from '@hawa-ghadi/core/domain';
import type { AgeBand, TravelMode } from '@hawa-ghadi/core/schemas';
import { AGE_BAND_LABELS, TRAVEL_MODE_LABELS } from '../../lib/labels';
import { formatAmount } from '../../lib/plan/numbers';
import { hourStart } from '../../lib/plan/time';
import type { TypicalClock } from './typical-clock';

export interface FactBar {
  readonly label: string;
  readonly value: number;
}

/** A day's hourly line with its lowest and highest hour, or labelled bars against a reference. */
export type FactFigure =
  | {
      readonly kind: 'line';
      readonly values: readonly number[];
      readonly lowest: number;
      readonly highest: number;
    }
  | {
      readonly kind: 'bars';
      readonly bars: readonly FactBar[];
      readonly unit: string;
      readonly reference?: FactBar;
    };

export interface TimingFact {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** The sources-register entry the figure comes from. */
  readonly sourceId: string;
  readonly chart: FactFigure;
}

/** The ways of travelling the travel fact compares, cleanest first, and where each one is. */
const TRAVEL_COMPARED = [
  ['car-closed-ac', 'in a closed car with AC'],
  ['metro', 'in the metro'],
  ['on-foot', 'on foot by the road'],
] as const satisfies readonly (readonly [TravelMode, string])[];
/** The age band the breathing fact describes. */
const CHILD_BAND: AgeBand = '6-10';
const LIST_WORDS = new Intl.ListFormat('en-IN', { type: 'conjunction' });

function daySwing(clock: TypicalClock): TimingFact {
  const values = [...clock.bars].sort((a, b) => a.hour - b.hour).map((bar) => bar.pm25);
  const peak = Math.max(...values);
  const low = Math.min(...values);
  const lowest = values.indexOf(low);
  const highest = values.indexOf(peak);
  return {
    id: 'day',
    title: `The worst hour carries ${formatAmount(peak / low)} times the fine particles of the cleanest`,
    text: `On a typical ${clock.city} winter day, PM2.5 peaks at ${hourStart(highest)} and is lowest at ${hourStart(lowest)}.`,
    sourceId: 'gani-2019',
    chart: { kind: 'line', values, lowest, highest },
  };
}

function travel(): TimingFact {
  const modes = TRAVEL_COMPARED.map(([mode, place]) => ({
    mode,
    place,
    ratio: MODE_EXPOSURE[mode].winter,
  }));
  const phrases = modes.map(({ place, ratio }) => `${formatAmount(ratio)} times ${place}`);
  return {
    id: 'travel',
    title: 'What you travel in changes what you breathe',
    text: `In heavy smog (outdoor PM2.5 above ${HEAVY_SMOG_UGM3} µg/m³), the air you breathe is about ${LIST_WORDS.format(phrases)}, compared with the air outside.`,
    sourceId: 'goel-2015',
    chart: {
      kind: 'bars',
      unit: '×',
      bars: modes.map(({ mode, ratio }) => ({ label: TRAVEL_MODE_LABELS[mode], value: ratio })),
      reference: { label: 'Outdoor air', value: 1 },
    },
  };
}

function breathing(): TimingFact {
  const [sitting] = INHALATION[CHILD_BAND].sedentary;
  const [active] = INHALATION[CHILD_BAND].moderate;
  return {
    id: 'breath',
    title: `A child at play breathes ${formatAmount(active / sitting)} times the air of a child sitting still`,
    text: `A ${AGE_BAND_LABELS[CHILD_BAND].toLowerCase()} breathes about ${formatAmount(sitting)} m³ of air an hour sitting still and ${formatAmount(active)} m³ when active, so active play belongs in the cleanest hours.`,
    sourceId: 'epa-efh',
    chart: {
      kind: 'bars',
      unit: ' m³/h',
      bars: [
        { label: 'Sitting still', value: sitting },
        { label: 'Active', value: active },
      ],
    },
  };
}

/**
 * The timing facts: the day's swing from the hero's typical day (when there is one), then travel
 * and breathing.
 * @example
 * timingFacts(HOME_CLOCK).map((fact) => fact.sourceId); // ['gani-2019', 'goel-2015', 'epa-efh']
 */
export function timingFacts(clock: TypicalClock | undefined): readonly TimingFact[] {
  return [...(clock === undefined ? [] : [daySwing(clock)]), travel(), breathing()];
}
