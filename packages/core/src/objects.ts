/**
 * Optional-field copying under `exactOptionalPropertyTypes`.
 *
 * Responsibility: copy a record built field by field, leaving out the fields that are
 * undefined, so an optional field is either present with a value or absent (the compiler
 * forbids `key: undefined`). One typed call replaces a wall of
 * `...(x === undefined ? {} : { x })` spreads. Boundary: shallow and pure; no casts.
 */

/** A value with `undefined` removed from its type. */
type Defined<T> = Exclude<T, undefined>;

/** The named fields of `T`, each optional and never `undefined`. */
export type DefinedPick<T, K extends keyof T> = { [P in K]?: Defined<T[P]> };

/** Narrows a value to "not undefined" (a type guard, so generic code needs no cast). */
function isDefined<V>(value: V): value is Defined<V> {
  return value !== undefined;
}

/** Narrows a string to a key the record really owns. */
function isOwnKey<T extends object>(record: T, key: PropertyKey): key is keyof T {
  return Object.hasOwn(record, key);
}

/**
 * Copies a record without its undefined fields, for a record built field by field.
 * @example
 * withoutUndefined({ city: fields.city?.value, kind: fields.kind?.value }); // { city: 'Jaipur' } when only city was read
 */
export function withoutUndefined<T extends object>(record: T): DefinedPick<T, keyof T> {
  const kept: DefinedPick<T, keyof T> = {};
  for (const key of Object.keys(record)) {
    if (!isOwnKey(record, key)) continue;
    const value = record[key];
    if (isDefined(value)) kept[key] = value;
  }
  return kept;
}
