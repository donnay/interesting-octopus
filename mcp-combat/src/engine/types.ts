/**
 * Canonical Genesis RPG ("Caudex Machina") core engine types.
 * Zero external runtime dependencies so browser UI and Node MCP server share one truth.
 */

export type ProcedureTier = 1 | 2 | 3;

export type CanonicalSpeciesName =
  | 'Human'
  | 'Low Kaa'
  | 'Blue Aracnian'
  | 'Eebek'
  | 'Fenbin'
  | 'Gliff'
  | 'Krane'
  | 'Faborian'
  | 'Mahendoshi'
  | 'Sooaacoli'
  | 'Tanaian'
  | 'Tsoegorthin'
  | 'Vjesperé'
  | 'Sentry Construct';

export type SegmentKey =
  | 'head'
  | 'neck'
  | 'upperTorso'
  | 'midTorso'
  | 'lowerTorso'
  | 'tail'
  | 'leftArm'
  | 'rightArm'
  | 'secondArmPair'
  | 'leftLeg'
  | 'rightLeg';

export interface SegmentState {
  taken: number;
  max: number;
}

export type SegmentRecord = Partial<Record<SegmentKey, SegmentState>>;

export interface CharacterStats {
  PS: number;
  AG: number;
  CO: number;
  PR: number;
  AIM: number;
  BRAWL: number;
  MOVE: number;
}

export type AlertnessKey =
  | 'Combat'
  | 'Expecting'
  | 'Focused'
  | 'Cautious'
  | 'Alert'
  | 'Tired'
  | 'Careless'
  | 'Sleeping';

export type StanceKey =
  | 'standing'
  | 'steadied'
  | 'kneeling'
  | 'coverQuarter'
  | 'coverHalf'
  | 'coverThreeQuarter'
  | 'dodging';

export type WeaponId =
  | 'fusionRifle'
  | 'autoPistol'
  | 'stingRay'
  | 'autolaser'
  | 'policeLaser'
  | 'stormHvlcmg'
  | 'wristLaser'
  | 'screamer'
  | 'ee99Flamer'
  | 'laserSword'
  | 'sphereBeam';

export type WeaponDamageType =
  | 'energy'
  | 'projectile'
  | 'laser'
  | 'caseless'
  | 'sonic'
  | 'inc'
  | 'melee';

export type ArmorId =
  | 'none'
  | 'vacSuit'
  | 'armoredVest'
  | 'prismSuit'
  | 'livingArmor';

export type MeleeManeuverId =
  | 'none'
  | 'boxer'
  | 'sideKick'
  | 'uppercut'
  | 'tackle';

export type Faction = 'party' | 'hostile';

export type ControlMode = 'pc' | 'aiPC' | 'npc';

export type AiDoctrineId =
  | 'balanced'
  | 'medic_support'
  | 'cautious_recon'
  | 'vanguard'
  | 'bodyguard';

export interface SpeciesSpec {
  code: string;
  name: CanonicalSpeciesName;
  avg: CharacterStats;
  terrainClassShift: number;
  profileMod: number;
  baseDP: Partial<Record<SegmentKey, number>>;
  traits: string[];
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  wepDif: number;
  wepMod: number;
  maxAmmo: number;
  apCost: number;
  type: WeaponDamageType;
  sightless: boolean;
  stunner?: boolean;
  sensory: string;
  smell: string;
}

export interface ArmorSpec {
  id: ArmorId;
  name: string;
  soak: number;
  laserReflect?: boolean;
  covers: SegmentKey[];
}

export interface AlertnessSpec {
  forMod: number;
  againstMod: number;
  label: string;
}

export interface TerrainClassSpec {
  cls: number;
  name: string;
  mod: number;
}

export interface StanceSpec {
  label: string;
  marksmanMod: number;
  targetMod: number;
}

export interface MeleeManeuverSpec {
  id: MeleeManeuverId;
  name: string;
  ap: number;
  dmgBonus: number;
}

export interface Combatant {
  id: string;
  name: string;
  role: string;
  faction: Faction;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  race: CanonicalSpeciesName;
  stats: CharacterStats;
  ap: number;
  maxAp: number;
  alertness: AlertnessKey;
  stance: StanceKey;
  weaponId: WeaponId;
  ammo: number;
  armorId: ArmorId;
  awake: boolean;
  lockedOut: boolean;
  segments: SegmentRecord;
}

export interface CombatLogEntry {
  id: string;
  round: number;
  tag: string;
  text: string;
}

export interface SurpriseRollEntry {
  id: string;
  name: string;
  faction: Faction;
  threshold: number;
  roll: number | null;
  margin: number;
  rawMargin?: number;
  wokeUp?: boolean;
  wasSleeping?: boolean;
  note: string;
}

export interface InitiativeRollEntry {
  id: string;
  name: string;
  faction: Faction;
  roll: number;
}

export type CombatStep = 1 | 2 | 3 | 4 | 5;

export type PresetKey = 'carakuss' | 'andromedian' | 'custom';

export interface EncounterState {
  id: string;
  presetKey?: PresetKey;
  title: string;
  ambient: string;
  terrainClass: number;
  rangeM: number;
  inMediaRes: boolean;
  procedure: ProcedureTier;
  round: number;
  step: CombatStep;
  surpriseResolved: boolean;
  surpriseWinnerId: string | null;
  surpriseResults: SurpriseRollEntry[] | null;
  initiativeOrder: string[];
  initiativeRolls: InitiativeRollEntry[] | null;
  activeCombatantId: string | null;
  hasLowKaaGrimReaper?: boolean;
  nixoleStabilized?: boolean;
  combatants: Combatant[];
  combatLog: CombatLogEntry[];
}

export interface WoundStats {
  injuredCount: number;
  disabledCount: number;
  criticalOrgan: boolean;
  penalty: number;
}

export interface LoreGuardrail {
  badge: string;
  color: 'amber' | 'cyan' | 'emerald' | 'rose';
  title: string;
  body: string;
}

export interface AdversityBreakdown {
  alertnessFor: number;
  attackerStance: number;
  targetCover: number;
  targetRaceProfile: number;
  terrainClassBase: number;
  terrainClassShifted: number;
  terrainMod: number;
  attackerWoundPenalty: number;
  total: number;
}

export interface ToHitPreview {
  attackerId: string;
  targetId: string;
  procedure: ProcedureTier;
  rangeM: number;
  isMelee: boolean;
  maneuverId: MeleeManeuverId;
  weapon: WeaponSpec;
  marksmanship: number;
  baseToHit: number;
  adversityMod: number;
  adversityBreakdown: AdversityBreakdown | null;
  percentAgainst: number;
  netToHit: number;
  placedShotMaxRoll: number | null;
  sightlessForcedRandom: boolean;
  breakdown: string[];
  activeGuardrails: LoreGuardrail[];
}

export interface RandomHitDetails {
  locD100: number;
  sideD10: number;
  faceD10: number;
  side: 'Left' | 'Right';
  facing: 'Front' | 'Back';
}

export interface Table33Part {
  col: number | string;
  dmg: number;
}

export interface OrganDamageBreakdown {
  tableRow: string;
  circulatoryPct: number;
  respiratoryPct: number;
  nervousEndocrinePct: number;
  digestiveExcretoryPct: number;
  allSystemsLost: boolean;
  clinicallyDead: boolean;
  deathInHours: number | null;
}

export interface DamageSummary {
  rawDamage: number;
  tableParts: Table33Part[];
  armorId: ArmorId;
  armorName: string;
  armorCovered: boolean;
  armorAbsorbed: number;
  prismReflected: boolean;
  netDamage: number;
  struckSegmentKey: SegmentKey;
  struckSegmentLabel: string;
  prevTaken: number;
  newTaken: number;
  maxDP: number;
  pctDamage: number;
  injured: boolean;
  disabled: boolean;
  organShock: boolean;
  organDamage?: OrganDamageBreakdown;
  stunned: boolean;
}

export interface SensoryCues {
  sight: string;
  sound: string;
  smell: string;
  readAloud: string;
}

export interface AttackResolutionResult {
  state: EncounterState;
  preview: ToHitPreview;
  apSpent: number;
  ammoRemaining: number;
  roll: number;
  netToHit: number;
  marginUnder: number;
  isHit: boolean;
  nearMiss: boolean;
  isPlacedShot: boolean;
  struckSegmentKey: SegmentKey | null;
  randomDetails: RandomHitDetails | null;
  damage: DamageSummary | null;
  targetWoundStatsAfter: WoundStats;
  sensoryCues: SensoryCues;
  activeGuardrails: LoreGuardrail[];
}

export interface TriageResult {
  applied: boolean;
  rejectedReason?: 'XENOBIOLOGY_INCOMPATIBLE';
  mode: 'medkit' | 'grimReaper';
  targetId: string;
  targetName: string;
  targetRace: CanonicalSpeciesName;
  healAmount: number;
  message: string;
  state: EncounterState;
}

export interface RngProvider {
  d100: () => number;
  d10: () => number;
}

export interface CombatTableProvider {
  name: string;
  lookupTable3_1: (marksmanship: number, rangeM: number) => number;
  lookupTable3_2: (adversityMod: number, rangeM: number) => number;
  lookupTable3_3: (wepMod: number, rangeM: number) => { total: number; parts: Table33Part[] };
  resolveTable3_3_3: (
    combatant: Pick<Combatant, 'race' | 'segments'>,
    d100Roll: number,
    lrD10: number,
    fbD10: number
  ) => { key: SegmentKey; side: 'Left' | 'Right'; facing: 'Front' | 'Back' };
}
