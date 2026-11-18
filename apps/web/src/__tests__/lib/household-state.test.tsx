/**
 * Responsibility: the household store — the `#h=` share code round-trips through core's schema,
 * a link wins over the session, a damaged link says so and falls back, saving on /plan rewrites
 * the address, and every hook sees the same household.
 * Boundary: jsdom's address and sessionStorage; the household is core's first sample.
 */
import type { ReactElement } from 'react';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  HOUSEHOLD_STORAGE_KEY,
  LINK_ERROR_MESSAGE,
  decodeHousehold,
  encodeHousehold,
  householdFragment,
  reloadHousehold,
  saveHousehold,
  shareLink,
  useHousehold,
} from '../../lib/household-state';
import { sampleHousehold } from '../helpers';

const household = sampleHousehold();

const NAME = household.place.name;

function Probe(): ReactElement {
  const { household: current, origin, linkError } = useHousehold();
  return (
    <p data-testid="probe">
      {[current?.place.name ?? 'none', origin, linkError ?? 'ok'].join('|')}
    </p>
  );
}

const probe = (): HTMLElement => screen.getByTestId('probe');

describe('share code', () => {
  it('round-trips a household, Hindi labels included', () => {
    const hindi = {
      ...household,
      people: household.people.map((p, i) => (i === 0 ? { ...p, label: 'दादी' } : p)),
    };
    expect(decodeHousehold(encodeHousehold(hindi))).toEqual(hindi);
    expect(encodeHousehold(household)).toMatch(/^[\w-]+$/);
  });

  it.each(['', 'not-base64!', btoa('{"place":1}'), btoa('[')])('rejects %j', (code) => {
    expect(decodeHousehold(code)).toBeUndefined();
  });

  it('builds the /plan share link', () => {
    expect(shareLink(household, 'https://example.test')).toBe(
      `https://example.test/plan${householdFragment(household)}`,
    );
  });
});

describe('household store', () => {
  it('opens a #h= link and remembers it for the session', () => {
    window.history.replaceState(null, '', `/plan${householdFragment(household)}`);
    reloadHousehold();
    render(<Probe />);
    expect(probe()).toHaveTextContent(`${NAME}|link|ok`);
    expect(window.sessionStorage.getItem(HOUSEHOLD_STORAGE_KEY)).toBe(encodeHousehold(household));
  });

  it('falls back to the session when a link is damaged, and says why', () => {
    window.sessionStorage.setItem(HOUSEHOLD_STORAGE_KEY, encodeHousehold(household));
    window.history.replaceState(null, '', '/plan#h=broken');
    reloadHousehold();
    render(<Probe />);
    expect(probe()).toHaveTextContent(`${NAME}|session|${LINK_ERROR_MESSAGE}`);
  });

  it('ignores a fragment that is not a household (a tab or a section)', () => {
    window.history.replaceState(null, '', '/plan#indoor');
    reloadHousehold();
    render(<Probe />);
    expect(probe()).toHaveTextContent('none|none|ok');
  });

  it('saves on /plan: rewrites the address, keeps router state, and updates every hook', () => {
    window.history.replaceState({ idx: 3 }, '', '/plan');
    reloadHousehold();
    render(
      <>
        <Probe />
        <Probe />
      </>,
    );
    act(() => saveHousehold(household));
    expect(screen.getAllByTestId('probe').map((p) => p.textContent)).toEqual([
      `${NAME}|saved|ok`,
      `${NAME}|saved|ok`,
    ]);
    expect(window.location.hash).toBe(householdFragment(household));
    expect(window.history.state).toEqual({ idx: 3 });
  });

  it('saves on the home page without touching the address', () => {
    saveHousehold(household);
    expect(window.location.pathname + window.location.hash).toBe('/');
    expect(window.sessionStorage.getItem(HOUSEHOLD_STORAGE_KEY)).toBe(encodeHousehold(household));
  });

  it('re-reads a pasted link on hashchange', () => {
    render(<Probe />);
    act(() => {
      window.history.replaceState(null, '', `/plan${householdFragment(household)}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(probe()).toHaveTextContent(`${NAME}|link|ok`);
  });
});
