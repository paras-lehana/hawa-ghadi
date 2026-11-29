/**
 * Offline Ask: the labelled deterministic twin that answers from the computed plan.
 *
 * Responsibility: route a question by keywords (move an outing, mask, purifier, why, an outing's
 * best time, otherwise an overview) and answer in English or Hindi from the plan's own numbers, so
 * every figure on screen is one the engine computed. A request to move an outing becomes a proposal
 * the user applies; nothing changes by itself. Health questions never reach this twin (they are
 * refused first by `classifyQuestion`). Boundary: pure; no model, no forecast fetch, no clock.
 */
import { categoryLabel } from '../domain/air/naqi.js';
import { DAY_WORD_BY_LANGUAGE } from '../domain/copy.js';
import { ROUTINE_WORDS } from '../domain/genai/hinglish.js';
import type { AskReply } from '../schemas/api.js';
import {
  type Language,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  type PlanDay,
  minutesOfDay,
} from '../schemas/common.js';
import type { Household, Routine } from '../schemas/household.js';
import type { Decision, HouseholdPlan, IndoorPlan } from '../schemas/plan.js';
import { foldForMatch } from '../security/normalise.js';
import { clockTimesIn, lookup, quoteKey } from './readers.js';

type Values = Readonly<Record<string, string | number | undefined>>;
/** Every sentence the twin can say; a mask or purifier sentence per value the plan can hold. */
type TextKey =
  | 'none'
  | 'window'
  | 'keep'
  | 'better'
  | 'move'
  | 'compare'
  | 'summary'
  | 'air'
  | 'why'
  | 'night'
  | `mask:${Decision['mask']}`
  | `purifier:${IndoorPlan['purifierStatus']}`;

interface Ask {
  readonly question: string;
  readonly plan: HouseholdPlan;
  readonly household: Household;
  readonly language: Language;
  readonly day: PlanDay;
  readonly routine: Routine | undefined;
}

const MOVE = /\b(?:move|shift|reschedule|change|postpone|badal\w*)\b|बदल|शिफ्ट|आगे|पीछे/;
const MASK = /\bmask|\bn95\b|मास्क/;
const PURIFIER = /purifier|air cleaner|प्यूरीफायर/;
const WHY = /\bwhy\b|\bky[uo]n?\b|क्यों/;
const TOMORROW = /tomorrow|\bkal\b|कल/;

/** At most this many outings are listed in a mask answer, so the reply stays short. */
const MAX_MASK_LINES = 3;

/** Sentences by language; `{name}` is filled from the plan's own values. */
const TEXT: Readonly<Record<Language, Readonly<Record<TextKey, string>>>> = {
  en: {
    none: 'There is no forecast for {day}.',
    window:
      'The cleanest window {day} is {start} to {end}, PM2.5 about {pm} µg/m³ (AQI estimate {aqi}, {category}).',
    keep: '{label}: {start} is already the best option {day} (PM2.5 about {pm} µg/m³).',
    better:
      '{label}: {start} is better than {from} (PM2.5 about {pm} against {pmFrom} µg/m³). {reason}',
    move: 'You could move {label} to {start}.{compare} Press Apply to change it; nothing changes until you do.',
    compare: ' At {start} PM2.5 is about {pm} µg/m³ against {pmFrom} µg/m³ at {from}.',
    summary: 'Move {label} from {from} to {start}',
    air: '{day} the air is {category} (AQI estimate {aqi}). ',
    why: '{headline} The AQI estimate is {aqi} from a 24-hour mean PM2.5 of {pm} µg/m³.',
    'mask:none-needed': '{label}: no mask needed',
    'mask:n95-recommended': '{label}: an N95 that fits closely is the better choice',
    'mask:n95-strongly': '{label}: wear an N95 that fits closely',
    'mask:avoid-outing': '{label}: avoid the outing if you can',
    'purifier:none': 'You have no purifier; the bedroom needs about {cadr} m³/h.',
    'purifier:undersized': 'Your purifier is smaller than the bedroom needs (about {cadr} m³/h).',
    'purifier:right-sized': 'Your purifier suits the bedroom (about {cadr} m³/h needed).',
    night:
      ' Overnight bedroom PM2.5 is about {without} µg/m³ without the plan and {with} µg/m³ with it.',
  },
  hi: {
    none: '{day} का पूर्वानुमान उपलब्ध नहीं है।',
    window:
      '{day} सबसे साफ़ समय {start} से {end} है; PM2.5 लगभग {pm} µg/m³ (AQI अनुमान {aqi}, {category})।',
    keep: '{label}: {day} {start} ही सबसे अच्छा विकल्प है (PM2.5 लगभग {pm} µg/m³)।',
    better: '{label}: {start} का समय {from} से बेहतर है (PM2.5 लगभग {pm}, अभी {pmFrom} µg/m³)।',
    move: 'आप {label} को {start} पर ले जा सकते हैं।{compare} बदलने के लिए Apply दबाएँ; आपके दबाने तक कुछ नहीं बदलेगा।',
    compare: ' {start} पर PM2.5 लगभग {pm} µg/m³ है, {from} पर {pmFrom} µg/m³।',
    summary: '{label} को {from} से {start} पर ले जाएँ',
    air: '{day} हवा {category} है (AQI अनुमान {aqi})। ',
    why: '{day} AQI अनुमान {aqi} है, जो PM2.5 के 24-घंटे के औसत {pm} µg/m³ से बना है।',
    'mask:none-needed': '{label}: मास्क की ज़रूरत नहीं',
    'mask:n95-recommended': '{label}: अच्छी फिटिंग वाला N95 बेहतर रहेगा',
    'mask:n95-strongly': '{label}: अच्छी फिटिंग वाला N95 ज़रूर पहनें',
    'mask:avoid-outing': '{label}: हो सके तो बाहर न जाएँ',
    'purifier:none': 'आपके पास प्यूरीफायर नहीं है; बेडरूम को लगभग {cadr} m³/h चाहिए।',
    'purifier:undersized': 'आपका प्यूरीफायर बेडरूम के लिए छोटा है (लगभग {cadr} m³/h चाहिए)।',
    'purifier:right-sized': 'आपका प्यूरीफायर बेडरूम के लिए ठीक है (लगभग {cadr} m³/h चाहिए)।',
    night: ' रात में बेडरूम का PM2.5 योजना के बिना लगभग {without} µg/m³ और योजना के साथ {with} µg/m³ है।',
  },
};

/** Fills a sentence template; `{day}` is the Hindi day word in Hindi and the plan's own word in English. */
function tell(ask: Ask, key: TextKey, values: Values = {}): string {
  const day = ask.language === 'hi' ? DAY_WORD_BY_LANGUAGE.hi[ask.day] : ask.day;
  const all: Values = { day, ...values };
  return TEXT[ask.language][key].replace(/\{(\w+)\}/g, (_hole, name: string) =>
    String(all[name] ?? ''),
  );
}

function bestWindow(ask: Ask): string {
  const w = ask.plan.cleanest.find((entry) => entry.day === ask.day);
  if (w === undefined) return tell(ask, 'none');
  const category = categoryLabel(w.category, ask.language);
  return tell(ask, 'window', {
    start: w.start,
    end: w.end,
    pm: w.meanPm25,
    aqi: w.meanAqi,
    category,
  });
}

const hourPm25 = (ask: Ask, clock: string): number | undefined =>
  ask.plan.hours.find(
    (h) => h.day === ask.day && h.hour === Math.floor(minutesOfDay(clock) / MINUTES_PER_HOUR),
  )?.pm25;

/** "Move the walk to 3 pm": a proposal when the outing and a different, valid start are named. */
function moveReply(ask: Ask): AskReply | undefined {
  const { routine } = ask;
  const start = clockTimesIn(ask.question)[0];
  if (routine === undefined || start === undefined || start === routine.start) return undefined;
  if (minutesOfDay(start) + routine.durationMin > MINUTES_PER_DAY) return undefined;
  const [pm, pmFrom] = [hourPm25(ask, start), hourPm25(ask, routine.start)];
  const values = { label: routine.label, start, from: routine.start, pm, pmFrom };
  const compare = pm === undefined || pmFrom === undefined ? '' : tell(ask, 'compare', values);
  return {
    kind: 'proposal',
    answer: tell(ask, 'move', { ...values, compare }),
    proposal: { routineId: routine.id, start, summary: tell(ask, 'summary', values) },
  };
}

function outingReply(ask: Ask, routine: Routine): string {
  const d = ask.plan.decisions.find((e) => e.routineId === routine.id && e.day === ask.day);
  if (d === undefined) return bestWindow(ask);
  const values = { label: routine.label, from: d.current.start, pmFrom: d.current.meanPm25 };
  if (d.unchanged)
    return tell(ask, 'keep', { ...values, start: d.current.start, pm: d.current.meanPm25 });
  return tell(ask, 'better', {
    ...values,
    start: d.suggested.start,
    pm: d.suggested.meanPm25,
    reason: ask.language === 'hi' ? '' : d.reason,
  });
}

function maskReply(ask: Ask): string {
  const summary = ask.plan.days.find((entry) => entry.day === ask.day);
  const air =
    summary === undefined
      ? ''
      : tell(ask, 'air', {
          category: categoryLabel(summary.category, ask.language),
          aqi: summary.aqi,
        });
  const lines = ask.plan.decisions
    .filter(
      (d) => d.day === ask.day && (ask.routine === undefined || d.routineId === ask.routine.id),
    )
    .slice(0, MAX_MASK_LINES)
    .map((d) => {
      const label = ask.household.routines.find((r) => r.id === d.routineId)?.label ?? d.routineId;
      return tell(ask, `mask:${d.mask}`, { label });
    });
  return `${air}${lines.join('; ')}`.trim();
}

function purifierReply(ask: Ask): string {
  const { indoor } = ask.plan;
  const status = tell(ask, `purifier:${indoor.purifierStatus}`, { cadr: indoor.neededCadrM3h });
  return (
    status +
    tell(ask, 'night', { without: indoor.bedroomPm25Without.mid, with: indoor.bedroomPm25With.mid })
  );
}

function whyReply(ask: Ask): string {
  const s = ask.plan.days.find((entry) => entry.day === ask.day);
  return s === undefined
    ? bestWindow(ask)
    : tell(ask, 'why', { headline: s.headline, aqi: s.aqi, pm: s.meanPm25 });
}

const INTENTS: readonly (readonly [RegExp, (ask: Ask) => string])[] = [
  [MASK, maskReply],
  [PURIFIER, purifierReply],
  [WHY, whyReply],
];

/**
 * Answers a question from the plan alone, in the household's language.
 * @example
 * askOffline('Best time to walk?', plan, household).kind; // 'answer'
 */
export function askOffline(question: string, plan: HouseholdPlan, household: Household): AskReply {
  const folded = foldForMatch(question);
  const key = quoteKey(question);
  const kind = lookup(ROUTINE_WORDS, folded);
  const ask: Ask = {
    question,
    plan,
    household,
    language: household.language,
    day:
      TOMORROW.test(folded) && plan.days.some((e) => e.day === 'tomorrow') ? 'tomorrow' : 'today',
    routine:
      household.routines.find((r) => key.includes(quoteKey(r.label))) ??
      household.routines.find((r) => r.kind === kind),
  };
  const proposal = MOVE.test(folded) ? moveReply(ask) : undefined;
  if (proposal !== undefined) return proposal;
  const intent = INTENTS.find(([pattern]) => pattern.test(folded));
  // No keyword: an outing named in the question gets its own answer, anything else the day's overview.
  const answer =
    intent !== undefined
      ? intent[1](ask)
      : ask.routine !== undefined
        ? outingReply(ask, ask.routine)
        : `${whyReply(ask)} ${bestWindow(ask)}`;
  return { kind: 'answer', answer: answer === '' ? bestWindow(ask) : answer };
}
