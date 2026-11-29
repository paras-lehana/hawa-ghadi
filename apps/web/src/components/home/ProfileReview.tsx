/**
 * The review card for what the family reader understood: the place, who lives there and their
 * outings, the family's own words behind each answer (under a plain label such as "Dadi, age 61+",
 * never core's field key), and what is still missing. Nothing in the form changes until the
 * family presses Apply.
 */
import { type ReactElement, useEffect, useRef } from 'react';
import type { ProfileDraft, Provenance } from '@hawa-ghadi/core/schemas';
import {
  AGE_BAND_LABELS,
  CONDITION_LABELS,
  ROUTINE_KIND_LABELS,
  TRAVEL_MODE_LABELS,
} from '../../lib/labels';
import { quoteLabel } from '../../lib/quote-labels';
import { ProvenanceBadge } from '../ui/ProvenanceBadge';
import { Words } from '../ui/Words';

export interface ProfileReviewProps {
  readonly draft: ProfileDraft;
  readonly provenance: Provenance;
  readonly onApply: () => void;
  readonly onDiscard: () => void;
}

interface DraftPartProps {
  readonly draft: ProfileDraft;
}

function DraftFacts({ draft }: DraftPartProps): ReactElement {
  return (
    <ul className="review__facts">
      {draft.placeQuery === undefined ? null : (
        <li>
          Place: <Words text={draft.placeQuery} /> (you will choose the exact match)
        </li>
      )}
      {draft.people.map((p) => (
        <li key={`person-${p.label}`}>
          <Words text={p.label} />: {AGE_BAND_LABELS[p.ageBand]}
          {p.conditions.map((c) => `, ${CONDITION_LABELS[c]}`).join('')}
        </li>
      ))}
      {draft.routines.map((r) => (
        <li key={`routine-${r.label}-${r.start}`}>
          <Words text={r.label} /> ({ROUTINE_KIND_LABELS[r.kind]}) at {r.start},{' '}
          {TRAVEL_MODE_LABELS[r.mode]}
          {r.flexible ? ', time can move' : ''}
        </li>
      ))}
    </ul>
  );
}

function DraftQuotes({ draft }: DraftPartProps): ReactElement | null {
  if (draft.quotes.length === 0) return null;
  return (
    <>
      <h4 id="review-quotes-heading">In your words</h4>
      <ul className="review__quotes" aria-labelledby="review-quotes-heading">
        {draft.quotes.map((q) => (
          <li key={`${q.field}-${q.quote}`}>
            <span className="muted">
              <Words text={quoteLabel(q)} />
            </span>{' '}
            —{' '}
            <q>
              <Words text={q.quote} />
            </q>
          </li>
        ))}
      </ul>
    </>
  );
}

function StillNeeded({ draft }: DraftPartProps): ReactElement | null {
  if (draft.missing.length === 0) return null;
  return (
    <>
      <h4>Still needed</h4>
      <ul>
        {draft.missing.map((line) => (
          <li key={line}>
            <Words text={line} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function ProfileReview({
  draft,
  provenance,
  onApply,
  onDiscard,
}: ProfileReviewProps): ReactElement {
  const heading = useRef<HTMLHeadingElement>(null);
  // Landing on the title when the card appears lets a screen reader announce the result.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="review" aria-labelledby="review-heading">
      <h3 id="review-heading" tabIndex={-1} ref={heading}>
        What we understood
      </h3>
      <ProvenanceBadge provenance={provenance} />
      <DraftFacts draft={draft} />
      <DraftQuotes draft={draft} />
      <StillNeeded draft={draft} />
      <p className="muted">Nothing in the form changes until you press Apply.</p>
      <div className="actions">
        <button type="button" className="button button--cta" onClick={onApply}>
          Apply to the form
        </button>
        <button type="button" className="button" onClick={onDiscard}>
          Discard
        </button>
      </div>
    </section>
  );
}
