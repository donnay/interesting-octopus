import { normalizeSpeciesName, RACES, WEAPONS } from './catalog.js';
import type {
  AiDoctrineId,
  AlertnessKey,
  ArmorId,
  CanonicalSpeciesName,
  CharacterStats,
  Combatant,
  ControlMode,
  EncounterState,
  Faction,
  PresetKey,
  ProcedureTier,
  SegmentKey,
  SegmentRecord,
  StanceKey,
  WeaponId
} from './types.js';

/**
 * Builds a character's segment Damage Record using Constitution / Racial Avg CO * Table #1.5.
 */
export function buildDamageRecord(
  raceName: string,
  constitution: number,
  overrides: Partial<Record<SegmentKey, number>> = {}
): SegmentRecord {
  const canonicalRace = normalizeSpeciesName(raceName);
  const race = RACES[canonicalRace] || RACES.Human;
  const ratio = constitution / race.avg.CO;
  const segments: SegmentRecord = {};

  (Object.entries(race.baseDP) as Array<[SegmentKey, number]>).forEach(([segKey, baseVal]) => {
    const override = overrides[segKey];
    const maxDP = override !== undefined ? override : Math.max(3, Math.round(baseVal * ratio));
    segments[segKey] = { taken: 0, max: maxDP };
  });

  return segments;
}

export interface SpawnCombatantInput {
  id?: string;
  name: string;
  role?: string;
  faction: Faction;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  race: CanonicalSpeciesName | string;
  stats?: Partial<CharacterStats>;
  alertness?: AlertnessKey;
  stance?: StanceKey;
  weaponId?: WeaponId;
  ammo?: number;
  armorId?: ArmorId;
  awake?: boolean;
  segmentMaxOverrides?: Partial<Record<SegmentKey, number>>;
}

/**
 * Spawns a canonical combatant defaulting omitted stats/DP to Table #1.3 & Table #1.5.
 */
export function spawnCombatant(input: SpawnCombatantInput): Combatant {
  const canonicalRace = normalizeSpeciesName(input.race);
  const raceObj = RACES[canonicalRace] || RACES.Human;
  const weaponId: WeaponId = input.weaponId ?? 'autolaser';
  const weapon = WEAPONS[weaponId] || WEAPONS.autolaser;
  const alertness: AlertnessKey = input.alertness ?? 'Combat';

  const stats: CharacterStats = {
    PS: input.stats?.PS ?? raceObj.avg.PS,
    AG: input.stats?.AG ?? raceObj.avg.AG,
    CO: input.stats?.CO ?? raceObj.avg.CO,
    PR: input.stats?.PR ?? raceObj.avg.PR,
    AIM: input.stats?.AIM ?? raceObj.avg.AIM,
    BRAWL: input.stats?.BRAWL ?? raceObj.avg.BRAWL,
    MOVE: input.stats?.MOVE ?? raceObj.avg.MOVE
  };

  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const awake = input.awake ?? alertness !== 'Sleeping';

  const resolvedControlMode: ControlMode =
    input.controlMode ?? (input.faction === 'hostile' ? 'npc' : 'pc');

  return {
    id: input.id ?? `${slug || 'combatant'}-${Math.floor(Math.random() * 10000)}`,
    name: input.name,
    role: input.role ?? (input.faction === 'party' ? 'Party Ally' : 'Type I Static NPC'),
    faction: input.faction,
    controlMode: resolvedControlMode,
    ...(input.aiDoctrine ? { aiDoctrine: input.aiDoctrine } : {}),
    ...(input.aiPersona ? { aiPersona: input.aiPersona } : {}),
    race: canonicalRace,
    stats,
    ap: stats.AG,
    maxAp: stats.AG,
    alertness,
    stance: input.stance ?? 'standing',
    weaponId,
    ammo: input.ammo ?? weapon.maxAmmo,
    armorId: input.armorId ?? 'none',
    awake,
    lockedOut: false,
    segments: buildDamageRecord(canonicalRace, stats.CO, input.segmentMaxOverrides)
  };
}

/**
 * Creates a full canonical encounter state from a rulebook/story preset.
 */
export function createPresetEncounter(
  presetKey: 'carakuss' | 'andromedian' = 'carakuss',
  procedure: ProcedureTier = 3,
  encounterId?: string
): EncounterState {
  if (presetKey === 'andromedian') {
    const combatants: Combatant[] = [
      {
        id: 'nixole',
        name: 'Nixole',
        role: 'CCOP Field Agent',
        faction: 'party',
        controlMode: 'pc',
        race: 'Low Kaa',
        stats: { PS: 55, AG: 63, CO: 43, PR: 49, AIM: 57, BRAWL: 52, MOVE: 53 },
        ap: 63,
        maxAp: 63,
        alertness: 'Combat',
        stance: 'coverQuarter',
        weaponId: 'stingRay',
        ammo: 8,
        armorId: 'vacSuit',
        awake: true,
        lockedOut: false,
        segments: buildDamageRecord('Low Kaa', 43, { rightArm: 22, leftArm: 22 })
      },
      {
        id: 'alann',
        name: 'Alann',
        role: 'Explorer / Scout (aiPC Companion)',
        faction: 'party',
        controlMode: 'aiPC',
        aiDoctrine: 'vanguard',
        aiPersona: 'Bold frontier scout; lays down Storm SMG suppressive fire to shield Princess Agina and Nixole.',
        race: 'Human',
        stats: { PS: 58, AG: 58, CO: 54, PR: 52, AIM: 64, BRAWL: 56, MOVE: 57 },
        ap: 58,
        maxAp: 58,
        alertness: 'Combat',
        stance: 'standing',
        weaponId: 'stormHvlcmg',
        ammo: 60,
        armorId: 'armoredVest',
        awake: true,
        lockedOut: false,
        segments: buildDamageRecord('Human', 54)
      },
      {
        id: 'jelan',
        name: 'Dr. Jelan',
        role: 'Medical Specialist (aiPC — Grim Reaper & Medkit)',
        faction: 'party',
        controlMode: 'aiPC',
        aiDoctrine: 'medic_support',
        aiPersona: 'Calm Eebek physician communicating via ULF transceiver; prioritizes immediate triage and non-lethal Screamer fire.',
        race: 'Eebek',
        stats: { PS: 68, AG: 38, CO: 280, PR: 40, AIM: 52, BRAWL: 96, MOVE: 125 },
        ap: 38,
        maxAp: 38,
        alertness: 'Focused',
        stance: 'coverHalf',
        weaponId: 'screamer',
        ammo: 10,
        armorId: 'vacSuit',
        awake: true,
        lockedOut: false,
        segments: buildDamageRecord('Eebek', 280)
      },
      {
        id: 'ruffian1',
        name: 'Minarian Ruffian Alpha',
        role: 'Type I Syndicate Enforcer',
        faction: 'hostile',
        race: 'Human',
        stats: { PS: 50, AG: 50, CO: 50, PR: 50, AIM: 52, BRAWL: 50, MOVE: 50 },
        ap: 50,
        maxAp: 50,
        alertness: 'Combat',
        stance: 'coverQuarter',
        weaponId: 'policeLaser',
        ammo: 24,
        armorId: 'armoredVest',
        awake: true,
        lockedOut: false,
        segments: buildDamageRecord('Human', 50)
      },
      {
        id: 'sphere1',
        name: 'Floating Sphere Sentry',
        role: 'Bio-Sensor Turret (Code: 9-Digit)',
        faction: 'hostile',
        race: 'Sentry Construct',
        stats: { PS: 20, AG: 80, CO: 80, PR: 90, AIM: 60, BRAWL: 20, MOVE: 80 },
        ap: 80,
        maxAp: 80,
        alertness: 'Combat',
        stance: 'standing',
        weaponId: 'sphereBeam',
        ammo: 120,
        armorId: 'armoredVest',
        awake: true,
        lockedOut: false,
        segments: buildDamageRecord('Sentry Construct', 80)
      }
    ];

    return {
      id: encounterId ?? 'andromedian',
      presetKey: 'andromedian',
      title: 'The Andromedian Rose — Docking Bay 7',
      ambient: 'Starport Minarus • In Media Res Chase • Ozone & Fuel Vapor',
      terrainClass: 3,
      rangeM: 12,
      inMediaRes: true,
      procedure,
      round: 1,
      step: 2,
      surpriseResolved: true,
      surpriseWinnerId: null,
      surpriseResults: null,
      initiativeOrder: [],
      initiativeRolls: null,
      activeCombatantId: combatants[0].id,
      combatants,
      combatLog: [
        {
          id: 'init-andromedian',
          round: 1,
          tag: 'SCENE',
          text: 'Loaded: The Andromedian Rose — Docking Bay 7 (In Media Res, Range 12m, Terrain Class 3).'
        }
      ]
    };
  }

  // Default: Canonical Caudex Regulum Combat Example (Carakuss Dawn Ambush)
  const combatants: Combatant[] = [
    {
      id: 'vaughn',
      name: 'Vaughn',
      role: 'Stalking Mercenary',
      faction: 'hostile',
      race: 'Human',
      stats: { PS: 50, AG: 50, CO: 50, PR: 53, AIM: 67, BRAWL: 52, MOVE: 50 },
      ap: 50,
      maxAp: 50,
      alertness: 'Expecting',
      stance: 'standing',
      weaponId: 'fusionRifle',
      ammo: 12,
      armorId: 'armoredVest',
      awake: true,
      lockedOut: false,
      segments: buildDamageRecord('Human', 50)
    },
    {
      id: 'nixole',
      name: 'Nixole',
      role: 'Freelance / CCOP Investigator (Camp Watch)',
      faction: 'party',
      controlMode: 'pc',
      race: 'Low Kaa',
      stats: { PS: 55, AG: 63, CO: 43, PR: 49, AIM: 57, BRAWL: 52, MOVE: 53 },
      ap: 63,
      maxAp: 63,
      alertness: 'Focused',
      stance: 'coverQuarter', // Sitting by camp log (yields exact Adversity 19 in Proc 3!)
      weaponId: 'autoPistol',
      ammo: 40,
      armorId: 'none',
      awake: true,
      lockedOut: false,
      // Exact canonical DP: Right Shoulder / Upper Arm = 22 DP!
      segments: buildDamageRecord('Low Kaa', 43, { rightArm: 22, leftArm: 22, upperTorso: 22 })
    },
    {
      id: 'ktchk',
      name: "K'tchk",
      role: 'Blue Aracnian Scout (aiPC — Asleep at Camp)',
      faction: 'party',
      controlMode: 'aiPC',
      aiDoctrine: 'cautious_recon',
      aiPersona: 'Chittering Blue Aracnian scout with 345 AG lightning reflexes; takes high-ground cover and flanks ambushers.',
      race: 'Blue Aracnian',
      stats: { PS: 65, AG: 345, CO: 145, PR: 172, AIM: 148, BRAWL: 182, MOVE: 185 },
      ap: 345,
      maxAp: 345,
      alertness: 'Sleeping',
      stance: 'kneeling',
      weaponId: 'autolaser',
      ammo: 22,
      armorId: 'none',
      awake: false, // Wakes in Procedure 3 if rolling under Avg(172, -10) = 81!
      lockedOut: false,
      segments: buildDamageRecord('Blue Aracnian', 145)
    }
  ];

  return {
    id: encounterId ?? 'carakuss',
    presetKey: 'carakuss',
    title: 'Carakuss Dawn Ambush (Canonical Rulebook Example)',
    ambient: 'Carakuss Clearing • Pre-Dawn 8°C Mist • Three Red Moons Fading',
    terrainClass: 3, // Clearing edge (+7 mod; +4 standing +1 expecting +6 light camp cover +1 profile = 19 exact!)
    rangeM: 5.5,
    inMediaRes: false,
    procedure,
    round: 1,
    step: 1,
    surpriseResolved: false,
    surpriseWinnerId: null,
    surpriseResults: null,
    initiativeOrder: [],
    initiativeRolls: null,
    activeCombatantId: 'vaughn',
    hasLowKaaGrimReaper: true,
    nixoleStabilized: false,
    combatants,
    combatLog: [
      {
        id: 'init-carakuss',
        round: 1,
        tag: 'SCENE',
        text: 'Encounter loaded: Carakuss Dawn Ambush (Range: 5.5m, Terrain Class 3).'
      }
    ]
  };
}

export interface CustomEncounterConfig {
  id?: string;
  title?: string;
  ambient?: string;
  terrainClass?: number;
  rangeM?: number;
  inMediaRes?: boolean;
  procedure?: ProcedureTier;
  combatants: SpawnCombatantInput[];
}

export function createCustomEncounter(config: CustomEncounterConfig): EncounterState {
  if (!config.combatants || config.combatants.length < 2) {
    throw new Error('Custom encounters require at least 2 combatants.');
  }

  const spawned = config.combatants.map((c, idx) =>
    spawnCombatant({ ...c, id: c.id ?? `c-${idx + 1}` })
  );
  const inMediaRes = Boolean(config.inMediaRes);
  const procedure: ProcedureTier = config.procedure ?? 2;

  return {
    id: config.id ?? `custom-${Date.now()}`,
    presetKey: 'custom',
    title: config.title ?? 'Custom Genesis Skirmish',
    ambient: config.ambient ?? 'Frontier Encounter Zone',
    terrainClass: Math.max(0, Math.min(9, config.terrainClass ?? 0)),
    rangeM: Math.max(0.5, config.rangeM ?? 10),
    inMediaRes,
    procedure,
    round: 1,
    step: inMediaRes ? 2 : 1,
    surpriseResolved: inMediaRes,
    surpriseWinnerId: null,
    surpriseResults: null,
    initiativeOrder: [],
    initiativeRolls: null,
    activeCombatantId: spawned[0].id,
    combatants: spawned,
    combatLog: [
      {
        id: `init-custom-${Date.now()}`,
        round: 1,
        tag: 'SCENE',
        text: `Loaded custom encounter: ${config.title ?? 'Custom Genesis Skirmish'} (${spawned.length} combatants, Range ${config.rangeM ?? 10}m, Terrain Class ${config.terrainClass ?? 0}).`
      }
    ]
  };
}

export function isPresetKey(val: string): val is Exclude<PresetKey, 'custom'> {
  return val === 'carakuss' || val === 'andromedian';
}
