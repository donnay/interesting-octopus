import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '../..');
const EQUIPMENT_HTML_PATH = path.join(ROOT_DIR, 'src/centia/technology/equipment-tables/index.html');
const OUTPUT_JS_PATH = path.join(ROOT_DIR, 'engine/src/data/shoppingCatalog.js');

const html = fs.readFileSync(EQUIPMENT_HTML_PATH, 'utf8');

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&frac12;/g, '½')
    .replace(/&times;/g, '×')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—');
}

function cleanText(raw) {
  return decodeEntities(String(raw || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'item';
}

function parseCostValue(raw) {
  const s = cleanText(raw);
  if (!s || s === '—' || s === '-' || /^na$/i.test(s)) {
    return { primary: null, alt: null };
  }
  if (/^free$/i.test(s)) {
    return { primary: 0, alt: null };
  }
  if (s.includes('/')) {
    const parts = s.split('/').map((p) => parseFloat(p.replace(/,/g, '').trim()));
    const valid = parts.filter((n) => Number.isFinite(n));
    return {
      primary: valid.length > 0 ? valid[0] : null,
      alt: valid.length > 1 ? valid[1] : null
    };
  }
  const num = parseFloat(s.replace(/,/g, '').replace(/[^0-9.\-]/g, ''));
  return {
    primary: Number.isFinite(num) ? num : null,
    alt: null
  };
}

function parseMassKg(raw) {
  const s = cleanText(raw);
  if (!s || s === '—' || s === '-' || /^na$/i.test(s)) return 0;
  const cleaned = s.replace(/,/g, '').replace(/kg/gi, '').trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

const TABLE_CATEGORY_MAP = {
  '10.1': 'clothing_armor',
  '10.2': 'clothing_armor',
  '10.13': 'clothing_armor',
  '10.10': 'weapons_ammo',
  '10.11': 'weapons_ammo',
  '10.12': 'weapons_ammo',
  '10.4': 'gear_containers',
  '10.5': 'gear_containers',
  '10.6': 'tech_medical',
  '10.7': 'tech_medical',
  '10.8': 'tech_medical',
  '10.9': 'tech_medical',
  '10.3': 'living_animals',
  '10.14': 'living_animals',
  '10.15': 'living_animals',
  '10.16': 'vehicles_space',
  '10.17': 'vehicles_space',
  '10.18': 'vehicles_space',
  '10.19': 'vehicles_space',
  '10.20': 'vehicles_space',
  '10.21': 'vehicles_space',
  '10.22': 'vehicles_space',
  '10.23': 'services_transit'
};

const PERSONAL_GEAR_TABLES = new Set([
  '10.1',
  '10.2',
  '10.3',
  '10.4',
  '10.5',
  '10.6',
  '10.8',
  '10.9',
  '10.10',
  '10.11',
  '10.12',
  '10.13'
]);

function inferCombatWeaponId(name, tableId, subcategory) {
  if (tableId !== '10.10') return null;
  const lowerName = name.toLowerCase();
  const lowerSub = String(subcategory || '').toLowerCase();
  if (lowerName.includes('fusion')) return 'fusionRifle';
  if (lowerName.includes('sting ray') || lowerName.includes('stingray')) return 'stingRay';
  if (lowerName.includes('wrist laser') || lowerName === 'wrist') return 'wristLaser';
  if (lowerName.includes('hvlcmg') || lowerName.includes('storm')) return 'stormHvlcmg';
  if (lowerName.includes('flamer') || lowerName.includes('ee-99')) return 'ee99Flamer';
  if (lowerName.includes('screamer') || lowerName.includes('stunner') || (lowerName.includes('sonic') && !lowerSub.includes('swords'))) {
    return 'screamer';
  }
  if (
    lowerSub.includes('force blades') ||
    lowerSub.includes('swords') ||
    lowerName.includes('sword') ||
    lowerName.includes('dagger') ||
    lowerName.includes('battle axe') ||
    lowerName.includes('fighting blades')
  ) {
    return 'laserSword';
  }
  if (lowerName.includes('police') || (lowerSub.includes('rifles') && lowerName.includes('laser'))) {
    return 'policeLaser';
  }
  if (
    lowerName.includes('autolaser') ||
    lowerName.includes('laser pistol') ||
    (lowerSub.includes('pistols') && lowerName.includes('laser'))
  ) {
    return 'autolaser';
  }
  return null;
}

function inferCombatArmorId(name, tableId) {
  if (tableId !== '10.1' && tableId !== '10.2' && tableId !== '10.13') return null;
  const lower = name.toLowerCase();
  if (lower.includes('living')) return 'livingArmor';
  if (lower.includes('prism') || lower.includes('reflec')) return 'prismSuit';
  if (lower.includes('ablative vest') || lower.includes('armoured vest') || lower.includes('ballistic')) {
    return 'armoredVest';
  }
  if (lower.includes('vac suit') || lower.includes('vacuum') || lower.includes('exposure suit') || lower.includes('combat suit')) {
    return 'vacSuit';
  }
  return null;
}

const sections = html.split(/<h2[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/i);
const items = [];
const tableMeta = [];
const travelClassMultipliers = [];
const availabilityCodes = [];

for (let i = 1; i < sections.length; i += 3) {
  const sectionId = sections[i];
  const fullTitle = cleanText(sections[i + 1]);
  const body = sections[i + 2] || '';

  const numMatch = fullTitle.match(/Table\s*#?(10\.\d+)/i);
  const tableId = numMatch ? numMatch[1] : sectionId;

  if (tableId === '10.24') {
    const trs = [...body.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/gi)]
      .flatMap((m) => [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]);
    for (const tr of trs) {
      const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((td) => cleanText(td[1]));
      if (tds.length >= 2) {
        const mult = parseFloat(tds[1].replace(/[^0-9.]/g, '')) || 1;
        travelClassMultipliers.push({
          id: slugify(tds[0]),
          label: tds[0],
          multiplier: mult,
          display: tds[1]
        });
      }
    }
    continue;
  }

  if (tableId === '10.25') {
    const trs = [...body.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/gi)]
      .flatMap((m) => [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]);
    for (const tr of trs) {
      const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((td) => cleanText(td[1]));
      if (tds.length >= 2) {
        availabilityCodes.push({
          code: tds[0].toUpperCase(),
          description: tds[1]
        });
      }
    }
    continue;
  }

  if (tableId === '10.19') {
    const aeroItems = [
      {
        name: 'Aerospace Plane, small passenger',
        details: 'Passengers: 26',
        availability: 'C',
        buyCostDits: null,
        rentCostDits: null,
        costDisplay: '—'
      },
      {
        name: 'Aerospace Plane, small cargo',
        details: 'Passengers: 4',
        availability: 'C',
        buyCostDits: null,
        rentCostDits: null,
        costDisplay: '—'
      },
      {
        name: 'Conok, LM204-F6 Lt. Transport',
        details: 'Passengers: 9',
        availability: 'D',
        buyCostDits: 3900000,
        rentCostDits: null,
        costDisplay: '3,900,000'
      },
      {
        name: 'Cricket, LM96',
        details: 'Passengers: 11',
        availability: 'R',
        buyCostDits: null,
        rentCostDits: null,
        costDisplay: '—'
      },
      {
        name: 'Excalibur Starfighter',
        details: 'Passengers: 3',
        availability: 'R',
        buyCostDits: 700000,
        rentCostDits: null,
        costDisplay: '700,000'
      },
      {
        name: 'Falcon, H-64',
        details: 'Passengers: 10',
        availability: 'R',
        buyCostDits: null,
        rentCostDits: null,
        costDisplay: '—'
      },
      {
        name: 'Hammerhead',
        details: 'Passengers: 7',
        availability: 'R',
        buyCostDits: null,
        rentCostDits: null,
        costDisplay: '—'
      },
      {
        name: 'Osprey Starfighter',
        details: 'Passengers: 4',
        availability: 'R',
        buyCostDits: 623000,
        rentCostDits: null,
        costDisplay: '623,000'
      },
      {
        name: 'Starlet',
        details: 'Passengers: 22',
        availability: 'E',
        buyCostDits: 3400000,
        rentCostDits: null,
        costDisplay: '3,400,000'
      }
    ];
    tableMeta.push({
      tableId: '10.19',
      sectionId,
      title: fullTitle,
      shortTitle: fullTitle.replace(/^Table\s*#\d+\.\d+\s*-\s*/i, ''),
      categoryGroup: TABLE_CATEGORY_MAP['10.19'],
      count: aeroItems.length
    });
    aeroItems.forEach((aero, idx) => {
      items.push({
        id: `10-19-${idx + 1}-${slugify(aero.name)}`,
        tableId: '10.19',
        tableTitle: fullTitle,
        categoryGroup: TABLE_CATEGORY_MAP['10.19'],
        subcategory: 'Aero-spacecraft',
        name: aero.name,
        details: aero.details,
        massKg: 0,
        massDisplay: '—',
        availability: aero.availability,
        buyCostDits: aero.buyCostDits,
        altBuyCostDits: null,
        rentCostDits: aero.rentCostDits,
        costDisplay: aero.costDisplay,
        isPersonalGear: false,
        combatWeaponId: null,
        combatArmorId: null
      });
    });
    continue;
  }

  const theadMatch = body.match(/<thead[^>]*>([\s\S]*?)<\/thead>/i);
  const tbodyMatch = body.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!theadMatch || !tbodyMatch) continue;

  const headers = [...theadMatch[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((m) => cleanText(m[1]));
  const rows = [...tbodyMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];

  let majorSub = '';
  let minorSub = '';
  let lastBasePrefix = '';
  let tableCount = 0;

  for (const tr of rows) {
    const rowHtml = tr[1];
    const colspanMatch = rowHtml.match(/<th([^>]*)colspan[^>]*>([\s\S]*?)<\/th>/i);
    if (colspanMatch) {
      const attrs = colspanMatch[1] || '';
      const headingText = cleanText(colspanMatch[2]);
      if (/padding-left/i.test(attrs) && majorSub) {
        minorSub = headingText;
      } else {
        majorSub = headingText;
        minorSub = '';
      }
      lastBasePrefix = '';
      continue;
    }

    const tdMatches = [...rowHtml.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
    if (tdMatches.length === 0) continue;

    const cells = tdMatches.map((m) => cleanText(m[1] ? m[2] : m[2]));
    const firstAttr = tdMatches[0][1] || '';
    const rawName = cells[0] || '';
    if (!rawName) continue;

    let resolvedName = rawName;
    if (rawName.startsWith(',')) {
      resolvedName = lastBasePrefix ? `${lastBasePrefix}${rawName}` : rawName.replace(/^,\s*/, '');
    } else {
      const commaIdx = rawName.indexOf(',');
      lastBasePrefix = commaIdx > -1 ? rawName.slice(0, commaIdx).trim() : rawName.trim();
      // Reset section subcategory if top-level non-indented row appears in tables like 10.1 / 10.6
      if (!/padding-left/i.test(firstAttr) && (tableId === '10.1' || tableId === '10.6')) {
        if (tableId === '10.1' && majorSub === 'Combat Suit') {
          majorSub = '';
          minorSub = '';
        }
      }
    }

    const rowMap = {};
    headers.forEach((h, idx) => {
      rowMap[h.toLowerCase()] = cells[idx] ?? '';
    });

    const massRaw = rowMap['mass (kg)'] ?? rowMap['mass'] ?? '';
    const massKg = parseMassKg(massRaw);
    const massDisplay = massRaw && massRaw !== 'NA' ? massRaw : '—';

    let foundRaw = (rowMap['found'] || '').toUpperCase();
    if (!foundRaw || foundRaw === '—' || foundRaw === 'NA') {
      if (tableId === '10.1') {
        foundRaw = /chamaeleon|combat suit/i.test(`${resolvedName} ${majorSub}`) ? 'C' : 'A';
      } else if (tableId === '10.23') {
        const notesLower = (rowMap['notes'] || '').toLowerCase();
        foundRaw = notesLower.includes('port') || /mooring|cargo unit/i.test(`${resolvedName} ${majorSub}`) ? 'C' : 'A';
      } else {
        foundRaw = '—';
      }
    }

    let buyCostDits = null;
    let altBuyCostDits = null;
    let rentCostDits = null;
    let costDisplay = '—';

    if ('buy' in rowMap || 'rent' in rowMap) {
      const buyParsed = parseCostValue(rowMap['buy'] || '');
      const rentParsed = parseCostValue(rowMap['rent'] || '');
      buyCostDits = buyParsed.primary;
      altBuyCostDits = buyParsed.alt;
      rentCostDits = rentParsed.primary;
      if (buyCostDits != null && rentCostDits != null) {
        costDisplay = `${rowMap['buy']} (Rent ${rowMap['rent']})`;
      } else if (buyCostDits != null) {
        costDisplay = rowMap['buy'];
      } else if (rentCostDits != null) {
        costDisplay = `Rent ${rowMap['rent']}`;
      }
    } else {
      const costRaw = rowMap['cost'] || '';
      const costParsed = parseCostValue(costRaw);
      buyCostDits = costParsed.primary;
      altBuyCostDits = costParsed.alt;
      costDisplay = costRaw && costRaw !== 'NA' ? costRaw : '—';
    }

    const detailParts = [];
    for (let c = 1; c < headers.length; c++) {
      const hdr = headers[c];
      const hdrLower = hdr.toLowerCase();
      if (['mass (kg)', 'mass', 'found', 'cost', 'buy', 'rent'].includes(hdrLower)) continue;
      const val = cells[c];
      if (!val || val === '—' || val === 'NA') continue;
      if (hdrLower === 'notes') {
        detailParts.push(val);
      } else {
        detailParts.push(`${hdr}: ${val}`);
      }
    }

    const subcategory = minorSub ? `${majorSub} — ${minorSub}` : majorSub;
    const isPersonalGear = PERSONAL_GEAR_TABLES.has(tableId) && massKg <= 60;

    tableCount++;
    items.push({
      id: `${tableId.replace('.', '-')}-${tableCount}-${slugify(resolvedName)}`,
      tableId,
      tableTitle: fullTitle,
      categoryGroup: TABLE_CATEGORY_MAP[tableId] || 'gear_containers',
      subcategory,
      name: resolvedName,
      details: detailParts.join(' • '),
      massKg,
      massDisplay,
      availability: foundRaw,
      buyCostDits,
      altBuyCostDits,
      rentCostDits,
      costDisplay,
      isPersonalGear,
      combatWeaponId: inferCombatWeaponId(resolvedName, tableId, subcategory),
      combatArmorId: inferCombatArmorId(resolvedName, tableId)
    });
  }

  tableMeta.push({
    tableId,
    sectionId,
    title: fullTitle,
    shortTitle: fullTitle.replace(/^Table\s*#\d+\.\d+\s*-\s*/i, ''),
    categoryGroup: TABLE_CATEGORY_MAP[tableId] || 'gear_containers',
    count: tableCount
  });
}

const fileContent = `// AUTO-GENERATED from src/centia/technology/equipment-tables/index.html
// Run \`node engine/scripts/generate-shopping-catalog.mjs\` to regenerate after lore table updates.

export const SHOPPING_CATEGORY_GROUPS = [
  { id: 'all', label: 'All Categories' },
  { id: 'clothing_armor', label: 'Clothing & Armour (#10.1, #10.2, #10.13)' },
  { id: 'weapons_ammo', label: 'Weapons, Add-ons & Ammo (#10.10–#10.12)' },
  { id: 'gear_containers', label: 'Gear, Packs & Misc (#10.4–#10.5)' },
  { id: 'tech_medical', label: 'Computers, Robotics & Med (#10.6–#10.9)' },
  { id: 'living_animals', label: 'Provisions, Shelter & Animals (#10.3, #10.14–#10.15)' },
  { id: 'vehicles_space', label: 'Vehicles, Spacecraft & D-Warp (#10.16–#10.22)' },
  { id: 'services_transit', label: 'Duties, Fees & Transport (#10.23)' }
];

export const SHOPPING_TABLES = ${JSON.stringify(tableMeta, null, 2)};

export const TRAVEL_CLASS_MULTIPLIERS = ${JSON.stringify(travelClassMultipliers, null, 2)};

export const AVAILABILITY_CODES = ${JSON.stringify(availabilityCodes, null, 2)};

export const SHOPPING_ITEMS = ${JSON.stringify(items, null, 2)};

// Canonical Currencies (Caudex Centia: Economics & Commerce)
export const CURRENCIES = {
  DIT: {
    key: 'DIT',
    name: 'Dit (Trading Credit)',
    symbol: 'Đ',
    ditsPerUnit: 1,
    slang: 'cred, credit, neutrinotaler, starbuck, watt',
    notes: 'Magneto-gravitational potential energy of 1 m³ Courant; Alliance Financial Trust dit-disk standard.'
  },
  BOLB: {
    key: 'BOLB',
    name: 'Bolb',
    symbol: 'Bolb',
    ditsPerUnit: 9,
    slang: 'bek buck, bulb, desert pearl',
    notes: 'Eebek cultivated silicate spheroids holding 50 ml enriched saline water (1 Bolb = 9 Đ).'
  },
  FLC: {
    key: 'FLC',
    name: 'Free League Coin',
    symbol: 'FLC',
    ditsPerUnit: 40,
    slang: 'mikko an wien',
    notes: 'Rare hexagonal platinum slugs dusted with Courant (1 FLC = 40 Đ).'
  },
  RUPEE: {
    key: 'RUPEE',
    name: 'Rupee',
    symbol: '₹',
    ditsPerUnit: 1 / 3,
    slang: 'blueback, crimp, tigress',
    notes: 'Palladium-based Terran unit subdivided into 100 paisa (3 Rupees = 1 Đ).'
  }
};

export const CONVERSION_MATRIX = [
  { from: 'Bolb', bolb: '1', dit: '9', flc: '0.23', rupee: '27' },
  { from: 'Dit (Đ)', bolb: '0.11', dit: '1', flc: '0.25', rupee: '3' },
  { from: 'Free League Coin', bolb: '4.4', dit: '40', flc: '1', rupee: '120' },
  { from: 'Rupee', bolb: '0.04', dit: '0.33', flc: '0.008', rupee: '1' }
];

export const MARKET_TIERS = [
  { id: 'ALL', label: 'All Markets (Unrestricted Catalog)', rank: 99 },
  { id: 'A', label: 'Code A — Frontier & Agricultural Colonies (Thousands)', rank: 1 },
  { id: 'B', label: 'Code B — Local / Daughter Worlds (Hundreds of Thousands)', rank: 2 },
  { id: 'C', label: 'Code C — Regional Centres & Starports (Tens of Millions)', rank: 3 },
  { id: 'D', label: 'Code D — National Complexes & Core Worlds (Hundreds of Millions)', rank: 4 },
  { id: 'E', label: 'Code E — Founding Homeworlds (Earth, Awmonee, Mardashuru, Tabell)', rank: 5 }
];

const STANDARD_AVAILABILITY_RANK = { A: 1, B: 2, C: 3, D: 4, E: 5 };

export function isItemAvailableInMarket(
  availability,
  marketTier = 'ALL',
  { includeRare = false, includeBlackMarket = false } = {}
) {
  const code = String(availability || '—').trim().toUpperCase();
  if (marketTier === 'ALL') return true;
  if (code === 'R') return Boolean(includeRare);
  if (code === 'X') return Boolean(includeBlackMarket);
  if (code === '—' || code === '-' || !code) return true;
  const itemRank = STANDARD_AVAILABILITY_RANK[code];
  const marketRank = STANDARD_AVAILABILITY_RANK[marketTier] || 5;
  if (!itemRank) return true;
  return itemRank <= marketRank;
}

export function convertDitsToCurrency(dits, currencyKey = 'DIT') {
  const numeric = Number(dits) || 0;
  const curr = CURRENCIES[currencyKey] || CURRENCIES.DIT;
  return numeric / curr.ditsPerUnit;
}

export function formatDits(dits) {
  const val = Number(dits) || 0;
  if (Math.abs(val) >= 10 || Number.isInteger(val)) {
    return \`\${val.toLocaleString(undefined, { maximumFractionDigits: 2 })} Đ\`;
  }
  return \`\${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} Đ\`;
}

export function formatInCurrency(dits, currencyKey = 'DIT') {
  const curr = CURRENCIES[currencyKey] || CURRENCIES.DIT;
  const converted = convertDitsToCurrency(dits, curr.key);
  const formatted = converted.toLocaleString(undefined, {
    minimumFractionDigits: curr.key === 'DIT' ? 0 : 2,
    maximumFractionDigits: 2
  });
  return curr.key === 'RUPEE' ? \`₹\${formatted}\` : \`\${formatted} \${curr.symbol}\`;
}

export const TRADE_PRICE_PRESETS = [
  { id: 'equilibrium', label: 'Equilibrium / Book Value (1.00×)', multiplier: 1.0 },
  { id: 'surplus', label: 'High Supply / Port Surplus (0.80×)', multiplier: 0.8 },
  { id: 'shortage', label: 'Frontier Shortage (1.25×)', multiplier: 1.25 },
  { id: 'black_market', label: 'Black Market / Restricted Markup (1.50×)', multiplier: 1.5 },
  { id: 'canonical_formula', label: 'Canonical Planetary Formula (Eq. 2a / 2b)', multiplier: null }
];

export function calcSupplyDemandMultiplier({
  mode = 'equilibrium',
  netDemand = 100,
  actualSupply = 100,
  priceWindow = 0.25
} = {}) {
  if (mode !== 'canonical_formula') {
    const preset = TRADE_PRICE_PRESETS.find((p) => p.id === mode);
    return preset?.multiplier ?? 1.0;
  }
  const nd = Math.max(0, Number(netDemand) || 0);
  const as = Math.max(0, Number(actualSupply) || 0);
  const pw = Math.max(0, Number(priceWindow) || 0);

  if (nd === 0 && as === 0) return 1.0;
  let mult = 1.0;
  if (as <= nd && nd > 0) {
    // Equation (2a): Base * [1 + ((N.D. - A.S.) / N.D.) * P.W.]
    mult = 1 + ((nd - as) / nd) * pw;
  } else if (as > 0) {
    // Equation (2b): Base * [1 - ((A.S. - N.D.) / A.S.) * P.W.]
    mult = 1 - ((as - nd) / as) * pw;
  }
  return Math.max(0.05, Math.round(mult * 1000) / 1000);
}

export const TRANSIT_ROUTES = [
  { id: 'orbital_offworld', label: 'Orbital Ferry (Offworld)', rate: 0.2, unitLabel: 'Planetary Gravity (G)', usesClass: false, usesGravitySquared: true },
  { id: 'orbital_onworld', label: 'Orbital Ferry (On-world)', rate: 0.05, unitLabel: 'Planetary Gravity (G)', usesClass: false, usesGravitySquared: true },
  { id: 'intraorbital', label: 'Intraorbital Travel', rate: 0.1, unitLabel: 'Orbital Units', usesClass: false, usesGravitySquared: false },
  { id: 'intersystem_transfer', label: 'Intersystem Travel (Transfer Orbit)', rate: 0.4, unitLabel: 'Distance (AU)', usesClass: true, usesGravitySquared: false },
  { id: 'intersystem_direct', label: 'Intersystem Travel (Direct Flight)', rate: 2.0, unitLabel: 'Distance (AU)', usesClass: true, usesGravitySquared: false },
  { id: 'intergalactic_major', label: 'Interstellar / Major Route', rate: 0.15, unitLabel: 'Distance (Parsecs)', usesClass: true, usesGravitySquared: false },
  { id: 'intergalactic_minor', label: 'Interstellar / Minor Route', rate: 0.3, unitLabel: 'Distance (Parsecs)', usesClass: true, usesGravitySquared: false },
  { id: 'intergalactic_backroute', label: 'Interstellar / Backroute', rate: 0.6, unitLabel: 'Distance (Parsecs)', usesClass: true, usesGravitySquared: false },
  { id: 'intergalactic_charter', label: 'Interstellar / Charter', rate: 1.2, unitLabel: 'Distance (Parsecs)', usesClass: true, usesGravitySquared: false }
];

export function calcTransitEstimate({
  transitType = 'intergalactic_major',
  totalMassKg = 75,
  distance = 4,
  gravityG = 1.0,
  travelClass = 'standard'
} = {}) {
  const route = TRANSIT_ROUTES.find((r) => r.id === transitType) || TRANSIT_ROUTES[5];
  const classEntry =
    TRAVEL_CLASS_MULTIPLIERS.find((c) => c.id === travelClass) ||
    TRAVEL_CLASS_MULTIPLIERS.find((c) => c.id === 'standard') ||
    { id: 'standard', label: 'Standard', multiplier: 1 };

  const safeMass = Math.max(0, Number(totalMassKg) || 0);
  const safeDist = Math.max(0, Number(distance) || 0);
  const safeG = Math.max(0.1, Number(gravityG) || 1);

  const rawCost = route.usesGravitySquared
    ? route.rate * safeMass * safeG * safeG
    : route.rate * safeMass * safeDist * (route.usesClass ? classEntry.multiplier : 1);

  return {
    route,
    travelClass: classEntry,
    totalMassKg: Math.round(safeMass * 100) / 100,
    costDits: Math.round(rawCost * 100) / 100
  };
}

export function summarizeInventory(inventory = []) {
  const list = Array.isArray(inventory) ? inventory : [];
  let totalItems = 0;
  let carriedMassKg = 0;
  let totalSpentDits = 0;
  const weaponItems = [];
  const armorItems = [];
  const vehicleItems = [];
  const gearItems = [];

  for (const entry of list) {
    const qty = Math.max(1, Number(entry.quantity) || 1);
    totalItems += qty;
    totalSpentDits += (Number(entry.unitCostDits) || 0) * qty;
    if (entry.isPersonalGear !== false && Number(entry.massKg) > 0) {
      carriedMassKg += Number(entry.massKg) * qty;
    }
    if (entry.tableId === '10.10' || entry.tableId === '10.11' || entry.tableId === '10.12' || entry.combatWeaponId) {
      weaponItems.push(entry);
    } else if (
      ['10.16', '10.17', '10.18', '10.19', '10.20', '10.21', '10.22'].includes(entry.tableId)
    ) {
      vehicleItems.push(entry);
    } else {
      gearItems.push(entry);
    }
    if (entry.combatArmorId) {
      armorItems.push(entry);
    }
  }

  return {
    totalItems,
    carriedMassKg: Math.round(carriedMassKg * 100) / 100,
    totalSpentDits: Math.round(totalSpentDits * 100) / 100,
    weaponItems,
    armorItems,
    vehicleItems,
    gearItems
  };
}

function mergeManifestBlock(existingText, blockHeader, lines) {
  const base = String(existingText || '')
    .replace(/\\[OUTFITTER MANIFEST\\][\\s\\S]*?\\[\\/OUTFITTER MANIFEST\\]\\n*/g, '')
    .trim();
  if (!lines || lines.length === 0) {
    return base.slice(0, 5000);
  }
  const block = \`[OUTFITTER MANIFEST]\\n\${blockHeader}\\n\${lines.join('\\n')}\\n[/OUTFITTER MANIFEST]\`;
  const combined = base ? \`\${base}\\n\\n\${block}\` : block;
  return combined.slice(0, 5000);
}

export function syncInventoryToNotes(character = {}, inventory = []) {
  const { weaponItems, vehicleItems, gearItems, carriedMassKg } = summarizeInventory(inventory);

  const formatLine = (item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const modeTag = item.mode === 'rent' ? ' [Rental]' : '';
    const massTag = Number(item.massKg) > 0 ? \` — \${(Number(item.massKg) * qty).toFixed(2).replace(/\\.00$/, '')} kg\` : '';
    const costTag = Number(item.unitCostDits) >= 0 ? \` (\${Number(item.unitCostDits) * qty} Đ)\` : '';
    return \`• \${item.name} ×\${qty}\${modeTag}\${massTag}\${costTag}\`;
  };

  const equipmentNotes = mergeManifestBlock(
    character.equipmentNotes || character.notes?.equipment || '',
    \`Carried Personal Gear Mass: \${carriedMassKg} kg\`,
    gearItems.map(formatLine)
  );
  const weaponsNotes = mergeManifestBlock(
    character.weaponsNotes || character.notes?.weapons || '',
    'Requisitioned Armaments & Ammunition:',
    weaponItems.map(formatLine)
  );
  const vehiclesNotes = mergeManifestBlock(
    character.vehiclesNotes || character.notes?.vehicles || '',
    'Requisitioned Vehicles & Deltawarp Hardware:',
    vehicleItems.map(formatLine)
  );
  const commentsNotes = String(
    character.commentsNotes || character.generalNotes || character.notes?.comments || ''
  ).slice(0, 5000);

  return {
    equipmentNotes,
    weaponsNotes,
    vehiclesNotes,
    notes: {
      equipment: equipmentNotes,
      weapons: weaponsNotes,
      vehicles: vehiclesNotes,
      comments: commentsNotes
    }
  };
}
`;

fs.writeFileSync(OUTPUT_JS_PATH, fileContent, 'utf8');
console.log(`Generated ${OUTPUT_JS_PATH}: ${items.length} items across ${tableMeta.length} tables, ${travelClassMultipliers.length} travel classes, ${availabilityCodes.length} availability codes.`);
