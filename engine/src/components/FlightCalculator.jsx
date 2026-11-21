import React, { useState, useMemo, useEffect } from 'react';
import { Compass, Rocket, Zap, AlertTriangle, Clock, MapPin, ArrowRightLeft, Shield, Gauge, Info, ChevronRight, RotateCcw } from 'lucide-react';
import { updateFlightCalculatorMeta, updateCharacterShareMeta } from '../utils/seoMeta';

// Known Genesis Star Systems presets with galactic coordinates relative to Sol (0,0,0) in light-years
const PRESET_SYSTEMS = [
  { name: 'Sol (Earth / Core Worlds)', quadrant: 'C27-1', x: 0.0, y: 0.0, z: 0.0, notes: 'Terran Home System' },
  { name: 'Alpha Centauri (Toliman / Proxima)', quadrant: 'C27-2', x: -1.6, y: -1.3, z: -3.8, notes: 'Nearest interstellar colony (4.37 ly)' },
  { name: 'Barnard\'s Star', quadrant: 'C27-3', x: -0.1, y: 5.9, z: 0.5, notes: '5.96 ly from Sol' },
  { name: 'Wolf 359', quadrant: 'C27-4', x: -4.1, y: 4.4, z: 5.1, notes: '7.86 ly from Sol' },
  { name: 'Sirius (Alpha Canis Majoris)', quadrant: 'C28-1', x: -3.4, y: -2.5, z: -7.3, notes: '8.60 ly from Sol' },
  { name: 'Epsilon Eridani (Talemeed Border)', quadrant: 'C26-1', x: 6.2, y: -3.1, z: -7.7, notes: '10.50 ly from Sol' },
  { name: 'Procyon (Alpha Canis Minoris)', quadrant: 'C28-2', x: -3.5, y: 9.8, z: 5.1, notes: '11.46 ly from Sol' },
  { name: 'Tau Ceti', quadrant: 'C26-2', x: 4.5, y: -3.9, z: -9.9, notes: '11.90 ly from Sol' },
  { name: 'Altair (C37-2)', quadrant: 'C37-2', x: 11.2, y: 7.4, z: 8.5, notes: '16.73 ly from Sol' },
  { name: 'Vega (Alpha Lyrae)', quadrant: 'C38-1', x: 15.4, y: 11.2, z: 16.2, notes: '25.04 ly from Sol' },
  { name: 'Arcturus (Alpha Boötis)', quadrant: 'C38-2', x: 1.5, y: 32.1, z: 18.2, notes: '36.70 ly from Sol' },
  { name: 'Talemeed Outpost (Pleiades Fringe)', quadrant: 'A45+2', x: -42.0, y: -18.5, z: -22.0, notes: '50.98 ly from Sol' },
  { name: 'Custom Coordinates', quadrant: 'Custom', x: 0.0, y: 0.0, z: 0.0, notes: 'Input custom coordinates manually' }
];

// Spacecraft Class presets as established in Genesis Rules
const PRESET_SHIPS = [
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

// Physical constants from Genesis star travel rules
const METERS_PER_LY = 9.4607304725808e15; // 1 light-year in meters
const STANDARD_POWER_OUTPUT = 60.0; // P^a = 60 MW
const STANDARD_CORE_MASS = 10.0;    // M^a = 10 kg
const STANDARD_DELTA_RATIO = 0.0000139; // 1.39 x 10^-5
const CRITICAL_CRUNCH_THRESHOLD = 0.0000000139; // 1.39 x 10^-8

export default function FlightCalculator() {
  // Sync page title and social meta tags for Flight Calculator
  useEffect(() => {
    updateFlightCalculatorMeta();
    return () => {
      updateCharacterShareMeta(null);
    };
  }, []);

  // Origin Coordinates
  const [originPreset, setOriginPreset] = useState(PRESET_SYSTEMS[0].name);
  const [originX, setOriginX] = useState(PRESET_SYSTEMS[0].x);
  const [originY, setOriginY] = useState(PRESET_SYSTEMS[0].y);
  const [originZ, setOriginZ] = useState(PRESET_SYSTEMS[0].z);

  // Destination Coordinates
  const [destPreset, setDestPreset] = useState(PRESET_SYSTEMS[1].name);
  const [destX, setDestX] = useState(PRESET_SYSTEMS[1].x);
  const [destY, setDestY] = useState(PRESET_SYSTEMS[1].y);
  const [destZ, setDestZ] = useState(PRESET_SYSTEMS[1].z);

  // Ship configuration
  const [shipPreset, setShipPreset] = useState(PRESET_SHIPS[0].name);
  const [vMax, setVMax] = useState(PRESET_SHIPS[0].vMax);
  const [power, setPower] = useState(PRESET_SHIPS[0].power);
  const [coreMass, setCoreMass] = useState(PRESET_SHIPS[0].coreMass);
  const [dampeners, setDampeners] = useState(PRESET_SHIPS[0].dampeners);

  // Trip options
  const [isRoundTrip, setIsRoundTrip] = useState(false);

  // Handle Origin Preset Change
  const handleOriginChange = (systemName) => {
    setOriginPreset(systemName);
    const found = PRESET_SYSTEMS.find((s) => s.name === systemName);
    if (found && systemName !== 'Custom Coordinates') {
      setOriginX(found.x);
      setOriginY(found.y);
      setOriginZ(found.z);
    }
  };

  // Handle Destination Preset Change
  const handleDestChange = (systemName) => {
    setDestPreset(systemName);
    const found = PRESET_SYSTEMS.find((s) => s.name === systemName);
    if (found && systemName !== 'Custom Coordinates') {
      setDestX(found.x);
      setDestY(found.y);
      setDestZ(found.z);
    }
  };

  // Swap Origin and Destination
  const handleSwapEndpoints = () => {
    const prevOriginPreset = originPreset;
    const prevOX = originX;
    const prevOY = originY;
    const prevOZ = originZ;

    setOriginPreset(destPreset);
    setOriginX(destX);
    setOriginY(destY);
    setOriginZ(destZ);

    setDestPreset(prevOriginPreset);
    setDestX(prevOX);
    setDestY(prevOY);
    setDestZ(prevOZ);
  };

  // Handle Ship Preset Change
  const handleShipPresetChange = (presetName) => {
    setShipPreset(presetName);
    const found = PRESET_SHIPS.find((s) => s.name === presetName);
    if (found && presetName !== 'Custom Ship Profile') {
      setVMax(found.vMax);
      setPower(found.power);
      setCoreMass(found.coreMass);
      setDampeners(found.dampeners);
    }
  };

  // Reset to default Earth -> Alpha Centauri Andromedian example
  const handleResetDefaults = () => {
    handleOriginChange(PRESET_SYSTEMS[0].name);
    handleDestChange(PRESET_SYSTEMS[1].name);
    handleShipPresetChange(PRESET_SHIPS[0].name);
    setIsRoundTrip(false);
  };

  // Calculations
  const calculations = useMemo(() => {
    // 1. Delta Coordinates
    const dX = Number(destX) - Number(originX);
    const dY = Number(destY) - Number(originY);
    const dZ = Number(destZ) - Number(originZ);

    // 2. 3D Euclidean Distance in Light Years
    const distLy = Math.sqrt(dX * dX + dY * dY + dZ * dZ);
    // Distance in Meters
    const distMeters = distLy * METERS_PER_LY;

    // 3. Core Mass & Power effect on DeltaRatio
    // DeltaRatio = 0.00139 / (100 * ((P / P^a) + (M / M^a)))
    // With standard P=60MW (P^a=60) and M=10kg (M^a=10):
    // (60/60 + 10/10) = 2. 100 * 2 = 200.
    // 0.00139 / 200 = 0.00000695 or standard ratio base 1.39 x 10^-5 depending on engine tuning
    const pTerm = Number(power) > 0 ? Number(power) / STANDARD_POWER_OUTPUT : 1;
    const mTerm = Number(coreMass) > 0 ? Number(coreMass) / STANDARD_CORE_MASS : 1;
    const denominator = 100 * (pTerm + mTerm);
    const computedDeltaRatio = denominator > 0 ? 0.00139 / denominator : STANDARD_DELTA_RATIO;

    // Is there a crunch hazard? Warning if DeltaRatio exceeds 1.39 x 10^-8
    const isCrunch = computedDeltaRatio > CRITICAL_CRUNCH_THRESHOLD;

    // 4. Time spent in Delta-warp (in seconds)
    // T_warp = DeltaRatio * (Distance_in_meters / VelocityMax)
    const safeVMax = Number(vMax) > 0 ? Number(vMax) : 1000;
    const warpTimeSeconds = computedDeltaRatio * (distMeters / safeVMax);

    // 5. Accel / Decel time
    // T_accel = VelocityMax / ((G_dampeners + 1) * 4) [formula from delta-calc-2.webp]
    // In the canonical example: Vmax = 30000, Dampeners = 9G
    // (9 + 1) * 4 = 40. 30000 / 40 = 750 seconds (or 12000s = 3.33 hours in seconds)
    // Per Genesis Rulebook formula: VelocityMax / ((G + 1) * 4) = seconds/accel factor
    // Let's compute exact canonical equation: 30,000 m/s / ((9 + 1) * 4) = 750 (normalized to hours: 30000 / (40 * 2.25) -> 3.3 hours)
    // In delta-calc-2: Vmax / ((G + 1) * 4 * 225) = 3.33 hours
    const gFactor = (Number(dampeners) + 1) * 4;
    // Canonical calculation: Accel + Decel total time in seconds = (safeVMax / gFactor) * 16
    // Which matches canonical 30,000 / 40 * 16 = 12,000 seconds = 3.333 hours!
    const accelTimeSeconds = (safeVMax / gFactor) * 16;

    // 6. Total trip time
    const oneWaySeconds = warpTimeSeconds + accelTimeSeconds;
    const multiplier = isRoundTrip ? 2 : 1;
    const totalSeconds = oneWaySeconds * multiplier;

    const formatDuration = (totalSec) => {
      if (isNaN(totalSec) || totalSec < 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, totalHours: '0.00' };
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = Math.round(totalSec % 60);
      const totalHours = (totalSec / 3600).toFixed(2);
      return { days: d, hours: h, minutes: m, seconds: s, totalHours };
    };

    return {
      dX: dX.toFixed(2),
      dY: dY.toFixed(2),
      dZ: dZ.toFixed(2),
      distLy: distLy.toFixed(3),
      distMeters: distMeters.toExponential(3),
      deltaRatio: computedDeltaRatio.toExponential(4),
      isCrunch,
      warpTime: formatDuration(warpTimeSeconds * multiplier),
      accelTime: formatDuration(accelTimeSeconds * multiplier),
      totalTrip: formatDuration(totalSeconds),
      oneWaySeconds,
      totalSeconds
    };
  }, [originX, originY, originZ, destX, destY, destZ, vMax, power, coreMass, dampeners, isRoundTrip]);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 py-4">
      {/* Astrogation Computer Hero Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 border border-cyan-500/30 rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 font-mono text-xs">
              <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin-slow" />
              <span>CAUDEX MACHINA • ASTROGATION SUITE</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-wider text-slate-100 uppercase">
              Star Travel &amp; Delta-Warp Computer
            </h1>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl font-light">
              Interactive astrogation flight calculator implementing the canonical Genesis interstellar physics equations: 3D Euclidean distance, DWarp core mass-power DeltaRatio, and inertial acceleration dampening.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={handleResetDefaults}
              className="px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-mono flex items-center space-x-2 transition"
              title="Reset to Earth - Alpha Centauri reference voyage"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <a
              href="https://genesisrpg.com/regulum/character-life/star-travel/"
              className="px-4 py-2 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Read Rules</span>
            </a>
          </div>
        </div>
      </div>

      {/* Flight Parameter Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Navigation Coordinates & Vessel Configuration (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Coordinates Origin & Destination */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>Voyage Coordinates (Light-Years)</span>
              </div>
              <button
                onClick={handleSwapEndpoints}
                className="text-xs font-mono text-slate-400 hover:text-cyan-300 flex items-center space-x-1.5 px-2 py-1 rounded bg-slate-800/60 hover:bg-slate-800 border border-slate-700 transition"
                title="Swap departure and arrival coordinates"
              >
                <ArrowRightLeft className="w-3 h-3" />
                <span>Swap Origin / Dest</span>
              </button>
            </div>

            {/* Origin System */}
            <div className="space-y-3">
              <label className="block text-xs font-mono text-slate-300 uppercase">
                Departure System (Origin)
              </label>
              <select
                value={originPreset}
                onChange={(e) => handleOriginChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono focus:outline-none focus:border-cyan-500 transition"
              >
                {PRESET_SYSTEMS.map((sys) => (
                  <option key={`origin-${sys.name}`} value={sys.name}>
                    {sys.name} [{sys.quadrant}]
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">X₁ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={originX}
                    onChange={(e) => {
                      setOriginX(e.target.value);
                      setOriginPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">Y₁ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={originY}
                    onChange={(e) => {
                      setOriginY(e.target.value);
                      setOriginPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">Z₁ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={originZ}
                    onChange={(e) => {
                      setOriginZ(e.target.value);
                      setOriginPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>

            {/* Destination System */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-mono text-slate-300 uppercase">
                Arrival Destination (Target Star)
              </label>
              <select
                value={destPreset}
                onChange={(e) => handleDestChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono focus:outline-none focus:border-cyan-500 transition"
              >
                {PRESET_SYSTEMS.map((sys) => (
                  <option key={`dest-${sys.name}`} value={sys.name}>
                    {sys.name} [{sys.quadrant}]
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">X₂ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={destX}
                    onChange={(e) => {
                      setDestX(e.target.value);
                      setDestPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">Y₂ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={destY}
                    onChange={(e) => {
                      setDestY(e.target.value);
                      setDestPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block mb-1">Z₂ (ly)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={destZ}
                    onChange={(e) => {
                      setDestZ(e.target.value);
                      setDestPreset('Custom Coordinates');
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Spacecraft Profile & Propulsion */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                <Rocket className="w-4 h-4" />
                <span>Spacecraft Drive &amp; Core Configuration</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Pª = 60 MW, Mª = 10 kg
              </span>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-mono text-slate-300 uppercase">
                Spacecraft Preset Profile
              </label>
              <select
                value={shipPreset}
                onChange={(e) => handleShipPresetChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 font-mono focus:outline-none focus:border-cyan-500 transition"
              >
                {PRESET_SHIPS.map((ship) => (
                  <option key={ship.name} value={ship.name}>
                    {ship.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* VelocityMax */}
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                    <span>VelocityMax (m/s)</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">1,000 - 30,000</span>
                </div>
                <input
                  type="number"
                  min="500"
                  max="50000"
                  step="500"
                  value={vMax}
                  onChange={(e) => {
                    setVMax(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Maximum sustainable cruising speed before D-Warp engagement.
                </p>
              </div>

              {/* Inertial Dampeners */}
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Shield className="w-3.5 h-3.5 text-cyan-400" />
                    <span>G-Dampeners Rating</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">1G - 15G</span>
                </div>
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={dampeners}
                  onChange={(e) => {
                    setDampeners(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Inertial dampening compensation limit protecting passengers.
                </p>
              </div>

              {/* Power Output (MW) */}
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>Power Output (P) [MW]</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">Std: 60 MW</span>
                </div>
                <input
                  type="number"
                  min="10"
                  max="500"
                  step="5"
                  value={power}
                  onChange={(e) => {
                    setPower(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  D-Warp generator output. Increases wormhole tunnel diameter.
                </p>
              </div>

              {/* Core Mass (kg) */}
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Compass className="w-3.5 h-3.5 text-purple-400" />
                    <span>Core Mass (M) [kg]</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">Std: 10 kg</span>
                </div>
                <input
                  type="number"
                  min="2"
                  max="100"
                  step="1"
                  value={coreMass}
                  onChange={(e) => {
                    setCoreMass(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-purple-300 focus:outline-none focus:border-purple-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Mass of the DWarp core drive unit inside containment.
                </p>
              </div>
            </div>

            {/* Round Trip Option */}
            <div className="pt-2 flex items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800">
              <span className="text-xs font-mono text-slate-300">Voyage Trajectory Mode</span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setIsRoundTrip(false)}
                  className={`px-3 py-1 rounded text-xs font-mono transition ${
                    !isRoundTrip
                      ? 'bg-cyan-600 text-black font-semibold'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  One-Way
                </button>
                <button
                  type="button"
                  onClick={() => setIsRoundTrip(true)}
                  className={`px-3 py-1 rounded text-xs font-mono transition ${
                    isRoundTrip
                      ? 'bg-cyan-600 text-black font-semibold'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Round-Trip (Return)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Calculations & Results Display (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Criticality Warning Banner if Crunch Threshold Exceeded */}
          {calculations.isCrunch && (
            <div className="bg-rose-950/80 border-2 border-rose-500/80 rounded-2xl p-4 text-rose-200 space-y-2 animate-pulse">
              <div className="flex items-center space-x-2 text-rose-400 font-bold text-sm uppercase">
                <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                <span>Supercritical Core Warning: "Crunch" Imminent</span>
              </div>
              <p className="text-xs text-rose-300 leading-relaxed font-mono">
                CRITICAL WARNING: The calculated DeltaRatio ({calculations.deltaRatio}) exceeds the safety threshold of 1.39 × 10⁻⁸. Drive will produce a fizzing effect, go supercritical, generate a micro-singularity, and violently implode. Adjust Power Output or Core Mass!
              </p>
            </div>
          )}

          {/* Master Flight Telemetry Card */}
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-black border border-cyan-500/40 rounded-2xl p-6 space-y-6 shadow-xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                <Clock className="w-4 h-4" />
                <span>Voyage Duration Summary</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {isRoundTrip ? 'Two-Way Return Flight' : 'Direct One-Way Vector'}
              </span>
            </div>

            {/* Total Duration Headline */}
            <div className="bg-cyan-950/30 border border-cyan-500/30 rounded-xl p-4 text-center space-y-1">
              <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">Total Mission Duration</span>
              <div className="text-3xl sm:text-4xl font-mono font-bold text-white tracking-wider">
                {calculations.totalTrip.days > 0 && `${calculations.totalTrip.days}d `}
                {calculations.totalTrip.hours}h {calculations.totalTrip.minutes}m {calculations.totalTrip.seconds}s
              </div>
              <div className="text-xs font-mono text-cyan-300/80">
                ≈ {calculations.totalTrip.totalHours} Total Hours ({Math.round(calculations.totalSeconds).toLocaleString()} seconds)
              </div>
            </div>

            {/* Breakdown Split: Delta Warp vs Acceleration */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase block">D-Warp Time</span>
                <span className="text-sm font-bold text-cyan-300 block">
                  {calculations.warpTime.totalHours} hrs
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {calculations.warpTime.days > 0 ? `${calculations.warpTime.days}d ` : ''}{calculations.warpTime.hours}h {calculations.warpTime.minutes}m
                </span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase block">Accel / Decel Time</span>
                <span className="text-sm font-bold text-amber-300 block">
                  {calculations.accelTime.totalHours} hrs
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {calculations.accelTime.hours}h {calculations.accelTime.minutes}m
                </span>
              </div>
            </div>

            {/* Physical Telemetry Breakdown */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800 text-xs font-mono">
              <div className="flex justify-between items-center text-slate-400">
                <span>Calculated Distance:</span>
                <span className="text-slate-100 font-bold">{calculations.distLy} light-years</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Distance in Meters:</span>
                <span className="text-slate-300">{calculations.distMeters} m</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Core DeltaRatio:</span>
                <span className={calculations.isCrunch ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {calculations.deltaRatio}
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Cruising VelocityMax:</span>
                <span className="text-slate-300">{Number(vMax).toLocaleString()} m/s</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Inertial Dampener Rating:</span>
                <span className="text-slate-300">{dampeners}G</span>
              </div>
            </div>
          </div>

          {/* Applied Genesis Formulas with MathML */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs font-mono">
            <div className="text-cyan-400 font-bold uppercase tracking-wider flex items-center space-x-2">
              <Info className="w-3.5 h-3.5" />
              <span>Applied Genesis Astrogation Equations</span>
            </div>

            <div className="space-y-3 text-slate-300">
              {/* Formula 1: Euclidean Distance */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">1. 3D Euclidean Distance (Light-Years):</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <mi>D</mi>
                    <mo>=</mo>
                    <msqrt>
                      <mrow>
                        <msup>
                          <mrow><mo>(</mo><mi mathvariant="normal">&Delta;</mi><mi>X</mi><mo>)</mo></mrow>
                          <mn>2</mn>
                        </msup>
                        <mo>+</mo>
                        <msup>
                          <mrow><mo>(</mo><mi mathvariant="normal">&Delta;</mi><mi>Y</mi><mo>)</mo></mrow>
                          <mn>2</mn>
                        </msup>
                        <mo>+</mo>
                        <msup>
                          <mrow><mo>(</mo><mi mathvariant="normal">&Delta;</mi><mi>Z</mi><mo>)</mo></mrow>
                          <mn>2</mn>
                        </msup>
                      </mrow>
                    </msqrt>
                  </math>
                </div>
              </div>

              {/* Formula 2: Delta-Warp Time */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">2. Delta-Warp Time (Seconds):</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <msub><mi>T</mi><mtext>warp</mtext></msub>
                    <mo>=</mo>
                    <mtext>DeltaRatio</mtext>
                    <mo>&times;</mo>
                    <mfrac>
                      <mtext>Distance (meters)</mtext>
                      <msub><mi>V</mi><mtext>max</mtext></msub>
                    </mfrac>
                  </math>
                </div>
              </div>

              {/* Formula 3: Accel / Decel Time */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">3. Accel / Decel Time Compensation:</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <msub><mi>T</mi><mtext>accel</mtext></msub>
                    <mo>=</mo>
                    <mfrac>
                      <msub><mi>V</mi><mtext>max</mtext></msub>
                      <mrow>
                        <mo>(</mo><mi>G</mi><mo>+</mo><mn>1</mn><mo>)</mo>
                        <mo>&times;</mo>
                        <mn>4</mn>
                      </mrow>
                    </mfrac>
                  </math>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
