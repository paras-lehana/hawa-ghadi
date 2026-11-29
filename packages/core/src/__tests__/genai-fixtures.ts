/**
 * Shared GenAI test input: the prompt nonce every fence test uses.
 *
 * Responsibility: one valid nonce for the prompt tests. Boundary: test code only; plans and facts
 * are derived in each test from `helpers.ts`, never written by hand here.
 */

/** Eight or more lowercase hex characters, as the server generates. */
export const NONCE = 'a1b2c3d4e5f60718';

/** A Hinglish family description used across the reader tests. */
export const FAMILY =
  'Hum Dwarka mein rehte hain. Dadi ko asthma hai. Beta 8 saal ka, school bus 7:15 pe. Main metro se office jaata hoon 9 baje.';
