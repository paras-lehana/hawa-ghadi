/**
 * Community — an advisory for a housing society, a school or an office.
 *
 * Responsibility: the input an organiser gives and the advisory the engine returns: when the
 * group's outdoor activities should happen, what the implied GRAP stage restricts, and what the
 * whole group keeps off the street if some households switch. Boundary: shape only.
 */
import { z } from 'zod';
import {
  lineSchema,
  planDaySchema,
  rangeSchema,
  shareSchema,
  traceIdsSchema,
  userTextFieldSchema,
} from './common.js';
import { TRAVEL_MODES } from './household.js';
import {
  MAX_COMMUNITY_HOUSEHOLDS,
  MAX_DISTANCE_KM,
  MAX_LABEL_CHARS,
  MAX_NOTICE_LINES,
} from './limits.js';
import { grapSchema, windowSchema } from './plan.js';

export const COMMUNITY_KINDS = ['society', 'school', 'office'] as const;
export type CommunityKind = (typeof COMMUNITY_KINDS)[number];

/** Group activities an advisory can time; each has a duration and an activity level in the domain table. */
export const GROUP_ACTIVITIES = [
  'morning-assembly',
  'sports-period',
  'walking-group',
  'pickup-drop',
  'outdoor-event',
] as const;
export type GroupActivity = (typeof GROUP_ACTIVITIES)[number];

export const communityInputSchema = z.strictObject({
  kind: z.enum(COMMUNITY_KINDS),
  name: userTextFieldSchema(MAX_LABEL_CHARS),
  households: z.number().int().min(1).max(MAX_COMMUNITY_HOUSEHOLDS),
  /** Share of households expected to switch their daily trip. */
  adoption: shareSchema,
  activities: z.array(z.enum(GROUP_ACTIVITIES)).min(1).max(GROUP_ACTIVITIES.length),
  usualMode: z.enum(TRAVEL_MODES),
  switchTo: z.enum(TRAVEL_MODES),
  /** Typical one-way trip of a household (km). */
  tripKm: z.number().min(0.1).max(MAX_DISTANCE_KM),
});
export type CommunityInput = z.infer<typeof communityInputSchema>;

export const communityAdvisorySchema = z.strictObject({
  title: lineSchema,
  activityWindows: z
    .array(
      z.strictObject({
        activity: z.enum(GROUP_ACTIVITIES),
        day: planDaySchema,
        window: windowSchema,
        advice: lineSchema,
      }),
    )
    .max(GROUP_ACTIVITIES.length * 2),
  grap: grapSchema,
  /** Weekly totals for the whole group if `adoption` of households switch (two trips a day, 5 days). */
  collective: z.strictObject({
    switchingHouseholds: z.number().int().min(0),
    emitLessPm25GPerWeek: rangeSchema,
    emitLessCo2KgPerWeek: rangeSchema,
  }),
  /** Ready-to-share notice: plain lines for print, WhatsApp and email. */
  notice: z.array(lineSchema).min(1).max(MAX_NOTICE_LINES),
  traceIds: traceIdsSchema,
});
export type CommunityAdvisory = z.infer<typeof communityAdvisorySchema>;
