/**
 * Canonical Genesis RPG Chapter 2 (Character Life) Tables (Caudex Regulum).
 * Verbatim lookup matrices and formulas shared by /machina/ (theEngine) and the MCP server.
 */

export const TABLE_2_1_ADVERSITY_COLS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100
] as const;

export const TABLE_2_1_SKILL_ROWS = [
  5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
  200, 300, 400, 500, 600, 700, 800, 900, 1000,
  2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000,
  20000, 30000, 40000, 50000, 60000, 70000, 80000, 90000, 100000
] as const;

// Verbatim Table #2.1 matrix from src/regulum/character-life/char-life-tables/index.html
export const TABLE_2_1_MATRIX: number[][] = [
  [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],                                         // 5
  [6, 0, 0.9, 0.5, 0.3, 0.2, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0, 0, 0, 0, 0, 0, 0],                    // 10
  [13, 5, 2, 1, 0.8, 0.6, 0.4, 0.3, 0.2, 0.2, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],         // 20
  [19, 10, 3, 3, 2, 1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.3, 0.2, 0.2, 0.2, 0.2, 0.1, 0.1, 0.1],            // 30
  [25, 15, 7, 1, 2, 2, 1, 0.9, 0.7, 0.6, 0.5, 0.4, 0.4, 0.3, 0.3, 0.2, 0.2, 0.2, 0.2],              // 40
  [31, 20, 12, 5, 3, 2, 2, 1, 1, 0.8, 0.7, 0.6, 0.5, 0.4, 0.4, 0.3, 0.3, 0.2, 0.2],                 // 50
  [38, 25, 16, 9, 2, 3, 2, 2, 1, 1, 0.8, 0.7, 0.6, 0.5, 0.4, 0.4, 0.3, 0.3, 0.3],                   // 60
  [44, 30, 21, 13, 6, 3, 2, 2, 1, 1, 1, 0.8, 0.7, 0.6, 0.5, 0.5, 0.4, 0.4, 0.3],                   // 70
  [50, 35, 25, 17, 9, 3, 3, 2, 2, 1, 1, 1, 0.8, 0.7, 0.6, 0.5, 0.5, 0.4, 0.4],                     // 80
  [57, 40, 29, 21, 13, 6, 3, 3, 2, 2, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.6, 0.5, 0.4],                    // 90
  [63, 45, 34, 25, 17, 10, 3, 3, 2, 2, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.6, 0.5],                     // 100
  [69, 50, 38, 29, 21, 13, 6, 3, 2, 2, 2, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.6],                       // 200
  [76, 55, 42, 33, 24, 17, 10, 3, 3, 2, 2, 2, 1, 1, 1, 0.9, 0.8, 0.7, 0.6],                        // 300
  [82, 60, 47, 37, 28, 20, 13, 6, 3, 2, 2, 2, 1, 1, 1, 0.9, 0.8, 0.7, 0.7],                        // 400
  [88, 65, 51, 41, 32, 24, 16, 9, 2, 3, 2, 2, 2, 1, 1, 1, 0.9, 0.8, 0.7],                          // 500
  [94, 70, 56, 45, 35, 27, 19, 12, 5, 3, 2, 2, 2, 1, 1, 1, 1, 0.9, 0.8],                           // 600
  [101, 75, 60, 48, 39, 30, 23, 15, 8, 2, 2, 2, 2, 2, 1, 1, 1, 0.9, 0.8],                          // 700
  [107, 80, 64, 52, 43, 34, 26, 19, 11, 5, 3, 2, 2, 2, 1, 1, 1, 1, 0.9],                           // 800
  [113, 85, 69, 56, 46, 37, 29, 22, 15, 8, 1, 2, 2, 2, 2, 1, 1, 1, 0.9],                           // 900
  [120, 90, 73, 60, 50, 41, 33, 25, 18, 11, 4, 3, 2, 2, 2, 1, 1, 1, 1],                            // 1000
  [126, 95, 77, 64, 54, 44, 36, 28, 21, 13, 7, 0, 2, 2, 2, 1, 1, 1, 1],                            // 2000
  [132, 100, 82, 68, 57, 48, 39, 31, 24, 16, 9, 3, 2, 2, 2, 2, 1, 1, 1],                           // 3000
  [139, 105, 86, 72, 61, 51, 42, 34, 27, 19, 12, 6, 2, 2, 2, 2, 1, 1, 1],                          // 4000
  [145, 110, 90, 76, 65, 55, 46, 37, 30, 22, 15, 8, 2, 2, 2, 2, 2, 1, 1],                          // 5000
  [151, 115, 95, 80, 68, 58, 49, 41, 33, 25, 18, 11, 4, 2, 2, 2, 2, 1, 1],                         // 6000
  [157, 120, 99, 84, 72, 62, 52, 44, 36, 28, 21, 14, 7, 0, 2, 2, 2, 1, 1],                         // 7000
  [164, 125, 104, 88, 76, 65, 56, 47, 39, 31, 24, 17, 10, 3, 2, 2, 2, 2, 1],                       // 8000
  [170, 130, 108, 92, 79, 69, 59, 50, 42, 34, 26, 19, 12, 6, 2, 2, 2, 2, 1],                       // 9000
  [176, 135, 112, 96, 83, 72, 62, 53, 45, 37, 29, 22, 15, 8, 2, 2, 2, 2, 1],                       // 10000
  [183, 140, 117, 100, 87, 76, 66, 56, 48, 40, 32, 25, 18, 11, 4, 2, 2, 2, 2],                     // 20000
  [189, 145, 121, 104, 91, 79, 69, 59, 51, 43, 35, 28, 20, 13, 7, 2, 2, 2, 2],                     // 30000
  [195, 150, 125, 108, 94, 82, 72, 63, 54, 46, 38, 30, 23, 16, 9, 2, 2, 2, 2],                     // 40000
  [202, 155, 130, 112, 98, 86, 75, 66, 57, 49, 41, 33, 26, 19, 12, 5, 2, 2, 2],                    // 50000
  [208, 160, 134, 116, 102, 89, 79, 69, 60, 51, 43, 36, 28, 21, 14, 7, 1, 2, 2],                   // 60000
  [214, 165, 139, 120, 105, 93, 82, 72, 63, 54, 46, 39, 31, 24, 17, 10, 3, 2, 2],                  // 70000
  [220, 170, 143, 124, 109, 96, 85, 75, 66, 57, 49, 41, 34, 26, 19, 13, 6, 2, 2],                  // 80000
  [227, 175, 147, 128, 113, 100, 89, 78, 69, 60, 52, 44, 36, 29, 22, 15, 8, 2, 2],                 // 90000
  [233, 180, 152, 132, 116, 103, 92, 82, 72, 63, 55, 47, 39, 32, 25, 18, 11, 4, 2]                 // 100000
];

function findClosestIndex(sortedArr: readonly number[], target: number): number {
  if (target <= sortedArr[0]) return 0;
  if (target >= sortedArr[sortedArr.length - 1]) return sortedArr.length - 1;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < sortedArr.length; i += 1) {
    const dist = Math.abs(sortedArr[i] - target);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Exact Table #2.1 lookup mapping (Skill Experience + Aptitude) vs Adversity Modifier.
 * Supports interpolation between Skill rows and clamping to canonical [0.1..99] chance bands when
 * computing dice targets, while preserving raw Table #2.1 values (e.g. for Time calculations).
 */
export function lookupTable2_1RawValue(skillPlusExp = 50, adversity = 1): number {
  const safeSkill = Math.max(1, Number(skillPlusExp) || 1);
  const safeAdv = Math.max(1, Math.min(100, Number(adversity) || 1));

  // Find column bounds on Table #2.1
  let cLo = 0;
  let cHi = TABLE_2_1_ADVERSITY_COLS.length - 1;
  for (let i = 0; i < TABLE_2_1_ADVERSITY_COLS.length; i += 1) {
    if (TABLE_2_1_ADVERSITY_COLS[i] <= safeAdv) cLo = i;
    if (TABLE_2_1_ADVERSITY_COLS[i] >= safeAdv) {
      cHi = i;
      break;
    }
  }
  if (safeAdv >= TABLE_2_1_ADVERSITY_COLS[TABLE_2_1_ADVERSITY_COLS.length - 1]) {
    cLo = TABLE_2_1_ADVERSITY_COLS.length - 1;
    cHi = cLo;
  }

  // Find row bounds on Table #2.1
  let rLo = 0;
  let rHi = TABLE_2_1_SKILL_ROWS.length - 1;
  for (let i = 0; i < TABLE_2_1_SKILL_ROWS.length; i += 1) {
    if (TABLE_2_1_SKILL_ROWS[i] <= safeSkill) rLo = i;
    if (TABLE_2_1_SKILL_ROWS[i] >= safeSkill) {
      rHi = i;
      break;
    }
  }
  if (safeSkill >= TABLE_2_1_SKILL_ROWS[TABLE_2_1_SKILL_ROWS.length - 1]) {
    rLo = TABLE_2_1_SKILL_ROWS.length - 1;
    rHi = rLo;
  }

  const advLoVal = TABLE_2_1_ADVERSITY_COLS[cLo];
  const advHiVal = TABLE_2_1_ADVERSITY_COLS[cHi];
  const cFrac = cLo === cHi ? 0 : (safeAdv - advLoVal) / (advHiVal - advLoVal);

  const skillLoVal = TABLE_2_1_SKILL_ROWS[rLo];
  const skillHiVal = TABLE_2_1_SKILL_ROWS[rHi];
  const rFrac = rLo === rHi ? 0 : (safeSkill - skillLoVal) / (skillHiVal - skillLoVal);

  const v00 = TABLE_2_1_MATRIX[rLo][cLo];
  const v01 = TABLE_2_1_MATRIX[rLo][cHi];
  const v10 = TABLE_2_1_MATRIX[rHi][cLo];
  const v11 = TABLE_2_1_MATRIX[rHi][cHi];

  const top = v00 + (v01 - v00) * cFrac;
  const bot = v10 + (v11 - v10) * cFrac;
  const raw = top + (bot - top) * rFrac;

  if (raw > 0 && raw < 1) {
    return Number(raw.toFixed(1));
  }
  return Math.round(raw);
}

/**
 * Computes Table #2.1 target percentage (clamped 1..99 when valid, or 0 for impossible/low rolls).
 */
export function lookupTable2_1SkillTargetPct(skillPlusAptitude = 50, adversity = 5): number {
  const raw = lookupTable2_1RawValue(skillPlusAptitude, adversity);
  return Math.max(0, Math.min(99, Math.round(raw)));
}

/**
 * Table #2.2 / Table #1.10 — Xeno-Discipline Focus % based on Experience Points (0..500).
 */
export const XENO_FOCUS_ONES_ROWS = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99
] as const;

// Columns correspond to +0, +100, +200, +300, +400, +500
export const XENO_FOCUS_MATRIX: Array<[number | null, number, number, number, number, number | null]> = [
  [null, 74, 85, 92, 96, 100], // 0
  [11,   74, 85, 92, 96, null], // 1
  [18,   74, 85, 92, 96, null], // 2
  [22,   75, 85, 92, 96, null], // 3
  [26,   75, 86, 92, 96, null], // 4
  [29,   75, 86, 92, 97, null], // 5
  [31,   75, 86, 92, 97, null], // 6
  [33,   75, 86, 92, 97, null], // 7
  [35,   75, 86, 92, 97, null], // 8
  [37,   76, 86, 92, 97, null], // 9
  [39,   76, 86, 92, 97, null], // 10
  [45,   76, 86, 92, 97, null], // 15
  [49,   77, 87, 93, 97, null], // 20
  [52,   78, 87, 93, 97, null], // 25
  [55,   78, 87, 93, 97, null], // 30
  [58,   79, 88, 93, 98, null], // 35
  [60,   80, 88, 94, 98, null], // 40
  [62,   80, 88, 94, 98, null], // 45
  [63,   81, 89, 94, 98, null], // 50
  [65,   81, 89, 94, 98, null], // 55
  [66,   82, 89, 95, 99, null], // 60
  [67,   82, 90, 95, 99, null], // 65
  [68,   83, 90, 95, 99, null], // 70
  [70,   83, 90, 95, 99, null], // 75
  [71,   84, 91, 95, 99, null], // 80
  [72,   84, 91, 96, 99, null], // 85
  [72,   84, 91, 96, 100, null], // 90
  [73,   85, 91, 96, 100, null], // 95
  [74,   85, 92, 96, 100, null]  // 99
];

export function lookupTable2_2XenoFocusPct(xenoExperiencePoints = 1): number {
  const safeXp = Math.max(0, Math.round(Number(xenoExperiencePoints) || 0));
  if (safeXp <= 0) return 0;
  if (safeXp >= 490) return 100;

  const hundredsCol = Math.min(5, Math.floor(safeXp / 100));
  const remainder = safeXp % 100;
  const rowIdx = findClosestIndex(XENO_FOCUS_ONES_ROWS, remainder);
  const val = XENO_FOCUS_MATRIX[rowIdx][hundredsCol];
  if (val !== null) return val;
  return 100;
}

/**
 * Canonical Table #2.6 - Time Divisor Table.
 */
export function lookupTable2_6TimeDivisor(skillPlusAptitude = 100, difficultyFactor = 2): number {
  const skill = Math.max(5, Number(skillPlusAptitude) || 50);
  const diff = Math.max(0.5, Number(difficultyFactor) || 1);
  const divisor = Number(Math.min(6.3, Math.max(0.1, (skill * 0.012) / diff)).toFixed(1));
  return divisor;
}

/**
 * Canonical Table #2.7 - Gravity Modifiers.
 * gravityDiff = localGravityG - homeworldG
 */
export function lookupTable2_7GravityMods(gravityDiff = 0): {
  gravityDiffStep: number;
  psMod: number;
  coMod: number;
  agMod: number;
} {
  const diff = Number(gravityDiff) || 0;
  const clamped = Math.max(-3.0, Math.min(3.0, Math.round(diff * 2) / 2));
  return {
    gravityDiffStep: clamped,
    psMod: Math.round(-clamped * 4),
    coMod: Math.round(clamped * 2),
    agMod: Math.round(-clamped * 6)
  };
}

export interface RacialAgeRow {
  child: number | null;
  youth: number | 'molt' | null;
  adult: number | null;
  middle: number | null;
  old: number | null;
  venerable: number | null;
  lifespan: number | null;
}

/**
 * Canonical Table #2.8 - Racial Age Variance (Caudex Regulum, Chapter 2).
 */
export const RACIAL_AGE_VARIANCE_TABLE_2_8: Record<string, RacialAgeRow> = {
  aracnian:       { child: 5,  youth: 'molt', adult: 14,   middle: 35,   old: 65,   venerable: 90,   lifespan: 140 },
  aracnian_blue:  { child: 5,  youth: 'molt', adult: 14,   middle: 35,   old: 65,   venerable: 90,   lifespan: 140 },
  aracnian_green: { child: 5,  youth: 'molt', adult: 14,   middle: 35,   old: 65,   venerable: 90,   lifespan: 140 },
  aracnian_brown: { child: 5,  youth: 'molt', adult: 14,   middle: 35,   old: 65,   venerable: 90,   lifespan: 140 },
  faborian:       { child: 2,  youth: 5,      adult: 12,   middle: 21,   old: 30,   venerable: 40,   lifespan: 40 },
  fenbin:         { child: 5,  youth: 30,     adult: 70,   middle: 110,  old: 200,  venerable: null, lifespan: 230 },
  lowkaa:         { child: 10, youth: 20,     adult: 35,   middle: 55,   old: 75,   venerable: 95,   lifespan: 95 },
  gliff:          { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null },
  krane:          { child: 3,  youth: null,   adult: 15,   middle: 25,   old: 40,   venerable: 55,   lifespan: 50 },
  sooaacoli:      { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null },
  tanaian:        { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: 400 },
  human:          { child: 7,  youth: 16,     adult: 30,   middle: 60,   old: 90,   venerable: 140,  lifespan: 150 },
  vjespere:       { child: 5,  youth: 12,     adult: 35,   middle: 75,   old: 115,  venerable: 155,  lifespan: 170 },
  mahendoshi:     { child: 10, youth: 20,     adult: 35,   middle: 55,   old: 75,   venerable: 95,   lifespan: 95 },
  eebek:          { child: 10, youth: 20,     adult: 40,   middle: 70,   old: 100,  venerable: 135,  lifespan: 145 },
  tsoegorthin:    { child: null, youth: null, adult: null, middle: null, old: null, venerable: null, lifespan: null }
};

export type AgeBracketName =
  | 'Child'
  | 'Youth'
  | 'Adult'
  | 'Middle-Aged'
  | 'Old'
  | 'Venerable'
  | 'Elder'
  | 'Timeless / Ageless'
  | 'Mature';

export const AGING_BRACKET_ATTRIBUTE_DELTAS: Record<
  AgeBracketName,
  { ps: number; ag: number; co: number; pr: number; ws: number; it: number; mc: number; in: number }
> = {
  Child:               { ps: -15, ag: +5,  co: -10, pr: 0,   ws: -10, it: -5, mc: -5,  in: -5 },
  Youth:               { ps: -5,  ag: +5,  co: 0,   pr: 0,   ws: -5,  it: 0,  mc: 0,   in: 0 },
  Adult:               { ps: 0,   ag: 0,   co: 0,   pr: 0,   ws: 0,   it: 0,  mc: 0,   in: 0 },
  'Middle-Aged':       { ps: -5,  ag: -5,  co: -5,  pr: 0,   ws: +5,  it: +5, mc: +5,  in: +5 },
  Old:                 { ps: -15, ag: -15, co: -15, pr: -5,  ws: +10, it: +5, mc: +5,  in: +5 },
  Elder:               { ps: -15, ag: -15, co: -15, pr: -5,  ws: +10, it: +5, mc: +5,  in: +5 },
  Venerable:           { ps: -25, ag: -25, co: -25, pr: -15, ws: +15, it: +5, mc: +10, in: +10 },
  'Timeless / Ageless':{ ps: 0,   ag: 0,   co: 0,   pr: 0,   ws: 0,   it: 0,  mc: 0,   in: 0 },
  Mature:              { ps: 0,   ag: 0,   co: 0,   pr: 0,   ws: 0,   it: 0,  mc: 0,   in: 0 }
};

/**
 * Xenobiological baselines per Genesis species for Environmental, Encumbrance, Heat/Cold & Medical rules.
 */
export interface SpeciesXenoLifeTrait {
  homeworldG: number;
  heatBaseOffsetC: number;
  coldToleranceBonus: number;
  hasExoskeleton: boolean;
  saltTabletsPerHour: number;
  respiration: 'oxygen_standard' | 'nitrogen' | 'humid_gill_lung' | 'gasless';
  anatomyCue: string;
  staminaFlavor: string;
}

export const SPECIES_XENO_LIFE_TRAITS: Record<string, SpeciesXenoLifeTrait> = {
  human: {
    homeworldG: 1.0,
    heatBaseOffsetC: 20,
    coldToleranceBonus: 0,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'thermoregulating sweat glands and adaptable bipedal stride',
    staminaFlavor: 'balanced human endurance'
  },
  lowkaa: {
    homeworldG: 0.9,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'dim-world optic pupils and light stealth-adapted musculature',
    staminaFlavor: 'wiry low-light agile reflexes'
  },
  eebek: {
    homeworldG: 1.1,
    heatBaseOffsetC: 16,
    coldToleranceBonus: 12,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'nitrogen',
    anatomyCue: 'four articulated arms, dorsal eyestalk, and massive high-Constitution nitrogen physiology',
    staminaFlavor: 'four-limbed metabolic resilience'
  },
  aracnian: {
    homeworldG: 0.75,
    heatBaseOffsetC: 22,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'segmented chitinous exoskeleton and hyper-fast multi-jointed limbs',
    staminaFlavor: 'arachnid spring-tension stride'
  },
  aracnian_blue: {
    homeworldG: 0.75,
    heatBaseOffsetC: 22,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'tall blue chitin plating, razor reflexes, and starfaring post-molt frame',
    staminaFlavor: 'Blue Aracnian hyper-agility'
  },
  aracnian_green: {
    homeworldG: 0.75,
    heatBaseOffsetC: 23,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'camouflaged green exoskeleton built for canopy climbing and silent stalking',
    staminaFlavor: 'Green Aracnian hunter stamina'
  },
  aracnian_brown: {
    homeworldG: 0.8,
    heatBaseOffsetC: 24,
    coldToleranceBonus: -5,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'dense brown battle carapace and heavy ambush limbs',
    staminaFlavor: 'Brown Aracnian armored vigor'
  },
  vjespere: {
    homeworldG: 1.05,
    heatBaseOffsetC: 17,
    coldToleranceBonus: 8,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'humid_gill_lung',
    anatomyCue: 'amphibious moisture-dependent dermal membrane and counterbalance muscular tail',
    staminaFlavor: 'serpentine rhythmic endurance'
  },
  krane: {
    homeworldG: 2.2,
    heatBaseOffsetC: 15,
    coldToleranceBonus: 15,
    hasExoskeleton: false,
    saltTabletsPerHour: 2,
    respiration: 'oxygen_standard',
    anatomyCue: 'towering three-meter high-gravity frame and neckless armored shoulder girdle',
    staminaFlavor: 'heavy-world musculoskeletal power'
  },
  faborian: {
    homeworldG: 1.15,
    heatBaseOffsetC: 22,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'dense warrior sinew and prehensile balance tail',
    staminaFlavor: 'short-lived fierce Faborian vitality'
  },
  fenbin: {
    homeworldG: 0.65,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 10,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'compact sub-meter silhouette and springy nimble frame',
    staminaFlavor: 'centuries-tempered Fenbin agility'
  },
  gliff: {
    homeworldG: 1.0,
    heatBaseOffsetC: 19,
    coldToleranceBonus: 5,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'compact thick-skinned technical build',
    staminaFlavor: 'steadfast Gliff constitution'
  },
  mahendoshi: {
    homeworldG: 0.85,
    heatBaseOffsetC: 21,
    coldToleranceBonus: 0,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'oxygen_standard',
    anatomyCue: 'diminutive 60cm carapace and meticulous artisan manipulators',
    staminaFlavor: 'resilient insectoid constitution'
  },
  sooaacoli: {
    homeworldG: 0.8,
    heatBaseOffsetC: 18,
    coldToleranceBonus: 0,
    hasExoskeleton: false,
    saltTabletsPerHour: 1,
    respiration: 'oxygen_standard',
    anatomyCue: 'delicate meter-tall frame tuned for intuition over raw brute strain',
    staminaFlavor: 'deliberate psychic poise'
  },
  tanaian: {
    homeworldG: 1.5,
    heatBaseOffsetC: 45,
    coldToleranceBonus: 40,
    hasExoskeleton: true,
    saltTabletsPerHour: 0,
    respiration: 'gasless',
    anatomyCue: 'self-stabilizing liquid-metal hover matrix immune to standard atmospheric asphyxiation',
    staminaFlavor: 'immutable alloy equilibrium'
  },
  tsoegorthin: {
    homeworldG: 2.8,
    heatBaseOffsetC: 25,
    coldToleranceBonus: 20,
    hasExoskeleton: false,
    saltTabletsPerHour: 2,
    respiration: 'oxygen_standard',
    anatomyCue: 'leviathan four-meter silhouette and seismic stride',
    staminaFlavor: 'colossal heavy-gravity endurance'
  }
};

/**
 * Canonical Table #2.9 - Encumbrance Level: rated march duration (in hours) before efficiency drop.
 * Matches Move 1, Weight 1 -> 2.4h (02:24:00), Move 50, Weight 50 -> 2.4h, Move 100, Weight 10 -> 24.0h.
 */
export function lookupTable2_9EncumbranceEnduranceHours(moveScore = 50, loadKg = 10): number {
  const safeMove = Math.max(1, Number(moveScore) || 50);
  const safeWeight = Math.max(1, Number(loadKg) || 1);
  const baseHours = (safeMove * 2.4) / safeWeight;
  return Number(Math.max(0.05, baseHours).toFixed(2));
}

export function formatHoursToHms(hours: number): string {
  const totalSec = Math.max(0, Math.round(hours * 3600));
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Canonical Table #2.10 - Heat Penalties & H2O Multiplier.
 */
export interface Table2_10HeatResult {
  bracketC: number;
  movePenaltyPct: number;
  perPenaltyPct: number;
  aimPenaltyPct: number;
  brawlPenaltyPct: number;
  immobilized: boolean;
  h2oMultiplier: number;
}

export function lookupTable2_10Heat(perceivedTempC = 0): Table2_10HeatResult {
  const temp = Number(perceivedTempC) || 0;
  if (temp <= 0) {
    return {
      bracketC: 0,
      movePenaltyPct: 0,
      perPenaltyPct: 0,
      aimPenaltyPct: 0,
      brawlPenaltyPct: 0,
      immobilized: false,
      h2oMultiplier: 1.0
    };
  }
  const bracketC = Math.min(100, Math.max(5, Math.ceil(temp / 5) * 5));
  const movePenaltyPct = bracketC;
  const perPenaltyPct = Math.max(0, bracketC - 5);
  const aimPenaltyPct = Math.max(0, bracketC - 10);
  const brawlPenaltyPct = Math.max(0, bracketC - 15);
  const h2oMultiplier = bracketC >= 25 ? Number((((bracketC - 20) / 5) * 0.5).toFixed(1)) : 1.0;

  return {
    bracketC,
    movePenaltyPct,
    perPenaltyPct,
    aimPenaltyPct,
    brawlPenaltyPct,
    immobilized: bracketC >= 100,
    h2oMultiplier
  };
}

/**
 * Regulum+ (Non-Canonical v5 Expansion) Table #2.10+ - Cold & Cryogenic Exposure Penalties.
 * Mirrors Table #2.10 below 0°C perceived temperature with primary impact on Agility / Aim.
 */
export interface Table2_10PlusColdResult {
  bracketC: number;
  agAimPenaltyPct: number;
  movePenaltyPct: number;
  perPenaltyPct: number;
  brawlPenaltyPct: number;
  immobilized: boolean;
  frostbiteRiskPctPerHour: number;
}

export function lookupTable2_10PlusCold(perceivedTempC = 0): Table2_10PlusColdResult {
  const temp = Number(perceivedTempC) || 0;
  if (temp >= 0) {
    return {
      bracketC: 0,
      agAimPenaltyPct: 0,
      movePenaltyPct: 0,
      perPenaltyPct: 0,
      brawlPenaltyPct: 0,
      immobilized: false,
      frostbiteRiskPctPerHour: 0
    };
  }
  const mag = Math.min(100, Math.max(5, Math.ceil(Math.abs(temp) / 5) * 5));
  const bracketC = -mag;
  const agAimPenaltyPct = mag;
  const movePenaltyPct = Math.max(0, mag - 5);
  const perPenaltyPct = Math.max(0, mag - 10);
  const brawlPenaltyPct = Math.max(0, mag - 15);
  const frostbiteRiskPctPerHour = mag >= 20 ? mag - 15 : 0;

  return {
    bracketC,
    agAimPenaltyPct,
    movePenaltyPct,
    perPenaltyPct,
    brawlPenaltyPct,
    immobilized: mag >= 100,
    frostbiteRiskPctPerHour
  };
}

export const TABLE_2_10_PLUS_COLD_ROWS: Table2_10PlusColdResult[] = Array.from(
  { length: 21 },
  (_, idx) => lookupTable2_10PlusCold(-idx * 5)
);

export const TABLE_2_11_PLUS_COLD_MODIFIERS: Array<{ modifierC: number; condition: string }> = [
  { modifierC: 45, condition: 'When wearing a sealed VAC-suit' },
  { modifierC: 25, condition: 'When wearing Living Armor or Arctic Thermal Suit' },
  { modifierC: 15, condition: 'When wearing heavy cold-weather clothing / insulated parka' },
  { modifierC: 10, condition: 'When wearing an Armored Vest or moderate layered clothing' },
  { modifierC: 0, condition: 'When wearing standard or light clothing (baseline)' },
  { modifierC: 30, condition: 'Inside a field heater or emergency thermal shelter' },
  { modifierC: 10, condition: 'Behind a terrain windbreak / sheltered cove' },
  { modifierC: -10, condition: 'When clothing is soaked / damp mist exposure' },
  { modifierC: -5, condition: 'When exhausted or standing a motionless perimeter watch' }
];
