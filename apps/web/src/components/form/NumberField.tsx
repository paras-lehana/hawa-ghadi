/**
 * Number boxes on the field frame: `NumberField` holds a number (NaN while the box is empty) and
 * `NumberTextField` keeps the typed text for a draft that parses it later.
 */
import type { ChangeEvent, ReactElement } from 'react';
import { Field, type FieldFrameProps } from './Field';

interface NumberBoxProps extends FieldFrameProps {
  readonly min: number;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  /** Decimals allowed: phones show a keypad with a decimal point. */
  readonly decimal?: boolean | undefined;
}

export interface NumberFieldProps extends NumberBoxProps {
  /** NaN while the box is empty. */
  readonly value: number;
  readonly onChange: (value: number) => void;
}

export interface NumberTextFieldProps extends NumberBoxProps {
  readonly value: string;
  readonly onChange: (text: string) => void;
}

interface NumberInputProps extends NumberBoxProps {
  readonly text: string;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** A number as its box shows it: empty for NaN, the form's "not filled in yet". */
function numberText(value: number): string {
  return Number.isFinite(value) ? String(value) : '';
}

function NumberInput({
  min,
  max,
  step,
  decimal = false,
  text,
  onChange,
  ...frame
}: NumberInputProps): ReactElement {
  return (
    <Field {...frame}>
      {(control) => (
        <input
          {...control}
          type="number"
          inputMode={decimal ? 'decimal' : 'numeric'}
          min={min}
          max={max}
          step={step}
          value={text}
          onChange={onChange}
        />
      )}
    </Field>
  );
}

/**
 * A number box for a number field of the household.
 * @example
 * <NumberField id="routines-0-durationMin" label="Minutes outside" min={1}
 *   value={routine.durationMin} onChange={(durationMin) => onChange({ durationMin })} />
 */
export function NumberField({ value, onChange, ...box }: NumberFieldProps): ReactElement {
  return (
    <NumberInput
      {...box}
      text={numberText(value)}
      onChange={(event) => onChange(event.target.valueAsNumber)}
    />
  );
}

/**
 * A number box whose text is kept as typed.
 * @example
 * <NumberTextField id="community-households" label="Households" min={1}
 *   value={draft.households} onChange={(text) => set('households', text)} />
 */
export function NumberTextField({ value, onChange, ...box }: NumberTextFieldProps): ReactElement {
  return <NumberInput {...box} text={value} onChange={(event) => onChange(event.target.value)} />;
}
