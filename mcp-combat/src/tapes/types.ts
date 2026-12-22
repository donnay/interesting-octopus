import type { CombatMathAudit } from '../engine/mathAudit.js';

export type RulesFidelityMode = 'cassette_lite' | 'full_1988';

export type CrewSlotId = 'eebek' | 'fenbin' | 'krane' | 'human';

export type LimbZone = 'head' | 'torso' | 'rArm' | 'lArm' | 'rLeg' | 'lLeg';

export type LimbStatus = 'OK' | 'GRAZED' | 'CRIPPLED';

export type SkillKey =
  | 'tech'
  | 'orbital'
  | 'sensors'
  | 'stealth'
  | 'aim'
  | 'brawl'
  | 'zerog'
  | 'piloting'
  | 'medicine'
  | 'nerve';

export interface EnemyUnit {
  id: string;
  name: string;
  species: string;
  threatPct: number;
  hp: number;
  maxHp: number;
  weapon: string;
  status: 'ACTIVE' | 'DOWN';
}

export interface EngineIntent {
  id: string;
  label: string;
  actorSlot: CrewSlotId;
  skillKey: SkillKey;
  situationalMod: number;
  requiredLimbs: LimbZone[];
  flagOnSuccess?: string;
  enemyTargetId?: string;
  oxygenCost?: number;
  useAlienEdge?: boolean;
  narrativeCue?: string;
}

export interface SceneExitTrigger {
  conditionFlag: string;
  nextNodeId: string;
  isSideBPaywall?: boolean;
}

export interface SceneNode {
  nodeId: string;
  act: 1 | 2 | 3;
  locationLabel: string;
  objectiveBrief: string;
  hazards: string[];
  enemies: EnemyUnit[];
  defaultActions: EngineIntent[];
  exitTriggers: SceneExitTrigger[];
  isEnding?: boolean;
  endingOutcome?: 'VICTORY' | 'SURVIVED' | 'LOST';
}

export interface CrewTemplate {
  slotId: CrewSlotId;
  species: string;
  role: string;
  callsign: string;
  portraitUrl: string;
  alienEdgeName: string;
  alienEdgeSummary: string;
  agenda: string;
  skills: Record<SkillKey, number>;
  inventory: string[];
}

export interface CrewMemberState extends CrewTemplate {
  controlledByUid: string | 'aiPC';
  playerDisplayName?: string;
  limbs: Record<LimbZone, LimbStatus>;
  isDown: boolean;
  edgeUsedThisScene: boolean;
  edgeUsedThisAct: boolean;
  armInjuryIgnored: boolean;
}

export interface TapeCartridge {
  tapeId: string;
  code: string;
  title: string;
  subtitle: string;
  sideACliffhangerNode: string;
  maxOxygenTicks: number;
  maxTurns: number;
  openingNarration: string;
  cachedSystemLore: string;
  crewTemplates: Record<CrewSlotId, CrewTemplate>;
  initialNodeId: string;
  nodes: Record<string, SceneNode>;
}

export interface BodySegmentHitResult {
  targetSlot: CrewSlotId;
  roll1d10: number;
  zone: LimbZone;
  zoneLabel: string;
  previousStatus: LimbStatus;
  newStatus: LimbStatus;
  effectText: string;
  oxygenPenalty: number;
  absorbedByKraneShield?: boolean;
  ignoredByEebekArms?: boolean;
}

export interface TapeRollResolution {
  actorSlot: CrewSlotId;
  actorLabel: string;
  skillKey: SkillKey;
  baseSkillPct: number;
  limbPenalty: number;
  situationalMod: number;
  effectiveTarget: number;
  rawRoll: number;
  finalRoll: number;
  humanDigitFlipped: boolean;
  outcome: 'CRIT_TRIUMPH' | 'PASS' | 'FAIL';
  enemyDamageDealt: number;
  enemyTargetId?: string;
  enemyDefeated?: boolean;
  incomingHit: BodySegmentHitResult | null;
  oxygenDelta: number;
  flagsAdded: string[];
  sceneTransitionedTo: string | null;
  triggeredSideBPaywall: boolean;
  telemetryBadge: string;
  mathAudit: CombatMathAudit;
}

export interface TapeHistoryEntry {
  turn: number;
  actorSlot: CrewSlotId;
  actorLabel: string;
  actionLabel: string;
  telemetrySummary: string;
  outcome: 'CRIT_TRIUMPH' | 'PASS' | 'FAIL' | 'SYSTEM';
  motherNarration: string;
  mathAudit?: CombatMathAudit;
  incomingHit?: BodySegmentHitResult | null;
  timestampIso: string;
}

export interface LiveTapeSession {
  sessionId: string;
  tapeId: string;
  shipJoinCode: string;
  hostUid: string;
  memberUids: string[];
  rulesMode: RulesFidelityMode;
  isUnlockedSideB: boolean;
  currentNodeId: string;
  currentAct: 1 | 2 | 3;
  turnNumber: number;
  oxygenRemaining: number;
  maxOxygenTicks: number;
  status: 'ACTIVE' | 'PAYWALL_SIDE_A' | 'VICTORY' | 'SURVIVED' | 'LOST';
  worldFlags: string[];
  activeTurnSlot: CrewSlotId;
  crew: Record<CrewSlotId, CrewMemberState>;
  activeEnemies: EnemyUnit[];
  suggestedActions: EngineIntent[];
  recentHistory: TapeHistoryEntry[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface DeterministicRng {
  d100: () => number;
  d10: () => number;
  source: 'random' | 'seeded' | 'manual';
}
