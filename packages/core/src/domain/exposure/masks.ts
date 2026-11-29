/**
 * Mask advice: when a respirator is worth recommending, by the most sensitive person on the outing.
 *
 * Responsibility: the thresholds and levels behind a decision's `mask` field. The NCDC/MoHFW
 * advisory names AQI above 200 as the point where a close-fitted N95 or N99 is worth considering
 * (paper masks, scarves and cloth are not effective); general adults get no mask advice below it.
 * CPCB's health statement for Moderate (index 101-200) already names people with lung disease such
 * as asthma, heart disease, children and older adults, so from index 100 a sensitive person a
 * respirator fits gets one recommended. Nothing fits children under 6 and nothing is safe under 2,
 * so for them there is no mask: above 200 the answer is to stay in, in Moderate it stays "none".
 * Boundary: data only; the planner picks the row. Advice always comes AFTER "change the time"
 * and "change the mode", and a mask never changes the dose numbers (it is shown separately).
 * Grade A for the triggers (NCDC above 200; CPCB Moderate for sensitive people), D for the mapping
 * per sensitivity (research 02 section 9.3).
 */
import type { AgeBand } from '../../schemas/household.js';
import type { Decision } from '../../schemas/plan.js';
import { NAQI_INDEX_UPPER } from '../air/naqi.js';

export type MaskAdvice = Decision['mask'];

/** The mask trigger and the steps above it: an hourly index above each value moves one level up. */
export const MASK_AQI_STEPS = [200, 300, 400] as const;

/** Above the top of Satisfactory (100) is CPCB Moderate, whose health statement names sensitive people. */
export const SENSITIVE_MASK_AQI = NAQI_INDEX_UPPER[1];

/** Levels by the number of steps the outing's index is above; general adults first, then sensitive people. */
export const MASK_LEVELS: Readonly<Record<'general' | 'sensitive', readonly MaskAdvice[]>> = {
  general: ['none-needed', 'n95-recommended', 'n95-strongly', 'avoid-outing'],
  sensitive: ['none-needed', 'n95-strongly', 'avoid-outing', 'avoid-outing'],
};

/** No respirator fits these bands: above the trigger the advice is to avoid the outing, and the Moderate N95 is never given. */
export const UNMASKABLE_BANDS: readonly AgeBand[] = ['under-1', '1-5'];

/** Age bands counted as sensitive (CPCB and NCDC name children, older adults and people with disease). */
export const SENSITIVE_BANDS: readonly AgeBand[] = ['under-1', '1-5', '6-10', '11-15', '61-plus'];

/** The statements a mask's "Why this?" cites: CPCB's Moderate health statement and the NCDC advisory. */
export const MASK_SOURCE_IDS = ['cpcb-naqi', 'ncdc-advisory'] as const;
