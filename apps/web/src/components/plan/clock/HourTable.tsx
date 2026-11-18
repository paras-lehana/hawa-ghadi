/**
 * "Show as table": every hour of the day as a real table, the accessible twin of the dial.
 *
 * Responsibility: list all hours with PM2.5 (and the raw model value beside it when a reading
 * adjusted the forecast), the hourly AQI estimate with its category in words and the main
 * pollutant, behind a button with aria-expanded. Boundary: draws `HourAir`s as given.
 */
import { type ReactElement, useState } from 'react';
import type { HourAir, PlanDay } from '@hawa-ghadi/core/schemas';
import { formatAmount } from '../../../lib/plan/numbers';
import { DAY_WORDS, hourStart } from '../../../lib/plan/time';
import { CATEGORY_WORDS, POLLUTANT_WORDS } from '../../../lib/plan/words';

export interface HourTableProps {
  readonly hours: readonly HourAir[];
  readonly calibrated: boolean;
  readonly day: PlanDay;
}

const TABLE_ID = 'hour-table';

export function HourTable({ hours, calibrated, day }: HourTableProps): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <section className="hours print-hide">
      <button
        type="button"
        className="button"
        aria-expanded={open}
        aria-controls={TABLE_ID}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide the table' : 'Show as table'}
      </button>
      <div id={TABLE_ID} hidden={!open} className="hours__scroll">
        <table className="hours__table">
          <caption>{DAY_WORDS[day]}, hour by hour (estimates from modelled data)</caption>
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">PM2.5 µg/m³</th>
              {calibrated ? <th scope="col">Raw forecast PM2.5</th> : null}
              <th scope="col">AQI estimate</th>
              <th scope="col">Category</th>
              <th scope="col">Main pollutant</th>
            </tr>
          </thead>
          <tbody>
            {hours.map((hour) => (
              <tr key={hour.t}>
                <th scope="row">{hourStart(hour.hour)}</th>
                <td>{formatAmount(hour.pm25)}</td>
                {calibrated ? <td>{formatAmount(hour.pm25Model)}</td> : null}
                <td>{hour.aqi}</td>
                <td className={`aqi-text aqi-text--${hour.category}`}>
                  {CATEGORY_WORDS[hour.category]}
                </td>
                <td>{POLLUTANT_WORDS[hour.dominant]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
