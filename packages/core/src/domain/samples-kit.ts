/**
 * The shape of a sample household and the small builders its four rows share.
 *
 * Responsibility: `Sample`, plus `person`, `outing` and `home` (each fills the defaults a family
 * would leave alone) and the two region stamps, so `samples.ts` reads as four households and
 * nothing else. Boundary: types and builders; no data of its own.
 */
import type { CommunityInput } from '../schemas/community.js';
import type { Home, Household, Person, Routine } from '../schemas/household.js';

export interface Sample {
  readonly id: string;
  readonly title: string;
  /** One line under the button: what makes this household interesting. */
  readonly blurb: string;
  readonly household: Household;
  /** The organiser's community form, for the society sample. */
  readonly community?: CommunityInput;
}

export const person = (
  id: string,
  label: string,
  ageBand: Person['ageBand'],
  conditions: Person['conditions'] = [],
): Person => ({
  id,
  label,
  ageBand,
  conditions,
});

export const outing = (
  fields: Pick<Routine, 'id' | 'kind' | 'label' | 'personIds' | 'start' | 'durationMin' | 'mode'> &
    Partial<Routine>,
): Routine => ({
  timing: { kind: 'fixed' },
  distanceKm: 0,
  modeCanChange: false,
  ...fields,
});

export const home = (fields: Partial<Home>): Home => ({
  windowSeal: 'average',
  bedroomM2: 14,
  ceilingM: 2.75,
  purifierCadrM3h: 0,
  cooking: 'lpg',
  habits: [],
  budget: 'under-10000',
  ...fields,
});

export const delhi = { region: 'National Capital Territory of Delhi', countryCode: 'IN' } as const;
export const up = { region: 'Uttar Pradesh', countryCode: 'IN' } as const;
