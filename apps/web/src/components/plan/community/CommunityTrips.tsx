/**
 * The second half of the organiser's form: the activities to time and the trip families could switch.
 *
 * Responsibility: the outdoor activities (assembly, sports, walking group, pick-up and drop,
 * events), how families travel now, what they could switch to and the usual one-way trip, as
 * labelled native controls. Boundary: controlled by `CommunityForm`; the closed lists come from core.
 */
import type { ReactElement } from 'react';
import { GROUP_ACTIVITIES, TRAVEL_MODES } from '@hawa-ghadi/core/schemas';
import { TRAVEL_MODE_LABELS } from '../../../lib/labels';
import { COMMUNITY_FIELDS } from '../../../lib/plan/community-form';
import { ACTIVITY_WORDS } from '../../../lib/plan/words';
import { CheckGroup } from '../../form/CheckGroup';
import { Field, optionsFor, pick } from '../../form/Field';
import type { CommunitySectionProps } from './CommunityBasics';

export function CommunityTrips({ draft, set }: CommunitySectionProps): ReactElement {
  return (
    <>
      <CheckGroup
        id={COMMUNITY_FIELDS.activities.id}
        legend="Outdoor activities to time"
        values={GROUP_ACTIVITIES}
        labels={ACTIVITY_WORDS}
        selected={draft.activities}
        onChange={(next) => set('activities', next)}
      />
      <div className="field-row">
        <Field id={COMMUNITY_FIELDS.usualMode.id} label="Families travel now by">
          {(control) => (
            <select
              {...control}
              value={draft.usualMode}
              onChange={(e) =>
                set('usualMode', pick(TRAVEL_MODES, e.target.value, draft.usualMode))
              }
            >
              {optionsFor(TRAVEL_MODES, TRAVEL_MODE_LABELS)}
            </select>
          )}
        </Field>
        <Field id={COMMUNITY_FIELDS.switchTo.id} label="They could switch to">
          {(control) => (
            <select
              {...control}
              value={draft.switchTo}
              onChange={(e) => set('switchTo', pick(TRAVEL_MODES, e.target.value, draft.switchTo))}
            >
              {optionsFor(TRAVEL_MODES, TRAVEL_MODE_LABELS)}
            </select>
          )}
        </Field>
        <Field id={COMMUNITY_FIELDS.tripKm.id} label="Usual one-way trip (km)">
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="decimal"
              min="0.1"
              step="0.1"
              value={draft.tripKm}
              onChange={(e) => set('tripKm', e.target.value)}
            />
          )}
        </Field>
      </div>
    </>
  );
}
