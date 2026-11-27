/**
 * Canonical Wounds, Healing (Tables #3-25 & #3-25.1), Damage Stages (Tables #3.8–#3.15),
 * Shock/Infection, Burns, and Medical Pharmaceuticals (Caudex Regulum & Caudex Centia).
 */

export type DamageTypeId =
  | 'bruise_bludgeon'
  | 'laceration_blade'
  | 'projectile'
  | 'laser_thermal'
  | 'plasma_explosive'
  | 'sonic'
  | 'radiation_burn'
  | 'chemical_burn';

export type MedicalTreatmentTier =
  | 'untreated'
  | 'first_aid'
  | 'minor_surgery'
  | 'major_surgery'
  | 'genetic_surgery';

export type HealingEnvironmentTier =
  | 'hospital_sterile'
  | 'clean_shelter'
  | 'field_camp'
  | 'hostile_contaminated';

export type PharmaceuticalId =
  | 'endbleed'
  | 'bioxin'
  | 'd_zine'
  | 'instacast'
  | 'thenelin_rgf'
  | 'promethel_gel'
  | 'thermozine'
  | 'grim_reaper';

export const RACIAL_HEALING_MODIFIERS_TABLE_3_25_1: Record<string, number> = {
  human: 0,
  eebek: -4,
  tanaian: -8,
  faborian: -2,
  aracnian: -1,
  aracnian_blue: -1,
  aracnian_green: -1,
  aracnian_brown: -1,
  krane: -2,
  vjespere: +1,
  lowkaa: +1,
  fenbin: 0,
  gliff: -1,
  mahendoshi: -1,
  sooaacoli: +3,
  tsoegorthin: -3
};

export const DAMAGE_TYPE_HEALING_MODIFIERS: Record<DamageTypeId, number> = {
  bruise_bludgeon: -2,
  sonic: -3,
  laceration_blade: +2,
  projectile: +4,
  laser_thermal: +5,
  plasma_explosive: +8,
  radiation_burn: +6,
  chemical_burn: +6
};

export const TREATMENT_TIER_HEALING_MODIFIERS: Record<MedicalTreatmentTier, number> = {
  untreated: +10,
  first_aid: 0,
  minor_surgery: -4,
  major_surgery: -8,
  genetic_surgery: -15
};

export const ENVIRONMENT_HEALING_MODIFIERS: Record<HealingEnvironmentTier, number> = {
  hospital_sterile: -5,
  clean_shelter: 0,
  field_camp: +3,
  hostile_contaminated: +8
};

export const ATTRIBUTE_RECOVERY_PCT_PER_DAY: Record<HealingEnvironmentTier, number> = {
  hospital_sterile: 10,
  clean_shelter: 8,
  field_camp: 4,
  hostile_contaminated: 1
};

/**
 * Canonical Table #3-25 — Healing Time lookup `(days, hours)` from summed Table #3-25.1 modifiers.
 * Modifiers < 0 heal immediately with temporary ghost pain.
 */
export const TABLE_3_25_HEALING_SCHEDULE: Array<{
  minMod: number;
  maxMod: number;
  days: number;
  hours: number;
}> = [
  { minMod: 0, maxMod: 0, days: 0, hours: 12 },
  { minMod: 1, maxMod: 1, days: 1, hours: 0 },
  { minMod: 2, maxMod: 2, days: 1, hours: 18 },
  { minMod: 3, maxMod: 3, days: 2, hours: 12 },
  { minMod: 4, maxMod: 4, days: 3, hours: 12 },
  { minMod: 5, maxMod: 5, days: 5, hours: 0 },
  { minMod: 6, maxMod: 6, days: 7, hours: 0 },
  { minMod: 7, maxMod: 7, days: 9, hours: 0 },
  { minMod: 8, maxMod: 8, days: 11, hours: 0 },
  { minMod: 9, maxMod: 9, days: 13, hours: 0 },
  { minMod: 10, maxMod: 11, days: 15, hours: 0 },
  { minMod: 12, maxMod: 13, days: 18, hours: 12 },
  { minMod: 14, maxMod: 15, days: 22, hours: 0 },
  { minMod: 16, maxMod: 18, days: 27, hours: 0 },
  { minMod: 19, maxMod: 21, days: 33, hours: 0 },
  { minMod: 22, maxMod: 25, days: 42, hours: 0 },
  { minMod: 26, maxMod: 30, days: 54, hours: 0 },
  { minMod: 31, maxMod: 35, days: 68, hours: 0 },
  { minMod: 36, maxMod: Infinity, days: 90, hours: 0 }
];

export function lookupTable3_25HealingTime(totalModifier: number): {
  immediate: boolean;
  days: number;
  hours: number;
  totalDays: number;
} {
  const rounded = Math.round(totalModifier);
  if (rounded < 0) {
    return { immediate: true, days: 0, hours: 0, totalDays: 0 };
  }
  const row =
    TABLE_3_25_HEALING_SCHEDULE.find((r) => rounded >= r.minMod && rounded <= r.maxMod) ??
    TABLE_3_25_HEALING_SCHEDULE[TABLE_3_25_HEALING_SCHEDULE.length - 1];
  return {
    immediate: false,
    days: row.days,
    hours: row.hours,
    totalDays: Number((row.days + row.hours / 24).toFixed(4))
  };
}

export interface DamageStageDescription {
  minPct: number;
  maxPct: number;
  stageLabel: string;
  description: string;
  shockRating: number;
  infectionRating: number;
  combatAdversityPenalty: number;
}

/**
 * Damage Stages from Caudex Regulum Damage Tables #3-8 through #3-22
 * with canonical `{shockRating:infectionRating}` ratings.
 */
export const DAMAGE_STAGE_DESCRIPTIONS: DamageStageDescription[] = [
  {
    minPct: 0,
    maxPct: 0,
    stageLabel: 'Undamaged',
    description: 'Tissue intact at 100% Ability Percentage (AP).',
    shockRating: 0,
    infectionRating: 0,
    combatAdversityPenalty: 0
  },
  {
    minPct: 1,
    maxPct: 19,
    stageLabel: 'Superficial Abrasion',
    description: 'Minor bruising or shallow graze {1:0.5}; full function with slight sting.',
    shockRating: 1,
    infectionRating: 0.5,
    combatAdversityPenalty: 0
  },
  {
    minPct: 20,
    maxPct: 49,
    stageLabel: 'Moderate Tissue Laceration',
    description: 'Deep laceration / tissue bruising {3:2}; reduced fine output on segment AP.',
    shockRating: 3,
    infectionRating: 2,
    combatAdversityPenalty: 0
  },
  {
    minPct: 50,
    maxPct: 74,
    stageLabel: 'Severe Structural Trauma',
    description: 'Bone fracture or major muscle tear {6:4}; imposes +10 Adversity & severe AP loss.',
    shockRating: 6,
    infectionRating: 4,
    combatAdversityPenalty: 10
  },
  {
    minPct: 75,
    maxPct: 99,
    stageLabel: 'Critical Maiming Wound',
    description: 'Arterial bleed / crushed tissue {10:7}; urgent stabilization required.',
    shockRating: 10,
    infectionRating: 7,
    combatAdversityPenalty: 10
  },
  {
    minPct: 100,
    maxPct: Infinity,
    stageLabel: 'Disabled / Organ System Failure',
    description: 'Segment 100%+ DISABLED {15:10}; limb useless, +30 Organ Shock risk on vital areas.',
    shockRating: 15,
    infectionRating: 10,
    combatAdversityPenalty: 20
  }
];

export function describeDamagePercentage(damagePct: number): DamageStageDescription {
  const safePct = Math.max(0, Math.round(damagePct));
  return (
    DAMAGE_STAGE_DESCRIPTIONS.find((d) => safePct >= d.minPct && safePct <= d.maxPct) ??
    DAMAGE_STAGE_DESCRIPTIONS[DAMAGE_STAGE_DESCRIPTIONS.length - 1]
  );
}

export interface PharmaceuticalSpec {
  id: PharmaceuticalId;
  name: string;
  tableModDelta: number;
  immediateDpHeal: number;
  stopsBleeding: boolean;
  clearsInfection: boolean;
  compatibleSpecies: 'all' | 'human_eebek_only';
  summary: string;
}

export const PHARMACEUTICALS: Record<PharmaceuticalId, PharmaceuticalSpec> = {
  endbleed: {
    id: 'endbleed',
    name: 'Endbleed',
    tableModDelta: -2,
    immediateDpHeal: 4,
    stopsBleeding: true,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Clots blood on contact and seals severe arterial hemorrhaging immediately.'
  },
  bioxin: {
    id: 'bioxin',
    name: 'Bioxin',
    tableModDelta: -2,
    immediateDpHeal: 0,
    stopsBleeding: false,
    clearsInfection: true,
    compatibleSpecies: 'all',
    summary: 'Broad-spectrum antibiotic sterilizing wound infection and removing the +6 infected healing penalty.'
  },
  d_zine: {
    id: 'd_zine',
    name: 'D-zine (Adrenazine)',
    tableModDelta: 0,
    immediateDpHeal: 0,
    stopsBleeding: false,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Synthetic adrenaline boosting Physical Strength (+20 PS) for 1:10sd hours.'
  },
  instacast: {
    id: 'instacast',
    name: 'Instacast',
    tableModDelta: -3,
    immediateDpHeal: 6,
    stopsBleeding: false,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Transgenic calcifying bacteria forming a thin rigid splint around fractured bones.'
  },
  thenelin_rgf: {
    id: 'thenelin_rgf',
    name: 'Thenelin RGF',
    tableModDelta: -5,
    immediateDpHeal: 5,
    stopsBleeding: false,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Regeneration & Growth Factor accelerating cellular repair and halving recovery time (-5 Table #3-25.1).'
  },
  promethel_gel: {
    id: 'promethel_gel',
    name: 'Promethel Gel',
    tableModDelta: -3,
    immediateDpHeal: 3,
    stopsBleeding: false,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Sterilizing burn-relief gel forming a moisture crust; halves burn healing duration.'
  },
  thermozine: {
    id: 'thermozine',
    name: 'Thermozine',
    tableModDelta: 0,
    immediateDpHeal: 0,
    stopsBleeding: false,
    clearsInfection: false,
    compatibleSpecies: 'all',
    summary: 'Suppresses thermal touch receptors (-10°C perceived temperature for 3 hours, 1h cooldown).'
  },
  grim_reaper: {
    id: 'grim_reaper',
    name: 'Grim Reaper Bio-Organism',
    tableModDelta: -8,
    immediateDpHeal: 14,
    stopsBleeding: true,
    clearsInfection: true,
    compatibleSpecies: 'human_eebek_only',
    summary: 'Living circulatory/respiratory bio-backup. STRICTLY calibrated for Human & Eebek only (-14 DP, restores consciousness); rejects and harms incompatible species!'
  }
};
