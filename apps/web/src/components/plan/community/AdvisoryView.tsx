/**
 * The community advisory: windows for outdoor activities, the implied GRAP stage, the group's
 * weekly totals and the notice to share.
 *
 * Responsibility: lay the engine's `CommunityAdvisory` out in the order an organiser acts on it,
 * and move focus to its title when it first appears (the tab mounts a fresh view per submit), so
 * a screen reader announces the result. Boundary: draws the advisory; nothing is computed here.
 */
import { type ReactElement, useEffect, useRef } from 'react';
import type { CommunityAdvisory, CommunityInput } from '@hawa-ghadi/core/schemas';
import { GrapBlock } from '../GrapBlock';
import { ActivityWindows } from './ActivityWindows';
import { CollectiveTotals } from './CollectiveTotals';
import { NoticeSheet } from './NoticeSheet';

export interface AdvisoryViewProps {
  readonly advisory: CommunityAdvisory;
  readonly input: CommunityInput;
  readonly today: string;
}

export function AdvisoryView({ advisory, input, today }: AdvisoryViewProps): ReactElement {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="advisory" aria-labelledby="advisory-heading">
      <h3 id="advisory-heading" tabIndex={-1} ref={heading}>
        {advisory.title}
      </h3>
      <ActivityWindows advisory={advisory} today={today} />
      <GrapBlock grap={advisory.grap} explainNotApplicable />
      <CollectiveTotals collective={advisory.collective} input={input} />
      <NoticeSheet advisory={advisory} />
    </section>
  );
}
