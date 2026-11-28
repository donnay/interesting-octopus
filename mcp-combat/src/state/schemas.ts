import { z } from 'zod';

export const ProcedureTierSchema = z
  .union([z.literal(1), z.literal(2), z.literal(3)])
  .describe('1 = Space Opera (fast d100), 2 = Tactical (Table #3.1 + AP), 3 = Hardcore Sim (Full Tables #3.1/#3.2/#3.3 + Armor/Adversity)');

export const CanonicalSpeciesNameSchema = z.enum([
  'Human',
  'Low Kaa',
  'Blue Aracnian',
  'Eebek',
  'Fenbin',
  'Gliff',
  'Krane',
  'Faborian',
  'Mahendoshi',
  'Sooaacoli',
  'Tanaian',
  'Tsoegorthin',
  'Vjesperé',
  'Sentry Construct'
]);

export const SegmentKeySchema = z.enum([
  'head',
  'neck',
  'upperTorso',
  'midTorso',
  'lowerTorso',
  'tail',
  'leftArm',
  'rightArm',
  'secondArmPair',
  'leftLeg',
  'rightLeg'
]);

export const SegmentStateSchema = z.object({
  taken: z.number().min(0),
  max: z.number().min(1)
});

export const SegmentRecordSchema = z.object({
  head: SegmentStateSchema.optional(),
  neck: SegmentStateSchema.optional(),
  upperTorso: SegmentStateSchema.optional(),
  midTorso: SegmentStateSchema.optional(),
  lowerTorso: SegmentStateSchema.optional(),
  tail: SegmentStateSchema.optional(),
  leftArm: SegmentStateSchema.optional(),
  rightArm: SegmentStateSchema.optional(),
  secondArmPair: SegmentStateSchema.optional(),
  leftLeg: SegmentStateSchema.optional(),
  rightLeg: SegmentStateSchema.optional()
});

export const CharacterStatsSchema = z.object({
  PS: z.number().min(1),
  AG: z.number().min(1),
  CO: z.number().min(1),
  PR: z.number().min(1),
  AIM: z.number().min(1),
  BRAWL: z.number().min(1),
  MOVE: z.number().min(1)
});

export const AlertnessKeySchema = z.enum([
  'Combat',
  'Expecting',
  'Focused',
  'Cautious',
  'Alert',
  'Tired',
  'Careless',
  'Sleeping'
]);

export const StanceKeySchema = z.enum([
  'standing',
  'steadied',
  'kneeling',
  'coverQuarter',
  'coverHalf',
  'coverThreeQuarter',
  'dodging'
]);

export const WeaponIdSchema = z.enum([
  'fusionRifle',
  'autoPistol',
  'stingRay',
  'autolaser',
  'policeLaser',
  'stormHvlcmg',
  'wristLaser',
  'screamer',
  'ee99Flamer',
  'laserSword',
  'sphereBeam'
]);

export const ArmorIdSchema = z.enum([
  'none',
  'vacSuit',
  'armoredVest',
  'prismSuit',
  'livingArmor'
]);

export const MeleeManeuverIdSchema = z.enum([
  'none',
  'boxer',
  'sideKick',
  'uppercut',
  'tackle'
]);

export const FactionSchema = z.enum(['party', 'hostile']);

export const ControlModeSchema = z
  .enum(['pc', 'aiPC', 'npc'])
  .describe('"pc" = Human Player Character, "aiPC" = AI Game Master-piloted Squad Companion, "npc" = Hostile/Neutral NPC');

export const AiDoctrineIdSchema = z
  .enum(['balanced', 'medic_support', 'cautious_recon', 'vanguard', 'bodyguard'])
  .describe('Tactical doctrine guiding aiPC automated turns and roleplay');

export const CombatantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string(),
  faction: FactionSchema,
  controlMode: ControlModeSchema.optional(),
  aiDoctrine: AiDoctrineIdSchema.optional(),
  aiPersona: z.string().max(1000).optional(),
  race: CanonicalSpeciesNameSchema,
  stats: CharacterStatsSchema,
  ap: z.number().min(0),
  maxAp: z.number().min(1),
  alertness: AlertnessKeySchema,
  stance: StanceKeySchema,
  weaponId: WeaponIdSchema,
  ammo: z.number().min(0),
  armorId: ArmorIdSchema,
  awake: z.boolean(),
  lockedOut: z.boolean(),
  segments: SegmentRecordSchema
});

export const CombatLogEntrySchema = z.object({
  id: z.string(),
  round: z.number().int().min(1),
  tag: z.string(),
  text: z.string()
});

export const SurpriseRollEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  faction: FactionSchema,
  threshold: z.number(),
  roll: z.number().nullable(),
  margin: z.number(),
  rawMargin: z.number().optional(),
  wokeUp: z.boolean().optional(),
  wasSleeping: z.boolean().optional(),
  note: z.string()
});

export const InitiativeRollEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  faction: FactionSchema,
  roll: z.number().int().min(1).max(100)
});

export const EncounterStateSchema = z.object({
  id: z.string().min(1),
  presetKey: z.enum(['carakuss', 'andromedian', 'custom']).optional(),
  title: z.string(),
  ambient: z.string(),
  terrainClass: z.number().int().min(0).max(9),
  rangeM: z.number().min(0.5),
  inMediaRes: z.boolean(),
  procedure: ProcedureTierSchema,
  round: z.number().int().min(1),
  step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  surpriseResolved: z.boolean(),
  surpriseWinnerId: z.string().nullable(),
  surpriseResults: z.array(SurpriseRollEntrySchema).nullable(),
  initiativeOrder: z.array(z.string()),
  initiativeRolls: z.array(InitiativeRollEntrySchema).nullable(),
  activeCombatantId: z.string().nullable(),
  combatants: z.array(CombatantSchema).min(1),
  combatLog: z.array(CombatLogEntrySchema)
});

export const SpawnCombatantInputSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1),
  role: z.string().optional(),
  faction: FactionSchema,
  controlMode: ControlModeSchema.optional(),
  aiDoctrine: AiDoctrineIdSchema.optional(),
  aiPersona: z.string().max(1000).optional(),
  race: z.string().min(1).describe('Canonical Genesis species (e.g. Human, Low Kaa, Blue Aracnian, Eebek, Krane, Faborian, Mahendoshi, Vjesperé, Tanaian, Sentry Construct)'),
  stats: CharacterStatsSchema.partial().optional().describe('Optional overrides over Table #1.3 racial averages'),
  alertness: AlertnessKeySchema.optional(),
  stance: StanceKeySchema.optional(),
  weaponId: WeaponIdSchema.optional(),
  ammo: z.number().int().min(0).optional(),
  armorId: ArmorIdSchema.optional(),
  awake: z.boolean().optional(),
  segmentMaxOverrides: z.record(SegmentKeySchema, z.number().min(1)).optional()
});

export const CreateEncounterInputSchema = z.object({
  encounter_id: z.string().min(1).optional().describe('Optional custom ID to store this session under'),
  preset: z.enum(['carakuss', 'andromedian']).optional().describe('Canonical preset ("carakuss" = Dawn Ambush example, "andromedian" = Docking Bay 7 skirmish). Omit when providing custom combatants.'),
  procedure: ProcedureTierSchema.default(3).describe('Combat complexity tier: 1 (Space Opera), 2 (Tactical), 3 (Hardcore Sim).'),
  title: z.string().optional(),
  ambient: z.string().optional(),
  terrainClass: z.number().int().min(0).max(9).optional(),
  rangeM: z.number().min(0.5).optional(),
  inMediaRes: z.boolean().optional(),
  combatants: z.array(SpawnCombatantInputSchema).min(2).optional().describe('Custom party + hostile roster built via Table #1.3 & Table #1.5')
});

export const EncounterRefFields = {
  encounter_id: z.string().min(1).optional().describe('ID of a stored encounter session (stateful mode).'),
  encounter_state: EncounterStateSchema.optional().describe('Full EncounterState JSON object (stateless pass-through mode).')
};

export const GetEncounterStateInputSchema = z.object({
  ...EncounterRefFields
});

export const Step1SurpriseInputSchema = z.object({
  ...EncounterRefFields,
  useCanonicalExample: z.boolean().optional().describe('Use canonical rulebook rolls for Carakuss Dawn Ambush (Vaughn 21, Nixole 46, Ktchk 38).'),
  manual_rolls: z
    .record(z.string(), z.number().int().min(1).max(100))
    .optional()
    .describe('Optional map of combatantId -> physical d100 roll (1-100) for tabletop hybrid play.')
});

export const Step2PrimaryAttackInputSchema = z.object({
  ...EncounterRefFields,
  useCanonicalExample: z.boolean().optional().describe('Use canonical Carakuss Round 2 preview rolls (Vaughn 41, Nixole 68, Ktchk 74).'),
  manual_rolls: z
    .record(z.string(), z.number().int().min(1).max(100))
    .optional()
    .describe('Optional map of combatantId -> physical d100 initiative roll (1-100).')
});

export const Step3ActionApInputSchema = z.object({
  ...EncounterRefFields,
  combatant_id: z.string().optional().describe('Acting combatant ID (defaults to activeCombatantId).'),
  action: z.enum(['move', 'stance', 'reload', 'equip_weapon']).describe('Tactical AP action to perform.'),
  delta_range_m: z.number().optional().describe('For action="move": change in range in meters (negative = close distance, positive = withdraw).'),
  gait: z.enum(['walk', 'run', 'sprint']).optional().describe('For action="move": Table #3.5.3 movement speed (1 / 3 / 4 AP per 5m, or 10 / 16 / 20 silent in Proc 3).'),
  silent: z.boolean().optional().describe('Use Table #3.5.3 Silent Stealth AP multipliers (Procedure 3).'),
  stance: StanceKeySchema.optional().describe('For action="stance": new stance/cover posture.'),
  weapon_id: WeaponIdSchema.optional().describe('For action="equip_weapon": weapon ID to ready (3 AP in Proc 2-3).')
});

export const Step4PreviewToHitInputSchema = z.object({
  ...EncounterRefFields,
  attacker_id: z.string().optional().describe('Attacker ID (defaults to activeCombatantId).'),
  target_id: z.string().optional().describe('Target combatant ID (defaults to first opposing combatant).'),
  maneuver_id: MeleeManeuverIdSchema.optional().describe('Optional Table #3.5.1 brawling maneuver instead of ranged weapon.'),
  range_m: z.number().min(0.5).optional().describe('Optional hypothetical range override in meters.')
});

export const ManualRollsAttackSchema = z.object({
  hitD100: z.number().int().min(1).max(100).optional().describe('Physical d100 attack roll (1-100).'),
  locD100: z.number().int().min(1).max(100).optional().describe('Physical Table #3.3.3 Random Hit body location roll (1-100).'),
  sideD10: z.number().int().min(1).max(10).optional().describe('Physical Left (1-5) / Right (6-10) d10 roll.'),
  faceD10: z.number().int().min(1).max(10).optional().describe('Physical Front (1-5) / Back (6-10) d10 roll.')
});

export const Step4And5ResolveAttackInputSchema = z.object({
  ...EncounterRefFields,
  attacker_id: z.string().optional().describe('Attacker ID (defaults to activeCombatantId).'),
  target_id: z.string().optional().describe('Target combatant ID (defaults to first opposing combatant).'),
  aimed_segment: SegmentKeySchema.optional().describe('Aimed body segment (applies when roll qualifies for Placed Shot: >20 under Net To-Hit and weapon is not sightless).'),
  maneuver_id: MeleeManeuverIdSchema.optional().describe('Optional Table #3.5.1 unarmed maneuver.'),
  manual_rolls: ManualRollsAttackSchema.optional().describe('Optional tabletop physical dice overrides.')
});

export const ApplyTriageInputSchema = z.object({
  ...EncounterRefFields,
  target_id: z.string().min(1).describe('ID of wounded combatant receiving medical triage.'),
  mode: z.enum(['medkit', 'grimReaper']).describe('"medkit" (-8 DP all species) or "grimReaper" (-14 DP Human & Eebek only).')
});

export const AdvanceTurnOrRoundInputSchema = z.object({
  ...EncounterRefFields,
  mode: z.enum(['auto', 'next_turn', 'next_round']).default('auto').describe('"auto" steps to next unlocked conscious combatant or starts next round if done.')
});
