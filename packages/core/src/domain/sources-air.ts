/**
 * Sources register, part: air data and standards.
 *
 * Responsibility: where the air numbers and the Indian index, colours and GRAP stages come from, one row per source with its evidence grade (A official or
 * peer-reviewed, B institutional, C secondary, D our own assumption). Boundary: data only;
 * `sources.ts` joins the parts and owns the lookup.
 */
import { type Source, row } from './source-types.js';

export const SOURCES_AIR: readonly Source[] = [
  row(
    'openmeteo-aq',
    'B',
    'Open-Meteo',
    2026,
    'Air Quality API documentation (CAMS global forecast)',
    'https://open-meteo.com/en/docs/air-quality-api',
  ),
  row(
    'openmeteo-geo',
    'B',
    'Open-Meteo',
    2026,
    'Geocoding API documentation (GeoNames)',
    'https://open-meteo.com/en/docs/geocoding-api',
  ),
  row(
    'cams-licence',
    'A',
    'ECMWF',
    2026,
    'Copernicus Atmosphere Monitoring Service data licence',
    'https://apps.ecmwf.int/datasets/licences/cams',
  ),
  row(
    'cpcb-naqi',
    'A',
    'CPCB',
    2014,
    'National Air Quality Index (breakpoints, categories, health statements)',
    'https://web.archive.org/web/2019/http://www.indiaenvironmentportal.org.in/files/file/Air%20Quality%20Index.pdf',
  ),
  row(
    'cpcb-bulletin',
    'A',
    'CPCB',
    2020,
    'Daily AQI bulletin, 4 PM (category legend)',
    'https://cpcb.nic.in/upload/Downloads/AQI_Bulletin_20201109.pdf',
  ),
  row(
    'laqi-colours',
    'B',
    'Google Maps Platform',
    2026,
    'Air Quality API: local AQI colours for the CPCB scale',
    'https://developers.google.com/maps/documentation/air-quality/laqis',
  ),
  row(
    'caqm-grap',
    'A',
    'CAQM',
    2026,
    'Graded Response Action Plan for the NCR, revision 29.09.2026',
    'https://caqm.nic.in/',
  ),
  row(
    'caqm-orders',
    'A',
    'CAQM',
    2026,
    'GRAP orders of 21.10, 02.11, 06.11 and 17.11.2026',
    'https://caqm.nic.in/',
  ),
  row(
    'cams-bias',
    'B',
    'CREA',
    2025,
    'Monthly ambient air quality snapshot for India, November 2025 (model against stations)',
    'https://energyandcleanair.org/wp/wp-content/uploads/2025/12/Monthly-ambient-air-quality-snapshot-for-India-November-2025.pdf',
  ),
];
