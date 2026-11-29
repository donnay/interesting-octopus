import { z } from 'zod';
import { chargenCreateCharacter } from '../../../shared/genesis-rules/chargen.js';
import { calculateStellarTransit } from '../../../shared/genesis-rules/flight.js';
import {
  FirestoreSyncInputSchema,
  syncMutationToFirestore,
  type FirestoreSyncContext
} from '../state/firestoreSync.js';
import type { EncounterStore } from '../state/store.js';
import type { McpToolDefinition } from './lifeTools.js';

const ChargenCreateInputSchema = z.object({
  character_id: z
    .string()
    .min(1)
    .optional()
    .describe('Optional character ID to store the generated CharacterRecord inside the local Engine store.'),
  name: z.string().optional().describe('Character name (defaults to generated placeholder if omitted).'),
  mode: z
    .enum(['rolled', 'racial_average'])
    .optional()
    .describe('"rolled" (canonical Chapter 1 random generation) or "racial_average" (Table #1.3 averages).'),
  raceKey: z
    .string()
    .optional()
    .describe('Canonical species key ("human", "lowkaa", "eebek", "aracnian", "aracnian_blue", "krane", "faborian", "fenbin", "gliff", "mahendoshi", "sooaacoli", "tanaian", "tsoegorthin", "vjespere").'),
  sex: z.enum(['Male', 'Female', 'Other']).optional().describe('Biological sex / Krane encultured skill selector.'),
  occupationId: z
    .string()
    .optional()
    .describe('Canonical Table #1.14 occupation ID or name (e.g., "explorer", "investigator", "specialist_medic", "militia").'),
  controlMode: z.enum(['pc', 'aiPC']).optional().describe('Player Character ("pc") vs AI GM Companion ("aiPC").'),
  aiDoctrine: z
    .enum(['balanced', 'medic_support', 'cautious_recon', 'vanguard', 'bodyguard'])
    .optional()
    .describe('Canonical tactical doctrine for aiPC companions.'),
  aiPersona: z.string().max(500).optional().describe('Optional roleplay persona notes for the character.'),
  yearsAtIgal: z.number().min(0).max(12).optional().describe('I.G.A.L. schooling duration budget in years (default 3 years).'),
  igalSkillIds: z
    .array(z.number().int().positive())
    .optional()
    .describe('Ordered list of skillIds (from genesis://tables/chargen) to study/upgrade during I.G.A.L. years.'),
  checkXenoDiscipline: z
    .boolean()
    .optional()
    .describe('Roll optional 3:10sd Xeno-Disciplines latent Power Points & Focus% check (Table #2.2).'),
  extraLanguageName: z.string().optional().describe('Optional native/bonus language name.'),
  manualRolls: z
    .array(z.number().int().min(0).max(1000))
    .optional()
    .describe('Optional physical tabletop dice values consumed in exact Genesis Chargen order (race/aracnian sub-roll, 8 attributes, appearance, mass, height, age, funds, xeno 3d10).'),
  rngSeed: z.string().min(1).optional().describe('Optional deterministic PRNG seed for reproducible character creation.'),
  firestore_sync: FirestoreSyncInputSchema.optional()
});

const FlightCalculateInputSchema = z.object({
  originPreset: z
    .string()
    .optional()
    .describe('Origin star system or planet name/alias from the 55-system Star Catalog (e.g. "Sol", "Alpha Centauri", "Awmonee", "Carakuss", "Tabell", "Vega", "Pleiades", "The Commons").'),
  originX: z.number().optional().describe('Custom Origin galactic X coordinate in light-years.'),
  originY: z.number().optional().describe('Custom Origin galactic Y coordinate in light-years.'),
  originZ: z.number().optional().describe('Custom Origin galactic Z coordinate in light-years.'),
  destPreset: z
    .string()
    .optional()
    .describe('Destination star system or planet name/alias from the 55-system Star Catalog (default "Alpha Centauri").'),
  destX: z.number().optional().describe('Custom Destination galactic X coordinate in light-years.'),
  destY: z.number().optional().describe('Custom Destination galactic Y coordinate in light-years.'),
  destZ: z.number().optional().describe('Custom Destination galactic Z coordinate in light-years.'),
  shipPreset: z
    .string()
    .optional()
    .describe('Canonical starship profile preset (e.g. "Andromedian", "Heavy High-Liner", "Corvette", "Fast Courier", "Ultra-Sprint Racer").'),
  vMax: z.number().positive().optional().describe('Maximum sub-light velocity (m/s).'),
  power: z.number().positive().optional().describe('DWarp core power output (MW, average ship P = 60, reference P_0 = 120).'),
  coreMass: z.number().positive().optional().describe('DWarp core mass (kg, average ship M = 10, reference M_0 = 20).'),
  dampeners: z.number().min(0).optional().describe('Inertial G-dampener rating (G).'),
  isRoundTrip: z.boolean().optional().describe('Multiply warp and accel/decel time by 2x for round-trip transit.'),
  deltaRatioOverride: z
    .number()
    .positive()
    .optional()
    .describe('Optional direct DeltaRatio override (for testing supercritical micro-singularity crunch hazard alerts when <= 1.39e-8).'),
  astrogation: z
    .object({
      procedure: z.union([z.literal(1), z.literal(2)]).optional().describe('Skill resolution procedure: 1 (Simple d100 + Adv <= Apt) or 2 (Table #2.1 Apt + Exp vs Adv).'),
      skillName: z.string().optional().describe('Astrogation skill name (default "Navigation (Astrogation)").'),
      skillCategory: z.enum(['TECH', 'SCI']).optional().describe('Skill category (TECH for Navigation/Pilot, SCI for Astronomy).'),
      skillAptitude: z.number().min(1).max(150).optional().describe('Navigator skill aptitude (1–150).'),
      categoryExperience: z.number().min(0).max(150).optional().describe('Navigator category experience (0–150).'),
      routeTier: z
        .enum(['charted_first_sphere', 'colonial_border', 'second_sphere', 'deep_frontier', 'uncharted_anomaly'])
        .optional()
        .describe('Route corridor difficulty tier (auto-detected from origin/destination if omitted).'),
      hazards: z
        .array(
          z.enum([
            'deltawarp_sensor',
            'outdated_chart',
            'combat_duress',
            'gravity_well_fringe',
            'no_chart',
            'inside_counterpoise'
          ])
        )
        .optional()
        .describe('Optional situational astrogation modifiers.'),
      extraAdversity: z.number().optional().describe('Additional GM situational adversity modifier.'),
      baseSkillTimeTurns: z.number().positive().optional().describe('Base plotting turns before Table #2.1 divisor (default 10).'),
      manualRoll: z.number().min(1).max(100).optional().describe('Optional manual 1:100sd roll for deterministic verification.'),
      rngSeed: z.string().optional().describe('Optional RNG seed for deterministic verification.')
    })
    .optional()
    .describe('Optional Astro-navigation course-plotting skill check resolved alongside the transit calculation.')
});

export const PHASE3_TOOL_DEFINITIONS: McpToolDefinition<any>[] = [
  {
    name: 'chargen_create_character',
    title: 'Generate Canonical Genesis RPG Character (Steps 1–15)',
    description:
      'WHEN TO CALL: Creating a full deterministic Genesis RPG (Caudex Regulum) character with Table #1.1–#1.14 rules: species roll, 8 Attributes, Table #1.4 Appearance/Influence, Secondary Stats (AIM/BRAWL/MOVE), CO-scaled Table #1.5 segment Damage Record, Background & Encultured Skills (including Krane Sex split), Table #1.8 I.G.A.L. courses, Languages, starting Dits, optional Xeno-Disciplines Power/Focus check, and aiPC Doctrine metadata.',
    zodSchema: ChargenCreateInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    },
    execute: async (input: z.infer<typeof ChargenCreateInputSchema>, store: EncounterStore, ctx?: FirestoreSyncContext) => {
      const result = chargenCreateCharacter({
        id: input.character_id,
        name: input.name,
        mode: input.mode,
        raceKey: input.raceKey,
        sex: input.sex,
        occupationId: input.occupationId,
        controlMode: input.controlMode,
        aiDoctrine: input.aiDoctrine,
        aiPersona: input.aiPersona,
        yearsAtIgal: input.yearsAtIgal,
        igalSkillIds: input.igalSkillIds,
        checkXenoDiscipline: input.checkXenoDiscipline,
        extraLanguageName: input.extraLanguageName,
        manualRolls: input.manualRolls,
        rngSeed: input.rngSeed
      });

      const saved = store.saveCharacter(result.character, input.character_id || result.character.id);
      const syncResult = await syncMutationToFirestore(input.firestore_sync, ctx, {
        character: saved as unknown as Record<string, unknown>
      });

      return {
        character_id: saved.id,
        name: saved.name,
        raceKey: saved.raceKey,
        igalSummary: result.igalSummary,
        xenoSummary: result.xenoSummary,
        mathAudit: result.mathAudit,
        firestoreSync: syncResult,
        character: saved
      };
    }
  },
  {
    name: 'flight_calculate_transit',
    title: 'Calculate Interstellar Delta-Warp Transit & Crunch Hazard',
    description:
      'WHEN TO CALL: Computing 3D interstellar distances across the 55-system Master Star Catalog, DeltaRatio drive tuning (P vs M), canonical DWarp flight duration, inertial dampener G acceleration/deceleration time, optional Table #2.1 Astro-navigation course-plotting checks, and critical Micro-Singularity Court Crunch warnings (DeltaRatio <= 1.39e-8).',
    zodSchema: FlightCalculateInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    execute: (input: z.infer<typeof FlightCalculateInputSchema>) => {
      return { ...calculateStellarTransit(input) };
    }
  }
];
