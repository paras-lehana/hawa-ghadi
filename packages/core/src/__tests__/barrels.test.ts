/**
 * Tests for the package barrels.
 *
 * Responsibility: every name the server and the web import (SPEC-MVP section 10) is exported from
 * its subpath, the root re-exports every subpath without a name clash (a clash would silently drop
 * the name), and GenAI keeps its helpers internal. Boundary: reads exports only.
 */
import { describe, expect, it } from 'vitest';
import * as domain from '../domain/index.js';
import * as engine from '../engine/index.js';
import * as genai from '../genai/index.js';
import * as root from '../index.js';
import * as integrations from '../integrations/index.js';
import * as schemas from '../schemas/index.js';

const words = (list: string): string[] => list.split(' ');
const REQUIRED: readonly (readonly [string, object, readonly string[]])[] = [
  [
    'schemas',
    schemas,
    words(
      'householdSchema householdPlanSchema askRequestSchema askResponseSchema profileDraftSchema explainResponseSchema provenanceSchema googleServicesResponseSchema airSeriesSchema communityInputSchema INDIA_BOUNDS minutesOfDay',
    ),
  ],
  [
    'engine',
    engine,
    words('buildPlan planFacts buildAdvisory subIndex aqiFromConcentrations categoryOf'),
  ],
  [
    'domain',
    domain,
    words(
      'typicalWinterDay SOURCES SAMPLES AQI_CATEGORY_STYLE DISCLAIMER ROUTINE_KIND_DEFAULTS resolvePlaceAlias',
    ),
  ],
  [
    'genai',
    genai,
    words(
      'wrapUntrusted toModelJsonSchema profilePrompt guardProfileDraft readProfileOffline explainPrompt isExplainFaithful explainOffline askPrompt classifyQuestion askOffline guardAskAnswer',
    ),
  ],
  [
    'integrations',
    integrations,
    words(
      'calendarTemplateLink mapsDirectionsLink mapsSearchLink gmailComposeLink youtubeSearchLink whatsappShareLink',
    ),
  ],
];

describe('barrels', () => {
  it.each(REQUIRED)('%s exports every name its consumers import', (_name, barrel, names) => {
    expect(names.filter((name) => !(name in barrel))).toEqual([]);
  });

  it.each(REQUIRED)('the root re-exports everything from %s', (_name, barrel) => {
    expect(Object.keys(barrel).filter((key) => !(key in root))).toEqual([]);
  });

  it('carries the server-only helpers at the root and keeps GenAI helpers internal', () => {
    for (const name of words(
      'ok err appError redactPii sanitizeUserText foldForMatch GOOGLE_SERVICES formatInr',
    )) {
      expect(name in root, name).toBe(true);
    }
    for (const internal of words('quoteKey clockTimesIn statedFigures buildPrompt factsBlock')) {
      expect(internal in genai, internal).toBe(false);
    }
  });
});
