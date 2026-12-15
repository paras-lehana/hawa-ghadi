/**
 * GenAI barrel (`@hawa-ghadi/core/genai`): prompts, reply guards and offline twins for the three jobs.
 *
 * Responsibility: one entry point for reading the family, explaining a plan and answering a
 * question, each as a prompt builder, a code-enforced guard and a labelled deterministic twin,
 * plus the prompt fence and the zod to JSON Schema converter. Boundary: pure; the server owns
 * the model call, the nonce and the caches, and the web never imports this barrel. Readers and
 * prompt rules stay internal, so the root barrel gains no second copy of a shared helper.
 */
export * from './model-schema.js';
export * from './prompt-boundary.js';
export { type Prompt, RETRY_AFTER_CHECK_RULE } from './prompt-rules.js';
export { askOffline } from './ask-offline.js';
export { classifyQuestion } from './ask-classify.js';
export { guardAskAnswer } from './ask-guard.js';
export { explainOffline } from './explain-offline.js';
export { isExplainFaithful } from './faithfulness.js';
export { guardProfileDraft } from './profile-guard.js';
export { readProfileOffline } from './profile-offline.js';
export { type AskPromptInput, askPrompt } from './prompts-ask.js';
export { explainPrompt } from './prompts-explain.js';
export { profilePrompt } from './prompts-profile.js';
