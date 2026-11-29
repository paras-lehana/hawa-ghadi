/**
 * The home page's pictures: the hero clock draws core's 24 hours in their colours with the hand on
 * the window, hidden from assistive technology because the caption says it; the smog's dust is
 * the same on every render and rests off screen; the facts' charts mark what their sentences state;
 * the step and tile pictures draw from the same typical day.
 */
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AirClockArt } from '../../components/home/AirClockArt';
import { FactChart } from '../../components/home/FactChart';
import { Hero } from '../../components/home/Hero';
import { SmogSky, dustLayer } from '../../components/home/SmogSky';
import { MoveArt } from '../../components/home/StepArt';
import { MiniClockArt } from '../../components/home/TileArt';
import { HOME_CLOCK, type TypicalClock } from '../../components/home/typical-clock';

function clock(): TypicalClock {
  if (HOME_CLOCK === undefined) throw new Error('no typical day');
  return HOME_CLOCK;
}

describe('AirClockArt', () => {
  it('draws 24 bars in core’s colours and rests the hand on the window, out of the a11y tree', () => {
    const { container } = render(<AirClockArt clock={clock()} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    const bars = container.querySelectorAll('.clock-ring__bar');
    expect(bars).toHaveLength(24);
    expect(bars[0]).toHaveAttribute('fill', clock().bars[0]?.fill);
    expect(container.querySelector('.air-clock__hand')?.parentElement).toHaveAttribute(
      'transform',
      'rotate(45 180 180)',
    );
    expect(container.querySelector('[lang="hi"]')).toHaveTextContent('हवा घड़ी');
    expect([...container.querySelectorAll('.air-clock__hour')].map((t) => t.textContent)).toEqual([
      '00:00',
      '06:00',
      '12:00',
      '18:00',
    ]);
  });
});

describe('Hero', () => {
  it('says plainly what the clock shows: a typical day, not a forecast, and its window', () => {
    render(<Hero />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Cleaner hours for your family’s day',
    );
    expect(screen.getByText(/typical Delhi winter day, not a forecast/)).toHaveTextContent(
      /cleanest two hours, 14:00–16:00\./,
    );
    // The large name is a picture of the words; the line above the h1 says them once.
    expect(screen.getByText('Ghadi')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(/the air clock/)).toHaveTextContent(
      'Hawa Ghadi, हवा घड़ी: the air clock',
    );
  });
});

/** Stands in for IntersectionObserver (jsdom has none): the test reports what is on screen. */
class FakeObserver {
  static latest: FakeObserver | undefined;
  disconnected = false;
  constructor(readonly report: (entries: readonly IntersectionObserverEntry[]) => void) {
    FakeObserver.latest = this;
  }
  observe(): void {}
  disconnect(): void {
    this.disconnected = true;
  }
}

function sighting(target: Element, isIntersecting: boolean): IntersectionObserverEntry {
  const rect = target.getBoundingClientRect();
  return {
    target,
    isIntersecting,
    intersectionRatio: isIntersecting ? 1 : 0,
    boundingClientRect: rect,
    intersectionRect: rect,
    rootBounds: null,
    time: 0,
  };
}

describe('SmogSky', () => {
  it('pauses its drift while off screen and stops watching once gone', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const { container, unmount } = render(<SmogSky />);
    const sky = container.firstElementChild;
    if (sky === null) throw new Error('no smog');
    expect(sky).not.toHaveClass('smog-sky--paused');
    act(() => FakeObserver.latest?.report([sighting(sky, false)]));
    expect(sky).toHaveClass('smog-sky', 'smog-sky--paused');
    act(() => FakeObserver.latest?.report([sighting(sky, true)]));
    expect(sky).not.toHaveClass('smog-sky--paused');
    unmount();
    expect(FakeObserver.latest?.disconnected).toBe(true);
  });

  it('scatters the same dust on every render, two layers of nine motes', () => {
    expect(dustLayer(0)).toEqual(dustLayer(0));
    expect(dustLayer(1)).not.toEqual(dustLayer(0));
    const { container } = render(<SmogSky />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('svg')).toHaveLength(2);
    expect(container.querySelectorAll('circle')).toHaveLength(18);
  });
});

describe('FactChart', () => {
  it('marks a line’s lowest and highest hour with their times', () => {
    const { container } = render(
      <FactChart chart={{ kind: 'line', values: [3, 1, 4, 2], lowest: 1, highest: 2 }} />,
    );
    expect(container.querySelectorAll('.fact-chart__dot')).toHaveLength(2);
    expect([...container.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      '01:00',
      '02:00',
    ]);
  });

  it('labels each bar with its value and draws the reference line', () => {
    const { container } = render(
      <FactChart
        chart={{
          kind: 'bars',
          unit: '×',
          bars: [
            { label: 'Metro', value: 0.8 },
            { label: 'On foot', value: 1.2 },
          ],
          reference: { label: 'Outdoor air', value: 1 },
        }}
      />,
    );
    expect(container.querySelectorAll('.fact-chart__bar')).toHaveLength(2);
    expect(container).toHaveTextContent('Metro0.8×On foot1.2×Outdoor air 1×');
  });

  it('draws bars without a reference when the fact has none', () => {
    const { container } = render(
      <FactChart
        chart={{ kind: 'bars', unit: ' m³/h', bars: [{ label: 'Active', value: 1.3 }] }}
      />,
    );
    expect(container.querySelectorAll('.fact-chart__axis')).toHaveLength(0);
    expect(container).toHaveTextContent('Active1.3 m³/h');
  });
});

describe('step and tile pictures', () => {
  it('draws the day strip from the typical day’s hours and moves the walk along it', () => {
    const { container } = render(<MoveArt bars={clock().bars} />);
    expect(container.querySelectorAll('.art__cell')).toHaveLength(24);
    expect(container).toHaveTextContent('08:0015:00');
  });

  it('draws the small clock with the evening walk moved into the window', () => {
    const { container } = render(<MiniClockArt clock={clock()} />);
    expect(container.querySelectorAll('.clock-ring__bar')).toHaveLength(24);
    expect(container.querySelector('.art__track')).toHaveAttribute(
      'd',
      expect.stringMatching(/^M /),
    );
    expect(container.querySelectorAll('circle.art__paper')).toHaveLength(2);
  });
});
