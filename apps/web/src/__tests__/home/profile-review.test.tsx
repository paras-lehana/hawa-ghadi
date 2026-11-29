/**
 * The review card on its own: it takes focus when it appears, shows only the parts the draft
 * holds, says when an outing's time can move, labels the family's quoted words in plain words
 * (never core's field keys) and hands Apply and Discard back to the caller.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileDraft } from '@hawa-ghadi/core/schemas';
import { ProfileReview } from '../../components/home/ProfileReview';
import { GEMINI_PROVENANCE } from '../helpers';

/** A draft with no place, no quotes and nothing missing, and one flexible outing. */
const WALK_ONLY: ProfileDraft = {
  people: [{ label: 'Dadi', ageBand: '61-plus', conditions: ['asthma', 'heart'] }],
  routines: [
    {
      kind: 'walk',
      label: 'Evening walk',
      peopleLabels: ['Dadi'],
      start: '18:00',
      durationMin: 30,
      mode: 'on-foot',
      distanceKm: 2,
      flexible: true,
    },
  ],
  quotes: [],
  missing: [],
};

/** The same family read from its own words, with the quotes filed the way core's guard keeps them. */
const QUOTED: ProfileDraft = {
  ...WALK_ONLY,
  placeQuery: 'Dwarka',
  quotes: [
    { field: 'place', value: 'Dwarka', quote: 'Hum Dwarka mein rehte hain' },
    { field: 'person:Dadi', value: '61-plus', quote: 'Dadi ko asthma hai' },
    { field: 'routine:Evening walk', value: '18:00', quote: 'shaam 6 baje tahalne jaati hain' },
  ],
};

function renderReview(draft = WALK_ONLY, onApply = vi.fn(), onDiscard = vi.fn()): void {
  render(
    <ProfileReview
      draft={draft}
      provenance={GEMINI_PROVENANCE}
      onApply={onApply}
      onDiscard={onDiscard}
    />,
  );
}

describe('ProfileReview', () => {
  it('takes focus when it appears, so a screen reader announces it', () => {
    renderReview();
    expect(screen.getByRole('heading', { name: 'What we understood' })).toHaveFocus();
  });

  it('shows only what the draft holds and says when an outing can move', () => {
    renderReview();
    const facts = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(facts).toEqual([
      'Dadi: Elder (61+), Asthma, Heart condition',
      'Evening walk (Walk) at 18:00, On foot, time can move',
    ]);
    expect(screen.queryByText(/^Place:/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'In your words' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Still needed' })).not.toBeInTheDocument();
  });

  it('labels each quote in plain words and keeps the quoted words exactly', () => {
    renderReview(QUOTED);
    const quotes = within(screen.getByRole('list', { name: 'In your words' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(quotes).toEqual([
      'Place — Hum Dwarka mein rehte hain',
      'Dadi, age 61+ — Dadi ko asthma hai',
      'Evening walk, 18:00 — shaam 6 baje tahalne jaati hain',
    ]);
    expect(screen.queryByText(/person:|routine:/)).not.toBeInTheDocument();
  });

  it('hands Apply and Discard back to the caller', async () => {
    const onApply = vi.fn();
    const onDiscard = vi.fn();
    renderReview(WALK_ONLY, onApply, onDiscard);
    await userEvent.click(screen.getByRole('button', { name: 'Apply to the form' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });
});
