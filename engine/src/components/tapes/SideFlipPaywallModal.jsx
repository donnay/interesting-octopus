import React from 'react';
import { Disc, Lock, Sparkles, LogIn, X } from 'lucide-react';

export default function SideFlipPaywallModal({
  open,
  isAnonymous,
  unlocking,
  error,
  onSignInAndUnlock,
  onUnlockEarlyAccess,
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
      <div className="w-full max-w-lg rounded-2xl border-2 border-amber-500/60 bg-slate-950 text-amber-100 shadow-2xl overflow-hidden">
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
              Wreckage Meteor Gambit at Moon Sedna-IVb.
            </p>
          </div>

          {/* Phase 1 Early Access Founder Pass + Phase 2 Pricing Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/25 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Early Access Founder Pass
              </div>
              <div className="text-xl font-bold text-white">
                FREE <span className="text-[11px] font-normal text-emerald-300">Phase 1 Preview</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Sign in with Google or Email to unlock Act II &amp; III of Tape 01, save your Co-op ship
                code, and generate your Obituary Strip.
              </p>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3.5 space-y-1.5 opacity-80">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Poly Solar Uplink (Phase 2)
              </div>
              <div className="text-xl font-bold text-slate-200">
                $5.99 <span className="text-[11px] font-normal text-slate-400">/ Tape or $11.99/mo</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Coming soon: Tape 02 (The Andromedian Rose), Tape 03, and Full 1988 Crunch Veteran Mode.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg border border-red-500/50 bg-red-950/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
            {isAnonymous ? (
              <button
                type="button"
                disabled={unlocking}
                onClick={onSignInAndUnlock}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {unlocking ? 'Flipping Cassette...' : 'Sign In & Unlock Side B (Free)'}
              </button>
            ) : (
              <button
                type="button"
                disabled={unlocking}
                onClick={onUnlockEarlyAccess}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                {unlocking ? 'Flipping Cassette...' : 'Flip to Side B — Unlock Free Preview'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
