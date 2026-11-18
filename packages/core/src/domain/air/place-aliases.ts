/**
 * Old city names and the current ones the geocoder knows.
 *
 * Responsibility: the open geocoder matches name prefixes only, so "Gurgaon" never reaches
 * Gurugram, "Bombay" lands on Dharavi and "Bangalore" returns nothing (probed 2026-11-19). The
 * server and the form run a typed query through `resolvePlaceAlias` before searching.
 * Boundary: a table and one pure function; the place chooser is the web's job.
 */
import { foldForMatch } from '../../security/normalise.js';

/** Old or colloquial single-word names, folded, to the current name. The first six were probed. */
export const PLACE_ALIASES: Readonly<Record<string, string>> = {
  gurgaon: 'Gurugram',
  bombay: 'Mumbai',
  bangalore: 'Bengaluru',
  calcutta: 'Kolkata',
  madras: 'Chennai',
  allahabad: 'Prayagraj',
  poona: 'Pune',
  baroda: 'Vadodara',
  benares: 'Varanasi',
  banaras: 'Varanasi',
  trivandrum: 'Thiruvananthapuram',
  cochin: 'Kochi',
  mysore: 'Mysuru',
  mangalore: 'Mangaluru',
  vizag: 'Visakhapatnam',
  pondicherry: 'Puducherry',
  simla: 'Shimla',
  calicut: 'Kozhikode',
  gauhati: 'Guwahati',
};

const WORD_OR_SEPARATOR = /([\s,]+)/;

/**
 * Replaces old city names in a place query with the current ones, word by word.
 * @example
 * resolvePlaceAlias('Gurgaon sector 10'); // 'Gurugram sector 10'
 * resolvePlaceAlias('Dwarka, Delhi'); // 'Dwarka, Delhi'
 */
export function resolvePlaceAlias(query: string): string {
  return query
    .split(WORD_OR_SEPARATOR)
    .map((part) => {
      const key = foldForMatch(part);
      // Own keys only: a typed "constructor" must not read the object prototype.
      return Object.hasOwn(PLACE_ALIASES, key) ? (PLACE_ALIASES[key] ?? part) : part;
    })
    .join('');
}
