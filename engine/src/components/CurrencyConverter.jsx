import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Coins, ArrowLeftRight, Calculator, Scale, BookOpen, ShoppingBag, RotateCcw } from 'lucide-react';

/**
 * Canonical Genesis RPG currencies (Caudex Centia — Economics & Commerce).
 * Base unit is 1 Dit (Đ):
 *   - 1 Dit (Đ)           = 1 Đ
 *   - 1 Bolb              = 9 Đ
 *   - 1 Free League Coin  = 40 Đ
 *   - 1 Rupee             = 1/3 Đ (0.3333... Đ; 3 Rupees = 1 Đ)
 */
export const GENESIS_CURRENCIES = [
  {
    id: 'dit',
    name: 'Alliance Dit',
    symbol: 'Đ',
    shortLabel: 'Dit (Đ)',
    ditsPerUnit: 1,
    slang: 'cred, credit, neutrinotaler, starbuck, trading credit, watt',
    origin: 'Poly Solar Foundation / Alliance Financial Trust (Courant-backed)',
    plateUrl: '/images/economics/dit-disk-2239.webp',
    plateAlt: 'Non-canonical Year 2239 visual plate of an Alliance Dit-Disk'
  },
  {
    id: 'bolb',
    name: 'Eebekian Bolb',
    symbol: 'Bolb',
    shortLabel: 'Bolb',
    ditsPerUnit: 9,
    slang: 'bek buck, bulb, desert pearl',
    origin: 'Awmonee — cultivated silicate spheres (~50 ml enriched saline water)',
    plateUrl: '/images/economics/bolb-2239.webp',
    plateAlt: 'Non-canonical Year 2239 visual plate of an Eebekian Bolb'
  },
  {
    id: 'league',
    name: 'Free League Coin',
    symbol: 'FLC',
    shortLabel: 'Free League Coin',
    ditsPerUnit: 40,
    slang: 'mikko an wien',
    origin: "N'ming Louik — ornate hexagonal platinum slugs dusted with courant",
    plateUrl: '/images/economics/free-league-coin-2239.webp',
    plateAlt: 'Non-canonical Year 2239 visual plate of a Free League Coin'
  },
  {
    id: 'rupee',
    name: 'Terran Rupee',
    symbol: '₹',
    shortLabel: 'Rupee',
    ditsPerUnit: 1 / 3,
    slang: 'blueback, crimp, tigress',
    origin: 'Earth & Human centres — Palladium-based coins (100 paisa)',
    plateUrl: '/images/economics/rupee-2239.webp',
    plateAlt: 'Non-canonical Year 2239 visual plate of a Terran Palladium Rupee'
  }
];

export const SLASH_SCHEDULE = [
  { id: 'non_essential_digit', label: 'Non-essential digit', dits: 100 },
  { id: 'essential_digit', label: 'Essential digit', dits: 250 },
  { id: 'hand', label: 'Hand', dits: 1000 },
  { id: 'foot', label: 'Foot', dits: 1000 },
  { id: 'arm', label: 'Arm', dits: 3000 },
  { id: 'preferred_arm', label: 'Preferred arm', dits: 5000 },
  { id: 'sense_50', label: 'Primary sense organ (50% loss)', dits: 6000 },
  { id: 'leg', label: 'Leg', dits: 8000 },
  { id: 'last_leg', label: 'Last leg', dits: 10000 },
  { id: 'sense_100', label: 'Primary sense organ (100% loss)', dits: 14000 }
];

export function convertCurrencyAmount(amount, fromId) {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
  const source = GENESIS_CURRENCIES.find((c) => c.id === fromId) || GENESIS_CURRENCIES[0];
  const totalDits = safeAmount * source.ditsPerUnit;

  const converted = {};
  for (const curr of GENESIS_CURRENCIES) {
    converted[curr.id] = totalDits / curr.ditsPerUnit;
  }
  return { totalDits, converted };
}

export function formatMetricDits(dits) {
  if (!Number.isFinite(dits) || dits === 0) return '0 Đ';
  if (dits >= 1_000_000) return `${(dits / 1_000_000).toFixed(4).replace(/\.?0+$/, '')} megadits (MĐ)`;
  if (dits >= 1_000) return `${(dits / 1_000).toFixed(3).replace(/\.?0+$/, '')} kilodits (kĐ)`;
  if (dits < 1) return `${(dits * 100).toFixed(2).replace(/\.?0+$/, '')} centidits (cĐ)`;
  return `${dits.toLocaleString('en-US', { maximumFractionDigits: 2 })} Đ`;
}

export function computePlanetaryTradePrice({ basePrice, totalDemand, residualSupply, actualSupply, priceWindow }) {
  const bp = Math.max(0, Number(basePrice) || 0);
  const td = Math.max(0, Number(totalDemand) || 0);
  const rs = Number(residualSupply) || 0;
  const as = Math.max(0, Number(actualSupply) || 0);
  const pw = Math.max(0, Number(priceWindow) || 0);

  const netDemand = Math.max(1, td + rs);
  const isShortage = as <= netDemand;
  let unitPrice;
  let equation;
  if (isShortage) {
    equation = '2a';
    unitPrice = bp * (1 + ((netDemand - as) / netDemand) * pw);
  } else {
    equation = '2b';
    unitPrice = bp * (1 - ((as - netDemand) / Math.max(1, as)) * pw);
  }
  unitPrice = Math.max(0, unitPrice);
  const modifierPct = bp > 0 ? ((unitPrice - bp) / bp) * 100 : 0;

  return {
    netDemand,
    equation,
    isShortage,
    unitPrice,
    modifierPct,
    totalCargoValue: unitPrice * as
  };
}

function formatNumber(val) {
  if (!Number.isFinite(val)) return '0';
  if (val === 0) return '0';
  if (val < 0.01) return val.toFixed(4);
  if (val < 10) return val.toFixed(2).replace(/\.00$/, '');
  return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export default function CurrencyConverter() {
  const [amount, setAmount] = useState('100');
  const [fromCurrency, setFromCurrency] = useState('dit');

  // Planetary Trade Calculator (Equations 1, 2a, 2b)
  const [basePrice, setBasePrice] = useState('500');
  const [totalDemand, setTotalDemand] = useState('100');
  const [residualSupply, setResidualSupply] = useState('0');
  const [actualSupply, setActualSupply] = useState('60');
  const [priceWindow, setPriceWindow] = useState('0.5');

  // Slash black-market estimator
  const [selectedSlashIds, setSelectedSlashIds] = useState([]);

  const { totalDits, converted } = useMemo(
    () => convertCurrencyAmount(amount, fromCurrency),
    [amount, fromCurrency]
  );

  const tradeResult = useMemo(
    () =>
      computePlanetaryTradePrice({
        basePrice,
        totalDemand,
        residualSupply,
        actualSupply,
        priceWindow
      }),
    [basePrice, totalDemand, residualSupply, actualSupply, priceWindow]
  );

  const slashTotalDits = useMemo(
    () =>
      selectedSlashIds.reduce((sum, id) => {
        const entry = SLASH_SCHEDULE.find((s) => s.id === id);
        return sum + (entry ? entry.dits : 0);
      }, 0),
    [selectedSlashIds]
  );

  const toggleSlashItem = (id) => {
    setSelectedSlashIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="rounded-xl border border-amber-500/30 bg-slate-900/90 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-amber-400">
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>Caudex Machina • Alliance Financial Trust</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
              Currency &amp; Planetary Trade Converter
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Convert between Foundation Dits (Đ), Eebekian Bolbs, Free League Coins, and Terran Rupees,
              or calculate planetary supply-and-demand pricing with canonical Equations 2a &amp; 2b.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/centia/economics/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-xs font-mono text-cyan-300 hover:border-cyan-400 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Economics Canon Rules</span>
            </a>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs font-mono text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Outfitter &amp; Shop</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Section 1: Instant Currency Converter */}
      <section className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-amber-300 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
            <span>Monetary Exchange</span>
          </h2>
          <span className="text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2.5 py-1 rounded-full">
            Metric Notation: {formatMetricDits(totalDits)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="currency-amount" className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Amount to Convert
            </label>
            <input
              id="currency-amount"
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-lg font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="currency-source" className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Source Currency
            </label>
            <select
              id="currency-source"
              value={fromCurrency}
              onChange={(e) => setFromCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base font-mono text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              {GENESIS_CURRENCIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="text-slate-400">Quick amounts:</span>
          {[
            { label: '1 Đ', amt: '1', curr: 'dit' },
            { label: '100 Đ', amt: '100', curr: 'dit' },
            { label: '1,000 Đ', amt: '1000', curr: 'dit' },
            { label: '40,000 Đ (Rose)', amt: '40000', curr: 'dit' },
            { label: '10 Bolbs', amt: '10', curr: 'bolb' },
            { label: '5 Free League', amt: '5', curr: 'league' }
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setAmount(preset.amt);
                setFromCurrency(preset.curr);
              }}
              className="px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* 4 Converted Currency Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {GENESIS_CURRENCIES.map((curr) => {
            const isSource = curr.id === fromCurrency;
            const value = converted[curr.id] ?? 0;
            return (
              <div
                key={curr.id}
                data-testid={`currency-card-${curr.id}`}
                className={`rounded-xl border p-4 flex flex-col gap-3 transition-colors ${
                  isSource
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : 'border-slate-700/80 bg-slate-950/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <img
                    src={curr.plateUrl}
                    alt={curr.plateAlt}
                    width="64"
                    height="64"
                    loading="lazy"
                    className="w-14 h-14 rounded-lg object-cover border border-amber-500/30 bg-[#0b1120] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                      {curr.shortLabel}
                    </div>
                    <div
                      data-testid={`currency-value-${curr.id}`}
                      className="text-xl font-bold font-mono text-amber-300 truncate"
                    >
                      {formatNumber(value)}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-300 leading-snug">{curr.origin}</div>
                <div className="mt-auto pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span className="truncate" title={curr.slang}>
                    Slang: {curr.slang.split(',')[0]}
                  </span>
                  <span className="text-[10px] text-amber-400/80 shrink-0">2239 AI Plate</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Planetary Trade Price Calculator (Equations 1, 2a, 2b) */}
      <section className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-cyan-300 flex items-center gap-2">
            <Calculator className="w-5 h-5" aria-hidden="true" />
            <span>Planetary Market &amp; Supply/Demand Calculator (Eq. 1, 2a &amp; 2b)</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              setBasePrice('500');
              setTotalDemand('100');
              setResidualSupply('0');
              setActualSupply('60');
              setPriceWindow('0.5');
            }}
            className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 hover:text-cyan-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label htmlFor="trade-base-price" className="block text-xs font-mono text-slate-400 mb-1">
              Base Price (Đ)
            </label>
            <input
              id="trade-base-price"
              type="number"
              min="0"
              step="any"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="trade-td" className="block text-xs font-mono text-slate-400 mb-1">
              Total Demand (T.D.)
            </label>
            <input
              id="trade-td"
              type="number"
              min="1"
              step="1"
              value={totalDemand}
              onChange={(e) => setTotalDemand(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="trade-rs" className="block text-xs font-mono text-slate-400 mb-1">
              Residual Supply (R.S.)
            </label>
            <input
              id="trade-rs"
              type="number"
              step="1"
              value={residualSupply}
              onChange={(e) => setResidualSupply(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="trade-as" className="block text-xs font-mono text-slate-400 mb-1">
              Actual Supply (A.S.)
            </label>
            <input
              id="trade-as"
              type="number"
              min="0"
              step="1"
              value={actualSupply}
              onChange={(e) => setActualSupply(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="trade-pw" className="block text-xs font-mono text-slate-400 mb-1">
              Price Window (P.W.)
            </label>
            <input
              id="trade-pw"
              type="number"
              min="0"
              step="0.05"
              value={priceWindow}
              onChange={(e) => setPriceWindow(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-cyan-500/30 bg-slate-950/80 p-4">
          <div>
            <div className="text-xs font-mono uppercase text-slate-400">Net Demand (Eq. 1)</div>
            <div className="text-xl font-bold font-mono text-slate-100">
              {formatNumber(tradeResult.netDemand)} units
            </div>
            <div className="text-xs text-cyan-300 font-mono">
              Active Formula: Equation {tradeResult.equation} ({tradeResult.isShortage ? 'Shortage Markup' : 'Surplus Discount'})
            </div>
          </div>
          <div>
            <div className="text-xs font-mono uppercase text-slate-400">Equilibrium Price / Unit</div>
            <div data-testid="trade-unit-price" className="text-xl font-bold font-mono text-amber-300">
              {formatNumber(tradeResult.unitPrice)} Đ
            </div>
            <div className="text-xs font-mono text-slate-400">
              {tradeResult.modifierPct >= 0 ? '+' : ''}
              {tradeResult.modifierPct.toFixed(1)}% vs. Base Price
            </div>
          </div>
          <div>
            <div className="text-xs font-mono uppercase text-slate-400">Total Cargo Value ({actualSupply || 0} units)</div>
            <div className="text-xl font-bold font-mono text-emerald-300">
              {formatNumber(tradeResult.totalCargoValue)} Đ
            </div>
            <div className="text-xs font-mono text-slate-400">
              {formatMetricDits(tradeResult.totalCargoValue)}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Black Market Slash Estimator */}
      <section className="rounded-xl border border-rose-500/30 bg-slate-900/80 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/images/economics/slash-2239.webp"
              alt="Redacted NSFW visual plate for Slash black-market exchange"
              width="48"
              height="48"
              loading="lazy"
              className="w-12 h-12 rounded-lg object-cover border border-rose-500/40 bg-[#0b1120] shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold text-rose-300 flex items-center gap-2">
                <Scale className="w-5 h-5" aria-hidden="true" />
                <span>Underworld &ldquo;Slash&rdquo; Collateral Estimator</span>
              </h2>
              <p className="text-xs text-slate-400">
                Canonical black-market conversion schedule (6-month prosthetic/regrowth lock applies).
              </p>
            </div>
          </div>
          <div className="text-right font-mono">
            <div className="text-xs uppercase text-slate-400">Selected Collateral</div>
            <div data-testid="slash-total-dits" className="text-lg font-bold text-rose-300">
              {formatNumber(slashTotalDits)} Đ
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {SLASH_SCHEDULE.map((item) => {
            const active = selectedSlashIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleSlashItem(item.id)}
                className={`text-left px-3 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                  active
                    ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                    : 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-rose-500/50'
                }`}
              >
                <div className="font-semibold">{item.label}</div>
                <div className="text-amber-300">{item.dits.toLocaleString('en-US')} Đ</div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
