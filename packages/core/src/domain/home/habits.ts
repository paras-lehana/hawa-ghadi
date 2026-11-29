/**
 * Indoor habits that add smoke: what each releases, the safety flag, the advice and the swap.
 *
 * Responsibility: one row per `IndoorHabit` for the indoor model (PM2.5 mass a day), the source-cut
 * cards (advice, with a red carbon-monoxide card for coal and kerosene) and the "stop this" swap.
 * Boundary: data only. Masses: incense 5-56 mg per g burned (Jetter 2002) at two 1 g sticks a day;
 * a mosquito coil releases the PM2.5 mass of 75-137 cigarettes (Liu 2003) at about 2 mg each;
 * indoor smoking 8 cigarettes a day (Liao 2019); frying 0.5-5.1 mg/min for half an hour (Chen
 * 2018); a coal angithi 1.5 kg an evening at 4-34 g/kg (TERI-ARAI, Pervez 2019). Candles and
 * sweeping are qualitative in the sources, so those masses are grade D placeholders.
 */
import { ZERO_RANGE } from '../../range.js';
import type { Range } from '../../schemas/common.js';
import type { IndoorHabit } from '../../schemas/household.js';
import type { Swap } from '../../schemas/plan.js';

export interface HabitProfile {
  /** PM2.5 released indoors per day (mg). */
  readonly mgPerDay: Range;
  /** Burning coal, wood or kerosene in a closed room can kill through carbon monoxide: a red safety card, never a "cleaner" option. */
  readonly co: boolean;
  readonly advice: string;
  /** Swap card for stopping or replacing the habit. */
  readonly cutTitle: string;
  readonly cutDetail: string;
  readonly effort: Swap['effort'];
  /** Change in fossil CO2 per day if the habit stops (kg; negative = more CO2, e.g. an electric heater). */
  readonly co2LessKgPerDay: Range;
  readonly sourceIds: readonly string[];
}

const CO_ADVICE =
  'Never burn coal, wood or kerosene in a closed room or sleep with it burning: carbon monoxide can kill within hours. Open a window, use an electric heater or warm clothing, and fit a CO alarm.';

export const HABIT_PROFILE: Readonly<Record<IndoorHabit, HabitProfile>> = {
  incense: {
    mgPerDay: { low: 10, mid: 40, high: 112 },
    co: false,
    advice:
      'Light incense only in the cleanest hour with a window open, and use fewer sticks: it adds a lot of fine smoke.',
    cutTitle: 'Cut back on incense',
    cutDetail:
      'Burn one stick, in the airing hour, at the window, instead of several through the day.',
    effort: 'easy',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['jetter-2002', 'ncdc-advisory'],
  },
  'mosquito-coil': {
    mgPerDay: { low: 150, mid: 210, high: 274 },
    co: false,
    advice:
      'One coil releases as much fine smoke as 75 to 137 cigarettes. Use a net or an electric repellent instead.',
    cutTitle: 'Use a net instead of a mosquito coil',
    cutDetail: 'A bed net or an electric repellent removes the coil smoke from the bedroom.',
    effort: 'easy',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['liu-2003'],
  },
  'smoking-indoors': {
    mgPerDay: { low: 8, mid: 16, high: 32 },
    co: false,
    advice:
      'Smoke outside, away from doors and windows: indoor smoking added about 34 µg/m³ on average in a Delhi home model.',
    cutTitle: 'Smoke outside',
    cutDetail: 'Taking cigarettes and bidis outdoors keeps the smoke out of every room.',
    effort: 'medium',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['liao-2019'],
  },
  candles: {
    mgPerDay: { low: 1, mid: 3, high: 8 },
    co: false,
    advice: 'Use LED lights, and light candles and diyas only in the airing hour.',
    cutTitle: 'Swap candles for LED lights',
    cutDetail: 'LED lamps give the light without the particles.',
    effort: 'easy',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['assumption'],
  },
  'coal-angithi': {
    mgPerDay: { low: 6000, mid: 17000, high: 51000 },
    co: true,
    advice: CO_ADVICE,
    cutTitle: 'Replace the coal angithi with an electric heater',
    cutDetail:
      'Removes the smoke and the carbon monoxide risk. An electric heater releases more CO2 at the power plant on today’s grid.',
    effort: 'medium',
    co2LessKgPerDay: { low: -2, mid: -1.45, high: -1 },
    sourceIds: ['teri-arai', 'pervez-2019', 'who-indoor-co', 'cea-grid'],
  },
  'kerosene-heater': {
    mgPerDay: { low: 600, mid: 1200, high: 2400 },
    co: true,
    advice: CO_ADVICE,
    cutTitle: 'Replace the kerosene heater with an electric heater',
    cutDetail:
      'Removes the smoke and the carbon monoxide risk. An electric heater releases more CO2 at the power plant on today’s grid.',
    effort: 'medium',
    co2LessKgPerDay: { low: -3.2, mid: -2.7, high: -2.2 },
    sourceIds: ['teri-arai', 'who-indoor-co', 'cea-grid'],
  },
  'frying-most-days': {
    mgPerDay: { low: 15, mid: 62, high: 153 },
    co: false,
    advice:
      'Switch on the chimney or an exhaust fan while frying: a range hood cut cooking smoke by about 58%.',
    cutTitle: 'Run the chimney while frying',
    cutDetail: 'An exhaust fan or chimney takes most of the frying smoke out of the home.',
    effort: 'easy',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['chen-2018'],
  },
  'dry-sweeping': {
    mgPerDay: { low: 1, mid: 5, high: 15 },
    co: false,
    advice: 'Wet-mop instead of sweeping, and vacuum only with a HEPA filter.',
    cutTitle: 'Wet-mop instead of sweeping',
    cutDetail: 'A damp mop keeps settled dust from being thrown back into the air.',
    effort: 'easy',
    co2LessKgPerDay: ZERO_RANGE,
    sourceIds: ['ncdc-advisory'],
  },
};
