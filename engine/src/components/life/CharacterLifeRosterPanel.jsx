import React from 'react';
import { Bot, Eye, Users } from 'lucide-react';
import { AIPC_DOCTRINE_MAP } from '../../data/aipcDoctrines';

export default function CharacterLifeRosterPanel({
  targetedCharacters,
  targetScope,
  setTargetScope,
  setSelectionError,
  loadingRoster,
  effectiveCharacters,
  navigate,
  loadouts,
  getCharacterMetrics,
  singleCharId,
  setSingleCharId,
  someCharIds,
  handleToggleSomeChar,
  isCharacterAiPc,
  onSelectCharacter,
  ageOverrides,
  setAgeOverrides,
  user,
  onOpenAuth
}) {
  return (
    <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-cyan-400" />
          <span>1. Select Experiencing Character(s)</span>
        </h2>
        <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-cyan-300">
          {targetedCharacters.length} Selected
        </span>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5">
          Target Scope (One, Some, or All)
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'one', label: 'One', sub: 'Single OP' },
            { id: 'some', label: 'Some', sub: 'Choose Subset' },
            { id: 'all', label: 'All', sub: 'Full Squad' }
          ].map((opt) => {
            const scopeId = `scope-${opt.id}`;
            const active = targetScope === opt.id;
            return (
              <div
                key={opt.id}
                className={`p-2.5 rounded-xl border text-xs transition-all ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    id={scopeId}
                    type="radio"
                    name="targetScope"
                    value={opt.id}
                    checked={active}
                    onChange={() => {
                      setSelectionError('');
                      setTargetScope(opt.id);
                    }}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                  <label htmlFor={scopeId} className="cursor-pointer font-bold block">
                    {opt.label}
                    <span className="block text-[10px] font-normal text-slate-400">
                      {opt.sub}
                    </span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>

      {loadingRoster ? (
        <div className="py-10 text-center text-sm font-mono text-cyan-300">
          Loading operative dossiers &amp; physiology...
        </div>
      ) : effectiveCharacters.length === 0 ? (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-sm text-amber-200">
          No operatives found on this squad. Switch teams above or assemble a roster in{' '}
          <button
            type="button"
            onClick={() => navigate('/adventure')}
            className="underline font-bold"
          >
            Adventure Setup
          </button>
          .
        </div>
      ) : (
        <div className="space-y-2.5">
          {effectiveCharacters.map((char) => {
            const cid = char.characterId || char.id;
            const metrics = getCharacterMetrics(char, loadouts[cid] || {});
            const isSelected =
              targetScope === 'all' ||
              (targetScope === 'one'
                ? singleCharId === cid
                : someCharIds.includes(cid));
            const controlId = `target-char-${cid}`;
            const ageInputId = `char-age-${cid}`;

            return (
              <div
                key={cid}
                className={`rounded-xl border p-3.5 transition-all space-y-2.5 ${
                  isSelected
                    ? 'border-cyan-500/50 bg-slate-950/90'
                    : 'border-slate-800 bg-slate-950/40 opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {targetScope === 'one' && (
                      <input
                        id={controlId}
                        type="radio"
                        name="singleCharacterId"
                        value={cid}
                        checked={singleCharId === cid}
                        onChange={() => {
                          setSelectionError('');
                          setSingleCharId(cid);
                        }}
                        className="mt-1 w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
                      />
                    )}
                    {targetScope === 'some' && (
                      <input
                        id={controlId}
                        type="checkbox"
                        checked={someCharIds.includes(cid)}
                        onChange={() => handleToggleSomeChar(cid)}
                        className="mt-1 w-4 h-4 accent-cyan-400 rounded cursor-pointer shrink-0"
                      />
                    )}
                    {targetScope === 'all' && (
                      <span
                        aria-hidden="true"
                        className="mt-1 w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"
                      />
                    )}

                    <div className="min-w-0">
                      {targetScope === 'all' ? (
                        <div className="font-bold text-sm text-white truncate">
                          {metrics.name}
                        </div>
                      ) : (
                        <label
                          htmlFor={controlId}
                          className="font-bold text-sm text-white cursor-pointer block truncate"
                        >
                          {metrics.name}
                        </label>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                          {metrics.speciesLabel}
                        </span>
                        {isCharacterAiPc(char) && (
                          <span
                            className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-fuchsia-950/90 text-fuchsia-300 border border-fuchsia-500/50 inline-flex items-center gap-1"
                            title={`AI GM Companion (${AIPC_DOCTRINE_MAP[loadouts[cid]?.aiDoctrine || char.aiDoctrine]?.shortLabel || 'Balanced'})`}
                          >
                            <Bot className="w-3 h-3 text-fuchsia-400" aria-hidden="true" />
                            <span>aiPC</span>
                          </span>
                        )}
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                          Age {metrics.age} • {metrics.bracket}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{metrics.occupation}</div>
                    </div>
                  </div>

                  {onSelectCharacter && (
                    <button
                      type="button"
                      onClick={() => onSelectCharacter(char)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-[11px] font-semibold text-slate-200 flex items-center gap-1 shrink-0 min-h-[36px]"
                    >
                      <Eye className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Sheet</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-300">
                  <span>
                    PS {metrics.stats.PS} • AG {metrics.stats.AG} • CO {metrics.stats.CO} • MOVE{' '}
                    {metrics.stats.MOVE}
                  </span>
                  <span className="text-slate-400">{metrics.armorName}</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <label
                    htmlFor={ageInputId}
                    className="text-[11px] font-mono uppercase text-slate-400 shrink-0"
                  >
                    Age (yrs):
                  </label>
                  <input
                    id={ageInputId}
                    name={`age-${cid}`}
                    type="text"
                    inputMode="numeric"
                    value={ageOverrides[cid] ?? String(metrics.age)}
                    onChange={(e) =>
                      setAgeOverrides((prev) => ({ ...prev, [cid]: e.target.value }))
                    }
                    className="w-20 min-h-[36px] px-2 py-1 rounded-lg border border-slate-700 bg-slate-900 text-sm font-mono text-slate-100"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!user && onOpenAuth && (
        <button
          type="button"
          onClick={onOpenAuth}
          className="w-full py-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-300"
        >
          Sign In to Load Saved Vault Squads
        </button>
      )}
    </section>
  );
}
