/**
 * Tests for a burst of place suggestions: the same query asked at once (two neighbours typing the
 * same name, or a double keystroke) makes one request to Google and spends one unit of the cap.
 * The service is called directly, with Google's reply held until both requests are in.
 */
import { describe, expect, it } from 'vitest';
import { createJsonLogger } from '../logger.js';
import { createPlaceSuggestions } from '../maps/place-suggestions.js';
import { googleMaps } from './google-fakes.js';
import { CLOCK_START_MS, json } from './helpers.js';

const SESSION = 'burst-session-1';

describe('place suggestions asked at once', () => {
  it('sends one request, spending one unit of the cap, for the same query', async () => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let sent = 0;
    const held: typeof fetch = async () => {
      sent += 1;
      await gate;
      return json({ suggestions: [] });
    };
    const places = createPlaceSuggestions({
      fetch: held,
      google: googleMaps({ placesDailyLimit: 1 }),
      now: () => CLOCK_START_MS,
      logger: createJsonLogger(() => undefined),
    });
    const answers = Promise.all([
      places.suggest('Lucknow', SESSION),
      places.suggest('lucknow', SESSION),
    ]);
    release();
    // Without the shared request, the second would find the cap spent and answer 503.
    expect([(await answers).map((answer) => answer.ok), sent]).toEqual([[true, true], 1]);
  });
});
