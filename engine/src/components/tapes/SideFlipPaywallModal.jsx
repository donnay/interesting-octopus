import React from 'react';
import { Disc, Sparkles, LogIn, X, CreditCard, Tag } from 'lucide-react';

export default function SideFlipPaywallModal({
  open,
  isAnonymous,
  unlocking,
  error,
  onSignInAndUnlock,
  onStartCheckout,
  onClose
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-labelledby="side-flip-title"
      data-testid="side-flip-modal"
    >
      <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-500/60 bg-slate-950 text-amber-100 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-3.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-xs tracking-widest uppercase">
            <Disc className="w-4 h-4 animate-spin" aria-hidden="true" />
            END OF SIDE A // FLIP CASSETTE TO SIDE B
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-amber-200 cursor-pointer"
            aria-label="Close cassette flip modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <h2 id="side-flip-title" className="text-lg font-bold text-amber-200">
              Airlock #1 Cycles Open — Enter E.S. Racine
            </h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              You survived Act I aboard <span className="text-amber-300">E.S. Icarus</span>. Flip to{' '}
              <span className="text-cyan-300 font-bold">SIDE B</span> to breach the Zero-G Cargo Bay,
              fight the Aracnian Pirate Scavengers, splice the Black Box, and attempt the canonical 1988
              Wreckage Meteor Gambit at Moon Sedna-IVb.{' '}
              <strong className="text-emerald-300">1 paid host unlocks Side B for all 3 Co-op friends.</strong>
            </p>
          </div>

          {/* 3 Stripe Live Checkout Plans */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Plan 1: Single Tape */}
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                  Single Tape
                </div>
                <div className="text-xl font-bold text-white">
                  $5.99 <span className="text-[10px] font-normal text-slate-400">USD one-time</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Permanent unlock for Tape 01 (Acts I–III) + unlimited replays &amp; Co-op hosting.
                </p>
              </div>
              {!isAnonymous && (
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => onStartCheckout('tape_01')}
                  data-testid="checkout-tape-01-btn"
                  className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {unlocking ? 'Redirecting...' : 'Unlock Tape 01'}
                </button>
              )}
            </div>

            {/* Plan 2: Poly Solar Uplink Monthly */}
            <div className="rounded-xl border-2 border-amber-500/70 bg-amber-950/20 p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Uplink Pass
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[9px]">
                    POPULAR
                  </span>
                </div>
                <div className="text-xl font-bold text-white">
                  $11.99 <span className="text-[10px] font-normal text-amber-200/80">/ mo USD</span>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug">
                  Unlocks all Digital Tapes (Tape 01 + Tape 02 &amp; future drops) + unlimited Co-op hosting. Cancel anytime.
                </p>
              </div>
              {!isAnonymous && (
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => onStartCheckout('uplink_monthly')}
                  data-testid="checkout-uplink-monthly-btn"
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {unlocking ? 'Redirecting...' : 'Start Monthly Uplink'}
                </button>
              )}
            </div>

            {/* Plan 3: Poly Solar Uplink Annual */}
            <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/20 p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  <span>Uplink Annual</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[9px]">
                    SAVE 31%
                  </span>
                </div>
                <div className="text-xl font-bold text-white">
                  $99 <span className="text-[10px] font-normal text-emerald-200/80">/ yr USD</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Full year of Poly Solar Uplink access to every Digital Tape and Veteran Crunch updates.
                </p>
              </div>
              {!isAnonymous && (
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => onStartCheckout('uplink_annual')}
                  data-testid="checkout-uplink-annual-btn"
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {unlocking ? 'Redirecting...' : 'Start Annual Uplink'}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-2">
            <Tag className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              Have a promo or founder code? Enter it directly on the Stripe Checkout screen. Secured by Stripe.
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg border border-red-500/50 bg-red-950/40 text-xs text-red-200">
              {error}
            </div>
          )}

          {isAnonymous && (
            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                disabled={unlocking}
                onClick={onSignInAndUnlock}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Sign In with Google / Email to Unlock Side B
              </button>
            </div>
          )}

          {!isAnonymous && (
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CreditCard className="w-3 h-3" aria-hidden="true" />
                Automatic tax calculated at checkout
              </span>
              <span>Returns you directly into Act II with your crew intact</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
