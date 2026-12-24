import React, { useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Copy, Check, Dices } from 'lucide-react';

/**
 * Reusable collapsible MathAudit inspector for Caudex Machina (theEngine).
 * Renders raw dice rolls, consulted Caudex Regulum tables, modifiers,
 * effective target, step-by-step formulas, and a Copy JSON action.
 */
export function MathAuditTriggerPill({ open, onClick, label = 'MathAudit' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      data-testid="math-audit-trigger-pill"
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition-colors print:hidden ${
        open
          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
          : 'bg-cyan-950/60 border-cyan-500/35 text-cyan-300 hover:bg-cyan-900/50 hover:border-cyan-400/60'
      }`}
      title="Inspect raw dice rolls and deterministic rules math"
    >
      <Calculator className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {open ? (
        <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

export default function MathAuditPanel({
  mathAudit,
  label = 'MathAudit',
  compact = false,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  bodyOnly = false,
  className = ''
}) {
  const [internalOpen, setInternalOpen] = useState(Boolean(defaultOpen));
  const [copied, setCopied] = useState(false);

  if (!mathAudit || typeof mathAudit !== 'object') return null;

  const isControlled = typeof controlledOpen === 'boolean';
  const open = isControlled ? controlledOpen : internalOpen;
  const toggleOpen = () => {
    if (onToggle) onToggle();
    if (!isControlled) setInternalOpen((prev) => !prev);
  };

  if (bodyOnly && !open) return null;

  const rollsUsed = Array.isArray(mathAudit.rollsUsed) ? mathAudit.rollsUsed : [];
  const tablesConsulted = Array.isArray(mathAudit.tablesConsulted) ? mathAudit.tablesConsulted : [];
  const modifiers = Array.isArray(mathAudit.modifiers) ? mathAudit.modifiers : [];
  const formulas = Array.isArray(mathAudit.formulas) ? mathAudit.formulas : [];
  const rollSource = mathAudit.rollSource || 'random';

  const handleCopyJson = async (e) => {
    e.stopPropagation();
    try {
      const json = JSON.stringify(mathAudit, null, 2);
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div
      className={`${bodyOnly ? 'mt-1.5' : 'mt-2'} rounded-xl border border-cyan-500/30 bg-slate-950/75 text-slate-200 font-mono print:hidden ${className}`}
      data-testid="math-audit-panel"
    >
      {!bodyOnly && (
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          className={`w-full flex items-center justify-between gap-2 text-left transition-colors hover:bg-cyan-950/30 rounded-xl cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-2 text-[11px]'
          }`}
        >
          <span className="flex items-center flex-wrap gap-1.5 min-w-0">
            <Calculator className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="font-bold text-cyan-300 tracking-wide">{label}</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 text-[10px]">
              {rollsUsed.length === 1 ? '1 roll' : `${rollsUsed.length} rolls`}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${
                rollSource === 'manual'
                  ? 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
                  : rollSource === 'seeded'
                    ? 'bg-purple-950/80 text-purple-300 border border-purple-500/40'
                    : 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/30'
              }`}
            >
              {rollSource}
            </span>
            {tablesConsulted.length > 0 && !compact && (
              <span className="text-[10px] text-slate-400 truncate max-w-[260px]">
                {tablesConsulted[0]}
                {tablesConsulted.length > 1 ? ` +${tablesConsulted.length - 1}` : ''}
              </span>
            )}
          </span>
          <span className="flex items-center gap-1 text-slate-400 shrink-0">
            <span className="hidden sm:inline text-[10px]">{open ? 'Hide' : 'Inspect'}</span>
            {open ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </button>
      )}

      {open && (
        <div className={`px-3 pb-3 ${bodyOnly ? 'pt-2.5' : 'pt-2 border-t border-slate-800/90'} space-y-2.5 text-[11px]`}>
          {/* Header & Copy JSON */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-[10px] text-slate-400">
              <span className="text-cyan-400 font-bold">{mathAudit.engine || 'theEngine'}</span>
              {' • '}
              <span>{mathAudit.ruleset || 'Caudex Regulum'}</span>
              {mathAudit.rngSeed ? ` • seed: ${mathAudit.rngSeed}` : ''}
              {mathAudit.effectiveTarget !== null && mathAudit.effectiveTarget !== undefined && (
                <span className="ml-1.5 text-emerald-300 font-bold">
                  • Target: {mathAudit.effectiveTarget}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:border-cyan-400 text-[10px] text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span>Copied JSON</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>

          {/* Raw Dice Rolls */}
          {rollsUsed.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <Dices className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                <span>Dice Rolls ({rollsUsed.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                {rollsUsed.map((r, idx) => (
                  <span
                    key={`${r.label}-${idx}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px]"
                  >
                    <span className="text-slate-400">{r.label}:</span>
                    <span className="text-cyan-300 font-bold">{r.value}</span>
                    <span className="text-slate-500">/{r.sides}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tables Consulted */}
          {tablesConsulted.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Tables Consulted
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tablesConsulted.map((t, idx) => (
                  <span
                    key={`${t}-${idx}`}
                    className="px-2 py-0.5 rounded bg-cyan-950/50 border border-cyan-500/30 text-cyan-200 text-[10px]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Modifiers */}
          {modifiers.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Modifiers
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {modifiers.map((m, idx) => (
                  <div
                    key={`${m.label}-${idx}`}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/80 border border-slate-800 text-[10px]"
                  >
                    <span className="text-slate-400 truncate">
                      {m.label}
                      {m.source ? ` (${m.source})` : ''}
                    </span>
                    <span className="text-slate-100 font-bold shrink-0">{String(m.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Formulas */}
          {formulas.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Deterministic Equations
              </div>
              <ul className="space-y-1 text-[10px] text-slate-300 list-disc pl-4">
                {formulas.map((f, idx) => (
                  <li key={idx} className="leading-relaxed break-words">
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
