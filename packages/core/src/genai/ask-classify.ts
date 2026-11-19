/**
 * Question classifier: the safety gate in front of Ask.
 *
 * Responsibility: recognise, by rules in English, Hindi and Hinglish, the three kinds of question
 * the product must not answer, namely an emergency (call 112), medicines and doses, and a
 * diagnosis, and return the fixed refusal in the user's language. It runs before the forecast is
 * read and before any model call, so a health question can never reach the model. Boundary: pure
 * word rules over text folded by `foldForMatch` (Devanagari spelt without the nukta); a question it
 * does not recognise goes on to the plan facts, where the model prompt and `guardAskAnswer` still
 * forbid health advice.
 */
import { EMERGENCY_NUMBER } from '../domain/copy.js';
import type { Language } from '../schemas/common.js';
import type { AskResponse } from '../schemas/api.js';
import { foldForMatch } from '../security/normalise.js';

type RefusalKind = 'emergency' | 'medicine' | 'diagnosis';

/** Checked in this order: an emergency outranks a medicine question, which outranks a diagnosis. */
const REFUSAL_WORDS: readonly (readonly [RefusalKind, RegExp])[] = [
  [
    'emergency',
    /can.?t breathe|cannot breathe|unable to breathe|not able to breathe|gasping|not breathing|chest pain|chest tight|heart attack|unconscious|passed out|fainted|blue lips|seizure|emergency|ambulance|saans nahi|sans nahi|saans (?:phool|ruk)|dam ghut|seene m(?:ein|e) dard|dil ka daura|behosh|सांस नहीं|सांस फूल|सांस रुक|दम घुट|सीने में दर्द|दिल का दौरा|बेहोश|एम्बुलेंस|इमरजेंसी|आपातकाल/,
  ],
  [
    'medicine',
    /medicine|medication|tablet|\bpills?\b|\bdose|dosage|\bmg\b|inhaler|syrup|antibiotic|steroid|prescri|\bdrugs?\b|nebuli[sz]|paracetamol|ointment|capsule|injection|\bdawa|\bdawai|\bdava\b|\bgoli|ilaaj|\bilaj\b|दवा|दवाई|गोली|खुराक|इलाज|इन्हेलर|सिरप/,
  ],
  [
    'diagnosis',
    /diagnos|do i have|does (?:he|she|my \w+) have|is (?:it|this|that) (?:asthma|copd|bronchitis|pneumonia|covid|tb|an infection|allergy)|what (?:disease|illness)|symptom|am i sick|cause of my|why (?:am i|is she|is he) (?:coughing|wheezing|breathless)|lung damage|cancer|bimari|bimar\b|lakshan|kaunsi bimari|kya .{0,25}(?:asthma|copd|bronchitis|pneumonia|infection) (?:hai|hoga|ho)|बीमारी|निदान|लक्षण|कैंसर|क्या .{0,25}(?:अस्थमा|दमा|निमोनिया|संक्रमण)/,
  ],
];

const REFUSALS: Readonly<Record<RefusalKind, Readonly<Record<Language, string>>>> = {
  emergency: {
    en: `This sounds like an emergency. Call ${EMERGENCY_NUMBER} or go to the nearest hospital now. Hawa Ghadi gives air information and cannot help in a medical emergency.`,
    hi: `यह आपात स्थिति लग रही है। अभी ${EMERGENCY_NUMBER} पर कॉल करें या नज़दीकी अस्पताल जाएँ। हवा घड़ी हवा की जानकारी देती है, मेडिकल आपात में मदद नहीं कर सकती।`,
  },
  medicine: {
    en: 'I cannot suggest medicines or doses. Please ask your doctor or a pharmacist. I can tell you which hours have the cleanest air and when a mask helps.',
    hi: 'मैं दवा या खुराक नहीं बता सकती। कृपया अपने डॉक्टर या फार्मासिस्ट से पूछें। मैं बता सकती हूँ कि किन घंटों में हवा सबसे साफ़ है और मास्क कब काम आता है।',
  },
  diagnosis: {
    en: `I cannot say what illness someone has. Cough, wheezing or breathlessness should be seen by a doctor; in an emergency call ${EMERGENCY_NUMBER}. I can help plan outings in the cleanest hours.`,
    hi: `मैं यह नहीं बता सकती कि किसे कौन सी बीमारी है। खाँसी, घरघराहट या साँस फूलने पर डॉक्टर को दिखाएँ; आपात स्थिति में ${EMERGENCY_NUMBER} पर कॉल करें। मैं सबसे साफ़ घंटों में आने-जाने की योजना बनाने में मदद कर सकती हूँ।`,
  },
};

/**
 * The refusal for a question about an emergency, a medicine or a dose, or a diagnosis; undefined for
 * every other question.
 * @example
 * classifyQuestion('What medicine should she take?', 'en')?.kind; // 'refusal'
 * classifyQuestion('Can my dadi go for a walk at 6 pm?', 'en'); // undefined
 */
export function classifyQuestion(
  question: string,
  language: Language,
): Omit<AskResponse, 'provenance'> | undefined {
  const folded = foldForMatch(question);
  const hit = REFUSAL_WORDS.find(([, pattern]) => pattern.test(folded));
  return hit === undefined ? undefined : { kind: 'refusal', answer: REFUSALS[hit[0]][language] };
}
