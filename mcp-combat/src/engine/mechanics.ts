import {
  ALERTNESS_STATES,
  ARMORS,
  computeOrganSystemDamage,
  GRIM_REAPER_COMPATIBLE_SPECIES,
  MELEE_MANEUVERS,
  RACES,
  SEGMENT_LABELS,
  STANCES,
  TERRAIN_CLASSES,
  WEAPONS
} from './catalog.js';
import { getCombatTableProvider } from './tables.js';
import type {
  AdversityBreakdown,
  AttackResolutionResult,
  Combatant,
  CombatLogEntry,
  CombatTableProvider,
  DamageSummary,
  EncounterState,
  InitiativeRollEntry,
  LoreGuardrail,
  MeleeManeuverId,
  RandomHitDetails,
  RngProvider,
  SegmentKey,
  SegmentRecord,
  SensoryCues,
  StanceKey,
  SurpriseRollEntry,
  ToHitPreview,
  TriageResult,
  WeaponId,
  WoundStats
} from './types.js';

export const DEFAULT_RNG: RngProvider = {
  d100: () => Math.floor(Math.random() * 100) + 1,
  d10: () => Math.floor(Math.random() * 10) + 1
};

function clampRoll(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(val)));
}

function makeLogEntry(round: number, tag: string, text: string, idx = 0): CombatLogEntry {
  return {
    id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}-${idx}`,
    round,
    tag,
    text
  };
}

function appendLog(
  state: EncounterState,
  tag: string,
  text: string,
  customRound = state.round
): CombatLogEntry[] {
  return [makeLogEntry(customRound, tag, text), ...state.combatLog];
}

/**
 * Computes wound modifiers from Table #3.4.1 based on injured segments (>=50% DP).
 */
export function getWoundStats(combatant: Pick<Combatant, 'segments'>): WoundStats {
  const entries = Object.entries(combatant.segments) as Array<[SegmentKey, { taken: number; max: number }]>;
  let injuredCount = 0;
  let disabledCount = 0;
  let criticalOrgan = false;

  entries.forEach(([key, seg]) => {
    if (!seg) return;
    const pct = (seg.taken / seg.max) * 100;
    if (pct >= 50) injuredCount += 1;
    if (pct >= 100) {
      disabledCount += 1;
      if (key === 'head' || key === 'neck' || key === 'upperTorso' || key === 'midTorso') {
        criticalOrgan = true;
      }
    }
  });

  // Table #3.4.1: +10 per injured body part (<4), +20 per part (>=4), +30 if organ system affected
  const perPart = injuredCount >= 4 ? 20 : 10;
  const penalty = injuredCount * perPart + (criticalOrgan ? 30 : 0);
  return { injuredCount, disabledCount, criticalOrgan, penalty };
}

/**
 * Contextual Lore & Rules Guardrails for both the Wizard UI and MCP tool responses.
 */
export function getActiveLoreGuardrails(
  attacker: Combatant | undefined,
  target: Combatant | undefined
): LoreGuardrail[] {
  const tips: LoreGuardrail[] = [];
  if (!attacker || !target) return tips;

  const wep = WEAPONS[attacker.weaponId];
  if (wep?.sightless) {
    tips.push({
      badge: 'GEAR RULE',
      color: 'amber',
      title: 'Wrist Laser — No Sights!',
      body: 'Fired by clenching a fist under a sleeve. Even if the shooter rolls >20 under To-Hit, canonical rules force a Table #3.3.3 Random Hit location!'
    });
  }
  if (attacker.race === 'Vjesperé' && !wep?.stunner) {
    tips.push({
      badge: 'XENO PSYCHOLOGY',
      color: 'cyan',
      title: 'Vjesperé Pacifist Shock',
      body: 'Vjesperé suffer intense psychological distress when inflicting lethal harm. Suggest a Screamer or Conk Gun stunner—or roleplay deep remorse afterward!'
    });
  }
  if (target.race === 'Eebek' || attacker.race === 'Eebek') {
    tips.push({
      badge: 'EEBEK LORE',
      color: 'emerald',
      title: '360° Eyestalk & ULF Waves',
      body: 'Eebeks have a central 360° eyestalk (virtually immune to rear blind-spots) and communicate via ULF mental waves requiring a transceiver for Terrans.'
    });
  }
  if (attacker.race === 'Mahendoshi' || target.race === 'Mahendoshi') {
    tips.push({
      badge: 'TABLE #3.4.5',
      color: 'cyan',
      title: 'Mahendoshi Height Shift',
      body: 'Compact stature grants +18 Target Profile (harder to shoot!), but adds +3 Terrain Classes when a Mahendoshi fires through brush or crates.'
    });
  }
  if (attacker.race === 'Blue Aracnian' || target.race === 'Blue Aracnian') {
    tips.push({
      badge: 'ARACNIAN STATS',
      color: 'emerald',
      title: 'Light-World Hyper-Reflexes',
      body: 'Aracnians boast ~345 Agility Points and 170 Perception—making them terrifyingly hard to ambush even when asleep at camp!'
    });
  }
  const tgtWounds = getWoundStats(target);
  if (tgtWounds.disabledCount > 0) {
    tips.push({
      badge: 'MEDICAL TRIAGE',
      color: 'rose',
      title: `${target.name} Has Disabled Anatomy`,
      body: 'Segments ≥100% DP are non-functional! Apply Medkit Endbleed/Instacast, or attach a Grim Reaper bio-organism (Humans & Eebeks only).'
    });
  }
  if (tips.length === 0) {
    tips.push({
      badge: 'GM STORYTELLING',
      color: 'cyan',
      title: 'Use Three Senses Per Beat',
      body: 'From Caudex Regulum — Adventures: translate raw d100 rolls into sight, sound, and smell (ozone, scorched alloy, mist) rather than just reading numbers.'
    });
  }
  return tips;
}

// ============================================================================
// STEP 1: RESOLVE SURPRISE (ROUND 1 ONLY)
// ============================================================================

export interface ResolveSurpriseOptions {
  useCanonicalExample?: boolean;
  manualRolls?: Record<string, number>;
  rng?: RngProvider;
}

export interface ResolveSurpriseOutput {
  state: EncounterState;
  winnerId: string | null;
  entries: SurpriseRollEntry[];
  summary: string;
}

export function resolveSurprise(
  state: EncounterState,
  options: ResolveSurpriseOptions = {}
): ResolveSurpriseOutput {
  if (state.round > 1) {
    throw new Error('Step 1 (Surprise) is only resolved in Round 1. Round 2+ proceeds directly to Step 2 (Primary Attack).');
  }

  const rng = options.rng ?? DEFAULT_RNG;
  const entries: SurpriseRollEntry[] = [];

  const updatedCombatants = state.combatants.map((c) => {
    const isSleeping = c.alertness === 'Sleeping' && !c.awake;
    if (isSleeping && state.procedure < 3) {
      entries.push({
        id: c.id,
        name: c.name,
        faction: c.faction,
        threshold: 0,
        roll: null,
        margin: -999,
        rawMargin: -999,
        wokeUp: false,
        wasSleeping: true,
        note: 'Asleep (Activate Procedure 3 for sleeping wake checks)'
      });
      return c;
    }

    const acAgainst = ALERTNESS_STATES[c.alertness]?.againstMod ?? 25;
    const threshold =
      state.procedure === 1
        ? c.stats.PR
        : Math.round((c.stats.PR + acAgainst) / 2);

    let roll: number;
    if (options.useCanonicalExample) {
      if (c.id === 'vaughn') roll = 21;
      else if (c.id === 'nixole') roll = 46;
      else if (c.id === 'ktchk') roll = 38;
      else roll = rng.d100();
    } else if (options.manualRolls && options.manualRolls[c.id] !== undefined) {
      roll = clampRoll(options.manualRolls[c.id], 1, 100);
    } else {
      roll = rng.d100();
    }

    const margin = threshold - roll;
    let wokeUp = c.awake;
    let note =
      margin >= 0
        ? `${margin} under (${roll} ≤ ${threshold})`
        : `Missed by ${Math.abs(margin)} (${roll} > ${threshold})`;

    if (isSleeping && state.procedure === 3) {
      if (roll <= threshold) {
        wokeUp = true;
        note = `WOKE UP! Rolled ${roll} ≤ ${threshold} (Avg PR ${c.stats.PR} & Sleeping -10)`;
      } else {
        note = `Remains asleep (${roll} > ${threshold})`;
      }
    }

    entries.push({
      id: c.id,
      name: c.name,
      faction: c.faction,
      threshold,
      roll,
      margin: isSleeping ? margin - 50 : margin,
      rawMargin: margin,
      wokeUp,
      wasSleeping: isSleeping,
      note
    });

    return {
      ...c,
      awake: wokeUp,
      alertness: isSleeping && wokeUp ? ('Alert' as const) : c.alertness
    };
  });

  const eligible = entries.filter(
    (e) => e.roll !== null && !e.wasSleeping && (e.rawMargin ?? -1) >= 0
  );
  eligible.sort((a, b) => (b.rawMargin ?? 0) - (a.rawMargin ?? 0));
  const winner = eligible[0] ?? null;

  // Enforce canonical sole-attack rule in Round 1 when Surprise is won
  const finalCombatants = winner
    ? updatedCombatants.map((c) => ({
        ...c,
        lockedOut: c.id !== winner.id
      }))
    : updatedCombatants.map((c) => ({ ...c, lockedOut: false }));

  const winnerObj = winner ? finalCombatants.find((c) => c.id === winner.id) : undefined;
  const summary = winner
    ? `${winner.name} wins Surprise (${winner.roll} vs ${winner.threshold}%, ${winner.rawMargin} under) and claims the SOLE attack of Round 1!`
    : 'Mutual contact — neither side achieved Surprise.';

  const nextState: EncounterState = {
    ...state,
    surpriseResolved: true,
    surpriseWinnerId: winner?.id ?? null,
    surpriseResults: entries,
    initiativeOrder: winner ? [winner.id] : [],
    activeCombatantId: winnerObj?.id ?? state.activeCombatantId,
    step: winner ? 3 : 2,
    combatants: finalCombatants,
    combatLog: appendLog(state, 'SURPRISE', summary)
  };

  return {
    state: nextState,
    winnerId: winner?.id ?? null,
    entries,
    summary
  };
}

// ============================================================================
// STEP 2: PRIMARY ATTACK (INITIATIVE & +30 MARGIN LOCKOUT RULE)
// ============================================================================

export interface ResolvePrimaryAttackOptions {
  useCanonicalExample?: boolean;
  manualRolls?: Record<string, number>;
  rng?: RngProvider;
}

export interface ResolvePrimaryAttackOutput {
  state: EncounterState;
  rolls: InitiativeRollEntry[];
  initiativeOrder: string[];
  lockedOutIds: string[];
  summary: string;
}

export function resolvePrimaryAttack(
  state: EncounterState,
  options: ResolvePrimaryAttackOptions = {}
): ResolvePrimaryAttackOutput {
  const rng = options.rng ?? DEFAULT_RNG;
  const activeList = state.combatants.filter((c) => c.awake);

  const rolled: InitiativeRollEntry[] = activeList.map((c) => {
    let roll: number;
    if (options.useCanonicalExample) {
      if (c.id === 'vaughn') roll = 41;
      else if (c.id === 'nixole') roll = 68;
      else if (c.id === 'ktchk') roll = 74;
      else roll = rng.d100();
    } else if (options.manualRolls && options.manualRolls[c.id] !== undefined) {
      roll = clampRoll(options.manualRolls[c.id], 1, 100);
    } else {
      roll = rng.d100();
    }
    return { id: c.id, name: c.name, faction: c.faction, roll };
  });

  // Higher 1:100sd wins Primary Attack
  rolled.sort((a, b) => b.roll - a.roll);

  const round1SurpriseActive = state.round === 1 && Boolean(state.surpriseWinnerId);

  const updatedCombatants = state.combatants.map((c) => {
    const rObj = rolled.find((r) => r.id === c.id);
    if (!rObj) return { ...c, lockedOut: true };

    // Canonical rule: Surprise winner gets the SOLE attack of Round 1
    if (round1SurpriseActive) {
      return { ...c, lockedOut: c.id !== state.surpriseWinnerId };
    }

    // Procedure 3: >30 Margin Lockout Rule
    const bestOpponent = rolled.find((r) => r.faction !== c.faction);
    const lockedByMargin =
      state.procedure === 3 && Boolean(bestOpponent && bestOpponent.roll - rObj.roll > 30);

    return { ...c, lockedOut: lockedByMargin };
  });

  const turnIds = round1SurpriseActive && state.surpriseWinnerId
    ? [state.surpriseWinnerId]
    : rolled
        .filter((r) => !updatedCombatants.find((u) => u.id === r.id)?.lockedOut)
        .map((r) => r.id);

  const lockedOutIds = updatedCombatants
    .filter((c) => c.awake && c.lockedOut && !round1SurpriseActive)
    .map((c) => c.id);

  const lockedNames = updatedCombatants
    .filter((c) => lockedOutIds.includes(c.id))
    .map((c) => c.name);

  const summaryStr = rolled.map((r) => `${r.name}: ${r.roll}`).join(' • ');
  const summary =
    `Primary Attack rolls — ${summaryStr}.` +
    (round1SurpriseActive
      ? ` (Surprise active: only ${updatedCombatants.find((c) => c.id === state.surpriseWinnerId)?.name} acts in Round 1!)`
      : lockedNames.length > 0
      ? ` (>30 Margin Lockout: ${lockedNames.join(', ')} pinned!)`
      : '');

  const nextState: EncounterState = {
    ...state,
    combatants: updatedCombatants,
    initiativeRolls: rolled,
    initiativeOrder: turnIds,
    activeCombatantId: turnIds[0] ?? state.activeCombatantId,
    step: 3,
    combatLog: appendLog(state, 'INITIATIVE', summary)
  };

  return {
    state: nextState,
    rolls: rolled,
    initiativeOrder: turnIds,
    lockedOutIds,
    summary
  };
}

// ============================================================================
// STEP 3: ACTION & AGILITY POINT SPENDING (MOVEMENT, STANCE, RELOAD, EQUIP)
// ============================================================================

export type ActionApInput =
  | {
      action: 'move';
      combatantId?: string;
      deltaRangeM: number;
      gait?: 'walk' | 'run' | 'sprint';
      silent?: boolean;
    }
  | {
      action: 'stance';
      combatantId?: string;
      stance: StanceKey;
    }
  | {
      action: 'reload';
      combatantId?: string;
      silent?: boolean;
    }
  | {
      action: 'equip_weapon';
      combatantId?: string;
      weaponId: WeaponId;
    };

export interface ActionApResult {
  state: EncounterState;
  combatantId: string;
  action: ActionApInput['action'];
  apSpent: number;
  apRemaining: number;
  rangeM: number;
  description: string;
}

export function performActionAp(state: EncounterState, input: ActionApInput): ActionApResult {
  const actorId = input.combatantId ?? state.activeCombatantId ?? state.combatants[0]?.id;
  const actor = state.combatants.find((c) => c.id === actorId);
  if (!actor) {
    throw new Error(`Combatant "${actorId}" not found in encounter "${state.id}".`);
  }
  if (!actor.awake) {
    throw new Error(`${actor.name} is asleep/unconscious and cannot spend Agility Points.`);
  }
  if (actor.lockedOut) {
    throw new Error(`${actor.name} is locked out of acting this round.`);
  }

  let baseCost = 0;
  let description = '';
  let nextRangeM = state.rangeM;
  let patch: Partial<Combatant> = {};

  if (input.action === 'move') {
    const gait = input.gait ?? 'walk';
    const silent = Boolean(input.silent);
    const increments = Math.max(1, Math.ceil(Math.abs(input.deltaRangeM) / 5));
    const per5m =
      gait === 'walk'
        ? state.procedure === 3 && silent
          ? 10
          : 1
        : gait === 'run'
        ? state.procedure === 3 && silent
          ? 16
          : 3
        : state.procedure === 3 && silent
        ? 20
        : 4;

    baseCost = increments * per5m;
    nextRangeM = Math.max(0.5, Number((state.rangeM + input.deltaRangeM).toFixed(1)));
    const verb = input.deltaRangeM < 0 ? 'Closed distance' : 'Withdrew';
    description = `${silent && state.procedure === 3 ? 'Silent ' : ''}${gait} (${verb}: ${state.rangeM}m → ${nextRangeM}m)`;
  } else if (input.action === 'stance') {
    const stanceSpec = STANCES[input.stance];
    baseCost = input.stance === 'dodging' ? 9 : 0;
    patch = { stance: input.stance };
    description = `Assumed ${stanceSpec.label}`;
  } else if (input.action === 'reload') {
    const silent = Boolean(input.silent);
    const wep = WEAPONS[actor.weaponId] || WEAPONS.autolaser;
    baseCost = state.procedure === 3 && silent ? 17 : 11; // Table #3.5.3: 11 Regular / 17 Silently
    patch = { ammo: wep.maxAmmo };
    description = `Reloaded ${wep.name} (${wep.maxAmmo} shots)${silent && state.procedure === 3 ? ' silently' : ''}`;
  } else if (input.action === 'equip_weapon') {
    const wep = WEAPONS[input.weaponId];
    baseCost = 3;
    patch = { weaponId: input.weaponId, ammo: wep.maxAmmo };
    description = `Readied ${wep.name} (${wep.maxAmmo} shots)`;
  }

  const effectiveCost = state.procedure === 1 ? 0 : baseCost;
  if (state.procedure > 1 && actor.ap < effectiveCost) {
    throw new Error(
      `Insufficient Agility Points: ${actor.name} has ${actor.ap} AP remaining but "${description}" requires ${effectiveCost} AP.`
    );
  }

  const remainingAp = Math.max(0, actor.ap - effectiveCost);
  const nextCombatants = state.combatants.map((c) =>
    c.id === actor.id ? { ...c, ...patch, ap: remainingAp } : c
  );

  const nextState: EncounterState = {
    ...state,
    rangeM: nextRangeM,
    step: 3,
    combatants: nextCombatants,
    combatLog: appendLog(
      state,
      'ACTION',
      `${actor.name}: ${description}${state.procedure > 1 ? ` (-${effectiveCost} AP)` : ''}.`
    )
  };

  return {
    state: nextState,
    combatantId: actor.id,
    action: input.action,
    apSpent: effectiveCost,
    apRemaining: remainingAp,
    rangeM: nextRangeM,
    description
  };
}

// ============================================================================
// STEP 4: READ-ONLY PERCENT TO HIT PREVIEW
// ============================================================================

export interface PreviewToHitInput {
  attackerId?: string;
  targetId?: string;
  maneuverId?: MeleeManeuverId;
  rangeM?: number;
}

export function previewToHit(
  state: EncounterState,
  input: PreviewToHitInput = {},
  tables: CombatTableProvider = getCombatTableProvider()
): ToHitPreview {
  const attacker =
    state.combatants.find((c) => c.id === (input.attackerId ?? state.activeCombatantId)) ??
    state.combatants[0];
  if (!attacker) {
    throw new Error('No valid attacker found in encounter.');
  }

  const target =
    state.combatants.find((c) => c.id === input.targetId && c.id !== attacker.id) ??
    state.combatants.find((c) => c.faction !== attacker.faction && c.id !== attacker.id) ??
    state.combatants.find((c) => c.id !== attacker.id);

  if (!target) {
    throw new Error('No valid target found in encounter.');
  }

  const weapon = WEAPONS[attacker.weaponId] || WEAPONS.autolaser;
  const maneuverId: MeleeManeuverId = input.maneuverId ?? 'none';
  const isMelee = maneuverId !== 'none' || weapon.type === 'melee';
  const baseSkill = isMelee
    ? attacker.stats.BRAWL
    : Math.round((attacker.stats.AIM + weapon.wepDif) / 2);

  const activeGuardrails = getActiveLoreGuardrails(attacker, target);
  const effectiveRange = isMelee ? 1.5 : (input.rangeM ?? state.rangeM);

  if (state.procedure === 1) {
    const netToHit = Math.min(98, Math.max(5, baseSkill));
    return {
      attackerId: attacker.id,
      targetId: target.id,
      procedure: state.procedure,
      rangeM: effectiveRange,
      isMelee,
      maneuverId,
      weapon,
      marksmanship: baseSkill,
      baseToHit: baseSkill,
      adversityMod: 0,
      adversityBreakdown: null,
      percentAgainst: 0,
      netToHit,
      placedShotMaxRoll: weapon.sightless ? null : netToHit,
      sightlessForcedRandom: weapon.sightless,
      breakdown: [
        `Procedure 1 (Space Opera): Direct roll ≤ ${isMelee ? 'Brawlmanship' : 'Marksmanship'} (${baseSkill}%)`
      ],
      activeGuardrails
    };
  }

  const table31ToHit = isMelee ? baseSkill : tables.lookupTable3_1(baseSkill, effectiveRange);

  if (state.procedure === 2) {
    return {
      attackerId: attacker.id,
      targetId: target.id,
      procedure: state.procedure,
      rangeM: effectiveRange,
      isMelee,
      maneuverId,
      weapon,
      marksmanship: baseSkill,
      baseToHit: table31ToHit,
      adversityMod: 0,
      adversityBreakdown: null,
      percentAgainst: 0,
      netToHit: table31ToHit,
      placedShotMaxRoll: weapon.sightless ? null : Math.max(0, table31ToHit - 21),
      sightlessForcedRandom: weapon.sightless,
      breakdown: [
        `Marksmanship = Avg(AIM ${attacker.stats.AIM}, WEP DIF ${weapon.wepDif}) = ${baseSkill}%`,
        `Table #3.1 (${baseSkill}% @ ${effectiveRange}m) = ${table31ToHit}% Base To-Hit`
      ],
      activeGuardrails
    };
  }

  // Procedure 3: Full Hardcore Simulation (Table #3.1 - Table #3.2 Adversity & Terrain)
  const attAlertMod = ALERTNESS_STATES[attacker.alertness]?.forMod ?? 0;
  const attWoundPenalty = getWoundStats(attacker).penalty;
  const attStanceMod = STANCES[attacker.stance]?.marksmanMod ?? 4;
  const tgtStanceMod = STANCES[target.stance]?.targetMod ?? 0;
  const tgtRaceProfile = RACES[target.race]?.profileMod ?? 3;

  const raceShift = RACES[attacker.race]?.terrainClassShift ?? 0;
  const baseTerrainIndex = TERRAIN_CLASSES.findIndex((t) => t.cls === state.terrainClass);
  const shiftedCls = Math.max(0, Math.min(9, state.terrainClass + raceShift));
  const shiftedTerrainObj =
    TERRAIN_CLASSES.reduce((prev, curr) =>
      Math.abs(curr.cls - shiftedCls) < Math.abs(prev.cls - shiftedCls) ? curr : prev
    ) || TERRAIN_CLASSES[baseTerrainIndex >= 0 ? baseTerrainIndex : 0];

  const terrainMod = isMelee ? 0 : shiftedTerrainObj.mod;
  const adversityMod =
    attAlertMod + attWoundPenalty + attStanceMod + tgtStanceMod + tgtRaceProfile + terrainMod;

  const percentAgainst = isMelee
    ? Math.round(adversityMod * 0.5)
    : tables.lookupTable3_2(adversityMod, effectiveRange);
  const netToHit = Math.min(98, Math.max(2, table31ToHit - percentAgainst));

  const adversityBreakdown: AdversityBreakdown = {
    alertnessFor: attAlertMod,
    attackerStance: attStanceMod,
    targetCover: tgtStanceMod,
    targetRaceProfile: tgtRaceProfile,
    terrainClassBase: state.terrainClass,
    terrainClassShifted: shiftedCls,
    terrainMod,
    attackerWoundPenalty: attWoundPenalty,
    total: adversityMod
  };

  return {
    attackerId: attacker.id,
    targetId: target.id,
    procedure: state.procedure,
    rangeM: effectiveRange,
    isMelee,
    maneuverId,
    weapon,
    marksmanship: baseSkill,
    baseToHit: table31ToHit,
    adversityMod,
    adversityBreakdown,
    percentAgainst,
    netToHit,
    placedShotMaxRoll: weapon.sightless ? null : Math.max(0, netToHit - 21),
    sightlessForcedRandom: weapon.sightless,
    breakdown: [
      `Marksmanship = Avg(AIM ${attacker.stats.AIM}, WEP DIF ${weapon.wepDif}) = ${baseSkill}%`,
      `Table #3.1 (${baseSkill}% @ ${effectiveRange}m) = +${table31ToHit}% Base To-Hit`,
      `Adversity Sum = Alertness(${attAlertMod}) + Stance(${attStanceMod}) + Target Cover(${tgtStanceMod}) + Profile(${tgtRaceProfile}) + Terrain[Cls ${shiftedCls}](${terrainMod}) + Wounds(${attWoundPenalty}) = ${adversityMod}`,
      `Table #3.2 (Adversity ${adversityMod} @ ${effectiveRange}m) = -${percentAgainst}% Against`,
      `Net Percent To-Hit = ${table31ToHit}% - ${percentAgainst}% = ${netToHit}%`
    ],
    activeGuardrails
  };
}

// ============================================================================
// STEP 4 & 5: RESOLVE ATTACK, HIT LOCATION, DAMAGE & TRAUMA
// ============================================================================

export interface ResolveAttackManualRolls {
  hitD100?: number;
  locD100?: number;
  sideD10?: number;
  faceD10?: number;
}

export interface ResolveAttackInput {
  attackerId?: string;
  targetId?: string;
  aimedSegment?: SegmentKey;
  aimedSubLocation?: 'shoulder' | 'standard';
  maneuverId?: MeleeManeuverId;
  manualRolls?: ResolveAttackManualRolls;
  rng?: RngProvider;
}

export function resolveAttackAndDamage(
  state: EncounterState,
  input: ResolveAttackInput = {},
  tables: CombatTableProvider = getCombatTableProvider()
): AttackResolutionResult {
  const rng = input.rng ?? DEFAULT_RNG;
  const preview = previewToHit(state, {
    attackerId: input.attackerId,
    targetId: input.targetId,
    maneuverId: input.maneuverId
  }, tables);

  const attacker = state.combatants.find((c) => c.id === preview.attackerId)!;
  const target = state.combatants.find((c) => c.id === preview.targetId)!;

  if (!attacker.awake) {
    throw new Error(`${attacker.name} is asleep/unconscious and cannot attack.`);
  }
  if (attacker.lockedOut) {
    const reason =
      state.round === 1 && state.surpriseWinnerId && state.surpriseWinnerId !== attacker.id
        ? `Surprise rule: only ${state.combatants.find((c) => c.id === state.surpriseWinnerId)?.name ?? state.surpriseWinnerId} gets an attack in Round 1.`
        : `${attacker.name} is locked out of attacking this round.`;
    throw new Error(reason);
  }

  const { weapon, netToHit, isMelee, maneuverId } = preview;
  if (!isMelee && attacker.ammo <= 0) {
    throw new Error(
      `Empty clip / depleted battery: ${attacker.name}'s ${weapon.name} has 0 shots remaining. Call step 3 reload first.`
    );
  }

  const apNeeded =
    state.procedure === 1
      ? 0
      : isMelee
      ? MELEE_MANEUVERS[maneuverId]?.ap || weapon.apCost
      : weapon.apCost;

  if (state.procedure > 1 && attacker.ap < apNeeded) {
    throw new Error(
      `Insufficient Agility Points: ${attacker.name} has ${attacker.ap} AP remaining, needs ${apNeeded} AP for ${weapon.name}.`
    );
  }

  const targetKeys = Object.keys(target.segments) as SegmentKey[];
  const validAimedSegment: SegmentKey =
    input.aimedSegment && target.segments[input.aimedSegment]
      ? input.aimedSegment
      : targetKeys[0] ?? 'upperTorso';

  const roll =
    input.manualRolls?.hitD100 !== undefined
      ? clampRoll(input.manualRolls.hitD100, 1, 100)
      : rng.d100();

  const marginUnder = netToHit - roll;
  const isHit = roll <= netToHit;
  const nearMiss = !isHit && Math.abs(marginUnder) <= 10;

  const newAttackerAp = Math.max(0, attacker.ap - apNeeded);
  const newAttackerAmmo = isMelee ? attacker.ammo : Math.max(0, attacker.ammo - 1);

  if (!isHit) {
    const nextCombatants = state.combatants.map((c) =>
      c.id === attacker.id
        ? { ...c, ap: newAttackerAp, ammo: newAttackerAmmo, alertness: 'Combat' as const }
        : c
    );
    const readAloud = nearMiss
      ? `${attacker.name} unleashes ${weapon.sensory}, scorching cover centimetres from ${target.name}'s ${SEGMENT_LABELS[validAimedSegment]} and filling the air with ${weapon.smell}!`
      : `${attacker.name}'s ${weapon.name} discharges wide as ${target.name} shifts profile—${weapon.sensory} streaks harmlessly past.`;

    const missLog = `${attacker.name} → ${target.name} with ${weapon.name}: Rolled ${roll} vs ${netToHit}% (Missed by ${Math.abs(marginUnder)}).`;
    const nextState: EncounterState = {
      ...state,
      step: 4,
      combatants: nextCombatants,
      combatLog: appendLog(state, 'MISS', missLog)
    };

    return {
      state: nextState,
      preview,
      apSpent: apNeeded,
      ammoRemaining: newAttackerAmmo,
      roll,
      netToHit,
      marginUnder,
      isHit: false,
      nearMiss,
      isPlacedShot: false,
      struckSegmentKey: null,
      randomDetails: null,
      damage: null,
      targetWoundStatsAfter: getWoundStats(target),
      sensoryCues: {
        sight: `${weapon.sensory} flashes past ${target.name}`,
        sound: weapon.stunner
          ? 'resonant acoustic snap'
          : weapon.type === 'laser'
          ? 'sharp crack of superheated air'
          : 'weapon report and ricochet whine',
        smell: weapon.smell,
        readAloud
      },
      activeGuardrails: getActiveLoreGuardrails(attacker, target)
    };
  }

  // HIT! Canonical Placed Shot Rule:
  // Sightless weapons (Wrist Laser) NEVER qualify for Placed Shots even when >20 under To-Hit!
  const isPlacedShot = !weapon.sightless && (state.procedure === 1 || marginUnder > 20);

  let struckSegmentKey: SegmentKey = validAimedSegment;
  let randomDetails: RandomHitDetails | null = null;

  if (!isPlacedShot) {
    const locD100 =
      input.manualRolls?.locD100 !== undefined
        ? clampRoll(input.manualRolls.locD100, 1, 100)
        : rng.d100();
    const sideD10 =
      input.manualRolls?.sideD10 !== undefined
        ? clampRoll(input.manualRolls.sideD10, 1, 10)
        : rng.d10();
    const faceD10 =
      input.manualRolls?.faceD10 !== undefined
        ? clampRoll(input.manualRolls.faceD10, 1, 10)
        : rng.d10();

    const resolved = tables.resolveTable3_3_3(target, locD100, sideD10, faceD10);
    struckSegmentKey = resolved.key;
    randomDetails = {
      locD100,
      sideD10,
      faceD10,
      side: resolved.side,
      facing: resolved.facing
    };
  }

  // Step 5: Compute Table #3.3 Tissue Damage & Armor Soak
  const damageRange = isMelee ? 1.0 : state.rangeM;
  let rawDamage = 0;
  let tableParts: Array<{ col: number | string; dmg: number }> = [];

  if (maneuverId !== 'none' && weapon.type !== 'melee') {
    const man = MELEE_MANEUVERS[maneuverId];
    rawDamage = Math.max(2, Math.round(attacker.stats.PS / 10) + man.dmgBonus);
    tableParts = [{ col: 'PS+Maneuver', dmg: rawDamage }];
  } else {
    const t33 = tables.lookupTable3_3(weapon.wepMod, damageRange);
    rawDamage = t33.total;
    tableParts = t33.parts;
  }

  const targetArmor = ARMORS[target.armorId] || ARMORS.none;
  const coversSegment = targetArmor.covers.includes(struckSegmentKey);
  let armorAbsorbed = 0;
  let prismReflected = false;

  if (coversSegment) {
    if (targetArmor.laserReflect && weapon.type === 'laser') {
      // Canonical Reflective Prism Suit: reflects 100% of coherent laser damage on covered segments
      armorAbsorbed = rawDamage;
      prismReflected = true;
    } else if (state.procedure === 3) {
      armorAbsorbed = targetArmor.soak;
    } else if (state.procedure === 2) {
      armorAbsorbed = Math.floor(targetArmor.soak / 2);
    }
  }

  const netDamage = Math.max(0, rawDamage - armorAbsorbed);
  const prevSeg = target.segments[struckSegmentKey] ?? { taken: 0, max: 20 };
  const newTaken = prevSeg.taken + netDamage;
  const pctDamage = Math.round((newTaken / prevSeg.max) * 100);

  const disabled = pctDamage >= 100;
  const injured = pctDamage >= 50 && pctDamage < 100;
  const isShoulderHit =
    (struckSegmentKey === 'rightArm' || struckSegmentKey === 'leftArm') &&
    (input.aimedSubLocation === 'shoulder' ||
      (isPlacedShot && state.presetKey === 'carakuss'));
  const organDamage = computeOrganSystemDamage(struckSegmentKey, pctDamage, {
    isShoulder: isShoulderHit
  });
  const organShock =
    disabled &&
    (['head', 'neck', 'upperTorso', 'midTorso'].includes(struckSegmentKey) ||
      organDamage.clinicallyDead);
  const stunned = Boolean(weapon.stunner && netDamage > 0);

  const nextCombatants = state.combatants.map((c) => {
    if (c.id === attacker.id) {
      return {
        ...c,
        ap: newAttackerAp,
        ammo: newAttackerAmmo,
        alertness: 'Combat' as const
      };
    }
    if (c.id === target.id) {
      const updatedSegments: SegmentRecord = {
        ...c.segments,
        [struckSegmentKey]: { ...prevSeg, taken: newTaken }
      };
      return {
        ...c,
        awake: stunned ? false : organShock ? false : c.awake,
        alertness: stunned ? ('Sleeping' as const) : ('Combat' as const),
        segments: updatedSegments
      };
    }
    return c;
  });

  const updatedTarget = nextCombatants.find((c) => c.id === target.id)!;
  const updatedAttacker = nextCombatants.find((c) => c.id === attacker.id)!;
  const segLabel = SEGMENT_LABELS[struckSegmentKey];

  const damageSummary: DamageSummary = {
    rawDamage,
    tableParts,
    armorId: targetArmor.id,
    armorName: targetArmor.name,
    armorCovered: coversSegment,
    armorAbsorbed,
    prismReflected,
    netDamage,
    struckSegmentKey,
    struckSegmentLabel: segLabel,
    prevTaken: prevSeg.taken,
    newTaken,
    maxDP: prevSeg.max,
    pctDamage,
    injured,
    disabled,
    organShock,
    organDamage,
    stunned
  };

  let readAloud = '';
  if (prismReflected) {
    readAloud = `A dazzling rainbow flare erupts across ${target.name}'s Reflective Prism Suit! The coherent laser beam scatters harmlessly across the mirrored weave (0 penetrating damage).`;
  } else if (stunned) {
    readAloud = `${weapon.sensory} slams into ${target.name}! Overwhelmed by neural shock, ${target.name} collapses unconscious!`;
  } else if (organShock) {
    readAloud = `Catastrophic impact! ${target.name}'s ${segLabel} absorbs ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%), triggering immediate organ-system trauma as ${target.name} crumples amid ${weapon.smell}!`;
  } else if (disabled) {
    readAloud = `Searing trauma! ${weapon.sensory} tears into ${target.name}'s ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%). Exceeding 100% capacity, the ${segLabel.toLowerCase()} is DISABLED as ${weapon.smell} hangs in the air!`;
  } else if (injured) {
    readAloud = `${target.name} reels back as ${weapon.sensory} gouges their ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%), inflicting a severe wound (+10 Adversity)!`;
  } else {
    readAloud = `${weapon.sensory} grazes ${target.name}'s ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%). Pain flares, but ${target.name} remains standing.`;
  }

  const hitTagStr = isPlacedShot
    ? 'Placed Shot'
    : `Random Table #3.3.3 [${randomDetails?.locD100}]`;
  const hitLog = `${attacker.name} HITS ${target.name}'s ${segLabel} (${hitTagStr}: rolled ${roll} vs ${netToHit}%).`;
  const dmgLog = `${target.name}'s ${segLabel} takes ${netDamage} DP (${rawDamage} raw - ${armorAbsorbed} armor) → ${newTaken}/${prevSeg.max} DP (${pctDamage}%)${disabled ? ' [DISABLED!]' : ''}.`;

  let nextLog = appendLog(state, 'HIT', hitLog);
  nextLog = [makeLogEntry(state.round, 'DAMAGE', dmgLog, 1), ...nextLog];

  const nextState: EncounterState = {
    ...state,
    step: 5,
    combatants: nextCombatants,
    combatLog: nextLog
  };

  return {
    state: nextState,
    preview,
    apSpent: apNeeded,
    ammoRemaining: newAttackerAmmo,
    roll,
    netToHit,
    marginUnder,
    isHit: true,
    nearMiss: false,
    isPlacedShot,
    struckSegmentKey,
    randomDetails,
    damage: damageSummary,
    targetWoundStatsAfter: getWoundStats(updatedTarget),
    sensoryCues: {
      sight: prismReflected
        ? `iridescent laser scatter across ${targetArmor.name}`
        : `${weapon.sensory} impacting ${target.name}'s ${segLabel}`,
      sound: prismReflected
        ? 'high-pitched harmonic photon deflection hum'
        : organShock || disabled
        ? 'thunderous impact followed by a choked gasp'
        : 'sharp hiss and cloth/armor rupture',
      smell: weapon.smell,
      readAloud
    },
    activeGuardrails: getActiveLoreGuardrails(updatedAttacker, updatedTarget)
  };
}

// ============================================================================
// MEDICAL TRIAGE (MEDKIT VS GRIM REAPER XENOBIOLOGY COMPATIBILITY)
// ============================================================================

export interface ApplyTriageInput {
  targetId: string;
  mode: 'medkit' | 'grimReaper';
  useCampCalibratedUnit?: boolean;
}

export function applyTriage(state: EncounterState, input: ApplyTriageInput): TriageResult {
  const char = state.combatants.find((c) => c.id === input.targetId);
  if (!char) {
    throw new Error(`Combatant "${input.targetId}" not found in encounter "${state.id}".`);
  }

  const hasCalibratedLowKaaUnit =
    Boolean(input.useCampCalibratedUnit && state.hasLowKaaGrimReaper && char.race === 'Low Kaa');

  if (
    input.mode === 'grimReaper' &&
    !hasCalibratedLowKaaUnit &&
    !GRIM_REAPER_COMPATIBLE_SPECIES.includes(char.race)
  ) {
    return {
      applied: false,
      rejectedReason: 'XENOBIOLOGY_INCOMPATIBLE',
      mode: input.mode,
      targetId: char.id,
      targetName: char.name,
      targetRace: char.race,
      healAmount: 0,
      message: `Xenobiology Warning: Grim Reaper bio-stabilizer is calibrated exclusively for Human and Eebek vascular chemistry—attaching it to ${char.name} (${char.race}) risks severe tissue rejection! Use a standard Medkit instead.`,
      state
    };
  }

  const healAmount = input.mode === 'grimReaper' ? 14 : 8;
  const label =
    input.mode === 'grimReaper'
      ? hasCalibratedLowKaaUnit
        ? 'Camp Ship Low Kaa-Calibrated Grim Reaper Bio-Unit (assumes cardiopulmonary & autonomic functions, halting 4h clinical-death clock)'
        : 'Grim Reaper Bio-Unit (oxygenates blood & halts shock)'
      : 'Medkit Triage (Endbleed + Bioxin + Sprayskin)';

  const nextCombatants = state.combatants.map((c) => {
    if (c.id !== char.id) return c;
    const healedSegs: SegmentRecord = {};
    (Object.entries(c.segments) as Array<[SegmentKey, { taken: number; max: number }]>).forEach(
      ([k, seg]) => {
        if (!seg) return;
        healedSegs[k] = { ...seg, taken: Math.max(0, seg.taken - healAmount) };
      }
    );
    return {
      ...c,
      awake: true,
      alertness: 'Combat' as const,
      segments: healedSegs
    };
  });

  const message = `${label} applied to ${char.name}: -${healAmount} DP trauma across injured segments.`;
  const nextState: EncounterState = {
    ...state,
    ...(hasCalibratedLowKaaUnit && char.id === 'nixole' ? { nixoleStabilized: true } : {}),
    combatants: nextCombatants,
    combatLog: appendLog(state, 'MEDICAL', message)
  };

  return {
    applied: true,
    mode: input.mode,
    targetId: char.id,
    targetName: char.name,
    targetRace: char.race,
    healAmount,
    message,
    state: nextState
  };
}

// ============================================================================
// TURN & ROUND PROGRESSION
// ============================================================================

export interface AdvanceTurnOutput {
  advancedTo: 'next_turn' | 'next_round';
  round: number;
  step: number;
  activeCombatantId: string | null;
  summary: string;
  state: EncounterState;
}

export function advanceTurnOrRound(
  state: EncounterState,
  mode: 'auto' | 'next_turn' | 'next_round' = 'auto'
): AdvanceTurnOutput {
  if (mode !== 'next_round' && state.initiativeOrder.length > 0) {
    const currentIdx = state.activeCombatantId
      ? state.initiativeOrder.indexOf(state.activeCombatantId)
      : -1;

    for (let i = currentIdx + 1; i < state.initiativeOrder.length; i += 1) {
      const nextId = state.initiativeOrder[i];
      const nextChar = state.combatants.find((c) => c.id === nextId);
      if (nextChar && nextChar.awake && !nextChar.lockedOut) {
        const nextState: EncounterState = {
          ...state,
          activeCombatantId: nextChar.id,
          step: 3,
          combatLog: appendLog(
            state,
            'TURN',
            `Initiative passes to ${nextChar.name} (${nextChar.ap} AP remaining).`
          )
        };
        return {
          advancedTo: 'next_turn',
          round: nextState.round,
          step: nextState.step,
          activeCombatantId: nextChar.id,
          summary: `Turn advances to ${nextChar.name} (Round ${nextState.round}, Step 3).`,
          state: nextState
        };
      }
    }
  }

  // Start Next Round (Replenish APs, clear lockouts, skip Step 1 Surprise on Round 2+)
  const nextRound = state.round + 1;
  const refreshedCombatants = state.combatants.map((c) => ({
    ...c,
    ap: c.maxAp,
    lockedOut: false,
    alertness: c.awake ? ('Combat' as const) : c.alertness
  }));

  const firstAwake = refreshedCombatants.find((c) => c.awake) ?? refreshedCombatants[0] ?? null;
  const summary = `Round ${nextRound} started — all Agility Points replenished; skipping Step 1 Surprise directly to Step 2 (Primary Attack).`;

  const nextState: EncounterState = {
    ...state,
    round: nextRound,
    step: 2, // Surprise is Round 1 only!
    surpriseWinnerId: null,
    initiativeOrder: [],
    initiativeRolls: null,
    activeCombatantId: firstAwake?.id ?? null,
    combatants: refreshedCombatants,
    combatLog: appendLog(state, 'ROUND', `=== Round ${nextRound} Started (All APs replenished) ===`, nextRound)
  };

  return {
    advancedTo: 'next_round',
    round: nextRound,
    step: 2,
    activeCombatantId: nextState.activeCombatantId,
    summary,
    state: nextState
  };
}
