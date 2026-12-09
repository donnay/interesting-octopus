import React, { useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  RotateCcw,
  Sparkles,
  X
} from 'lucide-react';
import { TUTORIAL_STOPS, getTutorialStop } from '../data/machinaTutorial';

export default function MachinaTutorial({
  mode, // null | 'welcome' | 'jit' | 'tour' | 'hub'
  activeToolId,
  tourIndex = 0,
  tutorialState,
  onStartTour,
  onEnableJit,
  onSkipWelcome,
  onDismissCard,
  onTourStep,
  onOpenHub,
  onCloseHub,
  onJumpToTool,
  onToggleJit,
  onResetTips
}) {
  const seenSet = new Set(tutorialState?.seenTools || []);
  const seenCount = TUTORIAL_STOPS.filter((s) => seenSet.has(s.id)).length;

  useEffect(() => {
    if (!mode) return undefined;
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
      if (e.key === 'Escape') {
        if (mode === 'welcome') onSkipWelcome?.();
        else if (mode === 'hub') onCloseHub?.();
        else onDismissCard?.();
      } else if (mode === 'tour' && !inInput) {
        if (e.key === 'ArrowRight' && tourIndex < TUTORIAL_STOPS.length - 1) {
          onTourStep?.(tourIndex + 1);
        } else if (e.key === 'ArrowLeft' && tourIndex > 0) {
          onTourStep?.(tourIndex - 1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, tourIndex, onSkipWelcome, onCloseHub, onDismissCard, onTourStep]);

  if (!mode) return null;

  /* 1. First-Visit Welcome Modal */
  if (mode === 'welcome') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="machina-welcome-title"
      >
        <div className="w-full max-w-lg rounded-2xl border border-cyan-500/40 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-slate-800 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">
                  Caudex Machina • Quick Orientation
                </p>
                <h2 id="machina-welcome-title" className="text-xl font-bold text-white">
                  Welcome to theEngine
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onSkipWelcome}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close welcome dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-6 py-5 space-y-4">
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong>Caudex Machina</strong> brings the entire 1988 Genesis tabletop ruleset into one live workspace—character generation, 605 Outfitter items, squads, adventures, 5-step ballistic combat, star travel, and MCP AI tools.
            </p>
            <p className="text-xs text-slate-400">
              How would you like to explore? You can restart or jump to any tool’s tips anytime from the{' '}
              <span className="text-cyan-300 font-semibold">? Tour</span> button in the top bar.
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onEnableJit}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Just-in-Time Tips as I Explore
                    <span className="block text-xs font-normal text-slate-900/80">
                      Recommended — shows a short tip card the first time you open each tool
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartTour}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>
                    Start 2-Minute Guided Tour
                    <span className="block text-xs font-normal text-slate-400">
                      Step through all {TUTORIAL_STOPS.length} Machina tools interactively
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onSkipWelcome}
                className="w-full px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
              >
                Skip for now — I’ll explore on my own
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* 2. Tutorial Hub Modal (? Tour) */
  if (mode === 'hub') {
    const pct = Math.round((seenCount / TUTORIAL_STOPS.length) * 100);
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="machina-hub-title"
      >
        <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-cyan-500/40 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Compass className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
              <div>
                <h2 id="machina-hub-title" className="text-lg font-bold text-white">
                  Caudex Machina Tutorial Hub
                </h2>
                <p className="text-xs text-slate-400">
                  {seenCount} of {TUTORIAL_STOPS.length} tools explored ({pct}%)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseHub}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close tutorial hub"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-6 py-4 space-y-4 overflow-y-auto">
            {/* Progress bar + controls */}
            <div className="space-y-3">
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onStartTour}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start Guided Tour</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetTips}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset All Tips</span>
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(tutorialState?.jitEnabled)}
                    onChange={(e) => onToggleJit?.(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800 text-cyan-400 focus:ring-cyan-500"
                  />
                  <span>Show Just-in-Time tips on first visit</span>
                </label>
              </div>
            </div>

            {/* Tool grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TUTORIAL_STOPS.map((stop, idx) => {
                const isSeen = seenSet.has(stop.id);
                const isCurrent = stop.id === activeToolId;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => onJumpToTool?.(stop)}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors ${
                      isCurrent
                        ? 'border-cyan-400/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-slate-800/50 hover:border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {isSeen ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-label="Explored" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-slate-600 text-[10px] font-mono flex items-center justify-center text-slate-400">
                          {idx + 1}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-white truncate">
                        {stop.title}
                      </span>
                      <span className="block text-xs text-slate-400 line-clamp-2">
                        {stop.tagline}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* 3. Floating Bottom-Right Coach Card (JIT or Guided Tour) */
  const isTour = mode === 'tour';
  const stop = isTour
    ? TUTORIAL_STOPS[Math.max(0, Math.min(tourIndex, TUTORIAL_STOPS.length - 1))]
    : getTutorialStop(activeToolId);

  if (!stop) return null;

  return (
    <aside
      className="machina-tutorial-card print:hidden fixed bottom-[5.25rem] md:bottom-4 right-4 left-4 sm:left-auto sm:w-[24rem] z-50 rounded-2xl border border-cyan-500/50 bg-slate-900/95 text-slate-100 shadow-2xl backdrop-blur-md overflow-hidden"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="region"
      aria-label={`${isTour ? 'Guided Tour' : 'Just-in-Time Tip'}: ${stop.title}`}
    >
      <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {isTour ? (
            <Compass className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
          )}
          <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 truncate">
            {isTour
              ? `Guided Tour • Step ${tourIndex + 1} of ${TUTORIAL_STOPS.length}`
              : 'Just-in-Time Tip'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismissCard}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Dismiss tip"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-3.5 space-y-3">
        <div>
          <h3 className="text-base font-bold text-white">{stop.title}</h3>
          <p className="text-xs text-slate-400">{stop.tagline}</p>
        </div>

        <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-disc pl-4">
          {stop.tips.map((tip, i) => (
            <li key={i}>{tip}</li>
          ))}
        </ul>

        <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-800">
          <a
            href={stop.rulebookUrl}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200 truncate"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{stop.rulebookLabel}</span>
          </a>

          {isTour ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onTourStep?.(tourIndex - 1)}
                disabled={tourIndex <= 0}
                className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-slate-200 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
              {tourIndex < TUTORIAL_STOPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => onTourStep?.(tourIndex + 1)}
                  className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDismissCard}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors"
                >
                  Finish Tour
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenHub}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors"
              >
                All Tools
              </button>
              <button
                type="button"
                onClick={onDismissCard}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Got it
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
