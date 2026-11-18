/**
 * Home: the pitch, "Describe your family" and the household form, ending in "Make our plan".
 *
 * Responsibility: own the form state (the describe box's Apply and the samples both fill it), start
 * from the household of this session or share link when there is one, and on a valid submit save
 * the household (session + `#h=` link) and open /plan. Boundary: composition only; validation,
 * drafts and storage live in form/*, home/* and lib/household-state.
 */
import { type ReactElement, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Household, Language, ProfileDraft } from '@hawa-ghadi/core/schemas';
import { HouseholdForm } from '../components/form/HouseholdForm';
import { applyDraft } from '../components/form/form-draft';
import { type FormState, emptyForm } from '../components/form/form-state';
import { DescribeBox } from '../components/home/DescribeBox';
import { Differences } from '../components/home/Differences';
import { Hero } from '../components/home/Hero';
import { LiveRegion } from '../components/ui/LiveRegion';
import { PLAN_PATH, householdFragment, useHousehold } from '../lib/household-state';
import { usePageTitle } from '../lib/use-page-title';

export const APPLIED_MESSAGE =
  'Applied to the form below. Choose your place, check the details, then make your plan.';

export function HomePage(): ReactElement {
  usePageTitle('Cleaner hours for your family');
  const navigate = useNavigate();
  const { household, save } = useHousehold();
  const [form, setForm] = useState<FormState>(() => household ?? emptyForm());
  const [placeQuery, setPlaceQuery] = useState('');
  const [status, setStatus] = useState('');

  function apply(draft: ProfileDraft, language: Language): void {
    setForm((current) => applyDraft(current, draft, language));
    setPlaceQuery(draft.placeQuery ?? '');
    setStatus(APPLIED_MESSAGE);
    // The review card closes with Apply; the place search is the next step.
    document.getElementById('place')?.focus();
  }

  function plan(next: Household): void {
    save(next);
    void navigate(`${PLAN_PATH}${householdFragment(next)}`);
  }

  return (
    <div className="container home">
      <Hero />
      <Differences />
      <DescribeBox onApply={apply} />
      <LiveRegion message={status} />
      <HouseholdForm form={form} update={setForm} suggestedQuery={placeQuery} onSubmit={plan} />
    </div>
  );
}
