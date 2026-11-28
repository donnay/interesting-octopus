import type { EnculturedSkillSpec, SkillCategory } from '../types.js';

/**
 * Canonical Genesis RPG Tables #1.1 – #1.14 (Caudex Regulum, Chapter 1).
 * Shared between /machina/ (theEngine) and the Caudex Machina MCP server.
 */

export const RACES_TABLE_1 = [
  { min: 1, max: 2, name: 'Tanaian', key: 'tanaian' },
  { min: 3, max: 7, name: 'Fenbin', key: 'fenbin' },
  { min: 8, max: 15, name: 'Krane', key: 'krane' },
  { min: 16, max: 24, name: 'Vjesperé', key: 'vjespere' },
  { min: 25, max: 36, name: 'Aracnian', key: 'aracnian', hasSubRoll: true },
  { min: 37, max: 50, name: 'Eebek', key: 'eebek' },
  { min: 51, max: 64, name: 'Human', key: 'human' },
  { min: 65, max: 76, name: 'Mahendoshi', key: 'mahendoshi' },
  { min: 77, max: 85, name: 'Low Kaa', key: 'lowkaa' },
  { min: 86, max: 93, name: 'Gliff', key: 'gliff' },
  { min: 94, max: 97, name: 'Faborian', key: 'faborian' },
  { min: 98, max: 99, name: 'Sooaacoli', key: 'sooaacoli' },
  { min: 100, max: 100, name: 'Tsoegorthin', key: 'tsoegorthin' }
] as const;

export const ARACNIAN_SUB_ROLL = [
  { min: 1, max: 50, subtype: 'Blue', key: 'aracnian_blue', name: 'Aracnian (Blue)' },
  { min: 51, max: 85, subtype: 'Green', key: 'aracnian_green', name: 'Aracnian (Green)' },
  { min: 86, max: 100, subtype: 'Brown', key: 'aracnian_brown', name: 'Aracnian (Brown)' }
] as const;

export const ATTRIBUTE_BASES: Record<
  string,
  { name: string; ps: number; ag: number; co: number; pr: number; varianceDice: number }
> = {
  aracnian: { name: 'Aracnian', ps: 50, ag: 330, co: 130, pr: 155, varianceDice: 3 },
  aracnian_blue: { name: 'Aracnian (Blue)', ps: 50, ag: 330, co: 130, pr: 155, varianceDice: 3 },
  aracnian_green: { name: 'Aracnian (Green)', ps: 50, ag: 330, co: 130, pr: 155, varianceDice: 3 },
  aracnian_brown: { name: 'Aracnian (Brown)', ps: 50, ag: 330, co: 130, pr: 155, varianceDice: 3 },
  eebek: { name: 'Eebek', ps: 50, ag: 15, co: 255, pr: 0, varianceDice: 4 },
  faborian: { name: 'Faborian', ps: 120, ag: 145, co: 95, pr: 110, varianceDice: 6 },
  fenbin: { name: 'Fenbin', ps: 15, ag: 190, co: 125, pr: 70, varianceDice: 2 },
  gliff: { name: 'Gliff', ps: 65, ag: 10, co: 50, pr: 20, varianceDice: 4 },
  human: { name: 'Human', ps: 25, ag: 25, co: 25, pr: 25, varianceDice: 5 },
  krane: { name: 'Krane', ps: 215, ag: 5, co: 85, pr: 15, varianceDice: 4 },
  lowkaa: { name: 'Low Kaa', ps: 40, ag: 50, co: 20, pr: 30, varianceDice: 3 },
  mahendoshi: { name: 'Mahendoshi', ps: 20, ag: 45, co: 170, pr: 80, varianceDice: 4 },
  sooaacoli: { name: 'Sooaacoli', ps: 10, ag: 35, co: 5, pr: 30, varianceDice: 5 },
  tanaian: { name: 'Tanaian', ps: 165, ag: 550, co: 1175, pr: 1850, varianceDice: 0 },
  tsoegorthin: { name: 'Tsoegorthin', ps: 930, ag: 5, co: 575, pr: 15, varianceDice: 2 },
  vjespere: { name: 'Vjesperé', ps: 57, ag: 72, co: 77, pr: 64, varianceDice: 5 }
};

export const RACIAL_AVERAGES: Record<
  string,
  { ps: number; ag: number; co: number; pr: number; aim: number; brawl: number; move: number }
> = {
  aracnian: { ps: 65, ag: 345, co: 145, pr: 170, aim: 148, brawl: 182, move: 185 },
  aracnian_blue: { ps: 65, ag: 345, co: 145, pr: 170, aim: 148, brawl: 182, move: 185 },
  aracnian_green: { ps: 65, ag: 345, co: 145, pr: 170, aim: 148, brawl: 182, move: 185 },
  aracnian_brown: { ps: 65, ag: 345, co: 145, pr: 170, aim: 148, brawl: 182, move: 185 },
  eebek: { ps: 70, ag: 35, co: 275, pr: 20, aim: 45, brawl: 100, move: 127 },
  faborian: { ps: 150, ag: 75, co: 125, pr: 140, aim: 58, brawl: 123, move: 117 },
  fenbin: { ps: 25, ag: 200, co: 135, pr: 80, aim: 100, brawl: 85, move: 120 },
  gliff: { ps: 85, ag: 30, co: 70, pr: 40, aim: 43, brawl: 56, move: 62 },
  human: { ps: 50, ag: 50, co: 50, pr: 50, aim: 50, brawl: 50, move: 50 },
  krane: { ps: 235, ag: 25, co: 105, pr: 35, aim: 42, brawl: 100, move: 122 },
  lowkaa: { ps: 55, ag: 70, co: 40, pr: 45, aim: 57, brawl: 53, move: 55 },
  mahendoshi: { ps: 40, ag: 65, co: 190, pr: 80, aim: 55, brawl: 94, move: 98 },
  sooaacoli: { ps: 35, ag: 60, co: 30, pr: 55, aim: 53, brawl: 45, move: 42 },
  tanaian: { ps: 165, ag: 550, co: 1175, pr: 1850, aim: 217, brawl: 935, move: 630 },
  tsoegorthin: { ps: 940, ag: 15, co: 585, pr: 25, aim: 38, brawl: 391, move: 513 },
  vjespere: { ps: 95, ag: 105, co: 130, pr: 60, aim: 68, brawl: 98, move: 110 }
};

export const INFLUENCE_TABLE_4 = [
  { min: 1, max: 1, desc: 'Hideous', mod: -25 },
  { min: 2, max: 4, desc: 'Grotesque', mod: -20 },
  { min: 5, max: 9, desc: 'Repulsive', mod: -15 },
  { min: 10, max: 18, desc: 'Ugly', mod: -10 },
  { min: 19, max: 35, desc: 'Homely', mod: -5 },
  { min: 36, max: 65, desc: 'Average', mod: 0 },
  { min: 66, max: 82, desc: 'Comely', mod: 5 },
  { min: 83, max: 91, desc: 'Good Looking', mod: 10 },
  { min: 92, max: 96, desc: 'Attractive', mod: 15 },
  { min: 97, max: 99, desc: 'Beautiful', mod: 20 },
  { min: 100, max: 100, desc: 'Stunning', mod: 25 }
] as const;

export function getInfluenceMod(appearanceRoll: number): { desc: string; mod: number } {
  const row = INFLUENCE_TABLE_4.find((r) => appearanceRoll >= r.min && appearanceRoll <= r.max);
  return row ? { desc: row.desc, mod: row.mod } : { desc: 'Average', mod: 0 };
}

export type RaceShortCode =
  | 'ar'
  | 'ee'
  | 'fa'
  | 'fe'
  | 'gl'
  | 'hu'
  | 'kr'
  | 'lo'
  | 'ma'
  | 'so'
  | 'ta'
  | 'ts'
  | 'vj';

export const RACE_CODE_MAP: Record<string, RaceShortCode> = {
  aracnian: 'ar',
  aracnian_blue: 'ar',
  aracnian_green: 'ar',
  aracnian_brown: 'ar',
  eebek: 'ee',
  faborian: 'fa',
  fenbin: 'fe',
  gliff: 'gl',
  human: 'hu',
  krane: 'kr',
  lowkaa: 'lo',
  mahendoshi: 'ma',
  sooaacoli: 'so',
  tanaian: 'ta',
  tsoegorthin: 'ts',
  vjespere: 'vj'
};

export const DAMAGE_POINTS_TABLE_5: Record<
  string,
  Record<RaceShortCode, number> & { name: string }
> = {
  upperHead:    { ar: 24, ee: 6,  fa: 16, fe: 13, gl: 13, hu: 14, kr: 21, lo: 11, ma: 10, so: 8,  ta: 33, ts: 70,  vj: 15, name: 'Upper Head' },
  lowerHead:    { ar: 27, ee: 7,  fa: 18, fe: 14, gl: 14, hu: 16, kr: 24, lo: 13, ma: 11, so: 12, ta: 39, ts: 83,  vj: 18, name: 'Lower Head' },
  upperNeck:    { ar: 6,  ee: 8,  fa: 6,  fe: 4,  gl: 10, hu: 4,  kr: 0,  lo: 3,  ma: 3,  so: 0,  ta: 9,  ts: 61,  vj: 5,  name: 'Upper Neck' },
  lowerNeck:    { ar: 6,  ee: 9,  fa: 6,  fe: 4,  gl: 12, hu: 4,  kr: 0,  lo: 3,  ma: 3,  so: 0,  ta: 9,  ts: 69,  vj: 5,  name: 'Lower Neck' },
  upperTorso:   { ar: 39, ee: 26, fa: 32, fe: 25, gl: 31, hu: 28, kr: 52, lo: 22, ma: 20, so: 35, ta: 66, ts: 118, vj: 30, name: 'Upper Torso' },
  middleTorso:  { ar: 32, ee: 24, fa: 25, fe: 21, gl: 24, hu: 23, kr: 46, lo: 18, ma: 16, so: 33, ta: 54, ts: 132, vj: 27, name: 'Middle Torso' },
  centralTorso: { ar: 28, ee: 18, fa: 22, fe: 18, gl: 23, hu: 20, kr: 40, lo: 16, ma: 14, so: 31, ta: 48, ts: 150, vj: 23, name: 'Central Torso' },
  lowerTorso:   { ar: 30, ee: 20, fa: 24, fe: 33, gl: 25, hu: 22, kr: 43, lo: 18, ma: 16, so: 33, ta: 50, ts: 164, vj: 25, name: 'Lower Torso' },
  tail:         { ar: 0,  ee: 0,  fa: 16, fe: 0,  gl: 8,  hu: 0,  kr: 0,  lo: 0,  ma: 0,  so: 0,  ta: 0,  ts: 10,  vj: 60, name: 'Tail' },
  upperArm:     { ar: 22, ee: 14, fa: 18, fe: 14, gl: 8,  hu: 16, kr: 32, lo: 13, ma: 11, so: 11, ta: 39, ts: 46,  vj: 17, name: 'Upper Arm (ea)' },
  lowerArm:     { ar: 15, ee: 9,  fa: 12, fe: 10, gl: 6,  hu: 11, kr: 22, lo: 9,  ma: 8,  so: 9,  ta: 27, ts: 41,  vj: 18, name: 'Lower Arm (ea)' },
  hand:         { ar: 8,  ee: 6,  fa: 6,  fe: 6,  gl: 3,  hu: 6,  kr: 12, lo: 6,  ma: 4,  so: 7,  ta: 18, ts: 18,  vj: 7,  name: 'Hand (ea)' },
  upperLeg:     { ar: 44, ee: 28, fa: 34, fe: 28, gl: 38, hu: 32, kr: 64, lo: 26, ma: 22, so: 24, ta: 78, ts: 80,  vj: 0,  name: 'Upper Leg (ea)' },
  lowerLeg:     { ar: 22, ee: 14, fa: 18, fe: 14, gl: 16, hu: 16, kr: 32, lo: 13, ma: 18, so: 12, ta: 39, ts: 48,  vj: 0,  name: 'Lower Leg (ea)' },
  foot:         { ar: 5,  ee: 6,  fa: 7,  fe: 5,  gl: 10, hu: 6,  kr: 14, lo: 7,  ma: 4,  so: 10, ta: 21, ts: 22,  vj: 0,  name: 'Foot (ea)' }
};

export const BACKGROUND_SKILLS_TABLE_6: Record<
  string,
  { com: number; lang: number; nontech: number; sci: number; socio: number; tech: number }
> = {
  aracnian_blue:  { com: 10, lang: 15, nontech: 10, sci: 18, socio: 5,  tech: 12 },
  aracnian_green: { com: 12, lang: 10, nontech: 23, sci: 12, socio: 8,  tech: 5 },
  aracnian_brown: { com: 21, lang: 12, nontech: 25, sci: 4,  socio: 4,  tech: 4 },
  aracnian:       { com: 10, lang: 15, nontech: 10, sci: 18, socio: 5,  tech: 12 },
  eebek:          { com: 8,  lang: 5,  nontech: 7,  sci: 16, socio: 25, tech: 9 },
  faborian:       { com: 22, lang: 15, nontech: 20, sci: 3,  socio: 5,  tech: 5 },
  fenbin:         { com: 4,  lang: 9,  nontech: 25, sci: 11, socio: 16, tech: 5 },
  gliff:          { com: 14, lang: 8,  nontech: 12, sci: 7,  socio: 4,  tech: 25 },
  human:          { com: 10, lang: 14, nontech: 6,  sci: 15, socio: 10, tech: 15 },
  krane:          { com: 25, lang: 3,  nontech: 5,  sci: 10, socio: 5,  tech: 17 },
  lowkaa:         { com: 10, lang: 25, nontech: 8,  sci: 5,  socio: 15, tech: 7 },
  mahendoshi:     { com: 12, lang: 20, nontech: 4,  sci: 10, socio: 6,  tech: 18 },
  sooaacoli:      { com: 13, lang: 12, nontech: 15, sci: 9,  socio: 10, tech: 11 },
  tanaian:        { com: 12, lang: 1,  nontech: 3,  sci: 25, socio: 5,  tech: 24 },
  tsoegorthin:    { com: 25, lang: 5,  nontech: 22, sci: 5,  socio: 3,  tech: 10 },
  vjespere:       { com: 5,  lang: 10, nontech: 25, sci: 9,  socio: 15, tech: 6 }
};

// Table #1.8 - IGAL Course Duration (in Years based on Intellect)
export interface IgalCourseRow {
  minIn: number;
  maxIn: number;
  COM: number;
  LANG: number;
  'NON-TECH': number;
  'SOCIO-SCI': number;
  SCI: number;
  TECH: number;
}

export const IGAL_COURSES_TABLE_8: IgalCourseRow[] = [
  { minIn: 1,   maxIn: 1,        COM: 0.60, LANG: 1.40, 'NON-TECH': 1.25, 'SOCIO-SCI': 1.45, SCI: 1.30, TECH: 0.65 },
  { minIn: 2,   maxIn: 9,        COM: 0.55, LANG: 1.30, 'NON-TECH': 1.15, 'SOCIO-SCI': 1.35, SCI: 1.20, TECH: 0.60 },
  { minIn: 10,  maxIn: 19,       COM: 0.50, LANG: 1.20, 'NON-TECH': 1.05, 'SOCIO-SCI': 1.25, SCI: 1.10, TECH: 0.55 },
  { minIn: 20,  maxIn: 29,       COM: 0.45, LANG: 1.10, 'NON-TECH': 0.95, 'SOCIO-SCI': 1.15, SCI: 1.00, TECH: 0.50 },
  { minIn: 30,  maxIn: 39,       COM: 0.40, LANG: 1.00, 'NON-TECH': 0.85, 'SOCIO-SCI': 1.05, SCI: 0.90, TECH: 0.45 },
  { minIn: 40,  maxIn: 49,       COM: 0.35, LANG: 0.90, 'NON-TECH': 0.75, 'SOCIO-SCI': 0.95, SCI: 0.80, TECH: 0.40 },
  { minIn: 50,  maxIn: 59,       COM: 0.30, LANG: 0.80, 'NON-TECH': 0.65, 'SOCIO-SCI': 0.85, SCI: 0.70, TECH: 0.35 },
  { minIn: 60,  maxIn: 69,       COM: 0.25, LANG: 0.70, 'NON-TECH': 0.55, 'SOCIO-SCI': 0.75, SCI: 0.60, TECH: 0.30 },
  { minIn: 70,  maxIn: 79,       COM: 0.20, LANG: 0.60, 'NON-TECH': 0.45, 'SOCIO-SCI': 0.65, SCI: 0.50, TECH: 0.25 },
  { minIn: 80,  maxIn: 89,       COM: 0.15, LANG: 0.50, 'NON-TECH': 0.35, 'SOCIO-SCI': 0.55, SCI: 0.40, TECH: 0.20 },
  { minIn: 90,  maxIn: 99,       COM: 0.10, LANG: 0.40, 'NON-TECH': 0.25, 'SOCIO-SCI': 0.45, SCI: 0.30, TECH: 0.15 },
  { minIn: 100, maxIn: 100,      COM: 0.05, LANG: 0.30, 'NON-TECH': 0.15, 'SOCIO-SCI': 0.35, SCI: 0.20, TECH: 0.10 },
  { minIn: 101, maxIn: Infinity, COM: 0.01, LANG: 0.20, 'NON-TECH': 0.05, 'SOCIO-SCI': 0.25, SCI: 0.10, TECH: 0.05 }
];

export function lookupTable1_8IgalCourseYears(intellect: number, category: SkillCategory): number {
  const safeIt = Math.max(1, Math.round(intellect));
  const row = IGAL_COURSES_TABLE_8.find((r) => safeIt >= r.minIn && safeIt <= r.maxIn) ?? IGAL_COURSES_TABLE_8[6];
  if (category === 'XENO') return 0.75;
  return row[category];
}

// Table #1.9 - Languages
export const LANGUAGES_TABLE_9 = [
  { name: 'Universal Sign, Galactic', simplicity: 100, motherRace: 'None' },
  { name: 'Mandarin Chinese, Chinese', simplicity: 40, motherRace: 'Human' },
  { name: 'Oxford English, English', simplicity: 50, motherRace: 'Human' },
  { name: 'Terran Creole, Lunarite, Spacer', simplicity: 60, motherRace: 'Human' },
  { name: 'Argentinian Spanish, Spanish', simplicity: 55, motherRace: 'Human' },
  { name: 'Egyptian Arabic, Arabic', simplicity: 45, motherRace: 'Human' },
  { name: 'Sebutuik, Cityspeak, Algorian', simplicity: 65, motherRace: 'Low Kaa-Human-Eebek' },
  { name: 'Wa Wien Leng, Mahendoshi', simplicity: 30, motherRace: 'Mahendoshi' },
  { name: "Draelsik, Smuggler's Tongue, Gutteral", simplicity: 70, motherRace: 'Low Kaa' },
  { name: 'Ebb Shuud Leng, Old Mahendoshi', simplicity: 25, motherRace: 'Mahendoshi' },
  { name: "Chk'Chieb, Blue Aracnian", simplicity: 0, motherRace: 'Aracnian' },
  { name: 'Vjesperan, Pidgin Brazilian Portuguese, Vjespanic', simplicity: 35, motherRace: 'Human-Vjesperé' },
  { name: 'Inter-Aracnian', simplicity: 5, motherRace: 'Aracnian' },
  { name: 'Bekian Script', simplicity: 10, motherRace: 'Eebek' },
  { name: 'Tronmoan, Northern Krane', simplicity: 85, motherRace: 'Krane' },
  { name: 'Monduan, Southern Krane', simplicity: 85, motherRace: 'Krane' },
  { name: 'Tesalnne, Vjesperan', simplicity: 20, motherRace: 'Vjesperé' },
  { name: "Hrenarr, Faborian, Warrior's Tongue", simplicity: 90, motherRace: 'Faborian' },
  { name: 'Gliff', simplicity: 80, motherRace: 'Gliff' },
  { name: 'Fenbic', simplicity: 75, motherRace: 'Fenbin' },
  { name: 'Basic Sooaacolian, Dander', simplicity: 15, motherRace: 'Sooaacoli' },
  { name: 'Basic Tsoegorthin, Gorthi', simplicity: 95, motherRace: 'Tsoegorthin' }
] as const;

export const MASS_TABLE_10: Record<string, { male: number; female: number }> = {
  aracnian_blue:  { male: 71, female: 76 },
  aracnian_green: { male: 85, female: 91 },
  aracnian_brown: { male: 93, female: 100 },
  aracnian:       { male: 71, female: 76 },
  eebek:          { male: 78, female: 72 },
  faborian:       { male: 117, female: 86 },
  fenbin:         { male: 36, female: 34 },
  gliff:          { male: 86, female: 77 },
  human:          { male: 82, female: 69 },
  krane:          { male: 421, female: 373 },
  lowkaa:         { male: 73, female: 58 },
  mahendoshi:     { male: 48, female: 45 },
  sooaacoli:      { male: 55, female: 53 },
  tanaian:        { male: 194, female: 194 },
  tsoegorthin:    { male: 930, female: 930 },
  vjespere:       { male: 137, female: 125 }
};

export interface HeightFormulaSpec {
  avg: number;
  base: number;
  step: number;
}

/**
 * Canonical Table #1.11 Height averages and 1:10sd (~±10%) variation formulas:
 * Height (m) = base + (1:10sd × step)
 */
export const HEIGHT_VARIATION_TABLE_11: Record<
  string,
  { male: HeightFormulaSpec; female: HeightFormulaSpec }
> = {
  aracnian_blue:  { male: { avg: 1.96, base: 1.74, step: 0.04 }, female: { avg: 2.10, base: 1.88, step: 0.04 } },
  aracnian_green: { male: { avg: 2.08, base: 1.86, step: 0.04 }, female: { avg: 2.23, base: 2.01, step: 0.04 } },
  aracnian_brown: { male: { avg: 2.27, base: 2.00, step: 0.05 }, female: { avg: 2.48, base: 2.21, step: 0.05 } },
  aracnian:       { male: { avg: 1.96, base: 1.74, step: 0.04 }, female: { avg: 2.10, base: 1.88, step: 0.04 } },
  eebek:          { male: { avg: 1.53, base: 1.37, step: 0.03 }, female: { avg: 1.53, base: 1.37, step: 0.03 } },
  faborian:       { male: { avg: 2.02, base: 1.80, step: 0.04 }, female: { avg: 1.77, base: 1.55, step: 0.04 } },
  fenbin:         { male: { avg: 0.94, base: 0.83, step: 0.02 }, female: { avg: 0.91, base: 0.80, step: 0.02 } },
  gliff:          { male: { avg: 1.42, base: 1.26, step: 0.03 }, female: { avg: 1.30, base: 1.14, step: 0.03 } },
  human:          { male: { avg: 1.84, base: 1.62, step: 0.04 }, female: { avg: 1.71, base: 1.49, step: 0.04 } },
  krane:          { male: { avg: 3.05, base: 2.72, step: 0.06 }, female: { avg: 2.89, base: 2.56, step: 0.06 } },
  lowkaa:         { male: { avg: 1.74, base: 1.52, step: 0.04 }, female: { avg: 1.63, base: 1.47, step: 0.03 } },
  mahendoshi:     { male: { avg: 0.60, base: 0.55, step: 0.01 }, female: { avg: 0.53, base: 0.48, step: 0.01 } },
  sooaacoli:      { male: { avg: 1.12, base: 1.01, step: 0.02 }, female: { avg: 1.01, base: 0.90, step: 0.02 } },
  tanaian:        { male: { avg: 2.40, base: 2.13, step: 0.05 }, female: { avg: 2.40, base: 2.13, step: 0.05 } },
  tsoegorthin:    { male: { avg: 4.18, base: 3.74, step: 0.08 }, female: { avg: 4.18, base: 3.74, step: 0.08 } },
  vjespere:       { male: { avg: 2.73, base: 2.46, step: 0.05 }, female: { avg: 2.55, base: 2.28, step: 0.05 } }
};

export function computeRolledHeight(
  raceKey: string,
  sexField: 'male' | 'female',
  d10Roll: number
): number {
  const entry = HEIGHT_VARIATION_TABLE_11[raceKey] || HEIGHT_VARIATION_TABLE_11.human;
  const spec = entry[sexField] || entry.male;
  const clampedRoll = Math.min(10, Math.max(1, Math.round(d10Roll)));
  return Number((spec.base + clampedRoll * spec.step).toFixed(2));
}

export const HEIGHT_TABLE_12: Record<string, { male: number; female: number }> = {
  aracnian_blue:  { male: 1.96, female: 2.10 },
  aracnian_green: { male: 2.08, female: 2.23 },
  aracnian_brown: { male: 2.27, female: 2.48 },
  aracnian:       { male: 1.96, female: 2.10 },
  eebek:          { male: 1.53, female: 1.53 },
  faborian:       { male: 2.02, female: 1.77 },
  fenbin:         { male: 0.94, female: 0.91 },
  gliff:          { male: 1.42, female: 1.30 },
  human:          { male: 1.84, female: 1.71 },
  krane:          { male: 3.05, female: 2.89 },
  lowkaa:         { male: 1.74, female: 1.63 },
  mahendoshi:     { male: 0.60, female: 0.53 },
  sooaacoli:      { male: 1.12, female: 1.01 },
  tanaian:        { male: 2.40, female: 2.40 },
  tsoegorthin:    { male: 4.18, female: 4.18 },
  vjespere:       { male: 2.73, female: 2.55 }
};

export const STARTING_AGE_TABLE_13: Record<
  string,
  { base: number; dice: number; sides: number; typical: number }
> = {
  aracnian:       { base: 20, dice: 1, sides: 10, typical: 25 },
  aracnian_blue:  { base: 20, dice: 1, sides: 10, typical: 25 },
  aracnian_green: { base: 20, dice: 1, sides: 10, typical: 25 },
  aracnian_brown: { base: 20, dice: 1, sides: 10, typical: 25 },
  eebek:          { base: 22, dice: 2, sides: 10, typical: 35 },
  faborian:       { base: 7,  dice: 1, sides: 5,  typical: 13 },
  fenbin:         { base: 31, dice: 2, sides: 10, typical: 42 },
  gliff:          { base: 0,  dice: 1, sides: 10, typical: 8 },
  human:          { base: 11, dice: 1, sides: 10, typical: 19 },
  krane:          { base: 6,  dice: 1, sides: 10, typical: 14 },
  lowkaa:         { base: 8,  dice: 1, sides: 10, typical: 16 },
  mahendoshi:     { base: 18, dice: 1, sides: 10, typical: 26 },
  sooaacoli:      { base: 14, dice: 1, sides: 10, typical: 22 },
  tanaian:        { base: 0,  dice: 1, sides: 5,  typical: 6 },
  tsoegorthin:    { base: 3,  dice: 1, sides: 5,  typical: 9 },
  vjespere:       { base: 9,  dice: 1, sides: 10, typical: 17 }
};

export const OCCUPATIONS_TABLE_14 = [
  { id: 'bounty_hunter', name: 'Bounty Hunter / Assassin', mult: 225, dice: 1, sides: 1000, focusSkillIds: [5, 7, 18, 44] },
  { id: 'chaendler_chchien', name: "Chaendler (Ch'chien Wa Bow)", mult: 600, dice: 1, sides: 1000, focusSkillIds: [39, 40, 30, 58] },
  { id: 'chaendler_jjaro', name: 'Chaendler (JJaro Guildsman)', mult: 525, dice: 1, sides: 1000, focusSkillIds: [39, 40, 30, 49] },
  { id: 'chaendler_stevin', name: 'Chaendler (Stevin Guildsman)', mult: 450, dice: 1, sides: 1000, focusSkillIds: [39, 40, 58, 60] },
  { id: 'chaendler_free', name: 'Chaendler (Free)', mult: 375, dice: 1, sides: 1000, focusSkillIds: [39, 40, 49, 60] },
  { id: 'explorer_prospector', name: 'Explorer (Prospector)', mult: 300, dice: 1, sides: 1000, focusSkillIds: [19, 28, 29, 32] },
  { id: 'explorer_scout', name: 'Explorer (Scout)', mult: 475, dice: 1, sides: 1000, focusSkillIds: [19, 17, 18, 58] },
  { id: 'investigator_ccop', name: 'Investigator (CCOP Field Agent)', mult: 550, dice: 1, sides: 1000, focusSkillIds: [44, 18, 47, 7] },
  { id: 'investigator_corp', name: 'Investigator (Corporate Spy)', mult: 575, dice: 1, sides: 1000, focusSkillIds: [14, 24, 18, 42] },
  { id: 'investigator_free', name: 'Investigator (Freelancer)', mult: 400, dice: 1, sides: 1000, focusSkillIds: [18, 49, 44, 47] },
  { id: 'investigator_journo', name: 'Investigator (Journalist)', mult: 500, dice: 1, sides: 1000, focusSkillIds: [45, 53, 46, 49] },
  { id: 'mercenary', name: 'Mercenary', mult: 325, dice: 1, sides: 1000, focusSkillIds: [5, 7, 2, 6] },
  { id: 'militiaman', name: 'Militiaman', mult: 575, dice: 1, sides: 1000, focusSkillIds: [4, 5, 7, 2] },
  { id: 'pirate_chock', name: 'Pirate / Smuggler (Chock)', mult: 400, dice: 1, sides: 1000, focusSkillIds: [7, 14, 49, 60] },
  { id: 'pirate_gannal', name: 'Pirate / Smuggler (Gannal)', mult: 325, dice: 1, sides: 1000, focusSkillIds: [7, 14, 49, 58] },
  { id: 'pirate_marikann', name: 'Pirate / Smuggler (Marikann)', mult: 250, dice: 1, sides: 1000, focusSkillIds: [7, 18, 49, 56] },
  { id: 'pirate_rogue', name: 'Pirate / Smuggler (Rogue)', mult: 150, dice: 1, sides: 1000, focusSkillIds: [14, 16, 49, 2] },
  { id: 'spacer', name: 'Spacer', mult: 450, dice: 1, sides: 1000, focusSkillIds: [58, 60, 56, 20] },
  { id: 'specialist_medic', name: 'Specialist (Medic)', mult: 750, dice: 1, sides: 1000, focusSkillIds: [57, 21, 23, 34] },
  { id: 'specialist_tech', name: 'Specialist (Tech)', mult: 700, dice: 1, sides: 1000, focusSkillIds: [56, 54, 53, 26] }
] as const;

export const SHEET_SKILLS_MANIFEST = [
  // --- COMBAT (1 - 7) ---
  { id: 1,  name: 'Archaic Weapons',          category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 2,  name: 'Hand to Hand Combat',      category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 3,  name: 'Martial Arts',             category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 4,  name: 'Security',                 category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 5,  name: 'Personnel Combat Tactics', category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 6,  name: 'Vehicle Combat Tactics',   category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },
  { id: 7,  name: 'Weapon Science',           category: 'COM',        hasSubSpecialties: true,  area: 'COMBAT' },

  // --- LANGUAGE (8 - 13) ---
  { id: 8,  name: 'Language 1',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },
  { id: 9,  name: 'Language 2',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },
  { id: 10, name: 'Language 3',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },
  { id: 11, name: 'Language 4',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },
  { id: 12, name: 'Language 5',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },
  { id: 13, name: 'Language 6',               category: 'LANG',       hasSubSpecialties: true,  area: 'LANGUAGE', placeholder: true },

  // --- NON-TECHNICAL (14 - 19) ---
  { id: 14, name: 'Concealment',              category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },
  { id: 15, name: 'Forgery',                  category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },
  { id: 16, name: 'Gambling',                 category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },
  { id: 17, name: 'Movement',                 category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },
  { id: 18, name: 'Surveillance',             category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },
  { id: 19, name: 'Survival Science',         category: 'NON-TECH',   hasSubSpecialties: true,  area: 'NON-TECHNICAL' },

  // --- SCIENCE (20 - 35) ---
  { id: 20, name: 'Astronomy',                category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 21, name: 'Biology',                  category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 22, name: 'Botany',                   category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 23, name: 'Chemistry',                category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 24, name: 'Cryptography',             category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 25, name: 'Ecology',                  category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 26, name: 'Engineering',              category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 27, name: 'Geography',                category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 28, name: 'Geology',                  category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 29, name: 'Geophysics',               category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 30, name: 'Logistics',                category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 31, name: 'Mathematics',              category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 32, name: 'Metallurgy',               category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 33, name: 'Physics',                  category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 34, name: 'Physiology',               category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },
  { id: 35, name: 'Zoology',                  category: 'SCI',        hasSubSpecialties: true,  area: 'SCIENCE' },

  // --- SOCIAL SCIENCE (36 - 50) ---
  { id: 36, name: 'Anthropology',             category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 37, name: 'Archaeology',              category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 38, name: 'Architecture',             category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 39, name: 'Diplomacy',                category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 40, name: 'Economics',                category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 41, name: 'Entertainment',            category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 42, name: 'Etiquette',                category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 43, name: 'History',                  category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 44, name: 'Law',                      category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 45, name: 'Literature',               category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 46, name: 'Politics',                 category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 47, name: 'Psychology',               category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 48, name: 'Sociology',                category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 49, name: 'Streetwise',               category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },
  { id: 50, name: 'Teaching',                 category: 'SOCIO-SCI',  hasSubSpecialties: true,  area: 'SOCIAL SCIENCE' },

  // --- TECHNICAL (51 - 60) ---
  { id: 51, name: 'Agriculture',              category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 52, name: 'Biospheres',               category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 53, name: 'Communication',            category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 54, name: 'Energy Plants',            category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 55, name: 'Hydro-Pneumatics',         category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 56, name: 'Mechanics',                category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 57, name: 'Medical Science',          category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 58, name: 'Navigation',               category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 59, name: 'Textiles',                 category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },
  { id: 60, name: 'Transportation',           category: 'TECH',       hasSubSpecialties: true,  area: 'TECHNICAL' },

  // --- ADDITIONAL GENERAL SKILLS (61 - 69) ---
  { id: 61, name: 'Additional Skill 61',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 62, name: 'Additional Skill 62',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 63, name: 'Additional Skill 63',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 64, name: 'Additional Skill 64',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 65, name: 'Additional Skill 65',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 66, name: 'Additional Skill 66',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 67, name: 'Additional Skill 67',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 68, name: 'Additional Skill 68',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true },
  { id: 69, name: 'Additional Skill 69',      category: 'ADDITIONAL', hasSubSpecialties: true,  area: 'ADDITIONAL', placeholder: true }
] as const;

export const ENCULTURED_SKILLS_TABLE_7: Record<string, EnculturedSkillSpec[]> = {
  aracnian_blue: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 50, skillId: 1 },
    { name: 'Special HtH Combat Training', category: 'COM', aptitude: 70, skillId: 2, subSpecialtyOf: 'Hand to Hand Combat' },
    { name: 'Acrobatics', category: 'NON-TECH', aptitude: 70, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Aracnian Anatomy', category: 'SCI', aptitude: 60, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Astronomy', category: 'SCI', aptitude: 40, skillId: 20 },
    { name: 'Biology', category: 'SCI', aptitude: 40, skillId: 21 },
    { name: 'Chemistry', category: 'SCI', aptitude: 40, skillId: 23 },
    { name: 'Ecology', category: 'SCI', aptitude: 40, skillId: 25 },
    { name: 'Mathematics', category: 'SCI', aptitude: 40, skillId: 31 },
    { name: "Chk'Chieb (Blue Aracnian Native)", category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  aracnian_green: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 60, skillId: 1 },
    { name: 'Special HtH Combat Training', category: 'COM', aptitude: 80, skillId: 2, subSpecialtyOf: 'Hand to Hand Combat' },
    { name: 'Climbing', category: 'NON-TECH', aptitude: 70, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Stealth', category: 'NON-TECH', aptitude: 90, skillId: 14, subSpecialtyOf: 'Concealment' },
    { name: 'Survival Science', category: 'NON-TECH', aptitude: 80, skillId: 19 },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 75, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Inter-Aracnian Native', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  aracnian_brown: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 70, skillId: 1 },
    { name: 'Special HtH Combat Training', category: 'COM', aptitude: 90, skillId: 2, subSpecialtyOf: 'Hand to Hand Combat' },
    { name: 'Stealth', category: 'NON-TECH', aptitude: 60, skillId: 14, subSpecialtyOf: 'Concealment' },
    { name: 'Survival Science', category: 'NON-TECH', aptitude: 85, skillId: 19 },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 80, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Inter-Aracnian Native', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  aracnian: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 50, skillId: 1 },
    { name: 'Special HtH Combat Training', category: 'COM', aptitude: 70, skillId: 2, subSpecialtyOf: 'Hand to Hand Combat' },
    { name: 'Acrobatics', category: 'NON-TECH', aptitude: 70, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Aracnian Anatomy', category: 'SCI', aptitude: 60, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Astronomy', category: 'SCI', aptitude: 40, skillId: 20 },
    { name: 'Biology', category: 'SCI', aptitude: 40, skillId: 21 },
    { name: 'Chemistry', category: 'SCI', aptitude: 40, skillId: 23 },
    { name: 'Ecology', category: 'SCI', aptitude: 40, skillId: 25 },
    { name: 'Mathematics', category: 'SCI', aptitude: 40, skillId: 31 },
    { name: "Chk'Chieb (Blue Aracnian Native)", category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  eebek: [
    { name: 'Divining', category: 'NON-TECH', aptitude: 80, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Eebek Anatomy', category: 'SCI', aptitude: 70, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Biology', category: 'SCI', aptitude: 55, skillId: 21 },
    { name: 'Chemistry', category: 'SCI', aptitude: 55, skillId: 23 },
    { name: 'Geology', category: 'SCI', aptitude: 55, skillId: 28 },
    { name: 'Mathematics', category: 'SCI', aptitude: 60, skillId: 31 },
    { name: 'Physics', category: 'SCI', aptitude: 60, skillId: 33 },
    { name: 'Communications', category: 'SOCIO-SCI', aptitude: 70, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'Criminology', category: 'SOCIO-SCI', aptitude: 60, skillId: 44, subSpecialtyOf: 'Law' },
    { name: 'Etiquette', category: 'SOCIO-SCI', aptitude: 45, skillId: 42 },
    { name: 'History', category: 'SOCIO-SCI', aptitude: 50, skillId: 43 },
    { name: 'Teaching', category: 'SOCIO-SCI', aptitude: 45, skillId: 50 },
    { name: 'Negotiation', category: 'SOCIO-SCI', aptitude: 65, skillId: 39, subSpecialtyOf: 'Diplomacy' },
    { name: 'PES Science', category: 'SOCIO-SCI', aptitude: 50, skillId: 47, subSpecialtyOf: 'Psychology' },
    { name: 'Psychology', category: 'SOCIO-SCI', aptitude: 55, skillId: 47 },
    { name: 'Data Handling', category: 'TECH', aptitude: 65, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'Programming', category: 'TECH', aptitude: 45, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'Thermal Energy', category: 'TECH', aptitude: 40, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Navigation', category: 'TECH', aptitude: 65, skillId: 58 },
    { name: 'Small Technologies', category: 'TECH', aptitude: 75, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Bekian Script (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  faborian: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 85, skillId: 1 },
    { name: 'Special HtH Combat Training', category: 'COM', aptitude: 90, skillId: 2, subSpecialtyOf: 'Hand to Hand Combat' },
    { name: 'Jungle Theater Combat Tactics Strategies', category: 'COM', aptitude: 80, skillId: 5, subSpecialtyOf: 'Personnel Combat Tactics' },
    { name: 'Climbing', category: 'NON-TECH', aptitude: 70, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Stealth', category: 'NON-TECH', aptitude: 80, skillId: 14, subSpecialtyOf: 'Concealment' },
    { name: 'Surveillance', category: 'NON-TECH', aptitude: 65, skillId: 18 },
    { name: 'Orientation', category: 'NON-TECH', aptitude: 75, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Fabrication', category: 'NON-TECH', aptitude: 50, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Foraging', category: 'NON-TECH', aptitude: 70, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Hunting', category: 'NON-TECH', aptitude: 90, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Sheltering', category: 'NON-TECH', aptitude: 60, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 85, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: "Hrenarr (Warrior's Tongue Native)", category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  fenbin: [
    { name: 'Concealment', category: 'NON-TECH', aptitude: 70, skillId: 14 },
    { name: 'Orientation', category: 'NON-TECH', aptitude: 85, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Divining', category: 'NON-TECH', aptitude: 85, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Foraging', category: 'NON-TECH', aptitude: 85, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Hunting', category: 'NON-TECH', aptitude: 45, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Sheltering', category: 'NON-TECH', aptitude: 90, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Folklore', category: 'SOCIO-SCI', aptitude: 70, skillId: 43, subSpecialtyOf: 'History' },
    { name: 'History', category: 'SOCIO-SCI', aptitude: 60, skillId: 43 },
    { name: 'Thermal Energy', category: 'TECH', aptitude: 60, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Fenbic (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  gliff: [
    { name: 'Personal Weaponry', category: 'COM', aptitude: 60, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Movement', category: 'NON-TECH', aptitude: 65, skillId: 17 },
    { name: 'Small Technologies', category: 'TECH', aptitude: 75, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Mechanics', category: 'TECH', aptitude: 70, skillId: 56 },
    { name: 'Gliff (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  human: [
    { name: 'Human Anatomy', category: 'SCI', aptitude: 60, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Eebek Anatomy', category: 'SCI', aptitude: 50, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Biology', category: 'SCI', aptitude: 55, skillId: 21 },
    { name: 'Chemistry', category: 'SCI', aptitude: 55, skillId: 23 },
    { name: 'Mathematics', category: 'SCI', aptitude: 60, skillId: 31 },
    { name: 'Physics', category: 'SCI', aptitude: 55, skillId: 33 },
    { name: 'Data Handling', category: 'NON-TECH', aptitude: 75, skillId: 18, subSpecialtyOf: 'Surveillance' },
    { name: 'Graphics', category: 'NON-TECH', aptitude: 45, skillId: 15, subSpecialtyOf: 'Forgery' },
    { name: 'Programming', category: 'NON-TECH', aptitude: 40, skillId: 18, subSpecialtyOf: 'Surveillance' },
    { name: 'Small Technologies', category: 'TECH', aptitude: 80, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Oxford English (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  krane: [
    { name: 'Personal Weaponry', category: 'COM', aptitude: 75, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'All Theater Combat Tactics/Strategies', category: 'COM', aptitude: 60, skillId: 5, subSpecialtyOf: 'Personnel Combat Tactics' },
    { name: 'All Vehicle Combat Tactics/Strategies', category: 'COM', aptitude: 50, skillId: 6, subSpecialtyOf: 'Vehicle Combat Tactics' },
    { name: 'Explosives', category: 'COM', aptitude: 50, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Grenades', category: 'COM', aptitude: 60, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Projectile Weapons', category: 'COM', aptitude: 65, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Concealment', category: 'NON-TECH', aptitude: 40, skillId: 14 },
    { name: 'Surveillance', category: 'NON-TECH', aptitude: 55, skillId: 18 },
    { name: 'Logistics', category: 'SCI', aptitude: 65, skillId: 30 },
    { name: 'Mathematics', category: 'SCI', aptitude: 50, skillId: 31 },
    { name: 'Physics', category: 'SCI', aptitude: 60, skillId: 33 },
    { name: 'Civil Engineering', category: 'TECH', aptitude: 60, skillId: 26, subSpecialtyOf: 'Engineering' },
    { name: 'Demolitions', category: 'TECH', aptitude: 55, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Mechanics', category: 'TECH', aptitude: 65, skillId: 56 },
    { name: 'Land Transport', category: 'TECH', aptitude: 75, skillId: 60, subSpecialtyOf: 'Transportation' },
    { name: 'Tronmoan (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  lowkaa: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 40, skillId: 1 },
    { name: 'Animal Riding', category: 'NON-TECH', aptitude: 75, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Swimming', category: 'NON-TECH', aptitude: 65, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Communications', category: 'SOCIO-SCI', aptitude: 70, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'Folklore', category: 'SOCIO-SCI', aptitude: 70, skillId: 43, subSpecialtyOf: 'History' },
    { name: 'Negotiation', category: 'SOCIO-SCI', aptitude: 80, skillId: 39, subSpecialtyOf: 'Diplomacy' },
    { name: 'Streetwise', category: 'SOCIO-SCI', aptitude: 85, skillId: 49 },
    { name: 'Theology', category: 'SOCIO-SCI', aptitude: 80, skillId: 48, subSpecialtyOf: 'Sociology' },
    { name: 'Mining', category: 'TECH', aptitude: 55, skillId: 51, subSpecialtyOf: 'Agriculture' },
    { name: 'Small Technologies', category: 'TECH', aptitude: 65, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Land Transport', category: 'TECH', aptitude: 65, skillId: 60, subSpecialtyOf: 'Transportation' },
    { name: "Draelsik (Smuggler's Tongue Native)", category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  mahendoshi: [
    { name: 'Personal Weaponry', category: 'COM', aptitude: 55, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Urban Theater Combat Tactics/Strategies', category: 'COM', aptitude: 50, skillId: 5, subSpecialtyOf: 'Personnel Combat Tactics' },
    { name: 'Land Vehicle Combat Tactics/Strategies', category: 'COM', aptitude: 50, skillId: 6, subSpecialtyOf: 'Vehicle Combat Tactics' },
    { name: 'Appraisal', category: 'NON-TECH', aptitude: 85, skillId: 16, subSpecialtyOf: 'Gambling' },
    { name: 'Climbing', category: 'NON-TECH', aptitude: 75, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Mahendoshi Anatomy', category: 'SCI', aptitude: 45, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'All True Sciences (SCI)', category: 'SCI', aptitude: 40, skillId: 21 },
    { name: 'Architecture', category: 'SOCIO-SCI', aptitude: 65, skillId: 38 },
    { name: 'Civil Engineering', category: 'SOCIO-SCI', aptitude: 60, skillId: 26, subSpecialtyOf: 'Engineering' },
    { name: 'Demolitions', category: 'TECH', aptitude: 65, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Thermal Energy', category: 'TECH', aptitude: 55, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Mechanics', category: 'TECH', aptitude: 70, skillId: 56 },
    { name: 'Mining', category: 'TECH', aptitude: 85, skillId: 51, subSpecialtyOf: 'Agriculture' },
    { name: 'Wa Wien Leng (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  sooaacoli: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 50, skillId: 1 },
    { name: 'Climbing', category: 'NON-TECH', aptitude: 55, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Concealment', category: 'NON-TECH', aptitude: 75, skillId: 14 },
    { name: 'Stealth', category: 'NON-TECH', aptitude: 70, skillId: 14, subSpecialtyOf: 'Concealment' },
    { name: 'Surveillance', category: 'NON-TECH', aptitude: 55, skillId: 18 },
    { name: 'Survival Sciences', category: 'NON-TECH', aptitude: 70, skillId: 19 },
    { name: 'Swimming', category: 'NON-TECH', aptitude: 75, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 60, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Basic Sooaacolian / Dander (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  tanaian: [
    { name: 'Plasma Weapons', category: 'COM', aptitude: 75, skillId: 7, subSpecialtyOf: 'Weapon Science' },
    { name: 'Surveillance', category: 'NON-TECH', aptitude: 90, skillId: 18 },
    { name: 'Tanaian Anatomy', category: 'SCI', aptitude: 90, skillId: 34, subSpecialtyOf: 'Physiology' },
    { name: 'Astronomy', category: 'SCI', aptitude: 90, skillId: 20 },
    { name: 'Chemistry', category: 'SCI', aptitude: 90, skillId: 23 },
    { name: 'Cryptography', category: 'SCI', aptitude: 85, skillId: 24 },
    { name: 'Geology', category: 'SCI', aptitude: 90, skillId: 28 },
    { name: 'Geophysics', category: 'SCI', aptitude: 90, skillId: 29 },
    { name: 'Logistics', category: 'SCI', aptitude: 90, skillId: 30 },
    { name: 'Mathematics', category: 'SCI', aptitude: 90, skillId: 31 },
    { name: 'Physics', category: 'SCI', aptitude: 90, skillId: 33 },
    { name: 'Astronautics', category: 'TECH', aptitude: 90, skillId: 60, subSpecialtyOf: 'Transportation' },
    { name: 'All Computer/Robotics Sciences', category: 'TECH', aptitude: 90, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'Electronics', category: 'TECH', aptitude: 85, skillId: 53, subSpecialtyOf: 'Communication' },
    { name: 'All Energy Sciences', category: 'TECH', aptitude: 80, skillId: 54, subSpecialtyOf: 'Energy Plants' },
    { name: 'Geography', category: 'TECH', aptitude: 90, skillId: 27 },
    { name: 'Mechanics', category: 'TECH', aptitude: 85, skillId: 56 },
    { name: 'Modify', category: 'TECH', aptitude: 70, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Navigation', category: 'TECH', aptitude: 90, skillId: 58 },
    { name: 'Repair', category: 'TECH', aptitude: 85, skillId: 56, subSpecialtyOf: 'Mechanics' },
    { name: 'Universal Sign, Galactic (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  tsoegorthin: [
    { name: 'Archaic Weapons', category: 'COM', aptitude: 60, skillId: 1 },
    { name: 'Hand to Hand Combat', category: 'COM', aptitude: 80, skillId: 2 },
    { name: 'Survival Science', category: 'NON-TECH', aptitude: 75, skillId: 19 },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 70, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Basic Tsoegorthin / Gorthi (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ],
  vjespere: [
    { name: 'Marine Theater Combat Tactics/Strategies', category: 'COM', aptitude: 40, skillId: 5, subSpecialtyOf: 'Personnel Combat Tactics' },
    { name: 'Stealth', category: 'NON-TECH', aptitude: 50, skillId: 14, subSpecialtyOf: 'Concealment' },
    { name: 'Surveillance', category: 'NON-TECH', aptitude: 70, skillId: 18 },
    { name: 'Orientation', category: 'NON-TECH', aptitude: 85, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Foraging', category: 'NON-TECH', aptitude: 70, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Swimming', category: 'NON-TECH', aptitude: 90, skillId: 17, subSpecialtyOf: 'Movement' },
    { name: 'Tracking', category: 'NON-TECH', aptitude: 60, skillId: 19, subSpecialtyOf: 'Survival Science' },
    { name: 'Botany', category: 'SCI', aptitude: 60, skillId: 22 },
    { name: 'Ecology', category: 'SCI', aptitude: 65, skillId: 25 },
    { name: 'Zoology', category: 'SCI', aptitude: 60, skillId: 35 },
    { name: 'Folklore', category: 'SCI', aptitude: 50, skillId: 43, subSpecialtyOf: 'History' },
    { name: 'Sociology', category: 'SCI', aptitude: 45, skillId: 48 },
    { name: 'First Aid', category: 'TECH', aptitude: 70, skillId: 57, subSpecialtyOf: 'Medical Science' },
    { name: 'Pharmaceuticals', category: 'TECH', aptitude: 55, skillId: 57, subSpecialtyOf: 'Medical Science' },
    { name: 'Tesalnne / Vjesperan (Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
  ]
};

export const KRANE_FEMALE_ENCULTURED_SKILLS: EnculturedSkillSpec[] = [
  { name: 'Personal Weaponry', category: 'COM', aptitude: 60, skillId: 7, subSpecialtyOf: 'Weapon Science' },
  { name: 'All Theater Combat Tactics/Strategies', category: 'COM', aptitude: 50, skillId: 5, subSpecialtyOf: 'Personnel Combat Tactics' },
  { name: 'All Vehicle Combat Tactics/Strategies', category: 'COM', aptitude: 40, skillId: 6, subSpecialtyOf: 'Vehicle Combat Tactics' },
  { name: 'Explosives', category: 'COM', aptitude: 40, skillId: 7, subSpecialtyOf: 'Weapon Science' },
  { name: 'Grenades', category: 'COM', aptitude: 50, skillId: 7, subSpecialtyOf: 'Weapon Science' },
  { name: 'Projectile Weapons', category: 'COM', aptitude: 55, skillId: 7, subSpecialtyOf: 'Weapon Science' },
  { name: 'Concealment', category: 'NON-TECH', aptitude: 40, skillId: 14 },
  { name: 'Chemistry', category: 'SCI', aptitude: 45, skillId: 23 },
  { name: 'Logistics', category: 'SCI', aptitude: 70, skillId: 30 },
  { name: 'Mathematics', category: 'SCI', aptitude: 60, skillId: 31 },
  { name: 'Physics', category: 'SCI', aptitude: 75, skillId: 33 },
  { name: 'Negotiation', category: 'SOCIO-SCI', aptitude: 70, skillId: 39, subSpecialtyOf: 'Diplomacy' },
  { name: 'Law', category: 'SOCIO-SCI', aptitude: 50, skillId: 44 },
  { name: 'PES Science', category: 'SOCIO-SCI', aptitude: 70, skillId: 47, subSpecialtyOf: 'Psychology' },
  { name: 'Land Transport', category: 'TECH', aptitude: 75, skillId: 60, subSpecialtyOf: 'Transportation' },
  { name: 'Monduan (Southern Krane Native)', category: 'LANG', aptitude: 100, skillId: 8, subSpecialtyOf: 'Language' }
];
