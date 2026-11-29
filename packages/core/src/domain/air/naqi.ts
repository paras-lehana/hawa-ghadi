/**
 * CPCB National Air Quality Index: breakpoints, categories and health statements.
 *
 * Responsibility: the published table the index engine interpolates over, one row per
 * pollutant, plus the six categories with their wording in English and Hindi. Source:
 * CPCB NAQI report (2014), Table 3.11 and 3.12; bands are written by their upper bound.
 * Boundary: data only; `engine/aqi.ts` does the arithmetic. Grade A except the Severe-band
 * upper bounds (marked) which CPCB does not print and we take from the common calculator
 * convention (grade D); the index is capped at 500 either way.
 */
import type { Pollutant } from '../../schemas/air.js';
import type { Language } from '../../schemas/common.js';
import type { AqiCategory } from '../../schemas/plan.js';

/** Index at the top of each band: Good, Satisfactory, Moderate, Poor, Very Poor, Severe. */
export const NAQI_INDEX_UPPER = [50, 100, 200, 300, 400, 500] as const;

/**
 * Concentration at the top of each band. µg/m³ for every pollutant but CO (mg/m³). Averaging:
 * 24 h except O3 and CO (8 h). The sixth value of each row is the assumed Severe ceiling.
 */
export const NAQI_UPPER: Readonly<Record<Pollutant, readonly number[]>> = {
  pm25: [30, 60, 90, 120, 250, 380],
  pm10: [50, 100, 250, 350, 430, 510],
  no2: [40, 80, 180, 280, 400, 520],
  o3: [50, 100, 168, 208, 748, 1028],
  co: [1, 2, 10, 17, 34, 51],
  so2: [40, 80, 380, 800, 1600, 2400],
};

/** What the engine may call a modelled index: never plain "AQI". */
export const AQI_ESTIMATE_LABEL = 'AQI estimate (CPCB scale)';

export interface AqiCategoryInfo {
  readonly label: Readonly<Record<'en' | 'hi', string>>;
  /** CPCB's short health statement (2014 report, paraphrased). */
  readonly health: Readonly<Record<'en' | 'hi', string>>;
}

export const AQI_CATEGORY_INFO: Readonly<Record<AqiCategory, AqiCategoryInfo>> = {
  good: {
    label: { en: 'Good', hi: 'अच्छा' },
    health: { en: 'Minimal impact.', hi: 'बहुत कम असर।' },
  },
  satisfactory: {
    label: { en: 'Satisfactory', hi: 'संतोषजनक' },
    health: {
      en: 'Minor breathing discomfort for sensitive people.',
      hi: 'संवेदनशील लोगों को हल्की सांस की तकलीफ़ हो सकती है।',
    },
  },
  moderate: {
    label: { en: 'Moderate', hi: 'मध्यम' },
    health: {
      en: 'Breathing discomfort for people with lung disease such as asthma, heart disease, children and older adults.',
      hi: 'दमा, फेफड़े या दिल के रोगियों, बच्चों और बुज़ुर्गों को सांस में तकलीफ़ हो सकती है।',
    },
  },
  poor: {
    label: { en: 'Poor', hi: 'खराब' },
    health: {
      en: 'Breathing discomfort for most people on prolonged exposure.',
      hi: 'ज़्यादा देर रहने पर ज़्यादातर लोगों को सांस में तकलीफ़ हो सकती है।',
    },
  },
  'very-poor': {
    label: { en: 'Very poor', hi: 'बहुत खराब' },
    health: {
      en: 'Respiratory illness on prolonged exposure.',
      hi: 'ज़्यादा देर रहने पर सांस की बीमारी हो सकती है।',
    },
  },
  severe: {
    label: { en: 'Severe', hi: 'गंभीर' },
    health: {
      en: 'Affects healthy people and seriously affects those with existing disease.',
      hi: 'स्वस्थ लोगों पर भी असर पड़ता है और रोगियों पर गंभीर असर।',
    },
  },
};

/**
 * A category's label as it reads inside a sentence, in the plan's language.
 * @example
 * categoryLabel('very-poor'); // 'very poor'
 */
export function categoryLabel(category: AqiCategory, language: Language = 'en'): string {
  return AQI_CATEGORY_INFO[category].label[language].toLowerCase();
}
