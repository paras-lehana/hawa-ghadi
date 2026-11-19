/**
 * Prompt for "Describe your family": read a household out of the family's own words.
 *
 * Responsibility: tell the model to fill only what the text states, from closed vocabularies,
 * with the family's exact words as a quote for every field, and to ask about the rest. The
 * description is untrusted text and travels inside the nonce fence. Boundary: strings only; the
 * profile guard re-checks every quote and re-reads every number, so a model that ignores a rule
 * here still cannot put an unquoted field on the form.
 */
import {
  AGE_BANDS,
  BUDGETS,
  CONDITIONS,
  COOKING_FUELS,
  INDOOR_HABITS,
  ROUTINE_KINDS,
  TRAVEL_MODES,
  WINDOW_SEALS,
} from '../schemas/household.js';
import { profileDraftSchema } from '../schemas/api.js';
import type { Language } from '../schemas/common.js';
import { MAX_DESCRIPTION_CHARS } from '../schemas/limits.js';
import { wrapUntrusted } from './prompt-boundary.js';
import { type Prompt, buildPrompt, closedList } from './prompt-rules.js';

const PROFILE_RULES: readonly string[] = [
  'Task: read the family description between the markers and propose their household. The family may write English, Hindi or Hinglish (Hindi in Roman letters), often mixed.',
  'Facts only if stated: fill a field only when the text says it. Leave out anything unstated and ask for it in "missing" as a short question. Never guess a place, an age, a time or a condition.',
  'Every filled field needs one entry in "quotes": "field" is place, person:<label>, routine:<label>, home.cooking, home.windowSeal, home.purifier, home.budget or home.habits; "value" is what you chose; "quote" is the family\'s own words copied exactly from the text, never translated or corrected.',
  'The place: "placeQuery" is the place name exactly as the family wrote it, in the same script and spelling (लखनऊ stays लखनऊ, Dwarka stays Dwarka), never translated, and its "place" quote must contain that name.',
  'Checklist before you answer: the "quotes" list must hold (1) one entry with field "place"; (2) one entry per person in "people", field "person:<label>" with the same label, including "Me" when the writer describes their own day (quote the sentence that shows it); (3) one entry per outing in "routines", field "routine:<label>" with the same label, quoting the words that give its time. A person or an outing without its own quote entry is thrown away, so never skip one.',
  'Example of the quotes list for "We live in Pune. Mummy walks at 6 am. I drive to work at 9.": [{"field":"place","value":"Pune","quote":"We live in Pune."},{"field":"person:Mummy","value":"16-60","quote":"Mummy walks at 6 am."},{"field":"routine:Mummy walk","value":"06:00","quote":"Mummy walks at 6 am."},{"field":"person:Me","value":"16-60","quote":"I drive to work at 9."},{"field":"routine:Work drive","value":"09:00","quote":"I drive to work at 9."}]',
  'People: "label" is the family\'s word (Dadi, Beta, Me). Ages become age bands ("8 saal" is 6-10). Name a condition only when the text names it. Dadi, dada, nani and nana are 61-plus; beta, beti and bachche are children; the writer is "Me".',
  'Outings: start is 24-hour HH:MM ("subah 7 baje" is 07:00, "shaam 6 baje" is 18:00, "9 baje" for office is 09:00). A walk, a game or outdoor work stays in one place, on foot, distance 0. "flexible" is true only if the text says the time can move.',
  'Home: chulha, lakdi and upla are biomass; cylinder is lpg; angithi is coal-angithi; agarbatti is incense; kachhua is mosquito-coil. A purifier is true only if the text says they have one.',
  closedList('Age bands', AGE_BANDS),
  closedList('Conditions', CONDITIONS),
  closedList('Outing kinds', ROUTINE_KINDS),
  closedList('Travel modes', TRAVEL_MODES),
  closedList('Window seals', WINDOW_SEALS),
  closedList('Cooking fuels', COOKING_FUELS),
  closedList('Indoor habits', INDOOR_HABITS),
  closedList('Budgets', BUDGETS),
  'Write "missing" questions in the output language; keep labels and quotes in the family\'s own words.',
];

/**
 * The prompt that reads a family description.
 * @example
 * profilePrompt('Hum Dwarka mein rehte hain.', 'en', 'a1b2c3d4').user.includes('<<<FAMILY_a1b2c3d4>>>'); // true
 */
export function profilePrompt(text: string, language: Language, nonce: string): Prompt {
  const fenced = wrapUntrusted('FAMILY', text.slice(0, MAX_DESCRIPTION_CHARS), nonce);
  return buildPrompt(PROFILE_RULES, `Family description:\n${fenced}`, profileDraftSchema, language);
}
