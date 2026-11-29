/** The shared element ids: one per element, and the anchor a source's register entry carries. */
import { describe, expect, it } from 'vitest';
import { ELEMENT_IDS, sourceAnchorId } from '../../components/ui/element-ids';

describe('element ids', () => {
  it('gives every shared element an id of its own', () => {
    const ids = Object.values(ELEMENT_IDS);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('names a source anchor after the source', () => {
    expect(sourceAnchorId('cpcb-naqi')).toBe('source-cpcb-naqi');
  });
});
