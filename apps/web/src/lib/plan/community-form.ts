/**
 * The community advisory form's draft: text fields as typed, parsed into core's input contract.
 *
 * Responsibility: keep what an organiser typed (numbers stay text until valid, so a half-typed "2"
 * is never rewritten) and parse it with `communityInputSchema`, the contract the engine trusts, or
 * give one plain message per field. Boundary: no markup; the tab builds the advisory.
 */
import { err, ok, type Result } from '@hawa-ghadi/core';
import {
  type CommunityInput,
  type CommunityKind,
  type GroupActivity,
  type TravelMode,
  MAX_COMMUNITY_HOUSEHOLDS,
  MAX_DISTANCE_KM,
  communityInputSchema,
} from '@hawa-ghadi/core/schemas';
import type { FieldErrors } from '../../components/form/form-validation';
import { PERCENT_PER_SHARE } from './numbers';

export interface CommunityDraft {
  readonly kind: CommunityKind;
  readonly name: string;
  readonly households: string;
  /** Percent of households (0–100); the contract stores a 0–1 share. */
  readonly adoptionPct: string;
  readonly activities: readonly GroupActivity[];
  readonly usualMode: TravelMode;
  readonly switchTo: TravelMode;
  readonly tripKm: string;
}

/** A mid-sized society whose families drive a short trip and could take the metro. */
export const COMMUNITY_DEFAULTS: CommunityDraft = {
  kind: 'society',
  name: '',
  households: '200',
  adoptionPct: '20',
  activities: ['walking-group'],
  usualMode: 'car-windows-open',
  switchTo: 'metro',
  tripKm: '8',
};

/** The contract's field names → the id of the control that shows them, and its message. */
export const COMMUNITY_FIELDS = {
  kind: { id: 'community-kind', message: 'Choose what kind of community this is.' },
  name: { id: 'community-name', message: 'Give your society, school or office a name.' },
  households: {
    id: 'community-households',
    message: `Enter how many households, from 1 to ${MAX_COMMUNITY_HOUSEHOLDS}.`,
  },
  adoption: { id: 'community-adoption', message: 'Enter a share between 0 and 100.' },
  activities: { id: 'community-activities', message: 'Choose at least one activity to time.' },
  usualMode: { id: 'community-usualMode', message: 'Choose how families travel now.' },
  switchTo: { id: 'community-switchTo', message: 'Choose what they could switch to.' },
  tripKm: {
    id: 'community-tripKm',
    message: `Enter a one-way trip from 0.1 to ${MAX_DISTANCE_KM} km.`,
  },
} as const;

/** `COMMUNITY_FIELDS` keyed for lookup by the field name a schema issue points at. */
const FIELD_BY_NAME: ReadonlyMap<string, { readonly id: string; readonly message: string }> =
  new Map(Object.entries(COMMUNITY_FIELDS));

/** A number box's text as a number; blank or junk is NaN, which the schema refuses. */
function toNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text);
}

/**
 * The draft as core's `CommunityInput`, or a message for every field that is not valid.
 * @example
 * parseCommunityDraft({ ...COMMUNITY_DEFAULTS, name: 'Sunrise RWA' }); // { ok: true, value: … }
 */
export function parseCommunityDraft(draft: CommunityDraft): Result<CommunityInput, FieldErrors> {
  const parsed = communityInputSchema.safeParse({
    kind: draft.kind,
    name: draft.name,
    households: toNumber(draft.households),
    adoption: toNumber(draft.adoptionPct) / PERCENT_PER_SHARE,
    activities: draft.activities,
    usualMode: draft.usualMode,
    switchTo: draft.switchTo,
    tripKm: toNumber(draft.tripKm),
  });
  if (parsed.success) return ok(parsed.data);
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const name = issue.path[0];
    const field = typeof name === 'string' ? FIELD_BY_NAME.get(name) : undefined;
    if (field !== undefined) errors[field.id] = field.message;
  }
  return err(errors);
}
