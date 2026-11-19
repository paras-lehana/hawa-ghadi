/**
 * The one way a ledger change is worded: "less" when it is a saving, "more" when it costs.
 *
 * Responsibility: turn a signed middle estimate into plain words for the community notice and the
 * facts the model sees, so a trade-off is never printed as a saving (a switch that emits more says
 * "more"). Boundary: wording only; the numbers come from the engines.
 */

/**
 * "333 g less PM2.5" for a saving, "12 kg more CO2" for a cost.
 * @example
 * lessOrMore(-12, 'kg', 'CO2'); // '12 kg more CO2'
 */
export function lessOrMore(value: number, unit: string, what: string): string {
  return `${Math.abs(value)} ${unit} ${value >= 0 ? 'less' : 'more'} ${what}`;
}
