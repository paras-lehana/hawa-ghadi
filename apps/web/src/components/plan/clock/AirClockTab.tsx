/**
 * The Air clock tab for the chosen day: the summary, the air around home now, the 24-hour dial
 * with its key, the cleanest and worst windows, the hour table, a card per outing, each person's
 * dose and "Explain this plan".
 */
import { type ReactElement, useMemo, useState } from 'react';
import { AQI_ESTIMATE_LABEL } from '@hawa-ghadi/core/domain';
import type { AirSeries, HouseholdPlan, PlanDay } from '@hawa-ghadi/core/schemas';
import { buildDialModel } from '../../../lib/plan/dial-model';
import { forDay } from '../../../lib/plan/plan-view';
import { AirAroundYou } from '../../map/AirAroundYou';
import { usePlanContext } from '../plan-context';
import { DecisionCard } from './DecisionCard';
import { DaySummaryCard } from './DaySummaryCard';
import { DaySwitch } from './DaySwitch';
import { DayDial } from './DayDial';
import { DialLegend } from './DialLegend';
import { DoseLines } from './DoseLines';
import { ExplainPanel } from './ExplainPanel';
import { HourTable } from './HourTable';
import { WindowsList } from './WindowsList';

export interface AirClockTabProps {
  readonly plan: HouseholdPlan;
  readonly air: AirSeries;
}

export function AirClockTab({ plan, air }: AirClockTabProps): ReactElement {
  const { household } = usePlanContext();
  const [chosen, setChosen] = useState<PlanDay>('today');
  const summary = plan.days.find((entry) => entry.day === chosen) ?? plan.days[0];
  const day = summary?.day ?? 'today';
  // The dial's paths are rebuilt only when the plan, household or day changes.
  const model = useMemo(() => buildDialModel(plan, household, day), [plan, household, day]);
  const decisions = forDay(plan.decisions, day);

  if (summary === undefined) {
    return (
      <p className="notice">There is no forecast for this place yet. Please try again later.</p>
    );
  }
  return (
    <div className="clock">
      <DaySwitch days={plan.days.map((entry) => entry.day)} value={day} onChange={setChosen} />
      <DaySummaryCard summary={summary} plan={plan} />
      <AirAroundYou home={household.place} />
      <section className="clock__stage" aria-label={`${AQI_ESTIMATE_LABEL} by hour`}>
        <DayDial model={model} summary={summary} />
        <DialLegend calibrated={plan.calibration.applied} />
      </section>
      <WindowsList cleanest={forDay(plan.cleanest, day)} worst={forDay(plan.worst, day)} />
      <HourTable hours={forDay(plan.hours, day)} calibrated={plan.calibration.applied} day={day} />
      <section aria-labelledby="outings-heading" className="clock__outings">
        <h2 id="outings-heading">Your outings</h2>
        {decisions.length === 0 ? (
          <p className="muted">No outings are planned for this day. Add some on the family form.</p>
        ) : (
          decisions.map((decision, index) => (
            <DecisionCard key={decision.routineId} decision={decision} n={index + 1} plan={plan} />
          ))
        )}
      </section>
      <DoseLines doses={forDay(plan.doses, day)} />
      <ExplainPanel day={day} />
      <p className="muted clock__attribution">{air.attribution}</p>
    </div>
  );
}
