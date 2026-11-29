/**
 * The Community tab: an advisory for a housing society, a school or an office.
 *
 * Responsibility: collect the organiser's details, parse them with core's `communityInputSchema`
 * (a problem is announced and focus goes to the first invalid field) and build the advisory with
 * core's `buildAdvisory` from the plan's own hours, again whenever the plan changes. Boundary: no
 * numbers are made here.
 */
import { type ReactElement, useMemo, useState } from 'react';
import { buildAdvisory } from '@hawa-ghadi/core/engine';
import type { CommunityInput, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { type FieldErrors, focusField } from '../../form/form-validation';
import {
  COMMUNITY_DEFAULTS,
  type CommunityDraft,
  parseCommunityDraft,
} from '../../../lib/plan/community-form';
import { AdvisoryView } from './AdvisoryView';
import { CommunityForm } from './CommunityForm';

export interface CommunityTabProps {
  readonly plan: HouseholdPlan;
}

export function CommunityTab({ plan }: CommunityTabProps): ReactElement {
  const [draft, setDraft] = useState<CommunityDraft>(COMMUNITY_DEFAULTS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [made, setMade] = useState<{ input: CommunityInput; count: number } | undefined>();
  // The advisory is rebuilt only when the organiser submits or the plan changes.
  const advisory = useMemo(
    () => (made === undefined ? undefined : buildAdvisory(made.input, plan)),
    [made, plan],
  );

  function submit(): void {
    const parsed = parseCommunityDraft(draft);
    if (parsed.ok) {
      setErrors({});
      setMade({ input: parsed.value, count: (made?.count ?? 0) + 1 });
      return;
    }
    setErrors(parsed.error);
    const first = Object.keys(parsed.error)[0];
    if (first !== undefined) focusField(first);
  }

  const problems = Object.keys(errors).length;
  return (
    <div className="community">
      <h2>Community advisory</h2>
      <p className="lede">
        Make a notice for your society, school or office: when to hold activities outdoors, what the
        forecast implies for Delhi NCR’s GRAP, and what the group adds up to.
      </p>
      <CommunityForm draft={draft} errors={errors} onChange={setDraft} onSubmit={submit} />
      {problems === 0 ? null : (
        <p className="notice notice--error" role="alert">
          {problems === 1 ? 'One detail needs' : `${problems} details need`} attention; the first is
          highlighted.
        </p>
      )}
      {advisory === undefined || made === undefined ? null : (
        <AdvisoryView key={made.count} advisory={advisory} input={made.input} />
      )}
    </div>
  );
}
