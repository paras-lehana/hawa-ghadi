/**
 * Sources register, part: emissions and assumptions.
 *
 * Responsibility: emission factors, grid and fuel sources, prices, and the one row that is our own assumption, one row per source with its evidence grade (A official or
 * peer-reviewed, B institutional, C secondary, D our own assumption). Boundary: data only;
 * `sources.ts` joins the parts and owns the lookup.
 */
import { type Source, row } from './source-types.js';

export const SOURCES_EMISSIONS: readonly Source[] = [
  row(
    'berkeley-earth',
    'B',
    'Berkeley Earth',
    2015,
    'Air pollution and cigarette equivalence (22 ug/m3 for 24 h = one cigarette, rough)',
    'https://berkeleyearth.org/air-pollution-and-cigarette-equivalence/',
  ),
  row(
    'teri-arai',
    'B',
    'TERI and ARAI',
    2018,
    'Emission inventory of India: transport, residential, refuse burning',
    'https://www.teriin.org/sites/default/files/files/ap-Chapter6.pdf',
  ),
  row(
    'goel-guttikunda',
    'A',
    'Goel and Guttikunda, Atmos. Environ.',
    2015,
    'On-road vehicle exhaust emissions in Delhi, 1990-2030',
    'https://urbanemissions.info/wp-content/uploads/docs/2015-01-AE-Delhi-Vehicle-Emissions-1990-2030.pdf',
  ),
  row(
    'india-ghgp',
    'B',
    'India GHG Program',
    2015,
    'India-specific road transport emission factors',
    'https://indiaghgp.org/sites/default/files/Road%20Transport%20Technical%20Paper.pdf',
  ),
  row(
    'cea-grid',
    'A',
    'CEA',
    2026,
    'CO₂ Baseline Database for the Indian Power Sector, v22.0 (0.675 kg/kWh)',
    'https://cea.nic.in/api/cdm-report-version/view-pdf/en/82',
  ),
  row(
    'icct-true',
    'B',
    'ICCT / TRUE',
    2024,
    'Real-world exhaust emissions in Delhi and Gurugram (BS-VI CNG NOx)',
    'https://theicct.org/',
  ),
  row(
    'uba-emep',
    'A',
    'UBA / EMEP-EEA',
    2025,
    'Tyre and brake wear PM2.5 factors',
    'https://iir.umweltbundesamt.de/2025/sector/energy/fuel_combustion/transport/road_transport/abrasive_emissions_from_road_vehicles/tyre_and_brake_wear',
  ),
  row(
    'iitk-2016',
    'B',
    'IIT Kanpur',
    2016,
    'Delhi air pollution study: road dust and source shares',
    'https://sustainabledevelopment.in/wp-content/uploads/2020/07/presentation-mukesh-iitk-lecture-CII-Delhi.pdf',
  ),
  row(
    'un-habitat-delhi',
    'B',
    'UN-Habitat / RITES',
    2013,
    'Delhi case study: trip lengths and vehicle occupancy',
    'https://unhabitat.org/sites/default/files/2013/06/GRHS.2013.Case_.Study_.Delhi_.India_.pdf',
  ),
  row(
    'ipcc-2006',
    'A',
    'IPCC',
    2006,
    'Guidelines for national greenhouse gas inventories: default CO₂ factors',
    'https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html',
  ),
  row(
    'pervez-2019',
    'A',
    'Pervez et al., Sci. Total Environ.',
    2019,
    'Household solid fuel burning emission characterization in India',
    'https://www.pubmed.gov/30447588/',
  ),
  row(
    'prices-2026',
    'C',
    'Daily price reports',
    2026,
    'Delhi petrol, CNG, LPG, metro and auto fares, 2026',
    'https://www.businesstoday.in/',
  ),
  row(
    'assumption',
    'D',
    'Hawa Ghadi',
    2026,
    'Our assumption, with the reason stated beside the number',
    'https://github.com/paras-lehana/hawa-ghadi',
  ),
];
