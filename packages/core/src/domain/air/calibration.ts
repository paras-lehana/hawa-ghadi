/**
 * Calibration constants: how a reading the family trusts rescales the forecast's level.
 *
 * Responsibility: the bounds and decay of the "local truth" rule (research 01 section 3.2), each
 * with its reason, so the engine holds no bare number. Boundary: constants only; `engine/calibrate.ts`
 * applies them. All grade D (our judgement) anchored on the model-against-station ratios of
 * 0.83 (Kolkata) to 2.12 (Delhi, Nov 2025) in the CREA snapshot.
 */

/** Ratio floor: allows the Kolkata-type over-read of 0.83 with margin. */
export const CAL_RATIO_MIN = 0.5;
/** Ratio ceiling: well above the 2.1 worst monthly ratio seen. */
export const CAL_RATIO_MAX = 4.0;
/** The reading holds at full strength this long after it was taken, then fades. */
export const CAL_HOLD_HOURS = 6;
/** Half-life of the fade: day-to-day ratios moved 1.0-1.7 within a month, so one reading must not set tomorrow evening. */
export const CAL_HALF_LIFE_HOURS = 12;
/** Below this the model is too near zero to divide by (µg/m³). */
export const CAL_MODEL_FLOOR_UGM3 = 5;
/** The reading is compared with the mean of this many model hours centred on it (absorbs clock and averaging mismatch). */
export const CAL_WINDOW_HOURS = 3;
/** CPCB's bulletin hour: the 24-hour average ends at 16:00 local. */
export const BULLETIN_HOUR = 16;
/** A 24-hour average needs at least this many hours (CPCB data sufficiency). */
export const MIN_AVERAGE_HOURS = 16;
/** CO and O3 are averaged over 8 hours. */
export const CO_AVERAGE_HOURS = 8;
