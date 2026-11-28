import { createDiceRoller } from './dice.js';
import type {
  FlightTransitInput,
  FlightTransitResult,
  FormattedDuration,
  ShipProfilePreset,
  StarSystemPreset
} from './types.js';

export const PRESET_SYSTEMS: StarSystemPreset[] = [
  { name: 'Sol (Earth / Core Worlds)', quadrant: 'C27-1', x: 0.0, y: 0.0, z: 0.0, notes: 'Terran Home System' },
  { name: 'Alpha Centauri (Toliman / Proxima)', quadrant: 'C27-2', x: -1.6, y: -1.3, z: -3.8, notes: 'Nearest interstellar colony (4.37 ly)' },
  { name: "Barnard's Star", quadrant: 'C27-3', x: -0.1, y: 5.9, z: 0.5, notes: '5.96 ly from Sol' },
  { name: 'Wolf 359', quadrant: 'C27-4', x: -4.1, y: 4.4, z: 5.1, notes: '7.86 ly from Sol' },
  { name: 'Sirius (Alpha Canis Majoris)', quadrant: 'C28-1', x: -3.4, y: -2.5, z: -7.3, notes: '8.60 ly from Sol' },
  { name: 'Epsilon Eridani (Talemeed Border)', quadrant: 'C26-1', x: 6.2, y: -3.1, z: -7.7, notes: '10.50 ly from Sol' },
  { name: 'Procyon (Alpha Canis Minoris)', quadrant: 'C28-2', x: -3.5, y: 9.8, z: 5.1, notes: '11.46 ly from Sol' },
  { name: 'Tau Ceti', quadrant: 'C26-2', x: 4.5, y: -3.9, z: -9.9, notes: '11.90 ly from Sol' },
  { name: 'Altair (C37-2)', quadrant: 'C37-2', x: 11.2, y: 7.4, z: 8.5, notes: '16.73 ly from Sol' },
  { name: 'Vega (Alpha Lyrae)', quadrant: 'C38-1', x: 15.4, y: 11.2, z: 16.2, notes: '25.04 ly from Sol' },
  { name: 'Arcturus (Alpha Boötis)', quadrant: 'C38-2', x: 1.5, y: 32.1, z: 18.2, notes: '36.70 ly from Sol' },
  { name: 'Talemeed Outpost (Pleiades Fringe)', quadrant: 'A45+2', x: -42.0, y: -18.5, z: -22.0, notes: '50.98 ly from Sol' },
  { name: 'Constella B', quadrant: 'C25-1', x: 8.4, y: -5.2, z: -11.6, notes: 'K0 IV system primary star (15.24 ly from Sol)' },
  { name: 'Carakuss', quadrant: 'C25-1', x: 8.40001581, y: -5.2, z: -11.6, notes: 'Low Kaa homeworld (~1 AU orbit in Constella B)' },
  { name: 'Constella B - High Orbit', quadrant: 'C25-1', x: 8.40003163, y: -5.2, z: -11.6, notes: 'Safe DWarp jump threshold clearing gravity well (~1 AU from Carakuss)' },
  { name: 'Custom Coordinates', quadrant: 'Custom', x: 0.0, y: 0.0, z: 0.0, notes: 'Input custom coordinates manually' }
];

export const PRESET_SHIPS: ShipProfilePreset[] = [
  {
    name: 'Andromedian Class Explorer (Default)',
    vMax: 30000,
    power: 60,
    coreMass: 10,
    dampeners: 9,
    description: 'Fast military/exploration vessel. High-tier inertial dampeners and tuned DWarp core.'
  },
  {
    name: 'Heavy High-Liner (Commercial Freight)',
    vMax: 3000,
    power: 45,
    coreMass: 18,
    dampeners: 3,
    description: 'Older bulk cargo carrier. Slower sub-light cruise and heavy core mass.'
  },
  {
    name: 'Standard Transport / Corvette',
    vMax: 8000,
    power: 55,
    coreMass: 12,
    dampeners: 5,
    description: 'Typical civilian vessel. Moderate cruising speed and balanced core efficiency.'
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

export const METERS_PER_LY = 9.4607304725808e15;
export const STANDARD_POWER_OUTPUT = 60.0; // P^a = 60 MW
export const STANDARD_CORE_MASS = 10.0; // M^a = 10 kg
export const STANDARD_DELTA_RATIO = 0.0000139; // 1.39 x 10^-5
export const CRITICAL_CRUNCH_THRESHOLD = 0.0000000139; // 1.39 x 10^-8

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

function findSystemByNameOrFragment(query?: string): StarSystemPreset | undefined {
  if (!query) return undefined;
  const lower = query.toLowerCase().trim();
  return (
    PRESET_SYSTEMS.find((s) => s.name.toLowerCase() === lower) ||
    PRESET_SYSTEMS.find((s) => s.name.toLowerCase().includes(lower))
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
  const distMetersNum = distLyNum * METERS_PER_LY;

  const pTerm = power > 0 ? power / STANDARD_POWER_OUTPUT : 1;
  const mTerm = coreMass > 0 ? coreMass / STANDARD_CORE_MASS : 1;
  const denominator = 100 * (pTerm + mTerm);
  const computedDeltaRatio =
    input.deltaRatioOverride !== undefined
      ? Number(input.deltaRatioOverride)
      : denominator > 0
        ? 0.00139 / denominator
        : STANDARD_DELTA_RATIO;

  const isCrunch = computedDeltaRatio > CRITICAL_CRUNCH_THRESHOLD;

  const safeVMax = vMax > 0 ? vMax : 1000;
  const warpTimeSeconds = computedDeltaRatio * (distMetersNum / safeVMax);

  const gFactor = (dampeners + 1) * 4;
  const accelTimeSeconds = (safeVMax / gFactor) * 16;

  const oneWaySeconds = warpTimeSeconds + accelTimeSeconds;
  const multiplier = isRoundTrip ? 2 : 1;
  const totalSeconds = oneWaySeconds * multiplier;

  const mathAudit = createDiceRoller().buildMathAudit({
    tablesConsulted: [
      'Caudex Regulum — Star Travel & Delta-Warp Equations',
      'Known Star System Astrogation Presets',
      'Standard Vessel Drive & Dampener Profiles'
    ],
    modifiers: [
      { label: 'Origin', value: `${originDefault.name} (${originX}, ${originY}, ${originZ})` },
      { label: 'Destination', value: `${destDefault.name} (${destX}, ${destY}, ${destZ})` },
      { label: 'Distance (ly)', value: Number(distLyNum.toFixed(4)) },
      { label: 'Power Output (MW)', value: power },
      { label: 'Core Mass (kg)', value: coreMass },
      { label: 'Vmax (m/s)', value: safeVMax },
      { label: 'G-Dampeners', value: dampeners },
      { label: 'Round Trip Multiplier', value: multiplier }
    ],
    formulas: [
      `Distance = sqrt((${dX.toFixed(2)})^2 + (${dY.toFixed(2)})^2 + (${dZ.toFixed(2)})^2) = ${distLyNum.toFixed(3)} ly (${distMetersNum.toExponential(3)} m)`,
      `DeltaRatio = 0.00139 / (100 * (${pTerm.toFixed(3)} + ${mTerm.toFixed(3)})) = ${computedDeltaRatio.toExponential(4)}`,
      `T_warp = ${computedDeltaRatio.toExponential(4)} * (${distMetersNum.toExponential(3)} / ${safeVMax}) = ${warpTimeSeconds.toFixed(2)}s`,
      `T_accel = (${safeVMax} / ((${dampeners} + 1) * 4)) * 16 = ${accelTimeSeconds.toFixed(2)}s`,
      `CrunchHazard = ${isCrunch} (threshold ${CRITICAL_CRUNCH_THRESHOLD.toExponential(2)})`
    ]
  });

  return {
    origin: {
      name: input.originPreset || originDefault.name,
      x: originX,
      y: originY,
      z: originZ
    },
    destination: {
      name: input.destPreset || destDefault.name,
      x: destX,
      y: destY,
      z: destZ
    },
    ship: {
      name: input.shipPreset || shipDefault.name,
      vMax: safeVMax,
      powerMw: power,
      coreMassKg: coreMass,
      dampenersG: dampeners
    },
    isRoundTrip,
    dX: dX.toFixed(2),
    dY: dY.toFixed(2),
    dZ: dZ.toFixed(2),
    distLy: distLyNum.toFixed(3),
    distMeters: distMetersNum.toExponential(3),
    distLyNum,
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
    mathAudit
  };
}
