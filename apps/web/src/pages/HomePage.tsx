/**
 * Home: the pitch, "Describe your family" and the household form. The page owns the form, which
 * the describe box's Apply and the samples both fill; a valid submit saves the household and
 * opens /plan with its share link.
 */
import { type ReactElement, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Household, Language, ProfileDraft } from '@hawa-ghadi/core/schemas';
import { applyDraft } from '../components/form/form-draft';
import { type FormState, emptyForm } from '../components/form/form-state';
import { HouseholdForm } from '../components/form/HouseholdForm';
import { DescribeBox } from '../components/home/DescribeBox';
import { Differences } from '../components/home/Differences';
import { Hero } from '../components/home/Hero';
import { ELEMENT_IDS } from '../components/ui/element-ids';
import { LiveRegion } from '../components/ui/LiveRegion';
import { PLAN_PATH, householdFragment, useHousehold } from '../lib/household-state';
import { usePageTitle } from '../lib/use-page-title';

const APPLIED_MESSAGE =
  'Applied to the form below. Choose your place, check the details, then make your plan.';

export function HomePage(): ReactElement {
  usePageTitle('Cleaner hours for your family');
  const navigate = useNavigate();
  const { household, save } = useHousehold();
  const [form, setForm] = useState<FormState>(() => household ?? emptyForm());
  const [placeQuery, setPlaceQuery] = useState('');
  const [announcement, setAnnouncement] = useState('');

  function fillFromDraft(draft: ProfileDraft, language: Language): void {
    setForm((current) => applyDraft(current, draft, language));
    setPlaceQuery(draft.placeQuery ?? '');
    setAnnouncement(APPLIED_MESSAGE);
    // The review card closes with Apply; choosing the place is the next step.
    document.getElementById(ELEMENT_IDS.placeInput)?.focus();
  }

  function openPlan(next: Household): void {
    save(next);
    void navigate(`${PLAN_PATH}${householdFragment(next)}`);
  }

  return (
    <div className="container home">
      <Hero />
      <Differences />
      <DescribeBox onApply={fillFromDraft} />
      <LiveRegion message={announcement} />
      <HouseholdForm form={form} update={setForm} suggestedQuery={placeQuery} onSubmit={openPlan} />
    </div>
  );
}
