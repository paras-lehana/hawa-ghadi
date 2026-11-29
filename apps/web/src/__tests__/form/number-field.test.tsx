/** The number boxes: NaN shows as an empty box, and each field hands back its own value type. */
import { type ReactElement, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NumberField, NumberTextField } from '../../components/form/NumberField';

describe('number fields', () => {
  it('shows NaN as an empty box and hands back numbers', async () => {
    const onChange = vi.fn();
    render(
      <NumberField
        id="home-purifierCadrM3h"
        label="Purifier CADR"
        hint="On its box"
        min={0}
        step={10}
        decimal
        value={Number.NaN}
        onChange={onChange}
      />,
    );
    const box = screen.getByRole('spinbutton', { name: 'Purifier CADR' });
    expect(box).toHaveValue(null);
    expect(box).toHaveAccessibleDescription('On its box');
    expect(box).toHaveAttribute('inputmode', 'decimal');
    expect(box).toHaveAttribute('step', '10');
    await userEvent.type(box, '7');
    expect(onChange).toHaveBeenLastCalledWith(7);
  });

  it('keeps the typed text for a draft that parses it later', async () => {
    function Draft(): ReactElement {
      const [text, setText] = useState('2');
      return (
        <NumberTextField
          id="community-households"
          label="Households"
          min={1}
          max={5000}
          value={text}
          onChange={setText}
        />
      );
    }
    render(<Draft />);
    const box = screen.getByRole('spinbutton', { name: 'Households' });
    expect(box).toHaveAttribute('inputmode', 'numeric');
    expect(box).toHaveAttribute('min', '1');
    expect(box).toHaveAttribute('max', '5000');
    expect(box).not.toHaveAttribute('step');
    await userEvent.type(box, '0');
    expect(box).toHaveValue(20);
  });
});
