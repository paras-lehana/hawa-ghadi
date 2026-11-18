/**
 * An optional outdoor reading the family trusts more than the model (the nearest CPCB station or
 * a monitor kept outside), which calibrates the forecast's level while keeping its hourly shape.
 *
 * Responsibility: switch the reading on or off and fill core's `Reading` (PM2.5 in µg/m³ or an
 * AQI number, the day and time it was read, where from). Indoor monitors and purifier displays
 * read indoor air, a different quantity, so they are not offered, and an AQI number counts only
 * from a CPCB or SAMEER station (a home monitor shows the US scale). A reading survives in a saved
 * session or a share link, so one from another day says it is out of date. Boundary: the
 * calibration itself is core's; this only collects the reading.
 */
import type { ReactElement } from 'react';
import {
  READING_SOURCES,
  type Reading,
  MAX_AQI,
  MAX_READING_PM25_UGM3,
} from '@hawa-ghadi/core/schemas';
import { browserToday, clockTime, toIsoDay } from '../../lib/format';
import { READING_SOURCE_LABELS } from '../../lib/labels';
import { Field, numberText, optionsFor, pick } from './Field';
import type { SectionProps } from './form-state';

const READING_KINDS = ['pm25', 'aqi'] as const;
const READING_KIND_LABELS: Readonly<Record<Reading['kind'], string>> = {
  pm25: 'PM2.5 in µg/m³',
  aqi: 'AQI number',
};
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
      <h2 id="reading-heading">A reading you trust (optional)</h2>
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
            <Field id="reading-kind" label="What it shows">
              {(control) => (
                <select
                  {...control}
                  value={reading.kind}
                  onChange={(e) =>
                    set(withKind(reading, pick(READING_KINDS, e.target.value, reading.kind)))
                  }
                >
                  {optionsFor(READING_KINDS, READING_KIND_LABELS)}
                </select>
              )}
            </Field>
            <Field id="reading-value" label="Value" hint={`1 to ${MAX_VALUE[reading.kind]}`}>
              {(control) => (
                <input
                  {...control}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_VALUE[reading.kind]}
                  value={numberText(reading.value)}
                  onChange={(e) => set({ ...reading, value: e.target.valueAsNumber })}
                />
              )}
            </Field>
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
            <Field
              id="reading-source"
              label="Measured outside, from"
              hint="Not a purifier or indoor monitor: they read indoor air"
            >
              {(control) => (
                <select
                  {...control}
                  value={reading.source}
                  onChange={(e) =>
                    set({
                      ...reading,
                      source: pick(READING_SOURCES, e.target.value, reading.source),
                    })
                  }
                >
                  {optionsFor(READING_SOURCES, READING_SOURCE_LABELS)}
                </select>
              )}
            </Field>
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
