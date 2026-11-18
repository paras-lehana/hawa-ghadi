/**
 * The first half of the organiser's form: what kind of community, its name and its size.
 *
 * Responsibility: the kind, name, number of households and the share who might switch their daily
 * trip, as labelled native controls at the 44 px target; messages come from the form's error
 * context. Boundary: controlled by `CommunityForm`, which owns the draft and its parsing.
 */
import type { ReactElement } from 'react';
import { COMMUNITY_KINDS } from '@hawa-ghadi/core/schemas';
import { COMMUNITY_FIELDS, type CommunityDraft } from '../../../lib/plan/community-form';
import { COMMUNITY_KIND_WORDS } from '../../../lib/plan/words';
import { Field, optionsFor, pick } from '../../form/Field';

export interface CommunitySectionProps {
  readonly draft: CommunityDraft;
  readonly set: <K extends keyof CommunityDraft>(key: K, value: CommunityDraft[K]) => void;
}

export function CommunityBasics({ draft, set }: CommunitySectionProps): ReactElement {
  return (
    <>
      <div className="field-row">
        <Field id={COMMUNITY_FIELDS.kind.id} label="What kind of community">
          {(control) => (
            <select
              {...control}
              value={draft.kind}
              onChange={(e) => set('kind', pick(COMMUNITY_KINDS, e.target.value, draft.kind))}
            >
              {optionsFor(COMMUNITY_KINDS, COMMUNITY_KIND_WORDS)}
            </select>
          )}
        </Field>
        <Field id={COMMUNITY_FIELDS.name.id} label="Its name">
          {(control) => (
            <input
              {...control}
              type="text"
              autoComplete="off"
              value={draft.name}
              onChange={(e) => set('name', e.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="field-row">
        <Field id={COMMUNITY_FIELDS.households.id} label="Households">
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min="1"
              value={draft.households}
              onChange={(e) => set('households', e.target.value)}
            />
          )}
        </Field>
        <Field
          id={COMMUNITY_FIELDS.adoption.id}
          label="Share who might switch (%)"
          hint="A guess is fine."
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={draft.adoptionPct}
              onChange={(e) => set('adoptionPct', e.target.value)}
            />
          )}
        </Field>
      </div>
    </>
  );
}
