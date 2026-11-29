import { createDiceRoller } from './dice.js';
import { lookupTable2_1RawValue, lookupTable2_1SkillTargetPct } from './tables/lifeTables.js';
import {
  INTERSTELLAR_FLIGHT_MATRIX,
  INTERSTELLAR_MATRIX_HEADERS,
  MASTER_STAR_CATALOG,
  PLANETARY_DOSSIERS
} from './tables/starCatalog.js';
import type {
  AstrogationCheckInput,
  AstrogationCheckResult,
  AstrogationHazardId,
  AstrogationRouteTierId,
  FlightTransitInput,
  FlightTransitResult,
  FormattedDuration,
  ShipProfilePreset,
  StarSystemPreset
} from './types.js';

export {
  MASTER_STAR_CATALOG,
  INTERSTELLAR_MATRIX_HEADERS,
  INTERSTELLAR_FLIGHT_MATRIX,
  PLANETARY_DOSSIERS
};

const solEntry = MASTER_STAR_CATALOG.find((s) => s.name.startsWith('Sol'))!;
const alphaCentauriEntry = MASTER_STAR_CATALOG.find((s) => s.name === 'Alpha Centauri')!;
const remainingCatalogEntries = MASTER_STAR_CATALOG.filter(
  (s) => s !== solEntry && s !== alphaCentauriEntry
);

export const SUBLIGHT_WAYPOINTS: StarSystemPreset[] = [
  {
    name: 'Carakuss',
    quadrant: 'C25-1',
    quadrantLetter: 'C',
    category: 'Planetary Orbit Waypoint',
    counterpart: '70 Ophiuchi A IV',
    constellation: 'Ophiuchus',
    spectralClass: 'K0 IV',
    distFromSolLy: 16.641,
    x: 0.39001581,
    y: -16.62,
    z: 0.73,
    notes: 'Low Kaa homeworld (~1 AU orbit in Constella B; inside planetary Counterpoise)',
    alignment: 'First Sphere / PSF Member',
    aliases: ['Carakuss Surface', 'Carakuss Low Orbit'],
    isSublightWaypoint: true
  },
  {
    name: 'Constella B - High Orbit',
    quadrant: 'C25-1',
    quadrantLetter: 'C',
    category: 'Counterpoise Jump Perimeter',
    counterpart: '70 Ophiuchi Counterpoise',
    constellation: 'Ophiuchus',
    spectralClass: 'K0 IV',
    distFromSolLy: 16.641,
    x: 0.3900316225,
    y: -16.62,
    z: 0.73,
    notes: 'Safe DWarp jump threshold clearing planetary Counterpoise (~1.00 AU from Carakuss)',
    alignment: 'First Sphere / PSF Member',
    aliases: ['Constella B High Orbit', 'Carakuss Counterpoise'],
    isSublightWaypoint: true
  },
  {
    name: 'Custom Coordinates',
    quadrant: 'Custom',
    quadrantLetter: 'Custom',
    category: 'Manual Vector',
    x: 0.0,
    y: 0.0,
    z: 0.0,
    notes: 'Input custom 3D galactic coordinates manually (light-years from Sol)'
  }
];

export const PRESET_SYSTEMS: StarSystemPreset[] = [
  solEntry,
  alphaCentauriEntry,
  ...remainingCatalogEntries,
  ...SUBLIGHT_WAYPOINTS
];

export const PRESET_SHIPS: ShipProfilePreset[] = [
  {
    name: 'Andromedian Class Explorer (Default)',
    vMax: 30000,
    power: 60,
    coreMass: 10,
    dampeners: 9,
    description: 'Fast military/exploration vessel. High-tier inertial dampeners and standard tuned DWarp core.'
  },
  {
    name: 'Heavy High-Liner (Commercial Freight)',
    vMax: 3000,
    power: 45,
    coreMass: 18,
    dampeners: 3,
    description: 'Older bulk cargo and passenger high-liner. Slower sub-light cruise and heavy core mass.'
  },
  {
    name: 'Standard Transport / Corvette',
    vMax: 8000,
    power: 55,
    coreMass: 12,
    dampeners: 5,
    description: 'Typical civilian or colonial vessel. Moderate cruising speed and balanced core efficiency.'
  },
  {
    name: 'Fast Courier / Interceptor',
    vMax: 18000,
    power: 65,
    coreMass: 9,
    dampeners: 7,
    description: 'Rapid dispatch vessel with tuned acceleration and high sub-light velocity.'
  },
  {
    name: 'Ultra-Sprint Racer / Experimental',
    vMax: 30000,
    power: 70,
    coreMass: 8,
    dampeners: 11,
    description: 'Maximum permitted sub-light velocity craft with top-tier military grade G-dampeners.'
  },
  {
    name: 'Custom Ship Profile',
    vMax: 30000,
    power: 60,
    coreMass: 10,
    dampeners: 9,
    description: 'Manually configure drive output, core mass, speed, and dampener G-limits.'
  }
];

/**
 * Canonical Caudex Regulum Star Travel Constants:
 * - 1 light-year = 9.4607304725808e12 km (used directly in the rulebook Step 4 warp equation:
 *   T_warp = DeltaRatio * (Distance_ly * 9.46073e12) / VelocityMax_m_s, yielding 5.6 hrs for 4.6 ly at 30,000 m/s).
 * - Reference core baseline: P_0 = 120 MW, M_0 = 20 kg; average vessel has P^a = 60 MW, M^a = 10 kg,
 *   giving P/P_0 + M/M_0 = 0.5 + 0.5 = 1.0 -> Standard DeltaRatio = 0.00139 / 100 = 1.39e-5.
 * - Supercritical Fizzing / Court Crunch threshold: compressing DeltaRatio to <= 1.39e-8 triggers runaway
 *   micro-singularity evaporation and core implosion.
 */
export const KM_PER_LY = 9.4607304725808e12;
export const METERS_PER_LY = 9.4607304725808e15;
export const AU_PER_LY = 63241.07708427;
export const REFERENCE_POWER_OUTPUT = 120.0; // P_0 = 120 MW
export const REFERENCE_CORE_MASS = 20.0; // M_0 = 20 kg
export const STANDARD_POWER_OUTPUT = 60.0; // P^a = 60 MW (average ship)
export const STANDARD_CORE_MASS = 10.0; // M^a = 10 kg (average ship)
export const STANDARD_DELTA_RATIO = 0.0000139; // 1.39 x 10^-5
export const CRITICAL_CRUNCH_THRESHOLD = 0.0000000139; // 1.39 x 10^-8

export const ASTROGATION_ROUTE_TIERS: Array<{
  id: AstrogationRouteTierId;
  label: string;
  adversity: number;
  description: string;
}> = [
  {
    id: 'charted_first_sphere',
    label: 'Charted First Sphere Beacon Lane',
    adversity: 2,
    description: 'Established PSF highliner corridor with active astrogation beacons and current telemetry.'
  },
  {
    id: 'colonial_border',
    label: 'Colonial / Outer First Sphere Vector',
    adversity: 5,
    description: 'Standard inhabited sector jump requiring routine gravitational drift calibration.'
  },
  {
    id: 'second_sphere',
    label: 'Second Sphere / Restricted Enclave',
    adversity: 10,
    description: 'Non-standard alien beacon protocols, CSEP-restricted worlds, or Guild-controlled lanes.'
  },
  {
    id: 'deep_frontier',
    label: 'Deep Frontier / Perimeter Survey (>50 ly)',
    adversity: 20,
    description: 'Long-baseline wormhole drift, cluster/nebula interference, or sparse survey buoys.'
  },
  {
    id: 'uncharted_anomaly',
    label: 'Uncharted System / Blind Jump',
    adversity: 40,
    description: 'Unsurveyed mass distribution with unknown planetary Counterpoise boundaries.'
  }
];

export const ASTROGATION_HAZARDS: Array<{
  id: AstrogationHazardId;
  label: string;
  modifier: number;
  description: string;
}> = [
  {
    id: 'deltawarp_sensor',
    label: 'Calibrated Deltawarp Sensor Array (Table #10.22)',
    modifier: -2,
    description: 'High-resolution gravimetric sensor suite reduces drift uncertainty (min Adversity 1).'
  },
  {
    id: 'outdated_chart',
    label: 'Outdated / Partial Astrogation Chart',
    modifier: 10,
    description: 'Stale orbital ephemeris or incomplete SAGE survey cushion.'
  },
  {
    id: 'combat_duress',
    label: 'Emergency Plot Under Fire / Duress',
    modifier: 10,
    description: 'Rushed vector lock during pursuit, system damage, or combat evasion.'
  },
  {
    id: 'gravity_well_fringe',
    label: 'Outer Gravity-Well / Counterpoise Skim',
    modifier: 20,
    description: 'Exit hole pulled inward toward primary mass; requires rapid course-correction tricks.'
  },
  {
    id: 'no_chart',
    label: 'Missing Astrogation Chart (Raw Triangulation)',
    modifier: 30,
    description: 'Plotting without a Table #10.6 Astrogation Chart database via raw optical/radio astronomy.'
  },
  {
    id: 'inside_counterpoise',
    label: 'Illegal Jump Inside Planetary Counterpoise',
    modifier: 50,
    description: 'Suicidal deep-well warp; failure pulls exit aperture into planetary crust or triggers Court Crunch.'
  }
];

export function normalizeLocationQuery(str?: string): string {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function findSystemByNameOrFragment(query?: string): StarSystemPreset | undefined {
  const q = normalizeLocationQuery(query);
  if (!q) return undefined;
  const candidates = PRESET_SYSTEMS.filter((s) => s.name !== 'Custom Coordinates');
  if (q === 'custom coordinates' || q === 'custom') {
    return PRESET_SYSTEMS.find((s) => s.name === 'Custom Coordinates');
  }
  return (
    candidates.find((s) => normalizeLocationQuery(s.name) === q) ||
    candidates.find((s) => (s.aliases || []).some((a) => normalizeLocationQuery(a) === q)) ||
    candidates.find((s) => normalizeLocationQuery(s.quadrant) === q) ||
    candidates.find((s) => normalizeLocationQuery(s.name).includes(q)) ||
    candidates.find((s) => (s.aliases || []).some((a) => normalizeLocationQuery(a).includes(q))) ||
    candidates.find((s) => normalizeLocationQuery(s.counterpart).includes(q)) ||
    candidates.find((s) => normalizeLocationQuery(s.notes).includes(q))
  );
}

function findShipByNameOrFragment(query?: string): ShipProfilePreset | undefined {
  if (!query) return undefined;
  const lower = query.toLowerCase().trim();
  return (
    PRESET_SHIPS.find((s) => s.name.toLowerCase() === lower) ||
    PRESET_SHIPS.find((s) => s.name.toLowerCase().includes(lower))
  );
}

export function formatTransitDuration(totalSec: number): FormattedDuration {
  if (!Number.isFinite(totalSec) || totalSec < 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalHours: '0.00' };
  }
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = Math.round(totalSec % 60);
  const totalHours = (totalSec / 3600).toFixed(2);
  return { days, hours, minutes, seconds, totalHours };
}

export function recommendAstrogationRouteTier(
  origin?: StarSystemPreset,
  dest?: StarSystemPreset,
  distLyNum = 0
): AstrogationRouteTierId {
  const combinedAlignment = `${origin?.alignment || ''} ${dest?.alignment || ''}`.toLowerCase();
  const combinedCat = `${origin?.category || ''} ${dest?.category || ''}`.toLowerCase();
  if (distLyNum > 50 || combinedAlignment.includes('deep frontier') || combinedAlignment.includes('anchor')) {
    return 'deep_frontier';
  }
  if (combinedAlignment.includes('second sphere') || combinedAlignment.includes('pirate') || combinedAlignment.includes('conflict')) {
    return 'second_sphere';
  }
  if (combinedAlignment.includes('frontier') || combinedAlignment.includes('border') || combinedCat.includes('colony') || distLyNum > 20) {
    return 'colonial_border';
  }
  return 'charted_first_sphere';
}

export function resolveAstrogationCheck(input: AstrogationCheckInput = {}): AstrogationCheckResult {
  const procedure: 1 | 2 = input.procedure === 1 ? 1 : 2;
  const skillName = input.skillName || 'Navigation (Astrogation)';
  const skillCategory: 'TECH' | 'SCI' = input.skillCategory === 'SCI' ? 'SCI' : 'TECH';
  const skillAptitude = Math.max(1, Math.min(150, Math.round(Number(input.skillAptitude ?? 65))));
  const categoryExperience = Math.max(0, Math.min(150, Math.round(Number(input.categoryExperience ?? 15))));
  const combinedSkill = skillAptitude + categoryExperience;

  const autoTier = recommendAstrogationRouteTier(
    input.originSystem,
    input.destSystem,
    Number(input.distLyNum ?? 0)
  );
  const routeTierId: AstrogationRouteTierId = input.routeTier || autoTier;
  const routeDef =
    ASTROGATION_ROUTE_TIERS.find((t) => t.id === routeTierId) || ASTROGATION_ROUTE_TIERS[0];

  const uniqueHazardIds = Array.from(new Set(input.hazards || []));
  const appliedHazards = uniqueHazardIds
    .map((id) => ASTROGATION_HAZARDS.find((h) => h.id === id))
    .filter((h): h is (typeof ASTROGATION_HAZARDS)[number] => Boolean(h))
    .map((h) => ({ id: h.id, label: h.label, modifier: h.modifier }));

  const hazardSum = appliedHazards.reduce((acc, h) => acc + h.modifier, 0);
  const extraAdv = Math.round(Number(input.extraAdversity ?? 0));
  const totalAdversity = Math.max(1, routeDef.adversity + hazardSum + extraAdv);

  const table2_1Raw = lookupTable2_1RawValue(combinedSkill, totalAdversity);
  const table2_1Target = lookupTable2_1SkillTargetPct(combinedSkill, totalAdversity);
  const baseSkillTimeTurns = Math.max(1, Number(input.baseSkillTimeTurns ?? 10));
  const timeRequiredTurns = Number((baseSkillTimeTurns / Math.max(0.1, table2_1Raw)).toFixed(2));

  const roller = createDiceRoller({
    manualRolls: input.manualRoll !== undefined ? [Number(input.manualRoll)] : undefined,
    rngSeed: input.rngSeed
  });
  const roll = roller.rollD100(`${skillName} Astrogation Plot (Procedure ${procedure})`);

  const modifiedRoll = procedure === 1 ? roll + totalAdversity : roll;
  const effectiveTarget = procedure === 1 ? skillAptitude : table2_1Target;
  const passed = modifiedRoll <= effectiveTarget;
  const margin = effectiveTarget - modifiedRoll;

  const insideCounterpoise = uniqueHazardIds.includes('inside_counterpoise');
  let outcomeTier: AstrogationCheckResult['outcomeTier'] = 'nominal_lock';
  let driftAu = 0;
  let outcomeSummary =
    'Clean Einstein-Rosen vector lock. Vessel emerges outside target Counterpoise on nominal schedule.';

  if (passed && input.isCrunch) {
    outcomeTier = 'gravity_crunch';
    outcomeSummary =
      'Vector plotted, but supercritical DeltaRatio (<= 1.39e-8) will induce runaway rod fizzing and a Court Crunch upon engagement!';
  } else if (!passed) {
    const missBy = Math.abs(margin);
    if ((insideCounterpoise && missBy > 10) || input.isCrunch) {
      outcomeTier = 'gravity_crunch';
      driftAu = 0;
      outcomeSummary = insideCounterpoise
        ? 'Catastrophic Counterpoise failure! Gravitational pull drags the exit wormhole beneath the planetary crust or triggers core fizzing.'
        : 'Supercritical core cascade! Micro-singularity fizzing escalates toward a Court Crunch.';
    } else if (missBy <= 20 && roll < 96) {
      outcomeTier = 'minor_drift';
      driftAu = Math.max(1, Math.min(12, Math.ceil(missBy / 3)));
      outcomeSummary = `Off-axis gravitational drift (+${driftAu} AU from Counterpoise perimeter). Re-plot (${timeRequiredTurns} turns) or burn sub-light inward.`;
    } else {
      outcomeTier = 'cascade_abort';
      driftAu = Math.max(5, Math.min(30, Math.ceil(missBy / 2)));
      outcomeSummary = `Wormhole vector lock failed (missed by ${missBy}). Drive safety interlocks abort jump after ${timeRequiredTurns} turns; core rods sustain minor gamma-ray fizzing wear.`;
    }
  }

  const formulas = [
    procedure === 1
      ? `Proc 1 (Simple): roll(${roll}) + adversity(${totalAdversity}) = ${modifiedRoll} <= aptitude(${skillAptitude}) -> ${passed ? 'PASS' : 'FAIL'}`
      : `Proc 2 (Table #2.1): combined(${combinedSkill}) vs adversity(${totalAdversity}) -> target ${table2_1Target}%; roll ${roll} <= ${table2_1Target} -> ${passed ? 'PASS' : 'FAIL'}`,
    `Plotting Time = ${baseSkillTimeTurns} base turns / ${table2_1Raw} (Table #2.1) = ${timeRequiredTurns} turns`
  ];

  const mathAudit = roller.buildMathAudit({
    tablesConsulted: [
      'Caudex Regulum — Star Travel & Astro-Navigation Rules',
      'Table #2.1 Skill Resolution'
    ],
    modifiers: [
      { label: 'Skill', value: `${skillName} (${skillCategory})` },
      { label: 'Skill Aptitude', value: skillAptitude },
      { label: 'Category Experience', value: categoryExperience },
      { label: `Route Tier (${routeDef.label})`, value: routeDef.adversity },
      ...appliedHazards.map((h) => ({ label: h.label, value: h.modifier })),
      ...(extraAdv !== 0 ? [{ label: 'Situational Modifier', value: extraAdv }] : []),
      { label: 'Total Adversity', value: totalAdversity }
    ],
    formulas,
    effectiveTarget
  });

  return {
    procedure,
    skillName,
    skillCategory,
    skillAptitude,
    categoryExperience,
    combinedSkill,
    routeTier: routeTierId,
    routeTierLabel: routeDef.label,
    baseRouteAdversity: routeDef.adversity,
    appliedHazards,
    totalAdversity,
    effectiveTarget,
    table2_1Value: table2_1Raw,
    roll,
    modifiedRoll,
    passed,
    margin,
    outcomeTier,
    outcomeSummary,
    driftAu,
    timeRequiredTurns,
    mathAudit
  };
}

/**
 * Deterministic Star Travel & Delta-Warp Astrogation Calculator (Caudex Regulum — Star Travel).
 * Shared identically between /machina/ FlightCalculator.jsx and theEngine MCP `flight_calculate_transit`.
 */
export function calculateStellarTransit(input: FlightTransitInput = {}): FlightTransitResult {
  const originMatch = findSystemByNameOrFragment(input.originPreset);
  const destMatch = findSystemByNameOrFragment(input.destPreset);
  const shipMatch = findShipByNameOrFragment(input.shipPreset);

  const originDefault = originMatch || PRESET_SYSTEMS[0];
  const destDefault = destMatch || PRESET_SYSTEMS[1];
  const shipDefault = shipMatch || PRESET_SHIPS[0];

  const originX = input.originX !== undefined ? Number(input.originX) : originDefault.x;
  const originY = input.originY !== undefined ? Number(input.originY) : originDefault.y;
  const originZ = input.originZ !== undefined ? Number(input.originZ) : originDefault.z;

  const destX = input.destX !== undefined ? Number(input.destX) : destDefault.x;
  const destY = input.destY !== undefined ? Number(input.destY) : destDefault.y;
  const destZ = input.destZ !== undefined ? Number(input.destZ) : destDefault.z;

  const vMax = input.vMax !== undefined ? Number(input.vMax) : shipDefault.vMax;
  const power = input.power !== undefined ? Number(input.power) : shipDefault.power;
  const coreMass = input.coreMass !== undefined ? Number(input.coreMass) : shipDefault.coreMass;
  const dampeners = input.dampeners !== undefined ? Number(input.dampeners) : shipDefault.dampeners;
  const isRoundTrip = Boolean(input.isRoundTrip);

  const dX = destX - originX;
  const dY = destY - originY;
  const dZ = destZ - originZ;

  const distLyNum = Math.sqrt(dX * dX + dY * dY + dZ * dZ);
  const distKmNum = distLyNum * KM_PER_LY;
  const distMetersNum = distLyNum * METERS_PER_LY;

  const pTerm = power > 0 ? power / REFERENCE_POWER_OUTPUT : 0.5;
  const mTerm = coreMass > 0 ? coreMass / REFERENCE_CORE_MASS : 0.5;
  const denominator = 100 * (pTerm + mTerm);
  const computedDeltaRatio =
    input.deltaRatioOverride !== undefined
      ? Number(input.deltaRatioOverride)
      : denominator > 0
        ? 0.00139 / denominator
        : STANDARD_DELTA_RATIO;

  // Supercritical Fizzing / Court Crunch occurs when DeltaRatio is compressed at or beyond 1.39 x 10^-8
  const isCrunch = computedDeltaRatio > 0 && computedDeltaRatio <= CRITICAL_CRUNCH_THRESHOLD;

  const safeVMax = vMax > 0 ? vMax : 1000;
  const warpTimeSeconds = computedDeltaRatio * (distKmNum / safeVMax);

  // Canonical Step 6 equation: T_accel = (4 * VelocityMax) / (InertialDampeners + 1)
  const safeDampeners = dampeners >= 0 ? dampeners : 0;
  const accelTimeSeconds = (4 * safeVMax) / (safeDampeners + 1);

  const oneWaySeconds = warpTimeSeconds + accelTimeSeconds;
  const multiplier = isRoundTrip ? 2 : 1;
  const totalSeconds = oneWaySeconds * multiplier;

  const recommendedRouteTier = recommendAstrogationRouteTier(originDefault, destDefault, distLyNum);
  const astrogationCheck = input.astrogation
    ? resolveAstrogationCheck({
        ...input.astrogation,
        originSystem: originDefault,
        destSystem: destDefault,
        distLyNum,
        isCrunch
      })
    : undefined;

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: [
      'Caudex Regulum — Star Travel & Delta-Warp Equations',
      'Caudex Centia — 55-System Master Astrographic Star Catalog',
      'Standard Vessel Drive & Dampener Profiles'
    ],
    modifiers: [
      { label: 'Origin', value: `${originDefault.name} [${originDefault.quadrant}] (${originX}, ${originY}, ${originZ})` },
      { label: 'Destination', value: `${destDefault.name} [${destDefault.quadrant}] (${destX}, ${destY}, ${destZ})` },
      { label: 'Distance (ly)', value: Number(distLyNum.toFixed(4)) },
      { label: 'Power Output P (MW, P_0=120)', value: power },
      { label: 'Core Mass M (kg, M_0=20)', value: coreMass },
      { label: 'Vmax (m/s)', value: safeVMax },
      { label: 'G-Dampeners', value: safeDampeners },
      { label: 'Round Trip Multiplier', value: multiplier }
    ],
    formulas: [
      `Distance = sqrt((${dX.toFixed(2)})^2 + (${dY.toFixed(2)})^2 + (${dZ.toFixed(2)})^2) = ${distLyNum.toFixed(3)} ly (${distKmNum.toExponential(3)} km)`,
      `DeltaRatio = 0.00139 / (100 * (${pTerm.toFixed(3)} + ${mTerm.toFixed(3)})) = ${computedDeltaRatio.toExponential(4)}`,
      `T_warp = ${computedDeltaRatio.toExponential(4)} * (${distKmNum.toExponential(3)} / ${safeVMax}) = ${warpTimeSeconds.toFixed(2)}s (${(warpTimeSeconds / 3600).toFixed(2)}h)`,
      `T_accel = (4 * ${safeVMax}) / (${safeDampeners} + 1) = ${accelTimeSeconds.toFixed(2)}s (${(accelTimeSeconds / 3600).toFixed(2)}h)`,
      `CrunchHazard = ${isCrunch} (triggers when DeltaRatio <= ${CRITICAL_CRUNCH_THRESHOLD.toExponential(2)})`
    ]
  });

  return {
    origin: {
      name: originMatch ? originMatch.name : input.originPreset || originDefault.name,
      quadrant: originDefault.quadrant,
      x: originX,
      y: originY,
      z: originZ
    },
    destination: {
      name: destMatch ? destMatch.name : input.destPreset || destDefault.name,
      quadrant: destDefault.quadrant,
      x: destX,
      y: destY,
      z: destZ
    },
    ship: {
      name: shipMatch ? shipMatch.name : input.shipPreset || shipDefault.name,
      vMax: safeVMax,
      powerMw: power,
      coreMassKg: coreMass,
      dampenersG: safeDampeners
    },
    isRoundTrip,
    dX: dX.toFixed(2),
    dY: dY.toFixed(2),
    dZ: dZ.toFixed(2),
    distLy: distLyNum.toFixed(3),
    distKm: distKmNum.toExponential(3),
    distMeters: distMetersNum.toExponential(3),
    distLyNum,
    distKmNum,
    distMetersNum,
    deltaRatio: computedDeltaRatio.toExponential(4),
    deltaRatioNum: computedDeltaRatio,
    isCrunch,
    crunchThreshold: CRITICAL_CRUNCH_THRESHOLD,
    warpTime: formatTransitDuration(warpTimeSeconds * multiplier),
    accelTime: formatTransitDuration(accelTimeSeconds * multiplier),
    totalTrip: formatTransitDuration(totalSeconds),
    warpTimeSeconds: warpTimeSeconds * multiplier,
    accelTimeSeconds: accelTimeSeconds * multiplier,
    oneWaySeconds,
    totalSeconds,
    recommendedRouteTier,
    ...(astrogationCheck ? { astrogationCheck } : {}),
    mathAudit
  };
}
