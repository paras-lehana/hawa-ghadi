/**
 * Number words for the plan: how a microgram, a gram, a share or a range reads on screen.
 *
 * Responsibility: the one place that turns the engine's values into the strings the tabs print,
 * with Indian digit grouping and a precision that fits the size of the number (no "0.4000 g", no
 * "120.3 µg"). Boundary: display only. Nothing here changes a value beyond display rounding, and a
 * sum or a difference is taken only where the caller says so (the ledger views).
 */
import type { Range } from '@hawa-ghadi/core/schemas';

const WHOLE = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const TWO_DECIMALS = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
/** From 10 up decimals are noise; from 1 to 10 one decimal is kept; below 1 two decimals are. */
const WHOLE_FROM = 10;
const ONE_DECIMAL_FROM = 1;
/** Berkeley Earth's rule of thumb is one number with one decimal; below this reads "under 0.1". */
const MIN_CIGARETTES = 0.1;

/**
 * A value at the precision its size deserves.
 * @example
 * formatAmount(1234.5); // '1,235'
 * formatAmount(3.14159); // '3.1'
 * formatAmount(0.0456); // '0.05'
 */
export function formatAmount(value: number): string {
  const size = Math.abs(value);
  if (size >= WHOLE_FROM) return WHOLE.format(value);
  return (size >= ONE_DECIMAL_FROM ? ONE_DECIMAL : TWO_DECIMALS).format(value);
}

/**
 * The low–high span of a range, collapsed to one value when both ends read the same.
 * @example
 * rangeSpan({ low: 95, mid: 120, high: 150 }); // '95–150'
 */
export function rangeSpan(range: Range): string {
  const low = formatAmount(range.low);
  const high = formatAmount(range.high);
  return low === high ? low : `${low}–${high}`;
}

/**
 * The middle estimate with its unit and the range behind it.
 * @example
 * midWithRange({ low: 95, mid: 120, high: 150 }, 'µg'); // '120 µg (95–150)'
 */
export function midWithRange(range: Range, unit: string): string {
  const span = rangeSpan(range);
  const mid = formatAmount(range.mid);
  return span === mid ? `${mid} ${unit}` : `${mid} ${unit} (${span})`;
}

/**
 * A whole-number percentage.
 * @example
 * formatShare(37.6); // '38%'
 */
export function formatShare(percent: number): string {
  return `${WHOLE.format(percent)}%`;
}

/**
 * Cigarette-equivalents ("rough": 24-hour PM2.5 divided by 22 µg/m³).
 * @example
 * formatCigarettes(1.34); // '1.3'
 * formatCigarettes(0.02); // 'under 0.1'
 */
export function formatCigarettes(count: number): string {
  return count < MIN_CIGARETTES ? `under ${MIN_CIGARETTES}` : ONE_DECIMAL.format(count);
}

/**
 * A range seen from the other side (low and high swap, signs flip): a ledger that adds becomes one
 * that saves.
 * @example
 * negateRange({ low: -4, mid: -3, high: -1 }); // { low: 1, mid: 3, high: 4 }
 */
export function negateRange(range: Range): Range {
  return { low: -range.high, mid: -range.mid, high: -range.low };
}

/**
 * Words for a ledger value where positive is a gain ("keeps out" / "saves") and negative is a cost:
 * a swap that adds emissions says so instead of showing a minus sign.
 * @example
 * ledgerWords({ low: 8, mid: 12, high: 16 }, 'g', 'saves'); // 'saves 12 g (8–16)'
 * ledgerWords({ low: -4, mid: -3, high: -1 }, 'kg', 'saves'); // 'adds 3 kg (1–4)'
 */
export function ledgerWords(range: Range, unit: string, gain: string): string {
  return range.mid >= 0
    ? `${gain} ${midWithRange(range, unit)}`
    : `adds ${midWithRange(negateRange(range), unit)}`;
}

/** Component-wise sum of ranges: ranges of independent weekly lines add end to end. */
export function sumRanges(ranges: readonly Range[]): Range {
  return ranges.reduce(
    (total, range) => ({
      low: total.low + range.low,
      mid: total.mid + range.mid,
      high: total.high + range.high,
    }),
    { low: 0, mid: 0, high: 0 },
  );
}

/**
 * Rupees with Indian digit grouping, whole rupees, a real minus sign for savings.
 * @example
 * formatRupees(12500); // '₹12,500'
 */
export function formatRupees(amount: number): string {
  return `${amount < 0 ? '−' : ''}₹${WHOLE.format(Math.abs(amount))}`;
}
