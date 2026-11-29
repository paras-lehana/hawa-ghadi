/**
 * Google Places API (New) client: suggestions while a family types, and the place it picks.
 *
 * Responsibility: ask Autocomplete for Indian places and Place Details for the chosen one, under
 * one session token (Google bills a search and its lookup as one session), requesting Essentials
 * fields only; validate each reply and map it to the core map contracts. Boundary: no key policy,
 * cache or cap (place-suggestions.ts); a malformed suggestion is dropped, never guessed.
 */
import {
  MAX_LABEL_CHARS,
  MAX_LINE_CHARS,
  MAX_PLACE_SUGGESTIONS,
  type PlaceResult,
  type PlaceSuggestion,
  type Result,
  appError,
  clipText,
  err,
  ok,
  placeResultSchema,
  placeSuggestionSchema,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { GOOGLE_MAPS_URLS, fetchUpstreamReply } from '../air/upstream.js';

/** Only what the suggestion list shows, which keeps each request on the cheapest tier. */
const SUGGESTION_FIELDS =
  'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat';
/** Essentials fields only: displayName is a pricier tier, so the name comes from the address. */
const DETAILS_FIELDS = 'location,shortFormattedAddress,addressComponents';
/** English names, like the rest of the app. */
const LANGUAGE = 'en';
/** Address parts that name a place the way a family says it, most specific first. */
const NAME_TYPES = ['sublocality_level_1', 'locality'] as const;

/** What every call needs: the outbound fetch and the server's key. */
export interface GooglePlacesDeps {
  readonly fetch: typeof fetch;
  readonly apiKey: string;
}

const textSchema = z.object({ text: z.string() });
const predictionSchema = z.object({
  placePrediction: z.object({
    placeId: z.string(),
    structuredFormat: z.object({ mainText: textSchema, secondaryText: textSchema.optional() }),
  }),
});
const autocompleteReplySchema = z.object({ suggestions: z.array(z.unknown()).default([]) });

const componentSchema = z.object({
  longText: z.string(),
  shortText: z.string(),
  types: z.array(z.string()),
});
const detailsReplySchema = z.object({
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  shortFormattedAddress: z.string().default(''),
  addressComponents: z.array(componentSchema).default([]),
});
type AddressComponent = z.infer<typeof componentSchema>;

/** The key and field mask every request carries. */
function headersFor(apiKey: string, fields: string): Record<string, string> {
  return { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': fields };
}

/** One suggestion in the contract's shape, or nothing for a malformed entry. */
function toSuggestion(raw: unknown): PlaceSuggestion[] {
  const prediction = predictionSchema.safeParse(raw);
  if (!prediction.success) return [];
  const { placeId, structuredFormat } = prediction.data.placePrediction;
  const suggestion = placeSuggestionSchema.safeParse({
    id: placeId,
    name: clipText(structuredFormat.mainText.text, MAX_LABEL_CHARS),
    detail: clipText(structuredFormat.secondaryText?.text ?? '', MAX_LINE_CHARS),
  });
  return suggestion.success ? [suggestion.data] : [];
}

/** The first address part of the first of `types` that has one. */
function partOfType(
  parts: readonly AddressComponent[],
  ...types: readonly string[]
): AddressComponent | undefined {
  for (const type of types) {
    const part = parts.find((candidate) => candidate.types.includes(type));
    if (part !== undefined) return part;
  }
  return undefined;
}

/**
 * The details reply as a place, named from its address (displayName is not requested), or
 * undefined when it does not fit the contract.
 */
function toPlace(details: z.infer<typeof detailsReplySchema>): PlaceResult | undefined {
  const parts = details.addressComponents;
  const named = partOfType(parts, ...NAME_TYPES)?.longText;
  const name = named ?? details.shortFormattedAddress.split(',')[0] ?? '';
  const region = partOfType(parts, 'administrative_area_level_1')?.longText;
  const place = placeResultSchema.safeParse({
    name: clipText(name, MAX_LABEL_CHARS),
    ...(region === undefined ? {} : { region: clipText(region, MAX_LABEL_CHARS) }),
    countryCode: (partOfType(parts, 'country')?.shortText ?? '').toUpperCase(),
    lat: details.location.latitude,
    lon: details.location.longitude,
  });
  return place.success ? place.data : undefined;
}

/**
 * Up to five Indian places matching what was typed.
 * @example
 * await suggestPlaces({ fetch, apiKey }, 'Dwarka', sessionToken); // ok([{ id, name: 'Dwarka', detail: 'New Delhi, Delhi, India' }, …])
 */
export async function suggestPlaces(
  deps: GooglePlacesDeps,
  input: string,
  sessionToken: string,
): Promise<Result<PlaceSuggestion[]>> {
  const reply = await fetchUpstreamReply({
    fetch: deps.fetch,
    endpoint: GOOGLE_MAPS_URLS.autocomplete,
    params: {},
    headers: headersFor(deps.apiKey, SUGGESTION_FIELDS),
    body: { input, sessionToken, includedRegionCodes: ['in'], languageCode: LANGUAGE },
    schema: autocompleteReplySchema,
    label: 'place-suggestions',
  });
  if (!reply.ok) return reply;
  return ok(reply.value.suggestions.flatMap(toSuggestion).slice(0, MAX_PLACE_SUGGESTIONS));
}

/**
 * The chosen place's name, region and position; a reply that cannot name or place it is refused.
 * @example
 * await placeDetails({ fetch, apiKey }, 'ChIJ…', sessionToken); // ok({ name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat, lon })
 */
export async function placeDetails(
  deps: GooglePlacesDeps,
  id: string,
  sessionToken: string,
): Promise<Result<PlaceResult>> {
  const reply = await fetchUpstreamReply({
    fetch: deps.fetch,
    endpoint: `${GOOGLE_MAPS_URLS.placeDetails}/${encodeURIComponent(id)}`,
    params: { sessionToken, languageCode: LANGUAGE },
    headers: headersFor(deps.apiKey, DETAILS_FIELDS),
    schema: detailsReplySchema,
    label: 'place-details',
  });
  if (!reply.ok) return reply;
  const place = toPlace(reply.value);
  if (place !== undefined) return ok(place);
  return err(appError('UPSTREAM_FAILURE', undefined, 'place-details reply has no usable place'));
}
