/**
 * The small charts beside the timing facts: a day's hourly line with its lowest and highest hour
 * marked, or labelled bars against a reference line. Decorative, because each fact's sentence
 * states every number; drawn with SVG attributes only, in the text inks and the accent.
 */
import type { ReactElement } from 'react';
import { formatAmount } from '../../lib/plan/numbers';
import { hourStart } from '../../lib/plan/time';
import { ArtFrame } from '../ui/ArtFrame';
import type { FactBar, FactFigure } from './timing-facts';
import '../../styles/art.css';

const CHART_WIDTH = 240;
const CHART_INSET = 12;
const LINE_CHART_HEIGHT = 100;
/** Markers are at least 8 px across, with a ring in the surface colour. */
const MARK_RADIUS = 4.5;
const BAR_ROW_HEIGHT = 34;
/** Bars stay thin, with a rounded end and a square baseline. */
const BAR_THICKNESS = 12;
const BAR_END_RADIUS = 4;
/** Room past the longest bar for its value. */
const BAR_VALUE_ROOM = 58;

type LineData = Extract<FactFigure, { kind: 'line' }>;
type BarsData = Extract<FactFigure, { kind: 'bars' }>;

function LineChart({ values, lowest, highest }: LineData): ReactElement {
  const peak = Math.max(...values);
  const step = (CHART_WIDTH - 2 * CHART_INSET) / Math.max(values.length - 1, 1);
  const base = LINE_CHART_HEIGHT - CHART_INSET;
  const x = (hour: number): number => CHART_INSET + hour * step;
  const y = (value: number): number => base - (value / peak) * (base - 2 * CHART_INSET);
  const line = `M ${values.map((value, hour) => `${x(hour).toFixed(1)} ${y(value).toFixed(1)}`).join(' L ')}`;
  const marks = [
    { hour: lowest, kind: 'low', labelShift: 18 },
    { hour: highest, kind: 'high', labelShift: -11 },
  ] as const;
  return (
    <ArtFrame className="fact-chart" viewBox={`0 0 ${CHART_WIDTH} ${LINE_CHART_HEIGHT}`}>
      <path className="fact-chart__axis" d={`M ${CHART_INSET} ${base} H ${x(values.length - 1)}`} />
      <path className="fact-chart__area" d={`${line} V ${base} H ${CHART_INSET} Z`} />
      <path className="fact-chart__line" d={line} />
      {marks.map(({ hour, kind, labelShift }) => {
        const at = y(values[hour] ?? 0);
        return (
          <g key={kind}>
            <circle
              className={`fact-chart__dot fact-chart__dot--${kind}`}
              cx={x(hour)}
              cy={at}
              r={MARK_RADIUS}
            />
            <text className="fact-chart__label" x={x(hour)} y={at + labelShift}>
              {hourStart(hour)}
            </text>
          </g>
        );
      })}
    </ArtFrame>
  );
}

/** A bar from the baseline at x = 0: square there, rounded at its data end. */
function barPath(top: number, length: number): string {
  const r = Math.min(BAR_END_RADIUS, length / 2);
  const bottom = top + BAR_THICKNESS;
  return `M 0 ${top} H ${length - r} A ${r} ${r} 0 0 1 ${length} ${top + r} V ${bottom - r} A ${r} ${r} 0 0 1 ${length - r} ${bottom} H 0 Z`;
}

function BarsChart({ bars, unit, reference }: BarsData): ReactElement {
  const peak = Math.max(...bars.map((bar) => bar.value), reference?.value ?? 0);
  const length = (bar: FactBar): number => (bar.value / peak) * (CHART_WIDTH - BAR_VALUE_ROOM);
  const header = reference === undefined ? 0 : BAR_ROW_HEIGHT / 2;
  const height = header + bars.length * BAR_ROW_HEIGHT;
  return (
    <ArtFrame className="fact-chart" viewBox={`0 0 ${CHART_WIDTH} ${height}`}>
      {bars.map((bar, index) => {
        const top = header + index * BAR_ROW_HEIGHT;
        return (
          <g key={bar.label}>
            <text className="fact-chart__label fact-chart__label--start" x={0} y={top + 10}>
              {bar.label}
            </text>
            <path className="fact-chart__bar" d={barPath(top + 15, length(bar))} />
            <text
              className="fact-chart__label fact-chart__label--start"
              x={length(bar) + 6}
              y={top + 25}
            >
              {formatAmount(bar.value)}
              {unit}
            </text>
          </g>
        );
      })}
      {reference === undefined ? null : (
        <g>
          <path className="fact-chart__axis" d={`M ${length(reference)} 12 V ${height}`} />
          <text className="fact-chart__label" x={length(reference)} y={8}>
            {reference.label} {formatAmount(reference.value)}
            {unit}
          </text>
        </g>
      )}
    </ArtFrame>
  );
}

export interface FactChartProps {
  readonly chart: FactFigure;
}

export function FactChart({ chart }: FactChartProps): ReactElement {
  return chart.kind === 'line' ? <LineChart {...chart} /> : <BarsChart {...chart} />;
}
