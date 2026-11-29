/**
 * The review card's quote labels: core's field names (place, person:<label>, routine:<label>,
 * home.<field>) read the way the form says them, the value in plain words, and anything the lists
 * do not know shown as written rather than dropped.
 */
import { describe, expect, it } from 'vitest';
import { quoteLabel } from '../../lib/quote-labels';

describe('quoteLabel', () => {
  it.each([
    // The three the card used to show as raw keys.
    ['place', 'Dwarka', 'Place'],
    ['person:Dadi', '61-plus', 'Dadi, age 61+'],
    ['routine:Dadi walk', '18:00', 'Dadi walk, 18:00'],
    // The guard matches names ignoring case and punctuation, so these reach the card too.
    ['Person: Beta', '6-10', 'Beta, age 6–10'],
    ['person:Dadi', '61-plus, asthma', 'Dadi, age 61+, Asthma'],
    // The offline reader files an outing's kind, which the line above already names.
    ['routine:Walk', 'walk', 'Walk'],
    ['home.cooking', 'lpg', 'Cooking fuel, LPG cylinder'],
    ['home.windowseal', 'leaky', 'Windows and doors, Leaky (gaps, old frames)'],
    ['home.purifier', 'true', 'Air purifier, yes'],
    ['home.purifier', 'false', 'Air purifier, no'],
    ['home.budget', 'under-10000', 'What you can spend on cleaner air, Up to ₹10,000'],
    ['home.habits', 'incense, mosquito-coil', 'Smoke at home, Incense or agarbatti, Mosquito coil'],
    // Values and fields outside the lists, prototype names included, are shown as written.
    ['person:दादी', 'constructor', 'दादी, constructor'],
    ['people', 'Dadi, asthma', 'people, Dadi, asthma'],
    ['home.garden', 'yes', 'home.garden, yes'],
    ['person:', '61-plus', 'person:, 61-plus'],
  ])('labels %s with %s as "%s"', (field, value, label) => {
    expect(quoteLabel({ field, value, quote: 'the family’s own words' })).toBe(label);
  });
});
