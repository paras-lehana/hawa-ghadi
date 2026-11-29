/**
 * The words the plan tabs use for every closed list in the plan and community contracts.
 *
 * Responsibility: one `Record<Union, string>` per list, so a new category, mask level or activity
 * in core is a compile error here until it has words, plus the fixed sentences shown beside the
 * numbers. Boundary: labels only; the household's own lists are in `lib/labels.ts`.
 */
import {
  AQI_CATEGORY_INFO,
  GROUP_ACTIVITY_PROFILE,
  MASK_AQI_STEPS,
  NCDC_AIRING_HOURS,
} from '@hawa-ghadi/core/domain';
import type {
  AqiCategory,
  CommunityKind,
  Decision,
  GroupActivity,
  IndoorPlan,
  Pollutant,
  Swap,
} from '@hawa-ghadi/core/schemas';

/** A word for every AQI category, each read from core's CPCB table by `word`. */
function perCategory(
  word: (category: AqiCategory) => string,
): Readonly<Record<AqiCategory, string>> {
  return {
    good: word('good'),
    satisfactory: word('satisfactory'),
    moderate: word('moderate'),
    poor: word('poor'),
    'very-poor': word('very-poor'),
    severe: word('severe'),
  };
}

/** The English category names. */
export const CATEGORY_WORDS = perCategory((category) => AQI_CATEGORY_INFO[category].label.en);

/** What each category means for health, in English. */
export const CATEGORY_HEALTH_WORDS = perCategory(
  (category) => AQI_CATEGORY_INFO[category].health.en,
);

export const POLLUTANT_WORDS: Readonly<Record<Pollutant, string>> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'nitrogen dioxide',
  o3: 'ozone',
  co: 'carbon monoxide',
  so2: 'sulphur dioxide',
};

export const MASK_WORDS: Readonly<Record<Decision['mask'], string>> = {
  'none-needed': 'No mask needed at this hour',
  'n95-recommended': 'A well-fitted N95 is recommended',
  'n95-strongly': 'A well-fitted N95 is strongly advised',
  'avoid-outing': 'Avoid this outing if you can',
};

export const PURIFIER_WORDS: Readonly<Record<IndoorPlan['purifierStatus'], string>> = {
  none: 'No purifier yet',
  undersized: 'Your purifier is too small for the bedroom',
  'right-sized': 'Your purifier is the right size for the bedroom',
};

export const EFFORT_WORDS: Readonly<Record<Swap['effort'], string>> = {
  easy: 'Easy',
  medium: 'Some effort',
  hard: 'Hard',
};

export const COMMUNITY_KIND_WORDS: Readonly<Record<CommunityKind, string>> = {
  society: 'Housing society',
  school: 'School',
  office: 'Office',
};

/** Activity names from core's timing table (the advisory and the form say the same words). */
export const ACTIVITY_WORDS: Readonly<Record<GroupActivity, string>> = {
  'morning-assembly': GROUP_ACTIVITY_PROFILE['morning-assembly'].label,
  'sports-period': GROUP_ACTIVITY_PROFILE['sports-period'].label,
  'walking-group': GROUP_ACTIVITY_PROFILE['walking-group'].label,
  'pickup-drop': GROUP_ACTIVITY_PROFILE['pickup-drop'].label,
  'outdoor-event': GROUP_ACTIVITY_PROFILE['outdoor-event'].label,
};

/** What the numbers are and are not, shown with every AQI figure. */
export const AQI_ESTIMATE_NOTE = 'From a forecast model, not a CPCB station reading.';

/** Masks are advised beside the numbers and never counted in the savings. */
export const MASK_NOTE = 'Masks are advised separately and are not counted in the savings.';

/**
 * The Health Ministry's (NCDC) airing advice, cited beside the half hour we pick: its hours and its
 * trigger come from core (the trigger is the advisory's own AQI 200, the first mask step).
 */
export const AIRING_NOTE = `NCDC advises airing rooms only between ${NCDC_AIRING_HOURS.from}:00 and ${NCDC_AIRING_HOURS.to}:00 on days when the AQI is above ${MASK_AQI_STEPS[0]}. We pick the cleanest half hour from each day’s own data, which is not always in the afternoon.`;
