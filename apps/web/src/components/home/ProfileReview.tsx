/**
 * The review card for what the family reader understood: who, which outings, the home, each with
 * the family's own words quoted, and what is still missing.
 *
 * Responsibility: show the draft so the family can check it against what they wrote, and change
 * nothing until they press Apply. Every field the reader kept carries a quote found in the text
 * (core's guard drops the rest). Boundary: presentation; Apply and Discard are the page's.
 */
import type { ReactElement } from 'react';
import type { ProfileDraft, Provenance } from '@hawa-ghadi/core/schemas';
import {
  AGE_BAND_LABELS,
  CONDITION_LABELS,
  ROUTINE_KIND_LABELS,
  TRAVEL_MODE_LABELS,
} from '../../lib/labels';
import { ProvenanceBadge } from '../ui/ProvenanceBadge';
import { Words } from '../ui/Words';

export interface ProfileReviewProps {
  readonly draft: ProfileDraft;
  readonly provenance: Provenance;
  readonly onApply: () => void;
  readonly onDiscard: () => void;
}

export function ProfileReview({
  draft,
  provenance,
  onApply,
  onDiscard,
}: ProfileReviewProps): ReactElement {
  return (
    <section className="review" aria-labelledby="review-heading">
      <h3 id="review-heading" tabIndex={-1}>
        What we understood
      </h3>
      <ProvenanceBadge provenance={provenance} />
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
      {draft.quotes.length === 0 ? null : (
        <>
          <h4>In your words</h4>
          <ul className="review__quotes">
            {draft.quotes.map((q) => (
              <li key={`${q.field}-${q.quote}`}>
                <span className="muted">{q.field}:</span> <Words text={q.value} /> —{' '}
                <q>
                  <Words text={q.quote} />
                </q>
              </li>
            ))}
          </ul>
        </>
      )}
      {draft.missing.length === 0 ? null : (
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
      )}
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
