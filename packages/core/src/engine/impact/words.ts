/**
 * The one way a ledger or money change is worded: "less" when it is a saving, "more" when it costs,
 * and "no change" when it is zero.
 *
 * Responsibility: turn a signed middle estimate into plain words for the community notice, the
 * facts the model sees and the swaps' "Why this?" rules, so a trade-off is never printed as a
 * saving (a switch that emits more says "more") and a zero never reads "0 kg less" or "₹0 a week".
 * Boundary: wording only; the numbers come from the engines.
 */

/**
 * A change of zero in words, instead of a zero amount.
 * @example
 * noChangeIn('CO₂'); // 'no change in CO₂'
 */
export function noChangeIn(what: string): string {
  return `no change in ${what}`;
}

/**
 * "333 g less PM2.5" for a saving, "12 kg more CO₂" for a cost, "no change in CO₂" for zero.
 * @example
 * lessOrMore(-12, 'kg', 'CO₂'); // '12 kg more CO₂'
 */
export function lessOrMore(value: number, unit: string, what: string): string {
  if (value === 0) return noChangeIn(what);
  return `${Math.abs(value)} ${unit} ${value > 0 ? 'less' : 'more'} ${what}`;
}

/**
 * A swap's weekly running cost for the facts: positive costs more, negative saves, null unpriced.
 * @example
 * runningCost(0); // 'no extra running cost'
 */
export function runningCost(inrPerWeek: number | null): string {
  if (inrPerWeek === null) return 'cost not priced';
  if (inrPerWeek === 0) return 'no extra running cost';
  return `running cost ₹${inrPerWeek} a week (negative saves)`;
}

/**
 * A swap's three weekly ledgers as its "Why this?" rule states them: signed middle estimates
 * (negative means more), "about" before the first amount and "no change in …" for a zero.
 * @example
 * ledgerRule(120, 0.35, 0); // 'about 120 µg less inhaled, 0.35 g less street PM2.5 and no change in CO₂ per week (negative means more)'
 */
export function ledgerRule(breathe: number, pm25: number, co2: number): string {
  const first = [breathe, pm25, co2].findIndex((mid) => mid !== 0);
  const part = (index: number, mid: number, amount: string, what: string): string =>
    mid === 0 ? noChangeIn(what) : `${index === first ? 'about ' : ''}${mid} ${amount}`;
  return `${part(0, breathe, 'µg less inhaled', 'inhaled PM2.5')}, ${part(1, pm25, 'g less street PM2.5', 'street PM2.5')} and ${part(2, co2, 'kg less CO₂', 'CO₂')} per week (negative means more)`;
}
