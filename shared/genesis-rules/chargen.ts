import { createDiceRoller } from './dice.js';
import { inferDefaultAiDoctrine, normalizeAiDoctrine, normalizeControlMode } from './doctrines.js';
import {
  ARACNIAN_SUB_ROLL,
  ATTRIBUTE_BASES,
  BACKGROUND_SKILLS_TABLE_6,
  DAMAGE_POINTS_TABLE_5,
  ENCULTURED_SKILLS_TABLE_7,
  HEIGHT_TABLE_12,
  HEIGHT_VARIATION_TABLE_11,
  KRANE_FEMALE_ENCULTURED_SKILLS,
  LANGUAGES_TABLE_9,
  lookupTable1_8IgalCourseYears,
  MASS_TABLE_10,
  OCCUPATIONS_TABLE_14,
  RACE_CODE_MAP,
  RACES_TABLE_1,
  RACIAL_AVERAGES,
  SHEET_SKILLS_MANIFEST,
  STARTING_AGE_TABLE_13,
  computeRolledHeight,
  getInfluenceMod
} from './tables/chargenTables.js';
import { lookupTable2_2XenoFocusPct } from './tables/lifeTables.js';
import type {
  AiDoctrineId,
  AttributeBlock,
  CategoryExperience,
  CharacterRecord,
  CharacterSegmentRecord,
  ControlMode,
  EnculturedSkillSpec,
  MathAudit,
  PerformanceLedger,
  SheetSkillRecord,
  SkillCategory
} from './types.js';

export function createEmptyPerformanceLedger(): PerformanceLedger {
  return {
    ATTR: 0,
    COM: 0,
    LANG: 0,
    'NON-TECH': 0,
    SCI: 0,
    'SOCIO-SCI': 0,
    TECH: 0,
    XENO: 0
  };
}

export function createDefaultCategoryExperience(): CategoryExperience {
  return {
    COM: 1,
    LANG: 1,
    'NON-TECH': 1,
    SCI: 1,
    'SOCIO-SCI': 1,
    TECH: 1,
    XENO: 1
  };
}

export function getEnculturedSkills(raceKey: string, sex = 'Male'): EnculturedSkillSpec[] {
  const normKey = (raceKey || 'human').toLowerCase();
  if (normKey === 'krane') {
    const isFemale = (sex || '').toLowerCase() === 'female';
    if (isFemale) {
      return KRANE_FEMALE_ENCULTURED_SKILLS.map((s) => ({ ...s }));
    }
  }
  return (ENCULTURED_SKILLS_TABLE_7[normKey] || ENCULTURED_SKILLS_TABLE_7.human).map((s) => ({ ...s }));
}

export function computeSecondaryStatsFromAttributes(
  attrs: Partial<AttributeBlock> | undefined,
  raceKey = 'human'
): { aim: number; brawl: number; move: number } {
  const normKey = (raceKey || 'human').toLowerCase();
  const avg = RACIAL_AVERAGES[normKey] || RACIAL_AVERAGES.human;
  if (!attrs) {
    return { aim: avg.aim, brawl: avg.brawl, move: avg.move };
  }
  const ps = Number(attrs.ps ?? avg.ps ?? 50);
  const ag = Number(attrs.ag ?? avg.ag ?? 50);
  const co = Number(attrs.co ?? avg.co ?? 50);
  const pr = Number(attrs.pr ?? avg.pr ?? 50);
  const it = Number(attrs.it ?? 50);
  const mc = Number(attrs.mc ?? 50);

  return {
    aim: Math.round((ag + it + mc) / 3),
    brawl: Math.round((ps + ag + co + pr) / 4),
    move: Math.round((ps + ag + co) / 3)
  };
}

export function computeDamagePointsRecord(
  raceKey = 'human',
  coValue?: number
): Record<string, CharacterSegmentRecord> {
  const normKey = (raceKey || 'human').toLowerCase();
  const raceAvg = RACIAL_AVERAGES[normKey] || RACIAL_AVERAGES.human;
  const co = coValue !== undefined && Number.isFinite(Number(coValue)) ? Number(coValue) : raceAvg.co || 50;
  const quotient = raceAvg.co > 0 ? co / raceAvg.co : 1;
  const raceCode = RACE_CODE_MAP[normKey] || 'hu';

  const dmgObj: Record<string, CharacterSegmentRecord> = {};
  Object.entries(DAMAGE_POINTS_TABLE_5).forEach(([key, val]) => {
    const basePts = val[raceCode] ?? 0;
    const scaled = Math.round(basePts * quotient);
    dmgObj[key] = {
      name: val.name,
      base: basePts,
      current: scaled,
      max: scaled
    };
  });
  return dmgObj;
}

export function calculateSheetSkills(
  attributes: AttributeBlock | undefined,
  raceKey: string,
  sex = 'Male'
): SheetSkillRecord[] {
  if (!attributes) return [];

  const { ps = 50, ag = 50, co = 50, pr = 50, ws = 50, it = 50, mc = 50, in: inStat = 50 } = attributes;
  const attributeAverage = Math.round((ps + ag + co + pr + ws + it + mc + inStat) / 8);

  const encultured = getEnculturedSkills(raceKey, sex);
  const enculturedMap: Record<number, EnculturedSkillSpec> = {};
  encultured.forEach((e) => {
    if (e.skillId) {
      if (!enculturedMap[e.skillId] || enculturedMap[e.skillId].aptitude < e.aptitude) {
        enculturedMap[e.skillId] = e;
      }
    }
  });

  return SHEET_SKILLS_MANIFEST.map((skill) => {
    const encMatch = enculturedMap[skill.id];
    const isEncultured = Boolean(encMatch);
    const aptitude = isEncultured ? encMatch.aptitude : attributeAverage;
    const subSpecialty = encMatch?.subSpecialtyOf || (skill.hasSubSpecialties ? 'General' : null);

    return {
      id: skill.id,
      name: encMatch && encMatch.subSpecialtyOf ? `${skill.name}: ${encMatch.name}` : skill.name,
      baseName: skill.name,
      category: skill.category as SkillCategory | 'ADDITIONAL',
      area: skill.area,
      hasSubSpecialties: skill.hasSubSpecialties,
      subSpecialty,
      isEncultured,
      enculturedSkillName: encMatch?.name || null,
      aptitude,
      attributeAverage
    };
  });
}

export function hydrateCharacter<T extends Partial<CharacterRecord>>(raw: T): T & CharacterRecord {
  if (!raw) return raw as T & CharacterRecord;

  const char: Record<string, unknown> = { ...raw };
  const attrs = char.attributes as AttributeBlock | undefined;
  const raceKey = String(char.raceKey || 'human').toLowerCase();
  const sex = String(char.sex || 'Female');
  const sexField = sex.toLowerCase() === 'female' || sex.toLowerCase() === 'f' ? 'female' : 'male';

  const rawVitals = (char.vitals as Record<string, unknown> | undefined) || {};
  const controlMode = normalizeControlMode(char.controlMode ?? rawVitals.controlMode);
  const aiDoctrine = normalizeAiDoctrine(char.aiDoctrine ?? rawVitals.aiDoctrine, char);
  const rawPersona = char.aiPersona ?? rawVitals.aiPersona;
  const aiPersona = typeof rawPersona === 'string' ? rawPersona : '';

  char.controlMode = controlMode;
  char.aiDoctrine = aiDoctrine;
  char.aiPersona = aiPersona;

  const resolvedImage = (char.imageUrl as string) || (char.aiPortrait as string) || '';
  if (resolvedImage) {
    char.imageUrl = (char.imageUrl as string) || resolvedImage;
    char.aiPortrait = (char.aiPortrait as string) || resolvedImage;
  }

  const parseNumericMetric = (val: unknown, fallback: number): number => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const cleaned = parseFloat(val.replace(/[^0-9.-]+/g, ''));
      if (Number.isFinite(cleaned)) return cleaned;
    }
    return fallback;
  };

  const defaultHeight = (HEIGHT_TABLE_12[raceKey] || HEIGHT_TABLE_12.human)[sexField];
  const defaultMass = (MASS_TABLE_10[raceKey] || MASS_TABLE_10.human)[sexField];
  const defaultAge = (STARTING_AGE_TABLE_13[raceKey] || STARTING_AGE_TABLE_13.human).typical;

  const occupationName = String(
    rawVitals.occupationName ||
      rawVitals.occupation ||
      char.occupationName ||
      char.occupation ||
      'Spacer'
  );

  const matchedOcc = OCCUPATIONS_TABLE_14.find(
    (o) => o.id === rawVitals.occupationId || o.name.toLowerCase() === occupationName.toLowerCase()
  );

  const normalizedWealth =
    rawVitals.wealth !== undefined && rawVitals.wealth !== null && rawVitals.wealth !== ''
      ? parseNumericMetric(rawVitals.wealth, 0)
      : char.wealth !== undefined && char.wealth !== null && char.wealth !== ''
        ? parseNumericMetric(char.wealth, 0)
        : 0;

  char.vitals = {
    ...rawVitals,
    occupationName,
    ...(rawVitals.occupationId || matchedOcc?.id
      ? { occupationId: (rawVitals.occupationId as string) || matchedOcc?.id }
      : {}),
    age: parseNumericMetric(rawVitals.age ?? char.age, defaultAge),
    height: parseNumericMetric(rawVitals.height ?? char.height, defaultHeight),
    mass: parseNumericMetric(rawVitals.mass ?? rawVitals.weight ?? char.mass ?? char.weight, defaultMass),
    wealth: normalizedWealth,
    controlMode,
    aiDoctrine,
    aiPersona,
    performancePoints: {
      ...createEmptyPerformanceLedger(),
      ...((rawVitals.performancePoints as Partial<PerformanceLedger>) || {})
    },
    categoryExperience: {
      ...createDefaultCategoryExperience(),
      ...((rawVitals.categoryExperience as Partial<CategoryExperience>) || {})
    }
  };

  const existingSec = char.secondaryStats as Partial<{ aim: number; brawl: number; move: number }> | undefined;
  if (!existingSec || existingSec.aim === undefined || existingSec.brawl === undefined || existingSec.move === undefined) {
    const computedSec = computeSecondaryStatsFromAttributes(attrs, raceKey);
    char.secondaryStats = {
      ...computedSec,
      ...(existingSec || {})
    };
  }

  const existingDmg = char.damagePoints as Record<string, CharacterSegmentRecord> | undefined;
  if (!existingDmg || Object.keys(existingDmg).length === 0) {
    char.damagePoints = computeDamagePointsRecord(raceKey, attrs?.co);
  }

  if (!char.bgSkills || Object.keys(char.bgSkills as Record<string, unknown>).length === 0) {
    char.bgSkills = BACKGROUND_SKILLS_TABLE_6[raceKey] || BACKGROUND_SKILLS_TABLE_6.human;
  }

  if (!char.enculturedSkills || !Array.isArray(char.enculturedSkills) || char.enculturedSkills.length === 0) {
    char.enculturedSkills = getEnculturedSkills(raceKey, sex);
  }

  if (!char.sheetSkills || !Array.isArray(char.sheetSkills) || char.sheetSkills.length === 0) {
    if (attrs) {
      char.sheetSkills = calculateSheetSkills(attrs, raceKey, sex);
    }
  }

  return char as T & CharacterRecord;
}

export interface ChargenCreateInput {
  id?: string;
  name?: string;
  mode?: 'rolled' | 'racial_average';
  raceKey?: string;
  sex?: string;
  occupationId?: string;
  controlMode?: ControlMode;
  aiDoctrine?: AiDoctrineId;
  aiPersona?: string;
  yearsAtIgal?: number;
  igalSkillIds?: number[];
  checkXenoDiscipline?: boolean;
  extraLanguageName?: string;
  manualRolls?: number[];
  rngSeed?: string;
}

export interface ChargenCreateResult {
  character: CharacterRecord;
  igalSummary: {
    budgetYears: number;
    yearsSpent: number;
    yearsRemaining: number;
    coursesTaken: Array<{ skillId: number; skillName: string; category: SkillCategory; durationYears: number; aptitudeAfter: number; wasUpgrade: boolean }>;
  };
  xenoSummary: {
    checked: boolean;
    hasDiscipline: boolean;
    roll3d10?: number;
    powerPoints: number;
    focusPct: number;
  };
  mathAudit: MathAudit;
}

/**
 * Deterministic 100% Caudex Regulum Character Generator (`theEngine` & MCP `chargen_create_character`).
 * Supports rolled or Table #1.3 racial average mode, Table #1.4 Appearance/Influence, Secondary Stats,
 * CO-scaled Table #1.5 Damage Record, Encultured Skills, 3-year IGAL schooling (Table #1.8), and Dits.
 */
export function chargenCreateCharacter(input: ChargenCreateInput = {}): ChargenCreateResult {
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  const mode = input.mode ?? 'rolled';
  const tablesConsulted: string[] = [
    'Table #1.1 Races',
    'Table #1.2 Attribute Bases',
    'Table #1.3 Racial Averages',
    'Table #1.4 Influence & Appearance',
    'Table #1.5 Damage Points',
    'Table #1.6 Background Skills',
    'Table #1.7 Encultured Skills',
    'Table #1.8 IGAL Courses',
    'Table #1.12 Height & #1.10 Mass',
    'Table #1.13 Starting Age',
    'Table #1.14 Occupations & Starting Wealth'
  ];
  const formulas: string[] = [];
  const modifiers: Array<{ label: string; value: number | string }> = [];

  // 1. Resolve Race (explicit key or Table #1.1 1:100sd)
  let raceKey = input.raceKey?.toLowerCase().trim() || '';
  if (!raceKey) {
    const rRoll = roller.rollD100('Table #1.1 Race');
    const row = RACES_TABLE_1.find((r) => rRoll >= r.min && rRoll <= r.max) ?? RACES_TABLE_1[6];
    raceKey = row.key;
    if ('hasSubRoll' in row && row.hasSubRoll) {
      const subRoll = roller.rollD100('Aracnian Sub-Species');
      const sub = ARACNIAN_SUB_ROLL.find((s) => subRoll >= s.min && subRoll <= s.max) ?? ARACNIAN_SUB_ROLL[0];
      raceKey = sub.key;
    }
  } else if (raceKey === 'aracnian') {
    raceKey = 'aracnian_blue';
  }
  const attrBase = ATTRIBUTE_BASES[raceKey] || ATTRIBUTE_BASES.human;
  const raceAvg = RACIAL_AVERAGES[raceKey] || RACIAL_AVERAGES.human;

  // 2. Sex & Occupation
  const sex = input.sex || (roller.rollDie(2, 'Sex 1:2') === 1 ? 'Female' : 'Male');
  const sexField = sex.toLowerCase() === 'female' ? 'female' : 'male';
  const occEntry =
    OCCUPATIONS_TABLE_14.find((o) => o.id === input.occupationId || o.name.toLowerCase() === String(input.occupationId || '').toLowerCase()) ||
    OCCUPATIONS_TABLE_14[(roller.rollDie(OCCUPATIONS_TABLE_14.length, 'Occupation Select') - 1) % OCCUPATIONS_TABLE_14.length];

  // 3. Attributes (Table #1.2 + varianceDice:10sd, or Table #1.3 racial averages)
  let ps: number;
  let ag: number;
  let co: number;
  let pr: number;
  let ws: number;
  let it: number;
  let mc: number;
  let baseIn: number;
  let appearance: number;

  if (mode === 'racial_average') {
    ps = raceAvg.ps;
    ag = raceAvg.ag;
    co = raceAvg.co;
    pr = raceAvg.pr;
    ws = 50;
    it = 50;
    mc = 50;
    baseIn = 50;
    appearance = 50;
    formulas.push(`Racial Average Mode: Table #1.3 (${attrBase.name}) PS=${ps}, AG=${ag}, CO=${co}, PR=${pr}`);
  } else {
    const rollPhysical = (base: number, stat: string) => {
      if (attrBase.varianceDice <= 0) return base;
      const d = roller.rollDice(attrBase.varianceDice, 10, stat);
      return base + d.sum;
    };
    ps = rollPhysical(attrBase.ps, 'PS');
    ag = rollPhysical(attrBase.ag, 'AG');
    co = rollPhysical(attrBase.co, 'CO');
    pr = rollPhysical(attrBase.pr, 'PR');
    ws = 25 + roller.rollDice(5, 10, 'WS').sum;
    it = 25 + roller.rollDice(5, 10, 'IT').sum;
    mc = 25 + roller.rollDice(5, 10, 'MC').sum;
    baseIn = 25 + roller.rollDice(5, 10, 'IN base').sum;
    appearance = roller.rollD100('Table #1.4 Appearance');
    formulas.push(
      `Physical Stats: Base + ${attrBase.varianceDice}:10sd -> PS=${ps}, AG=${ag}, CO=${co}, PR=${pr}`
    );
  }

  const appearanceInfo = getInfluenceMod(appearance);
  const inStat = Math.max(1, baseIn + appearanceInfo.mod);
  modifiers.push({ label: `Appearance (${appearance} -> ${appearanceInfo.desc})`, value: appearanceInfo.mod });

  const attributes: AttributeBlock = {
    ps,
    ag,
    co,
    pr,
    ws,
    it,
    mc,
    in: inStat,
    baseIn,
    appearance
  };

  // 4. Secondary Attributes & CO-Scaled Damage Record
  const secondaryStats = computeSecondaryStatsFromAttributes(attributes, raceKey);
  const damagePoints = computeDamagePointsRecord(raceKey, co);
  formulas.push(
    `Secondary Stats: AIM=round((${ag}+${it}+${mc})/3)=${secondaryStats.aim}, BRAWL=round((${ps}+${ag}+${co}+${pr})/4)=${secondaryStats.brawl}, MOVE=round((${ps}+${ag}+${co})/3)=${secondaryStats.move}`
  );

  // 5. Starting Age, Height, Mass, Starting Wealth
  const ageSpec = STARTING_AGE_TABLE_13[raceKey] || STARTING_AGE_TABLE_13.human;
  const age =
    mode === 'racial_average'
      ? ageSpec.typical
      : ageSpec.base + roller.rollDice(ageSpec.dice, ageSpec.sides, 'Starting Age').sum;
  const heightSpec = (HEIGHT_VARIATION_TABLE_11[raceKey] || HEIGHT_VARIATION_TABLE_11.human)[sexField];
  let height: number;
  if (mode === 'racial_average') {
    height = heightSpec.avg;
  } else {
    const heightRoll = roller.rollD10('Height 1:10sd');
    height = computeRolledHeight(raceKey, sexField, heightRoll);
    formulas.push(
      `Height (Table #1.11): ${heightSpec.base.toFixed(2)} + (${heightRoll} * ${heightSpec.step.toFixed(2)}) = ${height.toFixed(2)} m`
    );
  }
  const mass = (MASS_TABLE_10[raceKey] || MASS_TABLE_10.human)[sexField];
  const wealthRoll = mode === 'racial_average' ? 2 : Math.max(1, Math.round(roller.rollD1000('Wealth 1:1000sd') / 250));
  const wealth = occEntry.mult * wealthRoll;
  formulas.push(`Starting Wealth: Occ(${occEntry.name}, mult ${occEntry.mult}) * factor ${wealthRoll} = ${wealth} Đ`);

  // 6. Base Sheet Skills + 3 Years Free IGAL Schooling (Table #1.8)
  const sheetSkills = calculateSheetSkills(attributes, raceKey, sex);
  const attrAvg = Math.round((ps + ag + co + pr + ws + it + mc + inStat) / 8);

  const budgetYears = Math.min(3, Math.max(0, Number(input.yearsAtIgal ?? 3)));
  let remainingYears = budgetYears;
  const requestedIds =
    Array.isArray(input.igalSkillIds) && input.igalSkillIds.length > 0
      ? input.igalSkillIds
      : [...occEntry.focusSkillIds, 19, 53, 57, 39];

  const coursesTaken: ChargenCreateResult['igalSummary']['coursesTaken'] = [];
  for (const sid of requestedIds) {
    const sk = sheetSkills.find((s) => s.id === sid);
    if (!sk || sk.category === 'ADDITIONAL') continue;
    const duration = lookupTable1_8IgalCourseYears(it, sk.category);
    if (remainingYears + 1e-6 < duration) continue;
    remainingYears = Number((remainingYears - duration).toFixed(2));

    const alreadyTaken = coursesTaken.some((c) => c.skillId === sid) || sk.isEncultured;
    if (alreadyTaken) {
      const bonus = roller.rollD10(`IGAL Upgrade ${sk.name}`);
      sk.aptitude = Math.min(100, sk.aptitude + bonus);
      coursesTaken.push({
        skillId: sk.id,
        skillName: sk.name,
        category: sk.category,
        durationYears: duration,
        aptitudeAfter: sk.aptitude,
        wasUpgrade: true
      });
    } else {
      const r100 = roller.rollD100(`IGAL Course ${sk.name}`);
      sk.aptitude = Math.min(100, Math.round((attrAvg + r100) / 3));
      coursesTaken.push({
        skillId: sk.id,
        skillName: sk.name,
        category: sk.category,
        durationYears: duration,
        aptitudeAfter: sk.aptitude,
        wasUpgrade: false
      });
    }
  }
  formulas.push(
    `IGAL Schooling: ${budgetYears}y budget, ${(budgetYears - remainingYears).toFixed(2)}y used across ${coursesTaken.length} course(s)`
  );

  // Optional Extra Language (Table #1.9)
  if (input.extraLanguageName) {
    const langEntry =
      LANGUAGES_TABLE_9.find((l) => l.name.toLowerCase().includes(input.extraLanguageName!.toLowerCase())) ||
      { name: input.extraLanguageName, simplicity: 50, motherRace: 'None' };
    const lRoll = roller.rollD100(`Language ${langEntry.name}`);
    const langMod = langEntry.motherRace.toLowerCase().includes(raceKey.split('_')[0]) ? 20 : 0;
    const langApt = Math.min(99, Math.round((it + lRoll + Math.min(100, langEntry.simplicity + langMod)) / 3));
    const slot = sheetSkills.find((s) => s.id >= 9 && s.id <= 13 && s.name.startsWith('Language '));
    if (slot) {
      slot.name = `Language: ${langEntry.name}`;
      slot.aptitude = langApt;
    }
    tablesConsulted.push('Table #1.9 Languages');
  }

  // 7. Optional Xeno-Discipline Unlock Check (3:10sd <= MC threshold or <= 15 on 3:10sd)
  let xenoSummary: ChargenCreateResult['xenoSummary'] = {
    checked: false,
    hasDiscipline: false,
    powerPoints: 0,
    focusPct: 0
  };
  if (input.checkXenoDiscipline) {
    const d3 = roller.rollDice(3, 10, 'Xeno-Discipline Potential (3:10sd)');
    const unlocked = d3.sum <= Math.max(12, Math.round(mc / 5));
    const focusPct = unlocked ? lookupTable2_2XenoFocusPct(1) : 0;
    const powerPoints = unlocked ? Math.round((attrAvg + roller.rollD100('Xeno Aptitude')) / 3) + 1 : 0;
    xenoSummary = {
      checked: true,
      hasDiscipline: unlocked,
      roll3d10: d3.sum,
      powerPoints,
      focusPct
    };
    tablesConsulted.push('Table #1.10 Xeno-Discipline Focus');
  }

  const controlMode: ControlMode = input.controlMode ? normalizeControlMode(input.controlMode) : 'pc';
  const aiDoctrine = normalizeAiDoctrine(input.aiDoctrine, occEntry.name);
  const aiPersona =
    input.aiPersona ||
    (controlMode === 'aiPC'
      ? `${attrBase.name} ${occEntry.name} operating under ${aiDoctrine} tactical doctrine.`
      : '');

  const generatedName = input.name?.trim() || `${attrBase.name.split(' ')[0]} ${occEntry.name.split(' ')[0]}`;

  const character = hydrateCharacter({
    id: input.id || `char-${raceKey}-${occEntry.id}`,
    name: generatedName,
    sex,
    raceKey,
    raceName: attrBase.name,
    occupationName: occEntry.name,
    controlMode,
    aiDoctrine,
    aiPersona,
    npcType: mode === 'racial_average' ? 'type1_static' : 'type2_dynamic',
    attributes,
    appearance,
    appearanceInfo,
    secondaryStats,
    damagePoints,
    bgSkills: BACKGROUND_SKILLS_TABLE_6[raceKey] || BACKGROUND_SKILLS_TABLE_6.human,
    enculturedSkills: getEnculturedSkills(raceKey, sex),
    sheetSkills,
    vitals: {
      occupationId: occEntry.id,
      occupationName: occEntry.name,
      age,
      height,
      mass,
      massKg: mass,
      wealth,
      controlMode,
      aiDoctrine,
      aiPersona,
      performancePoints: createEmptyPerformanceLedger(),
      categoryExperience: createDefaultCategoryExperience(),
      ...(xenoSummary.hasDiscipline
        ? {
            xenoPowerPoints: {
              current: xenoSummary.powerPoints,
              max: xenoSummary.powerPoints,
              focusPct: xenoSummary.focusPct
            }
          }
        : {})
    }
  });

  return {
    character,
    igalSummary: {
      budgetYears,
      yearsSpent: Number((budgetYears - remainingYears).toFixed(2)),
      yearsRemaining: remainingYears,
      coursesTaken
    },
    xenoSummary,
    mathAudit: roller.buildMathAudit({
      tablesConsulted,
      modifiers,
      formulas,
      effectiveTarget: null
    })
  };
}
