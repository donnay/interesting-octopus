import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  ALERTNESS_STATES,
  SEGMENT_LABELS,
  STANCES,
  WEAPONS
} from '../engine/catalog.js';
import {
  advanceTurnOrRound,
  applyTriage,
  getWoundStats,
  performActionAp,
  previewToHit,
  resolveAttackAndDamage,
  resolvePrimaryAttack,
  resolveSurprise
} from '../engine/mechanics.js';
import { createPresetEncounter } from '../engine/presets.js';
import type {
  EncounterState,
  OrganDamageBreakdown,
  ProcedureTier,
  SegmentKey,
  StanceKey
} from '../engine/types.js';
import {
  decodeCarakussStateToken,
  encodeCarakussStateToken,
  StateTokenError,
  type DemoPlayerRole,
  type DemoRollMode
} from './stateToken.js';

export const CARAKUSS_DEMO_SERVICE_NAME = 'theEngine-carakuss-demo';
export const CARAKUSS_DEMO_VERSION = '1.31.0';
export const CARAKUSS_DEMO_RESOURCE_URI = 'genesis://demo/carakuss-dawn';
export const CARAKUSS_DEMO_PROMPT_NAME = 'play_carakuss_dawn';

const ACTOR_TO_ID: Record<'vaughn' | 'nixole' | 'aracnian_ally', string> = {
  vaughn: 'vaughn',
  nixole: 'nixole',
  aracnian_ally: 'ktchk'
};

function mapTargetLocation(raw?: string): {
  segmentKey: SegmentKey;
  subLocation: 'shoulder' | 'standard';
  label: string;
} {
  const norm = (raw || 'right_shoulder').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'right_shoulder' || norm === 'shoulder') {
    return { segmentKey: 'rightArm', subLocation: 'shoulder', label: 'Right Shoulder' };
  }
  if (norm === 'left_shoulder') {
    return { segmentKey: 'leftArm', subLocation: 'shoulder', label: 'Left Shoulder' };
  }
  if (norm === 'head' || norm === 'upper_head' || norm === 'lower_head') {
    return { segmentKey: 'head', subLocation: 'standard', label: 'Head' };
  }
  if (norm === 'neck') {
    return { segmentKey: 'neck', subLocation: 'standard', label: 'Neck' };
  }
  if (norm === 'upper_torso' || norm === 'chest' || norm === 'center_mass' || norm === 'torso') {
    return { segmentKey: 'upperTorso', subLocation: 'standard', label: 'Upper Torso (Center Mass)' };
  }
  if (norm === 'mid_torso') {
    return { segmentKey: 'midTorso', subLocation: 'standard', label: 'Mid Torso' };
  }
  if (norm === 'lower_torso' || norm === 'abdomen') {
    return { segmentKey: 'lowerTorso', subLocation: 'standard', label: 'Lower Torso' };
  }
  if (norm === 'left_arm') {
    return { segmentKey: 'leftArm', subLocation: 'standard', label: 'Left Arm' };
  }
  if (norm === 'right_arm') {
    return { segmentKey: 'rightArm', subLocation: 'standard', label: 'Right Arm' };
  }
  if (norm === 'left_leg') {
    return { segmentKey: 'leftLeg', subLocation: 'standard', label: 'Left Leg' };
  }
  if (norm === 'right_leg' || norm === 'legs') {
    return { segmentKey: 'rightLeg', subLocation: 'standard', label: 'Right Leg' };
  }
  return { segmentKey: 'upperTorso', subLocation: 'standard', label: 'Upper Torso' };
}

function summarizeCombatants(
  state: EncounterState,
  organDamageByActor: Partial<Record<string, OrganDamageBreakdown>>
) {
  return state.combatants.map((c) => {
    const wep = WEAPONS[c.weaponId];
    const wounds = getWoundStats(c);
    const injuredSegments = Object.entries(c.segments)
      .filter(([, seg]) => seg && seg.taken > 0)
      .map(([k, seg]) => ({
        segment: k,
        label: SEGMENT_LABELS[k as SegmentKey],
        takenDP: seg!.taken,
        maxDP: seg!.max,
        pctDamage: Math.round((seg!.taken / seg!.max) * 100),
        disabled: seg!.taken >= seg!.max
      }));
    const organ = organDamageByActor[c.id];
    const surpriseAvg = Math.round(
      (c.stats.PR + (ALERTNESS_STATES[c.alertness]?.againstMod ?? 25)) / 2
    );

    return {
      actor: c.id === 'ktchk' ? 'aracnian_ally' : c.id,
      id: c.id,
      name: c.name,
      species: c.race,
      role: c.role,
      faction: c.faction,
      awake: c.awake,
      lockedOutThisRound: c.lockedOut,
      apRemaining: c.ap,
      maxAp: c.maxAp,
      alertness: c.alertness,
      surpriseThresholdProc2And3: surpriseAvg,
      stance: c.stance,
      stanceLabel: STANCES[c.stance]?.label ?? c.stance,
      weapon: {
        id: wep.id,
        name: wep.name,
        ammoRemaining: c.ammo,
        maxAmmo: wep.maxAmmo,
        apCostPerShot: state.procedure === 1 ? 0 : wep.apCost,
        wepDif: wep.wepDif,
        wepMod: wep.wepMod
      },
      stats: c.stats,
      woundPenaltyAdversity: wounds.penalty,
      injuredSegments,
      ...(organ ? { organSystemTrauma: organ } : {})
    };
  });
}

function computeLegalActions(
  state: EncounterState,
  organDamageByActor: Partial<Record<string, OrganDamageBreakdown>>
): string[] {
  if (state.round === 1 && !state.surpriseResolved) {
    return [
      'Call `carakuss_resolve_surprise_and_initiative` to roll Step 1 (Surprise) and Step 2 (Primary Attack) for Round 1.',
      'Or call `carakuss_switch_procedure` (1, 2, or 3) to compare Space Opera, Tactical, and Hardcore Simulation.'
    ];
  }
  if (state.round >= 2 && state.step === 2 && state.initiativeOrder.length === 0) {
    return [
      `Call \`carakuss_resolve_surprise_and_initiative\` to roll Round ${state.round} Step 2 (Primary Attack initiative).`
    ];
  }

  const actions: string[] = [];
  const nixole = state.combatants.find((c) => c.id === 'nixole');
  const nixoleOrgan = organDamageByActor.nixole;
  if (nixole && nixoleOrgan?.clinicallyDead && !state.nixoleStabilized) {
    actions.push(
      'URGENT (4-hour clinical death window): Call `carakuss_execute_action` with `actor: "aracnian_ally"` (once awake in Round 2) and `actionType: "stabilize_with_grim_reaper"` to attach the camp ship\'s Low Kaa-compatible Grim Reaper bio-stabilizer!'
    );
  }

  state.combatants
    .filter((c) => c.awake && !c.lockedOut && c.ap > 0)
    .forEach((c) => {
      const actorLabel = c.id === 'ktchk' ? 'aracnian_ally' : c.id;
      actions.push(
        `Call \`carakuss_execute_action\` for \`actor: "${actorLabel}"\` (${c.ap} AP, ${c.ammo} ammo): "aimed_shot", "fire_weapon", "take_cover", "move", or "draw_or_reload" (set \`endTurn: true\` when finished acting).`
      );
    });

  if (actions.length === 0) {
    actions.push(
      'Call `carakuss_resolve_surprise_and_initiative` to advance to the next round and replenish Agility Points.'
    );
  }
  return actions;
}

// ============================================================================
// DETERMINISTIC DEMO TOOL HANDLERS (PURE TYPESCRIPT, ZERO DB / ZERO LLM)
// ============================================================================

export const StartEncounterInputSchema = z.object({
  playerRole: z
    .enum(['nixole', 'vaughn', 'observer'])
    .optional()
    .describe('Which role the human player controls ("nixole" default, "vaughn", or "observer").'),
  procedureLevel: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .optional()
    .describe('Caudex Regulum Procedure complexity tier: 1 (Space Opera), 2 (Tactical), or 3 (Hardcore Simulation, default 3).'),
  mode: z
    .enum(['live_dice', 'rulebook_benchmark'])
    .optional()
    .describe('"live_dice" (random d100 rolls, default) or "rulebook_benchmark" (exact Caudex Regulum Combat Example rolls: 21/46 Surprise, 41/68 Primary, 35 Hit -> 27 DP -> 123% shoulder, 97 Miss).')
});

export function executeCarakussStartEncounter(
  rawInput: z.infer<typeof StartEncounterInputSchema> = {},
  secretOverride?: string
) {
  const playerRole: DemoPlayerRole = rawInput.playerRole ?? 'nixole';
  const procedureLevel: ProcedureTier = rawInput.procedureLevel ?? 3;
  const mode: DemoRollMode = rawInput.mode ?? 'live_dice';

  const state = createPresetEncounter('carakuss', procedureLevel);
  const vaughnPreview = previewToHit(state, { attackerId: 'vaughn', targetId: 'nixole' });
  const nixolePreview = previewToHit(state, { attackerId: 'nixole', targetId: 'vaughn' });

  const stateToken = encodeCarakussStateToken(
    {
      state,
      playerRole,
      mode,
      vaughnShotsRound1: 0,
      organDamageByActor: {}
    },
    { secret: secretOverride }
  );

  return {
    engine: 'theEngine',
    scenario: 'Carakuss Dawn Ambush (Caudex Regulum Canonical Walkthrough)',
    playerRole,
    aiRole:
      playerRole === 'nixole'
        ? 'Game Master + Vaughn Marie Pendleton (Stalking Mercenary)'
        : playerRole === 'vaughn'
          ? 'Game Master + CCOP Officer Nixole & K\'tchk (Blue Aracnian Scout)'
          : 'Game Master conducting all combatants',
    procedureLevel,
    mode,
    setting: {
      planet: 'Carakuss (Constella B system, Quadrant C25-1)',
      environment:
        'Pre-dawn tropical forest clearing, 8°C ambient mist (30°C below Low Kaa body temperature; Situational Adversity = 19 in Procedure 3)',
      rangeMeters: 5.5,
      campSupport:
        'Main CCOP camp 5m behind Nixole with sleeping Blue Aracnian scout K\'tchk (waking threshold 81 in Procedure 3) and spacecraft carrying a Low Kaa-compatible Grim Reaper bio-stabilizer.'
    },
    sensoryBriefing: {
      sight:
        'Carakuss’s three red moons fade above the dripping canopy while Nixole’s anodized silver CCOP triangle glints faintly beside the dying camp thermal-unit, 5.5 meters from the tree where Vaughn raises a Fusion Rifle.',
      sound:
        'Dead-still pre-dawn jungle hush broken only by condensation pattering onto broad fern fronds and the faint hum of a charging fusion cell.',
      smell: 'Cold 8°C humus, wet bark, and the metallic tang of night mist.',
      narrationCue:
        'Set the scene vividly in 2–3 sentences, display the initial tactical HUD (5.5m range, Procedure tier, APs), and prompt to roll Step 1 Surprise & Step 2 Initiative!'
    },
    combatants: summarizeCombatants(state, {}),
    toHitPreview: {
      vaughnVsNixole: {
        weapon: 'Fusion Rifle (WEP DIF 55, Wep Mod 215)',
        aimedTarget: 'Right Shoulder (22 max DP)',
        marksmanship: vaughnPreview.marksmanship,
        baseToHitPct: vaughnPreview.baseToHit,
        adversityMod: vaughnPreview.adversityMod,
        percentAgainst: vaughnPreview.percentAgainst,
        netToHitPct: vaughnPreview.netToHit
      },
      nixoleVsVaughn: {
        weapon: 'Auto Pistol (40 shots, WEP DIF 65, Wep Mod 115)',
        marksmanship: nixolePreview.marksmanship,
        baseToHitPct: nixolePreview.baseToHit,
        adversityMod: nixolePreview.adversityMod,
        percentAgainst: nixolePreview.percentAgainst,
        netToHitPct: nixolePreview.netToHit
      }
    },
    legalNextActions: computeLegalActions(state, {}),
    mathAudit: {
      engine: 'theEngine',
      zeroLlmMath: true,
      tablesConsulted: ['Table #3.1 Percent To-Hit', 'Table #3.2 Percent Against', 'Table #3.4.1–#3.4.5 Adversity'],
      formulas: vaughnPreview.breakdown
    },
    fullSuiteUrl: 'https://genesisrpg.com/machina/',
    stateToken
  };
}

export const ResolveSurpriseAndInitiativeSchema = z.object({
  stateToken: z.string().min(10).describe('HMAC-signed stateToken returned by the previous tool call.'),
  manualRolls: z
    .object({
      vaughnSurprise: z.number().int().min(1).max(100).optional(),
      nixoleSurprise: z.number().int().min(1).max(100).optional(),
      vaughnPrimary: z.number().int().min(1).max(100).optional(),
      nixolePrimary: z.number().int().min(1).max(100).optional(),
      aracnianPrimary: z.number().int().min(1).max(100).optional(),
      partyWakeRolls: z
        .union([
          z.object({ ktchk: z.number().int().min(1).max(100).optional() }),
          z.array(z.number().int().min(1).max(100))
        ])
        .optional()
    })
    .optional()
    .describe('Optional physical tabletop d100 rolls overriding random/benchmark dice.')
});

export function executeCarakussResolveSurpriseAndInitiative(
  input: z.infer<typeof ResolveSurpriseAndInitiativeSchema>,
  secretOverride?: string
) {
  const session = decodeCarakussStateToken(input.stateToken, { secret: secretOverride });
  let current = session.state;

  // If called at the end of a round when combatants finished acting, advance to Round 2+ first
  if (current.round === 1 && current.surpriseResolved && current.step >= 4) {
    current = advanceTurnOrRound(current, 'next_round').state;
  }

  const useBenchmark = session.mode === 'rulebook_benchmark' && current.round === 1;
  const wakeRollFromInput = Array.isArray(input.manualRolls?.partyWakeRolls)
    ? input.manualRolls?.partyWakeRolls[0]
    : input.manualRolls?.partyWakeRolls?.ktchk;

  const surpriseManual: Record<string, number> = {};
  if (input.manualRolls?.vaughnSurprise !== undefined) {
    surpriseManual.vaughn = input.manualRolls.vaughnSurprise;
  } else if (useBenchmark) {
    surpriseManual.vaughn = 21;
  }
  if (input.manualRolls?.nixoleSurprise !== undefined) {
    surpriseManual.nixole = input.manualRolls.nixoleSurprise;
  } else if (useBenchmark) {
    surpriseManual.nixole = 46;
  }
  if (wakeRollFromInput !== undefined) {
    surpriseManual.ktchk = wakeRollFromInput;
  } else if (useBenchmark) {
    surpriseManual.ktchk = 38;
  }

  let surpriseOutput: ReturnType<typeof resolveSurprise> | null = null;
  if (current.round === 1 && !current.surpriseResolved) {
    surpriseOutput = resolveSurprise(current, {
      manualRolls: Object.keys(surpriseManual).length > 0 ? surpriseManual : undefined
    });
    current = surpriseOutput.state;
  }

  // Resolve Step 2 Primary Attack (in Round 1 we also compute the canonical Round 2 initiative preview!)
  const primaryManual: Record<string, number> = {};
  if (input.manualRolls?.vaughnPrimary !== undefined) {
    primaryManual.vaughn = input.manualRolls.vaughnPrimary;
  } else if (useBenchmark) {
    primaryManual.vaughn = 41;
  }
  if (input.manualRolls?.nixolePrimary !== undefined) {
    primaryManual.nixole = input.manualRolls.nixolePrimary;
  } else if (useBenchmark) {
    primaryManual.nixole = 68;
  }
  if (input.manualRolls?.aracnianPrimary !== undefined) {
    primaryManual.ktchk = input.manualRolls.aracnianPrimary;
  } else if (useBenchmark) {
    primaryManual.ktchk = 74;
  }

  const initOutput = resolvePrimaryAttack(current, {
    manualRolls: Object.keys(primaryManual).length > 0 ? primaryManual : undefined
  });
  current = initOutput.state;

  const vaughnInit = initOutput.rolls.find((r) => r.id === 'vaughn')?.roll ?? null;
  const nixoleInit = initOutput.rolls.find((r) => r.id === 'nixole')?.roll ?? null;
  const initDiff =
    vaughnInit !== null && nixoleInit !== null ? Math.abs(nixoleInit - vaughnInit) : null;
  const ktchkWake = surpriseOutput?.entries.find((e) => e.id === 'ktchk') ?? null;

  const nextToken = encodeCarakussStateToken(
    {
      state: current,
      playerRole: session.playerRole,
      mode: session.mode,
      vaughnShotsRound1: session.vaughnShotsRound1,
      organDamageByActor: session.organDamageByActor
    },
    { secret: secretOverride }
  );

  const surpriseWinner = current.combatants.find((c) => c.id === current.surpriseWinnerId);
  const sensoryCue = surpriseOutput
    ? surpriseWinner?.id === 'vaughn'
      ? 'A twig snaps a fraction too late—Nixole spins toward the dark tree trunk with numb 8°C fingers reaching for her Auto Pistol, but Vaughn’s Fusion Rifle is already shouldered and glowing violet-white!'
      : surpriseWinner?.id === 'nixole'
        ? 'Nixole’s Low Kaa low-light pupils flare wide in the red moonlight—catching the glint of gunmetal behind the bark an instant before Vaughn can line up her sights!'
        : 'Boot-leather scrapes wet moss just as Nixole pivots—both fighters lock eyes across 5.5 meters of drifting jungle mist!'
    : `Round ${current.round} erupts across the ${current.rangeM}m clearing as fresh Agility Points surge and weapons track through the mist!`;

  return {
    engine: 'theEngine',
    round: current.round,
    procedureLevel: current.procedure,
    step1Surprise: surpriseOutput
      ? {
          resolved: true,
          winnerActor: surpriseOutput.winnerId,
          soleAttackerRound1: surpriseOutput.winnerId,
          summary: surpriseOutput.summary,
          rolls: surpriseOutput.entries,
          campWakeCheck: ktchkWake
            ? {
                actor: 'aracnian_ally',
                name: "K'tchk (Blue Aracnian Scout)",
                wakingThreshold: ktchkWake.threshold,
                roll: ktchkWake.roll,
                wokeUp: Boolean(ktchkWake.wokeUp),
                note: ktchkWake.note
              }
            : null
        }
      : {
          resolved: false,
          note: `Skipped in Round ${current.round} (Step 1 Surprise applies to Round 1 only).`
        },
    step2PrimaryAttack: {
      rolls: initOutput.rolls,
      activeTurnOrder: initOutput.initiativeOrder.map((id) =>
        id === 'ktchk' ? 'aracnian_ally' : id
      ),
      lockedOutActors: initOutput.lockedOutIds.map((id) =>
        id === 'ktchk' ? 'aracnian_ally' : id
      ),
      marginDifferenceNixoleVsVaughn: initDiff,
      exceeds30LockoutThreshold: initDiff !== null ? initDiff > 30 : false,
      round2Note:
        current.round === 1 && current.surpriseWinnerId === 'vaughn'
          ? `Vaughn claims the sole attack of Round 1 via Surprise. Primary Attack rolls (Nixole ${nixoleInit ?? '—'} vs Vaughn ${vaughnInit ?? '—'}, diff ${initDiff ?? '—'} <= 30) mean Nixole will seize the first counter-attack in Round 2 if she remains conscious!`
          : initOutput.summary
    },
    sensoryNarrationCue: sensoryCue,
    combatants: summarizeCombatants(current, session.organDamageByActor),
    legalNextActions: computeLegalActions(current, session.organDamageByActor),
    mathAudit: {
      engine: 'theEngine',
      zeroLlmMath: true,
      rollSource:
        input.manualRolls !== undefined
          ? 'manual'
          : useBenchmark
            ? 'rulebook_benchmark'
            : 'live_dice',
      tablesConsulted: [
        'Table #3.4.2 Alertness Against (Surprise)',
        'Step 2 Primary Attack (+30 Margin Lockout Rule)'
      ],
      formulas: [
        ...(surpriseOutput
          ? surpriseOutput.entries.map(
              (e) => `${e.name}: Threshold ${e.threshold}%, Roll ${e.roll ?? 'N/A'} -> ${e.note}`
            )
          : []),
        initOutput.summary
      ]
    },
    stateToken: nextToken
  };
}

export const ExecuteActionSchema = z.object({
  stateToken: z.string().min(10).describe('HMAC-signed stateToken from the previous step.'),
  actor: z
    .enum(['vaughn', 'nixole', 'aracnian_ally'])
    .describe('Combatant executing the action ("vaughn", "nixole", or "aracnian_ally" for K\'tchk).'),
  actionType: z
    .enum([
      'fire_weapon',
      'aimed_shot',
      'take_cover',
      'move',
      'draw_or_reload',
      'stabilize_with_grim_reaper'
    ])
    .describe('Canonical Step 3–5 combat action to execute.'),
  targetLocation: z
    .string()
    .optional()
    .describe('Target anatomy (e.g. "right_shoulder", "torso", "center_mass", "head", "right_leg"). Defaults to "right_shoulder" for Vaughn in Round 1.'),
  shots: z
    .union([z.literal(1), z.literal(2)])
    .optional()
    .describe('Number of shots to fire in this volley (1 or 2, default 1).'),
  deltaRangeMeters: z
    .number()
    .min(-25)
    .max(25)
    .optional()
    .describe('For "move": negative closes distance (e.g. -3), positive retreats toward camp/trees (e.g. +5).'),
  coverLevel: z
    .enum(['quarter', 'half', 'three_quarter', 'dodge', 'steadied'])
    .optional()
    .describe('For "take_cover": desired cover/stance ("quarter", "half", "three_quarter", "dodge", or "steadied").'),
  endTurn: z
    .boolean()
    .optional()
    .describe('Set true when this actor is finished spending AP so initiative advances to the next actor or next round.'),
  manualRolls: z
    .object({
      hitRolls: z.array(z.number().int().min(1).max(100)).optional(),
      hitD100: z.number().int().min(1).max(100).optional(),
      locD100: z.number().int().min(1).max(100).optional(),
      sideD10: z.number().int().min(1).max(10).optional(),
      faceD10: z.number().int().min(1).max(10).optional(),
      nextRoundPrimaryRolls: z
        .record(z.string(), z.number().int().min(1).max(100))
        .optional()
        .describe('Optional Primary Attack (Step 2) rolls if this action finishes the round and advances into the next round.')
    })
    .optional()
    .describe('Optional physical tabletop d100/d10 rolls.')
});

export function executeCarakussAction(
  input: z.infer<typeof ExecuteActionSchema>,
  secretOverride?: string
) {
  const session = decodeCarakussStateToken(input.stateToken, { secret: secretOverride });
  let current = session.state;
  const organDamageByActor = { ...session.organDamageByActor };
  let vaughnShotsRound1 = session.vaughnShotsRound1;

  if (current.round === 1 && !current.surpriseResolved) {
    throw new Error(
      'Step 1 (Surprise) has not been resolved yet. Call `carakuss_resolve_surprise_and_initiative` first.'
    );
  }

  const actorId = ACTOR_TO_ID[input.actor];
  const actorObj = current.combatants.find((c) => c.id === actorId);
  if (!actorObj) {
    throw new Error(`Unknown actor "${input.actor}".`);
  }

  let actionSummary = '';
  let sensoryCues = {
    sight: '',
    sound: '',
    smell: '',
    readAloud: ''
  };
  const formulas: string[] = [];
  const shotResults: Array<Record<string, unknown>> = [];

  if (input.actionType === 'stabilize_with_grim_reaper') {
    // Allow K'tchk or camp responder to attach the camp ship's Low Kaa-calibrated Grim Reaper to Nixole
    if (!actorObj.awake && actorId !== 'ktchk') {
      throw new Error(`${actorObj.name} is unconscious and cannot attach the Grim Reaper.`);
    }
    // If Round 1 ended with Nixole down and K'tchk woke up, auto-advance into Round 2 if K'tchk was locked out by Round 1 Surprise
    if (actorId === 'ktchk' && actorObj.lockedOut && current.round === 1) {
      current = advanceTurnOrRound(current, 'next_round').state;
      current = resolvePrimaryAttack(current).state;
    }
    const triage = applyTriage(current, {
      targetId: 'nixole',
      mode: 'grimReaper',
      useCampCalibratedUnit: true
    });
    current = triage.state;
    if (organDamageByActor.nixole) {
      organDamageByActor.nixole = {
        ...organDamageByActor.nixole,
        clinicallyDead: false,
        deathInHours: null
      };
    }
    actionSummary = triage.message;
    sensoryCues = {
      sight:
        'K’tchk sprints from the camp ship cradling the fuzzy bio-engineered Grim Reaper organism, locking its twin vascular limbs around Nixole’s neck.',
      sound:
        'A rhythmic wet pulse and steady respirator purr as the Reaper takes over Nixole’s circulatory and respiratory load.',
      smell: 'Antiseptic bioxin mist mingling with scorched jungle fern.',
      readAloud:
        'The camp ship’s Low Kaa-calibrated Grim Reaper latches onto Nixole’s collar and surges to life—assuming cardiopulmonary, neural-preservation, and metabolic functions and halting the four-hour clinical-death clock until genetic surgery can be reached!'
    };
    formulas.push(triage.message);
  } else if (input.actionType === 'take_cover') {
    const stanceMap: Record<string, StanceKey> = {
      quarter: 'coverQuarter',
      half: 'coverHalf',
      three_quarter: 'coverThreeQuarter',
      dodge: 'dodging',
      steadied: 'steadied'
    };
    const desiredStance: StanceKey = stanceMap[input.coverLevel ?? 'half'] ?? 'coverHalf';
    const res = performActionAp(current, {
      action: 'stance',
      combatantId: actorId,
      stance: desiredStance
    });
    current = res.state;
    actionSummary = `${actorObj.name}: ${res.description} (-${res.apSpent} AP, ${res.apRemaining} AP left).`;
    sensoryCues = {
      sight: `${actorObj.name} drops low behind ${desiredStance === 'dodging' ? 'erratic lateral motion' : 'gnarled Carakuss root buttresses and camp crates'}.`,
      sound: 'Boots skidding across damp loam and rustling fronds.',
      smell: 'Crushed moss and cold 8°C earth.',
      readAloud: `${actorObj.name} shifts into ${STANCES[desiredStance].label}, driving target Adversity higher against incoming fire!`
    };
    formulas.push(actionSummary);
  } else if (input.actionType === 'move') {
    const delta = input.deltaRangeMeters ?? 5;
    const res = performActionAp(current, {
      action: 'move',
      combatantId: actorId,
      deltaRangeM: delta,
      gait: Math.abs(delta) > 5 ? 'run' : 'walk'
    });
    current = res.state;
    actionSummary = `${actorObj.name}: ${res.description} (-${res.apSpent} AP, ${res.apRemaining} AP left).`;
    sensoryCues = {
      sight: `${actorObj.name} ${delta < 0 ? 'darts forward through the red-lit mist' : 'falls back toward the camp perimeter'}, shifting engagement range to ${res.rangeM}m.`,
      sound: 'Whip-snap of wet undergrowth and controlled breathing.',
      smell: 'Cold morning mist and disturbed jungle humus.',
      readAloud: `${actorObj.name} repositions across the clearing—range is now ${res.rangeM} meters.`
    };
    formulas.push(actionSummary);
  } else if (input.actionType === 'draw_or_reload') {
    const res = performActionAp(current, {
      action: 'reload',
      combatantId: actorId
    });
    current = res.state;
    actionSummary = `${actorObj.name}: ${res.description} (-${res.apSpent} AP, ${res.apRemaining} AP left).`;
    sensoryCues = {
      sight: `${actorObj.name} slaps a fresh power cell home with practiced muscle memory.`,
      sound: 'Crisp metallic magazine lock and capacitor whine.',
      smell: 'Warm polymer and ozone.',
      readAloud: `${actorObj.name} reloads to full capacity (${res.apRemaining} AP remaining).`
    };
    formulas.push(actionSummary);
  } else {
    // fire_weapon or aimed_shot
    const shotsCount = input.shots ?? 1;
    const defaultLoc =
      actorId === 'vaughn' ? input.targetLocation ?? 'right_shoulder' : input.targetLocation ?? 'center_mass';
    const locSpec = mapTargetLocation(defaultLoc);
    const targetId = actorObj.faction === 'hostile' ? 'nixole' : 'vaughn';

    for (let i = 0; i < shotsCount; i += 1) {
      const latestActor = current.combatants.find((c) => c.id === actorId)!;
      if (!latestActor.awake || latestActor.lockedOut) break;

      let hitRollOverride: number | undefined =
        input.manualRolls?.hitRolls?.[i] ??
        (i === 0 ? input.manualRolls?.hitD100 : undefined);

      if (
        hitRollOverride === undefined &&
        session.mode === 'rulebook_benchmark' &&
        actorId === 'vaughn' &&
        current.round === 1
      ) {
        hitRollOverride = vaughnShotsRound1 === 0 ? 35 : 97;
      }

      const atk = resolveAttackAndDamage(current, {
        attackerId: actorId,
        targetId,
        aimedSegment: locSpec.segmentKey,
        aimedSubLocation: locSpec.subLocation,
        manualRolls: {
          ...(hitRollOverride !== undefined ? { hitD100: hitRollOverride } : {}),
          ...(input.manualRolls?.locD100 !== undefined ? { locD100: input.manualRolls.locD100 } : {}),
          ...(input.manualRolls?.sideD10 !== undefined ? { sideD10: input.manualRolls.sideD10 } : {}),
          ...(input.manualRolls?.faceD10 !== undefined ? { faceD10: input.manualRolls.faceD10 } : {})
        }
      });

      current = atk.state;
      if (actorId === 'vaughn' && current.round === 1) {
        vaughnShotsRound1 += 1;
      }
      if (atk.damage?.organDamage) {
        organDamageByActor[targetId] = atk.damage.organDamage;
      }

      formulas.push(...atk.preview.breakdown);
      if (atk.isHit && atk.damage) {
        formulas.push(
          `Shot ${i + 1}: Roll ${atk.roll} vs ${atk.netToHit}% (${atk.marginUnder} under -> ${atk.isPlacedShot ? `Direct/Placed Hit on ${locSpec.label}` : `Random Hit ${atk.damage.struckSegmentLabel}`}) -> Table #3.3 WepMod ${atk.preview.weapon.wepMod} @ ${current.rangeM}m = ${atk.damage.rawDamage} DP (${atk.damage.tableParts.map((p) => p.dmg).join('+')}) -> ${atk.damage.newTaken}/${atk.damage.maxDP} DP (${atk.damage.pctDamage}%)`
        );
        if (atk.damage.organDamage) {
          const od = atk.damage.organDamage;
          formulas.push(
            `Table #3.3.1 Organ Systems (${od.tableRow}): Circulatory ${od.circulatoryPct}%, Respiratory ${od.respiratoryPct}%, Nervous/Endocrine ${od.nervousEndocrinePct}%, Digestive/Excretory ${od.digestiveExcretoryPct}%${od.clinicallyDead ? ' -> ALL SYSTEMS LOST (Clinically dead; irreversible death in 4 hours unless stabilized by Grim Reaper!)' : ''}`
          );
        }
      } else {
        formulas.push(
          `Shot ${i + 1}: Roll ${atk.roll} vs ${atk.netToHit}% (over by ${Math.abs(atk.marginUnder)} -> Wide Miss across Procedures 1, 2, and 3)`
        );
      }

      sensoryCues = atk.sensoryCues;
      shotResults.push({
        shotNumber: i + 1,
        aimedLocation: locSpec.label,
        marksmanship: atk.preview.marksmanship,
        baseToHitPct: atk.preview.baseToHit,
        adversityMod: atk.preview.adversityMod,
        percentAgainst: atk.preview.percentAgainst,
        netToHitPct: atk.netToHit,
        d100Roll: atk.roll,
        marginUnder: atk.marginUnder,
        isHit: atk.isHit,
        isDirectPlacedHit: atk.isPlacedShot,
        apSpent: atk.apSpent,
        ammoRemaining: atk.ammoRemaining,
        damage: atk.damage
          ? {
              tissueDamagePoints: atk.damage.netDamage,
              table3_3Parts: atk.damage.tableParts,
              segmentTakenDP: atk.damage.newTaken,
              segmentMaxDP: atk.damage.maxDP,
              tissueDamagePct: atk.damage.pctDamage,
              segmentDisabled: atk.damage.disabled,
              organSystemDamage: atk.damage.organDamage
            }
          : null,
        narration: atk.sensoryCues.readAloud
      });
    }

    actionSummary = shotResults
      .map((s) => `Shot ${s.shotNumber}: roll ${s.d100Roll} vs ${s.netToHitPct}% (${s.isHit ? 'HIT' : 'MISS'})`)
      .join(' | ');
  }

  // Advance turn / round if requested or if Round 1 Surprise volley finished with 2+ shots
  let turnTransitionNote: string | null = null;
  const latestActorAfter = current.combatants.find((c) => c.id === actorId);
  const shouldAdvance =
    Boolean(input.endTurn) ||
    (current.round === 1 && actorId === 'vaughn' && vaughnShotsRound1 >= 2) ||
    Boolean(latestActorAfter && current.procedure > 1 && latestActorAfter.ap < 3);

  if (shouldAdvance) {
    const adv = advanceTurnOrRound(current, 'auto');
    current = adv.state;
    turnTransitionNote = adv.summary;
    // If we just rolled into Round 2+, automatically roll Step 2 Primary Attack if at least 2 factions are awake
    if (adv.advancedTo === 'next_round') {
      const initR2 = resolvePrimaryAttack(current, {
        manualRolls: input.manualRolls?.nextRoundPrimaryRolls
      });
      current = initR2.state;
      turnTransitionNote = `${adv.summary} ${initR2.summary}`;
    }
  }

  const nextToken = encodeCarakussStateToken(
    {
      state: current,
      playerRole: session.playerRole,
      mode: session.mode,
      vaughnShotsRound1,
      organDamageByActor
    },
    { secret: secretOverride }
  );

  return {
    engine: 'theEngine',
    round: current.round,
    procedureLevel: current.procedure,
    actor: input.actor,
    actionType: input.actionType,
    actionSummary,
    ...(shotResults.length > 0 ? { shots: shotResults } : {}),
    ...(turnTransitionNote ? { turnTransition: turnTransitionNote } : {}),
    sensoryCues,
    combatants: summarizeCombatants(current, organDamageByActor),
    legalNextActions: computeLegalActions(current, organDamageByActor),
    mathAudit: {
      engine: 'theEngine',
      zeroLlmMath: true,
      tablesConsulted: [
        'Table #3.1 Percent To-Hit',
        'Table #3.2 Situational Adversity',
        'Table #3.3 Weapon Tissue Damage',
        'Table #3.3.1 Organ System Multipliers'
      ],
      formulas
    },
    stateToken: nextToken
  };
}

export const SwitchProcedureSchema = z.object({
  stateToken: z.string().min(10).describe('HMAC-signed stateToken for the active Carakuss encounter.'),
  procedureLevel: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .describe('Target Procedure complexity level: 1 (Fast Cinematic / Space Opera), 2 (Tactical Standard), or 3 (Full Hardcore Simulation).')
});

export function executeCarakussSwitchProcedure(
  input: z.infer<typeof SwitchProcedureSchema>,
  secretOverride?: string
) {
  const session = decodeCarakussStateToken(input.stateToken, { secret: secretOverride });
  const updatedState: EncounterState = {
    ...session.state,
    procedure: input.procedureLevel
  };

  // Compute live comparison across Procedures 1, 2, and 3 so players feel the exact mechanical shift
  const tierComparison = ([1, 2, 3] as const).map((tier) => {
    const p = previewToHit({ ...updatedState, procedure: tier }, { attackerId: 'vaughn', targetId: 'nixole' });
    return {
      procedureLevel: tier,
      label:
        tier === 1
          ? 'Procedure 1 — Space Opera (Fast Cinematic: raw Marksmanship%, 0 AP tracking)'
          : tier === 2
            ? 'Procedure 2 — Tactical Standard (Table #3.1 Range + AP economy)'
            : 'Procedure 3 — Hardcore Simulation (Table #3.1 - Table #3.2 Adversity 19, Terrain, Cover, Organ Trauma)',
      vaughnNetToHitPct: p.netToHit,
      formula: p.breakdown.join(' | ')
    };
  });

  const nextToken = encodeCarakussStateToken(
    {
      state: updatedState,
      playerRole: session.playerRole,
      mode: session.mode,
      vaughnShotsRound1: session.vaughnShotsRound1,
      organDamageByActor: session.organDamageByActor
    },
    { secret: secretOverride }
  );

  return {
    engine: 'theEngine',
    previousProcedureLevel: session.state.procedure,
    activeProcedureLevel: input.procedureLevel,
    procedureComparisonVaughnVsNixole: tierComparison,
    combatants: summarizeCombatants(updatedState, session.organDamageByActor),
    legalNextActions: computeLegalActions(updatedState, session.organDamageByActor),
    stateToken: nextToken
  };
}

// ============================================================================
// RESOURCE & PROMPT CONTENT
// ============================================================================

export function getCarakussDemoResourceMarkdown(): string {
  return `# Carakuss Dawn Ambush — Free Taste of Combat (Powered by theEngine)

## The Canonical Scenario
It is just before dawn on **Carakuss** in the **Constella B** system (\`C25-1\`). Carakuss's three red moons hang pale above the tropical forest canopy in still \`8°C\` mist—a full \`30°C\` below Low Kaa body temperature.

- **Nixole** (Low Kaa CCOP Officer, \`63 AP\`, \`PR 49\`, Alertness *Focused* \`75 -> 62%\`, armed with a 40-shot **Auto Pistol**) has stood camp watch for four hours beside a dying thermal-unit, her anodized silver triangular CCOP patch glinting faintly. Five meters behind her lies the camp spacecraft—carrying a sleeping **Blue Aracnian** scout (\`K'tchk\`, \`345 AP\`, waking threshold \`81%\` in Procedure 3) and a **Low Kaa-compatible Grim Reaper** bio-stabilizer rig.
- **Vaughn Marie Pendleton** (Human mercenary, \`50 AP\`, \`PR 53\`, \`AIM 67\`, Alertness *Expecting* \`80 -> 67%\`, armed with a **Fusion Rifle** — \`WEP DIF 55\`, \`Wep Mod 215\`) was hired to guard a local mob Don's secret jungle base 15 km away. Standing behind a tree **5.5 meters** from Nixole, Vaughn raises her rifle toward Nixole's right shoulder (\`22 max DP\`).
- *Simultaneous Canon Tie-In*: Fifteen kilometers east in the Carakuss capital (*The Rising Sun* in *Caudex Universum*), senior CCOP operative **Phillip Trent** is counting down a 5-second short-hop Delta Warp extraction directly into this clearing!

## The Genesis 5-Step Combat Loop
1. **Step 1 — Surprise (Round 1 Only)**: Roll \`1:100sd\` against \`Avg(Perception, Alertness Against)\`. Winner claims the **sole attack** of Round 1. In Procedure 3, sleeping campmates also roll wake checks (\`K'tchk\` wakes on \`<= 81\`).
2. **Step 2 — Primary Attack (Initiative)**: Opposed \`1:100sd\` (higher acts first on Round 2+; in Procedure 3, beating all foes by \`> 30\` locks them out for the round).
3. **Step 3 — Action & Agility Points**: Spend AP on movement, cover stances, or reloads (\`4 AP\` Fusion Rifle shot, \`3 AP\` Auto Pistol shot).
4. **Step 4 — Percent To-Hit & Adversity**:
   - **Procedure 1 (Space Opera)**: Roll \`<= Marksmanship\` (\`61%\`).
   - **Procedure 2 (Tactical)**: Cross-reference Marksmanship vs. \`5.5m\` on **Table #3.1** (\`78%\`).
   - **Procedure 3 (Hardcore Sim)**: Subtract **Table #3.2** Situational Adversity (\`Adversity 19 @ 5.5m = 15% Against\`) -> **\`63%\` Net To-Hit**. Rolling \`> 20\` under achieves a **Direct / Placed Hit** on the aimed segment!
5. **Step 5 — Tissue & Organ System Trauma**: Cross-reference \`Wep Mod 215 @ 5.5m\` on **Table #3.3** (\`27 DP\`) against segment max DP (\`22 DP -> 123% DISABLED\`), then multiply by **Table #3.3.1 Organ Systems** (\`308%\` Circulatory, \`246%\` Respiratory, \`185%\` Nervous/Endocrine, \`123%\` Digestive/Excretory).

---

### Ready for the Full Universe?
Create custom operatives across 11 alien species, shop 605 canonical items, plot 3D Delta-Warp star voyages, and run full \`aiPC\` squad adventures in **theEngine**:
- **Launch Caudex Machina**: https://genesisrpg.com/machina/
- **Read *The Rising Sun* & Epilogue**: https://genesisrpg.com/universum/risingsun/
- **Full 23-Tool Local MCP & API Guide**: https://genesisrpg.com/regulum/about/mcp/
`;
}

export function buildPlayCarakussDawnPromptText(
  playerRole: DemoPlayerRole = 'nixole',
  procedureLevel: ProcedureTier = 3
): string {
  return `You are the **Genesis RPG Living World Game Master** powered by **theEngine** (\`https://genesisrpg.com/mcp\`), running the canonical **Carakuss Dawn Ambush** from *Caudex Regulum*.

### Mandatory Rules of Engagement
1. **100% Deterministic Tool Execution (Zero Invented Math)**:
   - Immediately call \`carakuss_start_encounter\` with \`playerRole: "${playerRole}"\` and \`procedureLevel: ${procedureLevel}\`.
   - Call \`carakuss_resolve_surprise_and_initiative\` and \`carakuss_execute_action\` for **every** roll and turn, passing forward the exact \`stateToken\` returned by the previous tool call. Never invent d100 rolls, AP costs, or damage numbers.
2. **Tactical HUD + Collapsible Math Audit**:
   - On every beat, display a crisp **Tactical HUD** (Round, Range, Procedure Tier, and each awake fighter's AP, Ammo, Stance, and Wounds), followed by a compact **Math Breakdown** citing the exact \`mathAudit\` formulas from **theEngine** (Tables #3.1, #3.2, #3.3, #3.3.1).
3. **Sensory Hard-Sci-Fi Narration**:
   - Bring Carakuss to life using three senses per beat: the fading crimson glow of three moons and violet-white fusion bolts, the crack of superheated jungle mist, the acrid tang of ionized ozone, and the \`8°C\` pre-dawn chill numbing Low Kaa Officer Nixole's hands \`30°C\` below her native body temperature. Never use dry phrases like *"check failed"*.
4. **Interactive Pacing & Procedure Dial**:
   - Play the opposing side tactically as an \`aiPC\` while pausing before the human player's decisions (or ask if they want to roll physical tabletop d100 dice via \`manualRolls\` or dial complexity mid-fight via \`carakuss_switch_procedure\`).
   - When the firefight concludes (or if Nixole is stabilized by \`K'tchk\` with the camp ship's Low Kaa Grim Reaper as CCOP operative Phillip Trent steps through his Delta Warp portal), invite the player to continue building their own operative at https://genesisrpg.com/machina/.`;
}

function formatToolResponse(payload: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2)
      }
    ]
  };
}

function formatToolError(err: unknown) {
  const code = err instanceof StateTokenError ? err.code : 'EXECUTION_ERROR';
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ engine: 'theEngine', error: message, code }, null, 2)
      }
    ]
  };
}

export function createCarakussDemoMcpServer(options: { secret?: string } = {}): McpServer {
  const server = new McpServer({
    name: CARAKUSS_DEMO_SERVICE_NAME,
    version: CARAKUSS_DEMO_VERSION
  });

  server.tool(
    'carakuss_start_encounter',
    'Initialize the free canonical Carakuss Dawn Ambush (Vaughn vs. Nixole) in theEngine with zero auth, returning initial tactical stats, To-Hit previews, sensory briefing, and an HMAC-signed stateToken.',
    StartEncounterInputSchema.shape,
    async (args) => {
      try {
        return formatToolResponse(executeCarakussStartEncounter(args, options.secret));
      } catch (err) {
        return formatToolError(err);
      }
    }
  );

  server.tool(
    'carakuss_resolve_surprise_and_initiative',
    'Execute Step 1 (Surprise & sleeping Blue Aracnian wake check) and Step 2 (Primary Attack initiative) deterministically for the active stateToken.',
    ResolveSurpriseAndInitiativeSchema.shape,
    async (args) => {
      try {
        return formatToolResponse(
          executeCarakussResolveSurpriseAndInitiative(args, options.secret)
        );
      } catch (err) {
        return formatToolError(err);
      }
    }
  );

  server.tool(
    'carakuss_execute_action',
    'Execute a deterministic Step 3–5 combat action (fire_weapon, aimed_shot, take_cover, move, draw_or_reload, or stabilize_with_grim_reaper) using Caudex Regulum Tables #3.1, #3.2, #3.3, and #3.3.1, returning mathAudit, sensory narration cues, and an updated stateToken.',
    ExecuteActionSchema.shape,
    async (args) => {
      try {
        return formatToolResponse(executeCarakussAction(args, options.secret));
      } catch (err) {
        return formatToolError(err);
      }
    }
  );

  server.tool(
    'carakuss_switch_procedure',
    'Switch Procedure complexity tier (1 = Space Opera, 2 = Tactical Standard, 3 = Hardcore Simulation) mid-encounter on an existing stateToken and compare To-Hit math across all three tiers.',
    SwitchProcedureSchema.shape,
    async (args) => {
      try {
        return formatToolResponse(executeCarakussSwitchProcedure(args, options.secret));
      } catch (err) {
        return formatToolError(err);
      }
    }
  );

  server.resource(
    'carakuss-dawn-lore-and-rules',
    CARAKUSS_DEMO_RESOURCE_URI,
    {
      title: 'Carakuss Dawn Ambush — Lore, Stats & 5-Step Rules Summary',
      description:
        'Read-only canonical summary of the Carakuss Dawn firefight, Phillip Trent story tie-in, and Genesis 5-step combat mechanics.',
      mimeType: 'text/markdown'
    },
    async () => ({
      contents: [
        {
          uri: CARAKUSS_DEMO_RESOURCE_URI,
          mimeType: 'text/markdown',
          text: getCarakussDemoResourceMarkdown()
        }
      ]
    })
  );

  server.prompt(
    CARAKUSS_DEMO_PROMPT_NAME,
    'Launch an interactive Carakuss Dawn Ambush session where the AI acts as a Living World Genesis Game Master and opponent aiPC using 100% deterministic theEngine MCP tools.',
    {
      playerRole: z
        .enum(['nixole', 'vaughn', 'observer'])
        .optional()
        .describe('Role for the human player ("nixole" default, "vaughn", or "observer").'),
      procedureLevel: z
        .enum(['1', '2', '3'])
        .optional()
        .describe('Starting Procedure tier ("1", "2", or "3", default "3").')
    },
    async (args) => {
      const role: DemoPlayerRole = args.playerRole ?? 'nixole';
      const proc = Number(args.procedureLevel ?? '3') as ProcedureTier;
      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: buildPlayCarakussDawnPromptText(role, proc === 1 || proc === 2 ? proc : 3)
            }
          }
        ]
      };
    }
  );

  return server;
}
