/**
 * Every bound the contracts enforce, each with its reason, so a form, a schema, a prompt, an engine
 * and a test agree. An engine that caps a list imports its bound from here instead of keeping a copy.
 */

/** Ids are short slugs ("p1", "school-run-1"). */
export const MAX_ID_CHARS = 40;
/** A label fits one line on a 390 px phone: a person's name, a routine, a swap. */
export const MAX_LABEL_CHARS = 80;
/** One sentence of plan text or a quoted phrase. */
export const MAX_LINE_CHARS = 400;
/** Model ids such as "gemini-3.5-flash-lite" with room for a provider prefix. */
export const MAX_MODEL_ID_CHARS = 60;
/** A "Why this?" item cites at most this many trace entries. */
export const MAX_TRACE_REFS = 12;

/** A joint family of up to 12 people covers 99% of Indian households (NFHS-5 mean size 4.4). */
export const MAX_PEOPLE = 12;
/** Two trips a day per adult and child plus walks and errands for a large family. */
export const MAX_ROUTINES = 16;
/** People that share one routine (a school run with three children and a parent). */
export const MAX_ROUTINE_PEOPLE = 8;

/** The "describe your family" box: about 300 words, enough for a full household. */
export const MAX_DESCRIPTION_CHARS = 2000;
/** One question to Ask. */
export const MAX_QUESTION_CHARS = 500;
/** A place search ("Dwarka Sector 10, New Delhi"). */
export const MAX_PLACE_QUERY_CHARS = 80;
/** Google returns up to five suggestions per keystroke; a phone list stays short. */
export const MAX_PLACE_SUGGESTIONS = 5;
/** Google place ids are opaque; the documented ones run to a few hundred characters. */
export const MAX_PLACE_ID_CHARS = 512;
/** The air grid around a place: seven by seven cells at most. */
export const MAX_AIR_GRID_CELLS = 49;
/** Heatmap tiles: from a whole region (zoom 6) down to a neighbourhood (zoom 16). */
export const MIN_HEATMAP_ZOOM = 6;
export const MAX_HEATMAP_ZOOM = 16;
/** Ask keeps this many earlier turns as context. */
export const MAX_ASK_TURNS = 6;
/** One quote per field the family reader filled: the largest household, its place and home fit. */
export const MAX_PROFILE_QUOTES = 40;
/** Questions a profile draft leaves for the form: a short list a family will answer. */
export const MAX_MISSING = 8;

/** One-way trip distance; longer trips are intercity travel, outside a daily routine. */
export const MAX_DISTANCE_KM = 80;
/** Longest single outing (an outdoor work shift of 10 hours). */
export const MAX_DURATION_MIN = 600;
/** Shortest outing worth planning (a 5-minute walk to the gate). */
export const MIN_DURATION_MIN = 5;

/** Room floor area: a 2,150 sq ft hall is the largest room a household purifier plan makes sense for. */
export const MAX_ROOM_M2 = 200;
/** Indian ceilings run 2.6–3.6 m; 6 m covers a double-height room. */
export const MAX_CEILING_M = 6;
/** The largest domestic purifiers sold in India are rated below 1,500 m³/h. */
export const MAX_CADR_M3H = 2000;

/** Delhi's worst hourly PM2.5 readings have crossed 1,000 µg/m³; 2,000 rejects typos only. */
export const MAX_PM25_UGM3 = 2000;
/** CPCB analysers drop values above 999 µg/m³, so a typed reading above it is a typo. */
export const MAX_READING_PM25_UGM3 = 999;
/** The Indian AQI scale stops at 500. */
export const MAX_AQI = 500;
/**
 * Ceiling for one pollutant's hourly modelled value (µg/m³). CO arrives in µg/m³ and CPCB's top
 * CO breakpoint (51 mg/m³ at the Severe upper bound) is 51,000 µg/m³, so the cap sits above it
 * and rejects only corrupt upstream numbers; PM keeps the tighter `MAX_PM25_UGM3` for readings.
 */
export const MAX_HOURLY_CONC_UGM3 = 100_000;
/**
 * Rough bounding box of India (WGS84). The product is India-only (CPCB index, GRAP, Indian
 * emission factors), so places and air requests outside it are refused: it also stops the
 * forecast proxy being used as an open relay for the rest of the world.
 */
export const INDIA_BOUNDS = { minLat: 6, maxLat: 37.5, minLon: 68, maxLon: 98 } as const;
/** The plan covers today and tomorrow, hour by hour. */
export const PLAN_HOURS = 48;
/** Open-Meteo returns up to this many past and future hours in one call for our request. */
export const MAX_SERIES_HOURS = 120;

/** A day's to-do list, most important first: the six actions a day summary can name. */
export const MAX_DAY_ACTIONS = 6;
/** "Why this?" shows the best start of up to four other ways to travel: a short list to read. */
export const MAX_ALTERNATIVES = 4;
/** Swaps a plan lists, best first: every home change and the best mode swaps of the main outings. */
export const MAX_SWAPS = 16;
/** One safety note per sensitive group (seven groups), with room for one more. */
export const MAX_SENSITIVE_NOTES = 8;
/** What an implied GRAP stage restricts; each stage lists three lines today. */
export const MAX_RESTRICTIONS = 12;
/** "Why this?" entries per plan; later ones are dropped and their ids resolve to nothing. */
export const MAX_TRACE_ENTRIES = 120;
/** Inputs one "Why this?" entry lists. */
export const MAX_TRACE_INPUTS = 12;
/** Sources one "Why this?" entry cites. */
export const MAX_TRACE_SOURCES = 6;

/** A large housing society or school. */
export const MAX_COMMUNITY_HOUSEHOLDS = 5000;
/** Lines in a community notice (fits one printed page). */
export const MAX_NOTICE_LINES = 14;
/** Paragraphs in the explained plan (a phone screen and a half). */
export const MAX_EXPLAIN_PARAGRAPHS = 5;
