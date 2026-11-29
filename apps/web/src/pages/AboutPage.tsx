/**
 * About: the method in four numbered steps with their icons, its limits stated plainly, the sources
 * register with each source's grade and the Google services catalog. The copy describes what the
 * code does; the numbers stay in core.
 */
import type { ReactElement } from 'react';
import { GoogleServices } from '../components/about/GoogleServices';
import { SourcesRegister } from '../components/about/SourcesRegister';
import { ELEMENT_IDS } from '../components/ui/element-ids';
import { Icon } from '../components/ui/Icon';
import { PageHero } from '../components/ui/PageHero';
import { PanelList } from '../components/ui/PanelList';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/about.css';

const METHOD = [
  [
    'The forecast',
    'The hourly air forecast for your place (Copernicus CAMS through Open-Meteo). If it cannot be fetched, a typical winter day is used and labelled as such.',
    <Icon name="cloud" badge />,
  ],
  [
    'Your reading is the truth',
    'An outdoor reading you trust from today, from a CPCB station or a monitor kept outside, sets the level: the forecast keeps its hour-by-hour shape and takes your level, and the correction fades through tomorrow. A purifier or indoor monitor reads indoor air, so it is never used.',
    <Icon name="gauge" badge />,
  ],
  [
    'Code decides',
    'Tested rules rank the hours by their PM2.5, find the cleanest and worst hours, move each flexible outing inside its window and price every choice: what each person breathes and what the trip adds to the street, as ranges with the formula and source.',
    <Icon name="clock" badge />,
  ],
  [
    'Gemini reads and explains',
    'Gemini turns your own words into the form for you to check, explains the plan and answers questions. It never makes a number: a figure that is not in the plan is rejected, and a labelled offline helper answers when the model cannot.',
    <Icon name="sparkle" badge />,
  ],
] as const;

const LIMITS = [
  'Every number is an estimate from modelled air data, shown as a range. Forecast models can read lower than city stations in winter; add a reading to correct the level.',
  'The hourly AQI is an estimate from PM2.5 and PM10 on the Indian scale, not an official CPCB value. The daily index uses the 24 hours ending 16:00 over PM2.5, PM10, NO₂, SO₂ and CO; modelled ozone is left out because the model over-reads it in winter.',
  'The GRAP stage shown is the one the forecast implies for Delhi NCR; the Commission for Air Quality Management announces the actual stage.',
  'Masks are advised separately and are not counted in the breathing savings. Purifier benefit is halved and capped before it is counted.',
  'Cigarette equivalents are rough: a 24-hour average of PM2.5 divided by 22 µg/m³ per cigarette (Berkeley Earth).',
  'One family is a small share of a city’s emissions. Every choice shows its trade-offs, such as induction cooking giving less indoor smoke but more CO₂ on today’s grid, and the community view shows what a group adds up to.',
  'Hawa Ghadi covers India only: places and air requests outside India are refused.',
  'This is information, not medical advice. For symptoms, see a doctor; in an emergency, call 112.',
] as const;

export function AboutPage(): ReactElement {
  usePageTitle('How it works');
  return (
    <div className="container about">
      <PageHero eyebrow="Method and sources" title="How Hawa Ghadi works">
        The model proposes, code decides: every number on your plan comes from a tested rule with a
        source you can open.
      </PageHero>
      <section aria-labelledby="method-heading">
        <h2 id="method-heading">Method</h2>
        <PanelList className="method" panels={METHOD} />
      </section>
      <section aria-labelledby="limits-heading">
        <h2 id="limits-heading">Limits</h2>
        <ul className="limits">
          {LIMITS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section id={ELEMENT_IDS.sources} aria-labelledby="sources-heading" tabIndex={-1}>
        <h2 id="sources-heading">Sources</h2>
        <SourcesRegister />
      </section>
      <section aria-labelledby="google-heading">
        <h2 id="google-heading">Google services</h2>
        <GoogleServices />
      </section>
    </div>
  );
}
