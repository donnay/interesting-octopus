/**
 * Core shared types for Genesis RPG (Caudex Regulum & Caudex Machina / theEngine).
 * Zero UI or database dependencies — imported by both /machina/ and the MCP server.
 */

export type SkillCategory =
  | 'COM'
  | 'LANG'
  | 'NON-TECH'
  | 'SCI'
  | 'SOCIO-SCI'
  | 'TECH'
  | 'XENO';

export type PerformanceCategory = SkillCategory | 'ATTR';

export type PerformanceLedger = Record<PerformanceCategory, number>;
export type CategoryExperience = Record<SkillCategory, number>;

export type ControlMode = 'pc' | 'aiPC' | 'npc';
export type AiDoctrineId =
  | 'balanced'
  | 'medic_support'
  | 'cautious_recon'
  | 'vanguard'
  | 'bodyguard';

export type RollSource = 'manual' | 'seeded' | 'random';

export interface MathAuditRoll {
  label: string;
  sides: 10 | 100 | 1000 | number;
  value: number;
  source: RollSource;
}

export interface MathAuditModifier {
  label: string;
  value: number | string;
}

export interface MathAudit {
  engine: 'theEngine';
  ruleset: 'Caudex Regulum';
  rollSource: RollSource;
  rngSeed?: string;
  rollsUsed: MathAuditRoll[];
  tablesConsulted: string[];
  modifiers: MathAuditModifier[];
  formulas: string[];
  effectiveTarget?: number | null;
}

export interface AttributeBlock {
  ps: number;
  ag: number;
  co: number;
  pr: number;
  ws?: number;
  it?: number;
  mc?: number;
  in?: number;
  baseIn?: number;
  appearance?: number;
  [key: string]: number | undefined;
}

export interface SecondaryStatsBlock {
  aim: number;
  brawl: number;
  move: number;
  dodge?: number;
}

export interface CharacterSegmentRecord {
  name: string;
  base: number;
  current: number;
  max: number;
}

export interface SheetSkillRecord {
  id: number;
  name: string;
  baseName: string;
  category: SkillCategory | 'ADDITIONAL';
  area: string;
  hasSubSpecialties: boolean;
  subSpecialty: string | null;
  isEncultured: boolean;
  enculturedSkillName: string | null;
  aptitude: number;
  attributeAverage: number;
  experience?: number;
}

export interface EnculturedSkillSpec {
  name: string;
  category: SkillCategory;
  aptitude: number;
  skillId: number;
  subSpecialtyOf?: string;
}

export interface CharacterVitals {
  occupationId?: string;
  occupationName?: string;
  occupation?: string;
  age?: number;
  height?: number;
  mass?: number;
  massKg?: number;
  wealth?: number;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  performancePoints?: PerformanceLedger;
  categoryExperience?: CategoryExperience;
  xenoPowerPoints?: { current: number; max: number; focusPct: number };
  ammo?: Record<string, number>;
  equippedWeaponId?: string;
  equippedArmorId?: string;
  inventory?: Array<{ id?: string; name: string; massKg?: number; qty?: number }>;
  activeEfficiency?: number;
  [key: string]: unknown;
}

export interface CharacterRecord {
  id?: string;
  characterId?: string;
  name: string;
  sex: string;
  raceKey: string;
  race?: string;
  raceName?: string;
  occupationName?: string;
  occupation?: string;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  npcType?: 'type1_static' | 'type2_dynamic';
  attributes?: AttributeBlock;
  secondaryStats?: SecondaryStatsBlock;
  damagePoints?: Record<string, CharacterSegmentRecord>;
  bgSkills?: Record<string, number>;
  enculturedSkills?: EnculturedSkillSpec[];
  sheetSkills?: SheetSkillRecord[];
  vitals?: CharacterVitals;
  appearance?: number;
  appearanceInfo?: { desc: string; mod: number };
  narrative?: string;
  imageUrl?: string;
  aiPortrait?: string | null;
  defaultWeaponId?: string;
  defaultArmorId?: string;
  defaultAlertness?: string;
  weaponsNotes?: string;
  equipmentNotes?: string;
  vehiclesNotes?: string;
  isPublic?: boolean;
  authorId?: string;
  [key: string]: unknown;
}

export interface SquadMemberRecord {
  id?: string;
  characterId: string;
  userId?: string;
  name: string;
  raceKey: string;
  sex?: string;
  occupationName?: string;
  controlMode: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  isRecruitedAiPc?: boolean;
  defaultWeaponId?: string;
  defaultArmorId?: string;
  defaultAlertness?: string;
  vitals?: CharacterVitals;
  attributes?: AttributeBlock;
  secondaryStats?: SecondaryStatsBlock;
  weaponsNotes?: string;
  character?: CharacterRecord;
  joinedAt?: string;
}

export interface SquadRecord {
  id: string;
  name: string;
  purpose: string;
  notes?: string;
  ownerId?: string;
  isStarter?: boolean;
  isPublic?: boolean;
  formationDate?: string;
  members: SquadMemberRecord[];
  memberIds?: string[];
  userIds?: string[];
}

export interface AdventureRequiredCheck {
  type: 'attribute' | 'skill' | 'encumbrance' | 'heat' | 'aging' | 'combat';
  label: string;
  statOrSkill: string;
  category?: PerformanceCategory;
  adversity?: number;
  procedure?: 1 | 2 | 3;
}

export interface AdventureNpcSpec {
  id: string;
  name: string;
  role: string;
  npcType: 'type1_static' | 'type2_dynamic';
  faction: 'hostile' | 'party' | 'neutral';
  race: string;
  raceKey?: string;
  weaponId: string;
  armorId: string;
  alertness: string;
  stance: string;
  attributeOverrides?: Partial<AttributeBlock>;
  persona?: string;
}

export interface AdventureFormulaMilestone {
  id: string;
  title: string;
  purpose: string;
  location: string;
  ambient: string;
  readAloud: string;
  coachTip?: string;
  terrainClass: number;
  rangeM: number;
  recommendedProcedure: 1 | 2 | 3;
  inMediaRes: boolean;
  airTempC: number;
  humidityPct: number;
  windKmh: number;
  localGravityG: number;
  atmosphere: string;
  radiationIntensity: number;
  requiredChecks: AdventureRequiredCheck[];
  disclosureClue?: string;
  npcs: AdventureNpcSpec[];
  completed?: boolean;
  outcomeNotes?: string[];
}

export interface AdventureSessionState {
  id: string;
  adventureId: string;
  title: string;
  subtitle?: string;
  moduleUrl?: string;
  themeThesis: string;
  lure: string;
  motivation: string;
  disclosureEpiphany: string;
  conclusion: string;
  inMediaRes: boolean;
  procedure: 1 | 2 | 3;
  currentMilestoneIndex: number;
  completedMilestoneIds: string[];
  unlockedDisclosures: string[];
  epiphanyUnlocked: boolean;
  elapsedHours: number;
  partyWaterConsumedLiters: number;
  partyWaterReserveLiters: number;
  partyEfficiency: number;
  pacingPressure: number;
  pacingLog: Array<{ timestamp: string; action: string; summary: string }>;
  squad: SquadRecord;
  partyRoster: CharacterRecord[];
  littleAccomplishments: AdventureFormulaMilestone[];
  activeEncounterId?: string | null;
  status: 'active' | 'combat' | 'concluded';
}

export interface StarSystemPreset {
  name: string;
  quadrant: string;
  quadrantLetter?: 'A' | 'B' | 'C' | 'D' | 'Nexus' | 'Custom' | string;
  category?: string;
  counterpart?: string;
  constellation?: string;
  spectralClass?: string;
  realSpectralClass?: string;
  distFromSolLy?: number;
  x: number;
  y: number;
  z: number;
  raHours?: number;
  decDeg?: number;
  notes: string;
  alignment?: string;
  aliases?: string[];
  isSublightWaypoint?: boolean;
}

export interface PlanetaryDossier {
  planet: string;
  system: string;
  counterpart: string;
  species: string;
  gravityG: number;
  distFromSolLy: number;
  climate: string;
  government: string;
  capital: string;
  summary: string;
}

export interface InterstellarMatrixRow {
  origin: string;
  distances: number[];
}

export type AstrogationRouteTierId =
  | 'charted_first_sphere'
  | 'colonial_border'
  | 'second_sphere'
  | 'deep_frontier'
  | 'uncharted_anomaly';

export type AstrogationHazardId =
  | 'outdated_chart'
  | 'no_chart'
  | 'deltawarp_sensor'
  | 'gravity_well_fringe'
  | 'inside_counterpoise'
  | 'combat_duress';

export interface AstrogationCheckInput {
  procedure?: 1 | 2;
  skillName?: string;
  skillCategory?: 'TECH' | 'SCI';
  skillAptitude?: number;
  categoryExperience?: number;
  routeTier?: AstrogationRouteTierId;
  hazards?: AstrogationHazardId[];
  extraAdversity?: number;
  baseSkillTimeTurns?: number;
  manualRoll?: number;
  rngSeed?: string;
  originSystem?: StarSystemPreset;
  destSystem?: StarSystemPreset;
  distLyNum?: number;
  isCrunch?: boolean;
}

export interface AstrogationCheckResult {
  procedure: 1 | 2;
  skillName: string;
  skillCategory: 'TECH' | 'SCI';
  skillAptitude: number;
  categoryExperience: number;
  combinedSkill: number;
  routeTier: AstrogationRouteTierId;
  routeTierLabel: string;
  baseRouteAdversity: number;
  appliedHazards: Array<{ id: AstrogationHazardId; label: string; modifier: number }>;
  totalAdversity: number;
  effectiveTarget: number;
  table2_1Value: number;
  roll: number;
  modifiedRoll: number;
  passed: boolean;
  margin: number;
  outcomeTier: 'nominal_lock' | 'minor_drift' | 'cascade_abort' | 'gravity_crunch';
  outcomeSummary: string;
  driftAu: number;
  timeRequiredTurns: number;
  mathAudit: MathAudit;
}

export interface ShipProfilePreset {
  name: string;
  vMax: number;
  power: number;
  coreMass: number;
  dampeners: number;
  description: string;
}

export interface FormattedDuration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHours: string;
}

export interface FlightTransitInput {
  originPreset?: string;
  originX?: number;
  originY?: number;
  originZ?: number;
  destPreset?: string;
  destX?: number;
  destY?: number;
  destZ?: number;
  shipPreset?: string;
  vMax?: number;
  power?: number;
  coreMass?: number;
  dampeners?: number;
  isRoundTrip?: boolean;
  deltaRatioOverride?: number;
  astrogation?: AstrogationCheckInput;
}

export interface FlightTransitResult {
  origin: { name: string; quadrant?: string; x: number; y: number; z: number };
  destination: { name: string; quadrant?: string; x: number; y: number; z: number };
  ship: {
    name: string;
    vMax: number;
    powerMw: number;
    coreMassKg: number;
    dampenersG: number;
  };
  isRoundTrip: boolean;
  dX: string;
  dY: string;
  dZ: string;
  distLy: string;
  distKm: string;
  distMeters: string;
  distLyNum: number;
  distKmNum: number;
  distMetersNum: number;
  deltaRatio: string;
  deltaRatioNum: number;
  isCrunch: boolean;
  crunchThreshold: number;
  warpTime: FormattedDuration;
  accelTime: FormattedDuration;
  totalTrip: FormattedDuration;
  warpTimeSeconds: number;
  accelTimeSeconds: number;
  oneWaySeconds: number;
  totalSeconds: number;
  recommendedRouteTier: AstrogationRouteTierId;
  astrogationCheck?: AstrogationCheckResult;
  mathAudit: MathAudit;
}
