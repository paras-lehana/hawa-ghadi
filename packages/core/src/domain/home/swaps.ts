/**
 * The home swap catalogue: cooking fuel, purifier, sealing and the smoky habits, as data.
 *
 * Responsibility: each swap says when it applies to a home, what the home becomes (so the planner
 * can re-run the indoor model and price the dose it saves), what it saves or costs the street per
 * day in PM2.5 and CO2, any running cost, the one-off cost and the effort. Boundary: data and
 * small predicates; the engine turns it into weekly ledger lines. Trade-offs are stated, never
 * hidden: induction removes indoor smoke but roughly doubles cooking CO2 on today's grid, an
 * electric heater replaces a carbon-monoxide danger with CO2 at the power plant, and nothing here
 * is a "cleaner" angithi. Costs are 2026 Delhi prices (grade C) or our assumption (grade D).
 */
import { ZERO_RANGE, pointRange, savingRange, scaleRange } from '../../range.js';
import type { Range } from '../../schemas/common.js';
import { INDOOR_HABITS, type Home } from '../../schemas/household.js';
import type { Swap } from '../../schemas/plan.js';
import {
  DIY_FILTERS,
  ELECTRICITY_INR_PER_KWH,
  PURIFIER_POWER_W,
  SEAL_TIGHTER,
  neededCadrM3h,
  roomVolumeM3,
} from '../exposure/indoor-model.js';
import { G_PER_MG, W_PER_KW } from '../units.js';
import { COOKING_FUEL_PROFILE, GRID_CO2_KG_PER_KWH } from './fuels.js';
import { HABIT_PROFILE } from './habits.js';

/** What a swap saves per day: street PM2.5 (g) and CO2 (kg), positive = less than now; running cost saved in ₹ (negative = costs more). */
interface HomeSwapEffect {
  readonly pm25G: Range;
  readonly co2Kg: Range;
  readonly inr: number | null;
}

export interface HomeSwapSpec {
  readonly id: string;
  readonly group: string;
  readonly title: string;
  readonly detail: (home: Home) => string;
  readonly effort: Swap['effort'];
  /** One-off cost in ₹, or null where no price was found (offered unless the budget is no-spend). */
  readonly capexInr: number | null;
  readonly applies: (home: Home) => boolean;
  readonly apply: (home: Home) => Home;
  readonly effect: (home: Home) => HomeSwapEffect;
  readonly sourceIds: readonly string[];
}

/** A purifier runs about ten hours a day: eight asleep and a couple on smoggy afternoons. */
const PURIFIER_RUN_HOURS = 10;
/** Weather-stripping and tape for a bedroom's doors and windows (grade D). */
const SEALING_COST_INR = 500;

const NO_CHANGE: HomeSwapEffect = { pm25G: ZERO_RANGE, co2Kg: ZERO_RANGE, inr: 0 };

const COOKING_SWAPS: readonly HomeSwapSpec[] = [
  {
    id: 'cook-induction',
    group: 'home:cooking',
    title: 'Cook on induction',
    detail: () =>
      'No flame indoors, so the kitchen smoke goes. On today’s grid induction cooking releases roughly twice the CO₂ of LPG (at the power plant, not on your street); rooftop solar changes that.',
    effort: 'medium',
    capexInr: null,
    applies: (home) => home.cooking === 'lpg' || home.cooking === 'png',
    apply: (home) => ({ ...home, cooking: 'induction' }),
    effect: (home) => cookingEffect(home.cooking, 'induction'),
    sourceIds: ['liao-2019', 'cea-grid', 'prices-2026'],
  },
  {
    id: 'cook-lpg',
    group: 'home:cooking',
    title: 'Cook on LPG or piped gas',
    detail: () =>
      'Moving from wood, coal or kerosene to gas is the biggest single gain for your lungs and your street. Wood’s CO₂ is biogenic and not counted, so the CO₂ ledger can show gas as more.',
    effort: 'medium',
    capexInr: null,
    applies: (home) => home.cooking === 'kerosene' || home.cooking === 'biomass',
    apply: (home) => ({ ...home, cooking: 'lpg' }),
    effect: (home) => cookingEffect(home.cooking, 'lpg'),
    sourceIds: ['teri-arai', 'pervez-2019', 'ipcc-2006'],
  },
];

function cookingEffect(from: Home['cooking'], to: Home['cooking']): HomeSwapEffect {
  const now = COOKING_FUEL_PROFILE[from];
  const next = COOKING_FUEL_PROFILE[to];
  const saved =
    now.inrPerDay !== null && next.inrPerDay !== null ? now.inrPerDay - next.inrPerDay : null;
  return {
    pm25G: scaleRange(savingRange(now.mgPerDay, next.mgPerDay), G_PER_MG),
    co2Kg: savingRange(now.co2KgPerDay, next.co2KgPerDay),
    inr: saved,
  };
}

/** Running the purifier costs electricity and a little CO2 at the grid's factor. */
function purifierEffect(powerW: number): HomeSwapEffect {
  const kwh = (powerW * PURIFIER_RUN_HOURS) / W_PER_KW;
  return {
    pm25G: ZERO_RANGE,
    co2Kg: pointRange(-kwh * GRID_CO2_KG_PER_KWH),
    inr: -kwh * ELECTRICITY_INR_PER_KWH,
  };
}

const PURIFIER_SWAPS: readonly HomeSwapSpec[] = [
  ...DIY_FILTERS.map((filter): HomeSwapSpec => ({
    id: `purifier-diy-${filter.id}`,
    group: 'home:purifier',
    title: `Build a filter: ${filter.name.toLowerCase()}`,
    detail: () =>
      `Measured about ${filter.cadrM3h} m³/h of smoke cleaning for parts of about ₹${filter.costInr}. Change the filters when they turn grey (a smoke-loaded filter loses almost all of its cleaning) and never leave it running unattended.`,
    effort: 'medium',
    capexInr: filter.costInr,
    applies: (home) => home.purifierCadrM3h < Math.min(filter.cadrM3h, neededCadrM3h(home)),
    apply: (home) => ({ ...home, purifierCadrM3h: Math.max(home.purifierCadrM3h, filter.cadrM3h) }),
    effect: () => purifierEffect(filter.powerW),
    sourceIds: ['holder-2022', 'aham', 'chen-2015', 'vyas-2016'],
  })),
  {
    id: 'purifier-buy',
    group: 'home:purifier',
    title: 'Get a purifier rated for your bedroom',
    detail: (home) =>
      `Look for a smoke CADR of at least ${neededCadrM3h(home)} m³/h for a bedroom of ${Math.round(roomVolumeM3(home))} m³. Prices vary by model, so compare the rated CADR rather than the room size on the box.`,
    effort: 'easy',
    capexInr: null,
    applies: (home) => home.purifierCadrM3h < neededCadrM3h(home),
    apply: (home) => ({ ...home, purifierCadrM3h: neededCadrM3h(home) }),
    effect: () => purifierEffect(PURIFIER_POWER_W),
    sourceIds: ['aham', 'epa-air-cleaners', 'chen-2015'],
  },
];

const SEAL_SWAP: HomeSwapSpec = {
  id: 'seal-gaps',
  group: 'home:windows',
  title: 'Seal door and window gaps',
  detail: () =>
    'Weather-strip and tape the gaps so less smoky air leaks in. Open the windows only in the airing slot.',
  effort: 'easy',
  capexInr: SEALING_COST_INR,
  applies: (home) => home.windowSeal !== 'well-sealed',
  apply: (home) => ({ ...home, windowSeal: SEAL_TIGHTER[home.windowSeal] }),
  effect: () => NO_CHANGE,
  sourceIds: ['liao-2019', 'assumption'],
};

/** One "stop or replace" swap per smoky habit, from the habit table. */
const HABIT_SWAPS: readonly HomeSwapSpec[] = INDOOR_HABITS.map((habit): HomeSwapSpec => {
  const profile = HABIT_PROFILE[habit];
  return {
    id: `cut-${habit}`,
    group: `home:${habit}`,
    title: profile.cutTitle,
    detail: () => profile.cutDetail,
    effort: profile.effort,
    capexInr: 0,
    applies: (home) => home.habits.includes(habit),
    apply: (home) => ({ ...home, habits: home.habits.filter((kept) => kept !== habit) }),
    effect: () => ({
      pm25G: scaleRange(profile.mgPerDay, G_PER_MG),
      co2Kg: profile.co2LessKgPerDay,
      inr: profile.co ? null : 0,
    }),
    sourceIds: profile.sourceIds,
  };
});

export const HOME_SWAPS: readonly HomeSwapSpec[] = [
  ...COOKING_SWAPS,
  ...PURIFIER_SWAPS,
  SEAL_SWAP,
  ...HABIT_SWAPS,
];
