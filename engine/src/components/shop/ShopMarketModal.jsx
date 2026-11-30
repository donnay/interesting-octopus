import React from 'react';
import { Coins, Rocket, Scale, X } from 'lucide-react';
import {
  AVAILABILITY_CODES,
  CONVERSION_MATRIX,
  TRADE_PRICE_PRESETS,
  TRANSIT_ROUTES,
  TRAVEL_CLASS_MULTIPLIERS,
  formatDits
} from '../../data/shoppingCatalog';

export default function ShopMarketModal({
  econDialogRef,
  econDialogTitleId,
  priceMultiplier,
  tradeMode,
  setTradeMode,
  netDemand,
  setNetDemand,
  actualSupply,
  setActualSupply,
  priceWindow,
  setPriceWindow,
  bodyMassKg,
  inventorySummary,
  transitEstimate,
  transitRouteId,
  setTransitRouteId,
  transitGravityG,
  setTransitGravityG,
  transitDistance,
  setTransitDistance,
  transitClassId,
  setTransitClassId,
  addTransitTicketToCart
}) {
  return (
    <dialog
      ref={econDialogRef}
      className="shop-dialog"
      aria-labelledby={econDialogTitleId}
      {...({ closedby: 'any' })}
    >
      <div className="p-5 sm:p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 block">
              Caudex Centia • Economics, Trade &amp; Starport Transit
            </span>
            <h1 id={econDialogTitleId} className="text-xl font-black font-['Orbitron'] text-white">
              TRADE PRICING, CURRENCY &amp; SPACE TRANSIT CALCULATOR
            </h1>
          </div>
          <button
            type="button"
            onClick={() => econDialogRef.current?.close()}
            aria-label="Close Trade Pricing & Transit Calculator"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 1. Canonical Currency Conversions */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-2">
            <Coins className="w-4 h-4" aria-hidden="true" />
            <span>Alliance Currency Conversions (Bolb, Dit, Free League Coin, Rupee)</span>
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-900/90 text-slate-300 font-mono">
                  <th scope="col" className="px-3 py-2">From \ To</th>
                  <th scope="col" className="px-3 py-2">Bolb</th>
                  <th scope="col" className="px-3 py-2">Dit (Đ)</th>
                  <th scope="col" className="px-3 py-2">Free League Coin</th>
                  <th scope="col" className="px-3 py-2">Rupee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {CONVERSION_MATRIX.map((row) => (
                  <tr key={row.from}>
                    <th scope="row" className="px-3 py-2 text-white font-semibold">{row.from}</th>
                    <td className="px-3 py-2">{row.bolb}</td>
                    <td className="px-3 py-2 text-amber-300">{row.dit}</td>
                    <td className="px-3 py-2">{row.flc}</td>
                    <td className="px-3 py-2">{row.rupee}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Supply & Demand Price Window Calculator */}
        <section className="space-y-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-amber-400 flex items-center gap-2">
            <Scale className="w-4 h-4" aria-hidden="true" />
            <span>Planetary Supply &amp; Demand Price Modifier ({priceMultiplier.toFixed(2)}× Active)</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="econ-trade-mode" className="font-mono text-slate-300">
                Market Pricing Mode
              </label>
              <select
                id="econ-trade-mode"
                value={tradeMode}
                onChange={(e) => setTradeMode(e.target.value)}
                className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
              >
                {TRADE_PRICE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            {tradeMode === 'canonical_formula' && (
              <>
                <div className="flex flex-col gap-1">
                  <label htmlFor="econ-nd" className="font-mono text-slate-300">
                    Net Demand (N.D. = T.D. ± R.S.)
                  </label>
                  <input
                    id="econ-nd"
                    type="number"
                    min="1"
                    value={netDemand}
                    onChange={(e) => setNetDemand(Number(e.target.value))}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="econ-as" className="font-mono text-slate-300">
                    Actual Supply (A.S.)
                  </label>
                  <input
                    id="econ-as"
                    type="number"
                    min="0"
                    value={actualSupply}
                    onChange={(e) => setActualSupply(Number(e.target.value))}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label htmlFor="econ-pw" className="font-mono text-slate-300">
                    Planetary Price Window (P.W., e.g. 0.25 = ±25%)
                  </label>
                  <input
                    id="econ-pw"
                    type="number"
                    step="0.05"
                    min="0"
                    max="2"
                    value={priceWindow}
                    onChange={(e) => setPriceWindow(Number(e.target.value))}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* 3. Space Transport & Orbital Ferry Calculator (#10.23 & #10.24) */}
        <section className="space-y-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-2">
            <Rocket className="w-4 h-4" aria-hidden="true" />
            <span>Space Transport Passage Calculator (Tables #10.23 &amp; #10.24)</span>
          </h2>
          <p className="text-xs text-slate-400">
            Operative mass: <strong className="text-white">{bodyMassKg} kg</strong> body +{' '}
            <strong className="text-cyan-300">{inventorySummary.carriedMassKg} kg</strong> gear ={' '}
            <strong className="text-amber-300">{transitEstimate.totalMassKg} kg</strong> total passage mass.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="transit-route" className="font-mono text-slate-300">
                Route / Service Type
              </label>
              <select
                id="transit-route"
                value={transitRouteId}
                onChange={(e) => setTransitRouteId(e.target.value)}
                className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
              >
                {TRANSIT_ROUTES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} ({r.rate} Đ/kg)
                  </option>
                ))}
              </select>
            </div>
            {transitEstimate.route.usesGravitySquared ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="transit-g" className="font-mono text-slate-300">
                  Planetary Gravity (G)
                </label>
                <input
                  id="transit-g"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={transitGravityG}
                  onChange={(e) => setTransitGravityG(Number(e.target.value))}
                  className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <label htmlFor="transit-dist" className="font-mono text-slate-300">
                  {transitEstimate.route.unitLabel}
                </label>
                <input
                  id="transit-dist"
                  type="number"
                  step="0.5"
                  min="0.1"
                  value={transitDistance}
                  onChange={(e) => setTransitDistance(Number(e.target.value))}
                  className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                />
              </div>
            )}

            {transitEstimate.route.usesClass && (
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label htmlFor="transit-class" className="font-mono text-slate-300">
                  Travel Class Multiplier (Table #10.24)
                </label>
                <select
                  id="transit-class"
                  value={transitClassId}
                  onChange={(e) => setTransitClassId(e.target.value)}
                  className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                >
                  {TRAVEL_CLASS_MULTIPLIERS.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.label} ({tc.display})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-end sm:col-span-1">
              <button
                type="button"
                onClick={addTransitTicketToCart}
                className="w-full min-h-[40px] px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold font-mono rounded-lg cursor-pointer"
              >
                Add Ticket ({formatDits(transitEstimate.costDits)})
              </button>
            </div>
          </div>
        </section>

        {/* 4. Availability Code Reference */}
        <details className="rounded-xl border border-slate-800 p-3 text-xs">
          <summary className="font-mono font-bold text-cyan-300 cursor-pointer">
            Table #10.25 — Availability Code Reference (A–X)
          </summary>
          <dl className="mt-3 space-y-2 text-slate-300">
            {AVAILABILITY_CODES.map((ac) => (
              <div key={ac.code} className="flex gap-2">
                <dt className="font-mono font-bold text-amber-300 shrink-0 w-6">{ac.code}</dt>
                <dd>{ac.description}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </dialog>
  );
}
