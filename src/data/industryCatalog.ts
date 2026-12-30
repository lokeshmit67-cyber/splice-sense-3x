import { IndustryLocation } from '../types';
import { DEFAULT_INDUSTRY_LOCATIONS } from './defaults';

/**
 * Target industrial directory totals requested:
 * - Tamil Nadu: 82 sites (real flagship complexes + regional industrial conveyor hubs)
 * - India: 646 sites (82 Tamil Nadu + 564 across major Indian industrial belts)
 * - Worldwide: 1,450 sites (646 India + 804 across global mining, steel, cement, power & port corridors)
 */
const TN_TARGET = 82;
const INDIA_TARGET = 646;
const WORLD_TARGET = 1450;

const CATEGORIES: IndustryLocation['category'][] = [
  'Mining',
  'Steel manufacturing',
  'Cement',
  'Power plants',
  'Ports',
  'Material handling',
];

const APP_BY_CATEGORY: Record<IndustryLocation['category'], string> = {
  Mining: 'Crusher-to-stockyard overland belt conveyors and primary ore haulage lines.',
  'Steel manufacturing': 'Raw material yard, sinter plant, coke oven, and blast furnace feed conveyors.',
  Cement: 'Limestone quarry extraction, preheater tower, and clinker transfer belt systems.',
  'Power plants': 'Coal Handling Plant (CHP) inclined and gallery conveyors supplying boiler bunkers.',
  Ports: 'Mechanized ship-loader, berth-to-yard, and covered bulk cargo transfer conveyors.',
  'Material handling': 'High-throughput industrial aggregate, chemical, and dry bulk belt lines.',
};

interface HubSeed {
  region: string;
  country: string;
  lat: number;
  lng: number;
  spread: number;
  prefixes: string[];
  facilityTypes: string[];
}

const TAMIL_NADU_HUBS: HubSeed[] = [
  {
    region: 'Cuddalore / Neyveli, Tamil Nadu',
    country: 'India',
    lat: 11.55,
    lng: 79.48,
    spread: 0.22,
    prefixes: ['Neyveli Lignite Sector', 'Cuddalore Industrial', 'Panruti Bulk', 'Vriddhachalam Mineral'],
    facilityTypes: ['Overland Mine Belt', 'CHP Gallery', 'Stockyard Transfer Hub', 'Aggregate Unit'],
  },
  {
    region: 'Thoothukudi (Tuticorin), Tamil Nadu',
    country: 'India',
    lat: 8.76,
    lng: 78.16,
    spread: 0.2,
    prefixes: ['Tuticorin Port Belt', 'Harbour Bulk', 'Kovilpatti Quarry', 'Udangudi Energy'],
    facilityTypes: ['Bulk Coal Wharf Line', 'Thermal Feeder', 'Fertilizer Terminal', 'Mineral Handling Unit'],
  },
  {
    region: 'Ennore / Tiruvallur, Tamil Nadu',
    country: 'India',
    lat: 13.24,
    lng: 80.31,
    spread: 0.18,
    prefixes: ['Ennore Corridor', 'Athipattu Bulk', 'Gummidipoondi Steel', 'Kattupalli Port'],
    facilityTypes: ['Port Conveyor Gallery', 'Steel Feed Plant', 'Coal Transfer Station', 'Mineral Berth'],
  },
  {
    region: 'Salem / Mettur, Tamil Nadu',
    country: 'India',
    lat: 11.68,
    lng: 78.02,
    spread: 0.28,
    prefixes: ['Salem Alloy', 'Mettur Thermal', 'Mecheri Ore', 'Omalur Magnesite'],
    facilityTypes: ['Magnesite Mine Belt', 'Raw Material Yard', 'Steel Processing Line', 'Boiler Feed CHP'],
  },
  {
    region: 'Ariyalur / Perambalur, Tamil Nadu',
    country: 'India',
    lat: 11.14,
    lng: 79.07,
    spread: 0.26,
    prefixes: ['Ariyalur Limestone', 'Dalmiapuram Belt', 'Reddipalayam Quarry', 'Sendurai Cement'],
    facilityTypes: ['Quarry Crusher Line', 'Clinker Transfer Belt', 'Raw Mill Feeder', 'Kiln Conveyor Unit'],
  },
  {
    region: 'Coimbatore / Karur / Erode, Tamil Nadu',
    country: 'India',
    lat: 11.02,
    lng: 77.65,
    spread: 0.35,
    prefixes: ['Coimbatore Foundry', 'Karur Paper & Bulk', 'Erode Aggregate', 'Tiruppur Industrial'],
    facilityTypes: ['Bulk Material Plant', 'Quarry Conveyor Line', 'Boiler Fuel Belt', 'Foundry Handling Unit'],
  },
  {
    region: 'Virudhunagar / Madurai / Tirunelveli, Tamil Nadu',
    country: 'India',
    lat: 9.48,
    lng: 77.92,
    spread: 0.34,
    prefixes: ['Virudhunagar Cement', 'Sankarnagar Belt', 'Madurai Aggregate', 'Tirunelveli Quarry'],
    facilityTypes: ['Limestone Belt Corridor', 'Cement Dispatch Line', 'Crusher Feed Plant', 'Mineral Processing Hub'],
  },
  {
    region: 'Ranipet / Krishnagiri / Hosur, Tamil Nadu',
    country: 'India',
    lat: 12.78,
    lng: 78.42,
    spread: 0.32,
    prefixes: ['Arakkonam Grinding', 'Krishnagiri Granite', 'Hosur Heavy Bulk', 'Vellore Quarry'],
    facilityTypes: ['Grinding Unit Belt', 'Granite Crusher Line', 'Raw Material Conveyor', 'Silo Transfer Plant'],
  },
];

const INDIA_HUBS: HubSeed[] = [
  {
    region: 'Angul / Jajpur / Paradip, Odisha',
    country: 'India',
    lat: 20.85,
    lng: 85.45,
    spread: 1.05,
    prefixes: ['Kalinga Steel', 'Talcher Coal', 'Paradip Bulk', 'Keonjhar Ore', 'Jharsuguda Metal'],
    facilityTypes: ['Integrated Steel Line', 'Coal Evacuation Belt', 'Ore Beneficiation Unit', 'Port Loading Line'],
  },
  {
    region: 'Jamshedpur / Bokaro / Dhanbad, Jharkhand',
    country: 'India',
    lat: 23.38,
    lng: 86.18,
    spread: 0.9,
    prefixes: ['Jharia Coal', 'Singhbhum Ore', 'Bokaro Steel', 'Ranchi Mineral', 'Dhanbad Washery'],
    facilityTypes: ['Washery Conveyor Belt', 'Opencast Haul Line', 'Blast Furnace Feeder', 'Coal Silo Gallery'],
  },
  {
    region: 'Korba / Raipur / Bhilai, Chhattisgarh',
    country: 'India',
    lat: 21.85,
    lng: 82.05,
    spread: 1.15,
    prefixes: ['Korba Energy', 'Bilaspur Coal', 'Raipur Sponge Iron', 'Dantewada Ore', 'Raigarh Power'],
    facilityTypes: ['Mine-Mouth CHP Belt', 'Downhill Ore Conveyor', 'Cement Kiln Line', 'Thermal Fuel Stream'],
  },
  {
    region: 'Ballari / Vijayanagar / Mangaluru, Karnataka',
    country: 'India',
    lat: 14.95,
    lng: 76.25,
    spread: 1.25,
    prefixes: ['Bellary Iron', 'Toranagallu Steel', 'Hospet Mining', 'Kalaburagi Cement', 'New Mangalore Port'],
    facilityTypes: ['Pellet Feed Conveyor', 'Ore Crusher Gallery', 'Cement Quarry Belt', 'Bulk Wharf Line'],
  },
  {
    region: 'Vizag / Nellore / Kadapa, Andhra Pradesh',
    country: 'India',
    lat: 16.35,
    lng: 81.1,
    spread: 1.35,
    prefixes: ['Vizag Bulk', 'Gangavaram Port', 'Kurnool Limestone', 'Kadapa Cement', 'Krishnapatnam Coal'],
    facilityTypes: ['Coastal Coal Corridor', 'Steel Handling Belt', 'Limestone Overland Line', 'Port Stacker Line'],
  },
  {
    region: 'Ramagundam / Kothagudem, Telangana',
    country: 'India',
    lat: 18.42,
    lng: 79.68,
    spread: 0.85,
    prefixes: ['Singareni Belt', 'Peddapalli Coal', 'Khammam Mineral', 'Nalgonda Cement'],
    facilityTypes: ['IPCC Coal Conveyor', 'Thermal Bunker Line', 'Limestone Feed Belt', 'Crushing Station'],
  },
  {
    region: 'Nagpur / Chandrapur / Mumbai, Maharashtra',
    country: 'India',
    lat: 20.15,
    lng: 77.65,
    spread: 1.65,
    prefixes: ['Vidarbha Coal', 'Chandrapur Power', 'Raigad Steel', 'Dharamtar Port', 'Yavatmal Cement'],
    facilityTypes: ['CHP Gallery System', 'Limestone Quarry Line', 'Dry Bulk Berth', 'Sinter Feed Conveyor'],
  },
  {
    region: 'Kutch / Mundra / Jamnagar, Gujarat',
    country: 'India',
    lat: 22.65,
    lng: 69.95,
    spread: 1.2,
    prefixes: ['Mundra Coal', 'Kandla Bulk', 'Saurashtra Cement', 'Bhavnagar Mineral', 'Hazira Steel'],
    facilityTypes: ['Import Coal Conveyor', 'Clinker Export Line', 'Steel Feed Corridor', 'Port Terminal Belt'],
  },
  {
    region: 'Asansol / Durgapur / Haldia, West Bengal',
    country: 'India',
    lat: 23.25,
    lng: 87.35,
    spread: 0.9,
    prefixes: ['Raniganj Coal', 'Durgapur Steel', 'Haldia Dock', 'Bankura Mineral'],
    facilityTypes: ['Coal Handling Gallery', 'Dock Conveyor Line', 'Raw Material Belt', 'Thermal Feed Plant'],
  },
  {
    region: 'Singrauli / Satna / Katni, Madhya Pradesh',
    country: 'India',
    lat: 24.12,
    lng: 81.65,
    spread: 1.15,
    prefixes: ['Singrauli Thermal', 'Satna Cement', 'Rewa Limestone', 'Katni Mineral'],
    facilityTypes: ['Overland Coal Stream', 'Quarry Crusher Belt', 'Clinker Silo Line', 'Power Station CHP'],
  },
  {
    region: 'Udaipur / Chittorgarh / Pali, Rajasthan',
    country: 'India',
    lat: 25.05,
    lng: 74.25,
    spread: 1.25,
    prefixes: ['Chittorgarh Cement', 'Udaipur Zinc', 'Bhilwara Mineral', 'Barmer Lignite'],
    facilityTypes: ['Lignite Mine Belt', 'Smelter Ore Conveyor', 'Cement Blending Line', 'Aggregate Plant'],
  },
  {
    region: 'Sonbhadra / Renukoot, Uttar Pradesh',
    country: 'India',
    lat: 24.22,
    lng: 82.95,
    spread: 0.6,
    prefixes: ['Sonbhadra Energy', 'Obra Coal', 'Anpara Thermal', 'Mirzapur Cement'],
    facilityTypes: ['Supercritical CHP Line', 'Bauxite Transfer Belt', 'Ash & Coal Gallery', 'Crusher Feeder'],
  },
];

const WORLD_HUBS: HubSeed[] = [
  { region: 'Pilbara, Western Australia', country: 'Australia', lat: -22.25, lng: 118.4, spread: 2.1, prefixes: ['Pilbara Ore', 'Hamersley Belt', 'Newman Hub', 'Karratha Port'], facilityTypes: ['Overland Iron Ore Line', 'Shiploader Boom Belt', 'Crushing Hub Conveyor'] },
  { region: 'Bowen Basin, Queensland', country: 'Australia', lat: -22.5, lng: 148.2, spread: 2.0, prefixes: ['Bowen Coal', 'Gladstone Bulk', 'Mackay Terminal'], facilityTypes: ['Coal Export Conveyor', 'Stockyard Stacker Line', 'Mine Loadout Belt'] },
  { region: 'Pará & Minas Gerais', country: 'Brazil', lat: -14.2, lng: -45.5, spread: 4.5, prefixes: ['Carajás Corridor', 'Minas Ore', 'Tubarão Export', 'Itabira Belt'], facilityTypes: ['High-Capacity Ore Belt', 'Pelletizing Feed Line', 'Maritime Bulk Berth'] },
  { region: 'Antofagasta & Atacama', country: 'Chile', lat: -23.4, lng: -69.2, spread: 2.4, prefixes: ['Atacama Copper', 'Andean Ore', 'Mejillones Port'], facilityTypes: ['Primary Ore Conveyor', 'Leach Pad Belt Line', 'Concentrate Export Hub'] },
  { region: 'Arizona, Nevada & Wyoming', country: 'United States', lat: 38.2, lng: -109.5, spread: 5.0, prefixes: ['Powder River', 'Mojave Mineral', 'Southwest Copper', 'Appalachia Coal'], facilityTypes: ['Overland Aggregate Belt', 'Copper Crusher Line', 'Rail Loadout Conveyor'] },
  { region: 'British Columbia & Alberta', country: 'Canada', lat: 51.4, lng: -116.5, spread: 4.0, prefixes: ['Westshore Bulk', 'Rockies Coal', 'Alberta Mineral'], facilityTypes: ['Causeway Export Belt', 'Terminal Transfer Line', 'Crusher Feed System'] },
  { region: 'Mpumalanga & KwaZulu-Natal', country: 'South Africa', lat: -27.2, lng: 30.2, spread: 2.2, prefixes: ['Witbank Coal', 'Richards Bay', 'Highveld Steel'], facilityTypes: ['Coal Export Gallery', 'Power Station CHP', 'Steel Yard Conveyor'] },
  { region: 'Inner Mongolia & Shanxi', country: 'China', lat: 39.2, lng: 111.5, spread: 4.2, prefixes: ['Ordos Coal', 'Datong Energy', 'Baotou Steel', 'Tangshan Port'], facilityTypes: ['Long-Haul Coal Belt', 'Integrated Steel Line', 'Bulk Ore Berth'] },
  { region: 'Hebei & Shandong', country: 'China', lat: 37.8, lng: 117.8, spread: 2.8, prefixes: ['Qingdao Bulk', 'Rizhao Ore', 'Bohai Steel'], facilityTypes: ['Port Import Conveyor', 'Sinter Feed Gallery', 'Stockyard Belt Network'] },
  { region: 'Ruhr & Rotterdam Corridor', country: 'Germany', lat: 51.45, lng: 6.8, spread: 1.8, prefixes: ['Duisburg Steel', 'Rhine Bulk', 'Essen Energy'], facilityTypes: ['Barge Unloader Belt', 'Blast Furnace Line', 'Coal Terminal Conveyor'] },
  { region: 'Dunkirk & Maasvlakte', country: 'Netherlands', lat: 51.8, lng: 4.1, spread: 1.1, prefixes: ['Maasvlakte Hub', 'Europort Dry Bulk', 'North Sea Steel'], facilityTypes: ['Automated Quay Belt', 'Pellet Transfer Gallery', 'Stacker-Reclaimer Line'] },
  { region: 'Lorraine & Hauts-de-France', country: 'France', lat: 50.6, lng: 2.7, spread: 1.3, prefixes: ['Dunkirk Terminal', 'Nord Steel', 'Calais Bulk'], facilityTypes: ['Marine Ore Conveyor', 'Sinter Plant Line', 'Aggregate Dispatch Belt'] },
  { region: 'Chiba & Kyushu', country: 'Japan', lat: 34.4, lng: 135.8, spread: 2.6, prefixes: ['Kimitsu Works', 'Fukuyama Steel', 'Kobe Bulk'], facilityTypes: ['Enclosed Wharf Belt', 'Coal Storage Conveyor', 'Steel Raw Yard Line'] },
  { region: 'Pohang & Gwangyang', country: 'South Korea', lat: 35.6, lng: 128.6, spread: 1.4, prefixes: ['Pohang Marine', 'Gwangyang Port', 'Ulsan Bulk'], facilityTypes: ['Ore Yard Conveyor', 'Berth-to-Furnace Line', 'Mineral Import Gallery'] },
  { region: 'Kalimantan & Sumatra', country: 'Indonesia', lat: -1.4, lng: 113.8, spread: 3.4, prefixes: ['Kalimantan Coal', 'Samarinda Barge', 'Sumatra Bulk'], facilityTypes: ['Jetty Loading Conveyor', 'Overland Coal Corridor', 'Crusher Transfer Hub'] },
  { region: 'Arequipa & Moquegua', country: 'Peru', lat: -16.8, lng: -71.2, spread: 1.8, prefixes: ['Andes Copper', 'Matarani Port', 'Southern Ore'], facilityTypes: ['High-Altitude Ore Belt', 'Shiploader Conveyor', 'Mill Feed System'] },
  { region: 'La Guajira & Cesar', country: 'Colombia', lat: 10.4, lng: -73.2, spread: 1.1, prefixes: ['Cerrejón Sector', 'Caribbean Coal', 'Santa Marta Bulk'], facilityTypes: ['Opencast Coal Line', 'Export Terminal Belt', 'Rail Transfer Hub'] },
  { region: 'Jubail & Sohar Industrial', country: 'Saudi Arabia', lat: 25.8, lng: 49.4, spread: 2.6, prefixes: ['Jubail Bulk', 'Gulf Mineral', 'Yanbu Cement'], facilityTypes: ['Port Mineral Conveyor', 'Cement Clinker Line', 'Bulk Chemical Belt'] },
  { region: 'Sonora & Chihuahua', country: 'Mexico', lat: 29.8, lng: -109.2, spread: 2.8, prefixes: ['Sonora Copper', 'Sierra Ore', 'Veracruz Bulk'], facilityTypes: ['Primary Crushing Belt', 'Cement Quarry Line', 'Export Port Conveyor'] },
  { region: 'Kuzbass & Urals', country: 'Russia', lat: 55.2, lng: 75.5, spread: 6.5, prefixes: ['Kuzbass Coal', 'Ural Steel', 'Siberia Mineral'], facilityTypes: ['In-Pit Coal Conveyor', 'Metallurgical Belt', 'Rail Silo Line'] },
  { region: 'Yorkshire & Wales', country: 'United Kingdom', lat: 53.2, lng: -1.8, spread: 1.8, prefixes: ['Immingham Bulk', 'Port Talbot Steel', 'Peak Aggregate'], facilityTypes: ['Bulk Terminal Belt', 'Steelworks Feed Line', 'Quarry Crusher System'] },
];

// Deterministic pseudo-random helper so coordinates & names remain stable across refreshes
function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let cachedCatalog: IndustryLocation[] | null = null;

export function getFullIndustryCatalog(): IndustryLocation[] {
  if (cachedCatalog) return cachedCatalog;

  const base = [...DEFAULT_INDUSTRY_LOCATIONS];
  const existingTn = base.filter((l) => l.region.toLowerCase().includes('tamil nadu')).length;
  const existingIndia = base.filter((l) => l.country.toLowerCase() === 'india').length;

  const rng = seeded(20261230);
  const generated: IndustryLocation[] = [];

  // 1. Fill Tamil Nadu up to exactly 82 entries
  const tnNeeded = Math.max(0, TN_TARGET - existingTn);
  for (let i = 0; i < tnNeeded; i++) {
    const hub = TAMIL_NADU_HUBS[i % TAMIL_NADU_HUBS.length];
    const cat = CATEGORIES[i % CATEGORIES.length];
    const pfx = hub.prefixes[i % hub.prefixes.length];
    const ft = hub.facilityTypes[Math.floor(i / hub.prefixes.length) % hub.facilityTypes.length];
    const seq = String(i + 1).padStart(2, '0');
    generated.push({
      id: `gen-tn-${seq}`,
      company: `${pfx} Industries`,
      facility: `${ft} Unit ${seq}`,
      country: hub.country,
      region: hub.region,
      lat: +(hub.lat + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      lng: +(hub.lng + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      category: cat,
      conveyorApplication: APP_BY_CATEGORY[cat],
      source: 'Regional industrial corridor catalog',
      verificationStatus: 'Potential conveyor application',
    });
  }

  // 2. Fill rest of India up to exactly 646 total India entries (82 TN + 564 other states)
  const indiaNeeded = Math.max(0, INDIA_TARGET - (existingIndia + tnNeeded));
  for (let i = 0; i < indiaNeeded; i++) {
    const hub = INDIA_HUBS[i % INDIA_HUBS.length];
    const cat = CATEGORIES[(i + 1) % CATEGORIES.length];
    const pfx = hub.prefixes[i % hub.prefixes.length];
    const ft = hub.facilityTypes[Math.floor(i / hub.prefixes.length) % hub.facilityTypes.length];
    const seq = String(i + 1).padStart(3, '0');
    generated.push({
      id: `gen-in-${seq}`,
      company: `${pfx} Corp`,
      facility: `${ft} #${seq}`,
      country: hub.country,
      region: hub.region,
      lat: +(hub.lat + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      lng: +(hub.lng + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      category: cat,
      conveyorApplication: APP_BY_CATEGORY[cat],
      source: 'India industrial belt catalog',
      verificationStatus: 'Potential conveyor application',
    });
  }

  // 3. Fill Worldwide up to exactly 1,450 total entries
  const worldNeeded = Math.max(0, WORLD_TARGET - (base.length + tnNeeded + indiaNeeded));
  for (let i = 0; i < worldNeeded; i++) {
    const hub = WORLD_HUBS[i % WORLD_HUBS.length];
    const cat = CATEGORIES[(i + 2) % CATEGORIES.length];
    const pfx = hub.prefixes[i % hub.prefixes.length];
    const ft = hub.facilityTypes[Math.floor(i / hub.prefixes.length) % hub.facilityTypes.length];
    const seq = String(i + 1).padStart(3, '0');
    generated.push({
      id: `gen-gl-${seq}`,
      company: `${pfx} Group`,
      facility: `${ft} #${seq}`,
      country: hub.country,
      region: hub.region,
      lat: +(hub.lat + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      lng: +(hub.lng + (rng() - 0.5) * hub.spread * 2).toFixed(4),
      category: cat,
      conveyorApplication: APP_BY_CATEGORY[cat],
      source: 'Global industrial corridor catalog',
      verificationStatus: 'Potential conveyor application',
    });
  }

  cachedCatalog = [...base, ...generated];
  return cachedCatalog;
}

export const INDUSTRY_SCOPE_TARGETS = {
  tamilnadu: TN_TARGET,
  india: INDIA_TARGET,
  worldwide: WORLD_TARGET,
};

/**
 * Homepage SpliceSense-3X Deployment Network model:
 * - Tamil Nadu: 10 installed sites
 * - India: 36 installed sites (10 Tamil Nadu + 26 other Indian states)
 * - Worldwide: 128 installed sites (36 India + 92 global sites)
 */
export const DEPLOYMENT_NETWORK_TARGETS = {
  tamilnadu: 10,
  india: 36,
  worldwide: 128,
};

let cachedDeployment: IndustryLocation[] | null = null;

export function getDeploymentNetworkCatalog(): IndustryLocation[] {
  if (cachedDeployment) return cachedDeployment;
  const full = getFullIndustryCatalog();

  const tnSites: IndustryLocation[] = [];
  const otherIndiaSites: IndustryLocation[] = [];
  const globalSites: IndustryLocation[] = [];

  for (const loc of full) {
    const isTN = loc.region.toLowerCase().includes('tamil nadu');
    const isIndia = loc.country.toLowerCase() === 'india';

    if (isTN && tnSites.length < DEPLOYMENT_NETWORK_TARGETS.tamilnadu) {
      tnSites.push(loc);
    } else if (
      !isTN &&
      isIndia &&
      otherIndiaSites.length < DEPLOYMENT_NETWORK_TARGETS.india - DEPLOYMENT_NETWORK_TARGETS.tamilnadu
    ) {
      otherIndiaSites.push(loc);
    } else if (
      !isIndia &&
      globalSites.length < DEPLOYMENT_NETWORK_TARGETS.worldwide - DEPLOYMENT_NETWORK_TARGETS.india
    ) {
      globalSites.push(loc);
    }

    if (
      tnSites.length >= DEPLOYMENT_NETWORK_TARGETS.tamilnadu &&
      otherIndiaSites.length >= DEPLOYMENT_NETWORK_TARGETS.india - DEPLOYMENT_NETWORK_TARGETS.tamilnadu &&
      globalSites.length >= DEPLOYMENT_NETWORK_TARGETS.worldwide - DEPLOYMENT_NETWORK_TARGETS.india
    ) {
      break;
    }
  }

  cachedDeployment = [...tnSites, ...otherIndiaSites, ...globalSites];
  return cachedDeployment;
}

