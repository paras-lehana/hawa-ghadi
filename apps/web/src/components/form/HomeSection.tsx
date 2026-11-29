/**
 * The home: how the windows seal, the bedroom the purifier plan is sized for, any purifier, the
 * cooking fuel, habits that add smoke indoors, and what the family can spend. The hints say where
 * to find a number (a purifier's CADR is printed on its box).
 */
import type { ReactElement } from 'react';
import {
  BUDGETS,
  COOKING_FUELS,
  type Home,
  INDOOR_HABITS,
  WINDOW_SEALS,
} from '@hawa-ghadi/core/schemas';
import {
  BUDGET_LABELS,
  COOKING_FUEL_LABELS,
  HOME_FIELD_LABELS,
  INDOOR_HABIT_LABELS,
  WINDOW_SEAL_LABELS,
} from '../../lib/labels';
import { CheckGroup } from './CheckGroup';
import { SelectField } from './Field';
import type { SectionProps } from './form-state';
import { NumberField } from './NumberField';

type NumberKey = 'bedroomM2' | 'ceilingM' | 'purifierCadrM3h';

const NUMBER_FIELDS: readonly { key: NumberKey; label: string; hint: string; step: number }[] = [
  {
    key: 'bedroomM2',
    label: 'Bedroom floor area (m²)',
    hint: '10 × 13 ft is about 12 m²',
    step: 0.5,
  },
  {
    key: 'ceilingM',
    label: 'Ceiling height (m)',
    hint: 'Building code minimum: 2.75 m',
    step: 0.05,
  },
  {
    key: 'purifierCadrM3h',
    label: 'Purifier CADR (m³/h)',
    hint: 'On its box; 0 if you have none',
    step: 10,
  },
];

export function HomeSection({ form, update }: SectionProps): ReactElement {
  const { home } = form;
  const set = (patch: Partial<Home>): void =>
    update((f) => ({ ...f, home: { ...f.home, ...patch } }));
  return (
    <section className="form-section" aria-labelledby="home-heading">
      <h2 id="home-heading">Your home</h2>
      <div className="field-row">
        <SelectField
          id="home-windowSeal"
          label={HOME_FIELD_LABELS.windowSeal}
          values={WINDOW_SEALS}
          labels={WINDOW_SEAL_LABELS}
          value={home.windowSeal}
          onChange={(windowSeal) => set({ windowSeal })}
        />
        <SelectField
          id="home-cooking"
          label={HOME_FIELD_LABELS.cooking}
          values={COOKING_FUELS}
          labels={COOKING_FUEL_LABELS}
          value={home.cooking}
          onChange={(cooking) => set({ cooking })}
        />
      </div>
      <div className="field-row">
        {NUMBER_FIELDS.map(({ key, label, hint, step }) => (
          <NumberField
            key={key}
            id={`home-${key}`}
            label={label}
            hint={hint}
            min={0}
            step={step}
            decimal
            value={home[key]}
            onChange={(value) => set({ [key]: value })}
          />
        ))}
      </div>
      <CheckGroup
        id="home-habits"
        legend={`${HOME_FIELD_LABELS.habits} (tick any)`}
        values={INDOOR_HABITS}
        labels={INDOOR_HABIT_LABELS}
        selected={home.habits}
        onChange={(habits) => set({ habits })}
      />
      <SelectField
        id="home-budget"
        label={HOME_FIELD_LABELS.budget}
        values={BUDGETS}
        labels={BUDGET_LABELS}
        value={home.budget}
        onChange={(budget) => set({ budget })}
      />
    </section>
  );
}
