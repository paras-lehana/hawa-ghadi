/**
 * "Why the hour matters": the findings the plan is built on, each with its figure drawn small and
 * a link to its entry in the sources register on About, where the publication and grade are.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { SOURCES } from '@hawa-ghadi/core/domain';
import { sourceAnchorId } from '../ui/element-ids';
import { FactChart } from './FactChart';
import type { TimingFact } from './timing-facts';
import '../../styles/story.css';

interface SourceLineProps {
  readonly sourceId: string;
}

function SourceLine({ sourceId }: SourceLineProps): ReactElement | null {
  const source = SOURCES.find((entry) => entry.id === sourceId);
  if (source === undefined) return null;
  return (
    <p className="fact__source">
      Source:{' '}
      <Link to={`/about#${sourceAnchorId(source.id)}`}>
        {source.publisher}, {source.year}
      </Link>
    </p>
  );
}

export interface TimingFactsProps {
  readonly facts: readonly TimingFact[];
}

export function TimingFacts({ facts }: TimingFactsProps): ReactElement {
  return (
    <section className="story" aria-labelledby="timing-heading">
      <h2 id="timing-heading">Why the hour matters</h2>
      <p className="story__lede">
        Three findings the plan is built on. Every figure here comes from its tables, and each one
        names its source.
      </p>
      <ul className="plain-list facts" role="list">
        {facts.map((fact) => (
          <li key={fact.id} className="fact">
            <FactChart chart={fact.chart} />
            <h3>{fact.title}</h3>
            <p>{fact.text}</p>
            <SourceLine sourceId={fact.sourceId} />
          </li>
        ))}
      </ul>
    </section>
  );
}
