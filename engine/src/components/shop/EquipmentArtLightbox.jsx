import React, { useEffect, useState } from 'react';
import { X, ExternalLink, Sparkles, BookOpen } from 'lucide-react';
import { PROVENANCE } from '../../utils/equipmentArt';

/**
 * Shared Canon-first Equipment Art Lightbox for /machina/shop, Character Sheet,
 * Vault, and Combat Tracker. Defaults to 1988 Canon art when present and offers
 * an interactive 1988 Canon <-> Year 2239 Plate toggle plus multi-view tabs.
 */
export default function EquipmentArtLightbox({ item, art, onClose }) {
  const [mode, setMode] = useState(() =>
    art?.hasCanon ? PROVENANCE.CANON : PROVENANCE.PLATE
  );
  const [canonViewIdx, setCanonViewIdx] = useState(0);

  useEffect(() => {
    setMode(art?.hasCanon ? PROVENANCE.CANON : PROVENANCE.PLATE);
    setCanonViewIdx(0);
  }, [art]);

  useEffect(() => {
    if (!art) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (
        mode === PROVENANCE.CANON &&
        art.canon.length > 1 &&
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      ) {
        setCanonViewIdx((prev) =>
          e.key === 'ArrowRight'
            ? (prev + 1) % art.canon.length
            : (prev - 1 + art.canon.length) % art.canon.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [art, mode, onClose]);

  if (!art) return null;

  const isCanonActive = mode === PROVENANCE.CANON && art.hasCanon;
  const activeCanonView = art.canon[canonViewIdx] || art.canon[0] || null;
  const activeSrc = isCanonActive ? activeCanonView?.src : art.plate?.src;
  const activeAlt = isCanonActive ? activeCanonView?.alt : art.plate?.alt;
  const displayTitle = item?.name || item?.displayName || art.plate?.name || art.id;
  const tableId = item?.tableId || art.plate?.tableId || '';
  const centiaPage = art.centiaPage || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayTitle} illustration`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-cyan-500/35 bg-[#0b1120] p-4 sm:p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {isCanonActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/20 border border-amber-400/50 text-amber-300">
                  <BookOpen className="w-3 h-3" />
                  1988 Canon
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
                  <Sparkles className="w-3 h-3" />
                  Year 2239 Plate
                </span>
              )}
              {tableId && (
                <span className="text-[11px] font-mono text-slate-400">
                  Table #{tableId}
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-white leading-tight truncate">
              {displayTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close illustration preview"
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {art.hasBoth && (
          <div
            className="inline-flex rounded-lg p-0.5 bg-slate-900 border border-slate-700/80 mb-3"
            role="tablist"
            aria-label="Illustration provenance"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isCanonActive}
              onClick={() => setMode(PROVENANCE.CANON)}
              className={`px-3 py-1 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer ${
                isCanonActive
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              1988 Canon
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isCanonActive}
              onClick={() => setMode(PROVENANCE.PLATE)}
              className={`px-3 py-1 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer ${
                !isCanonActive
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Year 2239 Plate
            </button>
          </div>
        )}

        <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center aspect-square">
          {activeSrc && (
            <img
              src={activeSrc}
              alt={activeAlt || displayTitle}
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {isCanonActive && art.canon.length > 1 && (
          <div className="flex items-center justify-center gap-2 mt-2.5" role="group" aria-label="Canon views">
            {art.canon.map((view, idx) => (
              <button
                key={view.src}
                type="button"
                onClick={() => setCanonViewIdx(idx)}
                className={`px-2.5 py-1 rounded text-xs font-mono transition-colors cursor-pointer ${
                  idx === canonViewIdx
                    ? 'bg-amber-500/25 border border-amber-400/50 text-amber-200'
                    : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {view.viewLabel || `View ${idx + 1}`}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            {item?.subcategory && (
              <span className="px-2 py-0.5 rounded bg-slate-800/90 text-slate-300">
                {item.subcategory}
              </span>
            )}
            {item?.buyCostDits != null && (
              <span className="text-amber-300">
                {Number(item.buyCostDits).toLocaleString()} DITs
              </span>
            )}
            {item?.massKg != null && (
              <span>{item.massKg} kg</span>
            )}
          </div>
          {centiaPage && (
            <a
              href={`/centia/technology/${centiaPage}/`}
              className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-mono"
            >
              Caudex Centia
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
