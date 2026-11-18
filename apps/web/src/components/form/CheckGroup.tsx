/**
 * A group of checkboxes rendered as tappable chips (conditions, habits, who goes on an outing).
 *
 * Responsibility: native checkboxes in a fieldset with a legend, so screen readers announce the
 * group and each choice without custom ARIA; the first box carries the group's id, so validation
 * can focus it. Boundary: controlled; the parent owns the ticked values.
 */
import type { ReactElement } from 'react';
import { useControl } from './form-context';

export interface CheckGroupProps<T extends string> {
  readonly id: string;
  readonly legend: string;
  readonly values: readonly T[];
  readonly labels: Readonly<Record<T, string>>;
  readonly selected: readonly T[];
  readonly onChange: (next: T[]) => void;
}

export function CheckGroup<T extends string>({
  id,
  legend,
  values,
  labels,
  selected,
  onChange,
}: CheckGroupProps<T>): ReactElement {
  const { error, control } = useControl(id, false);
  function toggle(value: T, on: boolean): void {
    onChange(
      on
        ? values.filter((v) => v === value || selected.includes(v))
        : selected.filter((v) => v !== value),
    );
  }
  return (
    <fieldset aria-describedby={control['aria-describedby']}>
      <legend>{legend}</legend>
      <div className="chips">
        {values.map((value, i) => (
          <label key={value} className="check">
            <input
              type="checkbox"
              id={i === 0 ? id : `${id}-${value}`}
              checked={selected.includes(value)}
              onChange={(event) => toggle(value, event.target.checked)}
            />
            {labels[value]}
          </label>
        ))}
      </div>
      {error === undefined ? null : (
        <p id={`${id}-error`} className="field__error">
          {error}
        </p>
      )}
    </fieldset>
  );
}
