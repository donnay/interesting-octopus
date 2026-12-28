import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ADVENTURE_HANDOFF_STORAGE_KEY } from '../data/adventuresCatalog';
import { trackEvent } from '../utils/analytics';
import { formatCombatLogRedditMarkdown } from '../utils/redditMarkdown';
import { recordDiceRoll } from '../services/rollLogService';
import MathAuditPanel from './MathAuditPanel';
import EquipmentArtLightbox from './shop/EquipmentArtLightbox';
import { resolveEquipmentArtForRecord, PROVENANCE } from '../utils/equipmentArt';
import {
  Shield,
  Crosshair,
  Zap,
  Users,
  Dices,
  Sun,
  Moon,
  Plus,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  HeartPulse,
  Sparkles,
  BookOpen,
  Copy,
  Check,
  Play,
  SkipForward,
  FastForward,
  Eye,
  Footprints,
  Swords,
  Sliders,
  Activity,
  Terminal,
  Flag,
  Info,
  X,
  UserPlus,
  Award,
  Bot
} from 'lucide-react';
import {
  ALERTNESS_STATES,
  ARMORS,
  MELEE_MANEUVERS,
  RACES,
  SEGMENT_LABELS,
  buildPrimaryAttackMathAudit,
  buildSurpriseMathAudit,
  STANCES,
  TERRAIN_CLASSES,
  WEAPONS,
  calcTable3_1,
  calcTable3_2,
  calcTable3_3,
  createPresetEncounter,
  getActiveLoreGuardrails,
  getWoundStats,
  resolveRandomHitSegment,
  spawnCombatant,
  type AlertnessKey,
  type ArmorId,
  type CanonicalSpeciesName,
  type CombatLogEntry,
  type CombatStep,
  type Combatant,
  type EncounterState,
  type Faction,
  type InitiativeRollEntry,
  type MeleeManeuverId,
  type ProcedureTier,
  type SegmentKey,
  type StanceKey,
  type SurpriseRollEntry,
  type WeaponId,
  type WeaponSpec
} from '../../../mcp-combat/src/engine/index.js';

interface HitOutcomeState {
  isHit: boolean;
  roll: number;
  netToHit: number;
  marginUnder: number;
  isPlacedShot?: boolean;
  struckSegmentKey?: SegmentKey;
  randomDetails?: {
    locD100: number;
    sideD10: number;
    faceD10: number;
    side: 'Left' | 'Right';
    facing: 'Front' | 'Back';
  } | null;
  weapon?: WeaponSpec;
  isMelee?: boolean;
}

interface DamageOutcomeState {
  rawDamage: number;
  tableParts: Array<{ col: number | string; dmg: number }>;
  armorAbsorbed: number;
  prismReflected: boolean;
  netDamage: number;
  struckSegmentKey: SegmentKey;
  prevTaken: number;
  newTaken: number;
  maxDP: number;
  pctDamage: number;
  disabled: boolean;
  severe: boolean;
  organRisk: boolean;
  stunned: boolean;
}

const rollD100 = () => Math.floor(Math.random() * 100) + 1;
const rollD10 = () => Math.floor(Math.random() * 10) + 1;

interface AdventureHandoffPayload {
  active?: boolean;
  teamName?: string;
  adventureTitle?: string;
  sceneTitle?: string;
  encounterState: EncounterState;
  defaultAttackerId?: string;
  defaultTargetId?: string;
  narration?: {
    title: string;
    text: string;
    coachTip: string;
  };
}

function readUrlPresetRequest(): {
  preset: 'carakuss' | 'andromedian' | null;
  procedure: ProcedureTier | null;
} {
  if (typeof window === 'undefined') return { preset: null, procedure: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const rawPreset = (params.get('preset') || '').toLowerCase();
    const preset =
      rawPreset === 'carakuss'
        ? 'carakuss'
        : rawPreset === 'andromedian'
          ? 'andromedian'
          : null;
    const rawProc = Number(params.get('procedure'));
    const procedure: ProcedureTier | null =
      rawProc === 1 || rawProc === 2 || rawProc === 3 ? rawProc : null;
    return { preset, procedure };
  } catch {
    return { preset: null, procedure: null };
  }
}

function readAdventureHandoff(): AdventureHandoffPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const { preset } = readUrlPresetRequest();
    if (preset) return null;
    const raw = window.sessionStorage?.getItem(ADVENTURE_HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdventureHandoffPayload;
    if (!parsed?.encounterState?.combatants?.length) return null;
    const fromAdventure = new URLSearchParams(window.location.search).get('from') === 'adventure';
    if (parsed.active || fromAdventure) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function CombatWizard() {
  const [urlPresetRequest] = useState(() => readUrlPresetRequest());
  const [adventureHandoff] = useState<AdventureHandoffPayload | null>(() =>
    readAdventureHandoff()
  );

  // Theme & Engine Configuration
  const [darkMode, setDarkMode] = useState(true);
  const [procedure, setProcedure] = useState<ProcedureTier>(
    () => urlPresetRequest.procedure || adventureHandoff?.encounterState?.procedure || 2
  );
  const [diceMode, setDiceMode] = useState<'engine' | 'tabletop'>('engine');
  const [showBailoutMenu, setShowBailoutMenu] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [previewGearArt, setPreviewGearArt] = useState<{ item: any; art: any } | null>(null);
  const [showMathDrawer, setShowMathDrawer] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Encounter State
  const initialPresetKey: 'carakuss' | 'andromedian' | 'adventure' =
    urlPresetRequest.preset || (adventureHandoff ? 'adventure' : 'carakuss');
  const [presetKey, setPresetKey] = useState<'carakuss' | 'andromedian' | 'adventure'>(
    initialPresetKey
  );
  const [encounter, setEncounter] = useState<EncounterState>(() =>
    adventureHandoff && !urlPresetRequest.preset
      ? structuredClone(adventureHandoff.encounterState)
      : createPresetEncounter(
          urlPresetRequest.preset === 'andromedian' ? 'andromedian' : 'carakuss',
          urlPresetRequest.procedure || 2
        )
  );
  const [round, setRound] = useState<number>(1);
  const encounterCompletedRef = useRef(false);
  const [step, setStep] = useState<CombatStep>(() =>
    adventureHandoff && !urlPresetRequest.preset
      ? adventureHandoff.encounterState.step
      : urlPresetRequest.preset === 'andromedian'
        ? 2
        : 1
  );

  // Combat Selection & Step Resolution State
  const [attackerId, setAttackerId] = useState<string>(() => {
    if (adventureHandoff && !urlPresetRequest.preset) {
      return adventureHandoff.defaultAttackerId || 'vaughn';
    }
    return urlPresetRequest.preset === 'andromedian' ? 'enforcer1' : 'vaughn';
  });
  const [targetId, setTargetId] = useState<string>(() => {
    if (adventureHandoff && !urlPresetRequest.preset) {
      return adventureHandoff.defaultTargetId || 'nixole';
    }
    return 'nixole';
  });
  const [expandedAnatomyId, setExpandedAnatomyId] = useState<string | null>(() => {
    if (adventureHandoff && !urlPresetRequest.preset) {
      return adventureHandoff.defaultTargetId || 'nixole';
    }
    return 'nixole';
  });
  const [surpriseWinnerId, setSurpriseWinnerId] = useState<string | null>(null);
  const [surpriseResults, setSurpriseResults] = useState<SurpriseRollEntry[] | null>(null);
  const [initiativeOrder, setInitiativeOrder] = useState<string[]>([]);
  const [initiativeRolls, setInitiativeRolls] = useState<InitiativeRollEntry[] | null>(null);

  // Step 3–5 Tactical Action State
  const [selectedManeuver, setSelectedManeuver] = useState<MeleeManeuverId>('none');
  const [silentMove, setSilentMove] = useState(false);
  const [aimedSegment, setAimedSegment] = useState<SegmentKey>('rightArm');
  const [hitOutcome, setHitOutcome] = useState<HitOutcomeState | null>(null);
  const [damageOutcome, setDamageOutcome] = useState<DamageOutcomeState | null>(null);

  // Physical Tabletop Dice Inputs
  const [manualRolls, setManualRolls] = useState<{
    surpriseMap: Record<string, string>;
    initMap: Record<string, string>;
    hitD100: string;
    locD100: string;
    sideD10: string;
    faceD10: string;
  }>({
    surpriseMap: {},
    initMap: {},
    hitD100: '35',
    locD100: '42',
    sideD10: '8',
    faceD10: '2'
  });

  // GM Storyteller Feed & Chronological Combat Log
  const [narration, setNarration] = useState(() =>
    adventureHandoff?.narration || {
      title: 'Scene Framing — Read Aloud to Your Table',
      text: 'Cold pre-dawn mist clings to the Carakuss clearing at 8°C as the planet’s three red moons sink behind the canopy. Nixole keeps watch beside the dying camp thermal-unit while K’tchk sleeps nearby—unaware that 5.5 meters away in the brush, Vaughn is raising a Fusion Rifle to her shoulder.',
      coachTip:
        'Start Round 1 with Step 1 (Surprise) to see if Vaughn gets the drop on Nixole—or switch Complexity above to dial between Space Opera and full Hardcore Simulation!'
    }
  );

  const [combatLog, setCombatLog] = useState<CombatLogEntry[]>(() =>
    adventureHandoff?.encounterState?.combatLog || [
      {
        id: 'init-1',
        round: 1,
        tag: 'SCENE',
        text: 'Encounter loaded: Carakuss Dawn Ambush (Range: 5.5m, Terrain Class 3).'
      }
    ]
  );

  // Clear one-shot active flag after initial consumption so later manual visits start normally
  useEffect(() => {
    if (adventureHandoff?.active && typeof window !== 'undefined') {
      try {
        window.sessionStorage?.setItem(
          ADVENTURE_HANDOFF_STORAGE_KEY,
          JSON.stringify({ ...adventureHandoff, active: false })
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [adventureHandoff]);

  // Add Combatant Modal Form State
  const [newNpc, setNewNpc] = useState<{
    name: string;
    faction: Faction;
    race: CanonicalSpeciesName;
    weaponId: WeaponId;
    armorId: ArmorId;
    alertness: AlertnessKey;
  }>({
    name: 'Syndicate Enforcer',
    faction: 'hostile',
    race: 'Krane',
    weaponId: 'autolaser',
    armorId: 'armoredVest',
    alertness: 'Combat'
  });

  // Derived Active Combatants
  const combatants = encounter.combatants;

  useEffect(() => {
    if (encounterCompletedRef.current || combatants.length === 0) return;
    if (step < 2 && round === 1 && !damageOutcome && !hitOutcome) return;
    const party = combatants.filter((c) => c.faction === 'party');
    const hostiles = combatants.filter((c) => c.faction !== 'party');
    if (party.length === 0 || hostiles.length === 0) return;
    const allPartyDown = party.every((c) => !c.awake);
    const allHostilesDown = hostiles.every((c) => !c.awake);
    if (allPartyDown || allHostilesDown) {
      encounterCompletedRef.current = true;
      trackEvent('combat_encounter_complete', {
        engine_module: 'combat',
        preset: presetKey,
        procedure_level: procedure,
        rounds_played: round,
        outcome: allHostilesDown ? 'party_victory' : 'party_defeat'
      });
    }
  }, [combatants, presetKey, procedure, round, step, damageOutcome, hitOutcome]);
  const attacker = useMemo(
    () => combatants.find((c) => c.id === attackerId) || combatants[0],
    [combatants, attackerId]
  );
  const target = useMemo(
    () =>
      combatants.find((c) => c.id === targetId && c.id !== attacker?.id) ||
      combatants.find((c) => c.id !== attacker?.id) ||
      combatants[0],
    [combatants, targetId, attacker]
  );

  // Ensure aimedSegment exists on current target
  const validAimedSegment: SegmentKey = target?.segments[aimedSegment]
    ? aimedSegment
    : ((Object.keys(target?.segments || { upperTorso: true })[0] as SegmentKey) || 'upperTorso');

  const pushLog = (tag: string, text: string, customRound = round) => {
    setCombatLog((prev) => [
      { id: `${Date.now()}-${Math.random()}`, round: customRound, tag, text },
      ...prev
    ]);
  };

  // Load or Reset Encounter
  const loadEncounterPreset = (key: 'carakuss' | 'andromedian' | 'adventure') => {
    encounterCompletedRef.current = false;
    if (key === 'adventure' && adventureHandoff) {
      const fresh = structuredClone(adventureHandoff.encounterState);
      setPresetKey('adventure');
      setEncounter(fresh);
      setProcedure(fresh.procedure);
      setRound(1);
      setStep(fresh.step);
      const firstHostile = fresh.combatants.find((c) => c.faction === 'hostile') || fresh.combatants[0];
      const firstParty = fresh.combatants.find((c) => c.faction === 'party') || fresh.combatants[0];
      setAttackerId(adventureHandoff.defaultAttackerId || firstParty.id);
      setTargetId(adventureHandoff.defaultTargetId || firstHostile.id);
      setExpandedAnatomyId(adventureHandoff.defaultTargetId || firstHostile.id);
      setSurpriseWinnerId(null);
      setSurpriseResults(null);
      setInitiativeOrder([]);
      setInitiativeRolls(null);
      setHitOutcome(null);
      setDamageOutcome(null);
      setSelectedManeuver('none');
      if (adventureHandoff.narration) setNarration(adventureHandoff.narration);
      setCombatLog(fresh.combatLog || []);
      return;
    }

    const safePreset = key === 'andromedian' ? 'andromedian' : 'carakuss';
    trackEvent('combat_preset_load', {
      engine_module: 'combat',
      preset: safePreset,
      procedure_level: procedure
    });
    const fresh = createPresetEncounter(safePreset, procedure);
    setPresetKey(safePreset);
    setEncounter(fresh);
    setRound(1);
    const startStep: CombatStep = fresh.inMediaRes ? 2 : 1;
    setStep(startStep);
    const firstHostile = fresh.combatants.find((c) => c.faction === 'hostile') || fresh.combatants[0];
    const firstParty = fresh.combatants.find((c) => c.faction === 'party') || fresh.combatants[1];
    setAttackerId(firstHostile.id);
    setTargetId(firstParty.id);
    setExpandedAnatomyId(firstParty.id);
    setSurpriseWinnerId(null);
    setSurpriseResults(null);
    setInitiativeOrder([]);
    setInitiativeRolls(null);
    setHitOutcome(null);
    setDamageOutcome(null);
    setSelectedManeuver('none');
    setAimedSegment(firstParty.segments.rightArm ? 'rightArm' : 'upperTorso');

    if (safePreset === 'andromedian') {
      setNarration({
        title: 'In Media Res — Docking Bay 7 Skirmish!',
        text: 'Warning klaxons wail across Minarus Docking Bay 7! Smuggler crates provide scattered cover 12 meters from the ramp of the Andromedian Rose as a Syndicate patrol and a floating 12cm Sphere Sentry lock bio-sensors onto your squad.',
        coachTip:
          'Because this scene starts In Media Res with weapons drawn, Step 1 (Surprise) is skipped automatically—roll Step 2 (Primary Attack) to seize initiative!'
      });
      setCombatLog([
        {
          id: `load-${Date.now()}`,
          round: 1,
          tag: 'SCENE',
          text: 'Loaded: The Andromedian Rose — Docking Bay 7 (In Media Res, Range 12m).'
        }
      ]);
    } else {
      setNarration({
        title: 'Scene Framing — Carakuss Dawn Ambush',
        text: 'Cold pre-dawn mist clings to the Carakuss clearing at 8°C as the planet’s three red moons sink behind the canopy. Nixole keeps watch beside the camp perimeter while K’tchk sleeps—unaware that 5.5 meters away, Vaughn has levelled a Fusion Rifle.',
        coachTip:
          'Click "Roll Surprise Check" (or load the canonical rulebook dice: Vaughn 21, Nixole 46) to resolve Round 1 ambush!'
      });
      setCombatLog([
        {
          id: `load-${Date.now()}`,
          round: 1,
          tag: 'SCENE',
          text: 'Loaded: Carakuss Dawn Ambush (Range 5.5m, Terrain Class 3).'
        }
      ]);
    }
  };

  // ==========================================================================
  // LIVE TO-HIT & ADVERSITY MATH ENGINE (SHARED TABLES)
  // ==========================================================================
  const toHitMath = useMemo(() => {
    if (!attacker || !target) return null;
    const weapon = WEAPONS[attacker.weaponId] || WEAPONS.autolaser;
    const isMelee = selectedManeuver !== 'none' || weapon.type === 'melee';
    const baseSkill = isMelee
      ? attacker.stats.BRAWL
      : Math.round((attacker.stats.AIM + weapon.wepDif) / 2);

    if (procedure === 1) {
      return {
        isMelee,
        weapon,
        marksmanship: baseSkill,
        baseToHit: baseSkill,
        adversityMod: 0,
        percentAgainst: 0,
        netToHit: Math.min(98, Math.max(5, baseSkill)),
        breakdown: [
          `Procedure 1 (Space Opera): Direct roll ≤ ${isMelee ? 'Brawlmanship' : 'Marksmanship'} (${baseSkill}%)`
        ]
      };
    }

    const effectiveRange = isMelee ? 1.5 : encounter.rangeM;
    const table31ToHit = isMelee ? baseSkill : calcTable3_1(baseSkill, effectiveRange);

    if (procedure === 2) {
      return {
        isMelee,
        weapon,
        marksmanship: baseSkill,
        baseToHit: table31ToHit,
        adversityMod: 0,
        percentAgainst: 0,
        netToHit: table31ToHit,
        breakdown: [
          `Marksmanship = Avg(AIM ${attacker.stats.AIM}, WEP DIF ${weapon.wepDif}) = ${baseSkill}%`,
          `Table #3.1 (${baseSkill}% @ ${effectiveRange}m) = ${table31ToHit}% Base To-Hit`
        ]
      };
    }

    const attAlertMod = ALERTNESS_STATES[attacker.alertness]?.forMod ?? 0;
    const attWoundPenalty = getWoundStats(attacker).penalty;
    const attStanceMod = STANCES[attacker.stance]?.marksmanMod ?? 4;
    const tgtStanceMod = STANCES[target.stance]?.targetMod ?? 0;
    const tgtRaceProfile = RACES[target.race]?.profileMod ?? 3;

    const raceShift = RACES[attacker.race]?.terrainClassShift ?? 0;
    const baseTerrainIndex = TERRAIN_CLASSES.findIndex((t) => t.cls === encounter.terrainClass);
    const shiftedCls = Math.max(0, Math.min(9, encounter.terrainClass + raceShift));
    const shiftedTerrainObj =
      TERRAIN_CLASSES.reduce((prev, curr) =>
        Math.abs(curr.cls - shiftedCls) < Math.abs(prev.cls - shiftedCls) ? curr : prev
      ) || TERRAIN_CLASSES[baseTerrainIndex >= 0 ? baseTerrainIndex : 0];

    const terrainMod = isMelee ? 0 : shiftedTerrainObj.mod;
    const adversityMod =
      attAlertMod + attWoundPenalty + attStanceMod + tgtStanceMod + tgtRaceProfile + terrainMod;
    const percentAgainst = isMelee
      ? Math.round(adversityMod * 0.5)
      : calcTable3_2(adversityMod, effectiveRange);
    const netToHit = Math.min(98, Math.max(2, table31ToHit - percentAgainst));

    return {
      isMelee,
      weapon,
      marksmanship: baseSkill,
      baseToHit: table31ToHit,
      adversityMod,
      percentAgainst,
      netToHit,
      breakdown: [
        `Marksmanship = Avg(AIM ${attacker.stats.AIM}, WEP DIF ${weapon.wepDif}) = ${baseSkill}%`,
        `Table #3.1 (${baseSkill}% @ ${effectiveRange}m) = +${table31ToHit}% Base To-Hit`,
        `Adversity Sum = Alertness(${attAlertMod}) + Stance(${attStanceMod}) + Target Cover(${tgtStanceMod}) + Profile(${tgtRaceProfile}) + Terrain[Cls ${shiftedCls}](${terrainMod}) + Wounds(${attWoundPenalty}) = ${adversityMod}`,
        `Table #3.2 (Adversity ${adversityMod} @ ${effectiveRange}m) = -${percentAgainst}% Against`,
        `Net Percent To-Hit = ${table31ToHit}% - ${percentAgainst}% = ${netToHit}%`
      ]
    };
  }, [attacker, target, procedure, encounter.rangeM, encounter.terrainClass, selectedManeuver]);

  // ==========================================================================
  // STEP 1: RESOLVE SURPRISE
  // ==========================================================================
  const handleResolveSurprise = (useCanonicalExample = false) => {
    trackEvent('combat_surprise_resolve', {
      engine_module: 'combat',
      preset: presetKey,
      procedure_level: procedure,
      roll_mode: useCanonicalExample ? 'rulebook_benchmark' : diceMode
    });
    const entries: SurpriseRollEntry[] = [];
    const updatedCombatants = combatants.map((c) => {
      const isSleeping = c.alertness === 'Sleeping' && !c.awake;
      if (isSleeping && procedure < 3) {
        entries.push({
          id: c.id,
          name: c.name,
          faction: c.faction,
          threshold: 0,
          roll: null,
          margin: -999,
          note: 'Asleep (Activate Procedure 3 for sleeping wake checks)'
        });
        return c;
      }

      const acAgainst = ALERTNESS_STATES[c.alertness]?.againstMod ?? 25;
      const threshold =
        procedure === 1 ? c.stats.PR : Math.round((c.stats.PR + acAgainst) / 2);

      let roll = rollD100();
      if (useCanonicalExample) {
        if (c.id === 'vaughn') roll = 21;
        else if (c.id === 'nixole') roll = 46;
        else if (c.id === 'ktchk') roll = 38;
      } else if (diceMode === 'tabletop' && manualRolls.surpriseMap[c.id]) {
        const parsed = parseInt(manualRolls.surpriseMap[c.id], 10);
        if (!Number.isNaN(parsed)) roll = Math.min(100, Math.max(1, parsed));
      }

      const margin = threshold - roll;
      let wokeUp = c.awake;
      let note =
        margin >= 0
          ? `${margin} under (${roll} ≤ ${threshold})`
          : `Missed by ${Math.abs(margin)} (${roll} > ${threshold})`;

      if (isSleeping && procedure === 3) {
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
        alertness: isSleeping && wokeUp ? ('Alert' as AlertnessKey) : c.alertness
      };
    });

    const eligible = entries.filter(
      (e) => e.roll !== null && !e.wasSleeping && (e.rawMargin ?? -1) >= 0
    );
    eligible.sort((a, b) => (b.rawMargin ?? 0) - (a.rawMargin ?? 0));
    const winner = eligible[0] || null;

    entries.forEach((entry) => {
      if (entry.roll !== null) {
        recordDiceRoll({
          characterName: entry.name,
          source: 'combat',
          notation: '1:100sd',
          count: 1,
          sides: 100,
          rolls: [entry.roll],
          sum: entry.roll,
          label: `Surprise Check (R${round})`,
          target: entry.threshold,
          passed: entry.roll <= entry.threshold,
          margin: entry.rawMargin ?? entry.threshold - entry.roll,
          outcomeLabel:
            winner && winner.id === entry.id
              ? 'SURPRISE WON'
              : entry.roll <= entry.threshold
                ? 'PASS'
                : 'FAIL'
        });
      }
    });

    setEncounter((prev) => ({
      ...prev,
      combatants: winner
        ? updatedCombatants.map((c) => ({ ...c, lockedOut: c.id !== winner.id }))
        : updatedCombatants
    }));
    setSurpriseResults(entries);

    if (winner) {
      setSurpriseWinnerId(winner.id);
      setAttackerId(winner.id);
      const opp =
        updatedCombatants.find((c) => c.faction !== winner.faction && c.awake) ||
        updatedCombatants[0];
      if (opp) {
        setTargetId(opp.id);
        setExpandedAnatomyId(opp.id);
      }
      setNarration({
        title: `Surprise Won by ${winner.name}!`,
        text: `${winner.name} gets the drop on the opposition (rolling ${winner.roll} against a ${winner.threshold}% threshold—${winner.rawMargin} points under)! Before anyone else can bring a weapon to bear, ${winner.name} claims the sole attack of Round 1.`,
        coachTip:
          'Canonical Rule: Winning Surprise grants the ONE and ONLY attack in Round 1! Click Step 2 (Primary Attack) to establish next round’s momentum or jump straight to Step 3 to take the ambush shot.'
      });
      pushLog(
        'SURPRISE',
        `${winner.name} wins Surprise (${winner.roll} vs ${winner.threshold}%, ${winner.rawMargin} under) — sole attack in Round 1!`
      );
    } else {
      setSurpriseWinnerId(null);
      setNarration({
        title: 'No One Achieves Surprise — Mutual Contact!',
        text: 'Boot-scuffs and shifting foliage give everyone away at the same instant! Eyes lock across the engagement zone as weapons snap up on both sides.',
        coachTip: 'Proceed to Step 2 (Primary Attack) to roll 1:100sd initiative order for Round 1.'
      });
      pushLog('SURPRISE', 'Mutual contact — neither side achieved Surprise.');
    }
  };

  // ==========================================================================
  // STEP 2: PRIMARY ATTACK (INITIATIVE & +30 MARGIN RULE)
  // ==========================================================================
  const handleRollPrimaryAttack = (useCanonicalExample = false) => {
    trackEvent('combat_primary_attack_roll', {
      engine_module: 'combat',
      preset: presetKey,
      procedure_level: procedure,
      round,
      roll_mode: useCanonicalExample ? 'canonical' : diceMode
    });
    const activeList = combatants.filter((c) => c.awake);
    const rolled: InitiativeRollEntry[] = activeList.map((c) => {
      let roll = rollD100();
      if (useCanonicalExample) {
        if (c.id === 'vaughn') roll = 41;
        else if (c.id === 'nixole') roll = 68;
        else if (c.id === 'ktchk') roll = 74;
      } else if (diceMode === 'tabletop' && manualRolls.initMap[c.id]) {
        const parsed = parseInt(manualRolls.initMap[c.id], 10);
        if (!Number.isNaN(parsed)) roll = Math.min(100, Math.max(1, parsed));
      }
      return { id: c.id, name: c.name, faction: c.faction, roll };
    });

    rolled.sort((a, b) => b.roll - a.roll);
    const topRoll = rolled[0]?.roll ?? 50;

    rolled.forEach((r, idx) => {
      recordDiceRoll({
        characterName: r.name,
        source: 'combat',
        notation: '1:100sd',
        count: 1,
        sides: 100,
        rolls: [r.roll],
        sum: r.roll,
        label: `Primary Attack Initiative (R${round})`,
        outcomeLabel: idx === 0 ? 'INIT #1' : `INIT #${idx + 1}`
      });
    });

    const updatedCombatants = combatants.map((c) => {
      const rObj = rolled.find((r) => r.id === c.id);
      if (!rObj) return { ...c, lockedOut: true };

      if (round === 1 && surpriseWinnerId) {
        return { ...c, lockedOut: c.id !== surpriseWinnerId };
      }

      const bestOpponent = rolled.find((r) => r.faction !== c.faction);
      const lockedByMargin =
        procedure === 3 && bestOpponent && bestOpponent.roll - rObj.roll > 30;

      return { ...c, lockedOut: Boolean(lockedByMargin) };
    });

    setEncounter((prev) => ({ ...prev, combatants: updatedCombatants }));
    setInitiativeRolls(rolled);

    const turnIds =
      round === 1 && surpriseWinnerId
        ? [surpriseWinnerId]
        : rolled
            .filter((r) => !updatedCombatants.find((u) => u.id === r.id)?.lockedOut)
            .map((r) => r.id);

    setInitiativeOrder(turnIds);
    if (turnIds[0]) {
      setAttackerId(turnIds[0]);
      const nextAttacker = updatedCombatants.find((c) => c.id === turnIds[0]);
      const defaultTarget = updatedCombatants.find((c) => c.faction !== nextAttacker?.faction);
      if (defaultTarget) {
        setTargetId(defaultTarget.id);
        setExpandedAnatomyId(defaultTarget.id);
      }
    }

    const lockedNames = updatedCombatants
      .filter((c) => c.awake && c.lockedOut && !(round === 1 && surpriseWinnerId))
      .map((c) => c.name);

    const summaryStr = rolled.map((r) => `${r.name}: ${r.roll}`).join(' • ');
    pushLog(
      'INITIATIVE',
      `Primary Attack rolls — ${summaryStr}.${
        round === 1 && surpriseWinnerId
          ? ` (Surprise active: only ${combatants.find((c) => c.id === surpriseWinnerId)?.name} acts in Round 1!)`
          : lockedNames.length > 0
          ? ` (+30 Margin Lockout: ${lockedNames.join(', ')} pinned!)`
          : ''
      }`
    );

    setNarration({
      title:
        round === 1 && surpriseWinnerId
          ? `Round 1 Ambush Window — ${combatants.find((c) => c.id === surpriseWinnerId)?.name} Acts Alone!`
          : `Primary Attack Set — ${rolled[0]?.name} Seizes Momentum (${topRoll})!`,
      text:
        round === 1 && surpriseWinnerId
          ? `Even though Primary Attack rolls (${summaryStr}) favour ${rolled[0]?.name} for Round 2, ${combatants.find((c) => c.id === surpriseWinnerId)?.name}'s Surprise holds Round 1 hostage for one decisive strike!`
          : lockedNames.length > 0
          ? `${rolled[0]?.name}'s lightning reflex roll (${topRoll}) beats ${lockedNames.join(', ')} by over 30 points—completely freezing them before they can return fire this round!`
          : `Initiative order locked (${summaryStr}). ${rolled[0]?.name} acts first as weapons track across the field!`,
      coachTip:
        'Proceed to Step 3 (Action & APs) to spend Agility Points on movement, cover, or firing!'
    });
  };

  // ==========================================================================
  // STEP 3: MOVEMENT, COVER & RELOAD AP SPENDING
  // ==========================================================================
  const spendAttackerAP = (
    cost: number,
    actionLabel: string,
    updater?: { newRange?: number; patchCombatant?: (c: Combatant) => Combatant }
  ): boolean => {
    if (!attacker) return false;
    const effectiveCost = procedure === 1 ? 0 : cost;
    if (procedure > 1 && attacker.ap < effectiveCost) {
      setNarration({
        title: `Insufficient Agility Points (${attacker.ap} AP left)`,
        text: `${attacker.name} is pushed to their physical limit this round and lacks the ${effectiveCost} Agility Points needed for "${actionLabel}".`,
        coachTip:
          'Choose a lighter action, fire from current position, or pass turn to the next combatant!'
      });
      return false;
    }

    setEncounter((prev) => {
      const nextRange = updater?.newRange ?? prev.rangeM;
      return {
        ...prev,
        rangeM: nextRange,
        combatants: prev.combatants.map((c) => {
          if (c.id !== attacker.id) return c;
          const patched = updater?.patchCombatant ? updater.patchCombatant(c) : c;
          return { ...patched, ap: Math.max(0, patched.ap - effectiveCost) };
        })
      };
    });

    pushLog(
      'ACTION',
      `${attacker.name}: ${actionLabel}${procedure > 1 ? ` (-${effectiveCost} AP)` : ''}.`
    );
    return true;
  };

  const handleMoveRange = (
    deltaMeters: number,
    baseCost: number,
    silentCost: number,
    moveName: string
  ) => {
    const cost = procedure === 3 && silentMove ? silentCost : baseCost;
    const newRange = Math.max(1, Number((encounter.rangeM + deltaMeters).toFixed(1)));
    const ok = spendAttackerAP(
      cost,
      `${silentMove && procedure === 3 ? 'Silent ' : ''}${moveName} (${encounter.rangeM}m → ${newRange}m)`,
      { newRange }
    );
    if (ok) {
      trackEvent('combat_action_move', {
        engine_module: 'combat',
        preset: presetKey,
        procedure_level: procedure,
        silent: Boolean(procedure === 3 && silentMove)
      });
    }
  };

  const handleReloadWeapon = () => {
    const wep = WEAPONS[attacker.weaponId];
    const cost = procedure === 3 && silentMove ? 17 : 11;
    const ok = spendAttackerAP(cost, `Reloaded ${wep.name} (${wep.maxAmmo} shots)`, {
      patchCombatant: (c) => ({ ...c, ammo: wep.maxAmmo })
    });
    if (ok) {
      trackEvent('combat_reload', {
        engine_module: 'combat',
        preset: presetKey,
        procedure_level: procedure
      });
    }
  };

  // ==========================================================================
  // STEP 4: EXECUTE PERCENT TO HIT & HIT LOCATION (PLACED VS RANDOM)
  // ==========================================================================
  const handleRollToHit = () => {
    if (!attacker || !target || !toHitMath) return;
    const { weapon, netToHit, isMelee } = toHitMath;

    if (!isMelee && attacker.ammo <= 0) {
      setNarration({
        title: `Empty Clip / Depleted Batt!`,
        text: `${attacker.name} squeezes the trigger of the ${weapon.name}, only to get a dry status click—0 shots remaining!`,
        coachTip:
          'Return to Step 3 to spend 11 AP changing a battery/clip (Table #3.5.3), or switch to a melee maneuver!'
      });
      return;
    }

    const apNeeded =
      procedure === 1 ? 0 : isMelee ? MELEE_MANEUVERS[selectedManeuver]?.ap || 4 : weapon.apCost;
    if (procedure > 1 && attacker.ap < apNeeded) {
      setNarration({
        title: `Out of Agility Points (${attacker.ap} AP remaining)`,
        text: `${attacker.name} doesn't have the ${apNeeded} AP required to execute this attack this round.`,
        coachTip: 'Advance to the next combatant or start a fresh round to replenish APs!'
      });
      return;
    }

    setEncounter((prev) => ({
      ...prev,
      combatants: prev.combatants.map((c) =>
        c.id === attacker.id
          ? {
              ...c,
              ap: Math.max(0, c.ap - apNeeded),
              ammo: isMelee ? c.ammo : Math.max(0, c.ammo - 1),
              alertness: 'Combat'
            }
          : c
      )
    }));
    trackEvent('combat_attack_resolve', {
      engine_module: 'combat',
      preset: presetKey,
      procedure_level: procedure,
      weapon_type: isMelee ? 'melee' : weapon.type
    });

    let roll = rollD100();
    if (diceMode === 'tabletop') {
      const rawRoll = manualRolls.hitD100?.trim();
      if (rawRoll) {
        const parsed = parseInt(rawRoll, 10);
        if (!Number.isNaN(parsed)) roll = Math.min(100, Math.max(1, parsed));
      }
    }

    const marginUnder = netToHit - roll;
    const isHit = roll <= netToHit;
    setDamageOutcome(null);

    if (!isHit) {
      const nearMiss = Math.abs(marginUnder) <= 10;
      const missObj: HitOutcomeState = {
        isHit: false,
        roll,
        netToHit,
        marginUnder
      };
      setHitOutcome(missObj);

      recordDiceRoll({
        characterName: attacker.name,
        source: 'combat',
        notation: '1:100sd',
        count: 1,
        sides: 100,
        rolls: [roll],
        sum: roll,
        label: `${weapon.name} → ${target.name}`,
        target: netToHit,
        passed: false,
        margin: marginUnder,
        outcomeLabel: 'MISS'
      });

      const missSensory = nearMiss
        ? `${attacker.name} unleashes ${weapon.sensory}, scorching the cover centimetres from ${target.name}'s ${SEGMENT_LABELS[validAimedSegment]} and filling the air with the tang of ${weapon.smell}!`
        : `${attacker.name}'s ${weapon.name} discharges wide as ${target.name} shifts profile—${weapon.sensory} streaks harmlessly past into the backdrop.`;

      setNarration({
        title: nearMiss
          ? `Hair's-Breadth Miss! (${roll} vs ${netToHit}%)`
          : `Shot Goes Wide (${roll} vs ${netToHit}%)`,
        text: missSensory,
        coachTip:
          attacker.ap - apNeeded >= apNeeded && procedure > 1
            ? `${attacker.name} still has ${attacker.ap - apNeeded} AP left! In Genesis, you can fire a second shot right now (like Vaughn's second shot roll of 97 in the rulebook!) or pass the turn.`
            : 'Describe how the miss changes the environment (sparks, smoke, falling leaves) and advance to the next turn!'
      });
      pushLog(
        'MISS',
        `${attacker.name} → ${target.name} with ${weapon.name}: Rolled ${roll} vs ${netToHit}% (Missed by ${Math.abs(marginUnder)}).`
      );
      return;
    }

    // HIT! Canonical rule: sightless Wrist Laser NEVER qualifies for Placed Shots!
    const isPlacedShot = !weapon.sightless && (procedure === 1 || marginUnder > 20);

    let struckSegmentKey: SegmentKey = validAimedSegment;
    let randomDetails: HitOutcomeState['randomDetails'] = null;

    if (!isPlacedShot) {
      let locD100 = rollD100();
      let sideD10 = rollD10();
      let faceD10 = rollD10();
      if (diceMode === 'tabletop') {
        locD100 = Math.min(100, Math.max(1, parseInt(manualRolls.locD100, 10) || locD100));
        sideD10 = Math.min(10, Math.max(1, parseInt(manualRolls.sideD10, 10) || sideD10));
        faceD10 = Math.min(10, Math.max(1, parseInt(manualRolls.faceD10, 10) || faceD10));
      }
      const resolved = resolveRandomHitSegment(target, locD100, sideD10, faceD10);
      struckSegmentKey = resolved.key;
      randomDetails = {
        locD100,
        sideD10,
        faceD10,
        side: resolved.side,
        facing: resolved.facing
      };
    }

    const outcome: HitOutcomeState = {
      isHit: true,
      roll,
      netToHit,
      marginUnder,
      isPlacedShot,
      struckSegmentKey,
      randomDetails,
      weapon,
      isMelee
    };
    setHitOutcome(outcome);
    setExpandedAnatomyId(target.id);

    recordDiceRoll({
      characterName: attacker.name,
      source: 'combat',
      notation: '1:100sd',
      count: 1,
      sides: 100,
      rolls: [roll],
      sum: roll,
      label: `${weapon.name} → ${target.name} (${SEGMENT_LABELS[struckSegmentKey]})`,
      target: netToHit,
      passed: true,
      margin: marginUnder,
      outcomeLabel: isPlacedShot ? 'PLACED HIT' : 'HIT'
    });

    setNarration({
      title: isPlacedShot
        ? `DIRECT PLACED HIT! (${roll} vs ${netToHit}% — ${marginUnder} Under!)`
        : `RANDOM HIT! (${roll} vs ${netToHit}% — ${marginUnder} Under)`,
      text: isPlacedShot
        ? `Dead-on marksmanship! Rolling ${marginUnder} points below ${netToHit}%, ${attacker.name} places ${weapon.sensory} squarely into ${target.name}'s ${SEGMENT_LABELS[struckSegmentKey]}!`
        : `${attacker.name} connects (${marginUnder} under ${netToHit}%${
            weapon.sightless ? ', sightless Wrist Laser' : ', ≤20 margin'
          }), triggering Table #3.3.3 Random Hit (${randomDetails?.locD100}, ${randomDetails?.side}/${
            randomDetails?.facing
          })—striking ${target.name}'s ${SEGMENT_LABELS[struckSegmentKey]}!`,
      coachTip:
        'Click Step 5 (Damage & Trauma) below to cross-reference Table #3.3 Tissue Damage and apply segment trauma!'
    });

    pushLog(
      'HIT',
      `${attacker.name} HITS ${target.name}'s ${SEGMENT_LABELS[struckSegmentKey]} (${
        isPlacedShot ? 'Placed Shot' : `Random Table #3.3.3 [${randomDetails?.locD100}]`
      }: rolled ${roll} vs ${netToHit}%).`
    );
  };

  // ==========================================================================
  // STEP 5: CALCULATE & APPLY DAMAGE (TABLE #3.3 + ARMOR + SEGMENT TRAUMA)
  // ==========================================================================
  const handleApplyDamage = () => {
    if (!hitOutcome || !hitOutcome.isHit || !hitOutcome.weapon || !hitOutcome.struckSegmentKey) {
      return;
    }
    if (!target || !attacker || damageOutcome) return;

    const { weapon, struckSegmentKey, isMelee } = hitOutcome;
    const effectiveRange = isMelee ? 1.0 : encounter.rangeM;

    let rawDamage = 0;
    let tableParts: Array<{ col: number | string; dmg: number }> = [];

    if (selectedManeuver !== 'none' && weapon.type !== 'melee') {
      const man = MELEE_MANEUVERS[selectedManeuver];
      rawDamage = Math.max(2, Math.round(attacker.stats.PS / 10) + man.dmgBonus);
      tableParts = [{ col: 'PS+Maneuver', dmg: rawDamage }];
    } else {
      const t33 = calcTable3_3(weapon.wepMod, effectiveRange);
      rawDamage = t33.total;
      tableParts = t33.parts;
    }

    const targetArmor = ARMORS[target.armorId] || ARMORS.none;
    const coversSegment = targetArmor.covers.includes(struckSegmentKey);
    let armorAbsorbed = 0;
    let prismReflected = false;

    if (coversSegment) {
      if (targetArmor.laserReflect && weapon.type === 'laser') {
        armorAbsorbed = rawDamage;
        prismReflected = true;
      } else if (procedure === 3) {
        armorAbsorbed = targetArmor.soak;
      } else if (procedure === 2) {
        armorAbsorbed = Math.floor(targetArmor.soak / 2);
      }
    }

    const netDamage = Math.max(0, rawDamage - armorAbsorbed);
    const prevSeg = target.segments[struckSegmentKey] || { taken: 0, max: 20 };
    const newTaken = prevSeg.taken + netDamage;
    const pctDamage = Math.round((newTaken / prevSeg.max) * 100);

    const disabled = pctDamage >= 100;
    const severe = pctDamage >= 50 && pctDamage < 100;
    const organRisk =
      disabled && ['head', 'neck', 'upperTorso', 'midTorso'].includes(struckSegmentKey);

    setEncounter((prev) => ({
      ...prev,
      combatants: prev.combatants.map((c) => {
        if (c.id !== target.id) return c;
        return {
          ...c,
          awake: weapon.stunner && netDamage > 0 ? false : organRisk ? false : c.awake,
          alertness: weapon.stunner && netDamage > 0 ? 'Sleeping' : 'Combat',
          segments: {
            ...c.segments,
            [struckSegmentKey]: {
              ...prevSeg,
              taken: newTaken
            }
          }
        };
      })
    }));

    const dmgRecord: DamageOutcomeState = {
      rawDamage,
      tableParts,
      armorAbsorbed,
      prismReflected,
      netDamage,
      struckSegmentKey,
      prevTaken: prevSeg.taken,
      newTaken,
      maxDP: prevSeg.max,
      pctDamage,
      disabled,
      severe,
      organRisk,
      stunned: Boolean(weapon.stunner && netDamage > 0)
    };
    setDamageOutcome(dmgRecord);

    const segLabel = SEGMENT_LABELS[struckSegmentKey];
    let storyText = '';
    if (prismReflected) {
      storyText = `A dazzling rainbow flare erupts across ${target.name}'s Reflective Prism Suit! The coherent laser beam scatters harmlessly across the mirrored weave (0 penetrating damage).`;
    } else if (dmgRecord.stunned) {
      storyText = `${weapon.sensory} slams into ${target.name}! Overwhelmed by neural shock, ${target.name} collapses unconscious to the deck!`;
    } else if (organRisk) {
      storyText = `Catastrophic impact! ${target.name}'s ${segLabel} absorbs ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%), triggering immediate organ-system trauma as ${target.name} crumples in critical shock amid the smell of ${weapon.smell}!`;
    } else if (disabled) {
      storyText = `Searing trauma! ${weapon.sensory} tears into ${target.name}'s ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%). At over 100% capacity, the ${segLabel.toLowerCase()} goes completely limp and useless as ${weapon.smell} hangs in the air!`;
    } else if (severe) {
      storyText = `${target.name} reels back as ${weapon.sensory} gouges their ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%). Blood and scorched fabric mark a severe wound (+10 injury penalty)!`;
    } else {
      storyText = `${weapon.sensory} grazes ${target.name}'s ${segLabel} for ${netDamage} DP (${newTaken}/${prevSeg.max} DP — ${pctDamage}%). Pain flares across the wound, but ${target.name} stays in the fight!`;
    }

    setNarration({
      title: prismReflected
        ? 'Prism Suit Deflects Laser!'
        : disabled
        ? `SEGMENT DISABLED — ${pctDamage}% Trauma to ${segLabel}!`
        : `${netDamage} Tissue Damage Applied (${pctDamage}% of ${segLabel})`,
      text: storyText,
      coachTip: disabled
        ? 'Medical Triage Guardrail: A segment over 100% DP loses all functionality! Use Endbleed/Instacast from a First-Aid Kit or attach a Grim Reaper bio-unit in the Left Panel to stabilize.'
        : 'Click "Next Combatant Turn" if other fighters remain this round, or "Start Next Round" to refresh Agility Points!'
    });

    pushLog(
      'DAMAGE',
      `${target.name}'s ${segLabel} takes ${netDamage} DP (${rawDamage} raw - ${armorAbsorbed} armor) → ${newTaken}/${prevSeg.max} DP (${pctDamage}%)${
        disabled ? ' [DISABLED!]' : ''
      }.`
    );
  };

  // ==========================================================================
  // TURN & ROUND PROGRESSION + MEDICAL TRIAGE + GM BAILOUT TOOLS
  // ==========================================================================
  const handleNextCombatant = () => {
    setHitOutcome(null);
    setDamageOutcome(null);
    setSelectedManeuver('none');

    if (initiativeOrder.length > 1 && attacker) {
      const idx = initiativeOrder.indexOf(attacker.id);
      const nextIdx = idx + 1;
      if (nextIdx < initiativeOrder.length) {
        const nextId = initiativeOrder[nextIdx];
        const nextChar = combatants.find((c) => c.id === nextId);
        if (nextChar && nextChar.awake) {
          setAttackerId(nextId);
          const opp = combatants.find((c) => c.faction !== nextChar.faction && c.awake);
          if (opp) {
            setTargetId(opp.id);
            setExpandedAnatomyId(opp.id);
          }
          setStep(3);
          setNarration({
            title: `Next in Initiative — ${nextChar.name}'s Turn`,
            text: `The spotlight swings to ${nextChar.name} (${nextChar.ap} AP available). Ask how they react to the unfolding firefight!`,
            coachTip: 'Select their maneuver/action in Step 3 and proceed to Step 4 To-Hit.'
          });
          return;
        }
      }
    }
    handleNextRound();
  };

  const handleNextRound = () => {
    const nextR = round + 1;
    setRound(nextR);
    setStep(2);
    setSurpriseWinnerId(null);
    setHitOutcome(null);
    setDamageOutcome(null);
    setInitiativeRolls(null);
    setSelectedManeuver('none');
    trackEvent('combat_round_advance', {
      engine_module: 'combat',
      preset: presetKey,
      procedure_level: procedure,
      round: nextR
    });

    setEncounter((prev) => ({
      ...prev,
      combatants: prev.combatants.map((c) => ({
        ...c,
        ap: c.maxAp,
        lockedOut: false,
        alertness: c.awake ? 'Combat' : c.alertness
      }))
    }));

    setNarration({
      title: `Round ${nextR} Begins — Agility Points Replenished!`,
      text: `Smoke curls across the skirmish zone as Round ${nextR} opens. Every conscious combatant refreshes their Agility Points and prepares to clash for Primary Attack!`,
      coachTip: `Surprise only happens in Round 1—roll Step 2 (Primary Attack) to set Round ${nextR} initiative!`
    });
    pushLog('ROUND', `=== Round ${nextR} Started (All APs replenished) ===`, nextR);
  };

  // Field Medical Triage via shared canonical applyTriage
  const handleApplyTriage = (charId: string, mode: 'medkit' | 'grimReaper') => {
    const res = applyTriage(encounter, { targetId: charId, mode });
    trackEvent('combat_triage_apply', {
      engine_module: 'combat',
      triage_mode: mode,
      applied: Boolean(res.applied)
    });
    if (!res.applied) {
      setNarration({
        title: 'Xenobiology Warning — Grim Reaper Incompatible!',
        text: res.message,
        coachTip:
          'Canonical Caudex Centia Rule: Grim Reapers stabilize critical Humans/Eebeks; use First-Aid Pharmaceuticals on other species.'
      });
      return;
    }

    setEncounter(res.state);
    setNarration({
      title: `Field Triage Applied to ${res.targetName}`,
      text: `${res.message} Clotting hemorrhage and restoring consciousness!`,
      coachTip: 'Great pacing move—stabilizing wounded PCs keeps players engaged in the scene.'
    });
    pushLog('MEDICAL', res.message);
  };

  // Guided 1-Click AI GM Companion Turn Execution (aiPC)
  const handleExecuteAiPcTurn = () => {
    if (!attacker || attacker.controlMode !== 'aiPC') return;
    const doctrine = attacker.aiDoctrine || 'balanced';
    trackEvent('aipc_turn_execute', {
      engine_module: 'combat',
      ai_doctrine: doctrine,
      procedure_level: procedure
    });
    const personaSnippet = attacker.aiPersona
      ? ` (${attacker.name}: "${attacker.aiPersona.slice(0, 120)}${attacker.aiPersona.length > 120 ? '…' : ''}")`
      : '';

    // 1. Check Squad Medical Triage Priority
    const partyAllies = combatants.filter((c) => c.faction === 'party');
    const woundedAllies = partyAllies
      .map((ally) => ({ ally, wounds: getWoundStats(ally) }))
      .filter(({ ally, wounds }) => !ally.awake || wounds.disabledCount > 0 || wounds.injuredCount > 0)
      .sort((a, b) => {
        if (a.ally.awake !== b.ally.awake) return a.ally.awake ? 1 : -1;
        if (b.wounds.disabledCount !== a.wounds.disabledCount) return b.wounds.disabledCount - a.wounds.disabledCount;
        return b.wounds.penalty - a.wounds.penalty;
      });

    const criticalAlly = woundedAllies.find(
      ({ ally, wounds }) =>
        !ally.awake ||
        wounds.disabledCount > 0 ||
        (doctrine === 'medic_support' && wounds.injuredCount > 0)
    );

    if (criticalAlly && (doctrine === 'medic_support' || doctrine === 'bodyguard' || !criticalAlly.ally.awake || criticalAlly.wounds.disabledCount > 0)) {
      const triageTarget = criticalAlly.ally;
      const canUseGrimReaper = triageTarget.race === 'Human' || triageTarget.race === 'Eebek';
      const mode: 'medkit' | 'grimReaper' =
        doctrine === 'medic_support' && canUseGrimReaper ? 'grimReaper' : 'medkit';
      const res = applyTriage(encounter, { targetId: triageTarget.id, mode });
      if (res.applied) {
        setEncounter(res.state);
        setHitOutcome(null);
        setDamageOutcome(null);
        setExpandedAnatomyId(triageTarget.id);
        setNarration({
          title: `[aiPC] ${attacker.name} Executes Field Triage on ${triageTarget.name}!`,
          text: `${attacker.name} (${doctrine.replace('_', ' ')}) prioritizes squad survival—${res.message}${personaSnippet}`,
          coachTip: 'aiPC Triage complete! Click "Next Combatant" or take an additional manual action if AP remains.'
        });
        pushLog('aiPC TRIAGE', `[aiPC] ${attacker.name} stabilized ${triageTarget.name}: ${res.message}`);
        return;
      }
    }

    // 2. Select Optimal Hostile Target per Doctrine
    const awakeHostiles = combatants.filter((c) => c.faction === 'hostile' && c.awake);
    const chosenTarget =
      awakeHostiles.length > 0
        ? [...awakeHostiles].sort((a, b) => {
            if (doctrine === 'cautious_recon') {
              return getWoundStats(b).penalty - getWoundStats(a).penalty;
            }
            return b.stats.AIM + b.stats.BRAWL - (a.stats.AIM + a.stats.BRAWL);
          })[0]
        : target;

    if (!chosenTarget) return;
    setTargetId(chosenTarget.id);
    setExpandedAnatomyId(chosenTarget.id);

    // 3. Reload if empty and AP permits
    const weapon = WEAPONS[attacker.weaponId] || WEAPONS.autolaser;
    const isMelee = weapon.type === 'melee';
    let workingAp = attacker.ap;
    let workingAmmo = attacker.ammo;

    if (!isMelee && workingAmmo <= 0) {
      const reloadCost = procedure === 1 ? 0 : 11;
      if (procedure === 1 || workingAp >= reloadCost) {
        workingAp = Math.max(0, workingAp - reloadCost);
        workingAmmo = weapon.maxAmmo;
        pushLog('aiPC ACTION', `[aiPC] ${attacker.name} slapped in a fresh power cell/clip for ${weapon.name} (-${reloadCost} AP).`);
      } else {
        setNarration({
          title: `[aiPC] ${attacker.name} — Out of Ammo & Low AP`,
          text: `${attacker.name}'s ${weapon.name} is empty and only ${workingAp} AP remains this round.`,
          coachTip: 'Advance to the next combatant or switch to a melee maneuver manually.'
        });
        return;
      }
    }

    // 4. Adopt Doctrine Cover / Stance (0 AP for cover/steadied)
    const preferredStance: StanceKey =
      doctrine === 'medic_support' || doctrine === 'cautious_recon'
        ? 'coverHalf'
        : doctrine === 'vanguard'
          ? 'steadied'
          : 'coverQuarter';
    const nextStance: StanceKey = attacker.stance === 'standing' ? preferredStance : attacker.stance;

    const fireApCost = procedure === 1 ? 0 : weapon.apCost;
    if (procedure > 1 && workingAp < fireApCost) {
      setEncounter((prev) => ({
        ...prev,
        combatants: prev.combatants.map((c) =>
          c.id === attacker.id ? { ...c, ap: workingAp, ammo: workingAmmo, stance: nextStance } : c
        )
      }));
      setNarration({
        title: `[aiPC] ${attacker.name} Takes ${STANCES[nextStance].label}`,
        text: `${attacker.name} locks into ${STANCES[nextStance].label} with ${workingAp} AP remaining (needs ${fireApCost} AP to fire ${weapon.name}).`,
        coachTip: 'Advance to the next combatant to continue the round.'
      });
      return;
    }

    // 5. Compute Canonical To-Hit% (digital roll even when Tabletop Dice mode is active for human PCs)
    const baseSkill = isMelee
      ? Math.round((attacker.stats.BRAWL + weapon.wepDif) / 2)
      : Math.round((attacker.stats.AIM + weapon.wepDif) / 2);
    const effectiveRange = isMelee ? 1.5 : encounter.rangeM;
    let netToHit = Math.min(98, Math.max(5, baseSkill));

    if (procedure === 2) {
      netToHit = isMelee ? baseSkill : calcTable3_1(baseSkill, effectiveRange);
    } else if (procedure === 3) {
      const table31ToHit = isMelee ? baseSkill : calcTable3_1(baseSkill, effectiveRange);
      const attAlertMod = ALERTNESS_STATES[attacker.alertness]?.forMod ?? 0;
      const attWoundPenalty = getWoundStats(attacker).penalty;
      const attStanceMod = STANCES[nextStance]?.marksmanMod ?? 4;
      const tgtStanceMod = STANCES[chosenTarget.stance]?.targetMod ?? 0;
      const tgtRaceProfile = RACES[chosenTarget.race]?.profileMod ?? 3;
      const raceShift = RACES[attacker.race]?.terrainClassShift ?? 0;
      const shiftedCls = Math.max(0, Math.min(9, encounter.terrainClass + raceShift));
      const shiftedTerrainObj =
        TERRAIN_CLASSES.reduce((prev, curr) =>
          Math.abs(curr.cls - shiftedCls) < Math.abs(prev.cls - shiftedCls) ? curr : prev
        ) || TERRAIN_CLASSES[0];
      const terrainMod = isMelee ? 0 : shiftedTerrainObj.mod;
      const adversityMod =
        attAlertMod + attWoundPenalty + attStanceMod + tgtStanceMod + tgtRaceProfile + terrainMod;
      const percentAgainst = isMelee
        ? Math.round(adversityMod * 0.5)
        : calcTable3_2(adversityMod, effectiveRange);
      netToHit = Math.min(98, Math.max(2, table31ToHit - percentAgainst));
    }

    const roll = rollD100();
    const marginUnder = netToHit - roll;
    const isHit = roll <= netToHit;
    const finalAp = Math.max(0, workingAp - fireApCost);
    const finalAmmo = isMelee ? workingAmmo : Math.max(0, workingAmmo - 1);

    if (!isHit) {
      setEncounter((prev) => ({
        ...prev,
        combatants: prev.combatants.map((c) =>
          c.id === attacker.id
            ? { ...c, ap: finalAp, ammo: finalAmmo, stance: nextStance, alertness: 'Combat' }
            : c
        )
      }));
      setHitOutcome({ isHit: false, roll, netToHit, marginUnder });
      setDamageOutcome(null);
      setStep(4);
      recordDiceRoll({
        characterName: attacker.name,
        source: 'combat',
        notation: '1:100sd',
        count: 1,
        sides: 100,
        rolls: [roll],
        sum: roll,
        label: `[aiPC] ${weapon.name} → ${chosenTarget.name}`,
        target: netToHit,
        passed: false,
        margin: marginUnder,
        outcomeLabel: 'MISS'
      });
      setNarration({
        title: `[aiPC] ${attacker.name} Fires from ${STANCES[nextStance].label} — Miss (${roll} vs ${netToHit}%)`,
        text: `${attacker.name} takes ${STANCES[nextStance].label} and fires ${weapon.name} at ${chosenTarget.name}, rolling ${roll} against ${netToHit}% as ${weapon.sensory} scores the bulkhead.${personaSnippet}`,
        coachTip:
          finalAp >= fireApCost && procedure > 1
            ? `${attacker.name} still has ${finalAp} AP left—click "Execute aiPC Turn" again for a follow-up shot or advance to the next combatant!`
            : 'Click "Pass / Next Combatant" when ready to move to the next turn.'
      });
      pushLog(
        'aiPC MISS',
        `[aiPC] ${attacker.name} (${STANCES[nextStance].label}) → ${chosenTarget.name}: Rolled ${roll} vs ${netToHit}% (Missed).`
      );
      return;
    }

    // Resolve Hit Location & Table #3.3 Tissue Damage in one guided turn!
    const isPlacedShot = !weapon.sightless && (procedure === 1 || marginUnder > 20);
    const defaultAimed: SegmentKey = chosenTarget.segments.upperTorso ? 'upperTorso' : 'head';
    let struckSegmentKey: SegmentKey = defaultAimed;
    let randomDetails: HitOutcomeState['randomDetails'] = null;

    if (!isPlacedShot) {
      const locD100 = rollD100();
      const sideD10 = rollD10();
      const faceD10 = rollD10();
      const resolved = resolveRandomHitSegment(chosenTarget, locD100, sideD10, faceD10);
      struckSegmentKey = resolved.key;
      randomDetails = { locD100, sideD10, faceD10, side: resolved.side, facing: resolved.facing };
    }

    const t33 = calcTable3_3(weapon.wepMod, isMelee ? 1.0 : encounter.rangeM);
    recordDiceRoll({
      characterName: attacker.name,
      source: 'combat',
      notation: '1:100sd',
      count: 1,
      sides: 100,
      rolls: [roll],
      sum: roll,
      label: `[aiPC] ${weapon.name} → ${chosenTarget.name} (${SEGMENT_LABELS[struckSegmentKey]})`,
      target: netToHit,
      passed: true,
      margin: marginUnder,
      outcomeLabel: isPlacedShot ? 'PLACED HIT' : 'HIT'
    });
    const rawDamage = t33.total;
    const targetArmor = ARMORS[chosenTarget.armorId] || ARMORS.none;
    const coversSegment = targetArmor.covers.includes(struckSegmentKey);
    let armorAbsorbed = 0;
    let prismReflected = false;

    if (coversSegment) {
      if (targetArmor.laserReflect && weapon.type === 'laser') {
        armorAbsorbed = rawDamage;
        prismReflected = true;
      } else if (procedure === 3) {
        armorAbsorbed = targetArmor.soak;
      } else if (procedure === 2) {
        armorAbsorbed = Math.floor(targetArmor.soak / 2);
      }
    }

    const netDamage = Math.max(0, rawDamage - armorAbsorbed);
    const prevSeg = chosenTarget.segments[struckSegmentKey] || { taken: 0, max: 20 };
    const newTaken = prevSeg.taken + netDamage;
    const pctDamage = Math.round((newTaken / prevSeg.max) * 100);
    const disabled = pctDamage >= 100;
    const severe = pctDamage >= 50 && pctDamage < 100;
    const organRisk = disabled && ['head', 'neck', 'upperTorso', 'midTorso'].includes(struckSegmentKey);
    const stunned = Boolean(weapon.stunner && netDamage > 0);

    setEncounter((prev) => ({
      ...prev,
      combatants: prev.combatants.map((c) => {
        if (c.id === attacker.id) {
          return { ...c, ap: finalAp, ammo: finalAmmo, stance: nextStance, alertness: 'Combat' };
        }
        if (c.id === chosenTarget.id) {
          return {
            ...c,
            awake: stunned ? false : organRisk ? false : c.awake,
            alertness: stunned ? 'Sleeping' : 'Combat',
            segments: {
              ...c.segments,
              [struckSegmentKey]: { ...prevSeg, taken: newTaken }
            }
          };
        }
        return c;
      })
    }));

    setHitOutcome({
      isHit: true,
      roll,
      netToHit,
      marginUnder,
      isPlacedShot,
      struckSegmentKey,
      randomDetails,
      weapon,
      isMelee
    });
    setDamageOutcome({
      rawDamage,
      tableParts: t33.parts,
      armorAbsorbed,
      prismReflected,
      netDamage,
      struckSegmentKey,
      prevTaken: prevSeg.taken,
      newTaken,
      maxDP: prevSeg.max,
      pctDamage,
      disabled,
      severe,
      organRisk,
      stunned
    });
    setStep(5);

    const segLabel = SEGMENT_LABELS[struckSegmentKey];
    setNarration({
      title: `[aiPC] ${attacker.name} Strikes ${chosenTarget.name}'s ${segLabel} (${netDamage} DP)!`,
      text: `${attacker.name} adopts ${STANCES[nextStance].label} and connects (${roll} ≤ ${netToHit}%, ${
        isPlacedShot ? 'Placed Shot' : 'Table #3.3.3 Random Hit'
      }), dealing ${netDamage} penetrating DP to ${chosenTarget.name}'s ${segLabel} (${newTaken}/${prevSeg.max} DP — ${pctDamage}%)${
        stunned ? ', stunning them unconscious!' : disabled ? ', DISABLING the segment!' : '!'
      }${personaSnippet}`,
      coachTip: 'Full aiPC attack & Table #3.3 damage resolved! Review the breakdown below or advance to the next combatant.'
    });
    pushLog(
      'aiPC HIT',
      `[aiPC] ${attacker.name} HITS ${chosenTarget.name}'s ${segLabel} (${roll} vs ${netToHit}%) for ${netDamage} DP (${newTaken}/${prevSeg.max} DP).`
    );
  };

  // GM "Don't Get Bogged Down!" Bailout Actions
  const handleGmBailout = (actionType: 'stepDown' | 'morale' | 'cinematic') => {
    setShowBailoutMenu(false);
    if (actionType === 'stepDown') {
      setProcedure(1);
      setNarration({
        title: 'GM Rule #1: Stepped Down to Space Opera (Procedure 1)!',
        text: 'Modifiers and lookup tables cleared out of the way! All remaining rolls use fast, cinematic d100 checks straight against Marksmanship so your table’s momentum stays electric.',
        coachTip:
          'From Caudex Regulum — Adventures: "Whenever you feel the action is dragging, simplify or guesstimate!"'
      });
      pushLog('GM COACH', 'Switched complexity to Procedure 1 (Space Opera) for fast pacing.');
    } else if (actionType === 'morale') {
      setNarration({
        title: 'Hostile Morale Breaks — Tactical Retreat!',
        text: 'Seeing their assault stall under fierce resistance, the surviving hostiles fire a wild suppression burst into the overhead conduits and scramble back into an escape corridor—leaving the field (and clues!) to your players!',
        coachTip:
          'Smart NPCs rarely fight to 100% death unless cornered. Reward your players with salvaged gear, comms data, or a dramatic chase hook!'
      });
      pushLog('STORY', 'Hostile morale broke — opponents executed a fighting withdrawal!');
    } else if (actionType === 'cinematic') {
      const luckRoll = rollD100();
      const strongWin = luckRoll <= 65;
      setNarration({
        title: `Cinematic Fast-Resolve (Roll: ${luckRoll}/100)`,
        text: strongWin
          ? 'In a decisive crossfire of laser and caseless bursts, your party flanks the opposition’s cover and forces them to throw down their weapons with minimal further scratches!'
          : 'Your squad wins the ground in a bruising close-quarters exchange—driving off the hostiles, though everyone comes away breathless with singed sleeves and depleted clips!',
        coachTip: 'Transition smoothly back into roleplaying, investigation, or travel!'
      });
      pushLog(
        'STORY',
        `Cinematic Fast-Resolve triggered (d100=${luckRoll}): ${
          strongWin ? 'Clean Party Victory' : 'Costly Party Victory'
        }.`
      );
    }
  };

  // Spawn Quick Combatant / NPC using shared canonical spawner
  const handleAddCombatant = (e: React.FormEvent) => {
    e.preventDefault();
    const created = spawnCombatant({
      id: `npc-${Date.now()}`,
      name: newNpc.name.trim() || `${newNpc.race} Operative`,
      faction: newNpc.faction,
      race: newNpc.race,
      weaponId: newNpc.weaponId,
      armorId: newNpc.armorId,
      alertness: newNpc.alertness
    });
    const wep = WEAPONS[created.weaponId] || WEAPONS.autolaser;

    setEncounter((prev) => ({
      ...prev,
      combatants: [...prev.combatants, created]
    }));
    setShowAddModal(false);
    pushLog(
      'ROSTER',
      `Spawned ${created.name} (${created.race}, ${wep.name}) into ${created.faction.toUpperCase()}.`
    );
  };

  // Contextual Lore & Rules Guardrails from shared engine
  const activeGuardrails = useMemo(
    () => getActiveLoreGuardrails(attacker, target),
    [attacker, target]
  );

  const copyText = (id: string, str: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(str);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const ui = darkMode
    ? {
        bg: 'bg-slate-950 text-slate-100',
        panel: 'bg-slate-900/90 border-slate-800',
        card: 'bg-slate-950/70 border-slate-800/90',
        subtle: 'text-slate-400',
        input: 'bg-slate-950 border-slate-700 text-slate-100',
        header: 'bg-slate-900/95 border-slate-800'
      }
    : {
        bg: 'bg-slate-100 text-slate-900',
        panel: 'bg-white border-slate-200 shadow-sm',
        card: 'bg-slate-50 border-slate-200',
        subtle: 'text-slate-500',
        input: 'bg-white border-slate-300 text-slate-900',
        header: 'bg-white/95 border-slate-200 shadow-sm'
      };

  const STEPS: Array<{ num: CombatStep; label: string; sub: string }> = [
    { num: 1, label: '1. Surprise', sub: 'Round 1 Ambush' },
    { num: 2, label: '2. Primary Attack', sub: 'd100 Initiative' },
    { num: 3, label: '3. Action & APs', sub: 'Move / Stance / Aim' },
    { num: 4, label: '4. Percent to Hit', sub: 'Placed vs Random' },
    { num: 5, label: '5. Damage', sub: 'Table #3.3 Trauma' }
  ];

  return (
    <div className={`rounded-2xl border ${ui.bg} ${ui.panel} font-sans transition-colors duration-200 overflow-hidden`}>
      {/* TOP TERMINAL HEADER BAR */}
      <header className={`border-b ${ui.header}`}>
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tracking-widest uppercase text-cyan-500 font-semibold">
                  CAUDEX MACHINA // COMBAT
                </span>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  #combat
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight">
                Genesis Combat Wizard &amp; Newbie GM Co-Pilot
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl border border-cyan-500/30 bg-cyan-950/20">
            <span className="hidden xl:inline-flex items-center gap-1 px-2 text-xs font-mono text-cyan-400">
              <Sliders className="w-3.5 h-3.5" /> CRUNCH:
            </span>
            {(
              [
                { id: 1, name: 'Proc 1: Space Opera' },
                { id: 2, name: 'Proc 2: Tactical' },
                { id: 3, name: 'Proc 3: Hardcore Sim' }
              ] as const
            ).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setProcedure(tier.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                  procedure === tier.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                    : `${ui.subtle} hover:text-cyan-400`
                }`}
              >
                <span>{tier.name}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiceMode((m) => (m === 'engine' ? 'tabletop' : 'engine'))}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all ${
                diceMode === 'tabletop'
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                  : `${ui.card} hover:border-cyan-500/50`
              }`}
            >
              <Dices className="w-4 h-4 text-amber-400" />
              <span>{diceMode === 'engine' ? 'Auto-Roll (1:100sd)' : 'Physical Dice Input'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowBailoutMenu((s) => !s)}
                className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 text-xs font-semibold flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>GM Pacing Bailout</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {showBailoutMenu && (
                <div
                  className={`absolute right-0 mt-2 w-72 rounded-xl border p-2 z-50 shadow-2xl ${
                    darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
                  }`}
                >
                  <div className="px-2 py-1.5 border-b border-slate-700/50 mb-1">
                    <p className="text-xs font-bold text-emerald-400">
                      Rule #1: &ldquo;Don&rsquo;t Get Bogged Down!&rdquo;
                    </p>
                    <p className={`text-[11px] ${ui.subtle}`}>
                      Instant pacing tools from Caudex Regulum — Adventures
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGmBailout('stepDown')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-cyan-500/15 flex items-start gap-2"
                  >
                    <FastForward className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Drop to Procedure 1 (Space Opera)</div>
                      <div className={`text-[11px] ${ui.subtle}`}>Skip modifier tables mid-fight</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGmBailout('morale')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-amber-500/15 flex items-start gap-2"
                  >
                    <Flag className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Trigger NPC Morale Retreat</div>
                      <div className={`text-[11px] ${ui.subtle}`}>Hostiles break contact dramatically</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGmBailout('cinematic')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-emerald-500/15 flex items-start gap-2"
                  >
                    <Award className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Cinematic Fast-Resolve</div>
                      <div className={`text-[11px] ${ui.subtle}`}>Wrap up dragging skirmish in 1 roll</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <select
              value={presetKey}
              onChange={(e) =>
                loadEncounterPreset(e.target.value as 'carakuss' | 'andromedian' | 'adventure')
              }
              aria-label="Select Canonical Encounter"
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${ui.input}`}
            >
              {adventureHandoff && (
                <option value="adventure">
                  Active Scene: {adventureHandoff.sceneTitle || 'Adventure Scene'}
                </option>
              )}
              <option value="carakuss">Preset: Carakuss Dawn Ambush (Rulebook)</option>
              <option value="andromedian">Preset: Andromedian Rose Docking Bay</option>
            </select>

            <button
              type="button"
              onClick={() => loadEncounterPreset(presetKey)}
              className={`p-1.5 rounded-lg border ${ui.card} hover:border-cyan-500/50`}
              title="Reset Current Encounter"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className={`p-1.5 rounded-lg border ${ui.card} hover:border-cyan-500/50`}
              title="Toggle Dark / Light Terminal Theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* 3-PANEL COCKPIT GRID */}
      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT RAIL */}
        <section className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4">
          <div className={`rounded-2xl border p-4 ${ui.panel}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-400">
                ROUND {round} // SCENE TELEMETRY
              </span>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="text-xs px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/25 font-medium flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" /> + Add NPC
              </button>
            </div>
            <p className="text-sm font-semibold">{encounter.title}</p>
            <p className={`text-xs mt-0.5 ${ui.subtle}`}>{encounter.ambient}</p>
            {presetKey === 'carakuss' && (
              <a
                href="/universum/risingsun/"
                className="inline-flex items-center gap-1.5 mt-2 text-xs font-mono text-cyan-400 hover:text-cyan-300 underline decoration-cyan-500/40"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Read Backstory: The Rising Sun &rarr;</span>
              </a>
            )}

            <div className="mt-3 pt-3 border-t border-slate-700/40 grid grid-cols-2 gap-2">
              <div className={`p-2 rounded-xl border ${ui.card}`}>
                <span className={`block text-[10px] font-mono uppercase ${ui.subtle}`}>
                  Engagement Range
                </span>
                <div className="flex items-center justify-between mt-1">
                  <span className="font-mono text-base font-bold text-amber-400">
                    {encounter.rangeM}m
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEncounter((p) => ({
                          ...p,
                          rangeM: Math.max(0.5, Number((p.rangeM - 2).toFixed(1)))
                        }))
                      }
                      className="px-1.5 py-0.5 text-xs rounded border border-slate-700 hover:border-cyan-400 font-mono"
                    >
                      -2
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEncounter((p) => ({
                          ...p,
                          rangeM: Number((p.rangeM + 2).toFixed(1))
                        }))
                      }
                      className="px-1.5 py-0.5 text-xs rounded border border-slate-700 hover:border-cyan-400 font-mono"
                    >
                      +2
                    </button>
                  </div>
                </div>
              </div>

              <div className={`p-2 rounded-xl border ${ui.card}`}>
                <span className={`block text-[10px] font-mono uppercase ${ui.subtle}`}>
                  Terrain (Table #3.4.5)
                </span>
                <select
                  value={encounter.terrainClass}
                  onChange={(e) =>
                    setEncounter((p) => ({ ...p, terrainClass: parseInt(e.target.value, 10) }))
                  }
                  className={`mt-1 w-full text-xs rounded px-1 py-0.5 border ${ui.input}`}
                >
                  {TERRAIN_CLASSES.map((t) => (
                    <option key={t.cls} value={t.cls}>
                      Cls {t.cls} (+{t.mod})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className={`rounded-2xl border p-3 flex flex-col gap-2.5 ${ui.panel}`}>
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-cyan-400" /> Combatants ({combatants.length})
              </span>
              <span className={`text-[11px] ${ui.subtle}`}>Click card for Damage Record</span>
            </div>

            {combatants.map((c) => {
              const isAttacker = attacker?.id === c.id;
              const isTarget = target?.id === c.id;
              const isExpanded = expandedAnatomyId === c.id;
              const wep = WEAPONS[c.weaponId] || WEAPONS.autolaser;
              const wounds = getWoundStats(c);
              const apPct = Math.min(100, Math.round((c.ap / Math.max(1, c.maxAp)) * 100));

              return (
                <div
                  key={c.id}
                  className={`rounded-xl border transition-all ${
                    isAttacker
                      ? 'border-cyan-500 ring-1 ring-cyan-500/40 bg-cyan-500/5'
                      : isTarget
                      ? 'border-rose-500/70 bg-rose-500/5'
                      : ui.card
                  }`}
                >
                  <div
                    onClick={() => setExpandedAnatomyId(isExpanded ? null : c.id)}
                    className="p-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
                              c.faction === 'party'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {c.faction}
                          </span>
                          <span className="font-bold text-sm">{c.name}</span>
                          {c.controlMode === 'aiPC' && (
                            <span
                              className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40 inline-flex items-center gap-1"
                              title={`AI Game Master Companion (${c.aiDoctrine || 'balanced'})`}
                            >
                              <Bot className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>aiPC</span>
                            </span>
                          )}
                          <span className={`text-xs font-mono ${ui.subtle}`}>({c.race})</span>
                        </div>
                        <p className={`text-[11px] mt-0.5 ${ui.subtle}`}>{c.role}</p>
                      </div>

                      <div className="flex items-center gap-1">
                        {isAttacker && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold">
                            ACTING
                          </span>
                        )}
                        {isTarget && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500 text-white font-bold">
                            TARGET
                          </span>
                        )}
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 opacity-60" />
                        ) : (
                          <ChevronRight className="w-4 h-4 opacity-60" />
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-200">
                        AIM {c.stats.AIM} • PR {c.stats.PR}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          !c.awake
                            ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-800/60 text-cyan-300'
                        }`}
                      >
                        {c.awake ? c.alertness : 'ASLEEP / OUT'}
                      </span>
                      {c.lockedOut && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                          LOCKED
                        </span>
                      )}
                      {wounds.penalty > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 font-semibold">
                          +{wounds.penalty} Wound Mod
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="truncate font-medium">
                        {wep.name}{' '}
                        <span className="font-mono text-amber-400">
                          [{c.ammo}/{wep.maxAmmo}]
                        </span>
                      </span>
                      {procedure > 1 && (
                        <span className="font-mono text-[11px] text-cyan-400">
                          AP {c.ap}/{c.maxAp}
                        </span>
                      )}
                    </div>
                    {procedure > 1 && (
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-300"
                          style={{ width: `${apPct}%` }}
                        />
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setAttackerId(c.id)}
                        className={`flex-1 py-1 rounded text-[11px] font-semibold border transition ${
                          isAttacker
                            ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                            : 'border-slate-700/70 hover:border-cyan-500/60 opacity-80 hover:opacity-100'
                        }`}
                      >
                        Set Attacker
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetId(c.id);
                          setExpandedAnatomyId(c.id);
                        }}
                        disabled={isAttacker}
                        className={`flex-1 py-1 rounded text-[11px] font-semibold border transition ${
                          isTarget
                            ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                            : 'border-slate-700/70 hover:border-rose-500/60 opacity-80 hover:opacity-100 disabled:opacity-30'
                        }`}
                      >
                        Set Target
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-slate-700/50 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase font-bold text-amber-400">
                          Table #1.5 Damage Record ({ARMORS[c.armorId]?.name})
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {(Object.entries(c.segments) as Array<[SegmentKey, { taken: number; max: number }]>).map(
                          ([segKey, seg]) => {
                            if (!seg) return null;
                            const pct = Math.round((seg.taken / seg.max) * 100);
                            const isDis = pct >= 100;
                            const isSev = pct >= 50 && pct < 100;
                            return (
                              <div key={segKey} className="flex items-center justify-between gap-2">
                                <span className="truncate text-[11px]">
                                  {SEGMENT_LABELS[segKey] || segKey}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                                  <span
                                    className={
                                      isDis
                                        ? 'text-rose-400 font-bold'
                                        : isSev
                                        ? 'text-amber-400 font-semibold'
                                        : ui.subtle
                                    }
                                  >
                                    {seg.taken}/{seg.max} DP ({pct}%)
                                  </span>
                                  {isDis && (
                                    <span className="px-1 rounded bg-rose-500/25 text-rose-300 text-[10px] font-bold">
                                      DISABLED
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-700/40 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApplyTriage(c.id, 'medkit')}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <HeartPulse className="w-3.5 h-3.5" /> Medkit (Endbleed)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyTriage(c.id, 'grimReaper')}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25 text-[11px] font-semibold flex items-center justify-center gap-1"
                          title="Bio-engineered emergency stabilizer (Humans & Eebeks only)"
                        >
                          <Activity className="w-3.5 h-3.5" /> Grim Reaper
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* CENTER STAGE: 5-STEP GUIDED COMBAT WIZARD */}
        <section className="lg:col-span-8 xl:col-span-5 flex flex-col gap-4">
          <div className={`rounded-2xl border p-3 ${ui.panel}`}>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
              {STEPS.map((s) => {
                const active = step === s.num;
                const disabledSurprise = s.num === 1 && round > 1;
                return (
                  <button
                    key={s.num}
                    type="button"
                    disabled={disabledSurprise}
                    onClick={() => setStep(s.num)}
                    className={`p-2 rounded-xl text-left border transition-all ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-sm'
                        : disabledSurprise
                        ? 'opacity-35 cursor-not-allowed border-transparent'
                        : `${ui.card} hover:border-cyan-500/40`
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight break-words">{s.label}</div>
                    <div className={`text-[10px] truncate hidden sm:block ${ui.subtle}`}>
                      {s.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`rounded-2xl border p-5 flex-1 flex flex-col justify-between ${ui.panel}`}>
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs uppercase text-cyan-400 font-semibold">
                      STEP 1 OF 5 // ROUND 1 AMBUSH CHECK
                    </span>
                    <h2 className="text-xl font-bold mt-0.5">Determine Surprise</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className={`text-xs px-3 py-1.5 rounded-lg border ${ui.card} hover:border-cyan-400 flex items-center gap-1`}
                  >
                    <SkipForward className="w-3.5 h-3.5" /> Mutual Spot (Skip)
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs space-y-1">
                  <div className="font-bold text-cyan-400 flex items-center gap-1.5">
                    <Eye className="w-4 h-4" /> What to Ask Your Table:
                  </div>
                  <p className="leading-relaxed">
                    {procedure === 1 &&
                      'Space Opera (Proc 1): Roll 1:100sd against each active character’s raw PERCEPTION. Whoever rolls furthest under their Perception spots the enemy first and gets the sole attack of Round 1!'}
                    {procedure === 2 &&
                      'Tactical (Proc 2): Each character averages their PERCEPTION with their Alertness Against (Table #3.4.2: Expecting 80, Focused 75, Cautious 35). Furthest roll under wins Surprise!'}
                    {procedure === 3 &&
                      'Hardcore Sim (Proc 3): Includes sleeping party members! Sleeping characters average PERCEPTION with -10 (so K’tchk the Blue Aracnian still has an 80% wake chance!).'}
                  </p>
                </div>

                {diceMode === 'tabletop' && (
                  <div className={`p-3 rounded-xl border space-y-2 ${ui.card}`}>
                    <div className="text-xs font-semibold text-amber-400 font-mono">
                      Enter Tabletop 1:100sd Rolls for Surprise:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {combatants.map((c) => (
                        <label key={c.id} className="flex items-center justify-between gap-2 text-xs">
                          <span>{c.name}:</span>
                          <input
                            type="number"
                            min="1"
                            max="100"
                            placeholder="1-100"
                            value={manualRolls.surpriseMap[c.id] || ''}
                            onChange={(e) =>
                              setManualRolls((prev) => ({
                                ...prev,
                                surpriseMap: { ...prev.surpriseMap, [c.id]: e.target.value }
                              }))
                            }
                            className={`w-20 px-2 py-1 rounded border font-mono text-right ${ui.input}`}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleResolveSurprise(false)}
                    className="flex-1 py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
                  >
                    <Dices className="w-4 h-4" />
                    {diceMode === 'tabletop'
                      ? 'Calculate Tabletop Surprise'
                      : 'Roll 1:100sd Surprise Check'}
                  </button>

                  {presetKey === 'carakuss' && (
                    <button
                      type="button"
                      onClick={() => handleResolveSurprise(true)}
                      className="py-3 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-xs font-semibold"
                    >
                      Use Rulebook Rolls (21 vs 46)
                    </button>
                  )}
                </div>

                {surpriseResults && (
                  <div className={`p-3.5 rounded-xl border space-y-2 ${ui.card}`}>
                    <div className="text-xs font-mono uppercase font-bold text-emerald-400">
                      Surprise Roll Breakdown
                    </div>
                    {surpriseResults.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between text-xs py-1 border-b border-slate-800/50 last:border-0"
                      >
                        <span className="font-semibold">
                          {r.name}{' '}
                          {surpriseWinnerId === r.id && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[10px]">
                              WINS AMBUSH
                            </span>
                          )}
                        </span>
                        <span className={`font-mono ${ui.subtle}`}>{r.note}</span>
                      </div>
                    ))}
                    <MathAuditPanel
                      mathAudit={buildSurpriseMathAudit({
                        procedure,
                        entries: surpriseResults,
                        winnerId: surpriseWinnerId
                      })}
                      label="Step 1 Surprise MathAudit"
                      compact
                    />
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-xs font-bold flex items-center gap-1.5"
                  >
                    Continue to Step 2: Primary Attack <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <span className="font-mono text-xs uppercase text-cyan-400 font-semibold">
                    STEP 2 OF 5 // ROUND {round} INITIATIVE
                  </span>
                  <h2 className="text-xl font-bold mt-0.5">Roll Primary Attack</h2>
                </div>

                <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs space-y-1">
                  <div className="font-bold text-cyan-400 flex items-center gap-1.5">
                    <Zap className="w-4 h-4" /> How Primary Attack Works:
                  </div>
                  <p className="leading-relaxed">
                    Every conscious combatant rolls <span className="font-mono">1:100sd</span>.
                    {round === 1 && surpriseWinnerId
                      ? ` Remember: ${combatants.find((c) => c.id === surpriseWinnerId)?.name} won Surprise and gets the sole attack in Round 1, while these rolls preview Round 2 momentum!`
                      : procedure === 3
                      ? ' Hardcore Rule (+30 Margin): If an attacker beats an opponent’s roll by MORE than 30, that opponent loses their attack this round!'
                      : ' Highest roll acts first in the turn sequence.'}
                  </p>
                </div>

                {diceMode === 'tabletop' && (
                  <div className={`p-3 rounded-xl border space-y-2 ${ui.card}`}>
                    <div className="text-xs font-semibold text-amber-400 font-mono">
                      Enter Tabletop 1:100sd Initiative Rolls:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {combatants
                        .filter((c) => c.awake)
                        .map((c) => (
                          <label key={c.id} className="flex items-center justify-between gap-2 text-xs">
                            <span>{c.name}:</span>
                            <input
                              type="number"
                              min="1"
                              max="100"
                              placeholder="1-100"
                              value={manualRolls.initMap[c.id] || ''}
                              onChange={(e) =>
                                setManualRolls((prev) => ({
                                  ...prev,
                                  initMap: { ...prev.initMap, [c.id]: e.target.value }
                                }))
                              }
                              className={`w-20 px-2 py-1 rounded border font-mono text-right ${ui.input}`}
                            />
                          </label>
                        ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleRollPrimaryAttack(false)}
                    className="flex-1 py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
                  >
                    <Dices className="w-4 h-4" /> Roll Primary Attack (1:100sd)
                  </button>

                  {presetKey === 'carakuss' && round === 1 && (
                    <button
                      type="button"
                      onClick={() => handleRollPrimaryAttack(true)}
                      className="py-3 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-xs font-semibold"
                    >
                      Use Rulebook Rolls (41 vs 68)
                    </button>
                  )}
                </div>

                {initiativeRolls && (
                  <div className={`p-3.5 rounded-xl border space-y-1.5 ${ui.card}`}>
                    <div className="text-xs font-mono uppercase font-bold text-emerald-400">
                      Turn Sequence
                    </div>
                    {initiativeRolls.map((r, i) => {
                      const charObj = combatants.find((c) => c.id === r.id);
                      return (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-xs py-1 border-b border-slate-800/50 last:border-0"
                        >
                          <span>
                            <span className="font-mono text-cyan-400 mr-2">#{i + 1}</span>
                            <span className="font-semibold">{r.name}</span>
                          </span>
                          <div className="flex items-center gap-2 font-mono">
                            <span>Roll: {r.roll}</span>
                            {charObj?.lockedOut ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                                LOCKED OUT
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px]">
                                ACTIVE
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <MathAuditPanel
                      mathAudit={buildPrimaryAttackMathAudit({
                        procedure,
                        rolls: initiativeRolls,
                        lockedOutIds: combatants.filter((c) => c.lockedOut).map((c) => c.id)
                      })}
                      label="Step 2 Initiative MathAudit"
                      compact
                    />
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-xs font-bold flex items-center gap-1.5"
                  >
                    Continue to Step 3: Action &amp; APs <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {attacker && attacker.controlMode === 'aiPC' && step >= 3 && (
              <div className="mb-4 p-3.5 rounded-xl border border-fuchsia-500/45 bg-fuchsia-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-mono font-bold text-fuchsia-300 flex items-center gap-1.5 uppercase">
                    <Bot className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
                    <span>
                      aiPC Companion Active — {attacker.name} ({(attacker.aiDoctrine || 'balanced').replace('_', ' ')})
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {attacker.aiPersona
                      ? `Directive: "${attacker.aiPersona}"`
                      : 'AI Game Master automatically selects cover, squad triage, target priority, and rolls digitally—or override manually below.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExecuteAiPcTurn}
                  className="px-4 py-2.5 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-bold font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0 shadow-lg shadow-fuchsia-500/20 cursor-pointer"
                >
                  <Bot className="w-4 h-4" aria-hidden="true" />
                  <span>Execute aiPC Turn</span>
                </button>
              </div>
            )}

            {step === 3 && attacker && target && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs uppercase text-cyan-400 font-semibold">
                      STEP 3 OF 5 // DECLARE ACTION &amp; SPEND APs
                    </span>
                    <h2 className="text-xl font-bold mt-0.5">
                      {attacker.name} → Targeting {target.name}
                    </h2>
                  </div>
                  {procedure > 1 && (
                    <div className="text-right font-mono">
                      <div className="text-xs text-cyan-400 font-bold">
                        {attacker.ap} / {attacker.maxAp} AP
                      </div>
                      <div className={`text-[10px] ${ui.subtle}`}>Agility Budget</div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={`p-3 rounded-xl border space-y-1.5 ${ui.card}`}>
                    <label className={`block text-[11px] font-mono uppercase ${ui.subtle}`}>
                      Equipped Weapon
                    </label>
                    <div className="flex items-center gap-2">
                      {(() => {
                        const activeWep = WEAPONS[attacker.weaponId];
                        const wepArt = activeWep ? resolveEquipmentArtForRecord({ name: activeWep.name }) : null;
                        if (!wepArt) return null;
                        const isCanon = wepArt.primary.provenance === PROVENANCE.CANON;
                        return (
                          <button
                            type="button"
                            onClick={() => setPreviewGearArt({ item: activeWep, art: wepArt })}
                            aria-label={`Inspect ${activeWep.name} illustration (${wepArt.primary.label})`}
                            title={`${wepArt.primary.label}${wepArt.hasBoth ? ' — click to compare Year 2239 Plate' : ''}`}
                            className={`print:hidden shrink-0 w-9 h-9 rounded-lg overflow-hidden border bg-slate-950 cursor-pointer transition-colors ${
                              isCanon
                                ? 'border-amber-400/70 hover:border-amber-300'
                                : 'border-cyan-500/40 hover:border-cyan-300'
                            }`}
                          >
                            <img
                              src={wepArt.primary.src}
                              alt={wepArt.primary.alt}
                              width={36}
                              height={36}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })()}
                      <select
                        value={attacker.weaponId}
                        onChange={(e) => {
                          const newWepId = e.target.value as WeaponId;
                          const newWep = WEAPONS[newWepId];
                          setEncounter((p) => ({
                            ...p,
                            combatants: p.combatants.map((c) =>
                              c.id === attacker.id
                                ? { ...c, weaponId: newWepId, ammo: newWep.maxAmmo }
                                : c
                            )
                          }));
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium ${ui.input}`}
                      >
                        {Object.values(WEAPONS).map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} (DIF {w.wepDif}, Mod {w.wepMod})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border space-y-1.5 ${ui.card}`}>
                    <label className={`block text-[11px] font-mono uppercase ${ui.subtle}`}>
                      Stance &amp; Cover (Table #3.4)
                    </label>
                    <select
                      value={attacker.stance}
                      onChange={(e) => {
                        const val = e.target.value as StanceKey;
                        const apCost = val === 'dodging' && procedure > 1 ? 9 : 0;
                        spendAttackerAP(apCost, `Assumed ${STANCES[val].label}`, {
                          patchCombatant: (c) => ({ ...c, stance: val })
                        });
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium ${ui.input}`}
                    >
                      {Object.entries(STANCES).map(([k, st]) => (
                        <option key={k} value={k}>
                          {st.label} (Shot +{st.marksmanMod} / Cover +{st.targetMod})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-2.5 ${ui.card}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Footprints className="w-4 h-4 text-amber-400" /> Movement &amp; Weapon Handling (per 5m)
                    </span>
                    {procedure === 3 && (
                      <label className="flex items-center gap-1.5 text-xs font-mono text-amber-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={silentMove}
                          onChange={(e) => setSilentMove(e.target.checked)}
                          className="rounded"
                        />
                        Silent Stealth Costs
                      </label>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleMoveRange(-5, 1, 10, 'Walk Closer 5m')}
                      className="p-2 rounded-lg border border-slate-700 hover:border-cyan-400 text-center"
                    >
                      <div className="font-semibold">Walk -5m</div>
                      <div className={`font-mono text-[10px] ${ui.subtle}`}>
                        {procedure === 1 ? 'Free' : `${procedure === 3 && silentMove ? 10 : 1} AP`}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveRange(-5, 3, 16, 'Run Closer 5m')}
                      className="p-2 rounded-lg border border-slate-700 hover:border-cyan-400 text-center"
                    >
                      <div className="font-semibold">Run -5m</div>
                      <div className={`font-mono text-[10px] ${ui.subtle}`}>
                        {procedure === 1 ? 'Free' : `${procedure === 3 && silentMove ? 16 : 3} AP`}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveRange(5, 4, 20, 'Sprint Back +5m')}
                      className="p-2 rounded-lg border border-slate-700 hover:border-cyan-400 text-center"
                    >
                      <div className="font-semibold">Sprint +5m</div>
                      <div className={`font-mono text-[10px] ${ui.subtle}`}>
                        {procedure === 1 ? 'Free' : `${procedure === 3 && silentMove ? 20 : 4} AP`}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={handleReloadWeapon}
                      className="p-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-center"
                    >
                      <div className="font-semibold">Reload Clip</div>
                      <div className="font-mono text-[10px]">
                        {procedure === 1 ? 'Free' : `${procedure === 3 && silentMove ? 17 : 11} AP`}
                      </div>
                    </button>
                  </div>
                </div>

                <div className={`p-3 rounded-xl border space-y-1.5 ${ui.card}`}>
                  <label className="text-xs font-bold flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-cyan-400" /> Attack Mode (Ranged vs Table #3.5.1 Brawling)
                  </label>
                  <select
                    value={selectedManeuver}
                    onChange={(e) => setSelectedManeuver(e.target.value as MeleeManeuverId)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium ${ui.input}`}
                  >
                    {Object.values(MELEE_MANEUVERS).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}{' '}
                        {m.ap > 0
                          ? `(${m.ap} AP, +${m.dmgBonus} Base Brawling Dmg)`
                          : `(${WEAPONS[attacker.weaponId]?.apCost} AP)`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleNextCombatant}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold ${ui.card}`}
                  >
                    Pass / End Turn
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-cyan-500/20"
                  >
                    Proceed to Step 4: Percent to Hit <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 4 && attacker && target && toHitMath && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs uppercase text-cyan-400 font-semibold">
                      STEP 4 OF 5 // MARKSMANSHIP &amp; HIT LOCATION
                    </span>
                    <h2 className="text-xl font-bold mt-0.5">
                      {attacker.name} Fires on {target.name}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-extrabold text-cyan-400">
                      {toHitMath.netToHit}%
                    </div>
                    <div className={`text-[10px] font-mono uppercase ${ui.subtle}`}>
                      Target To-Hit (≤ {toHitMath.netToHit})
                    </div>
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-2 ${ui.card}`}>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <Crosshair className="w-4 h-4 text-rose-400" /> Declare Aimed Body Segment
                    </label>
                    <span className={`text-[11px] font-mono ${ui.subtle}`}>
                      Placed Hit if roll &lt; {Math.max(1, toHitMath.netToHit - 20)} (&gt;20 under!)
                    </span>
                  </div>

                  <select
                    value={validAimedSegment}
                    onChange={(e) => setAimedSegment(e.target.value as SegmentKey)}
                    disabled={toHitMath.weapon.sightless}
                    className={`w-full px-2.5 py-2 rounded-lg border text-xs font-semibold ${ui.input} disabled:opacity-50`}
                  >
                    {(Object.keys(target.segments) as SegmentKey[]).map((segKey) => {
                      const seg = target.segments[segKey];
                      if (!seg) return null;
                      return (
                        <option key={segKey} value={segKey}>
                          {SEGMENT_LABELS[segKey]} ({seg.taken}/{seg.max} DP)
                        </option>
                      );
                    })}
                  </select>

                  {toHitMath.weapon.sightless && (
                    <p className="text-[11px] text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Sightless Wrist Laser equipped — hits always roll on Table #3.3.3 Random Hit!
                    </p>
                  )}
                </div>

                <div className={`rounded-xl border ${ui.card}`}>
                  <button
                    type="button"
                    onClick={() => setShowMathDrawer((s) => !s)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-mono font-semibold text-cyan-400"
                  >
                    <span>Show Canonical Table #3.1 / #3.2 Math Breakdown</span>
                    {showMathDrawer ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                  {showMathDrawer && (
                    <div className="px-3.5 pb-3 pt-1 border-t border-slate-800/60 space-y-1 font-mono text-[11px]">
                      {toHitMath.breakdown.map((line, i) => (
                        <div
                          key={i}
                          className={
                            i === toHitMath.breakdown.length - 1
                              ? 'text-emerald-400 font-bold pt-1'
                              : ui.subtle
                          }
                        >
                          • {line}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {diceMode === 'tabletop' && (
                  <div className={`p-3 rounded-xl border grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs ${ui.card}`}>
                    <label className="space-y-1">
                      <span className="block font-mono text-[10px] text-amber-400">
                        To-Hit (1:100sd)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={manualRolls.hitD100}
                        onChange={(e) => setManualRolls((p) => ({ ...p, hitD100: e.target.value }))}
                        className={`w-full px-2 py-1 rounded border font-mono ${ui.input}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className={`block font-mono text-[10px] ${ui.subtle}`}>
                        Rand Body (d100)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={manualRolls.locD100}
                        onChange={(e) => setManualRolls((p) => ({ ...p, locD100: e.target.value }))}
                        className={`w-full px-2 py-1 rounded border font-mono ${ui.input}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className={`block font-mono text-[10px] ${ui.subtle}`}>
                        L/R Side (d10)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={manualRolls.sideD10}
                        onChange={(e) => setManualRolls((p) => ({ ...p, sideD10: e.target.value }))}
                        className={`w-full px-2 py-1 rounded border font-mono ${ui.input}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className={`block font-mono text-[10px] ${ui.subtle}`}>
                        F/B Face (d10)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={manualRolls.faceD10}
                        onChange={(e) => setManualRolls((p) => ({ ...p, faceD10: e.target.value }))}
                        className={`w-full px-2 py-1 rounded border font-mono ${ui.input}`}
                      />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRollToHit}
                  className="w-full py-3 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20"
                >
                  <Crosshair className="w-4 h-4" />
                  {diceMode === 'tabletop'
                    ? `Resolve Shot (Roll = ${manualRolls.hitD100} vs ${toHitMath.netToHit}%)`
                    : `Fire / Execute Attack (Roll 1:100sd ≤ ${toHitMath.netToHit}%)`}
                </button>

                {hitOutcome && (
                  <div
                    className={`p-3.5 rounded-xl border ${
                      hitOutcome.isHit
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-xs font-bold">
                      <span>
                        1:100sd Roll: {hitOutcome.roll} vs {hitOutcome.netToHit}%
                      </span>
                      <span>
                        {hitOutcome.isHit
                          ? hitOutcome.isPlacedShot
                            ? 'PLACED DIRECT HIT!'
                            : 'RANDOM HIT (TABLE #3.3.3)'
                          : 'MISSED'}
                      </span>
                    </div>
                    {hitOutcome.isHit && hitOutcome.struckSegmentKey ? (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs">
                          Struck Location:{' '}
                          <strong>{SEGMENT_LABELS[hitOutcome.struckSegmentKey]}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep(5)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                        >
                          Step 5: Roll Damage <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs">
                          Missed by {Math.abs(hitOutcome.marginUnder)}. Fire again if APs remain, or pass turn!
                        </span>
                        <button
                          type="button"
                          onClick={handleNextCombatant}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-100 font-semibold text-xs"
                        >
                          Next Turn →
                        </button>
                      </div>
                    )}
                    <MathAuditPanel
                      mathAudit={{
                        engine: 'theEngine',
                        ruleset: 'Caudex Regulum',
                        rollSource: diceMode === 'tabletop' ? 'manual' : 'random',
                        rollsUsed: [
                          {
                            label: `To-Hit (${hitOutcome.weapon?.name || (WEAPONS[attacker?.weaponId] || WEAPONS.autolaser).name})`,
                            sides: 100,
                            value: hitOutcome.roll,
                            source: diceMode === 'tabletop' ? 'manual' : 'random'
                          },
                          ...(hitOutcome.randomDetails
                            ? [
                                {
                                  label: 'Random Hit Location (1:100sd)',
                                  sides: 100,
                                  value: hitOutcome.randomDetails.locD100,
                                  source: diceMode === 'tabletop' ? 'manual' : 'random'
                                },
                                {
                                  label: `Side (${hitOutcome.randomDetails.side})`,
                                  sides: 10,
                                  value: hitOutcome.randomDetails.sideD10,
                                  source: diceMode === 'tabletop' ? 'manual' : 'random'
                                },
                                {
                                  label: `Facing (${hitOutcome.randomDetails.facing})`,
                                  sides: 10,
                                  value: hitOutcome.randomDetails.faceD10,
                                  source: diceMode === 'tabletop' ? 'manual' : 'random'
                                }
                              ]
                            : [])
                        ],
                        tablesConsulted: [
                          'Table #3.1 (Base To-Hit)',
                          ...(procedure === 3 ? ['Table #3.2 (Percent Against)', 'Tables #3.4.1-#3.4.5 (Adversity)'] : []),
                          ...(hitOutcome.randomDetails ? ['Table #3.3.3 (Random Hit Location)'] : [])
                        ],
                        modifiers: [
                          { label: 'Marksmanship', value: toHitMath.marksmanship },
                          { label: 'Base To-Hit', value: `${toHitMath.baseToHit}%`, source: 'Table #3.1' },
                          { label: 'Percent Against', value: `-${toHitMath.percentAgainst}%`, source: 'Table #3.2' }
                        ],
                        formulas: [
                          ...toHitMath.breakdown,
                          `To-Hit: 1:100sd = ${hitOutcome.roll} vs ${hitOutcome.netToHit}% => ${hitOutcome.isHit ? `HIT (margin ${hitOutcome.marginUnder})` : 'MISS'}`
                        ],
                        effectiveTarget: hitOutcome.netToHit
                      }}
                      label="Step 4 Attack MathAudit"
                      compact
                    />
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div>
                  <span className="font-mono text-xs uppercase text-cyan-400 font-semibold">
                    STEP 5 OF 5 // TISSUE DAMAGE &amp; SEGMENT TRAUMA
                  </span>
                  <h2 className="text-xl font-bold mt-0.5">Resolve Table #3.3 Damage</h2>
                </div>

                {!hitOutcome || !hitOutcome.isHit || !hitOutcome.weapon || !hitOutcome.struckSegmentKey ? (
                  <div className={`p-4 rounded-xl border text-xs space-y-2 ${ui.card}`}>
                    <p>No active hit is waiting for damage resolution yet.</p>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold"
                    >
                      ← Back to Step 4 (Percent to Hit)
                    </button>
                  </div>
                ) : (
                  <>
                    {(() => {
                      const preview = calcTable3_3(hitOutcome.weapon.wepMod, encounter.rangeM);
                      const targetArmor = ARMORS[target.armorId] || ARMORS.none;
                      const covered = targetArmor.covers.includes(hitOutcome.struckSegmentKey);
                      return (
                        <div className={`p-3.5 rounded-xl border space-y-2 font-mono text-xs ${ui.card}`}>
                          <div className="text-cyan-400 font-bold">
                            Table #3.3 Cross-Reference ({hitOutcome.weapon.name} @ {encounter.rangeM}m)
                          </div>
                          <div>
                            Wep Mod {hitOutcome.weapon.wepMod} Columns:{' '}
                            {preview.parts.map((p) => `(${p.col}→${p.dmg})`).join(' + ')} ={' '}
                            <span className="text-amber-400 font-bold">{preview.total} Tissue DP</span>
                          </div>
                          <div className={ui.subtle}>
                            Struck Segment: {target.name}&rsquo;s{' '}
                            {SEGMENT_LABELS[hitOutcome.struckSegmentKey]} (Max{' '}
                            {target.segments[hitOutcome.struckSegmentKey]?.max} DP) •{' '}
                            {covered && procedure > 1
                              ? `${targetArmor.name} active`
                              : 'Unarmoured segment'}
                          </div>
                        </div>
                      );
                    })()}

                    {!damageOutcome ? (
                      <button
                        type="button"
                        onClick={handleApplyDamage}
                        className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                      >
                        <Zap className="w-4 h-4" /> Apply Tissue Damage to {target.name}
                      </button>
                    ) : (
                      <div
                        className={`p-4 rounded-xl border space-y-2 ${
                          damageOutcome.disabled
                            ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-xs font-bold">
                          <span>Net Penetrating Damage: {damageOutcome.netDamage} DP</span>
                          <span>
                            Segment Trauma: {damageOutcome.newTaken}/{damageOutcome.maxDP} DP (
                            {damageOutcome.pctDamage}%)
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed">
                          {damageOutcome.prismReflected &&
                            'Reflective Prism Suit bounced 100% of the laser pulse!'}
                          {damageOutcome.organRisk &&
                            'CRITICAL ORGAN TRAUMA (≥100% Vital Segment)! Target collapses into immediate shock and requires urgent triage.'}
                          {!damageOutcome.organRisk &&
                            damageOutcome.disabled &&
                            `SEGMENT DISABLED (${damageOutcome.pctDamage}% ≥ 100%)! ${target.name}'s ${SEGMENT_LABELS[damageOutcome.struckSegmentKey]} has lost all functionality.`}
                          {!damageOutcome.disabled &&
                            damageOutcome.severe &&
                            `SEVERE WOUND (50–99%): Inflicts +10 Adverse Wound Modifier on ${target.name}'s future actions.`}
                          {!damageOutcome.disabled &&
                            !damageOutcome.severe &&
                            !damageOutcome.prismReflected &&
                            'FLESH / MINOR WOUND (<50%): Painful burn/graze, but limb remains functional.'}
                        </p>
                        <MathAuditPanel
                          mathAudit={{
                            engine: 'theEngine',
                            ruleset: 'Caudex Regulum',
                            rollSource: diceMode === 'tabletop' ? 'manual' : 'random',
                            rollsUsed: [],
                            tablesConsulted: [
                              'Table #3.3 (Tissue Damage)',
                              'Table #1.5 (Body Segment Damage)',
                              ...(damageOutcome.armorAbsorbed > 0 || damageOutcome.prismReflected
                                ? ['Table #3.5 (Armor Mitigation)']
                                : []),
                              ...(damageOutcome.organRisk ? ['Table #3.3.1 (Organ Trauma)'] : [])
                            ],
                            modifiers: [
                              {
                                label: 'Weapon Mod',
                                value: hitOutcome.weapon.wepMod,
                                source: hitOutcome.weapon.name
                              },
                              { label: 'Range', value: `${encounter.rangeM}m` },
                              { label: 'Raw Tissue DP', value: damageOutcome.rawDamage, source: 'Table #3.3' },
                              {
                                label: 'Armor Soak',
                                value: damageOutcome.prismReflected
                                  ? '100% (Prism Reflect)'
                                  : -damageOutcome.armorAbsorbed,
                                source: (ARMORS[target.armorId] || ARMORS.none).name
                              },
                              {
                                label: 'Struck Segment',
                                value: `${SEGMENT_LABELS[damageOutcome.struckSegmentKey]} (${damageOutcome.newTaken}/${damageOutcome.maxDP} DP)`,
                                source: 'Table #1.5'
                              }
                            ],
                            formulas: [
                              `Table #3.3 (${hitOutcome.weapon.wepMod} @ ${encounter.rangeM}m): ${damageOutcome.tableParts.map((p) => `col ${p.col} -> ${p.dmg}`).join(' + ')} = ${damageOutcome.rawDamage} DP`,
                              `Net DP = max(0, ${damageOutcome.rawDamage} - ${damageOutcome.armorAbsorbed}) = ${damageOutcome.netDamage} DP${damageOutcome.prismReflected ? ' (Prism Suit reflected)' : ''}`,
                              `Segment Trauma = (${damageOutcome.prevTaken} + ${damageOutcome.netDamage}) / ${damageOutcome.maxDP} = ${damageOutcome.pctDamage}%${damageOutcome.organRisk ? ' [ORGAN TRAUMA]' : damageOutcome.disabled ? ' [DISABLED]' : damageOutcome.severe ? ' [SEVERE]' : ''}`
                            ],
                            effectiveTarget: damageOutcome.maxDP
                          }}
                          label="Step 5 Damage MathAudit"
                          compact
                        />
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHitOutcome(null);
                          setDamageOutcome(null);
                          setStep(4);
                        }}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${ui.card} hover:border-cyan-400`}
                      >
                        Fire Follow-Up Shot ({attacker.ap} AP left)
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleNextCombatant}
                          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" /> Next Combatant Turn
                        </button>
                        <button
                          type="button"
                          onClick={handleNextRound}
                          className="px-3.5 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-xs font-bold"
                        >
                          Advance to Round {round + 1}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT RAIL */}
        <section className="lg:col-span-12 xl:col-span-4 flex flex-col gap-4">
          <div className={`rounded-2xl border p-4 space-y-3 ${ui.panel}`}>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider font-bold text-amber-400 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" /> GM Read-Aloud Story Prompt
              </span>
              <button
                type="button"
                onClick={() => copyText('narration', narration.text)}
                className={`text-xs px-2 py-1 rounded-lg border ${ui.card} hover:border-amber-400 flex items-center gap-1`}
              >
                {copiedId === 'narration' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
              <div className="text-xs font-bold text-amber-300">{narration.title}</div>
              <p className="text-sm leading-relaxed italic">&ldquo;{narration.text}&rdquo;</p>
            </div>

            <div className={`text-xs flex items-start gap-2 ${ui.subtle}`}>
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-cyan-400">Newbie GM Coach:</strong> {narration.coachTip}
              </span>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 space-y-2.5 ${ui.panel}`}>
            <div className="font-mono text-xs uppercase tracking-wider font-bold text-emerald-400 flex items-center gap-1.5">
              <Shield className="w-4 h-4" /> Active Lore &amp; Rules Guardrails
            </div>

            <div className="space-y-2">
              {activeGuardrails.map((tip, idx) => (
                <div key={idx} className={`p-3 rounded-xl border text-xs space-y-1 ${ui.card}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-bold">
                      {tip.badge}
                    </span>
                    <span className="font-bold">{tip.title}</span>
                  </div>
                  <p className={`leading-relaxed ${ui.subtle}`}>{tip.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={`rounded-2xl border p-4 flex-1 flex flex-col ${ui.panel}`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-mono text-xs uppercase tracking-wider font-bold text-cyan-400">
                Session Combat Log ({combatLog.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const origin =
                      typeof window !== 'undefined' && window.location?.origin
                        ? window.location.origin
                        : 'https://genesisrpg.com';
                    const md = formatCombatLogRedditMarkdown({
                      encounter,
                      presetKey,
                      procedure,
                      round,
                      combatLog,
                      weaponsMap: WEAPONS,
                      segmentLabels: SEGMENT_LABELS,
                      origin
                    });
                    copyText('reddit_log', md);
                    trackEvent('combat_log_share', {
                      engine_module: 'combat',
                      preset: presetKey,
                      procedure_level: procedure,
                      rounds_played: round,
                      share_method: 'reddit_markdown'
                    });
                  }}
                  className={`text-xs px-2 py-1 rounded-lg border ${ui.card} hover:border-orange-400 text-orange-300 flex items-center gap-1`}
                  title="Copy Reddit Markdown Combat Recap"
                >
                  {copiedId === 'reddit_log' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied MD
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-orange-400" /> Reddit MD
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      'log',
                      combatLog
                        .slice()
                        .reverse()
                        .map((l) => `[R${l.round} ${l.tag}] ${l.text}`)
                        .join('\n')
                    )
                  }
                  className={`text-xs px-2 py-1 rounded-lg border ${ui.card} hover:border-cyan-400 flex items-center gap-1`}
                >
                  {copiedId === 'log' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied Log
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Export Log
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1 font-mono text-[11px]">
              {combatLog.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-2 rounded-lg border ${ui.card} flex items-start gap-2`}
                >
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-bold text-[10px] shrink-0">
                    R{entry.round} {entry.tag}
                  </span>
                  <span className="leading-snug">{entry.text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* ADD COMBATANT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-5 space-y-4 ${ui.panel}`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[11px] uppercase text-cyan-400 font-bold">
                  Table #1.3 &amp; #1.5 Spawner
                </span>
                <h3 className="text-lg font-bold">Add Party Member or Quick NPC</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className={`p-1.5 rounded-lg border ${ui.card}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCombatant} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Combatant Name</label>
                <input
                  type="text"
                  required
                  value={newNpc.name}
                  onChange={(e) => setNewNpc((p) => ({ ...p, name: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border ${ui.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Faction</label>
                  <select
                    value={newNpc.faction}
                    onChange={(e) => setNewNpc((p) => ({ ...p, faction: e.target.value as Faction }))}
                    className={`w-full px-2.5 py-2 rounded-lg border ${ui.input}`}
                  >
                    <option value="hostile">Hostile / Opponent</option>
                    <option value="party">Player Party / Ally</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Species (Table #1.3)</label>
                  <select
                    value={newNpc.race}
                    onChange={(e) =>
                      setNewNpc((p) => ({ ...p, race: e.target.value as CanonicalSpeciesName }))
                    }
                    className={`w-full px-2.5 py-2 rounded-lg border ${ui.input}`}
                  >
                    {(Object.keys(RACES) as CanonicalSpeciesName[]).map((rKey) => (
                      <option key={rKey} value={rKey}>
                        {rKey}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Equipped Weapon</label>
                  <select
                    value={newNpc.weaponId}
                    onChange={(e) =>
                      setNewNpc((p) => ({ ...p, weaponId: e.target.value as WeaponId }))
                    }
                    className={`w-full px-2.5 py-2 rounded-lg border ${ui.input}`}
                  >
                    {Object.values(WEAPONS).map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Armour</label>
                  <select
                    value={newNpc.armorId}
                    onChange={(e) =>
                      setNewNpc((p) => ({ ...p, armorId: e.target.value as ArmorId }))
                    }
                    className={`w-full px-2.5 py-2 rounded-lg border ${ui.input}`}
                  >
                    {Object.values(ARMORS).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`p-2.5 rounded-xl border font-mono text-[11px] ${ui.card}`}>
                Auto-Populated Table #1.3 Averages: PS {RACES[newNpc.race].avg.PS} • AG{' '}
                {RACES[newNpc.race].avg.AG} • CO {RACES[newNpc.race].avg.CO} • PR{' '}
                {RACES[newNpc.race].avg.PR} • AIM {RACES[newNpc.race].avg.AIM}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl border font-semibold ${ui.card}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Spawn Combatant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {previewGearArt && (
        <EquipmentArtLightbox
          item={previewGearArt.item}
          art={previewGearArt.art}
          onClose={() => setPreviewGearArt(null)}
        />
      )}
    </div>
  );
}
