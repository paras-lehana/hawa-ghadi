/**
 * The day's headline: the AQI estimate in words and numbers, what to do about it and the
 * calibration chip.
 *
 * Responsibility: say plainly what the day looks like (category in text beside the number, main
 * pollutant, the 24-hour PM2.5 the index came from), list the engine's actions most important
 * first, and show the calibration chip and the implied GRAP stage for Delhi NCR. Boundary: every
 * figure and sentence is the engine's; this only lays them out and labels the estimate as one.
 */
import type { ReactElement } from 'react';
import { AQI_CATEGORY_INFO, AQI_ESTIMATE_LABEL } from '@hawa-ghadi/core/domain';
import type { DaySummary, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { formatAmount } from '../../../lib/plan/numbers';
import { DAY_WORDS } from '../../../lib/plan/time';
import { AQI_ESTIMATE_NOTE, CATEGORY_WORDS, POLLUTANT_WORDS } from '../../../lib/plan/words';
import { GrapBlock } from '../GrapBlock';
import { CalibrationChip } from './CalibrationChip';

export interface DaySummaryCardProps {
  readonly summary: DaySummary;
  readonly plan: HouseholdPlan;
}

export function DaySummaryCard({ summary, plan }: DaySummaryCardProps): ReactElement {
  return (
    <section className="card day-summary" aria-labelledby="day-heading">
      <h2 id="day-heading">
        {DAY_WORDS[summary.day]} in {plan.placeName}
      </h2>
      <p className="lede day-summary__headline">{summary.headline}</p>
      <p className="day-summary__aqi">
        <span className={`aqi-pill aqi-pill--${summary.category}`}>{summary.aqi}</span>
        <span>
          <strong>
            {AQI_ESTIMATE_LABEL}:{' '}
            <span className={`aqi-text aqi-text--${summary.category}`}>
              {CATEGORY_WORDS[summary.category]}
            </span>
          </strong>
          <br />
          Mostly {POLLUTANT_WORDS[summary.dominant]} · 24-hour average PM2.5{' '}
          {formatAmount(summary.meanPm25)} µg/m³
        </span>
      </p>
      <p>{AQI_CATEGORY_INFO[summary.category].health.en}</p>
      <p className="muted">
        {AQI_ESTIMATE_NOTE}
        {plan.calibration.applied ? ' Adjusted to your reading.' : ''}
      </p>
      <CalibrationChip calibration={plan.calibration} />
      {summary.actions.length === 0 ? null : (
        <>
          <h3>What to do</h3>
          <ol className="day-summary__actions">
            {summary.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ol>
        </>
      )}
      <GrapBlock grap={plan.grap} />
    </section>
  );
}
