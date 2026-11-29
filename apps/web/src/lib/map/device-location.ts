/**
 * "Use my location": the device's position as a place, rounded to about a kilometre and kept
 * only inside India.
 *
 * Responsibility: ask the browser once, round to 2 decimals before anything keeps the position
 * (an exact address never leaves the phone), refuse a position outside India with the reason, and
 * say in words what happened at each step. Boundary: the caller decides what the place does.
 */
import { isInsideIndia } from '@hawa-ghadi/core/domain';
import type { PlaceResult } from '@hawa-ghadi/core/schemas';
import { FORM_OUTSIDE_INDIA_MESSAGE, roundCoord } from '../geo';

/** A location fix up to ten minutes old is fine for a city-scale forecast. */
const LOCATION_MAX_AGE_MS = 600_000;
const LOCATION_TIMEOUT_MS = 10_000;

export interface LocateHandlers {
  readonly onPlace: (place: PlaceResult) => void;
  /** Words for the field's status line. */
  readonly onStatus: (status: string) => void;
}

/**
 * Asks for the device's position and hands back a rounded place inside India, or says why not.
 * @example
 * locateDevice({ onPlace: choose, onStatus: announce }); // 'My location', 28.61, 77.21
 */
export function locateDevice({ onPlace, onStatus }: LocateHandlers): void {
  if (!('geolocation' in navigator)) {
    onStatus('This browser cannot share a location. Search for your area instead.');
    return;
  }
  onStatus('Asking for your location…');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const lat = roundCoord(coords.latitude);
      const lon = roundCoord(coords.longitude);
      if (!isInsideIndia(lat, lon)) {
        onStatus(FORM_OUTSIDE_INDIA_MESSAGE);
        return;
      }
      onPlace({ name: 'My location', region: `${lat}, ${lon}`, countryCode: 'IN', lat, lon });
    },
    () => onStatus('Location was not shared. Search for your area instead.'),
    { maximumAge: LOCATION_MAX_AGE_MS, timeout: LOCATION_TIMEOUT_MS },
  );
}
