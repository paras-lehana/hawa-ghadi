/**
 * API — request and response bodies for every route, plus the lean shapes the model returns.
 *
 * Responsibility: one zod schema per wire contract, used by the server's validator, the web's
 * client and the AI-output check. Boundary: shapes only; routes and services live in apps/server.
 */
import { z } from 'zod';
import { airSeriesSchema } from './air.js';
import {
  hhmmSchema,
  idSchema,
  isoDateSchema,
  languageSchema,
  lineSchema,
  planDaySchema,
  userTextFieldSchema,
} from './common.js';
import {
  AGE_BANDS,
  BUDGETS,
  CONDITIONS,
  COOKING_FUELS,
  INDOOR_HABITS,
  ROUTINE_KINDS,
  TRAVEL_MODES,
  WINDOW_SEALS,
  householdSchema,
} from './household.js';
import {
  MAX_ASK_TURNS,
  MAX_DESCRIPTION_CHARS,
  MAX_DISTANCE_KM,
  MAX_DURATION_MIN,
  MAX_EXPLAIN_PARAGRAPHS,
  MAX_LABEL_CHARS,
  MAX_LINE_CHARS,
  MAX_PEOPLE,
  MAX_PLACE_QUERY_CHARS,
  MAX_QUESTION_CHARS,
  MAX_ROUTINE_PEOPLE,
  MAX_ROUTINES,
  MIN_DURATION_MIN,
} from './limits.js';
import { provenanceSchema } from './provenance.js';

/* ---------- GET /api/places?q= ---------- */
export const placesQuerySchema = z.strictObject({ q: userTextFieldSchema(MAX_PLACE_QUERY_CHARS) });

/* ---------- GET /api/air?lat=&lon= ---------- */
export const airQuerySchema = z.strictObject({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});
export const airResponseSchema = airSeriesSchema;

/* ---------- POST /api/ai/read-profile ---------- */
export const readProfileRequestSchema = z.strictObject({
  text: userTextFieldSchema(MAX_DESCRIPTION_CHARS),
  language: languageSchema,
});

/** A field the reader filled, with the user's own words that justify it. */
export const quotedFieldSchema = z.strictObject({
  field: z.string().min(1).max(MAX_LABEL_CHARS),
  value: z.string().min(1).max(MAX_LABEL_CHARS),
  quote: z.string().min(1).max(MAX_LINE_CHARS),
});

/** What the reader proposes; the form applies it only when the user presses Apply. */
export const profileDraftSchema = z.strictObject({
  placeQuery: z.string().max(MAX_PLACE_QUERY_CHARS).optional(),
  people: z
    .array(
      z.strictObject({
        label: z.string().min(1).max(MAX_LABEL_CHARS),
        ageBand: z.enum(AGE_BANDS),
        conditions: z.array(z.enum(CONDITIONS)).max(CONDITIONS.length),
      }),
    )
    .max(MAX_PEOPLE),
  routines: z
    .array(
      z.strictObject({
        kind: z.enum(ROUTINE_KINDS),
        label: z.string().min(1).max(MAX_LABEL_CHARS),
        peopleLabels: z.array(z.string().min(1).max(MAX_LABEL_CHARS)).max(MAX_ROUTINE_PEOPLE),
        start: hhmmSchema,
        durationMin: z.number().int().min(MIN_DURATION_MIN).max(MAX_DURATION_MIN),
        mode: z.enum(TRAVEL_MODES),
        distanceKm: z.number().min(0).max(MAX_DISTANCE_KM),
        flexible: z.boolean(),
      }),
    )
    .max(MAX_ROUTINES),
  home: z
    .strictObject({
      windowSeal: z.enum(WINDOW_SEALS).optional(),
      purifier: z.boolean().optional(),
      cooking: z.enum(COOKING_FUELS).optional(),
      habits: z.array(z.enum(INDOOR_HABITS)).max(INDOOR_HABITS.length).optional(),
      budget: z.enum(BUDGETS).optional(),
    })
    .optional(),
  quotes: z.array(quotedFieldSchema).max(40),
  /** Details the reader could not find and the form should ask for. */
  missing: z.array(lineSchema).max(8),
});
export type ProfileDraft = z.infer<typeof profileDraftSchema>;
/** One quoted field of a draft: the field, the value read and the words it was read from. */
export type ProfileQuote = ProfileDraft['quotes'][number];
/** The home part of a draft, when the reader found one. */
export type HomeDraft = NonNullable<ProfileDraft['home']>;

export const readProfileResponseSchema = z.strictObject({
  draft: profileDraftSchema,
  provenance: provenanceSchema,
});

/* ---------- POST /api/ai/explain ---------- */
export const explainRequestSchema = z.strictObject({
  household: householdSchema,
  day: planDaySchema,
  /** The browser's local date; the server recomputes the plan from the same forecast. */
  today: isoDateSchema,
});
export const explainResponseSchema = z.strictObject({
  paragraphs: z.array(lineSchema).min(1).max(MAX_EXPLAIN_PARAGRAPHS),
  provenance: provenanceSchema,
});

/* ---------- POST /api/ai/ask ---------- */
export const askTurnSchema = z.strictObject({
  role: z.enum(['user', 'assistant']),
  text: z
    .string()
    .min(1)
    .max(MAX_LINE_CHARS * 2),
});
export const askRequestSchema = z.strictObject({
  household: householdSchema,
  today: isoDateSchema,
  question: userTextFieldSchema(MAX_QUESTION_CHARS),
  history: z.array(askTurnSchema).max(MAX_ASK_TURNS),
});
export const ASK_KINDS = ['answer', 'refusal', 'proposal'] as const;
export const askResponseSchema = z.strictObject({
  kind: z.enum(ASK_KINDS),
  answer: z
    .string()
    .min(1)
    .max(MAX_LINE_CHARS * 3),
  /** For a proposal: a one-line summary of the change; the web applies it only on Apply. */
  proposal: z
    .strictObject({
      summary: lineSchema,
      routineId: idSchema,
      start: hhmmSchema.optional(),
      mode: z.enum(TRAVEL_MODES).optional(),
    })
    .optional(),
  provenance: provenanceSchema,
});

export type ReadProfileRequest = z.infer<typeof readProfileRequestSchema>;
export type ReadProfileResponse = z.infer<typeof readProfileResponseSchema>;
export type ExplainRequest = z.infer<typeof explainRequestSchema>;
export type ExplainResponse = z.infer<typeof explainResponseSchema>;
export type AskRequest = z.infer<typeof askRequestSchema>;
export type AskResponse = z.infer<typeof askResponseSchema>;
/** An Ask reply before the server stamps its provenance: what the classifier, the guard and the offline twin produce. */
export type AskReply = Omit<AskResponse, 'provenance'>;
