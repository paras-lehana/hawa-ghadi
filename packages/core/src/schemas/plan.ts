/**
 * Plan — what the engines return for one household and one air series.
 *
 * Responsibility: the output contract the web renders, the server grounds AI answers in and the
 * tests check. Every number that reaches a family is here, with the trace ids that explain it.
 * Boundary: shape only; `engine/plan.ts` builds it.
 */
import { z } from 'zod';
import {
  countSchema,
  gradeSchema,
  hhmmSchema,
  idSchema,
  isoDateSchema,
  labelSchema,
  lineSchema,
  localHourSchema,
  planDaySchema,
  rangeSchema,
  traceIdsSchema,
} from './common.js';
import { AIR_SOURCES, POLLUTANTS } from './air.js';
import { AGE_BANDS, INDOOR_HABITS, TRAVEL_MODES } from './household.js';
import { MAX_AQI, MAX_LINE_CHARS, MAX_ROUTINE_PEOPLE, MAX_ROUTINES, PLAN_HOURS } from './limits.js';

/** CPCB's six AQI categories. */
export const AQI_CATEGORIES = ['good', 'satisfactory', 'moderate', 'poor', 'very-poor', 'severe'] as const;
export type AqiCategory = (typeof AQI_CATEGORIES)[number];

export const hourAirSchema = z.strictObject({
  t: localHourSchema,
  day: planDaySchema,
  hour: z.number().int().min(0).max(23),
  /** Modelled PM2.5 after calibration (µg/m³). */
  pm25: z.number().min(0),
  /** The raw model value before calibration: the table shows both, and the dial shows a band between them for faded hours. */
  pm25Model: z.number().min(0),
  /** Hourly estimate on the Indian scale from this hour's PM2.5 and PM10 only (not an official CPCB value; modelled ozone excluded). */
  aqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
  /** Whichever of pm25 and pm10 gives the higher hourly sub-index. */
  dominant: z.enum(POLLUTANTS),
});
export type HourAir = z.infer<typeof hourAirSchema>;

/** A stretch of hours, e.g. the cleanest two hours tomorrow afternoon. */
export const windowSchema = z.strictObject({
  day: planDaySchema,
  start: hhmmSchema,
  end: hhmmSchema,
  meanPm25: z.number().min(0),
  meanAqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
});
export type AirWindow = z.infer<typeof windowSchema>;

/** The headline for one planned day and what to do about it: data the engine computes and the explainer is grounded in. */
export const daySummarySchema = z.strictObject({
  day: planDaySchema,
  /** CPCB-scale estimate from the 24 hours ending 16:00 over PM2.5, PM10, NO2, SO2 and CO; modelled ozone excluded (it over-reads in winter). */
  aqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
  /** The pollutant with the highest sub-index among those counted. */
  dominant: z.enum(POLLUTANTS),
  /** The 24-hour mean PM2.5 the index was built from (µg/m³, calibrated). */
  meanPm25: z.number().min(0),
  headline: lineSchema,
  /** Most important first: windows closed, when to air, who stays in, masks, what the stage restricts. */
  actions: z.array(lineSchema).max(6),
  traceIds: traceIdsSchema,
});
export type DaySummary = z.infer<typeof daySummarySchema>;

export const calibrationSchema = z.strictObject({
  applied: z.boolean(),
  /** Model × factor = the level the family's reading implies (PM2.5 and PM10 only). */
  factor: z.number().min(0),
  note: lineSchema,
});

/** One way of doing a routine: when and how, and what it costs in dose, emissions and time. */
export const optionSchema = z.strictObject({
  start: hhmmSchema,
  mode: z.enum(TRAVEL_MODES),
  /** Mean calibrated PM2.5 over the outing (µg/m³). */
  meanPm25: z.number().min(0),
  /** Inhaled PM2.5 summed over the people on this outing (µg). */
  doseUg: rangeSchema,
  /** PM2.5 this trip adds to the street, exhaust plus road dust (g). */
  emitPm25G: rangeSchema,
  emitCo2Kg: rangeSchema,
  /** Extra minutes compared with how it is done today (negative = quicker). */
  extraMinutes: z.number().int(),
  /** One-way cost in ₹ where a fare or fuel price applies; null when unknown. */
  costInr: z.number().min(0).nullable(),
});
export type RoutineOption = z.infer<typeof optionSchema>;

/** One person's dose for the outing the way it is done now and the way it is suggested (the D1 "dose saved on this move"). */
export const personDoseSchema = z.strictObject({
  personId: idSchema,
  currentUg: rangeSchema,
  suggestedUg: rangeSchema,
});

export const decisionSchema = z.strictObject({
  routineId: idSchema,
  day: planDaySchema,
  current: optionSchema,
  suggested: optionSchema,
  /** One entry per person on the outing; their sums are `current.doseUg` and `suggested.doseUg`. */
  perPerson: z.array(personDoseSchema).min(1).max(MAX_ROUTINE_PEOPLE),
  /** Other options the engine weighed, best first (for "Why this?"). */
  alternatives: z.array(optionSchema).max(4),
  /** True when the suggestion is the current way (nothing better was feasible). */
  unchanged: z.boolean(),
  /** Mask advice for this outing at the suggested time. */
  mask: z.enum(['none-needed', 'n95-recommended', 'n95-strongly', 'avoid-outing']),
  reason: lineSchema,
  traceIds: traceIdsSchema,
});
export type Decision = z.infer<typeof decisionSchema>;

/** Breathe-less ledger line for one person and one day. */
export const doseLineSchema = z.strictObject({
  personId: idSchema,
  day: planDaySchema,
  ageBand: z.enum(AGE_BANDS),
  /** Whole-day inhaled PM2.5 (µg), indoors included, the way the family lives now. */
  currentUg: rangeSchema,
  planUg: rangeSchema,
  savedPct: z.number().min(0).max(100),
  /** Berkeley Earth equivalence (22 µg/m³ for 24 h ≈ 1 cigarette), as a day average. */
  cigarettesCurrent: z.number().min(0),
  cigarettesPlan: z.number().min(0),
  traceIds: traceIdsSchema,
});
export type DoseLine = z.infer<typeof doseLineSchema>;

export const PURIFIER_STATUSES = ['none', 'undersized', 'right-sized'] as const;

export const indoorPlanSchema = z.strictObject({
  /** Short airing slots in the cleanest daytime hour of each day. */
  airing: z.array(windowSchema).max(2),
  airingMinutes: countSchema,
  roomVolumeM3: z.number().min(0),
  purifierStatus: z.enum(PURIFIER_STATUSES),
  /** CADR that gives the target air changes per hour for the bedroom. */
  neededCadrM3h: z.number().min(0),
  /** Estimated bedroom PM2.5 overnight (µg/m³) without and with the purifier plan. */
  bedroomPm25Without: rangeSchema,
  bedroomPm25With: rangeSchema,
  /** Hours to run the purifier on high (local HH:MM starts). */
  runOnHigh: z.array(hhmmSchema).max(PLAN_HOURS),
  sourceCuts: z
    .array(
      z.strictObject({
        habit: z.enum(INDOOR_HABITS),
        /** Extra indoor PM2.5 the habit adds while it burns, as a day average (µg/m³). */
        addsPm25: rangeSchema,
        advice: lineSchema,
        traceIds: traceIdsSchema,
      }),
    )
    .max(INDOOR_HABITS.length),
  traceIds: traceIdsSchema,
});
export type IndoorPlan = z.infer<typeof indoorPlanSchema>;

export const EFFORTS = ['easy', 'medium', 'hard'] as const;

/** A sustainable alternative, priced in both ledgers per week. */
export const swapSchema = z.strictObject({
  id: idSchema,
  /**
   * Swaps in one group are alternatives for the same thing (`routine:<id>` for how one outing is
   * made, `home:<topic>` for cooking, heating, a habit): the "what if" ticks at most one per
   * group, which is what keeps the weekly ledger from counting a change twice.
   */
  group: idSchema,
  title: labelSchema,
  detail: lineSchema,
  breatheLessUgPerWeek: rangeSchema,
  emitLessPm25GPerWeek: rangeSchema,
  emitLessCo2KgPerWeek: rangeSchema,
  /** ₹ per week: positive = costs more, negative = saves money. Null when unknown. */
  costInrPerWeek: z.number().nullable(),
  effort: z.enum(EFFORTS),
  traceIds: traceIdsSchema,
});
export type Swap = z.infer<typeof swapSchema>;

export const grapSchema = z.strictObject({
  /** True for places in Delhi NCR, where CAQM's Graded Response Action Plan applies. */
  applies: z.boolean(),
  /** Stage the forecast's worst 24-hour AQI implies; CAQM announces the actual stage. */
  impliedStage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  basisAqi: z.number().int().min(0).max(MAX_AQI),
  restrictions: z.array(lineSchema).max(12),
  traceIds: traceIdsSchema,
});
export type Grap = z.infer<typeof grapSchema>;

export const traceEntrySchema = z.strictObject({
  id: idSchema,
  /** What was decided, in one line. */
  rule: lineSchema,
  /** The inputs used, as label → value (formatted). */
  inputs: z.array(z.strictObject({ label: labelSchema, value: z.string().max(MAX_LINE_CHARS) })).max(12),
  formula: z.string().max(MAX_LINE_CHARS),
  sourceIds: z.array(idSchema).max(6),
  grade: gradeSchema,
});
export type TraceEntry = z.infer<typeof traceEntrySchema>;

export const householdPlanSchema = z.strictObject({
  today: isoDateSchema,
  placeName: labelSchema,
  airSource: z.enum(AIR_SOURCES),
  calibration: calibrationSchema,
  /** One summary per planned day (today first); fewer than two only when tomorrow's forecast is missing. */
  days: z.array(daySummarySchema).min(1).max(2),
  hours: z.array(hourAirSchema).max(PLAN_HOURS),
  cleanest: z.array(windowSchema).max(4),
  worst: z.array(windowSchema).max(4),
  decisions: z.array(decisionSchema).max(MAX_ROUTINES * 2),
  doses: z.array(doseLineSchema).max(48),
  indoor: indoorPlanSchema,
  swaps: z.array(swapSchema).max(16),
  /** Weekly totals if the family follows every suggestion and swap it can. */
  ledger: z.strictObject({
    breatheLessUgPerWeek: rangeSchema,
    emitLessPm25GPerWeek: rangeSchema,
    emitLessCo2KgPerWeek: rangeSchema,
  }),
  grap: grapSchema,
  /** Short safety notes for sensitive people (asthma, heart, pregnancy, children, elders). */
  sensitiveNotes: z.array(lineSchema).max(8),
  trace: z.array(traceEntrySchema).max(120),
  /** "Estimates from modelled air data; not medical advice." */
  disclaimer: z.string().min(1).max(MAX_LINE_CHARS),
});
export type HouseholdPlan = z.infer<typeof householdPlanSchema>;
