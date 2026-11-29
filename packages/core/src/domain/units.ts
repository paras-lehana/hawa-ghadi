/**
 * Unit factors the engines share, so each conversion is written once.
 *
 * Responsibility: mass, power and percentage factors as named constants. Boundary: constants only;
 * each engine imports the factor its arithmetic needs instead of keeping a local copy.
 */

/** Grams in a kilogram (trip emissions are summed in grams, reported in kg). */
export const G_PER_KG = 1000;
/** Grams in a milligram (indoor sources are rated in mg a day, swaps report grams). */
export const G_PER_MG = 0.001;
/** Micrograms in a milligram (indoor sources in mg, room air in µg/m³). */
export const UG_PER_MG = 1000;
/** Milligrams in a microgram: CPCB's CO breakpoints are mg/m³ and the forecast gives µg/m³. */
export const MG_PER_UG = 0.001;
/** Watts in a kilowatt (appliance draw in W, tariffs per kWh). */
export const W_PER_KW = 1000;
/** A share written as a percentage. */
export const PERCENT = 100;
