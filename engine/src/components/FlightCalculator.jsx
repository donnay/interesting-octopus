import React, { useState, useMemo, useEffect } from 'react';
import { Compass, Rocket, Zap, AlertTriangle, Clock, MapPin, ArrowRightLeft, Shield, Gauge, Info, ChevronRight, RotateCcw } from 'lucide-react';
import {
  PRESET_SYSTEMS,
  PRESET_SHIPS,
  calculateStellarTransit
} from '@genesis-rules/flight';
import { updateFlightCalculatorMeta, updateCharacterShareMeta } from '../utils/seoMeta';
import { trackEvent } from '../utils/analytics';

function normalizeLocationQuery(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function matchSystemPreset(rawQuery) {
  const q = normalizeLocationQuery(rawQuery);
  if (!q) return null;
  const candidates = PRESET_SYSTEMS.filter((s) => s.name !== 'Custom Coordinates');
  return (
    candidates.find((s) => normalizeLocationQuery(s.name) === q) ||
    candidates.find((s) => normalizeLocationQuery(s.quadrant) === q) ||
    candidates.find((s) => normalizeLocationQuery(s.name).includes(q)) ||
    null
  );
}

function resolveInitialEndpoints() {
  let initialOrigin = PRESET_SYSTEMS[0];
  let initialDest = PRESET_SYSTEMS[1];
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const originQuery = params.get('origin');
      const destQuery = params.get('dest');
      const matchedOrigin = matchSystemPreset(originQuery);
      if (matchedOrigin) {
        initialOrigin = matchedOrigin;
        if (!destQuery) {
          if (matchedOrigin.name === 'Carakuss') {
            const highOrbit = PRESET_SYSTEMS.find((s) => s.name === 'Constella B - High Orbit');
            if (highOrbit) initialDest = highOrbit;
          } else if (matchedOrigin.name !== PRESET_SYSTEMS[0].name) {
            initialDest = PRESET_SYSTEMS[0];
          }
        }
      }
      const matchedDest = matchSystemPreset(destQuery);
      if (matchedDest) {
        initialDest = matchedDest;
      }
    } catch {
      // Ignore query parsing errors
    }
  }
  return { initialOrigin, initialDest };
}

export default function FlightCalculator() {
  // Sync page title and social meta tags for Flight Calculator
  useEffect(() => {
    updateFlightCalculatorMeta();
    return () => {
      updateCharacterShareMeta(null);
    };
  }, []);

  const [{ initialOrigin, initialDest }] = useState(() => resolveInitialEndpoints());

  // Origin Coordinates
  const [originPreset, setOriginPreset] = useState(initialOrigin.name);
  const [originX, setOriginX] = useState(initialOrigin.x);
  const [originY, setOriginY] = useState(initialOrigin.y);
  const [originZ, setOriginZ] = useState(initialOrigin.z);

  // Destination Coordinates
  const [destPreset, setDestPreset] = useState(initialDest.name);
  const [destX, setDestX] = useState(initialDest.x);
  const [destY, setDestY] = useState(initialDest.y);
  const [destZ, setDestZ] = useState(initialDest.z);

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
    trackEvent('flight_route_select', {
      engine_module: 'flight',
      origin_system: systemName,
      dest_system: destPreset,
      ship_preset: shipPreset
    });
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
    trackEvent('flight_route_select', {
      engine_module: 'flight',
      origin_system: originPreset,
      dest_system: systemName,
      ship_preset: shipPreset
    });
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

  // Calculations (delegated to @genesis-rules/flight single source of truth)
  const calculations = useMemo(
    () =>
      calculateStellarTransit({
        originPreset,
        originX,
        originY,
        originZ,
        destPreset,
        destX,
        destY,
        destZ,
        shipPreset,
        vMax,
        power,
        coreMass,
        dampeners,
        isRoundTrip
      }),
    [originPreset, originX, originY, originZ, destPreset, destX, destY, destZ, shipPreset, vMax, power, coreMass, dampeners, isRoundTrip]
  );

  return (
    <div className="w-full space-y-6 animate-fadeIn">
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

            {/* Origin Location */}
            <div className="space-y-3">
              <label
                htmlFor="flight-departure-location"
                className="block text-xs font-mono text-slate-300 uppercase"
              >
                Departure Location
              </label>
              <select
                id="flight-departure-location"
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
                    step="any"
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
                    step="any"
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
                    step="any"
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

            {/* Destination Location */}
            <div className="space-y-3 pt-2">
              <label
                htmlFor="flight-arrival-location"
                className="block text-xs font-mono text-slate-300 uppercase"
              >
                Arrival Location
              </label>
              <select
                id="flight-arrival-location"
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
                    step="any"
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
                    step="any"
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
                    step="any"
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
                <span className="text-slate-100 font-bold">
                  {calculations.distLyNum > 0 && calculations.distLyNum < 0.01
                    ? `${(calculations.distLyNum * 63241.077).toFixed(2)} AU (${calculations.distLyNum.toExponential(3)} ly)`
                    : `${calculations.distLy} light-years`}
                </span>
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
