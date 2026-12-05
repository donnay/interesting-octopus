import { z } from 'zod';
import {
  applyRacialAging,
  awardOrSpendPerformancePoints,
  resolveAttributeCheck,
  resolveEncumbranceAndTravel,
  resolveSkillCheck,
  resolveWoundsAndHealing
} from '../../../shared/genesis-rules/characterLife.js';
import type { CharacterRecord } from '../../../shared/genesis-rules/types.js';
import {
  FirestoreSyncInputSchema,
  syncMutationToFirestore,
  type FirestoreSyncContext
} from '../state/firestoreSync.js';
import type { EncounterStore } from '../state/store.js';

export interface McpToolDefinition<TInput = unknown> {
  name: string;
  title: string;
  description: string;
  zodSchema: z.ZodType<TInput>;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
  execute: (
    input: TInput,
    store: EncounterStore,
    ctx?: FirestoreSyncContext
  ) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

const AttributeStatKeySchema = z.enum([
  'PS',
  'AG',
  'CO',
  'PR',
  'WS',
  'IT',
  'MC',
  'IN',
  'AIM',
  'BRAWL',
  'MOVE'
]);

const SkillCategorySchema = z.enum([
  'COM',
  'LANG',
  'NON-TECH',
  'SCI',
  'SOCIO-SCI',
  'TECH',
  'XENO'
]);

const PerformanceCategorySchema = z.enum([
  'ATTR',
  'COM',
  'LANG',
  'NON-TECH',
  'SCI',
  'SOCIO-SCI',
  'TECH',
  'XENO'
]);

const CharacterJsonSchema = z.record(z.string(), z.unknown());

const HybridDiceFields = {
  manualRolls: z
    .array(z.number().int().min(0).max(1000))
    .optional()
    .describe('Optional exact tabletop physical dice rolls consumed in order (1:10sd, 1:100sd, or 1:1000sd).'),
  rngSeed: z
    .string()
    .min(1)
    .optional()
    .describe('Optional deterministic RNG seed string when reproducing digital rolls without manualRolls.'),
  firestore_sync: FirestoreSyncInputSchema.optional()
};

const AttributeCheckInputSchema = z.object({
  mode: z.enum(['environmental', 'opposed']).default('environmental'),
  attribute: AttributeStatKeySchema.describe('Primary or Secondary Attribute tested (PS, AG, CO, PR, WS, IT, MC, IN, AIM, BRAWL, MOVE).'),
  character_id: z.string().min(1).optional().describe('Stateful local store character ID.'),
  character: CharacterJsonSchema.optional().describe('Stateless Character JSON object.'),
  opponent_id: z.string().min(1).optional().describe('Optional stateful opponent character ID for opposed checks.'),
  opponent: CharacterJsonSchema.optional().describe('Optional stateless opponent Character JSON for opposed checks.'),
  opponentAttribute: AttributeStatKeySchema.optional().describe('Optional opposing attribute if different from challenger attribute.'),
  efficiencyMultiplier: z.number().min(0.05).max(1).optional().describe('Override active Encumbrance/Endurance Efficiency multiplier (e.g. 0.5, 0.25).'),
  segmentKey: z.string().optional().describe('Damaged body segment key (e.g. upperTorso, rightArm, upperArm) to compute Ability Percentage AP = remainingDP / undamagedDP.'),
  opponentSegmentKey: z.string().optional(),
  opponentEfficiencyMultiplier: z.number().min(0.05).max(1).optional(),
  environmentalModifier: z.number().optional().describe('Bonus/penalty applied to effective attribute from environment/gravity.'),
  adversityModifier: z.number().optional().describe('Situational adversity subtracted from effective attribute.'),
  ...HybridDiceFields
});

const SkillCheckInputSchema = z.object({
  character_id: z.string().min(1).optional(),
  character: CharacterJsonSchema.optional(),
  skillName: z.string().min(1).describe('Skill name from Character Sheet (e.g. Survival Science, Medical Science, Latagrea).'),
  skillCategory: SkillCategorySchema.describe('Strict skill category (COM, LANG, NON-TECH, SCI, SOCIO-SCI, TECH, XENO).'),
  procedure: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2).describe('1 = Simple (1:100sd + adv <= Aptitude); 2 = Table #2.1 (Aptitude + Cat Exp vs Adversity); 3 = Xeno-Disciplines (PP Adversity + Table #2.1 + mandatory Focus check).'),
  skillAptitude: z.number().min(1).max(200).optional(),
  categoryExperience: z.number().min(0).max(500).optional(),
  totalAdversity: z.number().min(0).max(100).default(1),
  baseSkillTimeTurns: z.number().positive().default(10).describe('Base turns before dividing by Table #2.1 result.'),
  efficiencyMultiplier: z.number().min(0.05).max(1).optional(),
  segmentKey: z.string().optional().describe('Damaged segment key to compute exact Ability Percentage AP.'),
  woundPenaltyPct: z.number().min(0).max(100).optional(),
  actionDomain: z.enum(['physical', 'mental']).default('physical'),
  perceivedTempC: z.number().optional().describe('Optional perceived °C temperature to apply canonical Table #2.10 Heat (>=0°C) or Regulum+ Table #2.10+ Cold (<0°C) modifiers.'),
  heatImpactKind: z.enum(['MOVE', 'PER', 'AIM', 'BRAWL', 'AG', 'NONE']).default('NONE'),
  xenoAvailablePowerPoints: z.number().min(0).optional(),
  xenoPowerPointsExpended: z.number().min(0).optional(),
  xenoFocusPct: z.number().min(0).max(100).optional(),
  xenoExperiencePoints: z.number().min(0).max(600).optional(),
  ...HybridDiceFields
});

const EncumbranceAndTravelInputSchema = z.object({
  character_id: z.string().min(1).optional(),
  character: CharacterJsonSchema.optional(),
  solveFor: z.enum(['distance', 'time', 'velocity']).optional().describe('Newtonian variable to solve (D=V*T, T=D/V, V=D/T).'),
  distanceKm: z.number().min(0).optional(),
  velocityKmh: z.number().positive().optional(),
  durationHours: z.number().positive().optional(),
  weaponIds: z.array(z.string()).optional(),
  equipmentIds: z.array(z.string()).optional(),
  armorId: z.string().optional(),
  extraMassKg: z.number().min(0).optional(),
  terrainSpeedMultiplier: z.number().min(0.1).max(2.0).optional(),
  perceivedTempC: z.number().optional().describe('Optional perceived °C temperature (>=0°C Table #2.10 Heat; <0°C Regulum+ Table #2.10+ Cold).'),
  airTempC: z.number().optional().describe('Optional sub-zero ambient air °C for Regulum+ Table #2.11+ cold wind-chill calculation when perceivedTempC is omitted.'),
  windKmh: z.number().min(0).optional().describe('Optional wind speed in km/h for Regulum+ Table #2.11+ cold wind-chill calculation.'),
  shelter: z.enum(['none', 'windbreak', 'heated']).optional().describe('Optional cold shelter modifier (+10°C windbreak, +30°C heated shelter).'),
  wet: z.boolean().optional().describe('Optional soaked clothing modifier (-10°C) for Regulum+ Table #2.11+.'),
  motionless: z.boolean().optional().describe('Optional exhausted/motionless watch modifier (-5°C) for Regulum+ Table #2.11+.'),
  coldClothingMode: z.string().optional().describe('Optional attire override (suit_auto, vacSuit, livingArmor, heavy_cold_clothing, moderate_clothing, light_clothing) for Regulum+ Table #2.11+.'),
  previewAttributeScore: z.number().min(1).optional().describe('Optional Attribute score to scale by computed Efficiency multiplier.'),
  previewSkillPlusExp: z.number().min(1).optional().describe('Optional (Aptitude + Experience) sum to scale by computed Efficiency multiplier.'),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const WoundsAndHealingInputSchema = z.object({
  character_id: z.string().min(1).optional(),
  character: CharacterJsonSchema.optional(),
  segmentKey: z.string().default('upperTorso'),
  damageDpInflicted: z.number().min(0).optional(),
  damageType: z
    .enum([
      'bruise_bludgeon',
      'laceration_blade',
      'projectile',
      'laser_thermal',
      'plasma_explosive',
      'sonic',
      'radiation_burn',
      'chemical_burn'
    ])
    .default('laser_thermal'),
  treatmentTier: z
    .enum(['untreated', 'first_aid', 'minor_surgery', 'major_surgery', 'genetic_surgery'])
    .default('first_aid'),
  environmentTier: z
    .enum(['hospital_sterile', 'clean_shelter', 'field_camp', 'hostile_contaminated'])
    .default('clean_shelter'),
  isInfected: z.boolean().default(false),
  daysElapsed: z.number().min(0).default(0),
  untreatedRounds: z.number().int().min(0).default(0),
  burnIntensity: z.number().min(0).optional().describe('Burns = intensity * 10% severity, 5 days ES per severity (halved by Promethel Gel).'),
  pharmaceuticals: z
    .array(
      z.enum([
        'endbleed',
        'bioxin',
        'd_zine',
        'instacast',
        'thenelin_rgf',
        'promethel_gel',
        'thermozine',
        'grim_reaper'
      ])
    )
    .optional(),
  hoursClinicallyDead: z.number().min(0).optional(),
  customModifierDelta: z.number().optional(),
  ...HybridDiceFields
});

const PerformancePointsInputSchema = z.object({
  character_id: z.string().min(1).optional(),
  character: CharacterJsonSchema.optional(),
  action: z.enum(['award', 'spend', 'inspect']),
  category: PerformanceCategorySchema,
  points: z.number().int().min(0).default(1),
  spendTargetType: z.enum(['category_experience', 'skill_aptitude', 'attribute']).optional().describe('Conversion ratio: 1:1 category_experience, 5:1 skill_aptitude, 10:1 attribute.'),
  targetSkillNameOrId: z.union([z.string(), z.number().int()]).optional(),
  targetAttribute: AttributeStatKeySchema.optional(),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const AgingInputSchema = z.object({
  character_id: z.string().min(1).optional(),
  character: CharacterJsonSchema.optional(),
  yearsElapsed: z.number().min(0).optional(),
  targetAge: z.number().min(0).optional(),
  ...HybridDiceFields
});

function persistIfStateful(
  store: EncounterStore,
  character: CharacterRecord,
  characterId?: string
) {
  const id = characterId || character.id;
  if (id && (characterId || store.getCharacter(id))) {
    return store.saveCharacter(character, id);
  }
  return character;
}

export const CHARACTER_LIFE_TOOL_DEFINITIONS: McpToolDefinition<any>[] = [
  {
    name: 'character_life_attribute_check',
    title: 'Character Life: Attribute Check (Environmental or Opposed)',
    description:
      'WHEN TO CALL: Resolving environmental attribute checks (1:100sd <= effectiveAttribute) or opposed character-vs-character checks (furthest under effective Attribute wins) using theEngine rules. Automatically applies active Encumbrance Efficiency and damaged limb/segment Ability Percentage (AP = remainingDP / undamagedDP), awards 1 ATTR Performance Point tick, and returns a full mathAudit.',
    zodSchema: AttributeCheckInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof AttributeCheckInputSchema>, store, ctx) => {
      const { record: charRecord, stateful: charStateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });
      let oppRecord: CharacterRecord | undefined;
      let oppStateful = false;
      if (input.mode === 'opposed') {
        const resOpp = store.resolveCharacter({
          character_id: input.opponent_id,
          character: input.opponent as CharacterRecord | undefined
        });
        oppRecord = resOpp.record;
        oppStateful = resOpp.stateful;
      }

      const result = resolveAttributeCheck({
        mode: input.mode,
        attribute: input.attribute,
        character: charRecord,
        opponent: oppRecord,
        opponentAttribute: input.opponentAttribute,
        efficiencyMultiplier: input.efficiencyMultiplier,
        segmentKey: input.segmentKey,
        opponentSegmentKey: input.opponentSegmentKey,
        opponentEfficiencyMultiplier: input.opponentEfficiencyMultiplier,
        environmentalModifier: input.environmentalModifier,
        adversityModifier: input.adversityModifier,
        manualRolls: input.manualRolls,
        rngSeed: input.rngSeed
      });

      const savedChar = charStateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;
      const savedOpp =
        result.updatedOpponent && oppStateful
          ? persistIfStateful(store, result.updatedOpponent, input.opponent_id)
          : result.updatedOpponent;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        ...(savedOpp ? { updatedOpponent: savedOpp } : {}),
        firestoreSync
      };
    }
  },
  {
    name: 'character_life_skill_check',
    title: 'Character Life: Skill & Xeno-Discipline Check',
    description:
      'WHEN TO CALL: Resolving non-combat Skill checks (Proc 1 Simple, Proc 2 Table #2.1, or Proc 3 Xeno-Disciplines Power Point Adversity + mandatory Focus check). Computes canonical timeRequiredTurns = baseSkillTime / table2_1Value (pass or fail), applies segment AP, wound modifiers, Table #2.10 Heat (>=0°C) or Regulum+ Table #2.10+ Cold (<0°C) penalties, awards 1 category-specific Performance Point tick, and returns mathAudit.',
    zodSchema: SkillCheckInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof SkillCheckInputSchema>, store, ctx) => {
      const { record: charRecord, stateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });

      const result = resolveSkillCheck({
        ...input,
        character: charRecord
      });

      const savedChar = stateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        firestoreSync
      };
    }
  },
  {
    name: 'character_life_encumbrance_and_travel',
    title: 'Character Life: Encumbrance, Travel (D=V*T) & Efficiency',
    description:
      'WHEN TO CALL: Computing carried gear mass against Table #2.9 endurance limits, solving Newtonian D = V * T / T = D / V / V = D / T, scaling travel speed by Table #2.10 Heat (>=0°C) or Regulum+ Table #2.10+/#2.11+ Cold (<0°C), and computing inverse Performance & Efficiency (1.0 within limits; 0.5 at 2x load or duration; 0.25 at 2x load for 2x duration) with attribute/skill preview scaling.',
    zodSchema: EncumbranceAndTravelInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof EncumbranceAndTravelInputSchema>, store, ctx) => {
      const { record: charRecord, stateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });

      const result = resolveEncumbranceAndTravel({
        ...input,
        character: charRecord
      });

      const savedChar = stateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        firestoreSync
      };
    }
  },
  {
    name: 'character_life_wounds_and_healing',
    title: 'Character Life: Wounds, Shock, Healing & Pharmaceuticals',
    description:
      'WHEN TO CALL: Resolving Table #3-25.1 healing modifiers -> immediate heal (<0 w/ ghost pain) or Table #3-25 (days, hours) daily DP/% recovery + injury stage updates, Unconsciousness, Shock/Infection checks, Burns (intensity * 10%, 5d ES), and Pharmaceuticals (Endbleed, Bioxin, D-zine, Instacast, Thenelin RGF, Promethel Gel, Thermozine, Grim Reaper Human/Eebek check).',
    zodSchema: WoundsAndHealingInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof WoundsAndHealingInputSchema>, store, ctx) => {
      const { record: charRecord, stateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });

      const result = resolveWoundsAndHealing({
        ...input,
        character: charRecord
      });

      const savedChar = stateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        firestoreSync
      };
    }
  },
  {
    name: 'character_life_performance_points',
    title: 'Character Life: Award or Spend Performance Points',
    description:
      'WHEN TO CALL: Tracking or converting Performance Points under strict category isolation (COM points cannot cross into TECH or ATTR). Enforces exact canonical conversion ratios: 1:1 into Category Experience, 5:1 into Skill Aptitude, or 10:1 into an Attribute.',
    zodSchema: PerformancePointsInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof PerformancePointsInputSchema>, store, ctx) => {
      const { record: charRecord, stateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });

      const result = awardOrSpendPerformancePoints({
        ...input,
        character: charRecord
      });

      const savedChar = stateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        firestoreSync
      };
    }
  },
  {
    name: 'character_life_aging',
    title: 'Character Life: Racial Aging & Table #2.8 Thresholds',
    description:
      'WHEN TO CALL: Advancing character age across campaigns and applying Table #2.8 racial age-class thresholds (Child, Youth, Adult, Middle-Aged, Old, Venerable), deterministic attribute shifts, Secondary Stat recalculation, and longevity checks.',
    zodSchema: AgingInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof AgingInputSchema>, store, ctx) => {
      const { record: charRecord, stateful } = store.resolveCharacter({
        character_id: input.character_id,
        character: input.character as CharacterRecord | undefined
      });

      const result = applyRacialAging({
        ...input,
        character: charRecord
      });

      const savedChar = stateful
        ? persistIfStateful(store, result.updatedCharacter, input.character_id)
        : result.updatedCharacter;

      const firestoreSync = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: savedChar as unknown as Record<string, unknown>
      });

      return {
        ...result,
        updatedCharacter: savedChar,
        firestoreSync
      };
    }
  }
];
