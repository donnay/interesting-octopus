import React from 'react';
import { createPortal } from 'react-dom';
import { Dices, ExternalLink, Upload, X } from 'lucide-react';

export default function CharacterSheetModals({
  character,
  characterImageUrl,
  raceProfile,
  raceCaudexUrl,
  canEdit,
  fileInputRef,
  isFullImageOpen,
  setIsFullImageOpen,
  isAnatomicalModalOpen,
  setIsAnatomicalModalOpen,
  isDicePaletteOpen,
  setIsDicePaletteOpen,
  activeRollTarget,
  setActiveRollTarget,
  diceRollResult,
  rollHistory,
  handleRollDice,
  handleStatClickToRoll
}) {
  return (
    <>
      {/* Full-Size Character Image Modal Popup */}
      {isFullImageOpen && (
        <div
          onClick={() => setIsFullImageOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-4 sm:pt-6 bg-black/90 backdrop-blur-md animate-fadeIn cursor-pointer overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[94vh] flex flex-col items-center bg-[#070a12] border-2 border-cyan-500/60 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-2xl overflow-hidden mt-1 sm:mt-2"
          >
            <button
              type="button"
              onClick={() => setIsFullImageOpen(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 bg-black/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-full transition z-10 border border-slate-700 cursor-pointer"
              title="Close Full Image"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <div className="relative rounded-xl sm:rounded-2xl overflow-hidden max-h-[78vh] flex items-center justify-center bg-black w-full">
              <img
                src={characterImageUrl}
                alt={`${character.name} Full Portrait`}
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-xl sm:rounded-2xl shadow-2xl"
                onError={(e) => { e.currentTarget.src = '/images/Genesislogo1.webp'; }}
              />
            </div>

            <div className="w-full pt-3 px-1 sm:px-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-xs text-slate-400">
              <div>
                <span className="text-white font-bold text-sm block font-['Orbitron']">{character.name}</span>
                <span>{character.raceKey?.toUpperCase()} • {character.sex} • {character.vitals?.occupationName || 'Spacer'}</span>
              </div>
              <div className="flex items-center space-x-3 self-end sm:self-center">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFullImageOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="px-2.5 py-1 bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 rounded-lg text-[11px] flex items-center space-x-1 cursor-pointer transition"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Replace Image</span>
                  </button>
                )}
                <span className="text-cyan-400 text-right">
                  {character.imageUrl || character.aiPortrait ? '🍌 Character Portrait' : 'Canonical Genesis Race Archetype'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Canonical Race Anatomical Layout Modal Popup */}
      {isAnatomicalModalOpen && (
        <div
          onClick={() => setIsAnatomicalModalOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-4 sm:pt-6 bg-black/90 backdrop-blur-md animate-fadeIn cursor-pointer overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[94vh] flex flex-col items-center bg-[#070a12] border-2 border-rose-500/60 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-2xl overflow-hidden mt-1 sm:mt-2"
          >
            <button
              type="button"
              onClick={() => setIsAnatomicalModalOpen(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 bg-black/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-full transition z-10 border border-slate-700 cursor-pointer"
              title="Close Anatomy Viewer"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <div className="relative rounded-xl sm:rounded-2xl overflow-hidden max-h-[78vh] flex items-center justify-center bg-black w-full p-2">
              <img
                src={raceProfile?.anatomicalImage || '/images/Genesislogo1.webp'}
                alt={`${character.raceKey} Anatomical Diagram`}
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-xl shadow-2xl"
                onError={(e) => { e.currentTarget.src = characterImageUrl; }}
              />
            </div>

            <div className="w-full pt-3 px-2 flex items-center justify-between font-mono text-xs text-slate-400">
              <div>
                <span className="text-white font-bold text-sm block font-['Orbitron']">
                  {character.raceKey?.toUpperCase()} — Biological Segment Anatomy
                </span>
                <span>Canonical internal physiological breakdown for {raceProfile?.name || character.raceKey}</span>
              </div>
              <a
                href={raceCaudexUrl}
                target="_blank"
                rel="noreferrer"
                className="text-rose-400 hover:text-rose-300 underline flex items-center space-x-1"
              >
                <span>Read Caudex Centia Lore</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Floating Dice Roller Launcher Button (Bottom Right) */}
      <div className="fixed bottom-5 right-5 z-40 print:hidden animate-bounce-subtle">
        <button
          type="button"
          onClick={() => setIsDicePaletteOpen((prev) => !prev)}
          className="px-4 py-3 bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-black font-black font-['Orbitron'] rounded-2xl shadow-2xl shadow-cyan-500/40 border border-cyan-300/60 flex items-center space-x-2.5 transition transform hover:scale-105 active:scale-95 cursor-pointer"
          title="Toggle Sci-Fi Floating Dice Roller"
        >
          <Dices className="w-5 h-5 text-black" />
          <span className="tracking-wider text-xs uppercase font-extrabold">Roll Dice</span>
          {diceRollResult && (
            <span className="px-2 py-0.5 bg-black/80 text-cyan-300 text-[10px] font-mono rounded-lg border border-cyan-500/40">
              {diceRollResult.roll}
            </span>
          )}
        </button>
      </div>

      {/* Floating Dice Roller Palette Slide-Over Overlay */}
      {isDicePaletteOpen && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setIsDicePaletteOpen(false)}
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:hidden cursor-pointer overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm sm:max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-cyan-950/80 space-y-3 sm:space-y-4 cursor-default animate-fadeIn my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-cyan-950/80 border border-cyan-500/50 rounded-lg text-cyan-400">
                  <Dices className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-['Orbitron'] font-black text-sm text-white tracking-wider">
                    GENESIS TTRPG ROLLER
                  </h4>
                  <p className="text-[10px] font-mono text-slate-400">
                    Targeted Percentile &amp; Variance Roll Engine
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDicePaletteOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
                title="Close Roller"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-[#111827] border border-slate-800 rounded-2xl flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Current Target Stat:</span>
                <span className="text-white font-bold text-sm">
                  {activeRollTarget ? `${activeRollTarget.name} (${activeRollTarget.value}%)` : 'None (Open d100 Roll)'}
                </span>
              </div>
              {activeRollTarget && (
                <button
                  type="button"
                  onClick={() => setActiveRollTarget(null)}
                  className="text-[10px] text-slate-400 hover:text-rose-400 underline cursor-pointer"
                >
                  Clear Target
                </button>
              )}
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              <span className="text-[10px] uppercase text-cyan-400 font-bold tracking-wider block">
                Quick Dice Checks:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRollDice('1:100sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-cyan-500/40 hover:border-cyan-400 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-cyan-300 font-bold block text-xs group-hover:text-cyan-200">1:100sd Percentile</span>
                  <span className="text-[10px] text-slate-400">Standard Test (d100)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('1:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">1:10sd (d10)</span>
                  <span className="text-[10px] text-slate-400">Single Ten-Sided Die</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('3:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">3:10sd (3d10)</span>
                  <span className="text-[10px] text-slate-400">Physical Variance</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('5:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">5:10sd (5d10)</span>
                  <span className="text-[10px] text-slate-400">Mental Variance</span>
                </button>
              </div>
            </div>

            {diceRollResult && (
              <div className="p-4 bg-[#050811] border-2 border-cyan-500/60 rounded-2xl space-y-2 text-center font-mono shadow-inner">
                <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80 pb-1.5">
                  <span className="text-cyan-400 font-bold">{diceRollResult.diceType}</span>
                  <span>{diceRollResult.timestamp}</span>
                </div>

                <div className="py-2">
                  <span className="text-4xl sm:text-5xl font-black font-['Orbitron'] text-white tracking-wider block">
                    {diceRollResult.roll}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-1">
                    {diceRollResult.rollDetail}
                  </span>
                </div>

                {diceRollResult.target !== null && diceRollResult.target !== undefined && (
                  <div className={`p-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                    diceRollResult.isSuccess
                      ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                      : 'bg-rose-950/60 border-rose-500/60 text-rose-300'
                  }`}>
                    <span>
                      {diceRollResult.isCritical
                        ? diceRollResult.isCritical
                        : diceRollResult.isSuccess ? 'SUCCESS' : 'FAILURE'}
                    </span>
                    <span className="text-[11px] font-normal normal-case">
                      {diceRollResult.isSuccess
                        ? `Made by +${diceRollResult.margin}`
                        : `Missed by ${diceRollResult.margin}`} (vs {diceRollResult.target}%)
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 font-mono text-[11px]">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider block">
                Quick Attribute Tests (1:100sd):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { name: 'PS', val: character.attributes?.ps },
                  { name: 'AG', val: character.attributes?.ag },
                  { name: 'CO', val: character.attributes?.co },
                  { name: 'PR', val: character.attributes?.pr },
                  { name: 'WS', val: character.attributes?.ws },
                  { name: 'IT', val: character.attributes?.it },
                  { name: 'MC', val: character.attributes?.mc },
                  { name: 'IN', val: character.attributes?.in },
                  { name: 'AIM', val: character.secondaryStats?.aim },
                  { name: 'BRAWL', val: character.secondaryStats?.brawl },
                  { name: 'MOVE', val: character.secondaryStats?.move }
                ].map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleStatClickToRoll(item.name, item.val, 'Quick Attribute')}
                    className="px-2 py-1 bg-[#111827] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/50 rounded-lg text-slate-300 hover:text-cyan-300 transition cursor-pointer"
                  >
                    <span className="font-bold">{item.name}</span> <span className="text-cyan-400">{item.val}</span>
                  </button>
                ))}
              </div>
            </div>

            {rollHistory.length > 1 && (
              <div className="space-y-1 pt-1 border-t border-slate-800/80 font-mono text-[10px] text-slate-400 max-h-24 overflow-y-auto">
                <span className="text-[9px] uppercase text-slate-500 font-bold block">Previous Rolls:</span>
                {rollHistory.slice(1, 6).map((h, i) => (
                  <div key={i} className="flex items-center justify-between py-0.5 border-b border-slate-900">
                    <span>{h.diceType} {h.statName ? `(${h.statName})` : ''}: <strong className="text-white">{h.roll}</strong></span>
                    <span className={h.isSuccess ? 'text-emerald-400' : h.isSuccess === false ? 'text-rose-400' : 'text-slate-500'}>
                      {h.isSuccess ? 'SUCCESS' : h.isSuccess === false ? 'FAIL' : h.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
