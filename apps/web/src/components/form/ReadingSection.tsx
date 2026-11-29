/**
 * An optional outdoor reading the family trusts more than the model (the nearest CPCB station or
 * a monitor kept outside), which calibrates the forecast's level while keeping its hourly shape.
 *
 * Responsibility: switch the reading on or off and fill core's `Reading`. Indoor monitors and
 * purifier displays read indoor air, a different quantity, so they are not offered, and an AQI
 * number counts only from a CPCB or SAMEER station (a home monitor shows the US scale). A reading
 * survives in a saved session or a share link, so one from another day says it is out of date.
 * Boundary: the calibration itself is core's; this only collects the reading.
 */
import {
  READING_SOURCES,
  type Reading,
  MAX_AQI,
  MAX_READING_PM25_UGM3,
} from '@hawa-ghadi/core/schemas';
import type { ReactElement } from 'react';
import { browserToday, clockTime, toIsoDay } from '../../lib/format';
import { READING_KIND_LABELS, READING_SOURCE_LABELS } from '../../lib/labels';
import { ELEMENT_IDS } from '../ui/element-ids';
import { Field, SelectField } from './Field';
import type { SectionProps } from './form-state';
import { NumberField } from './NumberField';

const READING_KINDS: readonly Reading['kind'][] = ['pm25', 'aqi'];
const MAX_VALUE: Readonly<Record<Reading['kind'], number>> = {
  pm25: MAX_READING_PM25_UGM3,
  aqi: MAX_AQI,
};

/** A new reading is dated and timed now, since it is read off a screen today. */
function newReading(): Reading {
  const now = new Date();
  return {
    kind: 'pm25',
    value: Number.NaN,
    date: toIsoDay(now),
    at: clockTime(now),
    source: 'cpcb-station',
  };
}

/** Switching what the reading shows keeps its value, day and time; an AQI number is a station's. */
function withKind(reading: Reading, kind: Reading['kind']): Reading {
  const { value, date, at } = reading;
  return kind === 'aqi'
    ? { kind, value, date, at, source: 'cpcb-station' }
    : { kind, value, date, at, source: reading.source };
}

export function ReadingSection({ form, update }: SectionProps): ReactElement {
  const { reading } = form;
  const set = (next: Reading | undefined): void => update((f) => ({ ...f, reading: next }));
  return (
    <section className="form-section" aria-labelledby="reading-heading">
      <h2 id={ELEMENT_IDS.readingHeading}>A reading you trust (optional)</h2>
      <p className="muted">
        Forecast models often read lower than city stations in winter. Enter an outdoor reading from
        today and the plan keeps the forecast’s hour-by-hour shape at your level.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={reading !== undefined}
          onChange={(e) => set(e.target.checked ? newReading() : undefined)}
        />
        Use a reading from today
      </label>
      {reading === undefined ? null : (
        <>
          {reading.date === browserToday() ? null : (
            <p className="notice">
              This reading is from {reading.date}. The plan uses a reading only on the day it was
              taken, so read a new one.
            </p>
          )}
          <div className="field-row">
            <SelectField
              id="reading-kind"
              label="What it shows"
              values={READING_KINDS}
              labels={READING_KIND_LABELS}
              value={reading.kind}
              onChange={(kind) => set(withKind(reading, kind))}
            />
            <NumberField
              id="reading-value"
              label="Value"
              hint={`1 to ${MAX_VALUE[reading.kind]}`}
              min={1}
              max={MAX_VALUE[reading.kind]}
              value={reading.value}
              onChange={(value) => set({ ...reading, value })}
            />
            <Field id="reading-at" label="Read at">
              {(control) => (
                <input
                  {...control}
                  type="time"
                  value={reading.at}
                  onChange={(e) => set({ ...reading, at: e.target.value })}
                />
              )}
            </Field>
          </div>
          {reading.kind === 'pm25' ? (
            <SelectField
              id="reading-source"
              label="Measured outside, from"
              hint="Not a purifier or indoor monitor: they read indoor air"
              values={READING_SOURCES}
              labels={READING_SOURCE_LABELS}
              value={reading.source}
              onChange={(source) => set({ ...reading, source })}
            />
          ) : (
            <p className="muted">
              An AQI number counts only from the nearest CPCB or SAMEER station: home monitors show
              the US scale, which the Indian index cannot read back.
            </p>
          )}
        </>
      )}
    </section>
  );
}
