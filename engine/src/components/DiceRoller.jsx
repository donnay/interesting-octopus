import React, { useState, useEffect, useMemo } from 'react';
import {
  Dices,
  RotateCcw,
  Download,
  Users,
  Filter,
  Target,
  UserCheck,
  ExternalLink
} from 'lucide-react';
import { trackEvent } from '../utils/analytics';
import { useAuth } from '../context/AuthContext';
import {
  executeTrayRoll,
  getRollLog,
  clearLocalRollLog,
  getTrayUiState,
  setTrayUiState,
  subscribeToDiceBus,
  subscribeToTeamRolls,
  downloadRollLogExport,
  getRollerDisplayName,
  getRollerFilterKey,
  getDefaultRollerName,
  buildRollMathAudit
} from '../services/rollLogService';
import MathAuditPanel from './MathAuditPanel';

const SOURCE_LABELS = {
  tray: 'TRAY',
  portal: 'PORTAL',
  combat: 'COMBAT',
  life: 'LIFE',
  flight: 'FLIGHT',
  sheet: 'SHEET'
};

export function DiceRollerPanel({ compact = false, isPopupWindow = false, onPopOut = null }) {
  const authCtx = useAuth() || {};
  const user = authCtx.user || null;

  const [sides, setSides] = useState(100);
  const [count, setCount] = useState(1);
  const [uiState, setLocalUiState] = useState(() => getTrayUiState());
  const [entries, setEntries] = useState(() => getRollLog());
  const [userTeams, setUserTeams] = useState([]);
  const [syncStatus, setSyncStatus] = useState({ connected: false, teamName: '' });

  // Sync with shared localStorage + BroadcastChannel bus
  useEffect(() => {
    setEntries(getRollLog());
    setLocalUiState(getTrayUiState());
    return subscribeToDiceBus((msg) => {
      if (msg.type === 'ROLL_LOG_UPDATED') {
        setEntries(msg.entries || getRollLog());
      } else if (msg.type === 'TRAY_STATE_UPDATED') {
        setLocalUiState(msg.state || getTrayUiState());
      }
    });
  }, []);

  // Load signed-in user's squads for optional live party roll sync
  useEffect(() => {
    let cancelled = false;
    if (!user?.uid || import.meta.env?.MODE === 'test' || import.meta.env?.VITEST) {
      setUserTeams([]);
      return () => {};
    }
    import('../services/teamService')
      .then(({ getUserTeams }) => getUserTeams(user.uid))
      .then((teams) => {
        if (!cancelled && Array.isArray(teams)) {
          setUserTeams(teams);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  // Subscribe to active squad channel rolls when selected
  useEffect(() => {
    if (!uiState.activeTeamId || !user?.uid) {
      setSyncStatus({ connected: false, teamName: '' });
      return () => {};
    }
    return subscribeToTeamRolls(uiState.activeTeamId, setSyncStatus);
  }, [uiState.activeTeamId, user?.uid]);

  const effectiveRollerName =
    uiState.rollerName ||
    user?.displayName ||
    (user?.email ? user.email.split('@')[0] : '') ||
    getDefaultRollerName();

  const updateField = (patch) => {
    const next = setTrayUiState(patch);
    setLocalUiState(next);
  };

  const performRoll = (diceCount, diceSides) => {
    const cleanTarget =
      uiState.targetPct !== '' && uiState.targetPct !== null && uiState.targetPct !== undefined
        ? Number(uiState.targetPct)
        : null;

    const entry = executeTrayRoll({
      count: diceCount,
      sides: diceSides,
      label: uiState.checkLabel || '',
      target: Number.isFinite(cleanTarget) ? cleanTarget : null,
      playerName: effectiveRollerName,
      userId: user?.uid || undefined,
      source: 'tray',
      teamId: user?.uid && uiState.activeTeamId ? uiState.activeTeamId : null
    });

    trackEvent('dice_roll', {
      engine_module: isPopupWindow ? 'dice_popup' : compact ? 'dice_tray' : 'dice',
      dice_notation: `${diceCount}:${diceSides}sd`,
      dice_count: diceCount,
      dice_sides: diceSides,
      has_target: entry.target !== null,
      synced_squad: Boolean(entry.teamId)
    });
  };

  const roll = () => {
    performRoll(count, sides);
  };

  const quickRoll = (diceCount, diceSides) => {
    setCount(diceCount);
    setSides(diceSides);
    performRoll(diceCount, diceSides);
  };

  const distinctRollers = useMemo(() => {
    const set = new Set();
    for (const e of entries) {
      set.add(getRollerFilterKey(e));
    }
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (uiState.filterRoller && uiState.filterRoller !== 'ALL') {
        if (getRollerFilterKey(e) !== uiState.filterRoller) return false;
      }
      if (uiState.filterSource && uiState.filterSource !== 'ALL') {
        if ((e.source || 'tray') !== uiState.filterSource) return false;
      }
      return true;
    });
  }, [entries, uiState.filterRoller, uiState.filterSource]);

  const latestRoll = entries[0] || null;

  return (
    <div className={compact ? 'w-full space-y-3' : 'w-full space-y-6 animate-fadeIn'}>
      <div
        className={
          compact
            ? 'space-y-3'
            : 'bg-[#111726] border border-slate-800 rounded-2xl p-6 shadow-xl'
        }
      >
        {!compact && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-2">
                <Dices className="w-4 h-4" />
                <span>Genesis Dice Sub-Routine</span>
              </div>
              <h2 className="text-2xl font-bold font-['Orbitron'] text-white">
                GAME MASTER DICE TRAY
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Perform standard ten-sided (sd), percentile (1:100sd), and custom dice distributions with full roll breakdowns, target pass/fail scoring, and unified session telemetry.
              </p>
            </div>
            {!isPopupWindow && typeof onPopOut === 'function' && (
              <button
                type="button"
                onClick={onPopOut}
                className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 inline-flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Pop Out Window</span>
              </button>
            )}
          </div>
        )}

        {/* Roller Identity, Check Context & Optional Squad Sync */}
        <div
          className={
            compact
              ? 'grid grid-cols-2 gap-2 pt-1'
              : 'mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#0a0d14]/80 border border-slate-800/90 rounded-xl'
          }
        >
          <div>
            <label
              htmlFor={compact ? 'tray-roller-name' : 'page-roller-name'}
              className="flex items-center gap-1 text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              <UserCheck className="w-3 h-3 text-cyan-400" />
              <span>Rolling As</span>
            </label>
            <input
              id={compact ? 'tray-roller-name' : 'page-roller-name'}
              type="text"
              maxLength={60}
              value={uiState.rollerName}
              placeholder={effectiveRollerName}
              onChange={(e) => updateField({ rollerName: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs text-white font-mono"
            />
          </div>

          <div>
            <label
              htmlFor={compact ? 'tray-check-label' : 'page-check-label'}
              className="flex items-center gap-1 text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              <Target className="w-3 h-3 text-cyan-400" />
              <span>Check Label</span>
            </label>
            <input
              id={compact ? 'tray-check-label' : 'page-check-label'}
              type="text"
              maxLength={80}
              value={uiState.checkLabel}
              placeholder="Optional (e.g. Stealth, Aim)"
              onChange={(e) => updateField({ checkLabel: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs text-white font-mono"
            />
          </div>

          <div className={compact ? 'col-span-2' : ''}>
            <label
              htmlFor={compact ? 'tray-squad-sync' : 'page-squad-sync'}
              className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-cyan-400" />
                <span>Party Channel</span>
              </span>
              {syncStatus.connected && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              )}
            </label>
            <select
              id={compact ? 'tray-squad-sync' : 'page-squad-sync'}
              value={user?.uid ? uiState.activeTeamId || '' : ''}
              disabled={!user?.uid || userTeams.length === 0}
              onChange={(e) => updateField({ activeTeamId: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-xs text-white font-mono disabled:opacity-60"
            >
              <option value="">
                {!user?.uid
                  ? 'Local Only (Sign in for Squad Sync)'
                  : userTeams.length === 0
                    ? 'Local Only (No Squads Joined)'
                    : 'Local Only (This Browser)'}
              </option>
              {userTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  Squad: {team.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick presets */}
        <div className={compact ? 'flex flex-wrap gap-1.5' : 'mt-5 flex flex-wrap gap-2'}>
          <button
            type="button"
            onClick={() => quickRoll(1, 100)}
            className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 transition"
          >
            1:100sd (Percentile)
          </button>
          <button
            type="button"
            onClick={() => quickRoll(1, 10)}
            className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 transition"
          >
            1:10sd
          </button>
          <button
            type="button"
            onClick={() => quickRoll(3, 10)}
            className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 transition"
          >
            3:10sd (Variance)
          </button>
          <button
            type="button"
            onClick={() => quickRoll(5, 10)}
            className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 transition"
          >
            5:10sd (Mental Attr)
          </button>
          <button
            type="button"
            onClick={() => quickRoll(1, 1000)}
            className="px-3 py-1.5 bg-[#0a0d14] hover:bg-cyan-950/40 border border-slate-700 hover:border-cyan-500/50 rounded-lg text-xs font-mono text-cyan-300 transition"
          >
            1:1000sd (Wealth)
          </button>
        </div>

        {/* Custom Controls: Keep Number of Dice [0] and Sides Per Die [1] first! */}
        <div
          className={
            compact
              ? 'grid grid-cols-3 gap-2 items-end'
              : 'mt-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end'
          }
        >
          <div>
            <label
              htmlFor={compact ? 'tray-dice-count' : 'page-dice-count'}
              className="block text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              {compact ? 'Dice' : 'Number of Dice'}
            </label>
            <input
              id={compact ? 'tray-dice-count' : 'page-dice-count'}
              type="number"
              min="1"
              max="20"
              value={count}
              onChange={(e) => setCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white font-mono"
            />
          </div>

          <div>
            <label
              htmlFor={compact ? 'tray-dice-sides' : 'page-dice-sides'}
              className="block text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              {compact ? 'Sides' : 'Sides Per Die'}
            </label>
            <input
              id={compact ? 'tray-dice-sides' : 'page-dice-sides'}
              type="number"
              min="2"
              max="1000"
              value={sides}
              onChange={(e) => setSides(Math.max(2, parseInt(e.target.value, 10) || 10))}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white font-mono"
            />
          </div>

          <div>
            <label
              htmlFor={compact ? 'tray-target-pct' : 'page-target-pct'}
              className="block text-[11px] font-mono uppercase text-slate-400 mb-1"
            >
              Target %
            </label>
            <input
              id={compact ? 'tray-target-pct' : 'page-target-pct'}
              type="number"
              min="1"
              max="1000"
              placeholder="Opt."
              value={uiState.targetPct}
              onChange={(e) => updateField({ targetPct: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#0a0d14] border border-slate-700 focus:border-cyan-400 rounded-lg text-sm text-white font-mono"
            />
          </div>

          <button
            type="button"
            onClick={roll}
            className={`${
              compact ? 'col-span-3 py-2' : 'w-full py-2 px-4'
            } bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold rounded-lg text-xs sm:text-sm font-['Orbitron'] flex items-center justify-center space-x-2 transition`}
          >
            <Dices className="w-4 h-4" />
            <span>EXECUTE ROLL</span>
          </button>
        </div>

        {/* Latest Roll Spotlight */}
        {latestRoll && (
          <div
            data-testid="latest-roll-banner"
            className="mt-3 p-3 bg-[#0a0d14] border border-cyan-500/30 rounded-xl flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                <span className="text-cyan-400 font-bold">{latestRoll.notation}</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                  {getRollerDisplayName(latestRoll)}
                </span>
                {latestRoll.label && (
                  <span className="text-slate-300 truncate max-w-[160px]">{latestRoll.label}</span>
                )}
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                [ {(latestRoll.rolls || [latestRoll.sum]).join(' + ')} ]
                {latestRoll.target !== null && ` vs ${latestRoll.target}%`}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {latestRoll.outcomeLabel && (
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                    latestRoll.passed === true
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : latestRoll.passed === false
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  }`}
                >
                  {latestRoll.outcomeLabel}
                  {latestRoll.margin !== null
                    ? ` (${latestRoll.margin >= 0 ? `+${latestRoll.margin}` : latestRoll.margin})`
                    : ''}
                </span>
              )}
              <span className="text-2xl font-bold font-['Orbitron'] text-white">
                {latestRoll.sum}
              </span>
            </div>
          </div>
        )}
        {latestRoll && (
          <div className="mt-2">
            <MathAuditPanel
              mathAudit={buildRollMathAudit(latestRoll)}
              label="Roll MathAudit"
              compact={compact}
            />
          </div>
        )}
      </div>

      {/* Unified Roll Telemetry Log */}
      {entries.length > 0 && (
        <div
          className={
            compact
              ? 'border-t border-slate-800 pt-3 space-y-2'
              : 'bg-[#111726] border border-slate-800 rounded-2xl p-5 space-y-3'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <span className="font-mono text-xs uppercase text-slate-400">
              ROLL TELEMETRY LOG ({filteredEntries.length})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadRollLogExport('json', filteredEntries)}
                title="Export Roll Log as JSON"
                className="text-[11px] font-mono px-2 py-1 rounded bg-[#0a0d14] border border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={() => downloadRollLogExport('csv', filteredEntries)}
                title="Export Roll Log as CSV"
                className="text-[11px] font-mono px-2 py-1 rounded bg-[#0a0d14] border border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => clearLocalRollLog()}
                className="text-xs text-slate-500 hover:text-slate-300 flex items-center space-x-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Log</span>
              </button>
            </div>
          </div>

          {/* Filter by Roller & Source */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3 h-3 text-slate-500 shrink-0" />
              <select
                aria-label="Filter by Roller"
                value={uiState.filterRoller || 'ALL'}
                onChange={(e) => updateField({ filterRoller: e.target.value })}
                className="w-full px-2 py-1 bg-[#0a0d14] border border-slate-800 rounded text-[11px] font-mono text-slate-300"
              >
                <option value="ALL">All Rollers</option>
                {distinctRollers.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <select
                aria-label="Filter by Source"
                value={uiState.filterSource || 'ALL'}
                onChange={(e) => updateField({ filterSource: e.target.value })}
                className="w-full px-2 py-1 bg-[#0a0d14] border border-slate-800 rounded text-[11px] font-mono text-slate-300"
              >
                <option value="ALL">All Sources</option>
                <option value="tray">Manual Tray</option>
                <option value="combat">Combat Wizard</option>
                <option value="life">Character Life</option>
                <option value="flight">Flight Astrogation</option>
                <option value="sheet">Character Sheet</option>
                <option value="portal">Rulebook Tray</option>
              </select>
            </div>
          </div>

          <div
            className={`space-y-1.5 overflow-y-auto pr-1 ${
              compact ? 'max-h-[210px]' : 'max-h-[420px]'
            }`}
          >
            {filteredEntries.map((h) => (
              <div
                key={h.id}
                className="p-2.5 bg-[#0a0d14] border border-slate-800 rounded-xl flex items-center justify-between gap-2 font-mono text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-cyan-400 font-bold">{h.notation}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300">
                      {getRollerDisplayName(h)}
                    </span>
                    <span className="px-1 py-0.5 rounded bg-slate-900/70 text-[9px] text-slate-400 uppercase">
                      {SOURCE_LABELS[h.source] || h.source || 'TRAY'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {h.label ? <span className="text-slate-300 mr-1.5">{h.label}</span> : null}
                    <span className="text-slate-500">
                      [ {(h.rolls || [h.sum]).join(' + ')} ]
                    </span>
                    {h.target !== null && (
                      <span className="text-slate-400 ml-1.5">vs {h.target}%</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {h.outcomeLabel && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        h.passed === true
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : h.passed === false
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      {h.outcomeLabel}
                      {h.margin !== null
                        ? ` ${h.margin >= 0 ? `+${h.margin}` : h.margin}`
                        : ''}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 hidden sm:inline">
                    {h.timeLabel}
                  </span>
                  <span className="text-lg font-bold font-['Orbitron'] text-white min-w-[2ch] text-right">
                    {h.sum}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DiceRoller({ isPopupWindow = false }) {
  const handlePopOut = () => {
    if (typeof window === 'undefined') return;
    window.open(
      '/machina/dice?popup=1',
      'genesisDiceTrayPopup',
      'popup=yes,width=430,height=680,resizable=yes,scrollbars=yes'
    );
  };

  return <DiceRollerPanel compact={isPopupWindow} isPopupWindow={isPopupWindow} onPopOut={handlePopOut} />;
}
