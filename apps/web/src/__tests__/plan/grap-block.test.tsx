/**
 * Responsibility: the GRAP block says what the forecast implies for Delhi NCR in the four ways it
 * can be true: not applicable (silent, or explained in the community notice), applicable but no
 * stage implied, and a stage with its restrictions listed.
 * Boundary: the block alone, on crafted `Grap` values; core's own stage names are the expected text.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GRAP_STAGES } from '@hawa-ghadi/core/domain';
import type { Grap } from '@hawa-ghadi/core/schemas';
import { GrapBlock } from '../../components/plan/GrapBlock';
import { renderAt } from '../helpers';

const NCR: Grap = { applies: true, impliedStage: 0, basisAqi: 120, restrictions: [], traceIds: [] };

describe('GrapBlock', () => {
  it('is silent outside the NCR, unless the notice asks for the explanation', () => {
    const { container } = renderAt(<GrapBlock grap={{ ...NCR, applies: false }} />);
    expect(container).toBeEmptyDOMElement();
    renderAt(<GrapBlock grap={{ ...NCR, applies: false }} explainNotApplicable />);
    expect(screen.getByText(/applies only to places in the NCR/i)).toBeVisible();
  });

  it('says that no stage is implied, and lists no restrictions', () => {
    renderAt(<GrapBlock grap={NCR} />);
    expect(screen.getByRole('heading', { name: /does not imply a GRAP stage/i })).toBeVisible();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('names the implied stage and lists what it restricts', () => {
    const restrictions = ['Dust rules apply at construction sites.', 'Open burning is banned.'];
    renderAt(<GrapBlock grap={{ ...NCR, impliedStage: 3, basisAqi: 412, restrictions }} />);
    expect(
      screen.getByRole('heading', {
        name: `Delhi NCR: the forecast implies GRAP ${GRAP_STAGES[3].name}`,
      }),
    ).toBeVisible();
    expect(screen.getByText(/worst 24-hour AQI estimate of 412/i)).toBeVisible();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(restrictions);
  });
});
