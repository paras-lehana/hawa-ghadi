/**
 * The household the plan is made for: kept in the address (a share link) and this tab's session.
 *
 * Responsibility: one store for the planned household — encode it into the `#h=` fragment of
 * /plan (the address bar is always a working share link, with no server storage), remember it in
 * sessionStorage (Home → Plan → Home keeps the details), re-validate whatever comes back with
 * core's `householdSchema` (both are untrusted input), and share it with React through
 * `useHousehold`. The family's reading travels inside the household. Boundary: no plan building
 * and no network; the plan page builds from `household` and saves changes through `save`.
 */
import { useSyncExternalStore } from 'react';
import { type Household, householdSchema } from '@hawa-ghadi/core/schemas';
import { readStored, writeStored } from './preferences';

/** A share link carries the whole household after `#h=`. */
export const HOUSEHOLD_FRAGMENT_PREFIX = 'h=';
export const HOUSEHOLD_STORAGE_KEY = 'hawa-ghadi:household';
export const PLAN_PATH = '/plan';
export const LINK_ERROR_MESSAGE =
  'This share link is damaged or from an older version, so it could not be opened.';

/** Where the household came from: a share link, this session, or the form just now. */
export type HouseholdOrigin = 'none' | 'link' | 'session' | 'saved';

export interface HouseholdSnapshot {
  readonly household: Household | undefined;
  /** Why a `#h=` link could not be opened (the household then falls back to the session's). */
  readonly linkError: string | undefined;
  readonly origin: HouseholdOrigin;
  /** Bumps on every change, so a plan, an announcement or a request can key off it. */
  readonly version: number;
}

/**
 * The household as URL-safe base64 of its JSON.
 * Efficiency: plain JSON, no compression step — a family of four with six outings is about 2 kB,
 * well inside any address bar, and encoding stays synchronous.
 * @example
 * decodeHousehold(encodeHousehold(household)); // the same household
 */
export function encodeHousehold(household: Household): string {
  const bytes = new TextEncoder().encode(JSON.stringify(household));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/**
 * The household a code carries, validated; undefined for anything damaged or off-contract.
 * @example
 * decodeHousehold('not-a-household'); // undefined
 */
export function decodeHousehold(code: string): Household | undefined {
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    const json = new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    const parsed = householdSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The `#h=…` fragment for a household.
 * @example
 * householdFragment(household); // '#h=eyJwbGFjZSI6…'
 */
export function householdFragment(household: Household): string {
  return `#${HOUSEHOLD_FRAGMENT_PREFIX}${encodeHousehold(household)}`;
}

/**
 * The share link for a household on an origin.
 * @example
 * shareLink(household, 'https://hawaghadi.lehana.in'); // 'https://hawaghadi.lehana.in/plan#h=…'
 */
export function shareLink(household: Household, origin: string): string {
  return `${origin}${PLAN_PATH}${householdFragment(household)}`;
}

/** The code after `#h=`, or undefined when the hash is something else (a tab, a section). */
function fragmentCode(hash: string): string | undefined {
  const fragment = hash.replace(/^#/, '');
  return fragment.startsWith(HOUSEHOLD_FRAGMENT_PREFIX)
    ? fragment.slice(HOUSEHOLD_FRAGMENT_PREFIX.length)
    : undefined;
}

/** A `#h=` link wins over the session; a damaged link says so and falls back to the session. */
function readSnapshot(version: number): HouseholdSnapshot {
  const code = fragmentCode(window.location.hash);
  const linked = code === undefined ? undefined : decodeHousehold(code);
  if (code !== undefined && linked !== undefined) {
    writeStored('session', HOUSEHOLD_STORAGE_KEY, code);
    return { household: linked, linkError: undefined, origin: 'link', version };
  }
  const linkError = code === undefined ? undefined : LINK_ERROR_MESSAGE;
  const stored = readStored('session', HOUSEHOLD_STORAGE_KEY);
  const household = stored === null ? undefined : decodeHousehold(stored);
  return { household, linkError, origin: household === undefined ? 'none' : 'session', version };
}

let snapshot: HouseholdSnapshot | undefined;
const listeners = new Set<() => void>();

function current(): HouseholdSnapshot {
  snapshot ??= readSnapshot(0);
  return snapshot;
}

function publish(next: HouseholdSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

/**
 * Re-reads the household from the address and the session (a link pasted into the same tab).
 * @example
 * reloadHousehold();
 */
export function reloadHousehold(): void {
  publish(readSnapshot((snapshot?.version ?? 0) + 1));
}

/**
 * Stores a validated household; on /plan the address bar becomes its share link at once.
 * @example
 * saveHousehold(household); // then navigate(`/plan${householdFragment(household)}`)
 */
export function saveHousehold(household: Household): void {
  const code = encodeHousehold(household);
  writeStored('session', HOUSEHOLD_STORAGE_KEY, code);
  if (window.location.pathname === PLAN_PATH) {
    // Keep the router's own history state, so Back and Forward still line up.
    const url = `${PLAN_PATH}${window.location.search}#${HOUSEHOLD_FRAGMENT_PREFIX}${code}`;
    window.history.replaceState(window.history.state, '', url);
  }
  publish({ household, linkError: undefined, origin: 'saved', version: current().version + 1 });
}

function onHashChange(): void {
  if (fragmentCode(window.location.hash) !== undefined) reloadHousehold();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('hashchange', onHashChange);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('hashchange', onHashChange);
  };
}

/**
 * The planned household, one store shared by every component that asks, plus `save`.
 * @example
 * const { household, version, save } = useHousehold();
 */
export function useHousehold(): HouseholdSnapshot & { readonly save: typeof saveHousehold } {
  return { ...useSyncExternalStore(subscribe, current, current), save: saveHousehold };
}
