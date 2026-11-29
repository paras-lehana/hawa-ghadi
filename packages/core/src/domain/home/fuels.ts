/**
 * Cooking fuels: the smoke a kitchen adds, the CO2 it releases and what it costs a day.
 *
 * Responsibility: one row per `CookingFuel` for the indoor model (PM2.5 mass released indoors a
 * day) and the ledgers (street PM2.5 and CO2 a day, ₹ a day). Boundary: data only. Urban
 * household: 0.27 kg LPG a day (7 cylinders a year). LPG indoor mass uses the Delhi model input
 * (0.14 mg/min for 2 h; Liao 2019) with the inventory factor (0.4 g/kg; TERI-ARAI 2018) as the
 * high end; wood and kerosene use TERI-ARAI factors, which field tests put higher. Switching LPG
 * to induction removes indoor smoke but roughly doubles cooking CO2 on today's grid (0.675
 * kg/kWh, CEA 2026): both ledgers must show it. Wood CO2 is biogenic and not counted.
 */
import { ZERO_RANGE } from '../../range.js';
import type { Range } from '../../schemas/common.js';
import type { CookingFuel } from '../../schemas/household.js';

export interface FuelProfile {
  /** PM2.5 released in the home per day (mg). */
  readonly mgPerDay: Range;
  /** Fossil CO2 per day (kg). */
  readonly co2KgPerDay: Range;
  /** ₹ per day at 2026 Delhi prices (LPG ₹913 per 14.2 kg cylinder, PNG ₹49.59 per SCM, 8 ₹/kWh); null where no price was found. */
  readonly inrPerDay: number | null;
  readonly sourceIds: readonly string[];
}

export const COOKING_FUEL_PROFILE: Readonly<Record<CookingFuel, FuelProfile>> = {
  lpg: {
    mgPerDay: { low: 10, mid: 17, high: 110 },
    co2KgPerDay: { low: 0.6, mid: 0.81, high: 1.2 },
    inrPerDay: 17.4,
    sourceIds: ['liao-2019', 'teri-arai', 'ipcc-2006', 'prices-2026'],
  },
  png: {
    mgPerDay: { low: 10, mid: 17, high: 110 },
    co2KgPerDay: { low: 0.6, mid: 0.72, high: 1.0 },
    inrPerDay: 16.9,
    sourceIds: ['liao-2019', 'teri-arai', 'ipcc-2006', 'prices-2026'],
  },
  induction: {
    mgPerDay: ZERO_RANGE,
    co2KgPerDay: { low: 1.6, mid: 1.8, high: 2.3 },
    inrPerDay: 21.2,
    sourceIds: ['cea-grid', 'assumption'],
  },
  kerosene: {
    mgPerDay: { low: 600, mid: 1230, high: 2000 },
    co2KgPerDay: { low: 1.0, mid: 1.26, high: 1.5 },
    inrPerDay: null,
    sourceIds: ['teri-arai', 'ipcc-2006'],
  },
  biomass: {
    mgPerDay: { low: 12000, mid: 18400, high: 39000 },
    co2KgPerDay: ZERO_RANGE,
    inrPerDay: null,
    sourceIds: ['teri-arai', 'pervez-2019'],
  },
};

/**
 * No source adds more than this to the home's 24-hour PM2.5 (µg/m³): the mean measured in
 * solid-fuel kitchens across India (Balakrishnan 2013). Keeps a coal brazier or a wood chulha
 * from producing a number no study has seen.
 */
export const SOURCE_ADD_CAP_UGM3 = 609;

/** CO2 per kWh of Indian grid electricity, FY 2025-26 (CEA CO2 Baseline v22.0): what a purifier or an electric heater costs the climate. */
export const GRID_CO2_KG_PER_KWH = 0.675;
