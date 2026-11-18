/**
 * The sources register: every publication a number in Hawa Ghadi comes from.
 *
 * Responsibility: one row per source with its evidence grade, so a "Why this?" trace id, the
 * About page and the tests all resolve the same ids. Grades: A official or peer-reviewed, B
 * institutional, C secondary, D our own assumption (the row says why). Boundary: data only;
 * accessed 2026-11-19, the figures themselves live in the neighbouring tables.
 */
import type { Grade } from '../schemas/common.js';

export interface Source {
  readonly id: string;
  readonly title: string;
  readonly publisher: string;
  readonly year: number;
  readonly url: string;
  readonly grade: Grade;
}

const row = (id: string, grade: Grade, publisher: string, year: number, title: string, url: string): Source => ({
  id,
  grade,
  publisher,
  year,
  title,
  url,
});

export const SOURCES: readonly Source[] = [
  row('openmeteo-aq', 'B', 'Open-Meteo', 2026, 'Air Quality API documentation (CAMS global forecast)', 'https://open-meteo.com/en/docs/air-quality-api'),
  row('openmeteo-geo', 'B', 'Open-Meteo', 2026, 'Geocoding API documentation (GeoNames)', 'https://open-meteo.com/en/docs/geocoding-api'),
  row('cams-licence', 'A', 'ECMWF', 2026, 'Copernicus Atmosphere Monitoring Service data licence', 'https://apps.ecmwf.int/datasets/licences/cams'),
  row('cpcb-naqi', 'A', 'CPCB', 2014, 'National Air Quality Index (breakpoints, categories, health statements)', 'https://web.archive.org/web/2019/http://www.indiaenvironmentportal.org.in/files/file/Air%20Quality%20Index.pdf'),
  row('cpcb-bulletin', 'A', 'CPCB', 2020, 'Daily AQI bulletin, 4 PM (category legend)', 'https://cpcb.nic.in/upload/Downloads/AQI_Bulletin_20201109.pdf'),
  row('laqi-colours', 'B', 'Google Maps Platform', 2026, 'Air Quality API: local AQI colours for the CPCB scale', 'https://developers.google.com/maps/documentation/air-quality/laqis'),
  row('caqm-grap', 'A', 'CAQM', 2026, 'Graded Response Action Plan for the NCR, revision 29.09.2026', 'https://caqm.nic.in/'),
  row('caqm-orders', 'A', 'CAQM', 2026, 'GRAP orders of 21.10, 02.11, 06.11 and 17.11.2026', 'https://caqm.nic.in/'),
  row('cams-bias', 'B', 'CREA', 2025, 'Monthly ambient air quality snapshot for India, November 2025 (model against stations)', 'https://energyandcleanair.org/wp/wp-content/uploads/2025/12/Monthly-ambient-air-quality-snapshot-for-India-November-2025.pdf'),
  row('gani-2019', 'A', 'Gani et al., Atmos. Chem. Phys.', 2019, 'Delhi submicron PM: diurnal cycle and winter inversions', 'https://acp.copernicus.org/articles/19/6843/2019/'),
  row('epa-efh', 'A', 'US EPA', 2011, 'Exposure Factors Handbook, chapter 6: inhalation rates', 'https://www.epa.gov/sites/production/files/2015-09/documents/efh-chapter06.pdf'),
  row('goel-2015', 'A', 'Goel et al., Atmos. Environ.', 2015, 'On-road PM2.5 exposure in multiple transport microenvironments in Delhi', 'https://urbanemissions.info/wp-content/uploads/docs/2015-12-AE-Delhi-On-Road-Exposures.pdf'),
  row('apte-2011', 'A', 'Apte et al., Atmos. Environ.', 2011, 'Fine particles in auto-rickshaws in New Delhi', 'https://doi.org/10.1016/j.atmosenv.2011.05.028'),
  row('liao-2019', 'A', 'Liao et al., IJERPH', 2019, 'Modelled impact of an indoor air filter in an urban Delhi household', 'https://www.mdpi.com/1660-4601/16/8/1391'),
  row('vyas-2016', 'A', 'Vyas, Srivastav and Spears, PLoS ONE', 2016, 'An experiment with air purifiers in Delhi during winter 2015-2016', 'https://doi.org/10.1371/journal.pone.0167999'),
  row('epic-delhi-homes', 'B', 'EPIC India', 2021, 'Delhi homes record poor indoor air quality', 'https://epic.uchicago.edu/news/delhi-homes-record-poor-indoor-air-quality-low-willingness-for-demanding-clean-air/'),
  row('chen-2015', 'A', 'Chen et al., JACC', 2015, 'Randomised trial of air purifiers: indoor particles of outdoor origin', 'https://doi.org/10.1016/j.jacc.2015.03.553'),
  row('cheek-2021', 'A', 'Cheek et al., Sci. Total Environ.', 2021, 'Portable air purification: impacts on air quality and health', 'https://doi.org/10.1016/j.scitotenv.2020.142585'),
  row('aham', 'B', 'AHAM', 2025, 'Air cleaner performance and equivalent air changes per hour', 'https://ahamverifide.org/wp-content/uploads/2020/06/Air-Cleaner-Performance-FAQs.pdf'),
  row('epa-air-cleaners', 'A', 'US EPA', 2018, 'Guide to Air Cleaners in the Home', 'https://www.epa.gov/sites/default/files/2018-07/documents/guide_to_air_cleaners_in_the_home_2nd_edition.pdf'),
  row('holder-2022', 'A', 'Holder et al., Indoor Air', 2022, 'Impact of DIY air cleaner design on simulated wildfire smoke', 'https://doi.org/10.1111/ina.13163'),
  row('cherrie-2018', 'A', 'Cherrie et al., Occup. Environ. Med.', 2018, 'Effectiveness of face masks used by Beijing residents', 'https://doi.org/10.1136/oemed-2017-104765'),
  row('shakya-2017', 'A', 'Shakya et al., J. Expo. Sci. Environ. Epidemiol.', 2017, 'Efficacy of cloth facemasks against particulate matter', 'https://doi.org/10.1038/jes.2016.42'),
  row('ncdc-advisory', 'A', 'MoHFW / NCDC', 2024, 'Health advisory on air pollution (airing 12:00-16:00, masks, sensitive groups)', 'https://ncdc.mohfw.gov.in/uploads/pdf/Air%20Pollution%20advisory%20and%20letter%20by%20Sec%20Health-2024.pdf'),
  row('niosh-children', 'A', 'CDC-NIOSH / US EPA', 2025, 'Respirators and children: no masks under 2, fit for older children', 'https://www.cdc.gov/niosh/bulletin/2025/wildfire-smoke.html'),
  row('jetter-2002', 'A', 'Jetter et al., Sci. Total Environ.', 2002, 'Characterization of emissions from burning incense', 'https://doi.org/10.1016/S0048-9697(02)00043-8'),
  row('liu-2003', 'A', 'Liu et al., Environ. Health Perspect.', 2003, 'Mosquito coil emissions and health implications', 'https://doi.org/10.1289/ehp.6286'),
  row('chen-2018', 'A', 'Chen, Zhao and Zhao, Environ. Sci. Technol.', 2018, 'Emission rates from residential cooking', 'https://doi.org/10.1021/acs.est.7b05600'),
  row('balakrishnan-2013', 'A', 'Balakrishnan et al., Environ. Health', 2013, 'Household PM2.5 from solid cookfuel use in India', 'https://doi.org/10.1186/1476-069X-12-77'),
  row('who-indoor-co', 'A', 'WHO', 2010, 'Guidelines for indoor air quality: carbon monoxide', 'https://www.ncbi.nlm.nih.gov/books/NBK138710/'),
  row('berkeley-earth', 'B', 'Berkeley Earth', 2015, 'Air pollution and cigarette equivalence (22 ug/m3 for 24 h = one cigarette, rough)', 'https://berkeleyearth.org/air-pollution-and-cigarette-equivalence/'),
  row('teri-arai', 'B', 'TERI and ARAI', 2018, 'Emission inventory of India: transport, residential, refuse burning', 'https://www.teriin.org/sites/default/files/files/ap-Chapter6.pdf'),
  row('goel-guttikunda', 'A', 'Goel and Guttikunda, Atmos. Environ.', 2015, 'On-road vehicle exhaust emissions in Delhi, 1990-2030', 'https://urbanemissions.info/wp-content/uploads/docs/2015-01-AE-Delhi-Vehicle-Emissions-1990-2030.pdf'),
  row('india-ghgp', 'B', 'India GHG Program', 2015, 'India-specific road transport emission factors', 'https://indiaghgp.org/sites/default/files/Road%20Transport%20Technical%20Paper.pdf'),
  row('cea-grid', 'A', 'CEA', 2026, 'CO2 Baseline Database for the Indian Power Sector, v22.0 (0.675 kg/kWh)', 'https://cea.nic.in/api/cdm-report-version/view-pdf/en/82'),
  row('icct-true', 'B', 'ICCT / TRUE', 2024, 'Real-world exhaust emissions in Delhi and Gurugram (BS-VI CNG NOx)', 'https://theicct.org/'),
  row('uba-emep', 'A', 'UBA / EMEP-EEA', 2025, 'Tyre and brake wear PM2.5 factors', 'https://iir.umweltbundesamt.de/2025/sector/energy/fuel_combustion/transport/road_transport/abrasive_emissions_from_road_vehicles/tyre_and_brake_wear'),
  row('iitk-2016', 'B', 'IIT Kanpur', 2016, 'Delhi air pollution study: road dust and source shares', 'https://sustainabledevelopment.in/wp-content/uploads/2020/07/presentation-mukesh-iitk-lecture-CII-Delhi.pdf'),
  row('un-habitat-delhi', 'B', 'UN-Habitat / RITES', 2013, 'Delhi case study: trip lengths and vehicle occupancy', 'https://unhabitat.org/sites/default/files/2013/06/GRHS.2013.Case_.Study_.Delhi_.India_.pdf'),
  row('ipcc-2006', 'A', 'IPCC', 2006, 'Guidelines for national greenhouse gas inventories: default CO2 factors', 'https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html'),
  row('pervez-2019', 'A', 'Pervez et al., Sci. Total Environ.', 2019, 'Household solid fuel burning emission characterization in India', 'https://www.pubmed.gov/30447588/'),
  row('prices-2026', 'C', 'Daily price reports', 2026, 'Delhi petrol, CNG, LPG, metro and auto fares, 2026', 'https://www.businesstoday.in/'),
  row('assumption', 'D', 'Hawa Ghadi', 2026, 'Our assumption, with the reason stated beside the number', 'https://github.com/paras-lehana/hawa-ghadi'),
];

/** Lookup by id for the About page and the tests. */
export const SOURCE_IDS: ReadonlySet<string> = new Set(SOURCES.map((source) => source.id));
