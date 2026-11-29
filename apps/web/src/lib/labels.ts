/**
 * The words the UI shows for every closed list in the household contract.
 *
 * Responsibility: one `Record<Enum, string>` per list, so a new age band, mode or habit in core
 * is a compile error here until it has words, and the form, the review card and the plan tabs
 * all say the same thing. Boundary: labels only; meaning and numbers live in core's tables.
 */
import type {
  AgeBand,
  Budget,
  Condition,
  CookingFuel,
  Grade,
  IndoorHabit,
  Language,
  Reading,
  RoutineKind,
  TravelMode,
  WindowSeal,
} from '@hawa-ghadi/core/schemas';

export const AGE_BAND_LABELS: Readonly<Record<AgeBand, string>> = {
  'under-1': 'Baby (under 1)',
  '1-5': 'Young child (1–5)',
  '6-10': 'Child (6–10)',
  '11-15': 'Teen (11–15)',
  '16-60': 'Adult (16–60)',
  '61-plus': 'Elder (61+)',
};

export const CONDITION_LABELS: Readonly<Record<Condition, string>> = {
  asthma: 'Asthma',
  copd: 'COPD',
  heart: 'Heart condition',
  pregnancy: 'Pregnant',
};

export const ROUTINE_KIND_LABELS: Readonly<Record<RoutineKind, string>> = {
  'school-run': 'School run',
  commute: 'Commute',
  errand: 'Errand or shopping',
  walk: 'Walk',
  exercise: 'Exercise or sport',
  'outdoor-play': 'Outdoor play',
  'outdoor-work': 'Outdoor work',
};

export const TRAVEL_MODE_LABELS: Readonly<Record<TravelMode, string>> = {
  'on-foot': 'On foot',
  cycle: 'Cycle',
  'two-wheeler': 'Scooter or motorbike',
  auto: 'Auto-rickshaw',
  'car-windows-open': 'Car, windows open',
  'car-closed-ac': 'Car, closed with AC',
  bus: 'Bus',
  metro: 'Metro',
  'school-bus': 'School bus',
};

export const WINDOW_SEAL_LABELS: Readonly<Record<WindowSeal, string>> = {
  leaky: 'Leaky (gaps, old frames)',
  average: 'Average',
  'well-sealed': 'Well sealed',
};

export const COOKING_FUEL_LABELS: Readonly<Record<CookingFuel, string>> = {
  lpg: 'LPG cylinder',
  png: 'Piped gas (PNG)',
  induction: 'Induction or electric',
  biomass: 'Wood, dung or chulha',
  kerosene: 'Kerosene',
};

export const INDOOR_HABIT_LABELS: Readonly<Record<IndoorHabit, string>> = {
  incense: 'Incense or agarbatti',
  'mosquito-coil': 'Mosquito coil',
  'smoking-indoors': 'Smoking indoors',
  candles: 'Candles or diyas',
  'coal-angithi': 'Coal angithi',
  'kerosene-heater': 'Kerosene heater',
  'frying-most-days': 'Frying most days',
  'dry-sweeping': 'Dry sweeping',
};

export const BUDGET_LABELS: Readonly<Record<Budget, string>> = {
  'no-spend': 'Nothing to spend',
  'under-2000': 'Up to ₹2,000',
  'under-10000': 'Up to ₹10,000',
  any: 'Whatever helps',
};

export const READING_KIND_LABELS: Readonly<Record<Reading['kind'], string>> = {
  pm25: 'PM2.5 in µg/m³',
  aqi: 'AQI number',
};

export const READING_SOURCE_LABELS: Readonly<Record<Reading['source'], string>> = {
  'cpcb-station': 'Nearest CPCB station (Sameer app or CPCB site)',
  'outdoor-monitor': 'An air monitor kept outdoors',
};

/** Evidence grades of a sourced factor. */
export const GRADE_LABELS: Readonly<Record<Grade, string>> = {
  A: 'A · official or peer-reviewed',
  B: 'B · institutional',
  C: 'C · secondary',
  D: 'D · stated assumption',
};

export const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
};
