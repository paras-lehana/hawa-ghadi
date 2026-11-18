/**
 * The home: how the windows seal, the bedroom the purifier plan is sized for, any purifier, the
 * cooking fuel, habits that add smoke indoors, and what the family can spend.
 *
 * Responsibility: every field of core's `Home`, with hints that say where to find a number (a
 * purifier's CADR is printed on its box). Boundary: controlled; the form owns the state.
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
  INDOOR_HABIT_LABELS,
  WINDOW_SEAL_LABELS,
} from '../../lib/labels';
import { CheckGroup } from './CheckGroup';
import { Field, numberText, optionsFor, pick } from './Field';
import type { SectionProps } from './form-state';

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
        <Field id="home-windowSeal" label="Windows and doors">
          {(control) => (
            <select
              {...control}
              value={home.windowSeal}
              onChange={(e) =>
                set({ windowSeal: pick(WINDOW_SEALS, e.target.value, home.windowSeal) })
              }
            >
              {optionsFor(WINDOW_SEALS, WINDOW_SEAL_LABELS)}
            </select>
          )}
        </Field>
        <Field id="home-cooking" label="Cooking fuel">
          {(control) => (
            <select
              {...control}
              value={home.cooking}
              onChange={(e) => set({ cooking: pick(COOKING_FUELS, e.target.value, home.cooking) })}
            >
              {optionsFor(COOKING_FUELS, COOKING_FUEL_LABELS)}
            </select>
          )}
        </Field>
      </div>
      <div className="field-row">
        {NUMBER_FIELDS.map(({ key, label, hint, step }) => (
          <Field key={key} id={`home-${key}`} label={label} hint={hint}>
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="decimal"
                min={0}
                step={step}
                value={numberText(home[key])}
                onChange={(e) => {
                  const value = e.target.valueAsNumber;
                  update((f) => ({ ...f, home: { ...f.home, [key]: value } }));
                }}
              />
            )}
          </Field>
        ))}
      </div>
      <CheckGroup
        id="home-habits"
        legend="Smoke at home (tick any)"
        values={INDOOR_HABITS}
        labels={INDOOR_HABIT_LABELS}
        selected={home.habits}
        onChange={(habits) => set({ habits })}
      />
      <Field id="home-budget" label="What you can spend on cleaner air">
        {(control) => (
          <select
            {...control}
            value={home.budget}
            onChange={(e) => set({ budget: pick(BUDGETS, e.target.value, home.budget) })}
          >
            {optionsFor(BUDGETS, BUDGET_LABELS)}
          </select>
        )}
      </Field>
    </section>
  );
}
