import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';
import {
  advanceTurnOrRound,
  applyTriage,
  buildActionApMathAudit,
  buildAttackResolutionMathAudit,
  buildPrimaryAttackMathAudit,
  buildSurpriseMathAudit,
  buildToHitPreviewMathAudit,
  buildTriageMathAudit,
  createCustomEncounter,
  createPresetEncounter,
  getWoundStats,
  performActionAp,
  previewToHit,
  resolveAttackAndDamage,
  resolvePrimaryAttack,
  resolveSurprise,
  type EncounterState
} from '../engine/index.js';
import {
  AdvanceTurnOrRoundInputSchema,
  ApplyTriageInputSchema,
  CreateEncounterInputSchema,
  GetEncounterStateInputSchema,
  Step1SurpriseInputSchema,
  Step2PrimaryAttackInputSchema,
  Step3ActionApInputSchema,
  Step4And5ResolveAttackInputSchema,
  Step4PreviewToHitInputSchema
} from '../state/schemas.js';
import type { FirestoreSyncContext } from '../state/firestoreSync.js';
import type { EncounterStore } from '../state/store.js';
import { ADVENTURE_TOOL_DEFINITIONS } from './adventureTools.js';
import { CHARACTER_LIFE_TOOL_DEFINITIONS } from './lifeTools.js';
import { PHASE3_TOOL_DEFINITIONS } from './phase3Tools.js';

export interface ToolDefinition<TInput = unknown> {
  name: string;
  title: string;
  description: string;
  zodSchema: z.ZodType<TInput>;
  annotations: ToolAnnotations;
  execute: (
    input: TInput,
    store: EncounterStore,
    ctx?: FirestoreSyncContext
  ) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

function summarizeCombatants(state: EncounterState) {
  return state.combatants.map((c) => {
    const wounds = getWoundStats(c);
    return {
      id: c.id,
      name: c.name,
      faction: c.faction,
      controlMode: c.controlMode ?? (c.faction === 'hostile' ? 'npc' : 'pc'),
      aiDoctrine: c.aiDoctrine ?? null,
      race: c.race,
      awake: c.awake,
      lockedOut: c.lockedOut,
      alertness: c.alertness,
      stance: c.stance,
      ap: c.ap,
      maxAp: c.maxAp,
      weaponId: c.weaponId,
      ammo: c.ammo,
      armorId: c.armorId,
      woundPenalty: wounds.penalty,
      disabledSegments: wounds.disabledCount
    };
  });
}

export const COMBAT_TOOL_DEFINITIONS: ToolDefinition<any>[] = [
  {
    name: 'machina_create_encounter',
    title: 'Initialize Genesis Combat Encounter',
    description:
      'WHEN TO CALL: Call BEFORE Round 1 starts. Creates a new Genesis RPG combat encounter from a canonical preset ("carakuss" = Dawn Ambush rulebook example at 5.5m; "andromedian" = Docking Bay 7 In Media Res skirmish at 12m) OR a custom party/NPC roster built with Table #1.3 averages and Table #1.5 Damage Records. Returns both a stateful encounter_id and the complete EncounterState JSON.',
    zodSchema: CreateEncounterInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof CreateEncounterInputSchema>, store: EncounterStore) => {
      let rawState: EncounterState;
      if (input.combatants && input.combatants.length >= 2) {
        rawState = createCustomEncounter({
          id: input.encounter_id,
          title: input.title,
          ambient: input.ambient,
          terrainClass: input.terrainClass,
          rangeM: input.rangeM,
          inMediaRes: input.inMediaRes,
          procedure: input.procedure,
          combatants: input.combatants
        });
      } else {
        const preset = input.preset ?? 'carakuss';
        rawState = createPresetEncounter(preset, input.procedure, input.encounter_id);
        if (input.title) rawState.title = input.title;
        if (input.ambient) rawState.ambient = input.ambient;
        if (input.terrainClass !== undefined) rawState.terrainClass = input.terrainClass;
        if (input.rangeM !== undefined) rawState.rangeM = input.rangeM;
        if (input.inMediaRes !== undefined) {
          rawState.inMediaRes = input.inMediaRes;
          rawState.step = input.inMediaRes ? 2 : 1;
          rawState.surpriseResolved = input.inMediaRes;
        }
      }

      const saved = store.create(rawState, input.encounter_id);
      return {
        encounter_id: saved.id,
        next_recommended_tool: saved.inMediaRes
          ? 'machina_step2_primary_attack'
          : 'machina_step1_surprise',
        summary: `Initialized "${saved.title}" (${saved.id}) at Procedure ${saved.procedure}, Range ${saved.rangeM}m, Terrain Class ${saved.terrainClass}.`,
        combatants_summary: summarizeCombatants(saved),
        encounter_state: saved
      };
    }
  },
  {
    name: 'machina_get_encounter_state',
    title: 'Inspect Genesis Encounter Telemetry & Anatomy',
    description:
      'WHEN TO CALL: Read-only inspection at any point in the combat loop. Returns current round, step, active turn combatant, engagement range, remaining Agility Points (AP), ammo counts, wound modifiers, and full Table #1.5 segment trauma.',
    zodSchema: GetEncounterStateInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof GetEncounterStateInputSchema>, store: EncounterStore) => {
      const { state } = store.resolve(input);
      return {
        encounter_id: state.id,
        round: state.round,
        step: state.step,
        procedure: state.procedure,
        rangeM: state.rangeM,
        terrainClass: state.terrainClass,
        activeCombatantId: state.activeCombatantId,
        surpriseWinnerId: state.surpriseWinnerId,
        initiativeOrder: state.initiativeOrder,
        combatants_summary: summarizeCombatants(state),
        encounter_state: state
      };
    }
  },
  {
    name: 'machina_step1_surprise',
    title: 'Step 1: Resolve Round 1 Surprise',
    description:
      'WHEN TO CALL: Call ONLY at Round 1, Step 1 (skip if encounter is In Media Res or Round >= 2). Evaluates 1d100 vs PR (Procedure 1) or round((PR + AlertnessAgainst)/2) (Procedures 2-3), runs Procedure 3 sleeping wake checks, and enforces the canonical rule that the Surprise winner claims the SOLE attack of Round 1. Accepts optional manual_rolls for physical tabletop dice.',
    zodSchema: Step1SurpriseInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof Step1SurpriseInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      const res = resolveSurprise(state, {
        useCanonicalExample: input.useCanonicalExample,
        manualRolls: input.manual_rolls
      });
      const committed = store.commit(res.state, stateful);
      return {
        encounter_id: committed.id,
        winner_id: res.winnerId,
        next_recommended_tool: res.winnerId
          ? 'machina_step4_preview_to_hit'
          : 'machina_step2_primary_attack',
        summary: res.summary,
        surprise_results: res.entries,
        mathAudit: buildSurpriseMathAudit({
          procedure: committed.procedure,
          entries: res.entries,
          winnerId: res.winnerId,
          manualRolls: input.manual_rolls,
          useCanonicalExample: input.useCanonicalExample
        }),
        encounter_state: committed
      };
    }
  },
  {
    name: 'machina_step2_primary_attack',
    title: 'Step 2: Roll Primary Attack (Initiative & +30 Lockout)',
    description:
      'WHEN TO CALL: Call at Step 2 at the start of Round 2+ (or Round 1 when there was no Surprise winner or when previewing Round 2 momentum). Rolls 1d100 initiative for every conscious combatant, sets descending initiativeOrder, and enforces Procedure 3\'s >30 margin lockout rule while preserving an active Round 1 Surprise sole-attack lock.',
    zodSchema: Step2PrimaryAttackInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof Step2PrimaryAttackInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      const res = resolvePrimaryAttack(state, {
        useCanonicalExample: input.useCanonicalExample,
        manualRolls: input.manual_rolls
      });
      const committed = store.commit(res.state, stateful);
      return {
        encounter_id: committed.id,
        initiative_rolls: res.rolls,
        initiative_order: res.initiativeOrder,
        locked_out_ids: res.lockedOutIds,
        next_recommended_tool: 'machina_step3_action_ap',
        summary: res.summary,
        mathAudit: buildPrimaryAttackMathAudit({
          procedure: committed.procedure,
          rolls: res.rolls,
          lockedOutIds: res.lockedOutIds,
          manualRolls: input.manual_rolls,
          useCanonicalExample: input.useCanonicalExample
        }),
        encounter_state: committed
      };
    }
  },
  {
    name: 'machina_step3_action_ap',
    title: 'Step 3: Spend Agility Points (Move / Stance / Reload / Equip)',
    description:
      'WHEN TO CALL: Call during Step 3 on the active combatant\'s turn BEFORE attacking. Spends Table #3.5.3 Agility Points (free in Procedure 1) on changing range (walk 1 AP, run 3 AP, sprint 4 AP per 5m — or 10/16/20 silent stealth in Proc 3), changing stance/cover (dodging = 9 AP), reloading (11 AP, or 17 AP silent in Proc 3), or readying another weapon (3 AP).',
    zodSchema: Step3ActionApInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof Step3ActionApInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      let actionPayload: Parameters<typeof performActionAp>[1];

      if (input.action === 'move') {
        if (input.delta_range_m === undefined) {
          throw new Error('delta_range_m is required when action="move".');
        }
        actionPayload = {
          action: 'move',
          combatantId: input.combatant_id,
          deltaRangeM: input.delta_range_m,
          gait: input.gait ?? 'walk',
          silent: input.silent
        };
      } else if (input.action === 'stance') {
        if (!input.stance) {
          throw new Error('stance is required when action="stance".');
        }
        actionPayload = {
          action: 'stance',
          combatantId: input.combatant_id,
          stance: input.stance
        };
      } else if (input.action === 'equip_weapon') {
        if (!input.weapon_id) {
          throw new Error('weapon_id is required when action="equip_weapon".');
        }
        actionPayload = {
          action: 'equip_weapon',
          combatantId: input.combatant_id,
          weaponId: input.weapon_id
        };
      } else {
        actionPayload = {
          action: 'reload',
          combatantId: input.combatant_id,
          silent: input.silent
        };
      }

      const res = performActionAp(state, actionPayload);
      const committed = store.commit(res.state, stateful);
      return {
        encounter_id: committed.id,
        combatant_id: res.combatantId,
        action: res.action,
        ap_spent: res.apSpent,
        ap_remaining: res.apRemaining,
        rangeM: res.rangeM,
        description: res.description,
        next_recommended_tool: 'machina_step4_preview_to_hit',
        mathAudit: buildActionApMathAudit({
          procedure: committed.procedure,
          action: res.action,
          apSpent: res.apSpent,
          apRemaining: res.apRemaining,
          rangeM: res.rangeM,
          description: res.description
        }),
        encounter_state: committed
      };
    }
  },
  {
    name: 'machina_step4_preview_to_hit',
    title: 'Step 4 Preview: Calculate To-Hit & Adversity Breakdown',
    description:
      'WHEN TO CALL: Read-only call during Step 4 BEFORE committing an attack. Computes Marksmanship, Table #3.1 Base To-Hit at current range, full Procedure 3 Adversity sum (Alertness + Attacker Stance + Target Cover + Racial Profile + Table #3.4.5 Shifted Terrain Class + Wounds), Table #3.2 Percent Against, Net To-Hit %, Placed Shot threshold, and active lore guardrails without spending AP or ammo.',
    zodSchema: Step4PreviewToHitInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof Step4PreviewToHitInputSchema>, store: EncounterStore) => {
      const { state } = store.resolve(input);
      const preview = previewToHit(state, {
        attackerId: input.attacker_id,
        targetId: input.target_id,
        maneuverId: input.maneuver_id,
        rangeM: input.range_m
      });
      return {
        encounter_id: state.id,
        preview,
        mathAudit: buildToHitPreviewMathAudit(preview),
        next_recommended_tool: 'machina_step4_and_5_resolve_attack'
      };
    }
  },
  {
    name: 'machina_step4_and_5_resolve_attack',
    title: 'Steps 4 & 5: Execute Attack Roll, Hit Location & Tissue Damage',
    description:
      'WHEN TO CALL: Call at Steps 4 & 5 to execute an attack. Deducts AP & ammo, rolls 1d100 <= NetToHit (or uses manual_rolls), checks Placed Shot (>20 margin and weapon NOT sightless) vs Table #3.3.3 Random Hit, computes Table #3.3 Tissue DP minus Armor Soak (Reflective Prism Suit reflects 100% of laser damage), mutates target segment DP, flags >=50% Injured (+10 Adversity) and >=100% DISABLED / Organ Shock, and returns Three-Senses narration cues + active lore guardrails.',
    zodSchema: Step4And5ResolveAttackInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof Step4And5ResolveAttackInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      const res = resolveAttackAndDamage(state, {
        attackerId: input.attacker_id,
        targetId: input.target_id,
        aimedSegment: input.aimed_segment,
        maneuverId: input.maneuver_id,
        manualRolls: input.manual_rolls
      });
      const committed = store.commit(res.state, stateful);
      return {
        encounter_id: committed.id,
        is_hit: res.isHit,
        roll: res.roll,
        net_to_hit: res.netToHit,
        margin_under: res.marginUnder,
        is_placed_shot: res.isPlacedShot,
        struck_segment_key: res.struckSegmentKey,
        random_details: res.randomDetails,
        ap_spent: res.apSpent,
        ammo_remaining: res.ammoRemaining,
        damage: res.damage,
        target_wound_stats_after: res.targetWoundStatsAfter,
        sensory_cues: res.sensoryCues,
        active_guardrails: res.activeGuardrails,
        mathAudit: buildAttackResolutionMathAudit(res, input.manual_rolls),
        next_recommended_tool: 'machina_advance_turn_or_round',
        encounter_state: committed
      };
    }
  },
  {
    name: 'machina_apply_triage',
    title: 'Apply Medical Triage (Medkit vs Grim Reaper)',
    description:
      'WHEN TO CALL: Call during or after combat to stabilize wounded combatants. Standard "medkit" reduces trauma by 8 DP across segments for any biological species. "grimReaper" reduces trauma by 14 DP and restores consciousness, but strictly enforces Human/Eebek xenobiology compatibility (rejects incompatible physiologies such as Low Kaa or Blue Aracnian).',
    zodSchema: ApplyTriageInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof ApplyTriageInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      const res = applyTriage(state, {
        targetId: input.target_id,
        mode: input.mode
      });
      const committed = res.applied ? store.commit(res.state, stateful) : res.state;
      return {
        encounter_id: committed.id,
        applied: res.applied,
        rejected_reason: res.rejectedReason ?? null,
        mode: res.mode,
        target_id: res.targetId,
        target_race: res.targetRace,
        heal_amount: res.healAmount,
        message: res.message,
        mathAudit: buildTriageMathAudit(res),
        encounter_state: committed
      };
    }
  },
  {
    name: 'machina_advance_turn_or_round',
    title: 'Advance to Next Combatant Turn or Next Round',
    description:
      'WHEN TO CALL: Call after an active combatant finishes firing or passing their turn. Advances to the next awake, unlocked combatant in initiativeOrder (at Step 3), OR starts the next Round by replenishing all APs, clearing lockouts, and jumping to Step 2 (skipping Step 1 Surprise on Round 2+).',
    zodSchema: AdvanceTurnOrRoundInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof AdvanceTurnOrRoundInputSchema>, store: EncounterStore) => {
      const { state, stateful } = store.resolve(input);
      const res = advanceTurnOrRound(state, input.mode);
      const committed = store.commit(res.state, stateful);
      return {
        encounter_id: committed.id,
        advanced_to: res.advancedTo,
        round: res.round,
        step: res.step,
        active_combatant_id: res.activeCombatantId,
        next_recommended_tool:
          res.advancedTo === 'next_round'
            ? 'machina_step2_primary_attack'
            : 'machina_step3_action_ap',
        summary: res.summary,
        encounter_state: committed
      };
    }
  }
];

export const TOOL_DEFINITIONS: ToolDefinition<any>[] = [
  ...COMBAT_TOOL_DEFINITIONS,
  ...CHARACTER_LIFE_TOOL_DEFINITIONS,
  ...ADVENTURE_TOOL_DEFINITIONS,
  ...PHASE3_TOOL_DEFINITIONS
];
