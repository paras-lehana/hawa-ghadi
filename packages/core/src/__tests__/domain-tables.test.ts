/**
 * Tests for the sourced domain tables.
 *
 * Responsibility: pin that every closed union has a row in every table keyed by it (a missing case
 * would be a compile error, and is also a test), that every source id a row cites is registered,
 * that the CPCB breakpoints rise monotonically, that GRAP and the lead's modelling decisions hold
 * (purifier derate and cap, AC bus no better than an open bus), that the sample households and
 * city table parse, and that the Hinglish table covers each vocabulary. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import {
  AGE_BAND_UPPER,
  BUDGET_WORDS,
  CONDITION_WORDS,
  FLEXIBLE_WORDS,
  FUEL_WORDS,
  HABIT_WORDS,
  KIN_WORDS,
  type Lexicon,
  MODE_WORDS,
  ROUTINE_WORDS,
  SEAL_WORDS,
} from '../domain/genai/hinglish.js';
import * as domain from '../domain/index.js';
import * as schemas from '../schemas/index.js';
import { HOME_SWAPS } from '../domain/home/swaps.js';
import { foldForMatch } from '../security/normalise.js';

const sorted = (values: readonly string[]): string[] => [...values].sort();
const keysOf = (record: object): string[] => sorted(Object.keys(record));

describe('tables keyed by a closed union have every key', () => {
  it.each([
    ['MODE_EMISSION', domain.MODE_EMISSION, schemas.TRAVEL_MODES],
    ['MODE_EXPOSURE', domain.MODE_EXPOSURE, schemas.TRAVEL_MODES],
    ['ROUTINE_KIND_DEFAULTS', domain.ROUTINE_KIND_DEFAULTS, schemas.ROUTINE_KINDS],
    ['HABIT_PROFILE', domain.HABIT_PROFILE, schemas.INDOOR_HABITS],
    ['COOKING_FUEL_PROFILE', domain.COOKING_FUEL_PROFILE, schemas.COOKING_FUELS],
    ['INHALATION', domain.INHALATION, schemas.AGE_BANDS],
    ['DAILY_INHALATION', domain.DAILY_INHALATION, schemas.AGE_BANDS],
    ['BAND_GROUP', domain.BAND_GROUP, schemas.AGE_BANDS],
    ['SEAL_ACH', domain.SEAL_ACH, schemas.WINDOW_SEALS],
    ['BUDGET_CAP_INR', domain.BUDGET_CAP_INR, schemas.BUDGETS],
    ['AQI_CATEGORY_INFO', domain.AQI_CATEGORY_INFO, schemas.AQI_CATEGORIES],
    ['AQI_CATEGORY_STYLE', domain.AQI_CATEGORY_STYLE, schemas.AQI_CATEGORIES],
    ['GROUP_ACTIVITY_PROFILE', domain.GROUP_ACTIVITY_PROFILE, schemas.GROUP_ACTIVITIES],
    ['NAQI_UPPER', domain.NAQI_UPPER, schemas.POLLUTANTS],
    [
      'SENSITIVE_NOTES',
      domain.SENSITIVE_NOTES,
      [...schemas.CONDITIONS, 'infant', 'child', 'elder'],
    ],
  ])('%s', (_name, table, union) => expect(keysOf(table)).toEqual(sorted(union)));

  // Sleep can read a hair above sedentary in the EPA bands, so effort is checked from sedentary up.
  it('has every activity level for every age band, rising with effort', () => {
    for (const band of schemas.AGE_BANDS) {
      const row = domain.INHALATION[band];
      expect(keysOf(row)).toEqual(sorted(domain.ACTIVITY_LEVELS));
      const means = domain.ACTIVITY_LEVELS.filter((level) => level !== 'sleep').map(
        (level) => row[level][0],
      );
      expect([...means].sort((a, b) => a - b)).toEqual(means);
      expect(domain.ACTIVITY_LEVELS.every((level) => row[level][1] >= row[level][0])).toBe(true);
    }
  });

  it('has a GRAP row per stage', () => {
    expect(keysOf(domain.GRAP_STAGES)).toEqual(['1', '2', '3', '4']);
  });
});

describe('sources', () => {
  it('registers unique ids with a graded, https-linked row each', () => {
    expect(domain.SOURCE_IDS.size).toBe(domain.SOURCES.length);
    for (const source of domain.SOURCES) {
      expect(schemas.GRADES).toContain(source.grade);
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.year).toBeGreaterThan(1990);
    }
  });

  it('has every cited source id registered', () => {
    const cited = [
      ...Object.values(domain.HABIT_PROFILE).flatMap((row) => row.sourceIds),
      ...Object.values(domain.COOKING_FUEL_PROFILE).flatMap((row) => row.sourceIds),
      ...HOME_SWAPS.flatMap((swap) => swap.sourceIds),
      ...domain.EMISSION_SOURCE_IDS,
    ];
    expect(cited.length).toBeGreaterThan(20);
    expect(cited.filter((id) => !domain.SOURCE_IDS.has(id))).toEqual([]);
  });
});

describe('the Indian index, GRAP and the modelling decisions', () => {
  it('has strictly rising breakpoints on a six-band index', () => {
    expect(domain.NAQI_INDEX_UPPER).toEqual([50, 100, 200, 300, 400, 500]);
    for (const row of Object.values(domain.NAQI_UPPER)) {
      expect(row).toHaveLength(domain.NAQI_INDEX_UPPER.length);
      expect(row.every((value, index) => index === 0 || value > (row[index - 1] ?? Infinity))).toBe(
        true,
      );
    }
  });

  it('starts GRAP stages above 200, 300, 400 and 450 and applies to NCR places only', () => {
    expect(domain.GRAP_STAGE_ABOVE).toEqual([200, 300, 400, 450]);
    expect(domain.isNcrPlace({ region: 'Delhi', lat: 28.6, lon: 77.1 })).toBe(true);
    expect(domain.isNcrPlace({ region: 'Maharashtra', lat: 19.1, lon: 72.9 })).toBe(false);
    expect(domain.isNcrPlace({ lat: 28.5, lon: 77.4 })).toBe(true);
  });

  it('derates the purifier to half and caps its cut at 80 percent', () => {
    expect(domain.PURIFIER_FIELD_FACTOR.mid).toBe(0.5);
    expect(domain.PURIFIER_MAX_REDUCTION).toBe(0.8);
  });

  it('lets only an AC car and the metro beat the street in heavy smog; an open bus does not', () => {
    const better = schemas.TRAVEL_MODES.filter((mode) => domain.MODE_EXPOSURE[mode].winter < 1);
    expect(better).toEqual(['car-closed-ac', 'metro']);
    expect(domain.MODE_EXPOSURE.bus.winter).toBeGreaterThanOrEqual(1);
  });
});

describe('places and samples', () => {
  it('keeps every city inside India and resolves old names', () => {
    expect(
      domain.CITIES.every(
        (city) =>
          city.lat >= schemas.INDIA_BOUNDS.minLat &&
          city.lat <= schemas.INDIA_BOUNDS.maxLat &&
          city.lon >= schemas.INDIA_BOUNDS.minLon &&
          city.lon <= schemas.INDIA_BOUNDS.maxLon,
      ),
    ).toBe(true);
    expect(domain.resolvePlaceAlias('Gurgaon sector 10, Bombay')).toBe(
      'Gurugram sector 10, Mumbai',
    );
    expect(domain.resolvePlaceAlias('constructor')).toBe('constructor');
  });

  it('parses every sample household and the society sample', () => {
    for (const sample of domain.SAMPLES) {
      expect(schemas.householdSchema.safeParse(sample.household).success).toBe(true);
      if (sample.community !== undefined)
        expect(schemas.communityInputSchema.safeParse(sample.community).success).toBe(true);
    }
    expect(domain.SAMPLES.some((sample) => sample.community !== undefined)).toBe(true);
  });

  it('builds a labelled 48-hour typical day that the air schema accepts', () => {
    const delhi = domain.typicalWinterDay(28.6, 77.2, '2026-11-19');
    expect(schemas.airSeriesSchema.safeParse(delhi).success).toBe(true);
    expect(delhi.hours).toHaveLength(48);
    expect(delhi.source).toBe('typical-winter-day');
    expect(domain.typicalWinterDay(13, 77.6, '2026-11-19').hours[0]?.pm25).toBeLessThan(
      delhi.hours[0]?.pm25 ?? 0,
    );
  });
});

describe('the Hinglish table', () => {
  const valuesOf = (table: Lexicon<string>): string[] =>
    sorted([...new Set(table.map(([, value]) => value))]);

  it.each([
    ['routine words', ROUTINE_WORDS, schemas.ROUTINE_KINDS],
    ['mode words', MODE_WORDS, schemas.TRAVEL_MODES],
    ['fuel words', FUEL_WORDS, schemas.COOKING_FUELS],
    ['habit words', HABIT_WORDS, schemas.INDOOR_HABITS],
    ['condition words', CONDITION_WORDS, schemas.CONDITIONS],
  ])('%s cover the whole vocabulary', (_name, table, vocabulary) => {
    expect(valuesOf(table)).toEqual(sorted(vocabulary));
  });

  it('reads a heart condition in Hindi, but not Delhi (दिल्ली starts with the same letters)', () => {
    const heart = CONDITION_WORDS.find(([, condition]) => condition === 'heart')?.[0];
    const reads = (text: string): boolean => heart?.test(foldForMatch(text)) ?? false;
    expect(['दिल्ली में रहते हैं', 'दादी को दिल की बीमारी है', 'dil ki bimari'].map(reads)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it.each([
    ['woh shaam 6 baje jaati hain, time flexible hai', true],
    ['unka time badal sakta hai', true],
    ['kisi bhi time ja sakti hain', true],
    ['वह कभी भी जा सकती हैं', true],
    ['समय बदल सकता है', true],
    ['mausam badal gaya, woh shaam 6 baje jaati hain', false],
    ['school bus subah 7:15 pe', false],
  ])('reads "%s" as flexible: %s', (text, flexible) => {
    expect(FLEXIBLE_WORDS.test(foldForMatch(text))).toBe(flexible);
  });

  it('keeps window-seal and budget words inside their vocabularies', () => {
    expect(SEAL_WORDS.map(([, seal]) => seal)).toEqual(['leaky', 'well-sealed']);
    expect(BUDGET_WORDS.every(([, budget]) => schemas.BUDGETS.includes(budget))).toBe(true);
    expect(AGE_BAND_UPPER.map(([, band]) => band)).toEqual(schemas.AGE_BANDS.slice(0, -1));
  });

  it.each([
    ['dadi', '61-plus'],
    ['nani ji', '61-plus'],
    ['दादी', '61-plus'],
    ['grandfather', '61-plus'],
    ['baby', 'under-1'],
    ['beta', '6-10'],
    ['बच्चे', '6-10'],
    ['papa', '16-60'],
    ['mujhe', '16-60'],
  ])('reads the kinship word %j as %s', (word, band) => {
    expect(KIN_WORDS.find((entry) => entry.pattern.test(foldForMatch(word)))?.ageBand).toBe(band);
  });

  const phrases: readonly (readonly [Lexicon<string>, string, string])[] = [
    [FUEL_WORDS, 'chulha pe khana', 'biomass'],
    [FUEL_WORDS, 'gas cylinder', 'lpg'],
    [HABIT_WORDS, 'kachhua coil', 'mosquito-coil'],
    [HABIT_WORDS, 'angithi', 'coal-angithi'],
    [HABIT_WORDS, 'अगरबत्ती', 'incense'],
    [MODE_WORDS, 'school bus', 'school-bus'],
    [MODE_WORDS, 'metro se', 'metro'],
    [ROUTINE_WORDS, 'sabzi lene', 'errand'],
    [ROUTINE_WORDS, 'सैर पर', 'walk'],
  ];
  it.each(phrases)('maps %j to %s', (table, phrase, value) => {
    expect(table.find(([pattern]) => pattern.test(foldForMatch(phrase)))?.[1]).toBe(value);
  });
});
