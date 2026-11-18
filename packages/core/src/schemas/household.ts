/**
 * Household — what a family tells Hawa Ghadi: where they are, who they are, what their days
 * look like and how their home works.
 *
 * Responsibility: the one input contract shared by the form, the share link, the model's profile
 * reader and every engine. Boundary: shape and bounds only; defaults for missing details live in
 * the domain tables, and no engine reads anything the user did not give or the forecast did not say.
 */
import { z } from 'zod';
import {
  MINUTES_PER_DAY,
  hhmmSchema,
  idSchema,
  isoDateSchema,
  languageSchema,
  minutesOfDay,
  userTextFieldSchema,
} from './common.js';
import {
  MAX_CADR_M3H,
  MAX_CEILING_M,
  MAX_DISTANCE_KM,
  MAX_DURATION_MIN,
  MAX_LABEL_CHARS,
  MAX_PEOPLE,
  MAX_READING_PM25_UGM3,
  MAX_AQI,
  MAX_ROOM_M2,
  MAX_ROUTINE_PEOPLE,
  MAX_ROUTINES,
  MIN_DURATION_MIN,
} from './limits.js';

/** Age bands match the inhalation-rate table (US EPA Exposure Factors Handbook, ch. 6). */
export const AGE_BANDS = ['under-1', '1-5', '6-10', '11-15', '16-60', '61-plus'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/** Conditions that change the advice (CPCB health statements name these groups). */
export const CONDITIONS = ['asthma', 'copd', 'heart', 'pregnancy'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const personSchema = z.strictObject({
  id: idSchema,
  label: userTextFieldSchema(MAX_LABEL_CHARS),
  ageBand: z.enum(AGE_BANDS),
  conditions: z.array(z.enum(CONDITIONS)).max(CONDITIONS.length),
});
export type Person = z.infer<typeof personSchema>;

/** What an outing is; each kind has an activity level (breathing rate) in the domain table. */
export const ROUTINE_KINDS = [
  'school-run',
  'commute',
  'errand',
  'walk',
  'exercise',
  'outdoor-play',
  'outdoor-work',
] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];

/** How a trip is made; each mode has an in-transit exposure factor and an emission factor. */
export const TRAVEL_MODES = [
  'on-foot',
  'cycle',
  'two-wheeler',
  'auto',
  'car-windows-open',
  'car-closed-ac',
  'bus',
  'metro',
  'school-bus',
] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

/** A fixed outing keeps its time; a flexible one may start anywhere from `earliest` to `latest`. */
export const timingSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('fixed') }),
  z.strictObject({ kind: z.literal('flexible'), earliest: hhmmSchema, latest: hhmmSchema }),
]);
export type Timing = z.infer<typeof timingSchema>;

export const routineSchema = z
  .strictObject({
    id: idSchema,
    kind: z.enum(ROUTINE_KINDS),
    label: userTextFieldSchema(MAX_LABEL_CHARS),
    personIds: z.array(idSchema).min(1).max(MAX_ROUTINE_PEOPLE),
    /** Usual start time, local. */
    start: hhmmSchema,
    durationMin: z.number().int().min(MIN_DURATION_MIN).max(MAX_DURATION_MIN),
    timing: timingSchema,
    /** The way it is done today; walks and play are on foot. */
    mode: z.enum(TRAVEL_MODES),
    /** One-way distance for trips; 0 for an outing that stays in one place (a park, a field). */
    distanceKm: z.number().min(0).max(MAX_DISTANCE_KM),
    /** False when the family cannot change how the trip is made (a fixed school bus, a work vehicle). */
    modeCanChange: z.boolean(),
  })
  // The engines slice hourly series by start and end, so an outing that crosses midnight, a
  // flexible window that runs backwards or a person listed twice (double-counted dose) must be
  // rejected here rather than guessed at downstream.
  .refine((r) => minutesOfDay(r.start) + r.durationMin <= MINUTES_PER_DAY, {
    error: 'An outing must end before midnight; split it into two outings.',
  })
  .refine((r) => r.timing.kind === 'fixed' || minutesOfDay(r.timing.earliest) <= minutesOfDay(r.timing.latest), {
    error: 'The earliest start must not be after the latest start.',
  })
  .refine((r) => new Set(r.personIds).size === r.personIds.length, {
    error: 'List each person once per outing.',
  });
export type Routine = z.infer<typeof routineSchema>;

export const WINDOW_SEALS = ['leaky', 'average', 'well-sealed'] as const;
export type WindowSeal = (typeof WINDOW_SEALS)[number];

export const COOKING_FUELS = ['lpg', 'png', 'induction', 'biomass', 'kerosene'] as const;
export type CookingFuel = (typeof COOKING_FUELS)[number];

/** Indoor habits that add smoke; each has an indoor-source factor in the domain table. */
export const INDOOR_HABITS = [
  'incense',
  'mosquito-coil',
  'smoking-indoors',
  'candles',
  'coal-angithi',
  'kerosene-heater',
  'frying-most-days',
  'dry-sweeping',
] as const;
export type IndoorHabit = (typeof INDOOR_HABITS)[number];

export const BUDGETS = ['no-spend', 'under-2000', 'under-10000', 'any'] as const;
export type Budget = (typeof BUDGETS)[number];

export const homeSchema = z.strictObject({
  windowSeal: z.enum(WINDOW_SEALS),
  /** The room where the family sleeps: the purifier plan is sized for it. */
  bedroomM2: z.number().min(4).max(MAX_ROOM_M2),
  ceilingM: z.number().min(2).max(MAX_CEILING_M),
  /** 0 = no purifier. */
  purifierCadrM3h: z.number().min(0).max(MAX_CADR_M3H),
  cooking: z.enum(COOKING_FUELS),
  habits: z.array(z.enum(INDOOR_HABITS)).max(INDOOR_HABITS.length),
  budget: z.enum(BUDGETS),
});
export type Home = z.infer<typeof homeSchema>;

/**
 * Where the family is. A located position is rounded to 1 decimal (~11 km) before it leaves the
 * browser: the forecast grid is ~45 km, so a finer position adds privacy risk and no accuracy.
 */
export const placeSchema = z.strictObject({
  name: userTextFieldSchema(MAX_LABEL_CHARS),
  region: userTextFieldSchema(MAX_LABEL_CHARS).optional(),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type Place = z.infer<typeof placeSchema>;

/**
 * A reading the family trusts more than the model: it sets the level, the forecast keeps the shape.
 * Outdoor readings only: a purifier display or any indoor monitor reads indoor air, a different
 * quantity (research 01 §3.2), so it is not a source here and the form asks "measured outside?".
 */
export const READING_SOURCES = ['cpcb-station', 'outdoor-monitor'] as const;
export const readingSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('pm25'),
    value: z.number().min(1).max(MAX_READING_PM25_UGM3),
    /** The day it was read: a reading survives a saved session or a share link, so the engine uses it only when this is `today`. */
    date: isoDateSchema,
    at: hhmmSchema,
    source: z.enum(READING_SOURCES),
  }),
  z.strictObject({
    kind: z.literal('aqi'),
    value: z.number().int().min(1).max(MAX_AQI),
    date: isoDateSchema,
    at: hhmmSchema,
    /** CPCB or SAMEER only: a home monitor shows the US scale, which CPCB's PM2.5 breakpoints cannot invert. */
    source: z.literal('cpcb-station'),
  }),
]);
export type Reading = z.infer<typeof readingSchema>;

export const householdSchema = z
  .strictObject({
    place: placeSchema,
    people: z.array(personSchema).min(1).max(MAX_PEOPLE),
    routines: z.array(routineSchema).max(MAX_ROUTINES),
    home: homeSchema,
    reading: readingSchema.optional(),
    language: languageSchema,
  })
  .refine((h) => h.routines.every((r) => r.personIds.every((id) => h.people.some((p) => p.id === id))), {
    error: 'Every routine must name people from the household.',
  })
  // Plan items are keyed by person and routine id, so a repeated id would merge two outings.
  .refine(
    (h) =>
      new Set(h.people.map((p) => p.id)).size === h.people.length &&
      new Set(h.routines.map((r) => r.id)).size === h.routines.length,
    { error: 'People and outings must each have their own id.' },
  );
export type Household = z.infer<typeof householdSchema>;
