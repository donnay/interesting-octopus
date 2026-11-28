import type {
  AlertnessKey,
  AlertnessSpec,
  ArmorId,
  ArmorSpec,
  CanonicalSpeciesName,
  MeleeManeuverId,
  MeleeManeuverSpec,
  OrganDamageBreakdown,
  SegmentKey,
  SpeciesSpec,
  StanceKey,
  StanceSpec,
  TerrainClassSpec,
  WeaponId,
  WeaponSpec
} from './types.js';

// ============================================================================
// CANONICAL GENESIS RPG DATA TABLES (CAUDEX REGULUM & CAUDEX CENTIA)
// ============================================================================

/**
 * Canonical Racial Averages (Table #1.3), Base Damage Points (Table #1.5),
 * Terrain Height Class Shifts (Table #3.4.5), and Special Anatomical Traits.
 */
export const RACES: Record<CanonicalSpeciesName, SpeciesSpec> = {
  Human: {
    code: 'Hu',
    name: 'Human',
    avg: { PS: 50, AG: 50, CO: 50, PR: 50, AIM: 50, BRAWL: 50, MOVE: 50 },
    terrainClassShift: 0,
    profileMod: 3,
    baseDP: {
      head: 30, // Upper (14) + Lower (16)
      neck: 8,  // Upper (4) + Lower (4)
      upperTorso: 28,
      midTorso: 23,
      lowerTorso: 22,
      leftArm: 27,  // Upper (16) + Lower (11)
      rightArm: 27,
      leftLeg: 48,  // Upper (32) + Lower (16)
      rightLeg: 48
    },
    traits: ['Standard Terran physiology; compatible with Human/Eebek Grim Reaper bio-stabilizer.']
  },
  'Low Kaa': {
    code: 'Lo',
    name: 'Low Kaa',
    avg: { PS: 55, AG: 70, CO: 40, PR: 45, AIM: 57, BRAWL: 53, MOVE: 55 },
    terrainClassShift: 0,
    profileMod: 1,
    // Note: Canonical example scales Upper Arm (13->20/22 with shoulder) by CO/40
    baseDP: {
      head: 14,
      neck: 6,
      upperTorso: 22,
      midTorso: 18,
      lowerTorso: 18,
      leftArm: 20,
      rightArm: 20,
      leftLeg: 26,
      rightLeg: 26
    },
    traits: ['Carakuss native; superior low-light acuity and agile build.']
  },
  'Blue Aracnian': {
    code: 'Ar',
    name: 'Blue Aracnian',
    avg: { PS: 65, AG: 345, CO: 145, PR: 170, AIM: 148, BRAWL: 182, MOVE: 185 },
    terrainClassShift: -1, // Tall stature reduces terrain obstruction by 1 Class
    profileMod: 0,
    baseDP: {
      head: 27,
      neck: 12,
      upperTorso: 39,
      midTorso: 32,
      lowerTorso: 30,
      leftArm: 27,
      rightArm: 27,
      leftLeg: 44,
      rightLeg: 44
    },
    traits: [
      'Light-world hyper-reflexes (AG 345) & extreme auditory/sensory perception (PR 170).',
      'Height Modifier (Table #3.4.5): -1 Terrain Class when firing over cover.'
    ]
  },
  Eebek: {
    code: 'Ee',
    name: 'Eebek',
    avg: { PS: 70, AG: 35, CO: 275, PR: 20, AIM: 45, BRAWL: 100, MOVE: 127 },
    terrainClassShift: 0,
    profileMod: 4,
    baseDP: {
      head: 13,
      neck: 17,
      upperTorso: 26,
      midTorso: 24,
      lowerTorso: 20,
      leftArm: 23,
      rightArm: 23,
      secondArmPair: 23, // 4-armed Eebek anatomy
      leftLeg: 42,
      rightLeg: 42
    },
    traits: [
      '360° central eyestalk vision — extraordinarily difficult to flank from behind!',
      'Nitrogen-breathing; ULF telepathic wave communication; 4-armed torso.'
    ]
  },
  Fenbin: {
    code: 'Fe',
    name: 'Fenbin',
    avg: { PS: 25, AG: 200, CO: 135, PR: 80, AIM: 100, BRAWL: 85, MOVE: 120 },
    terrainClassShift: 2,
    profileMod: 12,
    baseDP: {
      head: 27,
      neck: 8,
      upperTorso: 25,
      midTorso: 21,
      lowerTorso: 33,
      leftArm: 24,
      rightArm: 24,
      leftLeg: 42,
      rightLeg: 42
    },
    traits: ['Six-limbed chitinous arachnid-like build (0.9–1.3m) with padded agility feet.']
  },
  Gliff: {
    code: 'Gl',
    name: 'Gliff',
    avg: { PS: 85, AG: 30, CO: 70, PR: 40, AIM: 43, BRAWL: 56, MOVE: 62 },
    terrainClassShift: 1,
    profileMod: 5,
    baseDP: {
      head: 27,
      neck: 22,
      upperTorso: 31,
      midTorso: 24,
      lowerTorso: 25,
      tail: 8,
      leftArm: 14,
      rightArm: 14,
      leftLeg: 54,
      rightLeg: 54
    },
    traits: ['Compact technical species with prehensile tail and heavy-limb durability.']
  },
  Krane: {
    code: 'Kr',
    name: 'Krane',
    avg: { PS: 235, AG: 25, CO: 105, PR: 35, AIM: 42, BRAWL: 100, MOVE: 122 },
    terrainClassShift: -2, // Towering heavy-worlder (-2 Terrain Classes)
    profileMod: -2,
    baseDP: {
      head: 35,
      upperTorso: 52,
      midTorso: 46,
      lowerTorso: 43,
      leftArm: 42,
      rightArm: 42,
      leftLeg: 64,
      rightLeg: 64
    },
    traits: [
      'Heavy-world juggernaut (PS 235); no vulnerable neck segment (Table #3.3.3).',
      'Height Modifier (Table #3.4.5): -2 Terrain Classes when shooting.'
    ]
  },
  Faborian: {
    code: 'Fa',
    name: 'Faborian',
    avg: { PS: 150, AG: 175, CO: 125, PR: 140, AIM: 92, BRAWL: 148, MOVE: 150 },
    terrainClassShift: 0,
    profileMod: 2,
    baseDP: {
      head: 24,
      neck: 12,
      upperTorso: 32,
      midTorso: 25,
      lowerTorso: 24,
      tail: 16,
      leftArm: 24,
      rightArm: 24,
      leftLeg: 38,
      rightLeg: 38
    },
    traits: ['Feline jungle predator with prehensile/balancing tail and keen tracking senses.']
  },
  Mahendoshi: {
    code: 'Ma',
    name: 'Mahendoshi',
    avg: { PS: 40, AG: 65, CO: 190, PR: 80, AIM: 55, BRAWL: 94, MOVE: 98 },
    terrainClassShift: 3, // Short stature (+3 Terrain Classes penalty for marksman, +18 target profile!)
    profileMod: 18,
    baseDP: {
      head: 16,
      neck: 6,
      upperTorso: 20,
      midTorso: 16,
      lowerTorso: 16,
      leftArm: 15,
      rightArm: 15,
      leftLeg: 28,
      rightLeg: 28
    },
    traits: [
      'Compact stature: +18 Target Racial Profile (harder to hit!), +3 Terrain Classes when shooting through brush.'
    ]
  },
  Sooaacoli: {
    code: 'So',
    name: 'Sooaacoli',
    avg: { PS: 35, AG: 60, CO: 30, PR: 55, AIM: 53, BRAWL: 45, MOVE: 42 },
    terrainClassShift: 2,
    profileMod: 10,
    baseDP: {
      head: 20,
      upperTorso: 35,
      midTorso: 33,
      lowerTorso: 33,
      leftArm: 20,
      rightArm: 20,
      leftLeg: 36,
      rightLeg: 36
    },
    traits: ['Amphibious-terrestrial morphology with compact profile and plasma specialization.']
  },
  'Vjesperé': {
    code: 'Vj',
    name: 'Vjesperé',
    avg: { PS: 95, AG: 105, CO: 130, PR: 60, AIM: 68, BRAWL: 98, MOVE: 110 },
    terrainClassShift: 0,
    profileMod: 4,
    baseDP: {
      head: 24,
      neck: 10,
      upperTorso: 30,
      midTorso: 27,
      lowerTorso: 25,
      tail: 60,
      leftArm: 26,
      rightArm: 26
    },
    traits: [
      'Amphibious tail-locomotion anatomy (60 DP muscular tail instead of legs).',
      'Deep cultural/psychological aversion to killing — lethal force triggers severe mental distress!'
    ]
  },
  Tanaian: {
    code: 'Ta',
    name: 'Tanaian',
    avg: { PS: 165, AG: 550, CO: 1175, PR: 1850, AIM: 217, BRAWL: 935, MOVE: 630 },
    terrainClassShift: -1,
    profileMod: 0,
    baseDP: {
      head: 60,
      upperTorso: 66,
      midTorso: 54,
      lowerTorso: 50,
      leftArm: 52,
      rightArm: 52
    },
    traits: ['Malleable liquid-metal upper cone & hover-pod lower chassis; requires no vital gas.']
  },
  Tsoegorthin: {
    code: 'Ts',
    name: 'Tsoegorthin',
    avg: { PS: 940, AG: 15, CO: 585, PR: 25, AIM: 38, BRAWL: 391, MOVE: 513 },
    terrainClassShift: -2,
    profileMod: -6,
    baseDP: {
      head: 153,
      neck: 130,
      upperTorso: 118,
      midTorso: 132,
      lowerTorso: 164,
      tail: 10,
      leftArm: 87,
      rightArm: 87,
      leftLeg: 128,
      rightLeg: 128
    },
    traits: ['Massive 4m+ titan with extreme strength (PS 940), tough hide, and Towering Reach (-2 Terrain Classes).']
  },
  'Sentry Construct': {
    code: 'Sg',
    name: 'Sentry Construct',
    avg: { PS: 20, AG: 80, CO: 80, PR: 90, AIM: 60, BRAWL: 20, MOVE: 80 },
    terrainClassShift: 0,
    profileMod: 14,
    baseDP: {
      upperTorso: 35,
      midTorso: 25
    },
    traits: ['12cm Floating Automated Sphere Gun; Bio/Motion sensors; 9-digit remote deactivation code.']
  }
};

export function normalizeSpeciesName(name: string): CanonicalSpeciesName {
  if (name in RACES) {
    return name as CanonicalSpeciesName;
  }
  const normalized = name.trim().toLowerCase();
  if (normalized === 'vjespere' || normalized === 'vjesperé') return 'Vjesperé';
  if (
    normalized === 'aracnian' ||
    normalized === 'blue aracnian' ||
    normalized === 'aracnian_blue' ||
    normalized === 'aracnian_green' ||
    normalized === 'aracnian_brown' ||
    normalized.startsWith('aracnian')
  ) {
    return 'Blue Aracnian';
  }
  if (normalized === 'eebeck' || normalized === 'eebek') return 'Eebek';
  if (normalized === 'low kaa' || normalized === 'lowkaa') return 'Low Kaa';
  if (normalized === 'fenbin') return 'Fenbin';
  if (normalized === 'gliff') return 'Gliff';
  if (normalized === 'sooaacoli' || normalized === 'sooacoli') return 'Sooaacoli';
  if (normalized === 'tsoegorthin') return 'Tsoegorthin';
  if (normalized === 'sentry construct' || normalized === 'sphere gun') return 'Sentry Construct';
  for (const key of Object.keys(RACES) as CanonicalSpeciesName[]) {
    if (key.toLowerCase() === normalized) return key;
  }
  return 'Human';
}

export const SEGMENT_LABELS: Record<SegmentKey, string> = {
  head: 'Head (Upper/Lower)',
  neck: 'Neck',
  upperTorso: 'Upper Torso / Chest',
  midTorso: 'Mid & Central Torso',
  lowerTorso: 'Lower Torso / Abdomen',
  tail: 'Muscular Tail',
  leftArm: 'Left Arm & Shoulder',
  rightArm: 'Right Arm & Shoulder',
  secondArmPair: 'Lower Arm Pair (Eebek)',
  leftLeg: 'Left Leg',
  rightLeg: 'Right Leg'
};

/**
 * Canonical Weapons Catalog (Caudex Centia — Weapons & Combat Example)
 */
export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fusionRifle: {
    id: 'fusionRifle',
    name: 'Fusion Rifle',
    wepDif: 55,
    wepMod: 215,
    maxAmmo: 12,
    apCost: 4,
    type: 'energy',
    sightless: false,
    sensory: 'a blinding violet-white plasma bolt',
    smell: 'superheated air and scorched carbon'
  },
  autoPistol: {
    id: 'autoPistol',
    name: 'Auto Pistol',
    wepDif: 65,
    wepMod: 115,
    maxAmmo: 40,
    apCost: 3,
    type: 'laser',
    sightless: false,
    sensory: 'a rapid crimson laser pulse',
    smell: 'sharp ionized ozone'
  },
  stingRay: {
    id: 'stingRay',
    name: 'CCOP Sting Ray Pistol',
    wepDif: 65,
    wepMod: 95,
    maxAmmo: 8,
    apCost: 3,
    type: 'projectile',
    sightless: false,
    sensory: 'a whisper-silent dissolving ballistic dart',
    smell: 'faint chemical propellant'
  },
  autolaser: {
    id: 'autolaser',
    name: 'Autolaser Pistol',
    wepDif: 65,
    wepMod: 115,
    maxAmmo: 22,
    apCost: 3,
    type: 'laser',
    sightless: false,
    sensory: 'a crisp ruby-red coherent laser pulse',
    smell: 'sharp ionized ozone'
  },
  policeLaser: {
    id: 'policeLaser',
    name: 'Police Laser Carbine',
    wepDif: 62,
    wepMod: 130,
    maxAmmo: 24,
    apCost: 3,
    type: 'laser',
    sightless: false,
    sensory: 'a rapid-fire emerald laser beam',
    smell: 'acrid ozone and blistered paint'
  },
  stormHvlcmg: {
    id: 'stormHvlcmg',
    name: 'Storm HVLCMG',
    wepDif: 52,
    wepMod: 190,
    maxAmmo: 60,
    apCost: 5,
    type: 'caseless',
    sightless: false,
    sensory: 'a ripping burst of ISO.CLN caseless rounds',
    smell: 'hot barrel alloy and pulverized rock'
  },
  wristLaser: {
    id: 'wristLaser',
    name: 'Diplomat Wrist Laser',
    wepDif: 48,
    wepMod: 85,
    maxAmmo: 60,
    apCost: 2,
    type: 'laser',
    sightless: true, // Canonical rule: squeeze fist to fire, no sights -> ALWAYS Random Hit!
    sensory: 'a concealed sleeve-mounted laser flash',
    smell: 'singed cuff fabric and ozone'
  },
  screamer: {
    id: 'screamer',
    name: 'Screamer Sonic Stunner',
    wepDif: 70,
    wepMod: 45,
    maxAmmo: 10,
    apCost: 3,
    type: 'sonic',
    stunner: true,
    sightless: false,
    sensory: 'an ear-splitting, air-rippling sonic shockwave',
    smell: 'vibrating dust motes'
  },
  ee99Flamer: {
    id: 'ee99Flamer',
    name: 'EE-99 Flamer Rifle',
    wepDif: 58,
    wepMod: 180,
    maxAmmo: 20,
    apCost: 5,
    type: 'inc',
    sightless: false,
    sensory: 'a roaring torrent of sticky liquid fire',
    smell: 'searing promethel fuel and thick black smoke'
  },
  laserSword: {
    id: 'laserSword',
    name: 'Laser Sword (Melee)',
    wepDif: 64,
    wepMod: 140,
    maxAmmo: 99,
    apCost: 4,
    type: 'melee',
    sightless: false,
    sensory: 'a humming 75cm blade of intense coherent light',
    smell: 'cauterized ozone'
  },
  sphereBeam: {
    id: 'sphereBeam',
    name: 'Sphere Gun Bio-Laser',
    wepDif: 68,
    wepMod: 105,
    maxAmmo: 120,
    apCost: 3,
    type: 'laser',
    sightless: false,
    sensory: 'a surgical turret-tracked laser lance',
    smell: 'hot servo-oil and ionized air'
  }
};

/**
 * Canonical Armours (Caudex Centia — Defense)
 */
export const ARMORS: Record<ArmorId, ArmorSpec> = {
  none: { id: 'none', name: 'Unarmoured / Street Clothes', soak: 0, covers: [] },
  vacSuit: {
    id: 'vacSuit',
    name: 'Standard VAC Suit',
    soak: 4,
    covers: [
      'head',
      'neck',
      'upperTorso',
      'midTorso',
      'lowerTorso',
      'leftArm',
      'rightArm',
      'secondArmPair',
      'leftLeg',
      'rightLeg'
    ]
  },
  armoredVest: {
    id: 'armoredVest',
    name: 'Ballistic / Ablative Vest',
    soak: 12,
    covers: ['upperTorso', 'midTorso', 'lowerTorso']
  },
  prismSuit: {
    id: 'prismSuit',
    name: 'Reflective Prism Suit (Anti-Laser)',
    soak: 9,
    laserReflect: true,
    covers: ['upperTorso', 'midTorso', 'lowerTorso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']
  },
  livingArmor: {
    id: 'livingArmor',
    name: 'Bio-Engineered Living Armour',
    soak: 16,
    covers: ['upperTorso', 'midTorso', 'lowerTorso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']
  }
};

/**
 * Canonical Table #3.4.1 (Alertness For — Penalty added to Adversity)
 * & Table #3.4.2 (Alertness Against — Averaged with PR for Surprise)
 */
export const ALERTNESS_STATES: Record<AlertnessKey, AlertnessSpec> = {
  Combat: { forMod: 0, againstMod: 95, label: 'In Combat' },
  Expecting: { forMod: 1, againstMod: 80, label: 'Expecting' },
  Focused: { forMod: 3, againstMod: 75, label: 'Focused' },
  Cautious: { forMod: 5, againstMod: 35, label: 'Cautious' },
  Alert: { forMod: 7, againstMod: 25, label: 'Alert' },
  Tired: { forMod: 9, againstMod: 20, label: 'Tired' },
  Careless: { forMod: 11, againstMod: 10, label: 'Careless' },
  Sleeping: { forMod: 14, againstMod: -10, label: 'Sleeping' }
};

/**
 * Canonical Table #3.4.5 — Terrain Classes (0–9)
 */
export const TERRAIN_CLASSES: TerrainClassSpec[] = [
  { cls: 0, name: 'Class 0: Starship Corridor / Flat Deck', mod: 0 },
  { cls: 1, name: 'Class 1: Low Scrub / Open Pad (<30cm)', mod: 2 },
  { cls: 2, name: 'Class 2: High Grass / Scarce Rocks', mod: 3 },
  { cls: 3, name: 'Class 3: Docking Bay Crates / Camp Clearing', mod: 7 },
  { cls: 5, name: 'Class 5: Magnus Rocky Gullies & Forest', mod: 12 },
  { cls: 7, name: 'Class 7: Low Altitude Dense Forest', mod: 18 },
  { cls: 8, name: 'Class 8: Battle Bog of Uirrichh (Swamp)', mod: 21 },
  { cls: 9, name: 'Class 9: Carakuss / Argolian Deep Jungle', mod: 26 }
];

export const STANCES: Record<StanceKey, StanceSpec> = {
  standing: { label: 'Standing Aim', marksmanMod: 4, targetMod: 0 },
  steadied: { label: 'Steadied / Braced Aim', marksmanMod: 1, targetMod: 0 },
  kneeling: { label: 'Kneeling', marksmanMod: 2, targetMod: 4 },
  coverQuarter: { label: '1/4 Cover (Crate/Tree)', marksmanMod: 2, targetMod: 6 },
  coverHalf: { label: '1/2 Cover (Bulkhead)', marksmanMod: 2, targetMod: 8 },
  coverThreeQuarter: { label: '3/4 Heavy Cover', marksmanMod: 3, targetMod: 13 },
  dodging: { label: 'Ducking / Dodging (9 AP)', marksmanMod: 24, targetMod: 17 }
};

export const MELEE_MANEUVERS: Record<MeleeManeuverId, MeleeManeuverSpec> = {
  none: { id: 'none', name: 'Ranged / Weapon Attack', ap: 0, dmgBonus: 0 },
  boxer: { id: 'boxer', name: 'Boxer Punch (Table #3.5.1)', ap: 5, dmgBonus: 6 },
  sideKick: { id: 'sideKick', name: 'Side Kick (Table #3.5.1)', ap: 6, dmgBonus: 8 },
  uppercut: { id: 'uppercut', name: 'Uppercut (Table #3.5.1)', ap: 7, dmgBonus: 9 },
  tackle: { id: 'tackle', name: 'Lunge / Tackle (Table #3.5.1)', ap: 9, dmgBonus: 10 }
};

export const GRIM_REAPER_COMPATIBLE_SPECIES: readonly CanonicalSpeciesName[] = ['Human', 'Eebek'];

/**
 * Canonical Table #3.3.1 — Organ System Multipliers by Body Segment
 * Multiplies tissue damage % to determine Circulatory, Respiratory,
 * Nervous/Endocrine, and Digestive/Excretory system trauma %.
 */
export const ORGAN_SYSTEM_TABLE_3_3_1: Record<
  SegmentKey | 'shoulder',
  {
    label: string;
    circulatory: number;
    respiratory: number;
    nervousEndocrine: number;
    digestiveExcretory: number;
  }
> = {
  head: {
    label: 'Upper Head',
    circulatory: 2.25,
    respiratory: 1.75,
    nervousEndocrine: 2.25,
    digestiveExcretory: 0
  },
  neck: {
    label: 'Neck',
    circulatory: 1.75,
    respiratory: 1.0,
    nervousEndocrine: 2.0,
    digestiveExcretory: 0
  },
  shoulder: {
    label: 'Shoulder / Upper Torso Girdle',
    circulatory: 2.5,
    respiratory: 2.0,
    nervousEndocrine: 1.5,
    digestiveExcretory: 1.0
  },
  upperTorso: {
    label: 'Upper Torso',
    circulatory: 2.5,
    respiratory: 2.0,
    nervousEndocrine: 1.5,
    digestiveExcretory: 1.0
  },
  midTorso: {
    label: 'Mid. Torso',
    circulatory: 2.5,
    respiratory: 2.0,
    nervousEndocrine: 1.5,
    digestiveExcretory: 1.0
  },
  lowerTorso: {
    label: 'Lower Torso',
    circulatory: 1.25,
    respiratory: 1.0,
    nervousEndocrine: 1.5,
    digestiveExcretory: 1.25
  },
  tail: {
    label: 'Tail',
    circulatory: 0.5,
    respiratory: 0,
    nervousEndocrine: 1.0,
    digestiveExcretory: 0
  },
  leftArm: {
    label: 'Upper Arm',
    circulatory: 0.75,
    respiratory: 0.75,
    nervousEndocrine: 0.5,
    digestiveExcretory: 0
  },
  rightArm: {
    label: 'Upper Arm',
    circulatory: 0.75,
    respiratory: 0.75,
    nervousEndocrine: 0.5,
    digestiveExcretory: 0
  },
  secondArmPair: {
    label: 'Secondary Arm',
    circulatory: 0.75,
    respiratory: 0.75,
    nervousEndocrine: 0.5,
    digestiveExcretory: 0
  },
  leftLeg: {
    label: 'Upper Leg',
    circulatory: 1.0,
    respiratory: 1.0,
    nervousEndocrine: 0.75,
    digestiveExcretory: 0
  },
  rightLeg: {
    label: 'Upper Leg',
    circulatory: 1.0,
    respiratory: 1.0,
    nervousEndocrine: 0.75,
    digestiveExcretory: 0
  }
};

export function computeOrganSystemDamage(
  struckSegmentKey: SegmentKey,
  pctDamage: number,
  options: { isShoulder?: boolean } = {}
): OrganDamageBreakdown {
  const lookupKey: SegmentKey | 'shoulder' =
    options.isShoulder && (struckSegmentKey === 'rightArm' || struckSegmentKey === 'leftArm')
      ? 'shoulder'
      : struckSegmentKey;
  const row = ORGAN_SYSTEM_TABLE_3_3_1[lookupKey] || ORGAN_SYSTEM_TABLE_3_3_1.upperTorso;
  const circulatoryPct = Math.round(pctDamage * row.circulatory);
  const respiratoryPct = Math.round(pctDamage * row.respiratory);
  const nervousEndocrinePct = Math.round(pctDamage * row.nervousEndocrine);
  const digestiveExcretoryPct = Math.round(pctDamage * row.digestiveExcretory);

  const activeSystems = [
    row.circulatory > 0 ? circulatoryPct : null,
    row.respiratory > 0 ? respiratoryPct : null,
    row.nervousEndocrine > 0 ? nervousEndocrinePct : null,
    row.digestiveExcretory > 0 ? digestiveExcretoryPct : null
  ].filter((v): v is number => v !== null);

  const allSystemsLost =
    circulatoryPct >= 100 &&
    respiratoryPct >= 100 &&
    nervousEndocrinePct >= 100 &&
    digestiveExcretoryPct >= 100;
  const clinicallyDead =
    allSystemsLost ||
    (activeSystems.length >= 3 && activeSystems.every((pct) => pct >= 100));

  return {
    tableRow: row.label,
    circulatoryPct,
    respiratoryPct,
    nervousEndocrinePct,
    digestiveExcretoryPct,
    allSystemsLost,
    clinicallyDead,
    deathInHours: clinicallyDead ? 4 : null
  };
}
