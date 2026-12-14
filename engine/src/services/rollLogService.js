import { rollDice } from '../data/chargenRules';

export const ROLL_LOG_STORAGE_KEY = 'genesis_dice_roll_log_v1';
export const TRAY_UI_STORAGE_KEY = 'genesis_dice_tray_ui_v1';
export const AUTH_CACHE_STORAGE_KEY = 'genesis_auth_user';
export const BROADCAST_CHANNEL_NAME = 'genesis_dice_channel';
export const DICE_BUS_EVENT = 'genesis:dice-bus';

export const MAX_LOCAL_ROLLS = 150;
export const MAX_TEAM_ROLLS = 50;

export const DEFAULT_TRAY_UI_STATE = {
  isOpen: false,
  isMinimized: false,
  x: null,
  y: null,
  dockPreset: 'bottom-right',
  rollerName: '',
  checkLabel: '',
  targetPct: '',
  filterRoller: 'ALL',
  filterSource: 'ALL',
  activeTeamId: ''
};

let broadcastChannelInstance = null;

function getBroadcastChannel() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!broadcastChannelInstance) {
    try {
      broadcastChannelInstance = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    } catch {
      broadcastChannelInstance = null;
    }
  }
  return broadcastChannelInstance;
}

export function getCachedAuthIdentity() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const fallbackName =
      parsed.displayName ||
      (parsed.email ? parsed.email.split('@')[0] : '') ||
      (parsed.isAnonymous ? 'Guest Operative' : 'Operative');
    return {
      uid: parsed.uid || 'local',
      name: fallbackName
    };
  } catch {
    return null;
  }
}

export function getDefaultRollerName() {
  const ui = getTrayUiState();
  if (ui.rollerName && ui.rollerName.trim()) {
    return ui.rollerName.trim();
  }
  const auth = getCachedAuthIdentity();
  if (auth?.name) return auth.name;
  return 'Operative';
}

export function getTrayUiState() {
  if (typeof window === 'undefined') return { ...DEFAULT_TRAY_UI_STATE };
  try {
    const raw = window.localStorage.getItem(TRAY_UI_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TRAY_UI_STATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_TRAY_UI_STATE,
      ...(parsed && typeof parsed === 'object' ? parsed : {})
    };
  } catch {
    return { ...DEFAULT_TRAY_UI_STATE };
  }
}

function emitDiceBus(payload, broadcast = true) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(DICE_BUS_EVENT, { detail: payload }));
  } catch {
    // Ignore CustomEvent errors in restricted environments
  }
  if (broadcast) {
    const channel = getBroadcastChannel();
    if (channel) {
      try {
        channel.postMessage(payload);
      } catch {
        // Ignore BroadcastChannel cloning or closed errors
      }
    }
  }
}

export function setTrayUiState(patch, { broadcast = true } = {}) {
  const current = getTrayUiState();
  const next = {
    ...current,
    ...(typeof patch === 'function' ? patch(current) : patch)
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TRAY_UI_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  emitDiceBus({ type: 'TRAY_STATE_UPDATED', state: next }, broadcast);
  return next;
}

export function openFloatingDiceTray(patch = {}) {
  return setTrayUiState({
    ...patch,
    isOpen: true,
    isMinimized: false
  });
}

export function closeFloatingDiceTray() {
  return setTrayUiState({
    isOpen: false,
    isMinimized: false
  });
}

export function toggleFloatingDiceTray() {
  const current = getTrayUiState();
  if (!current.isOpen) {
    return setTrayUiState({ isOpen: true, isMinimized: false });
  }
  if (current.isMinimized) {
    return setTrayUiState({ isMinimized: false });
  }
  return setTrayUiState({ isOpen: false, isMinimized: false });
}

export function evaluatePercentileCheck(sum, target, notation = '1:100sd') {
  if (target === null || target === undefined || target === '') {
    return {
      target: null,
      passed: null,
      margin: null,
      critical: null,
      outcomeLabel: null
    };
  }
  const numTarget = Number(target);
  if (!Number.isFinite(numTarget)) {
    return {
      target: null,
      passed: null,
      margin: null,
      critical: null,
      outcomeLabel: null
    };
  }

  const roundedTarget = Math.round(numTarget);
  const passed = sum <= roundedTarget;
  const margin = roundedTarget - sum;
  let critical = null;
  if (notation === '1:100sd') {
    if (sum <= 5) critical = 'Critical Success';
    else if (sum >= 96) critical = 'Critical Failure';
  }

  let outcomeLabel = passed ? 'PASS' : 'FAIL';
  if (critical === 'Critical Success') outcomeLabel = 'CRIT PASS';
  else if (critical === 'Critical Failure') outcomeLabel = 'CRIT FAIL';

  return {
    target: roundedTarget,
    passed,
    margin,
    critical,
    outcomeLabel
  };
}

export function sanitizeRollEntryForFirestore(entry) {
  return {
    id: String(entry.id || `roll_${Date.now()}`),
    timestampIso: String(entry.timestampIso || new Date().toISOString()),
    timeLabel: String(entry.timeLabel || new Date().toLocaleTimeString()),
    userId: String(entry.userId || 'local'),
    playerName: String(entry.playerName || 'Operative').slice(0, 80),
    characterName: entry.characterName ? String(entry.characterName).slice(0, 80) : null,
    source: String(entry.source || 'tray').slice(0, 24),
    notation: String(entry.notation || `${entry.count || 1}:${entry.sides || 100}sd`).slice(0, 32),
    count: Math.max(1, Math.min(100, Number(entry.count) || 1)),
    sides: Math.max(2, Math.min(10000, Number(entry.sides) || 100)),
    rolls: Array.isArray(entry.rolls)
      ? entry.rolls.slice(0, 30).map((n) => Number(n) || 0)
      : [Number(entry.sum) || 0],
    sum: Number(entry.sum) || 0,
    label: entry.label ? String(entry.label).slice(0, 140) : '',
    target: entry.target !== null && entry.target !== undefined && Number.isFinite(Number(entry.target))
      ? Math.round(Number(entry.target))
      : null,
    passed: typeof entry.passed === 'boolean' ? entry.passed : null,
    margin: entry.margin !== null && entry.margin !== undefined && Number.isFinite(Number(entry.margin))
      ? Math.round(Number(entry.margin))
      : null,
    critical: entry.critical ? String(entry.critical).slice(0, 32) : null,
    outcomeLabel: entry.outcomeLabel ? String(entry.outcomeLabel).slice(0, 48) : null,
    teamId: entry.teamId ? String(entry.teamId).slice(0, 80) : null
  };
}

export function normalizeRollEntry(partial = {}) {
  const now = new Date();
  const count = Math.max(1, Number(partial.count) || 1);
  const sides = Math.max(2, Number(partial.sides) || 100);
  const notation = partial.notation || `${count}:${sides}sd`;
  const rolls = Array.isArray(partial.rolls) && partial.rolls.length > 0
    ? partial.rolls.map((r) => Number(r) || 0)
    : [Number(partial.sum ?? partial.roll) || 0];
  const sum = partial.sum !== undefined && partial.sum !== null
    ? Number(partial.sum)
    : rolls.reduce((acc, v) => acc + v, 0);

  const checkEval = evaluatePercentileCheck(sum, partial.target, notation);
  const auth = getCachedAuthIdentity();
  const uiState = getTrayUiState();

  const rawPlayerName =
    (partial.playerName && String(partial.playerName).trim()) ||
    (uiState.rollerName && uiState.rollerName.trim()) ||
    auth?.name ||
    'Operative';

  const characterName =
    partial.characterName && String(partial.characterName).trim()
      ? String(partial.characterName).trim()
      : null;

  return sanitizeRollEntryForFirestore({
    id: partial.id || `roll_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
    timestampIso: partial.timestampIso || now.toISOString(),
    timeLabel: partial.timeLabel || now.toLocaleTimeString(),
    userId: partial.userId || auth?.uid || 'local',
    playerName: rawPlayerName,
    characterName,
    source: partial.source || 'tray',
    notation,
    count,
    sides,
    rolls,
    sum,
    label: partial.label ? String(partial.label).trim() : '',
    target: checkEval.target,
    passed: typeof partial.passed === 'boolean' ? partial.passed : checkEval.passed,
    margin:
      partial.margin !== undefined && partial.margin !== null && Number.isFinite(Number(partial.margin))
        ? Math.round(Number(partial.margin))
        : checkEval.margin,
    critical: partial.critical !== undefined ? partial.critical : checkEval.critical,
    outcomeLabel:
      partial.outcomeLabel !== undefined && partial.outcomeLabel !== null && String(partial.outcomeLabel).trim()
        ? String(partial.outcomeLabel).trim()
        : checkEval.outcomeLabel,
    teamId:
      partial.teamId !== undefined
        ? partial.teamId
        : uiState.activeTeamId
          ? uiState.activeTeamId
          : null
  });
}

/**
 * Builds a canonical theEngine MathAudit object for any unified dice roll entry.
 */
export function buildRollMathAudit(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const rolls = Array.isArray(entry.rolls) && entry.rolls.length > 0 ? entry.rolls : [Number(entry.sum) || 0];
  const sides = Number(entry.sides) || 100;
  const labelPrefix = entry.label || entry.notation || `1:${sides}sd`;
  const rollsUsed = rolls.map((v, idx) => ({
    label: rolls.length > 1 ? `${labelPrefix} #${idx + 1}` : labelPrefix,
    sides,
    value: Number(v) || 0,
    source: 'random'
  }));
  const formulas = [
    rolls.length > 1
      ? `${entry.notation || `${rolls.length}:${sides}sd`} = [ ${rolls.join(' + ')} ] = ${entry.sum}`
      : `${entry.notation || `1:${sides}sd`} = ${entry.sum}`
  ];
  if (entry.target !== null && entry.target !== undefined) {
    formulas.push(
      `Check: ${entry.sum} <= ${entry.target}% => ${entry.outcomeLabel || (entry.passed ? 'SUCCESS' : 'FAILURE')}${
        entry.margin !== null && entry.margin !== undefined
          ? ` (margin ${entry.margin >= 0 ? `+${entry.margin}` : entry.margin})`
          : ''
      }`
    );
  }
  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: 'random',
    rollsUsed,
    tablesConsulted: [
      entry.source === 'combat'
        ? 'Caudex Regulum — Combat Tables'
        : entry.source === 'flight'
          ? 'Caudex Regulum — Star Travel & Astrogation'
          : entry.source === 'life'
            ? 'Caudex Regulum — Character Life'
            : 'Caudex Regulum — Standard Dice Mechanics'
    ],
    modifiers: [
      { label: 'Notation', value: entry.notation || `${rolls.length}:${sides}sd` },
      { label: 'Sum', value: entry.sum },
      ...(entry.critical ? [{ label: 'Critical', value: entry.critical }] : [])
    ],
    formulas,
    effectiveTarget: entry.target !== null && entry.target !== undefined ? entry.target : null
  };
}

export function getRollerDisplayName(entry) {
  if (!entry) return 'Operative';
  if (entry.characterName) {
    if (entry.playerName && entry.playerName !== entry.characterName && entry.playerName !== 'Operative') {
      return `${entry.characterName} (${entry.playerName})`;
    }
    return entry.characterName;
  }
  return entry.playerName || 'Operative';
}

export function getRollerFilterKey(entry) {
  if (!entry) return 'Operative';
  return entry.characterName || entry.playerName || 'Operative';
}

export function getRollLog() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ROLL_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => sanitizeRollEntryForFirestore(item));
  } catch {
    return [];
  }
}

function saveRollLogArray(entries) {
  const dedupMap = new Map();
  for (const item of entries) {
    if (item && item.id && !dedupMap.has(item.id)) {
      dedupMap.set(item.id, sanitizeRollEntryForFirestore(item));
    }
  }
  const sorted = Array.from(dedupMap.values())
    .sort((a, b) => (b.timestampIso || '').localeCompare(a.timestampIso || ''))
    .slice(0, MAX_LOCAL_ROLLS);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ROLL_LOG_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // Ignore storage quota errors
    }
  }
  return sorted;
}

export function recordDiceRoll(partialEntry, options = {}) {
  const entry = normalizeRollEntry(partialEntry);
  const existing = getRollLog();
  const updated = saveRollLogArray([entry, ...existing]);

  emitDiceBus(
    {
      type: 'ROLL_LOG_UPDATED',
      entry,
      entries: updated
    },
    options.broadcast !== false
  );

  const effectiveTeamId = entry.teamId;
  if (
    effectiveTeamId &&
    options.skipTeamSync !== true &&
    typeof window !== 'undefined' &&
    import.meta.env?.MODE !== 'test' &&
    !import.meta.env?.VITEST
  ) {
    syncRollToTeam(effectiveTeamId, entry).catch((err) => {
      console.warn('Could not sync dice roll to squad channel:', err);
    });
  }

  return entry;
}

export function executeTrayRoll({
  count = 1,
  sides = 100,
  label = '',
  target = null,
  playerName = '',
  characterName = null,
  source = 'tray',
  teamId = undefined
} = {}) {
  const safeCount = Math.max(1, Math.min(20, parseInt(count, 10) || 1));
  const safeSides = Math.max(2, Math.min(1000, parseInt(sides, 10) || 100));
  const res = rollDice(safeCount, safeSides);
  return recordDiceRoll({
    count: safeCount,
    sides: safeSides,
    notation: `${safeCount}:${safeSides}sd`,
    rolls: res.rolls,
    sum: res.sum,
    label,
    target: target !== '' && target !== null && target !== undefined ? Number(target) : null,
    playerName,
    characterName,
    source,
    teamId
  });
}

export function mergeRemoteTeamRolls(remoteRolls = [], teamId = null) {
  if (!Array.isArray(remoteRolls) || remoteRolls.length === 0) {
    return getRollLog();
  }
  const existing = getRollLog();
  const existingIds = new Set(existing.map((e) => e.id));
  let hasNew = false;
  const incoming = [];

  for (const r of remoteRolls) {
    if (!r || !r.id) continue;
    const normalized = sanitizeRollEntryForFirestore({
      ...r,
      teamId: r.teamId || teamId || null
    });
    if (!existingIds.has(normalized.id)) {
      hasNew = true;
    }
    incoming.push(normalized);
  }

  if (!hasNew) return existing;
  const merged = saveRollLogArray([...incoming, ...existing]);
  emitDiceBus({ type: 'ROLL_LOG_UPDATED', entries: merged }, false);
  return merged;
}

export function clearLocalRollLog() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ROLL_LOG_STORAGE_KEY, JSON.stringify([]));
    } catch {
      // Ignore storage error
    }
  }
  emitDiceBus({ type: 'ROLL_LOG_UPDATED', entries: [] }, true);
  return [];
}

export function subscribeToDiceBus(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') {
    return () => {};
  }

  const handleCustom = (event) => {
    callback(event.detail || { type: 'UNKNOWN' });
  };

  const handleStorage = (event) => {
    if (event.key === ROLL_LOG_STORAGE_KEY) {
      callback({ type: 'ROLL_LOG_UPDATED', entries: getRollLog() });
    } else if (event.key === TRAY_UI_STORAGE_KEY) {
      callback({ type: 'TRAY_STATE_UPDATED', state: getTrayUiState() });
    }
  };

  let channelHandler = null;
  const channel = getBroadcastChannel();
  if (channel) {
    channelHandler = (event) => {
      if (event?.data) {
        callback(event.data);
      }
    };
    channel.addEventListener('message', channelHandler);
  }

  window.addEventListener(DICE_BUS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(DICE_BUS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
    if (channel && channelHandler) {
      channel.removeEventListener('message', channelHandler);
    }
  };
}

export async function syncRollToTeam(teamId, entry) {
  if (!teamId || !entry) return false;
  const [{ db }, { doc, runTransaction, serverTimestamp }] = await Promise.all([
    import('../firebase'),
    import('firebase/firestore')
  ]);
  const teamRef = doc(db, 'teams', teamId);
  const clean = sanitizeRollEntryForFirestore({ ...entry, teamId });

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(teamRef);
    if (!snap.exists()) return;
    const data = snap.data() || {};
    const prevRolls = Array.isArray(data.recentRolls) ? data.recentRolls : [];
    const deduped = [
      clean,
      ...prevRolls.filter((r) => r && r.id !== clean.id).map((r) => sanitizeRollEntryForFirestore(r))
    ].slice(0, MAX_TEAM_ROLLS);
    tx.update(teamRef, {
      recentRolls: deduped,
      updatedAt: serverTimestamp()
    });
  });
  return true;
}

export function subscribeToTeamRolls(teamId, onSyncStatus) {
  if (
    !teamId ||
    typeof window === 'undefined' ||
    import.meta.env?.MODE === 'test' ||
    import.meta.env?.VITEST
  ) {
    return () => {};
  }

  let unsubFirestore = null;
  let cancelled = false;

  Promise.all([import('../firebase'), import('firebase/firestore')])
    .then(([{ db }, { doc, onSnapshot }]) => {
      if (cancelled) return;
      const teamRef = doc(db, 'teams', teamId);
      unsubFirestore = onSnapshot(
        teamRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data() || {};
          if (Array.isArray(data.recentRolls)) {
            mergeRemoteTeamRolls(data.recentRolls, teamId);
          }
          if (typeof onSyncStatus === 'function') {
            onSyncStatus({ connected: true, teamName: data.name || 'Squad' });
          }
        },
        (err) => {
          console.warn('Squad roll channel subscription error:', err);
          if (typeof onSyncStatus === 'function') {
            onSyncStatus({ connected: false, error: err?.message || 'Disconnected' });
          }
        }
      );
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (typeof unsubFirestore === 'function') {
      unsubFirestore();
    }
  };
}

export function formatRollLogAsJson(entries = getRollLog()) {
  return JSON.stringify(entries, null, 2);
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatRollLogAsCsv(entries = getRollLog()) {
  const headers = [
    'Timestamp',
    'Roller',
    'Player',
    'Character',
    'Source',
    'Notation',
    'Rolls',
    'Total',
    'Check Label',
    'Target %',
    'Outcome',
    'Margin',
    'Squad ID'
  ];
  const rows = entries.map((e) => [
    e.timestampIso,
    getRollerDisplayName(e),
    e.playerName || '',
    e.characterName || '',
    e.source || 'tray',
    e.notation || '',
    Array.isArray(e.rolls) ? e.rolls.join('+') : String(e.sum ?? ''),
    e.sum ?? '',
    e.label || '',
    e.target ?? '',
    e.outcomeLabel || '',
    e.margin ?? '',
    e.teamId || ''
  ]);
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(','))
  ].join('\n');
}

export function downloadRollLogExport(format = 'json', entries = getRollLog()) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const isCsv = format === 'csv';
  const content = isCsv ? formatRollLogAsCsv(entries) : formatRollLogAsJson(entries);
  const mimeType = isCsv ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
  const ext = isCsv ? 'csv' : 'json';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `genesis-dice-rolls-${stamp}.${ext}`;

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
