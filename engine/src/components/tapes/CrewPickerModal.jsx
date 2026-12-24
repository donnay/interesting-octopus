import React, { useState, useEffect } from 'react';
import { Users, CheckCircle2, Lock, X, AlertTriangle } from 'lucide-react';

const CANON_PORTRAITS = {
  krane: '/images/Krane_grey.webp',
  eebek: '/images/Eebek_grey.webp',
  fenbin: '/images/Fenbin_grey.webp',
  human: '/images/Human_grey.webp'
};

export default function CrewPickerModal({
  open,
  preview,
  defaultDisplayName = '',
  joining = false,
  error = '',
  zineMode = false,
  onConfirm,
  onClose
}) {
  const [chosenSlot, setChosenSlot] = useState(null);
  const [displayName, setDisplayName] = useState(defaultDisplayName);

  useEffect(() => {
    if (!open || !preview) return;
    setDisplayName(defaultDisplayName || '');
    const preferred =
      preview.existingSlot ||
      (preview.crew || []).find((m) => m.isAvailable)?.slotId ||
      null;
    setChosenSlot(preferred);
  }, [open, preview, defaultDisplayName]);

  if (!open || !preview) return null;

  const crewList = Array.isArray(preview.crew) ? preview.crew : [];
  const chosenMember = crewList.find((m) => m.slotId === chosenSlot);
  const hasOpenSlot = crewList.some((m) => m.isAvailable || m.isMe);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!chosenSlot || joining) return;
    onConfirm(chosenSlot, displayName.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crew-picker-title"
      data-testid="crew-picker-modal"
    >
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col ${
          zineMode
            ? 'bg-stone-100 border-stone-500 text-stone-900'
            : 'bg-slate-950 border-cyan-500/45 text-amber-100'
        }`}
      >
        <div
          className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2 ${
            zineMode ? 'bg-stone-200 border-stone-400' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <h2
              id="crew-picker-title"
              className={`text-xs font-bold uppercase tracking-widest truncate ${
                zineMode ? 'text-stone-900' : 'text-cyan-300'
              }`}
            >
              BOARD SHIP {preview.shipJoinCode} — CHOOSE YOUR SPECIALIST
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel boarding"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className={zineMode ? 'text-stone-700' : 'text-slate-300'}>
              Select an open specialist to command live on <strong>Act {preview.currentAct || 1}</strong> (Turn{' '}
              {preview.turnNumber || 0}).
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="coop-callsign-input" className="text-[10px] uppercase text-slate-400 font-bold">
                Callsign:
              </label>
              <input
                id="coop-callsign-input"
                type="text"
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name..."
                data-testid="crew-picker-callsign"
                className={`w-36 px-2.5 py-1 rounded border text-xs ${
                  zineMode
                    ? 'bg-white border-stone-400 text-stone-900'
                    : 'bg-slate-900 border-slate-700 text-amber-100 focus:border-cyan-400 focus:outline-none'
                }`}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              data-testid="crew-picker-error"
              className="p-2.5 rounded-lg border border-amber-500/50 bg-amber-950/40 text-xs text-amber-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {crewList.map((member) => {
              const selectable = member.isAvailable || member.isMe;
              const isSelected = chosenSlot === member.slotId;
              const portraitSrc =
                member.portraitUrl && !member.portraitUrl.startsWith('/images/races/')
                  ? member.portraitUrl
                  : CANON_PORTRAITS[member.slotId] || member.portraitUrl;

              return (
                <button
                  key={member.slotId}
                  type="button"
                  disabled={!selectable || joining}
                  onClick={() => selectable && setChosenSlot(member.slotId)}
                  data-testid={`crew-pick-${member.slotId}`}
                  aria-pressed={isSelected}
                  className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                    !selectable
                      ? zineMode
                        ? 'bg-stone-200/70 border-stone-300 opacity-60 cursor-not-allowed'
                        : 'bg-slate-900/40 border-slate-800 opacity-55 cursor-not-allowed'
                      : isSelected
                        ? zineMode
                          ? 'bg-stone-900 text-stone-100 border-stone-900 ring-2 ring-amber-400 cursor-pointer'
                          : 'bg-cyan-950/60 border-cyan-400 ring-1 ring-cyan-400/60 cursor-pointer'
                        : zineMode
                          ? 'bg-white border-stone-400 hover:border-stone-900 cursor-pointer'
                          : 'bg-slate-900/80 border-slate-700 hover:border-cyan-400/60 cursor-pointer'
                  }`}
                >
                  <img
                    src={portraitSrc}
                    alt={`${member.species} ${member.role}`}
                    className={`w-16 h-20 rounded-lg object-cover object-top shrink-0 border ${
                      zineMode ? 'border-stone-400 grayscale contrast-125' : 'border-slate-700 bg-slate-950'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs tracking-wide truncate">
                        {member.species.toUpperCase()}
                      </span>
                      {member.isMe ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                          YOUR SLOT
                        </span>
                      ) : member.isAvailable ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                          OPEN
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          {member.playerDisplayName}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] opacity-85 leading-snug">{member.role}</div>
                    <div className="text-[10px] text-amber-400 leading-snug">
                      Edge: {member.alienEdgeName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`px-4 py-3 border-t flex items-center justify-end gap-2 ${
            zineMode ? 'bg-stone-200/80 border-stone-400' : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={joining}
              className={`px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                zineMode
                  ? 'bg-white border-stone-400 text-stone-700 hover:bg-stone-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!hasOpenSlot || !chosenSlot || joining}
            data-testid="crew-picker-confirm-btn"
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-40"
          >
            {joining
              ? 'BOARDING...'
              : chosenMember
                ? `BOARD AS ${chosenMember.species.toUpperCase()}`
                : 'ALL SLOTS CLAIMED'}
          </button>
        </div>
      </form>
    </div>
  );
}
