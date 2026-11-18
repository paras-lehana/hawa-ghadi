/**
 * The form's current problems, shared with every field without threading props.
 *
 * Responsibility: one React context holding field id → message, and the ARIA wiring a control
 * needs to carry its hint and its error (aria-invalid, aria-describedby). Boundary: read-only for
 * fields; HouseholdForm sets it after validation.
 */
import { createContext, useContext } from 'react';
import type { FieldErrors } from './form-validation';

export const FormErrorsContext = createContext<FieldErrors>({});

export interface ControlProps {
  readonly id: string;
  readonly 'aria-invalid': true | undefined;
  readonly 'aria-describedby': string | undefined;
}

/**
 * The message for a field (if any) and the props its control spreads.
 * @example
 * const { error, control } = useControl('home-bedroomM2', true);
 */
export function useControl(
  id: string,
  hasHint: boolean,
): { error: string | undefined; control: ControlProps } {
  const error = useContext(FormErrorsContext)[id];
  const ids = [hasHint ? `${id}-hint` : '', error === undefined ? '' : `${id}-error`].filter(
    Boolean,
  );
  return {
    error,
    control: {
      id,
      'aria-invalid': error === undefined ? undefined : true,
      'aria-describedby': ids.length === 0 ? undefined : ids.join(' '),
    },
  };
}
