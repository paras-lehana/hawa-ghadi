/**
 * The Google services catalog: the single source for the README table, GET
 * /api/google/services and the About page.
 *
 * Responsibility: one honest entry per Google service: exact name, status `implemented` (code
 * and a test exist) or `declined` (with the reason in `purpose`), what it does for a family
 * planning around smog, the files that implement it and the NAMES of any environment
 * variables. Everything listed stays inside a free tier or, for the last-resort model, a capped
 * trial credit (daily caps guard the metered Google APIs), and keeps the strict CSP.
 * Boundary: data only; it never carries secret values, and a test checks every code path
 * exists so the catalog cannot claim code that is not there.
 */
import type { GoogleServiceEntry } from '../schemas/google-services.js';

const LINKS = 'packages/core/src/integrations/google-links.ts';

/** Implemented first, then declined, so the About page reads "what we use" before "what we chose not to". */
export const GOOGLE_SERVICES: readonly GoogleServiceEntry[] = [
  {
    id: 'gemini-api',
    name: 'Google Gemini API (gemini-3.5-flash-lite + 2 failover models, 3 free keys)',
    status: 'implemented',
    purpose:
      "Reads a family's own words (English, Hindi or Hinglish), explains the day's plan and answers questions about it, server-side on the free tier: three models on three no-billing keys, through the gateway or straight to Google when the gateway refuses. Code checks every reply and number.",
    codePaths: [
      'packages/core/src/genai/prompts-profile.ts',
      'packages/core/src/genai/prompts-explain.ts',
      'packages/core/src/genai/prompts-ask.ts',
      'packages/core/src/genai/faithfulness.ts',
      'apps/server/src/services/genai-client.ts',
      'apps/server/src/services/model-routes.ts',
      'apps/server/src/services/llm-service-caller.ts',
      'apps/server/src/services/gemini-direct-caller.ts',
    ],
    envVars: [
      'LLM_SERVICE_URL',
      'LLM_SERVICE_KEY',
      'LLM_UPSTREAM_URL',
      'LLM_UPSTREAM_KEY',
      'LLM_BACKUP_KEYS',
      'LLM_DIRECT_FALLBACK',
      'LLM_MODELS',
      'LLM_DAILY_LIMITS',
    ],
  },
  {
    id: 'vertex-ai-gemini',
    name: 'Vertex AI: Gemini Flash-Lite as the last resort',
    status: 'implemented',
    purpose:
      "Answers only when every free-tier key and model failed: the owner's gateway relays the call to Gemini Flash-Lite on Vertex AI, paid from Google Cloud trial credit and capped per model a day. Its key stays inside the gateway and never reaches this app.",
    codePaths: [
      'apps/server/src/services/model-routes.ts',
      'apps/server/src/services/llm-service-caller.ts',
    ],
    envVars: ['LLM_LAST_RESORT', 'LLM_LAST_RESORT_MODELS', 'LLM_LAST_RESORT_DAILY_LIMIT'],
  },
  {
    id: 'gemini-structured-output',
    name: 'Gemini JSON mode with a JSON Schema in the instruction',
    status: 'implemented',
    purpose:
      'Every request asks for JSON and carries, in its instruction, a JSON Schema generated from the same zod contract that validates the reply, so a malformed answer is caught before it reaches the screen.',
    codePaths: ['packages/core/src/genai/model-schema.ts', 'packages/core/src/schemas/api.ts'],
    envVars: [],
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar event links',
    status: 'implemented',
    purpose:
      'Each outing card and each community activity window opens as a pre-filled Google Calendar event at its cleaner time, so a reminder is one tap away. No API key.',
    codePaths: [LINKS, 'apps/web/src/lib/plan/links.ts'],
    envVars: [],
  },
  {
    id: 'google-maps-urls',
    name: 'Google Maps search links (nearest metro station or bus stop)',
    status: 'implemented',
    purpose:
      'When the plan suggests the metro or a bus for an outing, its card links to a Google Maps search for the nearest station or stop. No API key.',
    codePaths: [LINKS, 'apps/web/src/lib/plan/links.ts'],
    envVars: [],
  },
  {
    id: 'google-places-api',
    name: 'Google Places API (New): Autocomplete and Place Details',
    status: 'implemented',
    purpose:
      'Suggests Indian places as a family types and turns the chosen one into coordinates. The server holds the key and asks only for Essentials fields (ids, address parts, location); a daily cap keeps it free, and without a key the free GeoNames search answers.',
    codePaths: [
      'apps/server/src/maps/google-places.ts',
      'apps/server/src/maps/place-suggestions.ts',
      'packages/core/src/schemas/maps.ts',
    ],
    envVars: ['GOOGLE_MAPS_API_KEY', 'GOOGLE_PLACES_DAILY_LIMIT'],
  },
  {
    id: 'google-air-quality-api',
    name: 'Google Maps Platform Air Quality API (heatmap tiles)',
    status: 'implemented',
    purpose:
      "Lays Google's hourly air-quality heatmap over the air map, fetched by the server so the key never reaches the browser, kept for an hour and capped per day. The server switches it on (GOOGLE_HEATMAP=on); until then the map shows the CAMS grid on the Indian scale.",
    codePaths: ['apps/server/src/maps/heatmap-tiles.ts', 'apps/server/src/air/upstream.ts'],
    envVars: ['GOOGLE_MAPS_API_KEY', 'GOOGLE_HEATMAP', 'GOOGLE_HEATMAP_DAILY_LIMIT'],
  },
  {
    id: 'gmail-compose',
    name: 'Gmail compose links',
    status: 'implemented',
    purpose:
      'A community advisory opens in Gmail with subject and body filled in (with a mailto: fallback), so the organiser sends it from their own account.',
    codePaths: [LINKS, 'apps/web/src/lib/plan/links.ts'],
    envVars: [],
  },
  {
    id: 'youtube-search',
    name: 'YouTube search links',
    status: 'implemented',
    purpose:
      'The do-it-yourself box-fan filter links to a YouTube search for a build video; code builds the link, never the model.',
    codePaths: [LINKS, 'apps/web/src/components/plan/indoor/DiyFilterCard.tsx'],
    envVars: [],
  },
  {
    id: 'google-fonts',
    name: 'Google Fonts, self-hosted (Outfit, Noto Sans Devanagari)',
    status: 'implemented',
    purpose:
      'Display, body and Hindi text use Google Fonts served from our own origin, so the CSP stays font-src self.',
    codePaths: ['apps/web/package.json'],
    envVars: [],
  },
  {
    id: 'maps-embed-api',
    name: 'Maps Embed API',
    status: 'declined',
    purpose:
      'Declined: it needs an API key tied to a billing account and a frame-src exception; a Maps link does the same job for free.',
    codePaths: [],
    envVars: [],
  },
  {
    id: 'maps-javascript-api',
    name: 'Maps JavaScript API',
    status: 'declined',
    purpose:
      "Declined: it loads external scripts, which the strict CSP forbids. The maps draw OpenStreetMap base tiles as plain images, and Google's Places and Air Quality APIs are called by the server.",
    codePaths: [],
    envVars: [],
  },
  {
    id: 'cloud-translation-tts',
    name: 'Cloud Translation and Cloud Text-to-Speech',
    status: 'declined',
    purpose: 'Declined: paid services; the Gemini API free tier already writes English and Hindi.',
    codePaths: [],
    envVars: [],
  },
  {
    id: 'analytics-recaptcha-sign-in',
    name: 'Google Analytics 4, reCAPTCHA and Sign in with Google',
    status: 'declined',
    purpose:
      'Declined: each needs an external script under the CSP, and the app stores no accounts or households on a server, so there is nothing to sign in to.',
    codePaths: [],
    envVars: [],
  },
  {
    id: 'cloud-run',
    name: 'Cloud Run',
    status: 'declined',
    purpose:
      'Declined for v1: the app is self-hosted in one container at zero cost; Cloud Run would need a billing account.',
    codePaths: [],
    envVars: [],
  },
];
