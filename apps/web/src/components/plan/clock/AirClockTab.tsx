/**
 * The Air clock tab: one day's dial, its windows and table, then what to do about it.
 *
 * Responsibility: pick the day (Today or Tomorrow), and lay out the day's summary, the 24-hour dial
 * with its legend, the cleanest and worst windows, the hour table, a card for every outing the
 * plan moved or kept, each person's whole-day dose and the "Explain this plan" panel. Boundary:
 * every number comes from the plan; the dial's drawing plan is built once per day in `lib`.
 */
import { type ReactElement, useMemo, useState } from 'react';
import { AQI_ESTIMATE_LABEL } from '@hawa-ghadi/core/domain';
import type { AirSeries, Household, HouseholdPlan, PlanDay } from '@hawa-ghadi/core/schemas';
import { buildDialModel } from '../../../lib/plan/dial-model';
import { decisionsOf, dosesOf, hoursOf, windowsOf } from '../../../lib/plan/plan-view';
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
  readonly household: Household;
  readonly today: string;
  readonly version: number;
}

export function AirClockTab({
  plan,
  air,
  household,
  today,
  version,
}: AirClockTabProps): ReactElement {
  const [chosen, setChosen] = useState<PlanDay>('today');
  const summary = plan.days.find((entry) => entry.day === chosen) ?? plan.days[0];
  const day = summary?.day ?? 'today';
  // The dial's paths are rebuilt only when the plan, household or day changes.
  const model = useMemo(() => buildDialModel(plan, household, day), [plan, household, day]);
  const decisions = decisionsOf(plan, day);

  if (summary === undefined) {
    return (
      <p className="notice">There is no forecast for this place yet. Please try again later.</p>
    );
  }
  return (
    <div className="clock">
      <DaySwitch
        days={plan.days.map((entry) => entry.day)}
        value={day}
        today={today}
        onChange={setChosen}
      />
      <DaySummaryCard summary={summary} plan={plan} />
      <section className="clock__stage" aria-label={`${AQI_ESTIMATE_LABEL} by hour`}>
        <DayDial model={model} summary={summary} />
        <DialLegend calibrated={plan.calibration.applied} />
      </section>
      <WindowsList cleanest={windowsOf(plan.cleanest, day)} worst={windowsOf(plan.worst, day)} />
      <HourTable hours={hoursOf(plan, day)} calibrated={plan.calibration.applied} day={day} />
      <section aria-labelledby="outings-heading" className="clock__outings">
        <h2 id="outings-heading">Your outings</h2>
        {decisions.length === 0 ? (
          <p className="muted">No outings are planned for this day. Add some on the family form.</p>
        ) : (
          decisions.map((decision, index) => (
            <DecisionCard
              key={decision.routineId}
              decision={decision}
              n={index + 1}
              plan={plan}
              household={household}
              today={today}
            />
          ))
        )}
      </section>
      <DoseLines doses={dosesOf(plan, day)} household={household} />
      <ExplainPanel household={household} today={today} day={day} version={version} />
      <p className="muted clock__attribution">{air.attribution}</p>
    </div>
  );
}
