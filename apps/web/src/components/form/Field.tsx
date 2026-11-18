/**
 * One labelled form field: label, optional hint, the control, and its error when it has one.
 *
 * Responsibility: the same accessible frame for every text, number, time and select box — the
 * label points at the control, and the hint and the error are tied to it by aria-describedby.
 * Boundary: the caller renders the native control (a render prop receives the ARIA props), so
 * each field keeps its own value type without a wrapper per input kind.
 */
import type { ReactElement, ReactNode } from 'react';
import { type ControlProps, useControl } from './form-context';

export interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly children: (control: ControlProps) => ReactNode;
}

/**
 * <option> elements for a closed list, in the list's own order.
 * @example
 * <select>{optionsFor(AGE_BANDS, AGE_BAND_LABELS)}</select>
 */
export function optionsFor<T extends string>(
  values: readonly T[],
  labels: Readonly<Record<T, string>>,
): ReactElement[] {
  return values.map((value) => (
    <option key={value} value={value}>
      {labels[value]}
    </option>
  ));
}

/**
 * A select's value as a member of its closed list (no cast): the fallback for anything else.
 * @example
 * pick(AGE_BANDS, event.target.value, person.ageBand); // '61-plus'
 */
export function pick<T extends string>(values: readonly T[], raw: string, fallback: T): T {
  return values.find((value) => value === raw) ?? fallback;
}

/**
 * A number box's text: empty for NaN (the form's "not filled in yet").
 * @example
 * numberText(Number.NaN); // ''
 */
export function numberText(value: number): string {
  return Number.isFinite(value) ? String(value) : '';
}

export function Field({ id, label, hint, children }: FieldProps): ReactElement {
  const { error, control } = useControl(id, hint !== undefined);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {children(control)}
      {hint === undefined && error === undefined ? null : (
        // Under the control, so controls in one row line up whatever hints or errors their
        // neighbours carry; both are tied to the control by aria-describedby, not by position.
        <div className="field__notes">
          {hint === undefined ? null : (
            <p id={`${id}-hint`} className="field__hint">
              {hint}
            </p>
          )}
          {error === undefined ? null : (
            <p id={`${id}-error`} className="field__error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
