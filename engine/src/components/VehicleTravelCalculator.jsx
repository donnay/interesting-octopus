import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Gauge, Clock, BatteryCharging, Compass, BookOpen, Rocket, Filter } from 'lucide-react';

const KNOT_TO_KMH = 1.852;
const MILE_TO_KM = 1.609344;

/**
 * Canonical non-spacefaring planetary vehicles (Caudex Centia — Transportation & Tables #10.16–#10.18).
 * Excludes spacefaring craft (Excalibur/Osprey/Starships — use /machina/flight for interstellar travel).
 */
export const PLANETARY_VEHICLES = [
  {
    id: 'hover-bike',
    name: 'Hover Bike',
    category: 'Hover',
    avgKmh: 660,
    maxKmh: 700,
    batteryHours: 48,
    passengers: '1–2',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Fastest conventional planetary craft; rear burner engages above 500 km/h.'
  },
  {
    id: 'wind-current',
    name: 'Wind Current',
    category: 'Air',
    avgKmh: 500,
    maxKmh: 550,
    batteryHours: 36,
    passengers: '1–2',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Automatic altitude & course finder; agile low-altitude atmospheric craft.'
  },
  {
    id: 'wheel',
    name: 'Wheel',
    category: 'Land',
    avgKmh: 380,
    maxKmh: 410,
    batteryHours: 24,
    passengers: '2',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Single-wheel gyro-stabilized cockpit; tightest turn limit 200 km/h.'
  },
  {
    id: 'skif-car',
    name: 'Skif Car',
    category: 'Hover',
    avgKmh: 370,
    maxKmh: 400,
    batteryHours: 36,
    passengers: '2',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Operates up to 3 G; compresses atmospheric hydrogen; 4 cm–3 m hover.'
  },
  {
    id: 'computer-skif',
    name: 'Computer Skif',
    category: 'Hover',
    avgKmh: 340,
    maxKmh: 380,
    batteryHours: 24,
    passengers: '3',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Computer-piloted 3-seat skiff rated up to 3 G.'
  },
  {
    id: 'wheels',
    name: 'Wheels',
    category: 'Land',
    avgKmh: 260,
    maxKmh: 380,
    batteryHours: 18,
    passengers: '4',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Dual-wheel gyro cockpit with 5-point harnesses and anti-boarding spin lock.'
  },
  {
    id: 'ccv',
    name: 'Computer Controlled Vehicle (C.C.V.)',
    category: 'Hover',
    avgKmh: 260,
    maxKmh: 300,
    batteryHours: 45,
    passengers: '4',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Standard civilian/police hover car (10 cm hover height, auto or manual mode).'
  },
  {
    id: 'mahendoshi-lander',
    name: 'Mahendoshi Lander',
    category: 'Land',
    avgKmh: 200,
    maxKmh: 300,
    batteryHours: 36,
    passengers: '1 (Mahendoshi)',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Compact Mark Ashura mining & tunnel hauler built for Mahendoshi physiology.'
  },
  {
    id: 'hover-truck',
    name: 'Hover Truck',
    category: 'Hover',
    avgKmh: 200,
    maxKmh: 250,
    batteryHours: 45,
    passengers: '2–10',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Utility C.C.V. variant with 2 m³ cargo bed or 10-seat hard-top conversion.'
  },
  {
    id: 'stan-truck',
    name: 'STAN Truck',
    category: 'Land',
    avgKmh: 200,
    maxKmh: 250,
    batteryHours: 24,
    passengers: '3–30',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Heavy military ground transport; supports balloon, knob, scoop, or spike tires.'
  },
  {
    id: 'dolphin-surface',
    name: 'Dolphin Submersible (Surface)',
    category: 'Water',
    avgKmh: Math.round(70 * KNOT_TO_KMH * 10) / 10,
    maxKmh: Math.round(90 * KNOT_TO_KMH * 10) / 10,
    batteryHours: 18,
    passengers: '8',
    canonSource: 'Caudex Centia — Transportation (70 / 90 knots)',
    notes: '8-person hydro-jet craft rated to 2 km dive depth.'
  },
  {
    id: 'high-gravity-skiff',
    name: 'High Gravity Skiff',
    category: 'Air',
    avgKmh: 90,
    maxKmh: 130,
    batteryHours: 36,
    passengers: '4',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Atmospheric hydrogen-burning skiff engineered for medium-to-high-G worlds.'
  },
  {
    id: 'sts-sled',
    name: 'Snow Terrain Sled (S.T.S.)',
    category: 'Land',
    avgKmh: 65,
    maxKmh: 80,
    batteryHours: 36,
    passengers: '6',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'Tracked arctic sled with ice-density scanner (30 cm minimum ice thickness).'
  },
  {
    id: 'dolphin-submerged',
    name: 'Dolphin Submersible (Submerged)',
    category: 'Water',
    avgKmh: Math.round(15 * KNOT_TO_KMH * 10) / 10,
    maxKmh: Math.round(35 * KNOT_TO_KMH * 10) / 10,
    batteryHours: 8,
    passengers: '8',
    canonSource: 'Caudex Centia — Transportation (15 / 35 knots)',
    notes: 'Submerged hydro-jet transit; includes 4 deep-diving hard shells & 2 arms.'
  },
  {
    id: 'climber',
    name: 'Climber ("Two-Legged Murphy")',
    category: 'Land',
    avgKmh: 10,
    maxKmh: 15,
    batteryHours: 35,
    passengers: '1',
    canonSource: 'Caudex Centia — Transportation',
    notes: 'All-terrain bipedal prospector walker (climbing 2 m/s; heat-shielded to 500°C).'
  }
];

export function convertDistanceToKm(distance, unit) {
  const num = Number(distance);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (unit === 'mi') return num * MILE_TO_KM;
  if (unit === 'nm') return num * KNOT_TO_KMH;
  return num;
}

export function calculateTravelTime({ distanceKm, speedKmh, batteryHours }) {
  const safeDist = Math.max(0, Number(distanceKm) || 0);
  const safeSpeed = Math.max(0.001, Number(speedKmh) || 0);
  const totalHours = safeDist / safeSpeed;
  const totalSeconds = Math.round(totalHours * 3600);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const battPeriod = Number(batteryHours) > 0 ? Number(batteryHours) : null;
  const battsRequired = battPeriod && totalHours > 0 ? Math.ceil(totalHours / battPeriod) : 0;
  const battSwaps = Math.max(0, battsRequired - 1);

  return {
    totalHours,
    totalSeconds,
    days,
    hours,
    minutes,
    seconds,
    battsRequired,
    battSwaps
  };
}

export function formatDuration({ days, hours, minutes, seconds, totalSeconds }) {
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (days === 0 && hours === 0 && seconds > 0) parts.push(`${seconds}s`);
  return parts.join(' ') || '< 1s';
}

export default function VehicleTravelCalculator() {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [vehicleId, setVehicleId] = useState('hover-bike');
  const [speedMode, setSpeedMode] = useState('average'); // 'average' | 'max'
  const [distance, setDistance] = useState('500');
  const [distanceUnit, setDistanceUnit] = useState('km'); // 'km' | 'mi' | 'nm'

  const filteredVehicles = useMemo(() => {
    if (categoryFilter === 'All') return PLANETARY_VEHICLES;
    return PLANETARY_VEHICLES.filter((v) => v.category === categoryFilter);
  }, [categoryFilter]);

  const selectedVehicle = useMemo(
    () => PLANETARY_VEHICLES.find((v) => v.id === vehicleId) || PLANETARY_VEHICLES[0],
    [vehicleId]
  );

  const distanceKm = useMemo(() => convertDistanceToKm(distance, distanceUnit), [distance, distanceUnit]);
  const activeSpeedKmh = speedMode === 'max' ? selectedVehicle.maxKmh : selectedVehicle.avgKmh;

  const primaryResult = useMemo(
    () =>
      calculateTravelTime({
        distanceKm,
        speedKmh: activeSpeedKmh,
        batteryHours: selectedVehicle.batteryHours
      }),
    [distanceKm, activeSpeedKmh, selectedVehicle.batteryHours]
  );

  const alternateSpeedKmh = speedMode === 'max' ? selectedVehicle.avgKmh : selectedVehicle.maxKmh;
  const alternateResult = useMemo(
    () =>
      calculateTravelTime({
        distanceKm,
        speedKmh: alternateSpeedKmh,
        batteryHours: selectedVehicle.batteryHours
      }),
    [distanceKm, alternateSpeedKmh, selectedVehicle.batteryHours]
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="rounded-xl border border-cyan-500/30 bg-slate-900/90 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400">
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Caudex Machina • Planetary Surface &amp; Atmospheric Transit</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
              Planetary Vehicle Travel Time Calculator
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Select any canonical non-spacefaring land, hover, air, or water vehicle, toggle between
              <strong> Average (Cruising)</strong> and <strong>Max (Top) Speed</strong>, and enter a distance to
              compute transit duration and Batt swaps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/centia/technology/transportation/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-xs font-mono text-cyan-300 hover:border-cyan-400 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Transportation Specs</span>
            </a>
            <Link
              to="/flight"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs font-mono text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Interstellar Flight Calc</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Calculator Card */}
      <section className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-5 sm:p-6 space-y-5">
        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            Category:
          </span>
          {['All', 'Land', 'Hover', 'Air', 'Water'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoryFilter(cat);
                if (cat !== 'All' && selectedVehicle.category !== cat) {
                  const firstMatch = PLANETARY_VEHICLES.find((v) => v.category === cat);
                  if (firstMatch) setVehicleId(firstMatch.id);
                }
              }}
              className={`px-3 py-1 rounded-full border transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-bold'
                  : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-cyan-500/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Inputs Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Vehicle Selector */}
          <div>
            <label htmlFor="vehicle-select" className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Select Vehicle (Non-Spacefaring)
            </label>
            <select
              id="vehicle-select"
              value={selectedVehicle.id}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {filteredVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.category} — {v.avgKmh}/{v.maxKmh} km/h)
                </option>
              ))}
            </select>
          </div>

          {/* Speed Mode Toggle */}
          <div>
            <span className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Speed Profile
            </span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Speed Profile">
              <button
                type="button"
                data-testid="speed-mode-average"
                onClick={() => setSpeedMode('average')}
                className={`px-3 py-2.5 rounded-lg border text-xs font-mono font-bold transition-colors cursor-pointer ${
                  speedMode === 'average'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/40'
                }`}
              >
                Average ({selectedVehicle.avgKmh} km/h)
              </button>
              <button
                type="button"
                data-testid="speed-mode-max"
                onClick={() => setSpeedMode('max')}
                className={`px-3 py-2.5 rounded-lg border text-xs font-mono font-bold transition-colors cursor-pointer ${
                  speedMode === 'max'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-500/40'
                }`}
              >
                Max ({selectedVehicle.maxKmh} km/h)
              </button>
            </div>
          </div>

          {/* Distance + Unit */}
          <div>
            <label htmlFor="travel-distance" className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Trip Distance
            </label>
            <div className="flex gap-2">
              <input
                id="travel-distance"
                type="number"
                min="0"
                step="any"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <select
                aria-label="Distance unit"
                value={distanceUnit}
                onChange={(e) => setDistanceUnit(e.target.value)}
                className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2.5 text-sm font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="km">km</option>
                <option value="mi">miles</option>
                <option value="nm">nmi</option>
              </select>
            </div>
          </div>
        </div>

        {/* Result Readout */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-cyan-500/35 bg-slate-950/90 p-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-slate-400">
              <Clock className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>Estimated Travel Time</span>
            </div>
            <div data-testid="travel-time-output" className="mt-1 text-3xl font-bold font-mono text-amber-300">
              {formatDuration(primaryResult)}
            </div>
            <div className="mt-1 text-xs font-mono text-slate-400">
              {primaryResult.totalHours.toFixed(2)} hours ({distanceKm.toLocaleString('en-US', { maximumFractionDigits: 1 })} km)
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>{speedMode === 'max' ? 'At Average Speed' : 'At Max Speed'}</span>
            </div>
            <div data-testid="travel-time-alternate" className="mt-1 text-2xl font-bold font-mono text-cyan-300">
              {formatDuration(alternateResult)}
            </div>
            <div className="mt-1 text-xs font-mono text-slate-400">
              {alternateSpeedKmh} km/h ({speedMode === 'max' ? 'Cruising' : 'Top Speed'})
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-slate-400">
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Power / Batt Endurance</span>
            </div>
            <div data-testid="travel-batts-output" className="mt-1 text-2xl font-bold font-mono text-emerald-300">
              {primaryResult.battsRequired === 0
                ? '0 Batts'
                : `${primaryResult.battsRequired} Batt${primaryResult.battsRequired > 1 ? 's' : ''}`}
            </div>
            <div className="mt-1 text-xs font-mono text-slate-400">
              {selectedVehicle.batteryHours}h/Batt &bull;{' '}
              {primaryResult.battSwaps === 0
                ? 'No swap needed'
                : `${primaryResult.battSwaps} swap${primaryResult.battSwaps > 1 ? 's' : ''} en route`}
            </div>
          </div>
        </div>

        {/* Selected Vehicle Dossier Bar */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-slate-100">{selectedVehicle.name}</strong> ({selectedVehicle.category} &bull; Crew/Passengers:{' '}
            {selectedVehicle.passengers}): {selectedVehicle.notes}
          </div>
          <span className="font-mono text-[11px] text-slate-400">{selectedVehicle.canonSource}</span>
        </div>
      </section>

      {/* All-Vehicles Comparison Table */}
      <section className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-100 font-mono uppercase tracking-wider">
          All Planetary Vehicles Comparison ({distanceKm.toLocaleString('en-US', { maximumFractionDigits: 1 })} km)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono border-collapse">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-2 pr-3">Vehicle</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Avg Speed</th>
                <th className="py-2 pr-3">Time (Avg)</th>
                <th className="py-2 pr-3">Max Speed</th>
                <th className="py-2 pr-3">Time (Max)</th>
                <th className="py-2">Batt Life</th>
              </tr>
            </thead>
            <tbody>
              {PLANETARY_VEHICLES.map((v) => {
                const avgRes = calculateTravelTime({ distanceKm, speedKmh: v.avgKmh, batteryHours: v.batteryHours });
                const maxRes = calculateTravelTime({ distanceKm, speedKmh: v.maxKmh, batteryHours: v.batteryHours });
                const isSelected = v.id === selectedVehicle.id;
                return (
                  <tr
                    key={v.id}
                    onClick={() => setVehicleId(v.id)}
                    className={`border-b border-slate-800/80 cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-500/15 text-cyan-100' : 'hover:bg-slate-800/50 text-slate-300'
                    }`}
                  >
                    <td className="py-2 pr-3 font-semibold">{v.name}</td>
                    <td className="py-2 pr-3 text-slate-400">{v.category}</td>
                    <td className="py-2 pr-3">{v.avgKmh} km/h</td>
                    <td className="py-2 pr-3 text-cyan-300">{formatDuration(avgRes)}</td>
                    <td className="py-2 pr-3">{v.maxKmh} km/h</td>
                    <td className="py-2 pr-3 text-amber-300">{formatDuration(maxRes)}</td>
                    <td className="py-2 text-slate-400">{v.batteryHours}h</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
