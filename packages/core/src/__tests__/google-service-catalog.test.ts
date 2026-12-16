/**
 * Tests for the Google services catalog (the README table, GET /api/google/services and the About
 * page all read it).
 *
 * Responsibility: the catalog parses with the shared response schema, uses only the `implemented`
 * and `declined` vocabulary, carries environment variable NAMES only, gives every declined service
 * a reason and no code, and points every implemented service at files that exist in the repo.
 * Boundary: reads the file system only to prove the code paths are real.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GOOGLE_SERVICES } from '../google/service-catalog.js';
import {
  GOOGLE_SERVICE_STATUSES,
  googleServicesResponseSchema,
} from '../schemas/google-services.js';

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const implemented = GOOGLE_SERVICES.filter((service) => service.status === 'implemented');
const declined = GOOGLE_SERVICES.filter((service) => service.status === 'declined');

describe('GOOGLE_SERVICES', () => {
  it('parses with the response schema the API serves and has unique ids and the two status words', () => {
    expect(googleServicesResponseSchema.safeParse({ services: GOOGLE_SERVICES }).success).toBe(
      true,
    );
    expect(new Set(GOOGLE_SERVICES.map((service) => service.id)).size).toBe(GOOGLE_SERVICES.length);
    expect(
      GOOGLE_SERVICES.every((service) => GOOGLE_SERVICE_STATUSES.includes(service.status)),
    ).toBe(true);
  });

  it('lists what is used before what is declined', () => {
    expect(GOOGLE_SERVICES.map((service) => service.status)).toEqual(
      [...implemented, ...declined].map((service) => service.status),
    );
  });

  it('backs every implemented service with code that exists', () => {
    expect(implemented.length).toBeGreaterThan(0);
    for (const service of implemented) {
      expect(service.codePaths.length).toBeGreaterThan(0);
      for (const path of service.codePaths)
        expect(existsSync(`${REPO_ROOT}${path}`), path).toBe(true);
    }
  });

  it('gives every declined service a reason and no code', () => {
    for (const service of declined) {
      expect(service.purpose.startsWith('Declined')).toBe(true);
      expect(service.codePaths).toEqual([]);
    }
  });

  it('exposes environment variable names, never values or keys', () => {
    for (const service of GOOGLE_SERVICES)
      for (const name of service.envVars) expect(name).toMatch(/^[A-Z][A-Z0-9_]*$/);
    expect(JSON.stringify(GOOGLE_SERVICES)).not.toMatch(
      /AIza[0-9A-Za-z_-]{10,}|sk-[A-Za-z0-9]{10,}|https?:\/\/[^"]*key=/,
    );
  });

  it('names the Gemini model the server calls, and Vertex AI as the last resort, as implemented', () => {
    const gemini = GOOGLE_SERVICES.find((service) => service.id === 'gemini-api');
    expect(gemini?.name).toContain('gemini-3.5-flash-lite');
    expect(gemini?.status).toBe('implemented');
    const vertex = GOOGLE_SERVICES.find((service) => service.id === 'vertex-ai-gemini');
    expect([vertex?.status, vertex?.envVars[0]]).toEqual(['implemented', 'LLM_LAST_RESORT']);
  });

  it('lists the server-side map APIs as implemented, each behind the key and a daily cap', () => {
    const byId = (id: string) => GOOGLE_SERVICES.find((service) => service.id === id);
    const places = byId('google-places-api');
    const heatmap = byId('google-air-quality-api');
    expect([places?.status, heatmap?.status]).toEqual(['implemented', 'implemented']);
    expect(places?.envVars).toEqual(['GOOGLE_MAPS_API_KEY', 'GOOGLE_PLACES_DAILY_LIMIT']);
    expect(heatmap?.envVars).toContain('GOOGLE_HEATMAP');
    expect(heatmap?.purpose).toContain('The server switches it on');
    expect(byId('maps-javascript-api')?.status).toBe('declined');
  });
});
