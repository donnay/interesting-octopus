import React, { useState, useMemo, useEffect } from 'react';
import {
  Compass,
  Rocket,
  Zap,
  AlertTriangle,
  Clock,
  MapPin,
  ArrowRightLeft,
  Shield,
  Gauge,
  Info,
  RotateCcw,
  Search,
  Dices,
  CheckCircle2,
  XCircle,
  BookOpen,
  Globe2
} from 'lucide-react';
import {
  PRESET_SYSTEMS,
  PRESET_SHIPS,
  MASTER_STAR_CATALOG,
  PLANETARY_DOSSIERS,
  ASTROGATION_ROUTE_TIERS,
  ASTROGATION_HAZARDS,
  findSystemByNameOrFragment,
  recommendAstrogationRouteTier,
  resolveAstrogationCheck,
  calculateStellarTransit
} from '@genesis-rules/flight';
import { updateFlightCalculatorMeta, updateCharacterShareMeta } from '../utils/seoMeta';
import { trackEvent } from '../utils/analytics';
import { recordDiceRoll } from '../services/rollLogService';
import MathAuditPanel from './MathAuditPanel';
import { useMergedCatalog } from '../services/catalogOverlayService';

function resolveInitialEndpoints() {
  let initialOrigin = PRESET_SYSTEMS[0];
  let initialDest = PRESET_SYSTEMS[1];
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const originQuery = params.get('origin');
      const destQuery = params.get('dest');
      const matchedOrigin = originQuery ? findSystemByNameOrFragment(originQuery) : null;
      if (matchedOrigin && matchedOrigin.name !== 'Custom Coordinates') {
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
      const matchedDest = destQuery ? findSystemByNameOrFragment(destQuery) : null;
      if (matchedDest && matchedDest.name !== 'Custom Coordinates') {
        initialDest = matchedDest;
      }
    } catch {
      // Ignore query parsing errors
    }
  }
  return { initialOrigin, initialDest };
}

export default function FlightCalculator() {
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

  // Astrogation Skill Check state
  const [astroProcedure, setAstroProcedure] = useState(2);
  const [astroSkillChoice, setAstroSkillChoice] = useState('Navigation (Astrogation)|TECH');
  const [skillAptitude, setSkillAptitude] = useState(65);
  const [categoryExp, setCategoryExp] = useState(15);
  const [routeTierOverride, setRouteTierOverride] = useState('AUTO');
  const [selectedHazards, setSelectedHazards] = useState(['deltawarp_sensor']);
  const [lastRolledD100, setLastRolledD100] = useState(null);

  // Interactive 55-System Star Catalog Filter state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogQuadrant, setCatalogQuadrant] = useState('ALL');
  const [activeCatalogView, setActiveCatalogView] = useState('stars');
  const { items: liveStars } = useMergedCatalog('stars');
  const { items: liveDossiers } = useMergedCatalog('dossiers');
  const effectiveStarCatalog = liveStars.length > 0 ? liveStars : MASTER_STAR_CATALOG;
  const effectivePlanetaryDossiers = liveDossiers.length > 0 ? liveDossiers : PLANETARY_DOSSIERS;

  const selectedOriginMeta = useMemo(
    () => PRESET_SYSTEMS.find((s) => s.name === originPreset) || null,
    [originPreset]
  );
  const selectedDestMeta = useMemo(
    () => PRESET_SYSTEMS.find((s) => s.name === destPreset) || null,
    [destPreset]
  );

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
    trackEvent('flight_ship_preset_select', {
      engine_module: 'flight',
      ship_preset: presetName
    });
    const found = PRESET_SHIPS.find((s) => s.name === presetName);
    if (found && presetName !== 'Custom Ship Profile') {
      setVMax(found.vMax);
      setPower(found.power);
      setCoreMass(found.coreMass);
      setDampeners(found.dampeners);
    }
  };

  // Reset to default Sol -> Alpha Centauri Andromedian example
  const handleResetDefaults = () => {
    handleOriginChange(PRESET_SYSTEMS[0].name);
    handleDestChange(PRESET_SYSTEMS[1].name);
    handleShipPresetChange(PRESET_SHIPS[0].name);
    setIsRoundTrip(false);
    setRouteTierOverride('AUTO');
    setSelectedHazards(['deltawarp_sensor']);
    setLastRolledD100(null);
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

  const autoRouteTier = useMemo(
    () =>
      recommendAstrogationRouteTier(
        selectedOriginMeta || undefined,
        selectedDestMeta || undefined,
        calculations.distLyNum
      ),
    [selectedOriginMeta, selectedDestMeta, calculations.distLyNum]
  );

  const effectiveRouteTier = routeTierOverride === 'AUTO' ? autoRouteTier : routeTierOverride;

  const [parsedSkillName, parsedSkillCategory] = useMemo(() => {
    const [name, cat] = astroSkillChoice.split('|');
    return [name || 'Navigation (Astrogation)', cat === 'SCI' ? 'SCI' : 'TECH'];
  }, [astroSkillChoice]);

  const astrogationPreview = useMemo(
    () =>
      resolveAstrogationCheck({
        procedure: astroProcedure,
        skillName: parsedSkillName,
        skillCategory: parsedSkillCategory,
        skillAptitude: Number(skillAptitude) || 1,
        categoryExperience: Number(categoryExp) || 0,
        routeTier: effectiveRouteTier,
        hazards: selectedHazards,
        manualRoll: lastRolledD100 !== null ? lastRolledD100 : 50,
        originSystem: selectedOriginMeta || undefined,
        destSystem: selectedDestMeta || undefined,
        distLyNum: calculations.distLyNum,
        isCrunch: calculations.isCrunch
      }),
    [
      astroProcedure,
      parsedSkillName,
      parsedSkillCategory,
      skillAptitude,
      categoryExp,
      effectiveRouteTier,
      selectedHazards,
      lastRolledD100,
      selectedOriginMeta,
      selectedDestMeta,
      calculations.distLyNum,
      calculations.isCrunch
    ]
  );

  const handleToggleHazard = (hazardId) => {
    const willEnable = !selectedHazards.includes(hazardId);
    setSelectedHazards((prev) =>
      prev.includes(hazardId) ? prev.filter((id) => id !== hazardId) : [...prev, hazardId]
    );
    trackEvent('flight_hazard_toggle', {
      engine_module: 'flight',
      hazard_id: hazardId,
      enabled: willEnable
    });
  };

  const handleRollAstrogation = () => {
    const rolled = Math.floor(Math.random() * 100) + 1;
    setLastRolledD100(rolled);
    const resolved = resolveAstrogationCheck({
      procedure: astroProcedure,
      skillName: parsedSkillName,
      skillCategory: parsedSkillCategory,
      skillAptitude: Number(skillAptitude) || 1,
      categoryExperience: Number(categoryExp) || 0,
      routeTier: effectiveRouteTier,
      hazards: selectedHazards,
      manualRoll: rolled,
      originSystem: selectedOriginMeta || undefined,
      destSystem: selectedDestMeta || undefined,
      distLyNum: calculations.distLyNum,
      isCrunch: calculations.isCrunch
    });
    const targetPct =
      typeof resolved?.effectiveTarget === 'number' ? resolved.effectiveTarget : null;
    const didPass =
      typeof resolved?.passed === 'boolean'
        ? resolved.passed
        : targetPct !== null
          ? rolled <= targetPct
          : null;
    recordDiceRoll({
      source: 'flight',
      notation: '1:100sd',
      count: 1,
      sides: 100,
      rolls: [rolled],
      sum: rolled,
      label: `Astrogation (${originPreset} → ${destPreset})`,
      target: targetPct,
      passed: didPass,
      margin: targetPct !== null ? targetPct - rolled : null,
      outcomeLabel: didPass === true ? 'COURSE LOCKED' : didPass === false ? 'PLOT DRIFT' : null
    });
    trackEvent('astrogation_check_roll', {
      engine_module: 'flight',
      procedure: astroProcedure,
      route_tier: effectiveRouteTier,
      roll: rolled
    });
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.toLowerCase().trim();
    return effectiveStarCatalog.filter((sys) => {
      const qLetter = sys.quadrantLetter || '';
      const quadMatch =
        catalogQuadrant === 'ALL' ||
        (catalogQuadrant === 'D_NEXUS' ? qLetter === 'D' || qLetter === 'Nexus' : qLetter === catalogQuadrant);
      if (!quadMatch) return false;
      if (!q) return true;
      const haystack = [
        sys.name,
        sys.quadrant,
        sys.counterpart,
        sys.constellation,
        sys.spectralClass,
        sys.notes,
        sys.alignment,
        ...(sys.aliases || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [effectiveStarCatalog, catalogSearch, catalogQuadrant]);

  const filteredDossiers = useMemo(() => {
    const q = catalogSearch.toLowerCase().trim();
    if (!q) return effectivePlanetaryDossiers;
    return effectivePlanetaryDossiers.filter((d) =>
      [d.planet, d.system, d.counterpart, d.species, d.climate, d.government, d.capital, d.summary]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [effectivePlanetaryDossiers, catalogSearch]);

  return (
    <div className="w-full space-y-6 animate-fadeIn">
      {/* Astrogation Computer Hero Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-cyan-950/40 border border-cyan-500/30 rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 font-mono text-xs">
              <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin-slow" />
              <span>CAUDEX MACHINA • ASTROGATION &amp; 55-STAR COMPENDIUM</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-wider text-slate-100 uppercase">
              Star Travel &amp; Delta-Warp Computer
            </h1>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl font-light">
              Interactive astrogation suite implementing canonical Genesis Delta-Warp physics across all 55 3D-mapped star systems, with Table #2.1 course-plotting checks and supercritical Court Crunch warnings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-mono flex items-center space-x-2 transition"
              title="Reset to Sol - Alpha Centauri reference voyage"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <a
              href="/centia/star-systems/catalog/index.html"
              className="px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 border border-cyan-500/30 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition"
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>3D Star Catalog</span>
            </a>
            <a
              href="/regulum/character-life/star-travel/index.html"
              className="px-4 py-2 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Read Rules</span>
            </a>
          </div>
        </div>
      </div>

      {/* Flight Parameter Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Navigation Coordinates, Vessel Configuration & Astrogation Check (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Coordinates Origin & Destination */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>Voyage Coordinates (55-System 3D Light-Year Frame)</span>
              </div>
              <button
                type="button"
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

              {selectedOriginMeta && selectedOriginMeta.name !== 'Custom Coordinates' && (
                <div className="text-[11px] font-mono text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-cyan-300">{selectedOriginMeta.quadrant}</strong>
                    {selectedOriginMeta.spectralClass ? ` • ${selectedOriginMeta.spectralClass}` : ''}
                    {selectedOriginMeta.notes ? ` — ${selectedOriginMeta.notes}` : ''}
                  </span>
                  {selectedOriginMeta.alignment && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {selectedOriginMeta.alignment}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="origin-x-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    X₁ (ly)
                  </label>
                  <input
                    id="origin-x-input"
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
                  <label htmlFor="origin-y-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    Y₁ (ly)
                  </label>
                  <input
                    id="origin-y-input"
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
                  <label htmlFor="origin-z-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    Z₁ (ly)
                  </label>
                  <input
                    id="origin-z-input"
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

              {selectedDestMeta && selectedDestMeta.name !== 'Custom Coordinates' && (
                <div className="text-[11px] font-mono text-slate-400 bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-cyan-300">{selectedDestMeta.quadrant}</strong>
                    {selectedDestMeta.spectralClass ? ` • ${selectedDestMeta.spectralClass}` : ''}
                    {selectedDestMeta.notes ? ` — ${selectedDestMeta.notes}` : ''}
                  </span>
                  {selectedDestMeta.alignment && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {selectedDestMeta.alignment}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dest-x-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    X₂ (ly)
                  </label>
                  <input
                    id="dest-x-input"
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
                  <label htmlFor="dest-y-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    Y₂ (ly)
                  </label>
                  <input
                    id="dest-y-input"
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
                  <label htmlFor="dest-z-input" className="text-[10px] font-mono text-slate-400 block mb-1">
                    Z₂ (ly)
                  </label>
                  <input
                    id="dest-z-input"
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
              <span className="text-[11px] font-mono text-slate-400">
                P₀ = 120 MW, M₀ = 20 kg (Avg: 60 MW / 10 kg)
              </span>
            </div>

            <div className="space-y-3">
              <label htmlFor="flight-ship-preset" className="block text-xs font-mono text-slate-300 uppercase">
                Spacecraft Preset Profile
              </label>
              <select
                id="flight-ship-preset"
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
                  <label htmlFor="flight-vmax" className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                    <span>VelocityMax (m/s)</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">1,000 - 30,000</span>
                </div>
                <input
                  id="flight-vmax"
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
                  <label htmlFor="flight-dampeners" className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Shield className="w-3.5 h-3.5 text-cyan-400" />
                    <span>G-Dampeners Rating</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">1G - 15G</span>
                </div>
                <input
                  id="flight-dampeners"
                  type="number"
                  min="0"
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
                  <label htmlFor="flight-power" className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>Power Output (P) [MW]</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">Avg: 60 MW</span>
                </div>
                <input
                  id="flight-power"
                  type="number"
                  min="1"
                  max="200000"
                  step="5"
                  value={power}
                  onChange={(e) => {
                    setPower(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  D-Warp generator output. Compresses intervening space (lowers DeltaRatio).
                </p>
              </div>

              {/* Core Mass (kg) */}
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="flight-core-mass" className="text-xs font-mono text-slate-300 flex items-center space-x-1.5">
                    <Compass className="w-3.5 h-3.5 text-purple-400" />
                    <span>Core Mass (M) [kg]</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">Avg: 10 kg</span>
                </div>
                <input
                  id="flight-core-mass"
                  type="number"
                  min="1"
                  max="500"
                  step="1"
                  value={coreMass}
                  onChange={(e) => {
                    setCoreMass(e.target.value);
                    setShipPreset('Custom Ship Profile');
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-purple-300 focus:outline-none focus:border-purple-500"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Mass of the DWarp crystalline rod drive unit inside containment.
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

          {/* Astro-Navigation & Table #2.1 Course-Plotting Resolver */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
                <Compass className="w-4 h-4" />
                <span>Astro-Navigation Course-Plotting Check (Table #2.1)</span>
              </div>
              <a
                href="/regulum/character-life/star-travel/index.html#astro-navigation"
                className="text-[11px] font-mono text-cyan-300 hover:underline flex items-center space-x-1"
              >
                <BookOpen className="w-3 h-3" />
                <span>Astrogation Rules</span>
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="astro-skill-select" className="block text-[11px] font-mono text-slate-300 mb-1">
                  Navigator Skill
                </label>
                <select
                  id="astro-skill-select"
                  value={astroSkillChoice}
                  onChange={(e) => setAstroSkillChoice(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="Navigation (Astrogation)|TECH">Navigation (Astrogation) [TECH]</option>
                  <option value="Astronomy|SCI">Astronomy [SCI]</option>
                  <option value="Pilot - Delta Warp|TECH">Pilot - Delta Warp [TECH]</option>
                  <option value="Astronautics|TECH">Astronautics [TECH]</option>
                </select>
              </div>

              <div>
                <label htmlFor="astro-aptitude" className="block text-[11px] font-mono text-slate-300 mb-1">
                  Skill Aptitude
                </label>
                <input
                  id="astro-aptitude"
                  type="number"
                  min="1"
                  max="150"
                  value={skillAptitude}
                  onChange={(e) => setSkillAptitude(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label htmlFor="astro-exp" className="block text-[11px] font-mono text-slate-300 mb-1">
                  Category Exp ({parsedSkillCategory})
                </label>
                <input
                  id="astro-exp"
                  type="number"
                  min="0"
                  max="150"
                  value={categoryExp}
                  onChange={(e) => setCategoryExp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="astro-route-tier" className="block text-[11px] font-mono text-slate-300 mb-1">
                  Route Corridor Tier
                </label>
                <select
                  id="astro-route-tier"
                  value={routeTierOverride}
                  onChange={(e) => setRouteTierOverride(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="AUTO">
                    Auto-Detect ({ASTROGATION_ROUTE_TIERS.find((t) => t.id === autoRouteTier)?.label})
                  </option>
                  {ASTROGATION_ROUTE_TIERS.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.label} (Adv {tier.adversity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-[11px] font-mono text-slate-300 mb-1">Resolution Procedure</span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setAstroProcedure(2)}
                    className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-mono transition border ${
                      astroProcedure === 2
                        ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200 font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Proc 2 (Table #2.1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAstroProcedure(1)}
                    className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-mono transition border ${
                      astroProcedure === 1
                        ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200 font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Proc 1 (Quick)
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-[11px] font-mono text-slate-300 uppercase">
                Situational Modifiers &amp; Equipment
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ASTROGATION_HAZARDS.map((hazard) => {
                  const checked = selectedHazards.includes(hazard.id);
                  const checkboxId = `astro-hazard-${hazard.id}`;
                  return (
                    <div
                      key={hazard.id}
                      className={`flex items-start space-x-2 p-2 rounded-lg border text-xs font-mono transition ${
                        checked
                          ? 'bg-cyan-950/30 border-cyan-500/40 text-slate-100'
                          : 'bg-slate-950/50 border-slate-800 text-slate-400'
                      }`}
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleHazard(hazard.id)}
                        className="mt-0.5 accent-cyan-500"
                      />
                      <label htmlFor={checkboxId} className="cursor-pointer leading-snug flex-1">
                        <span className="block">{hazard.label}</span>
                        <span className="text-[10px] text-cyan-400">
                          {hazard.modifier > 0 ? `+${hazard.modifier}` : hazard.modifier} Adversity
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {/* Astrogation Resolution Readout */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-slate-400 text-[11px]">
                    Combined Skill: <strong className="text-slate-100">{astrogationPreview.combinedSkill}</strong> • Total Adversity:{' '}
                    <strong className="text-amber-300">{astrogationPreview.totalAdversity}</strong> • Plotting Time:{' '}
                    <strong className="text-cyan-300">{astrogationPreview.timeRequiredTurns} turns</strong>
                  </div>
                  <div className="text-sm text-slate-100">
                    Effective Target (Roll &le;):{' '}
                    <strong className="text-emerald-400">{astrogationPreview.effectiveTarget}%</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRollAstrogation}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-black font-bold rounded-xl text-xs font-mono flex items-center space-x-2 transition shadow-lg shadow-cyan-950/40"
                >
                  <Dices className="w-4 h-4" />
                  <span>Roll 1:100sd Plot</span>
                </button>
              </div>

              {lastRolledD100 !== null && (
                <div
                  role="status"
                  className={`p-3 rounded-lg border flex items-start space-x-2.5 ${
                    astrogationPreview.passed && astrogationPreview.outcomeTier === 'nominal_lock'
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : astrogationPreview.outcomeTier === 'gravity_crunch'
                        ? 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                        : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {astrogationPreview.passed && astrogationPreview.outcomeTier === 'nominal_lock' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="font-bold">
                      Rolled 1:100sd = {astrogationPreview.roll}
                      {astroProcedure === 1 ? ` (+${astrogationPreview.totalAdversity} = ${astrogationPreview.modifiedRoll})` : ''}{' '}
                      vs {astrogationPreview.effectiveTarget}% &mdash; {astrogationPreview.passed ? 'VECTOR LOCKED' : 'PLOT FAILED'}
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">{astrogationPreview.outcomeSummary}</p>
                    <MathAuditPanel mathAudit={astrogationPreview.mathAudit} label="Astrogation MathAudit" compact />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Calculations & Results Display (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Criticality Warning Banner if Crunch Threshold Reached */}
          {calculations.isCrunch && (
            <div className="bg-rose-950/80 border-2 border-rose-500/80 rounded-2xl p-4 text-rose-200 space-y-2 animate-pulse">
              <div className="flex items-center space-x-2 text-rose-400 font-bold text-sm uppercase">
                <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                <span>Supercritical Core Warning: &ldquo;Court Crunch&rdquo; Imminent</span>
              </div>
              <p className="text-xs text-rose-300 leading-relaxed font-mono">
                CRITICAL WARNING: The calculated DeltaRatio ({calculations.deltaRatio}) has compressed past the safety floor of 1.39 &times; 10⁻⁸. Crystalline core rods are fizzing into coalescing micro-singularities and will violently implode! Reduce Power Output or abort jump immediately!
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
                &approx; {calculations.totalTrip.totalHours} Total Hours ({Math.round(calculations.totalSeconds).toLocaleString()} seconds)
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
                  {calculations.warpTime.days > 0 ? `${calculations.warpTime.days}d ` : ''}
                  {calculations.warpTime.hours}h {calculations.warpTime.minutes}m
                </span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1">
                <span className="text-slate-400 text-[10px] uppercase block">Accel / Decel Time</span>
                <span className="text-sm font-bold text-amber-300 block">
                  {calculations.accelTime.totalHours} hrs
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                  {calculations.accelTime.days > 0 ? `${calculations.accelTime.days}d ` : ''}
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
                <span>Distance in Kilometers:</span>
                <span className="text-slate-300">{calculations.distKm} km</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Core DeltaRatio:</span>
                <span className={calculations.isCrunch ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {calculations.deltaRatio} {calculations.isCrunch ? '(SUPERCRITICAL)' : '(NOMINAL)'}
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

              {/* Formula 2: Core DeltaRatio */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">2. Drive Core DeltaRatio (P₀ = 120 MW, M₀ = 20 kg):</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <mtext>DeltaRatio</mtext>
                    <mo>=</mo>
                    <mfrac>
                      <mn>0.00139</mn>
                      <mrow>
                        <mn>100</mn>
                        <mo>&times;</mo>
                        <mrow>
                          <mo>(</mo>
                          <mfrac><mi>P</mi><msub><mi>P</mi><mn>0</mn></msub></mfrac>
                          <mo>+</mo>
                          <mfrac><mi>M</mi><msub><mi>M</mi><mn>0</mn></msub></mfrac>
                          <mo>)</mo>
                        </mrow>
                      </mrow>
                    </mfrac>
                  </math>
                </div>
              </div>

              {/* Formula 3: Delta-Warp Time */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">3. Delta-Warp Time (Seconds):</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <msub><mi>T</mi><mtext>warp</mtext></msub>
                    <mo>=</mo>
                    <mtext>DeltaRatio</mtext>
                    <mo>&times;</mo>
                    <mfrac>
                      <mrow>
                        <msub><mi>D</mi><mtext>ly</mtext></msub>
                        <mo>&times;</mo>
                        <mn>9.46</mn>
                        <mo>&times;</mo>
                        <msup><mn>10</mn><mn>12</mn></msup>
                      </mrow>
                      <msub><mi>V</mi><mtext>max</mtext></msub>
                    </mfrac>
                  </math>
                </div>
              </div>

              {/* Formula 4: Accel / Decel Time */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block font-semibold">4. Sub-Light Accel / Decel Time (Seconds):</span>
                <div className="overflow-x-auto py-1">
                  <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
                    <msub><mi>T</mi><mtext>accel</mtext></msub>
                    <mo>=</mo>
                    <mfrac>
                      <mrow>
                        <mn>4</mn>
                        <mo>&times;</mo>
                        <msub><mi>V</mi><mtext>max</mtext></msub>
                      </mrow>
                      <mrow>
                        <mi>G</mi>
                        <mo>+</mo>
                        <mn>1</mn>
                      </mrow>
                    </mfrac>
                  </math>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Searchable 55-System Star Catalog & Planetary Dossiers Browser */}
      <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-100 uppercase tracking-wider flex items-center space-x-2">
              <Globe2 className="w-5 h-5 text-cyan-400" />
              <span>Interactive 55-System 3D Star Catalog &amp; Planetary Dossiers</span>
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-1">
              Search any star, colony world, species homeworld, or sector code and load its coordinates into Departure or Arrival.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveCatalogView('stars')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition border ${
                activeCatalogView === 'stars'
                  ? 'bg-cyan-600 text-black border-cyan-500 font-semibold'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              55 Star Systems
            </button>
            <button
              type="button"
              onClick={() => setActiveCatalogView('dossiers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition border ${
                activeCatalogView === 'dossiers'
                  ? 'bg-cyan-600 text-black border-cyan-500 font-semibold'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              15 Homeworld Dossiers
            </button>
          </div>
        </div>

        <search className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7">
            <label htmlFor="flight-catalog-search" className="block text-xs font-mono text-slate-300 mb-1.5">
              Search Star, Planet, Species, or Sector Code
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="flight-catalog-search"
                type="search"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search Awmonee, Carakuss, Krane, Tabell, C27-2, Pleiades..."
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {activeCatalogView === 'stars' && (
            <fieldset className="md:col-span-5">
              <legend className="text-xs font-mono text-slate-300 mb-1.5">Galactic Quadrant</legend>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'A', label: 'Alpha (A)' },
                  { id: 'B', label: 'Beta (B)' },
                  { id: 'C', label: 'Gamma (C)' },
                  { id: 'D_NEXUS', label: 'Delta (D) / Nexus' }
                ].map((qOpt) => (
                  <button
                    key={qOpt.id}
                    type="button"
                    onClick={() => setCatalogQuadrant(qOpt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition ${
                      catalogQuadrant === qOpt.id
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200 font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {qOpt.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </search>

        {activeCatalogView === 'stars' ? (
          <div className="overflow-x-auto max-h-[420px] rounded-xl border border-slate-800" tabIndex={0} role="region" aria-label="Searchable 55-System Star Catalog">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-slate-950 text-slate-300 border-b border-slate-800 z-10">
                <tr>
                  <th scope="col" className="py-2.5 px-3">System</th>
                  <th scope="col" className="py-2.5 px-2">Sector</th>
                  <th scope="col" className="py-2.5 px-2">Spectral</th>
                  <th scope="col" className="py-2.5 px-2 text-right">Sol Dist</th>
                  <th scope="col" className="py-2.5 px-2 text-right">X / Y / Z (ly)</th>
                  <th scope="col" className="py-2.5 px-3">Worlds &amp; Alignment</th>
                  <th scope="col" className="py-2.5 px-3 text-right">Set Vector</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredCatalog.map((sys) => (
                  <tr key={sys.name} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 text-slate-100 font-semibold">
                      <div>{sys.name}</div>
                      {sys.counterpart && (
                        <div className="text-[10px] text-slate-400 font-normal">
                          {sys.counterpart} • {sys.constellation}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-cyan-300">{sys.quadrant}</td>
                    <td className="py-2.5 px-2 text-slate-300">{sys.spectralClass}</td>
                    <td className="py-2.5 px-2 text-right text-slate-200">
                      {typeof sys.distFromSolLy === 'number' ? `${sys.distFromSolLy.toFixed(2)} ly` : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-400 whitespace-nowrap">
                      ({sys.x}, {sys.y}, {sys.z})
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 max-w-xs">
                      <div>{sys.notes}</div>
                      {sys.alignment && <div className="text-[10px] text-slate-500">{sys.alignment}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleOriginChange(sys.name)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-cyan-600 hover:text-black text-slate-200 text-[11px] transition"
                      >
                        Origin
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDestChange(sys.name)}
                        className="px-2 py-1 rounded bg-cyan-600/20 hover:bg-cyan-600 hover:text-black border border-cyan-500/30 text-cyan-300 text-[11px] transition"
                      >
                        Arrival
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[420px] rounded-xl border border-slate-800" tabIndex={0} role="region" aria-label="Planetary and Species Homeworld Dossiers">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-slate-950 text-slate-300 border-b border-slate-800 z-10">
                <tr>
                  <th scope="col" className="py-2.5 px-3">World / Habitat</th>
                  <th scope="col" className="py-2.5 px-2">System</th>
                  <th scope="col" className="py-2.5 px-2">Primary Species</th>
                  <th scope="col" className="py-2.5 px-2 text-right">Gravity</th>
                  <th scope="col" className="py-2.5 px-2 text-right">Dist (ly)</th>
                  <th scope="col" className="py-2.5 px-3">Governance &amp; Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredDossiers.map((d) => (
                  <tr key={d.planet} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 text-slate-100 font-semibold">{d.planet}</td>
                    <td className="py-2.5 px-2 text-cyan-300">
                      <div>{d.system}</div>
                      <div className="text-[10px] text-slate-500">{d.counterpart}</div>
                    </td>
                    <td className="py-2.5 px-2 text-slate-200">{d.species}</td>
                    <td className="py-2.5 px-2 text-right text-amber-300">{d.gravityG.toFixed(2)}G</td>
                    <td className="py-2.5 px-2 text-right text-slate-300">{d.distFromSolLy.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      <div className="text-slate-200">{d.government} ({d.capital})</div>
                      <div className="text-[11px] text-slate-400">{d.summary}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
