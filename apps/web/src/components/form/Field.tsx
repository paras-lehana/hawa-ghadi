/**
 * One labelled form field (label, optional hint, the control and its error) and the select field
 * built on it.
 *
 * Responsibility: the label points at the control, and the hint and the error are tied to it by
 * aria-describedby. Boundary: `Field` takes the native control as a render prop that receives the
 * ARIA props, so each control keeps its own value type; `SelectField` and `NumberField` are that
 * render prop written once.
 */
import type { ReactElement, ReactNode } from 'react';
import { type ControlProps, useControl } from './form-context';

/** What every field shows around its control: a label and an optional hint, tied to its id. */
export interface FieldFrameProps {
  readonly id: string;
  readonly label: string;
  readonly hint?: string | undefined;
}

export interface FieldProps extends FieldFrameProps {
  readonly children: (control: ControlProps) => ReactNode;
}

export interface SelectFieldProps<T extends string> extends FieldFrameProps {
  readonly values: readonly T[];
  readonly labels: Readonly<Record<T, string>>;
  readonly value: T;
  readonly onChange: (next: T) => void;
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

/**
 * A select over a closed list; `onChange` receives a member of the list, never raw text.
 * @example
 * <SelectField id="home-cooking" label="Cooking fuel" values={COOKING_FUELS}
 *   labels={COOKING_FUEL_LABELS} value={home.cooking} onChange={(cooking) => set({ cooking })} />
 */
export function SelectField<T extends string>({
  values,
  labels,
  value,
  onChange,
  ...frame
}: SelectFieldProps<T>): ReactElement {
  return (
    <Field {...frame}>
      {(control) => (
        <select
          {...control}
          value={value}
          onChange={(event) => onChange(pick(values, event.target.value, value))}
        >
          {optionsFor(values, labels)}
        </select>
      )}
    </Field>
  );
}
