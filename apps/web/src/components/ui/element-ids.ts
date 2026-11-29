/**
 * Element ids that cross component boundaries: one component renders the element, another moves
 * focus to it or links to it. Keeping them in one table means a renamed id cannot leave a link or
 * a focus call pointing at nothing.
 */

/** Ids that one component renders and another finds. */
export const ELEMENT_IDS = {
  /** The main landmark; the skip link and a page change land on it. */
  main: 'main',
  /** The "Describe your family" box; the home page's hero links to it. */
  describe: 'describe',
  /** The household form; the home page's hero links to it. */
  householdForm: 'household-form',
  /** The place search box; applying a read description moves focus to it. */
  placeInput: 'place',
  /** The heading of the form's reading section; the plan's calibration chip links to it. */
  readingHeading: 'reading-heading',
  /** The About page's sources section; the footer links to it. */
  sources: 'sources',
} as const;

/**
 * The id of one source's entry in the About page's register, which "Why this?" links to.
 * @example
 * sourceAnchorId('cpcb-naqi'); // 'source-cpcb-naqi'
 */
export function sourceAnchorId(sourceId: string): string {
  return `source-${sourceId}`;
}
