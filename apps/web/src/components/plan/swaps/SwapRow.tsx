/**
 * One swap: a "what if" checkbox, what it asks of the family and what it changes each week.
 *
 * Responsibility: a native checkbox (large target, a visible tick) beside the swap's title and
 * effort, its plain-language detail, which includes the trade-off, and the four ledger lines.
 * Boundary: controlled; the tab owns the ticks and the one-per-group rule.
 */
import type { ReactElement } from 'react';
import type { Swap } from '@hawa-ghadi/core/schemas';
import { EFFORT_WORDS } from '../../../lib/plan/words';
import { LedgerList } from './LedgerList';

export interface SwapRowProps {
  readonly swap: Swap;
  readonly checked: boolean;
  readonly onChange: (on: boolean) => void;
}

export function SwapRow({ swap, checked, onChange }: SwapRowProps): ReactElement {
  return (
    <li className={checked ? 'card swap swap--on' : 'card swap'}>
      <label className="check swap__check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {/* The title is a direct child of the span: jsx-a11y looks two levels down for label text. */}
        <span className="swap__title">
          {swap.title} <span className="swap__effort">· {EFFORT_WORDS[swap.effort]}</span>
        </span>
      </label>
      <p>{swap.detail}</p>
      <LedgerList
        breatheLessUg={swap.breatheLessUgPerWeek}
        emitLessPm25G={swap.emitLessPm25GPerWeek}
        emitLessCo2Kg={swap.emitLessCo2KgPerWeek}
        costInr={swap.costInrPerWeek}
      />
    </li>
  );
}
