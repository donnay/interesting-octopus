import { z } from 'zod';
import {
  advanceAdventureMilestone,
  escalateAdventureToCombat,
  getAdventureState,
  initializeAdventureSession,
  manageSquadState,
  syncAdventureFromCombat,
  triggerAdventurePacingEvent
} from '../../../shared/genesis-rules/adventures.js';
import type {
  AdventureSessionState,
  SquadRecord
} from '../../../shared/genesis-rules/types.js';
import { EncounterStateSchema } from '../state/schemas.js';
import {
  FirestoreSyncInputSchema,
  syncMutationToFirestore,
  type FirestoreSyncContext,
  type FirestoreSyncInput
} from '../state/firestoreSync.js';
import type { EncounterStore } from '../state/store.js';
import type { McpToolDefinition } from './lifeTools.js';

const JsonRecordSchema = z.record(z.string(), z.unknown());

const HybridDiceFields = {
  manualRolls: z
    .array(z.number().int().min(0).max(1000))
    .optional()
    .describe('Optional exact tabletop physical dice rolls consumed in order (1:10sd or 1:100sd).'),
  rngSeed: z
    .string()
    .min(1)
    .optional()
    .describe('Optional deterministic PRNG seed for reproducible rolls.')
};

function buildAdventureFirestorePayload(
  session: AdventureSessionState,
  sync?: FirestoreSyncInput
): {
  squad?: Record<string, unknown>;
  adventure?: Record<string, unknown>;
} {
  if (!sync || sync.enabled === false) return {};
  const payload: { squad?: Record<string, unknown>; adventure?: Record<string, unknown> } = {};
  if (sync.squadId) {
    payload.squad = {
      adventureState: {
        sessionId: session.id,
        adventureId: session.adventureId,
        title: session.title,
        status: session.status,
        procedure: session.procedure,
        currentMilestoneIndex: session.currentMilestoneIndex,
        elapsedHours: session.elapsedHours,
        epiphanyUnlocked: session.epiphanyUnlocked,
        activeEncounterId: session.activeEncounterId ?? null
      }
    };
  }
  if (sync.adventureId) {
    payload.adventure = {
      id: sync.adventureId,
      title: session.title.slice(0, 150),
      adventureId: session.adventureId,
      themeThesis: session.themeThesis?.slice(0, 1000) ?? null,
      lure: session.lure?.slice(0, 2000) ?? null,
      motivation: session.motivation?.slice(0, 2000) ?? null,
      disclosureEpiphany: session.disclosureEpiphany?.slice(0, 2000) ?? null,
      conclusion: session.conclusion?.slice(0, 2000) ?? null,
      inMediaRes: session.inMediaRes,
      procedure: session.procedure,
      currentMilestoneIndex: session.currentMilestoneIndex,
      completedMilestoneIds: session.completedMilestoneIds,
      unlockedDisclosures: session.unlockedDisclosures,
      epiphanyUnlocked: session.epiphanyUnlocked,
      elapsedHours: session.elapsedHours,
      partyWaterConsumedLiters: session.partyWaterConsumedLiters,
      partyEfficiency: session.partyEfficiency,
      pacingPressure: session.pacingPressure,
      activeEncounterId: session.activeEncounterId ?? null,
      status: session.status,
      ...(sync.squadId ? { squadId: sync.squadId } : {}),
      ...(sync.userId ? { ownerId: sync.userId, userIds: [sync.userId] } : {}),
      state: session
    };
  }
  return payload;
}

function resolveSessionOrThrow(
  store: EncounterStore,
  input: { session_id?: string; adventure_state?: Record<string, unknown> }
): { session: AdventureSessionState; stateful: boolean } {
  const res = store.resolveAdventure({
    session_id: input.session_id,
    adventure_state: input.adventure_state as AdventureSessionState | undefined
  });
  return { session: res.record, stateful: res.stateful };
}

// ============================================================================
// ZOD SCHEMAS FOR PHASE 2 TOOLS
// ============================================================================

const InitializeAdventureInputSchema = z.object({
  session_id: z
    .string()
    .min(1)
    .optional()
    .describe('Optional stateful session ID to persist inside theEngine store.'),
  adventure_id: z
    .enum(['andromedian-rose', 'sedna-rendezvous', 'carakuss-frontier', 'custom-adventure'])
    .optional()
    .describe('Canonical preset adventure ID (or "custom-adventure" when providing custom_adventure).'),
  scenario_id: z
    .string()
    .optional()
    .describe('Optional scenario ID for multi-scenario modules such as "sedna-rendezvous".'),
  squad_id: z
    .string()
    .optional()
    .describe('Optional starter squad ID (e.g., "starter-rose-escort", "starter-icarus-away", "starter-carakuss-watch") or stored squad ID.'),
  squad: JsonRecordSchema.optional().describe('Optional inline Squad JSON override.'),
  characters: z.array(JsonRecordSchema).optional().describe('Optional inline party character JSON overrides.'),
  procedure: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().describe('Override Caudex Regulum Procedure tier (1, 2, or 3).'),
  water_reserve_liters: z.number().min(0).optional().describe('Optional starting party water canteen reserve in liters (defaults to 4L per operative).'),
  custom_adventure: z
    .object({
      title: z.string().min(1),
      subtitle: z.string().optional(),
      themeThesis: z.string().min(1),
      lure: z.string().min(1),
      motivation: z.string().min(1),
      disclosureEpiphany: z.string().min(1),
      conclusion: z.string().min(1),
      inMediaRes: z.boolean().optional(),
      littleAccomplishments: z
        .array(
          z.object({
            id: z.string().min(1),
            title: z.string().min(1),
            purpose: z.string().optional(),
            location: z.string().min(1),
            ambient: z.string().optional(),
            readAloud: z.string().min(1),
            terrainClass: z.number().int().min(0).max(9).optional(),
            rangeM: z.number().positive().optional(),
            recommendedProcedure: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
            inMediaRes: z.boolean().optional(),
            airTempC: z.number().optional(),
            humidityPct: z.number().min(0).max(100).optional(),
            windKmh: z.number().min(0).optional(),
            localGravityG: z.number().positive().optional(),
            atmosphere: z.string().optional(),
            disclosureClue: z.string().optional(),
            npcs: z.array(JsonRecordSchema).optional()
          })
        )
        .min(1)
    })
    .optional()
    .describe('Custom Formula Approach adventure definition with Thesis, Lure, Motivation, Little Accomplishments, Disclosure, and Conclusion.'),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const AdventureRefFields = {
  session_id: z.string().min(1).optional().describe('Stateful adventure session ID in local store.'),
  adventure_state: JsonRecordSchema.optional().describe('Stateless AdventureSessionState JSON object.')
};

const GetAdventureStateInputSchema = z.object({
  ...AdventureRefFields
});

const AdvanceMilestoneInputSchema = z.object({
  ...AdventureRefFields,
  milestone_id: z.string().optional().describe('Optional milestone/scene ID (defaults to current active milestone).'),
  hours_elapsed: z.number().positive().max(240).optional().describe('Elapsed hours for this milestone (defaults to 2h).'),
  outcome_note: z.string().optional().describe('Deterministic outcome or narrative log entry recorded on the milestone.'),
  unlock_epiphany: z.boolean().optional().describe('Explicitly mark Disclosure/Epiphany unlocked.'),
  average_load_kg: z.number().min(0).max(300).optional().describe('Override carried pack mass (kg) for efficiency recalculation.'),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const EscalateToCombatInputSchema = z.object({
  ...AdventureRefFields,
  mode: z
    .enum(['escalate', 'sync_outcome'])
    .optional()
    .describe('"escalate" (default) launches a canonical Combat Encounter from the active milestone; "sync_outcome" bridges wounds, ammo, and +1 COM PP back from an encounter.'),
  milestone_id: z.string().optional().describe('Target milestone/scene ID when escalating (defaults to current milestone).'),
  procedure: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().describe('Override combat Procedure tier (1, 2, or 3).'),
  encounter_id: z.string().optional().describe('Custom encounter ID when escalating, OR existing EncounterStore ID when mode="sync_outcome".'),
  encounter_state: EncounterStateSchema.optional().describe('Optional EncounterState JSON when mode="sync_outcome" in stateless mode.'),
  record_combat_performance: z.boolean().optional().describe('Record +1 COM Performance Point tick per active operative on sync (default true).'),
  ...HybridDiceFields,
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const TriggerPacingEventInputSchema = z.object({
  ...AdventureRefFields,
  reason: z.string().optional().describe('Why action stalled or urgency escalated (e.g. "party debating outside airlock").'),
  step_down_procedure: z.boolean().optional().describe('Step down Caudex Regulum Procedure 3 -> 2 -> 1 to Keep the Action Alive (default true).'),
  hours_advanced: z.number().positive().max(48).optional().describe('Clock advance in hours (default 0.5h).'),
  pressure_delta: z.number().int().min(1).max(5).optional().describe('Pacing pressure increment (default 1).'),
  ...HybridDiceFields,
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const SquadManageInputSchema = z.object({
  squad_id: z.string().min(1).optional().describe('Stateful squad ID in store (or starter squad ID).'),
  action: z
    .enum(['get', 'create_or_update', 'upsert_member', 'remove_member', 'set_doctrine', 'set_loadout'])
    .describe('Deterministic Squad & Personality management operation.'),
  starter_preset_id: z
    .enum(['starter-rose-escort', 'starter-icarus-away', 'starter-carakuss-watch'])
    .optional()
    .describe('Optional canonical starter squad preset.'),
  squad: JsonRecordSchema.optional().describe('Inline SquadRecord JSON for create_or_update or stateless calls.'),
  member: JsonRecordSchema.optional().describe('Member payload for upsert_member.'),
  character_id: z.string().optional().describe('Target operative ID for remove_member, set_doctrine, or set_loadout.'),
  control_mode: z.enum(['pc', 'aiPC']).optional().describe('Human PC vs aiPC companion control mode.'),
  ai_doctrine: z
    .enum(['balanced', 'medic_support', 'cautious_recon', 'vanguard', 'bodyguard'])
    .optional()
    .describe('Canonical aiPC tactical doctrine.'),
  ai_persona: z.string().max(500).optional().describe('Roleplay & behavioral persona instructions for aiPC companion.'),
  weapon_id: z.string().optional().describe('Default combat weapon ID (e.g. "autolaser", "policeLaser", "stingRay", "screamer").'),
  armor_id: z.string().optional().describe('Default armor ID ("none", "vacSuit", "armoredVest", "prismSuit", "livingArmor").'),
  alertness: z.string().optional().describe('Default alertness posture ("Combat", "Expecting", "Focused", "Cautious", "Alert", etc.).'),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

// ============================================================================
// TOOL DEFINITIONS (PHASE 2: 6 TOOLS)
// ============================================================================

export const ADVENTURE_TOOL_DEFINITIONS: McpToolDefinition<any>[] = [
  {
    name: 'adventure_initialize_session',
    title: 'Initialize Formula Approach Adventure Session',
    description:
      'WHEN TO CALL: Starting a Genesis adventure module (andromedian-rose, sedna-rendezvous, carakuss-frontier, or custom Formula Approach). Loads Thesis/Lure/Motivation/Little Accomplishments/Disclosure/Conclusion, resolves Squad & Personality rosters (PC vs aiPC), sets water/efficiency baseline, and stores session state locally with zero Firebase auth required (or syncs optionally via firestore_sync).',
    zodSchema: InitializeAdventureInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof InitializeAdventureInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const storedSquad = input.squad_id ? store.getSquad(input.squad_id) : undefined;
      const result = initializeAdventureSession({
        sessionId: input.session_id,
        adventureId: input.adventure_id,
        scenarioId: input.scenario_id,
        squadId: input.squad_id,
        squad: (input.squad as Partial<SquadRecord> | undefined) ?? storedSquad,
        characters: input.characters as any,
        procedure: input.procedure,
        waterReserveLiters: input.water_reserve_liters,
        customAdventure: input.custom_adventure as any
      });

      const saved = store.saveAdventure(result.session, input.session_id || result.session.id);
      store.saveSquad(saved.squad, saved.squad.id);
      const syncResult = await syncMutationToFirestore(
        input.firestore_sync,
        ctx,
        buildAdventureFirestorePayload(saved, input.firestore_sync)
      );

      return {
        session_id: saved.id,
        adventure_id: saved.adventureId,
        title: saved.title,
        procedure: saved.procedure,
        in_media_res: saved.inMediaRes,
        current_milestone: saved.littleAccomplishments[saved.currentMilestoneIndex] || null,
        mathAudit: result.mathAudit,
        firestoreSync: syncResult,
        adventure_state: saved
      };
    }
  },
  {
    name: 'adventure_get_state',
    title: 'Inspect Adventure Session & Formula Approach State',
    description:
      'WHEN TO CALL: Checking active Little Accomplishment milestones, Disclosures/Epiphany progress, party water & encumbrance efficiency clock, or current roster performance totals without modifying state.',
    zodSchema: GetAdventureStateInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof GetAdventureStateInputSchema>, store: EncounterStore) => {
      const { session } = resolveSessionOrThrow(store, input);
      const inspected = getAdventureState(session);
      return {
        session_id: session.id,
        ...inspected,
        adventure_state: session
      };
    }
  },
  {
    name: 'adventure_advance_milestone',
    title: 'Complete Adventure Milestone & Update Environmental Clock',
    description:
      'WHEN TO CALL: Marking a Little Accomplishment completed, advancing elapsed mission hours, deterministically deducting perceived-heat hydration (Table #2.10), recalculating party Encumbrance Efficiency (Table #2.9), and unlocking Disclosure/Epiphany clues.',
    zodSchema: AdvanceMilestoneInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof AdvanceMilestoneInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const { session, stateful } = resolveSessionOrThrow(store, input);
      const res = advanceAdventureMilestone(session, {
        milestoneId: input.milestone_id,
        hoursElapsed: input.hours_elapsed,
        outcomeNote: input.outcome_note,
        unlockEpiphany: input.unlock_epiphany,
        averageLoadKg: input.average_load_kg
      });

      const committed = stateful ? store.saveAdventure(res.session, res.session.id) : res.session;
      const syncResult = await syncMutationToFirestore(
        input.firestore_sync,
        ctx,
        buildAdventureFirestorePayload(committed, input.firestore_sync)
      );

      return {
        session_id: committed.id,
        completed_milestone: res.completedMilestone?.id ?? null,
        next_milestone: res.nextMilestone,
        epiphany_unlocked: committed.epiphanyUnlocked,
        environmental_clock: res.environmentalClock,
        mathAudit: res.mathAudit,
        firestoreSync: syncResult,
        adventure_state: committed
      };
    }
  },
  {
    name: 'adventure_escalate_to_combat',
    title: 'Escalate Adventure Scene to Combat or Sync Combat Outcome',
    description:
      'WHEN TO CALL: Launching an active Adventure milestone straight into a Combat Encounter inside EncounterStore (carrying Character Life injuries/ammo into combat and spawning Type I Static / Type II Dynamic hostiles), OR syncing post-combat wounds, remaining ammo, and +1 COM Performance Point back into the Adventure & Squad roster (mode="sync_outcome").',
    zodSchema: EscalateToCombatInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof EscalateToCombatInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const { session, stateful } = resolveSessionOrThrow(store, input);
      const mode = input.mode ?? 'escalate';

      if (mode === 'sync_outcome') {
        const resolvedEnc = store.resolve({
          encounter_id: input.encounter_id ?? session.activeEncounterId ?? undefined,
          encounter_state: input.encounter_state
        });
        const synced = syncAdventureFromCombat(session, resolvedEnc.state, {
          recordCombatPerformance: input.record_combat_performance
        });
        const committedAdv = stateful ? store.saveAdventure(synced.session, synced.session.id) : synced.session;
        for (const member of committedAdv.partyRoster) {
          if (member.id || member.characterId) {
            store.saveCharacter(member, String(member.id || member.characterId));
          }
        }
        const syncResult = await syncMutationToFirestore(
          input.firestore_sync,
          ctx,
          buildAdventureFirestorePayload(committedAdv, input.firestore_sync)
        );
        return {
          mode: 'sync_outcome',
          session_id: committedAdv.id,
          synced_characters: synced.syncedCharacters,
          mathAudit: synced.mathAudit,
          firestoreSync: syncResult,
          adventure_state: committedAdv
        };
      }

      const escalated = escalateAdventureToCombat(session, {
        milestoneId: input.milestone_id,
        procedure: input.procedure,
        manualRolls: input.manualRolls,
        rngSeed: input.rngSeed
      });

      const storedEncounter = store.create(
        escalated.encounterState,
        input.encounter_id || escalated.encounterState.id
      );
      escalated.session.activeEncounterId = storedEncounter.id;
      const committedAdv = stateful
        ? store.saveAdventure(escalated.session, escalated.session.id)
        : escalated.session;

      const syncResult = await syncMutationToFirestore(
        input.firestore_sync,
        ctx,
        buildAdventureFirestorePayload(committedAdv, input.firestore_sync)
      );

      return {
        mode: 'escalate',
        session_id: committedAdv.id,
        encounter_id: storedEncounter.id,
        procedure: storedEncounter.procedure,
        in_media_res: storedEncounter.inMediaRes,
        next_recommended_tool: storedEncounter.inMediaRes
          ? 'machina_step2_primary_attack'
          : 'machina_step1_surprise',
        mathAudit: escalated.mathAudit,
        firestoreSync: syncResult,
        encounter_state: storedEncounter,
        adventure_state: committedAdv
      };
    }
  },
  {
    name: 'adventure_trigger_pacing_event',
    title: 'Trigger "Keep the Action Alive" Pacing Pressure & Procedure Step-Down',
    description:
      'WHEN TO CALL: Scene momentum stalls or party delays excessively. Applies Caudex Regulum "Keeping the Action Alive" rules: rolls deterministic hazard clock, narrows choices to 2 urgent options, increments pacing pressure, and steps down Procedure tier (3 -> 2 -> 1).',
    zodSchema: TriggerPacingEventInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof TriggerPacingEventInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const { session, stateful } = resolveSessionOrThrow(store, input);
      const res = triggerAdventurePacingEvent(session, {
        reason: input.reason,
        stepDownProcedure: input.step_down_procedure,
        hoursAdvanced: input.hours_advanced,
        pressureDelta: input.pressure_delta,
        manualRolls: input.manualRolls,
        rngSeed: input.rngSeed
      });

      const committed = stateful ? store.saveAdventure(res.session, res.session.id) : res.session;
      const syncResult = await syncMutationToFirestore(
        input.firestore_sync,
        ctx,
        buildAdventureFirestorePayload(committed, input.firestore_sync)
      );

      return {
        session_id: committed.id,
        previous_procedure: res.previousProcedure,
        new_procedure: res.newProcedure,
        pacing_event: res.pacingEvent,
        mathAudit: res.mathAudit,
        firestoreSync: syncResult,
        adventure_state: committed
      };
    }
  },
  {
    name: 'squad_manage_state',
    title: 'Manage Squad Roster, PC/aiPC Control Modes, Doctrines & Loadouts',
    description:
      'WHEN TO CALL: Inspecting or updating a Genesis squad and its PC / aiPC companions—switching control modes (pc vs aiPC), assigning tactical doctrines (balanced, medic_support, cautious_recon, vanguard, bodyguard), editing aiPersona, or setting default weapon/armor/alertness loadouts.',
    zodSchema: SquadManageInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof SquadManageInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const existing = input.squad_id ? store.getSquad(input.squad_id) : undefined;
      const res = manageSquadState(existing, {
        action: input.action,
        starterPresetId: input.starter_preset_id,
        squad: input.squad as Partial<SquadRecord> | undefined,
        member: input.member as any,
        characterId: input.character_id,
        controlMode: input.control_mode,
        aiDoctrine: input.ai_doctrine,
        aiPersona: input.ai_persona,
        weaponId: input.weapon_id as any,
        armorId: input.armor_id as any,
        alertness: input.alertness as any
      });

      const saved = store.saveSquad(res.squad, input.squad_id || res.squad.id);
      for (const m of saved.members) {
        if (m.character) {
          store.saveCharacter(m.character, m.characterId);
        }
      }

      const syncResult = await syncMutationToFirestore(input.firestore_sync, ctx, {
        squad: input.firestore_sync?.squadId
          ? {
              members: saved.members,
              memberIds: saved.memberIds
            }
          : undefined
      });

      return {
        squad_id: saved.id,
        name: saved.name,
        member_count: saved.members.length,
        mathAudit: res.mathAudit,
        firestoreSync: syncResult,
        squad: saved
      };
    }
  }
];
