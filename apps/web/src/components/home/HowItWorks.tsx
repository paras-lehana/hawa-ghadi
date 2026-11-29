/**
 * "How it works": the three steps from a family's words to its plan, each with its picture. The
 * steps are a real sequence, so their markers count: a ring that fills by a third at each step,
 * like a clock going round.
 */
import type { ReactElement } from 'react';
import { PanelList } from '../ui/PanelList';
import { DescribeArt, ForecastArt, MoveArt } from './StepArt';
import { HOME_CLOCK } from './typical-clock';
import '../../styles/story.css';

const STEPS = [
  [
    'Tell us about your family',
    'Who lives with you, their ages and health, and the outings of a normal day. Write it in English, Hindi or Hinglish, or fill in the form.',
    <DescribeArt />,
  ],
  [
    'We read the air where you live',
    'The hourly forecast for your place, today and tomorrow. One outdoor reading you trust, from a CPCB station or your own monitor, sets its level.',
    <ForecastArt />,
  ],
  [
    'Your day moves into cleaner hours',
    'Flexible outings move to the cleanest hours, and each move shows what it keeps out of each person’s lungs, with its formula and source.',
    <MoveArt bars={HOME_CLOCK?.bars ?? []} />,
  ],
] as const;

export function HowItWorks(): ReactElement {
  return (
    <section className="story" aria-labelledby="how-heading">
      <h2 id="how-heading">How it works</h2>
      <PanelList className="steps" panels={STEPS} />
    </section>
  );
}
