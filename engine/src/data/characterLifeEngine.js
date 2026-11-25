import {
  STARTING_AGE_TABLE_13,
  MASS_TABLE_10,
  RACIAL_AVERAGES,
  hydrateCharacter
} from './chargenRules';
import { ARMORS, normalizeSpeciesName } from '../../../mcp-combat/src/engine/index.ts';

/**
 * Canonical Table #2.8 - Racial Age Variance (Caudex Regulum, Chapter 2).
 */
export const RACIAL_AGE_VARIANCE_TABLE_2_8 = {
  aracnian: { child: 5, youth: 'molt', adult: 14, middle: 35, old: 65, venerable: 90, lifespan: 140 },
  aracnian_blue: { child: 5, youth: 'molt', adult: 14, middle: 35, old: 65, venerable: 90, lifespan: 140 },
  aracnian_green: { child: 5, youth: 'molt', adult: 14, middle: 35, old: 65, venerable: 90, lifespan: 140 },
  aracnian_brown: { child: 5, youth: 'molt', adult: 14, middle: 35, old: 65, venerable: 90, lifespan: 140 },
  faborian: { child: 2, youth: 5, adult: 12, middle: 21, old: 30, venerable: 40, lifespan: 40 },
  fenbin: { child: 5, youth: 30, adult: 70, middle: 110, old: 200, venerable: null, lifespan: 230 },
  lowkaa: { child: 10, youth: 20, adult: 35, middle: 55, old: 75, venerable: 95, lifespan: 95 },
  gliff: { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null },
  krane: { child: 3, youth: null, adult: 15, middle: 25, old: 40, venerable: 55, lifespan: 50 },
  sooaacoli: { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null },
  tanaian: { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: 400 },
  human: { child: 7, youth: 16, adult: 30, middle: 60, old: 90, venerable: 140, lifespan: 150 },
  vjespere: { child: 5, youth: 12, adult: 35, middle: 75, old: 115, venerable: 155, lifespan: 170 },
  mahendoshi: { child: 10, youth: 20, adult: 35, middle: 55, old: 75, venerable: 95, lifespan: 95 },
  eebek: { child: 10, youth: 20, adult: 40, middle: 70, old: 100, venerable: 135, lifespan: 145 },
  tsoegorthin: { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null }
};

/**
 * Xenobiological baselines per Genesis species for Environmental, Encumbrance, Heat/Cold & Medical rules.
 */
export const SPECIES_XENO_LIFE_TRAITS = {
  human: {
    homeworldG: 1.0,
    heatBaseOffsetC: 20,
    coldToleranceBonus: 0,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'thermoregulating sweat glands and adaptable bipedal stride',
    staminaFlavor: 'balanced human endurance'
  },
  lowkaa: {
    homeworldG: 0.9,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'dim-world optic pupils and light stealth-adapted musculature',
    staminaFlavor: 'wiry low-light agile reflexes'
  },
  eebek: {
    homeworldG: 1.1,
    heatBaseOffsetC: 16,
    coldToleranceBonus: 12,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'nitrogen',
    anatomyCue: 'four articulated arms, dorsal eyestalk, and massive high-Constitution nitrogen physiology',
    staminaFlavor: 'four-limbed metabolic resilience'
  },
  aracnian: {
    homeworldG: 0.75,
    heatBaseOffsetC: 22,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'segmented chitinous exoskeleton and hyper-fast multi-jointed limbs',
    staminaFlavor: 'arachnid spring-tension stride'
  },
  aracnian_blue: {
    homeworldG: 0.75,
    heatBaseOffsetC: 22,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'tall blue chitin plating, razor reflexes, and starfaring post-molt frame',
    staminaFlavor: 'Blue Aracnian hyper-agility'
  },
  aracnian_green: {
    homeworldG: 0.75,
    heatBaseOffsetC: 23,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'camouflaged green exoskeleton built for canopy climbing and silent stalking',
    staminaFlavor: 'Green Aracnian hunter stamina'
  },
  aracnian_brown: {
    homeworldG: 0.8,
    heatBaseOffsetC: 24,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'dense brown battle carapace and heavy ambush limbs',
    staminaFlavor: 'Brown Aracnian armored vigor'
  },
  vjespere: {
    homeworldG: 1.05,
    heatBaseOffsetC: 17,
    coldToleranceBonus: 8,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'humid_gill_lung',
    anatomyCue: 'amphibious moisture-dependent dermal membrane and counterbalance muscular tail',
    staminaFlavor: 'serpentine rhythmic endurance'
  },
  krane: {
    homeworldG: 2.2,
    heatBaseOffsetC: 15,
    coldToleranceBonus: 15,
    hasExoskeleton: false,
    saltTabletsPerHour: 2,
    respiration: 'oxygen_standard',
    anatomyCue: 'towering three-meter high-gravity frame and neckless armored shoulder girdle',
    staminaFlavor: 'heavy-world musculoskeletal power'
  },
  faborian: {
    homeworldG: 1.15,
    heatBaseOffsetC: 22,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'dense warrior sinew and prehensile balance tail',
    staminaFlavor: 'short-lived fierce Faborian vitality'
  },
  fenbin: {
    homeworldG: 0.65,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 10,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'compact sub-meter silhouette and springy nimble frame',
    staminaFlavor: 'centuries-tempered Fenbin agility'
  },
  gliff: {
    homeworldG: 1.0,
    heatBaseOffsetC: 19,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'compact thick-skinned technical build',
    staminaFlavor: 'steadfast Gliff constitution'
  },
  mahendoshi: {
    homeworldG: 0.85,
    heatBaseOffsetC: 21,
    coldToleranceBonus: 0,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'diminutive 60cm carapace and meticulous artisan manipulators',
    staminaFlavor: 'resilient insectoid constitution'
  },
  sooaacoli: {
    homeworldG: 0.8,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 0,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'delicate meter-tall frame tuned for intuition over raw brute strain',
    staminaFlavor: 'deliberate psychic poise'
  },
  tanaian: {
    homeworldG: 1.5,
    heatBaseOffsetC: 45,
    coldToleranceBonus: 40,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'gasless',
    anatomyCue: 'self-stabilizing liquid-metal hover matrix immune to standard atmospheric asphyxiation',
    staminaFlavor: 'immutable alloy equilibrium'
  },
  tsoegorthin: {
    homeworldG: 2.8,
    heatBaseOffsetC: 25,
    coldToleranceBonus: 20,
    hasExoskeleton: false,
    saltTabletsPerHour: 2,
    respiration: 'oxygen_standard',
    anatomyCue: 'leviathan four-meter silhouette and seismic stride',
    staminaFlavor: 'colossal heavy-gravity endurance'
  }
};

/**
 * Default Character Life environment presets mapped cleanly to Adventure Setup scenes.
 */
export const SCENE_LIFE_DEFAULTS = {
  'skyhook-tubecar': {
    recommendedEventId: 'gravity_atmosphere',
    airTempC: 22,
    humidityPct: 40,
    windKmh: 0,
    localGravityG: 0.9,
    atmosphere: 'depressurizing',
    radiationIntensity: 0.5,
    loadKg: 14,
    durationHours: 1
  },
  'majestic-hotel': {
    recommendedEventId: 'skill_trial',
    airTempC: 24,
    humidityPct: 78,
    windKmh: 10,
    localGravityG: 1.0,
    atmosphere: 'standard',
    radiationIntensity: 0,
    loadKg: 12,
    durationHours: 2
  },
  'minarus-bar': {
    recommendedEventId: 'wounds_shock_recovery',
    airTempC: 29,
    humidityPct: 68,
    windKmh: 0,
    localGravityG: 1.0,
    atmosphere: 'standard',
    radiationIntensity: 0,
    loadKg: 8,
    durationHours: 2
  },
  'docking-bay-rose': {
    recommendedEventId: 'encumbered_walk',
    airTempC: 26,
    humidityPct: 50,
    windKmh: 20,
    localGravityG: 1.0,
    atmosphere: 'thin_exhaust',
    radiationIntensity: 0.5,
    loadKg: 25,
    durationHours: 3
  },
  'arms-warehouse': {
    recommendedEventId: 'heat_exposure',
    airTempC: 36,
    humidityPct: 55,
    windKmh: 0,
    localGravityG: 1.0,
    atmosphere: 'industrial_fumes',
    radiationIntensity: 0.5,
    loadKg: 22,
    durationHours: 2
  },
  'heliopause-intercept': {
    recommendedEventId: 'gravity_atmosphere',
    airTempC: 18,
    humidityPct: 30,
    windKmh: 0,
    localGravityG: 0.4,
    atmosphere: 'vacuum_breach',
    radiationIntensity: 1.2,
    loadKg: 18,
    durationHours: 1.5
  },
  'chkoooka-boarding': {
    recommendedEventId: 'gravity_atmosphere',
    airTempC: 27,
    humidityPct: 35,
    windKmh: 0,
    localGravityG: 0.75,
    atmosphere: 'thin_smoke',
    radiationIntensity: 0.8,
    loadKg: 20,
    durationHours: 2
  },
  'sedna-perimeter': {
    recommendedEventId: 'cold_exposure',
    airTempC: -32,
    humidityPct: 25,
    windKmh: 35,
    localGravityG: 0.8,
    atmosphere: 'standard',
    radiationIntensity: 0.4,
    loadKg: 28,
    durationHours: 4
  },
  'pirate-base-rescue': {
    recommendedEventId: 'wounds_shock_recovery',
    airTempC: 14,
    humidityPct: 45,
    windKmh: 5,
    localGravityG: 0.8,
    atmosphere: 'nitrogen_heavy',
    radiationIntensity: 0.3,
    loadKg: 20,
    durationHours: 2
  },
  'camp-dawn-ambush': {
    recommendedEventId: 'cold_exposure',
    airTempC: 8,
    humidityPct: 80,
    windKmh: 15,
    localGravityG: 1.0,
    atmosphere: 'standard',
    radiationIntensity: 0.2,
    loadKg: 16,
    durationHours: 3
  },
  'deep-jungle-pursuit': {
    recommendedEventId: 'heat_exposure',
    airTempC: 39,
    humidityPct: 84,
    windKmh: 5,
    localGravityG: 1.0,
    atmosphere: 'spore_dense',
    radiationIntensity: 0.6,
    loadKg: 24,
    durationHours: 3.5
  }
};

export const LIFE_EVENT_CATALOG = [
  {
    id: 'encumbered_walk',
    title: 'Encumbered Walk & Forced March',
    shortLabel: 'Encumbered Walk',
    citation: 'Chapter 2 • Movement (D = V × T) & Table #2.9',
    description:
      'Test sustained march endurance and Efficiency % while hauling heavy gear over distance and hours.'
  },
  {
    id: 'heat_exposure',
    title: 'Heat Exposure & Hyperthermia',
    shortLabel: 'Heat Exposure',
    citation: 'Tables #2.10 & #2.11 • Daily Perceived Temp & Continued Heat',
    description:
      'Calculate perceived heat from ambient °C, humidity, wind, shade, load, and suit thermal load.'
  },
  {
    id: 'cold_exposure',
    title: 'Cold Exposure & Cryogenic Wind',
    shortLabel: 'Cold Exposure',
    citation: 'Chapter 2 • Hypothermia & Wind-Chill Endurance',
    description:
      'Resist sub-zero chill and wind gusts across exposed perimeter watches or alpine terrain.'
  },
  {
    id: 'gravity_atmosphere',
    title: 'Gravity Shift, Atmosphere & Radiation',
    shortLabel: 'Gravity & Atmosphere',
    citation: 'Table #2.7 Gravity Modifiers • Respiration & Burns',
    description:
      'Adapt to alien gravity differentials, toxic/thin atmosphere breaches, and radiation burn exposure.'
  },
  {
    id: 'wounds_shock_recovery',
    title: 'Wounds, Shock & Recovery Triage',
    shortLabel: 'Wounds & Healing',
    citation: 'Chapter 2 • Unconsciousness, Shock & Recovery Rate',
    description:
      'Resist wound blackout (-10% DP on CO), cumulative shock/infection, and compute daily healing recovery.'
  },
  {
    id: 'skill_trial',
    title: 'Skill, Attribute & Focus Trial',
    shortLabel: 'Skill / Focus Trial',
    citation: 'Tables #2.1 Skill Resolution & #2.6 Time Divisor',
    description:
      'Resolve any non-combat operational task against Adversity Factor, speed up execution time, and earn Performance Ticks.'
  },
  {
    id: 'aging_milestone',
    title: 'Time Passage & Racial Aging Check',
    shortLabel: 'Aging Milestone',
    citation: 'Table #2.8 • Racial Age Variance & Longevity',
    description:
      'Assess how long-haul travel or years elapsed impact a character based on their species lifespan bracket.'
  }
];

export function resolveSpeciesKey(raceKeyOrLabel = 'human') {
  const raw = String(raceKeyOrLabel || 'human').toLowerCase().trim();
  if (SPECIES_XENO_LIFE_TRAITS[raw]) return raw;
  const normalized = normalizeSpeciesName(raceKeyOrLabel);
  if (normalized === 'Blue Aracnian') return 'aracnian_blue';
  if (normalized === 'Green Aracnian') return 'aracnian_green';
  if (normalized === 'Brown Aracnian') return 'aracnian_brown';
  if (normalized === 'Vjesperé') return 'vjespere';
  if (normalized === 'Low Kaa') return 'lowkaa';
  const compact = normalized.toLowerCase().replace(/\s+/g, '');
  if (SPECIES_XENO_LIFE_TRAITS[compact]) return compact;
  return 'human';
}

export function getCharacterAgeInfo(char) {
  const raceKey = resolveSpeciesKey(char?.raceKey || char?.race || 'human');
  const speciesLabel = normalizeSpeciesName(char?.raceKey || char?.race || 'Human');
  const ageTable = RACIAL_AGE_VARIANCE_TABLE_2_8[raceKey] || RACIAL_AGE_VARIANCE_TABLE_2_8.human;
  const startingInfo = STARTING_AGE_TABLE_13[raceKey] || STARTING_AGE_TABLE_13.human;
  const age = Number(char?.vitals?.age ?? char?.age ?? startingInfo?.typical ?? 20);

  let bracket = 'Adult';
  if (ageTable.lifespan === null) {
    bracket = ageTable.child === null ? 'Timeless / Ageless' : 'Mature';
  } else if (typeof ageTable.child === 'number' && age <= ageTable.child) {
    bracket = 'Child';
  } else if (typeof ageTable.youth === 'number' && age < ageTable.adult) {
    bracket = 'Youth';
  } else if (typeof ageTable.middle === 'number' && age < ageTable.middle) {
    bracket = 'Adult';
  } else if (typeof ageTable.old === 'number' && age < ageTable.old) {
    bracket = 'Middle-Aged';
  } else if (typeof ageTable.venerable === 'number' && age < ageTable.venerable) {
    bracket = 'Old';
  } else if (ageTable.venerable !== null && age >= ageTable.venerable) {
    bracket = 'Venerable';
  } else if (ageTable.lifespan && age >= ageTable.lifespan * 0.65) {
    bracket = 'Elder';
  }

  const percentOfLifespan = ageTable.lifespan
    ? Math.min(100, Math.round((age / ageTable.lifespan) * 100))
    : null;

  let ageDescriptor = `${age}-year-old ${bracket.toLowerCase()}`;
  if (bracket === 'Youth' || bracket === 'Child') {
    ageDescriptor = `young ${age}-year-old (${bracket})`;
  } else if (bracket === 'Middle-Aged') {
    ageDescriptor = `seasoned ${age}-year-old middle-aged veteran`;
  } else if (bracket === 'Old' || bracket === 'Venerable' || bracket === 'Elder') {
    ageDescriptor = `aged ${age}-year-old ${bracket.toLowerCase()} operative`;
  } else if (bracket === 'Timeless / Ageless') {
    ageDescriptor = `${age}-year-old entity`;
  }

  return {
    age,
    raceKey,
    speciesLabel,
    bracket,
    lifespan: ageTable.lifespan,
    percentOfLifespan,
    ageDescriptor
  };
}

export function getCharacterMetrics(rawChar, loadout = {}) {
  const char = hydrateCharacter(rawChar || {});
  const attrs = char.attributes || {};
  const sec = char.secondaryStats || {};
  const ageInfo = getCharacterAgeInfo(char);
  const avg = RACIAL_AVERAGES[ageInfo.raceKey] || RACIAL_AVERAGES.human;
  const xeno = SPECIES_XENO_LIFE_TRAITS[ageInfo.raceKey] || SPECIES_XENO_LIFE_TRAITS.human;
  const massTable = MASS_TABLE_10[ageInfo.raceKey] || MASS_TABLE_10.human;
  const isFemale = String(char.sex || 'Male').toLowerCase() === 'female';
  const bodyMassKg = Number(char.vitals?.massKg ?? (isFemale ? massTable.female : massTable.male));

  const armorId = loadout.armorId || char.defaultArmorId || 'none';
  const armorObj = ARMORS[armorId] || ARMORS.none;

  const stats = {
    PS: Number(attrs.ps ?? avg.ps ?? 50),
    AG: Number(attrs.ag ?? avg.ag ?? 50),
    CO: Number(attrs.co ?? avg.co ?? 50),
    PR: Number(attrs.pr ?? avg.pr ?? 50),
    WS: Number(attrs.ws ?? 50),
    IT: Number(attrs.it ?? 50),
    MC: Number(attrs.mc ?? 50),
    IN: Number(attrs.in ?? 50),
    AIM: Number(sec.aim ?? avg.aim ?? 50),
    BRAWL: Number(sec.brawl ?? avg.brawl ?? 50),
    MOVE: Number(sec.move ?? avg.move ?? 50)
  };

  return {
    id: char.characterId || char.id,
    name: char.name || 'Unnamed Operative',
    occupation: char.occupationName || char.vitals?.occupationName || 'Operative',
    sex: char.sex || 'Other',
    armorId,
    armorName: armorObj.name,
    bodyMassKg,
    stats,
    xeno,
    sheetSkills: Array.isArray(char.sheetSkills) ? char.sheetSkills : [],
    ...ageInfo
  };
}

/**
 * Canonical Table #2.9 - Encumbrance Level: rated march duration (in hours) before efficiency drop.
 */
export function lookupTable2_9EncumbranceEnduranceHours(moveScore = 50, loadKg = 10) {
  const safeMove = Math.max(1, Number(moveScore) || 50);
  const safeWeight = Math.max(1, Number(loadKg) || 1);
  // Table #2.9 benchmark formula: Move 50, Weight 50 -> 02:24:00 (2.4 hours); Move 100, Weight 10 -> 24:00:00
  const baseHours = (safeMove * 2.4) / safeWeight;
  return Number(Math.max(0.05, baseHours).toFixed(2));
}

/**
 * Canonical Movement & Encumbrance formula (Chapter 2 - Movement):
 * Within rated load & rated time -> 100% efficiency.
 * Reaching 2x rated load OR 2x rated time -> 50% (1/2) efficiency.
 * Reaching 2x load AND 2x time -> 25% (1/4) efficiency.
 */
export function calcEncumbranceEfficiency({ ps = 50, move = 50, loadKg = 10, durationHours = 2 }) {
  const safePs = Math.max(1, Number(ps) || 50);
  const safeMove = Math.max(1, Number(move) || 50);
  const safeLoad = Math.max(0, Number(loadKg) || 0);
  const safeHours = Math.max(0.25, Number(durationHours) || 1);

  // Comfortable rated pack load scales with Physical Strength (PS/2 kg comfortable march, PS kg heavy limit)
  const ratedLoadKg = Math.max(5, Math.round(safePs * 0.5));
  const enduranceHours = lookupTable2_9EncumbranceEnduranceHours(safeMove, Math.max(1, safeLoad));

  const overWeight = safeLoad > ratedLoadKg;
  const heavyOverWeight = safeLoad > ratedLoadKg * 2;
  const overTime = safeHours > enduranceHours;
  const heavyOverTime = safeHours > enduranceHours * 2;

  let efficiencyPct = 100;
  if (heavyOverWeight && heavyOverTime) {
    efficiencyPct = 15;
  } else if (overWeight && overTime) {
    efficiencyPct = 25;
  } else if (overWeight || overTime) {
    efficiencyPct = 50;
  }

  // Base walking velocity D = V * T (human Move 50 walks ~4.5 km/h unencumbered, scales gently with MOVE)
  const baseSpeedKmh = Number((2.5 + safeMove * 0.04).toFixed(1));
  const effectiveSpeedKmh = Number((baseSpeedKmh * (efficiencyPct / 100)).toFixed(2));
  const distanceKm = Number((effectiveSpeedKmh * safeHours).toFixed(1));

  return {
    ratedLoadKg,
    enduranceHours,
    efficiencyPct,
    baseSpeedKmh,
    effectiveSpeedKmh,
    distanceKm,
    overWeight,
    overTime
  };
}

/**
 * Canonical Table #2.11 - Daily Heat Exposure modifier sum (in °C).
 * Matches the Bixx textbook worked example to the tenth of a degree (33.5°C).
 */
export function calcPerceivedHeatTempC(params = {}, charMetrics, armorIdOverride = null) {
  const airTempC = Number(params.airTempC ?? 35);
  const humidityPct = Number(params.humidityPct ?? 60);
  const windKmh = Math.max(0, Number(params.windKmh ?? 0));
  const loadKg = Math.max(0, Number(params.loadKg ?? 10));
  const shade = params.shade || 'none';
  const cooling = params.cooling || 'none';
  const underStress = Boolean(params.underStress);
  const clothingMode = params.clothingMode || 'suit_auto';

  const offsetC = charMetrics?.xeno?.heatBaseOffsetC ?? 20;
  const activeArmorId =
    clothingMode === 'suit_auto' ? armorIdOverride || charMetrics?.armorId || 'none' : clothingMode;

  let attireModC = 0;
  let attireLabel = 'Light Clothing';
  if (activeArmorId === 'vacSuit') {
    attireModC = -50;
    attireLabel = 'VAC Suit (-50°C thermal seal)';
  } else if (activeArmorId === 'chilSuit') {
    attireModC = -25;
    attireLabel = 'CHIL Suit (-25°C cooling)';
  } else if (activeArmorId === 'armoredVest' || activeArmorId === 'prismSuit' || activeArmorId === 'livingArmor') {
    attireModC = 15;
    attireLabel = `${ARMORS[activeArmorId]?.name || 'Armor'} (+15°C heat trap)`;
  } else if (activeArmorId === 'heavy_clothing') {
    attireModC = 10;
    attireLabel = 'Heavy Clothing (+10°C)';
  } else if (activeArmorId === 'moderate_clothing') {
    attireModC = 2.5;
    attireLabel = 'Moderate Clothing (+2.5°C)';
  } else {
    attireModC = -5;
    attireLabel = 'Light Clothing (-5°C)';
  }

  const basePerceivedC = airTempC + 0.5 * humidityPct - offsetC;
  const stressModC = underStress ? 10 : 0;
  const psThresholdKg = Math.max(1, (charMetrics?.stats?.PS ?? 50) / 5);
  const massModC = Math.floor(loadKg / psThresholdKg) * 5;
  const windModC = -Math.floor(windKmh / 10) * 5;
  const shadeModC = shade === 'deep' ? -10 : shade === 'light' ? -5 : 0;
  const coolingModC = cooling === 'alcohol' ? -5 : cooling === 'water' ? -2.5 : 0;

  const perceivedTempC = Number(
    (basePerceivedC + attireModC + stressModC + massModC + windModC + shadeModC + coolingModC).toFixed(1)
  );

  return {
    perceivedTempC,
    basePerceivedC: Number(basePerceivedC.toFixed(1)),
    attireModC,
    attireLabel,
    stressModC,
    massModC,
    windModC,
    shadeModC,
    coolingModC
  };
}

/**
 * Canonical Table #2.10 - Heat Penalties & H2O Multiplier.
 * Per Bixx worked example: 33.5°C uses the 35°C row (-35% Move, -30% PER, -25% AIM, -20% BRAWL, H2O ×1.5).
 */
export function lookupTable2_10Heat(perceivedTempC = 0) {
  const temp = Number(perceivedTempC) || 0;
  if (temp <= 0) {
    return {
      bracketC: 0,
      movePenaltyPct: 0,
      perPenaltyPct: 0,
      aimPenaltyPct: 0,
      brawlPenaltyPct: 0,
      immobilized: false,
      h2oMultiplier: 1.0
    };
  }
  const bracketC = Math.min(100, Math.max(5, Math.ceil(temp / 5) * 5));
  const movePenaltyPct = bracketC;
  const perPenaltyPct = Math.max(0, bracketC - 5);
  const aimPenaltyPct = Math.max(0, bracketC - 10);
  const brawlPenaltyPct = Math.max(0, bracketC - 15);
  const h2oMultiplier = bracketC >= 25 ? Number((((bracketC - 20) / 5) * 0.5).toFixed(1)) : 1.0;

  return {
    bracketC,
    movePenaltyPct,
    perPenaltyPct,
    aimPenaltyPct,
    brawlPenaltyPct,
    immobilized: bracketC >= 100,
    h2oMultiplier
  };
}

/**
 * Canonical Table #2.7 - Gravity Modifiers.
 * gravityDiff = localGravityG - homeworldG
 */
export function lookupTable2_7GravityMods(gravityDiff = 0) {
  const diff = Number(gravityDiff) || 0;
  // Clamp between -3.0G and +3.0G and align to nearest 0.5 step per Table #2.7
  const clamped = Math.max(-3.0, Math.min(3.0, Math.round(diff * 2) / 2));
  return {
    gravityDiffStep: clamped,
    psMod: Math.round(-clamped * 4),
    coMod: Math.round(clamped * 2),
    agMod: Math.round(-clamped * 6)
  };
}

/**
 * Canonical Table #2.1 - Skill Resolution & Table #2.6 - Time Divisor model.
 */
export function lookupTable2_1SkillTargetPct(skillPlusAptitude = 50, adversity = 5) {
  const skill = Math.max(2, Number(skillPlusAptitude) || 50);
  const adv = Math.max(1, Number(adversity) || 1);
  // Table #2.1 curve: higher skill / lower adversity approaches 99%, equal ratio sits around ~65-75%
  const ratio = skill / (skill + adv * 6.5);
  const pct = Math.round(Math.max(1, Math.min(99, ratio * 105)));
  return pct;
}

export function lookupTable2_6TimeDivisor(skillPlusAptitude = 100, difficultyFactor = 2) {
  const skill = Math.max(5, Number(skillPlusAptitude) || 50);
  const diff = Math.max(0.5, Number(difficultyFactor) || 1);
  const divisor = Number(Math.min(6.3, Math.max(0.1, (skill * 0.012) / diff)).toFixed(1));
  return divisor;
}

function clampPct(n) {
  return Math.max(1, Math.min(99, Math.round(n)));
}

function makeRoll(manualRoll) {
  if (manualRoll !== null && manualRoll !== undefined && manualRoll !== '') {
    const parsed = Number(manualRoll);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
      return { roll: Math.round(parsed), isManualRoll: true };
    }
  }
  return { roll: Math.floor(Math.random() * 100) + 1, isManualRoll: false };
}

/**
 * Resolves any Chapter 2 Character Life event for one specific character, weaving their exact
 * nature/occupation, attributes, race/xenobiology, age/lifespan bracket, armor, and active Scene.
 */
export function resolveLifeEventForCharacter(
  eventId,
  params = {},
  rawChar,
  loadout = {},
  sceneContext = {},
  manualRoll = null
) {
  const c = getCharacterMetrics(rawChar, loadout);
  const { roll, isManualRoll } = makeRoll(manualRoll);
  const sceneTitle = sceneContext?.sceneTitle || 'Frontier Sector';
  const adventureTitle = sceneContext?.adventureTitle || 'Genesis Expedition';

  const eventMeta =
    LIFE_EVENT_CATALOG.find((ev) => ev.id === eventId) || LIFE_EVENT_CATALOG[0];

  let targetPct = 50;
  let metrics = [];
  let formulaBreakdown = '';
  let outcomeLabel = '';
  let severity = 'cyan';
  let narrative = '';

  const agePhrase =
    c.bracket === 'Child' || c.bracket === 'Youth'
      ? `At just ${c.age} years old (${c.bracket} for a ${c.speciesLabel}), youthful resilience offsets inexperience`
      : c.bracket === 'Old' || c.bracket === 'Venerable' || c.bracket === 'Elder'
      ? `At ${c.age} years of age (${c.bracket} bracket against a ${c.lifespan ?? 'long'}-year ${c.speciesLabel} lifespan), decades of field instinct compete against aging tissue`
      : `In their prime at age ${c.age} (${c.bracket} ${c.speciesLabel})`;

  if (eventId === 'encumbered_walk') {
    const loadKg = Number(params.loadKg ?? 20);
    const durationHours = Number(params.durationHours ?? 3);
    const pace = params.pace || 'march';
    const paceMod = pace === 'forced_sprint' ? -15 : pace === 'cautious' ? +10 : 0;

    const enc = calcEncumbranceEfficiency({
      ps: c.stats.PS,
      move: c.stats.MOVE,
      loadKg,
      durationHours
    });

    const enduranceRatioPenalty = enc.efficiencyPct === 100 ? 0 : enc.efficiencyPct === 50 ? -15 : -35;
    targetPct = clampPct(
      Math.round((c.stats.CO * 0.45 + c.stats.PS * 0.3 + c.stats.MOVE * 0.25)) +
        enduranceRatioPenalty +
        paceMod
    );

    const passed = roll <= targetPct;
    const finalEff = passed ? enc.efficiencyPct : Math.max(10, Math.round(enc.efficiencyPct * 0.75));
    outcomeLabel = passed
      ? `Endured March (${finalEff}% Efficiency)`
      : `Fatigue Strain (${finalEff}% Efficiency)`;
    severity = passed && enc.efficiencyPct === 100 ? 'emerald' : passed ? 'cyan' : 'rose';

    metrics = [
      { label: 'Pack Load', value: `${loadKg} kg (Rated ${enc.ratedLoadKg} kg)` },
      { label: 'Table #2.9 Limit', value: `${enc.enduranceHours} hrs` },
      { label: 'Efficiency', value: `${finalEff}%` },
      { label: 'Distance Covered', value: `${enc.distanceKm} km in ${durationHours}h` }
    ];
    formulaBreakdown = `Rated Load = PS/2 (${enc.ratedLoadKg} kg) • Table #2.9 Duration = ${enc.enduranceHours}h • Check = round(CO×0.45 + PS×0.30 + MOVE×0.25) ${enduranceRatioPenalty >= 0 ? `+${enduranceRatioPenalty}` : enduranceRatioPenalty} + Pace(${paceMod}) = ${targetPct}%`;

    narrative = `${c.name}, a ${c.ageDescriptor} ${c.speciesLabel} ${c.occupation} wearing ${c.armorName}, shoulders ${loadKg} kg of gear across ${sceneTitle} (${adventureTitle}). Relying on PS ${c.stats.PS}, CO ${c.stats.CO}, and MOVE ${c.stats.MOVE} with ${c.xeno.staminaFlavor}, ${
      passed
        ? `they lock into a steady cadence against their ${enc.enduranceHours}-hour rated threshold, covering ${enc.distanceKm} km at ${finalEff}% combat readiness.`
        : `the ${loadKg} kg burden outpaces their ${enc.ratedLoadKg} kg rated frame (roll ${roll} vs ${targetPct}%), sapping their ${c.xeno.anatomyCue} and dropping party efficiency to ${finalEff}% over ${enc.distanceKm} km.`
    } ${agePhrase}.`;
  } else if (eventId === 'heat_exposure') {
    const heat = calcPerceivedHeatTempC(params, c, c.armorId);
    const t210 = lookupTable2_10Heat(heat.perceivedTempC);
    const hasSalt = Boolean(params.saltTablet);
    const saltBonus =
      hasSalt && !c.xeno.hasExoskeleton ? 15 : hasSalt && c.xeno.hasExoskeleton ? 0 : 0;

    // Continued Heat (40°C+) forces CO save with -15 failure / -5 success
    const tempSeverityMod = heat.perceivedTempC >= 40 ? -15 : heat.perceivedTempC >= 25 ? 0 : 15;
    targetPct = clampPct(c.stats.CO + saltBonus + tempSeverityMod);
    const passed = roll <= targetPct;

    outcomeLabel = t210.immobilized
      ? 'Heat Collapse Risk (100°C N/M)'
      : passed
      ? `Acclimated (${heat.perceivedTempC}°C Perceived)`
      : `Heat Exhaustion (${heat.perceivedTempC}°C Perceived)`;
    severity =
      t210.immobilized || (!passed && heat.perceivedTempC >= 40)
        ? 'rose'
        : heat.perceivedTempC >= 30
        ? 'amber'
        : 'emerald';

    const coDelta = heat.perceivedTempC >= 40 ? (passed ? '-5 CO / 15m' : '-15 CO / 15m') : 'Stable CO';
    const saltNote = hasSalt
      ? c.xeno.hasExoskeleton
        ? 'Ineffective (Exoskeleton)'
        : `+15 CO (${c.xeno.saltTabletsPerHour}/hr)`
      : 'None';

    metrics = [
      { label: 'Perceived Temp', value: `${heat.perceivedTempC}°C (Table row ${t210.bracketC}°C)` },
      { label: 'MOVE / PER', value: `-${t210.movePenaltyPct}% / -${t210.perPenaltyPct}%` },
      { label: 'AIM / BRAWL', value: `-${t210.aimPenaltyPct}% / -${t210.brawlPenaltyPct}%` },
      { label: 'H₂O / Salt', value: `×${t210.h2oMultiplier} • ${saltNote} • ${coDelta}` }
    ];
    formulaBreakdown = `Table #2.11 = ${params.airTempC ?? 35}°C + 0.5×${params.humidityPct ?? 60}% - ${c.xeno.heatBaseOffsetC}°C(${c.speciesLabel}) + ${heat.attireModC}(${heat.attireLabel}) + ${heat.massModC}(load) + ${heat.windModC}(wind) + ${heat.shadeModC}(shade) + ${heat.coolingModC}(cooling) = ${heat.perceivedTempC}°C • Save Target = ${targetPct}%`;

    const exoNote =
      hasSalt && c.xeno.hasExoskeleton
        ? ` Because ${c.speciesLabel} carry an exoskeleton/non-sweat physiology, standard salt tablets grant no heat-save relief.`
        : '';

    narrative = `${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}) endures ${heat.perceivedTempC}°C perceived heat in ${sceneTitle} while wearing ${heat.attireLabel}. With ${c.xeno.anatomyCue} and Constitution ${c.stats.CO}, ${
      passed
        ? `they regulate core stress cleanly (roll ${roll} <= ${targetPct}%), holding AIM to -${t210.aimPenaltyPct}% and MOVE to -${t210.movePenaltyPct}% while consuming ×${t210.h2oMultiplier} normal water.`
        : `oppressive thermal shimmer overwhelms their stamina (roll ${roll} vs ${targetPct}%), infusing dizziness alongside Table #2.10 penalties (-${t210.movePenaltyPct}% MOVE, -${t210.perPenaltyPct}% PER, -${t210.aimPenaltyPct}% AIM).`
    }${exoNote}`;
  } else if (eventId === 'cold_exposure') {
    const airTempC = Number(params.airTempC ?? -20);
    const windKmh = Math.max(0, Number(params.windKmh ?? 25));
    const windChillC = Math.round(airTempC - windKmh * 0.45);
    const suitColdBonus =
      c.armorId === 'vacSuit'
        ? 45
        : c.armorId === 'livingArmor'
        ? 25
        : c.armorId === 'armoredVest'
        ? 10
        : params.shelter === 'heated'
        ? 30
        : 0;

    targetPct = clampPct(
      c.stats.CO + c.xeno.coldToleranceBonus + suitColdBonus + Math.min(0, Math.round(windChillC / 2))
    );
    const passed = roll <= targetPct;
    const agilityDrop = passed ? 0 : Math.min(40, Math.abs(Math.min(0, windChillC)) / 2);

    outcomeLabel = passed
      ? `Thermal Seal Held (${windChillC}°C Wind Chill)`
      : `Hypothermia Shiver (${windChillC}°C Wind Chill)`;
    severity = passed ? 'emerald' : windChillC <= -35 ? 'rose' : 'amber';

    metrics = [
      { label: 'Effective Wind Chill', value: `${windChillC}°C` },
      { label: 'Species / Suit Buffer', value: `+${c.xeno.coldToleranceBonus} Xeno / +${suitColdBonus} Gear` },
      { label: 'Hypothermia Save', value: `${roll} vs ${targetPct}%` },
      { label: 'AG / MOVE Impact', value: passed ? 'None' : `-${Math.round(agilityDrop)}%` }
    ];
    formulaBreakdown = `Wind Chill ≈ ${airTempC}°C - (${windKmh} km/h × 0.45) = ${windChillC}°C • Save = CO(${c.stats.CO}) + Xeno(${c.xeno.coldToleranceBonus}) + Suit(${suitColdBonus}) + Chill(${Math.min(0, Math.round(windChillC / 2))}) = ${targetPct}%`;

    narrative = `Sub-zero winds at ${windChillC}°C lash across ${sceneTitle}, testing ${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}, CO ${c.stats.CO} / AG ${c.stats.AG}) inside their ${c.armorName}. ${
      passed
        ? `Backed by ${c.xeno.staminaFlavor} and insulated seals, they flex stiffened joints without losing dexterity (roll ${roll} <= ${targetPct}%).`
        : `Bitterness seeps around seals into their ${c.xeno.anatomyCue} (roll ${roll} vs ${targetPct}%), costing -${Math.round(agilityDrop)}% fine Agility and forcing them toward thermal cover.`
    } ${agePhrase}.`;
  } else if (eventId === 'gravity_atmosphere') {
    const localG = Number(params.localGravityG ?? 1.0);
    const gDiff = localG - c.xeno.homeworldG;
    const gMods = lookupTable2_7GravityMods(gDiff);
    const atmosphere = params.atmosphere || 'standard';
    const radiationIntensity = Number(params.radiationIntensity ?? 0.5);

    const hasSeal = c.armorId === 'vacSuit';
    const atmoImmune =
      hasSeal ||
      c.xeno.respiration === 'gasless' ||
      (atmosphere === 'nitrogen_heavy' && c.xeno.respiration === 'nitrogen') ||
      atmosphere === 'standard';

    const envPenalty = atmoImmune ? 0 : atmosphere === 'vacuum_breach' ? -45 : -20;
    const adjustedCO = Math.max(5, c.stats.CO + gMods.coMod);
    targetPct = clampPct(adjustedCO + envPenalty - Math.round(radiationIntensity * 10));
    const passed = roll <= targetPct;

    const burnRiskPct = hasSeal ? 0 : Math.round((c.xeno.hasExoskeleton ? 5 : 10) * radiationIntensity);

    outcomeLabel = passed
      ? `Adapted to ${localG.toFixed(2)}G (${atmosphere.replace('_', ' ')})`
      : `Barotrauma / G-Strain (${localG.toFixed(2)}G)`;
    severity = passed ? 'cyan' : atmosphere === 'vacuum_breach' && !atmoImmune ? 'rose' : 'amber';

    metrics = [
      { label: 'Gravity Diff (Table #2.7)', value: `${gDiff >= 0 ? '+' : ''}${gDiff.toFixed(2)}G (Home ${c.xeno.homeworldG}G)` },
      { label: 'Adjusted PS / CO / AG', value: `${c.stats.PS + gMods.psMod} / ${adjustedCO} / ${c.stats.AG + gMods.agMod}` },
      { label: 'Respiration Match', value: atmoImmune ? `Compatible (${c.xeno.respiration})` : 'Hazard Exposure!' },
      { label: 'Radiation Burn / Hr', value: `${burnRiskPct}%` }
    ];
    formulaBreakdown = `Table #2.7 ΔG(${gMods.gravityDiffStep}): PS${gMods.psMod >= 0 ? `+${gMods.psMod}` : gMods.psMod}, CO${gMods.coMod >= 0 ? `+${gMods.coMod}` : gMods.coMod}, AG${gMods.agMod >= 0 ? `+${gMods.agMod}` : gMods.agMod} • Save = ${targetPct}%`;

    narrative = `${c.name} (${c.ageDescriptor} ${c.speciesLabel}, homeworld ${c.xeno.homeworldG}G) steps into ${localG.toFixed(2)}G and ${atmosphere.replace('_', ' ')} conditions inside ${sceneTitle}. Table #2.7 recalibrates effective stats to PS ${c.stats.PS + gMods.psMod}, CO ${adjustedCO}, and AG ${c.stats.AG + gMods.agMod}; ${
      passed
        ? `their ${c.xeno.anatomyCue} compensates smoothly (roll ${roll} <= ${targetPct}%) while ${c.armorName} holds radiation burn exposure to ${burnRiskPct}%/hr.`
        : `balance and respiration strain sharply (roll ${roll} vs ${targetPct}%), leaving them winded despite ${c.xeno.staminaFlavor}.`
    }`;
  } else if (eventId === 'wounds_shock_recovery') {
    const recentDp = Math.max(0, Number(params.recentDp ?? 15));
    const shockRating = Math.max(0, Number(params.shockRating ?? 10));
    const careTier = params.careTier || 'first_aid';
    const careMult =
      careTier === 'genetic_surgery'
        ? 10
        : careTier === 'major_surgery'
        ? 5
        : careTier === 'minor_surgery'
        ? 3
        : careTier === 'first_aid'
        ? 1.5
        : 1;
    // Untreated wound: subtract 10% of inflicted DP from CO; Shock subtracts Shock Rating from CO
    const dpPenalty = Math.round(recentDp * 0.1);
    targetPct = clampPct(c.stats.CO - dpPenalty - shockRating);
    const passed = roll <= targetPct;

    const restPctPerDay = careTier === 'untreated' ? 2 : 10;
    const estRecoveryDays = Math.max(1, Math.ceil(recentDp / Math.max(1, (c.stats.CO * 0.05) * careMult)));

    outcomeLabel = passed ? 'Conscious & Stabilized' : 'Pain / Shock Blackout';
    severity = passed ? 'emerald' : 'rose';

    metrics = [
      { label: 'Modified CO Target', value: `${targetPct}% (CO ${c.stats.CO} - ${dpPenalty} DP - ${shockRating} Shock)` },
      { label: 'Care Tier', value: careTier.replace('_', ' ').toUpperCase() },
      { label: 'Attribute Healing Rate', value: `${restPctPerDay}% / day` },
      { label: 'Est. Trauma Recovery', value: `${estRecoveryDays} day${estRecoveryDays === 1 ? '' : 's'}` }
    ];
    formulaBreakdown = `CO(${c.stats.CO}) - 10% DP(${dpPenalty}) - Shock(${shockRating}) = ${targetPct}% • Clinical Death Revival Window = 80% (-20%/hr)`;

    narrative = `Suffering ${recentDp} inflicted Damage Points under ${shockRating} Shock Rating in ${sceneTitle}, ${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}) fights to hold consciousness against Constitution ${c.stats.CO}. ${
      passed
        ? `Their ${c.xeno.staminaFlavor} anchors them through blinding pain (roll ${roll} <= ${targetPct}%), stabilizing vitals for ${estRecoveryDays}-day recovery under ${careTier.replace('_', ' ')}.`
        : `Neurological shock spikes past threshold (roll ${roll} vs ${targetPct}%), pitching ${c.name} into unconsciousness unless immediate ${c.speciesLabel}-compatible triage is applied!`
    }`;
  } else if (eventId === 'skill_trial') {
    const adversity = Math.max(1, Number(params.adversity ?? 6));
    const difficultyFactor = Math.max(0.5, Number(params.difficultyFactor ?? 2));
    const focusArea = params.focusArea || 'attribute_average';

    let skillValue = Math.round(
      (c.stats.PS + c.stats.AG + c.stats.CO + c.stats.PR + c.stats.WS + c.stats.IT + c.stats.MC + c.stats.IN) / 8
    );
    let skillName = 'Attribute Average';
    if (focusArea === 'survival') {
      const match = c.sheetSkills.find((s) => s.baseName === 'Survival Science');
      skillValue = match?.aptitude ?? c.stats.IT;
      skillName = match?.name || 'Survival Science';
    } else if (focusArea === 'perception') {
      skillValue = c.stats.PR;
      skillName = 'Perception (PR)';
    } else if (focusArea === 'mental_control') {
      skillValue = c.stats.MC;
      skillName = 'Mental Control (MC)';
    } else if (focusArea === 'medical') {
      const match = c.sheetSkills.find((s) => s.baseName === 'Medical Science');
      skillValue = match?.aptitude ?? c.stats.IT;
      skillName = match?.name || 'Medical Science';
    }

    targetPct = lookupTable2_1SkillTargetPct(skillValue, adversity);
    const divisor = lookupTable2_6TimeDivisor(skillValue, difficultyFactor);
    const passed = roll <= targetPct;

    outcomeLabel = passed
      ? `Task Succeeded (${roll} <= ${targetPct}%)`
      : `Complication (${roll} vs ${targetPct}%)`;
    severity = passed ? 'emerald' : 'amber';

    metrics = [
      { label: 'Focus Rating', value: `${skillName}: ${skillValue}` },
      { label: 'Table #2.1 Chance', value: `${targetPct}% (Adversity ${adversity})` },
      { label: 'Table #2.6 Divisor', value: `×${divisor} Time Speed` },
      { label: 'Perf. Point Tick', value: passed ? '+1 Earned' : 'Attempt Logged' }
    ];
    formulaBreakdown = `Table #2.1(${skillName}=${skillValue}, Adversity=${adversity}) -> ${targetPct}% • Table #2.6 Time Divisor = ${divisor}`;

    narrative = `Drawing on their training as a ${c.occupation} (${skillName} ${skillValue}, IT ${c.stats.IT}, PR ${c.stats.PR}), ${c.ageDescriptor} ${c.name} tackles an Adversity ${adversity} task amid ${sceneTitle}. ${
      passed
        ? `They execute with crisp precision (roll ${roll} <= ${targetPct}%), cutting completion time by Table #2.6 factor ${divisor} and earning a Performance Point tick.`
        : `Unexpected interference from ${sceneTitle} stalls the attempt (roll ${roll} vs ${targetPct}%), forcing a cautious fallback.`
    }`;
  } else {
    // aging_milestone
    const yearsElapsed = Math.max(1, Number(params.yearsElapsed ?? 5));
    const projectedAge = c.age + yearsElapsed;
    const projectedInfo = getCharacterAgeInfo({ ...rawChar, raceKey: c.raceKey, vitals: { age: projectedAge } });
    const lifespanPct = projectedInfo.lifespan
      ? Math.round((projectedAge / projectedInfo.lifespan) * 100)
      : 20;

    // Older brackets trim physical resilience save vs Constitution + Mental Control
    const ageStrain = lifespanPct > 80 ? -25 : lifespanPct > 60 ? -10 : +10;
    targetPct = clampPct(Math.round((c.stats.CO + c.stats.MC) / 2) + ageStrain);
    const passed = roll <= targetPct;

    outcomeLabel = `${projectedInfo.bracket} Stage (Age ${projectedAge})`;
    severity = passed ? 'emerald' : lifespanPct >= 85 ? 'rose' : 'amber';

    metrics = [
      { label: 'Age Progression', value: `${c.age} -> ${projectedAge} yrs` },
      { label: 'Table #2.8 Stage', value: projectedInfo.bracket },
      { label: 'Lifespan Ceiling', value: projectedInfo.lifespan ? `${projectedInfo.lifespan} yrs (${lifespanPct}%)` : 'Ageless / Uncharted' },
      { label: 'Vitality Check', value: `${roll} vs ${targetPct}%` }
    ];
    formulaBreakdown = `Table #2.8(${c.speciesLabel}): Adult=${RACIAL_AGE_VARIANCE_TABLE_2_8[c.raceKey]?.adult ?? '—'}, Middle=${RACIAL_AGE_VARIANCE_TABLE_2_8[c.raceKey]?.middle ?? '—'}, Lifespan=${projectedInfo.lifespan ?? '—'} • Save=${targetPct}%`;

    narrative = `${yearsElapsed} years pass beyond ${sceneTitle}, advancing ${c.name} (${c.speciesLabel} ${c.occupation}) from age ${c.age} to ${projectedAge} (${projectedInfo.bracket} stage). ${
      passed
        ? `Sustained by CO ${c.stats.CO} and MC ${c.stats.MC} alongside ${c.xeno.staminaFlavor}, they carry the years gracefully (roll ${roll} <= ${targetPct}%), sharpening field wisdom without severe attrition.`
        : `Entering ${lifespanPct}% of an expected ${c.speciesLabel} lifespan wears heavily on their ${c.xeno.anatomyCue} (roll ${roll} vs ${targetPct}%), prompting -5% physical wear unless countered by genetic therapy.`
    }`;
  }

  return {
    id: `life-${c.id}-${Date.now()}-${roll}`,
    eventId: eventMeta.id,
    eventTitle: eventMeta.title,
    tableCitation: eventMeta.citation,
    character: c,
    roll,
    isManualRoll,
    targetPct,
    margin: targetPct - roll,
    passed: roll <= targetPct,
    outcomeLabel,
    severity,
    metrics,
    formulaBreakdown,
    performanceTick: roll <= targetPct,
    narrative
  };
}

/**
 * Combines individual resolved Character Life narratives into a clean table read-aloud script.
 */
export function buildCombinedReadAloudScript(results = [], adventure, scene, eventTitle) {
  if (!results || results.length === 0) return '';
  const header = `${adventure?.title || 'Genesis Campaign'} — ${scene?.title || 'Active Scene'} [${eventTitle}]`;
  const lines = results.map((r) => `${r.character.name}: ${r.narrative}`);
  return `${header}\n\n${lines.join('\n\n')}`;
}
