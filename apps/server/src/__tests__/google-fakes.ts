/**
 * Google Maps Platform test helpers: a fake key, the config with or without it, and PNG replies for
 * heatmap tiles. No real key exists in any test; every Google call reaches the fake fetch.
 */
import type { ServerConfig } from '../config.js';

type GoogleMapsConfig = ServerConfig['googleMaps'];

/** The fake Google key; no response or log line may ever contain it. */
export const GOOGLE_TEST_KEY = 'google-maps-secret-789';

/** Google as the defaults leave it: no key, heatmap off, the default caps. */
export const NO_GOOGLE: GoogleMapsConfig = {
  apiKey: undefined,
  heatmap: false,
  placesDailyLimit: 400,
  heatmapDailyLimit: 600,
};

/** Google with the fake key; `overrides` change the switch or the caps. */
export function googleMaps(overrides: Partial<GoogleMapsConfig> = {}): GoogleMapsConfig {
  return { ...NO_GOOGLE, apiKey: GOOGLE_TEST_KEY, ...overrides };
}

/** The eight-byte PNG signature followed by `rest`: enough for the server's PNG check. */
export function pngBytes(...rest: number[]): Uint8Array<ArrayBuffer> {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...rest]);
}

/** An image reply with `bytes` as its body. */
export function image(bytes: Uint8Array<ArrayBuffer>, status = 200): Promise<Response> {
  return Promise.resolve(new Response(bytes, { status, headers: { 'content-type': 'image/png' } }));
}
