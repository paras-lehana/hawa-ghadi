/**
 * Shared words: the boundary statement, honest-scale copy, group-activity timing and the safety
 * notes for sensitive people.
 *
 * Responsibility: every sentence the engines and the UI share, so no screen invents its own
 * disclaimer or health note. Boundary: text and small tables only. The product gives information,
 * not medical advice: symptoms go to a doctor and emergencies to 112; every health note below is
 * the advice of MoHFW/NCDC or CPCB in plain words (grade A), never a diagnosis or a dose.
 */
import type { GroupActivity } from '../schemas/community.js';
import type { AgeBand, Condition } from '../schemas/household.js';
import type { AqiCategory } from '../schemas/plan.js';
import type { ActivityLevel } from './exposure/inhalation.js';

/** India's single emergency number. */
export const EMERGENCY_NUMBER = '112';

/** Printed under every plan and in the footer; fits a plan's `disclaimer` field. */
export const DISCLAIMER = `Estimates from modelled air data, shown as ranges with their formula and source. Information, not medical advice: for symptoms such as breathlessness or chest pain see a doctor, and in an emergency call ${EMERGENCY_NUMBER}.`;

/** What a ledger can and cannot claim: one family is a small share of a city's emissions. */
export const SCALE_NOTE =
  'One family is a small share of a city’s smoke: a 10 km petrol-car trip adds about 0.7 g of PM2.5 against about 59 tonnes a day from Delhi. The choices matter for your own lungs and, added up across a community, for the street.';

/** The cigarette comparison is a communication device, not a risk estimate. */
export const CIGARETTE_NOTE =
  'Cigarette equivalent is rough: a 24-hour average of 22 µg/m³ is about one cigarette a day (Berkeley Earth, not peer-reviewed).';

/** Shown with the calibration chip. */
export const ESTIMATE_NOTE =
  'An estimate from the model and your reading, not an official reading.';

export interface GroupActivityProfile {
  readonly label: string;
  readonly minutes: number;
  /** The activity may start no earlier and must end no later than these local hours. */
  readonly fromHour: number;
  readonly toHour: number;
  readonly level: ActivityLevel;
}

/** Group activities an advisory times, each with its length and the hours it can sensibly happen in. */
export const GROUP_ACTIVITY_PROFILE: Readonly<Record<GroupActivity, GroupActivityProfile>> = {
  'morning-assembly': {
    label: 'Morning assembly',
    minutes: 20,
    fromHour: 7,
    toHour: 10,
    level: 'light',
  },
  'sports-period': { label: 'Sports period', minutes: 45, fromHour: 8, toHour: 16, level: 'high' },
  'walking-group': {
    label: 'Walking group',
    minutes: 45,
    fromHour: 6,
    toHour: 19,
    level: 'moderate',
  },
  'pickup-drop': {
    label: 'Pick-up and drop',
    minutes: 30,
    fromHour: 7,
    toHour: 16,
    level: 'light',
  },
  'outdoor-event': {
    label: 'Outdoor event',
    minutes: 120,
    fromHour: 10,
    toHour: 18,
    level: 'moderate',
  },
};

/** Who a safety note is for: an age band or a condition. */
export type SensitiveGroup = Condition | 'infant' | 'child' | 'elder';

export interface SensitiveNote {
  /** The note appears once the day's worst category reaches this one. */
  readonly from: AqiCategory;
  readonly text: string;
}

export const SENSITIVE_NOTES: Readonly<Record<SensitiveGroup, SensitiveNote>> = {
  infant: {
    from: 'poor',
    text: 'Babies under 1: no mask. Keep them indoors in the cleanest room and run the purifier there.',
  },
  child: {
    from: 'moderate',
    text: 'Children breathe faster for their size: keep play and sport to the cleanest window, and indoors when the air is poor or worse.',
  },
  elder: {
    from: 'moderate',
    text: 'Older adults: skip morning and late-evening walks on poor days, use the midday window and keep prescribed medicines at hand.',
  },
  pregnancy: {
    from: 'moderate',
    text: 'Pregnancy is a high-risk group in the health advisory: cut outdoor time on poor days and ask your doctor about any symptom.',
  },
  asthma: {
    from: 'moderate',
    text: 'Asthma: keep the prescribed reliever with you and avoid hard exertion outdoors when the air is poor. Breathlessness needs a doctor.',
  },
  copd: {
    from: 'moderate',
    text: 'Lung disease: avoid strenuous outdoor activity when the air is poor and keep prescribed medicines at hand. Worsening breathlessness needs a doctor.',
  },
  heart: {
    from: 'moderate',
    text: `Heart disease: avoid strenuous outdoor activity when the air is poor. Chest pain, giddiness or breathlessness needs a doctor now; in an emergency call ${EMERGENCY_NUMBER}.`,
  },
};

/** Which safety-note group an age band belongs to, if any. */
export const BAND_GROUP: Readonly<Record<AgeBand, SensitiveGroup | null>> = {
  'under-1': 'infant',
  '1-5': 'child',
  '6-10': 'child',
  '11-15': 'child',
  '16-60': null,
  '61-plus': 'elder',
};
