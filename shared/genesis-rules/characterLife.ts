import { createDiceRoller } from './dice.js';
import {
  computeSecondaryStatsFromAttributes,
  createDefaultCategoryExperience,
  createEmptyPerformanceLedger,
  hydrateCharacter
} from './chargen.js';
import { sumCarriedEquipmentMassKg } from './equipment.js';
import { MASS_TABLE_10, RACIAL_AVERAGES, STARTING_AGE_TABLE_13 } from './tables/chargenTables.js';
import {
  AGING_BRACKET_ATTRIBUTE_DELTAS,
  lookupTable2_1RawValue,
  lookupTable2_1SkillTargetPct,
  lookupTable2_2XenoFocusPct,
  lookupTable2_6TimeDivisor,
  lookupTable2_7GravityMods,
  lookupTable2_9EncumbranceEnduranceHours,
  lookupTable2_10Heat,
  lookupTable2_10PlusCold,
  RACIAL_AGE_VARIANCE_TABLE_2_8,
  SPECIES_XENO_LIFE_TRAITS,
  TABLE_2_10_PLUS_COLD_ROWS,
  TABLE_2_11_PLUS_COLD_MODIFIERS,
  type AgeBracketName,
  type Table2_10PlusColdResult
} from './tables/lifeTables.js';
import {
  ATTRIBUTE_RECOVERY_PCT_PER_DAY,
  DAMAGE_TYPE_HEALING_MODIFIERS,
  describeDamagePercentage,
  ENVIRONMENT_HEALING_MODIFIERS,
  lookupTable3_25HealingTime,
  PHARMACEUTICALS,
  RACIAL_HEALING_MODIFIERS_TABLE_3_25_1,
  TREATMENT_TIER_HEALING_MODIFIERS,
  type DamageTypeId,
  type HealingEnvironmentTier,
  type MedicalTreatmentTier,
  type PharmaceuticalId
} from './tables/medicalTables.js';
import type {
  AttributeBlock,
  CharacterRecord,
  MathAudit,
  PerformanceCategory,
  PerformanceLedger,
  SkillCategory
} from './types.js';

// ============================================================================
// SHARED SPECIES & CHARACTER METRIC HELPERS
// ============================================================================

export function resolveSpeciesKey(raceKeyOrLabel = 'human'): string {
  const raw = String(raceKeyOrLabel || 'human').toLowerCase().trim();
  if (SPECIES_XENO_LIFE_TRAITS[raw]) return raw;
  if (raw.includes('blue') && raw.includes('aracnian')) return 'aracnian_blue';
  if (raw.includes('green') && raw.includes('aracnian')) return 'aracnian_green';
  if (raw.includes('brown') && raw.includes('aracnian')) return 'aracnian_brown';
  if (raw.includes('aracnian')) return 'aracnian_blue';
  if (raw.includes('vjesper')) return 'vjespere';
  if (raw.includes('low') && raw.includes('kaa')) return 'lowkaa';
  if (raw.includes('eebek') || raw.includes('eebeck')) return 'eebek';
  if (raw.includes('sooaacoli') || raw.includes('sooacoli')) return 'sooaacoli';
  const compact = raw.replace(/[\s_-]+/g, '');
  if (SPECIES_XENO_LIFE_TRAITS[compact]) return compact;
  return 'human';
}

export function getCanonicalSpeciesDisplayLabel(raceKey: string): string {
  const map: Record<string, string> = {
    human: 'Human',
    lowkaa: 'Low Kaa',
    eebek: 'Eebek',
    aracnian: 'Blue Aracnian',
    aracnian_blue: 'Blue Aracnian',
    aracnian_green: 'Green Aracnian',
    aracnian_brown: 'Brown Aracnian',
    vjespere: 'Vjesperé',
    krane: 'Krane',
    faborian: 'Faborian',
    fenbin: 'Fenbin',
    gliff: 'Gliff',
    mahendoshi: 'Mahendoshi',
    sooaacoli: 'Sooaacoli',
    tanaian: 'Tanaian',
    tsoegorthin: 'Tsoegorthin'
  };
  return map[resolveSpeciesKey(raceKey)] || 'Human';
}

export function getCharacterAgeInfo(char: Partial<CharacterRecord>) {
  const raceKey = resolveSpeciesKey((char?.raceKey || char?.race || 'human') as string);
  const speciesLabel = getCanonicalSpeciesDisplayLabel(raceKey);
  const ageTable = RACIAL_AGE_VARIANCE_TABLE_2_8[raceKey] || RACIAL_AGE_VARIANCE_TABLE_2_8.human;
  const startingInfo = STARTING_AGE_TABLE_13[raceKey] || STARTING_AGE_TABLE_13.human;
  const age = Number(char?.vitals?.age ?? (char as { age?: number })?.age ?? startingInfo?.typical ?? 20);

  let bracket: AgeBracketName = 'Adult';
  if (ageTable.lifespan === null) {
    bracket = ageTable.child === null ? 'Timeless / Ageless' : 'Mature';
  } else if (typeof ageTable.child === 'number' && age <= ageTable.child) {
    bracket = 'Child';
  } else if (typeof ageTable.youth === 'number' && age < (ageTable.adult ?? Infinity)) {
    bracket = 'Youth';
  } else if (typeof ageTable.middle === 'number' && age < ageTable.middle) {
    bracket = 'Adult';
  } else if (typeof ageTable.old === 'number' && age < ageTable.old) {
    bracket = 'Middle-Aged';
  } else if (typeof ageTable.venerable === 'number' && age < ageTable.venerable) {
    bracket = 'Old';
  } else if (ageTable.venerable !== null && age >= ageTable.venerable) {
    bracket = 'Venerable';
  } else if (ageTable.lifespan && age >= ageTable.lifespan * 0.65) {
    bracket = 'Elder';
  }

  const percentOfLifespan = ageTable.lifespan
    ? Math.min(100, Math.round((age / ageTable.lifespan) * 100))
    : null;

  let ageDescriptor = `${age}-year-old ${bracket.toLowerCase()}`;
  if (bracket === 'Youth' || bracket === 'Child') {
    ageDescriptor = `young ${age}-year-old (${bracket})`;
  } else if (bracket === 'Middle-Aged') {
    ageDescriptor = `seasoned ${age}-year-old middle-aged veteran`;
  } else if (bracket === 'Old' || bracket === 'Venerable' || bracket === 'Elder') {
    ageDescriptor = `aged ${age}-year-old ${bracket.toLowerCase()} operative`;
  } else if (bracket === 'Timeless / Ageless') {
    ageDescriptor = `${age}-year-old entity`;
  }

  return {
    age,
    raceKey,
    speciesLabel,
    bracket,
    lifespan: ageTable.lifespan,
    percentOfLifespan,
    ageDescriptor
  };
}

export function getCharacterMetrics(rawChar: Partial<CharacterRecord>, loadout: { armorId?: string } = {}) {
  const char = hydrateCharacter(rawChar || {});
  const attrs = char.attributes;
  const sec = char.secondaryStats;
  const ageInfo = getCharacterAgeInfo(char);
  const avg = RACIAL_AVERAGES[ageInfo.raceKey] || RACIAL_AVERAGES.human;
  const xeno = SPECIES_XENO_LIFE_TRAITS[ageInfo.raceKey] || SPECIES_XENO_LIFE_TRAITS.human;
  const massTable = MASS_TABLE_10[ageInfo.raceKey] || MASS_TABLE_10.human;
  const isFemale = String(char.sex || 'Male').toLowerCase() === 'female';
  const bodyMassKg = Number(char.vitals?.massKg ?? char.vitals?.mass ?? (isFemale ? massTable.female : massTable.male));

  const armorId = loadout.armorId || char.defaultArmorId || char.vitals?.equippedArmorId || 'none';
  const armorNames: Record<string, string> = {
    none: 'Unarmoured / Street Clothes',
    vacSuit: 'Standard VAC Suit',
    armoredVest: 'Ballistic / Ablative Vest',
    prismSuit: 'Reflective Prism Suit',
    livingArmor: 'Bio-Engineered Living Armour'
  };

  const stats = {
    PS: Number(attrs?.ps ?? avg.ps ?? 50),
    AG: Number(attrs?.ag ?? avg.ag ?? 50),
    CO: Number(attrs?.co ?? avg.co ?? 50),
    PR: Number(attrs?.pr ?? avg.pr ?? 50),
    WS: Number(attrs?.ws ?? 50),
    IT: Number(attrs?.it ?? 50),
    MC: Number(attrs?.mc ?? 50),
    IN: Number(attrs?.in ?? 50),
    AIM: Number(sec?.aim ?? avg.aim ?? 50),
    BRAWL: Number(sec?.brawl ?? avg.brawl ?? 50),
    MOVE: Number(sec?.move ?? avg.move ?? 50)
  };

  return {
    id: char.characterId || char.id || 'operative',
    name: char.name || 'Unnamed Operative',
    occupation: char.occupationName || char.vitals?.occupationName || 'Operative',
    sex: char.sex || 'Other',
    armorId,
    armorName: armorNames[armorId] || 'Standard Gear',
    bodyMassKg,
    stats,
    xeno,
    sheetSkills: Array.isArray(char.sheetSkills) ? char.sheetSkills : [],
    ...ageInfo
  };
}

// Re-export canonical table lookups used directly by CharacterLife.jsx
export {
  RACIAL_AGE_VARIANCE_TABLE_2_8,
  SPECIES_XENO_LIFE_TRAITS,
  lookupTable2_1RawValue,
  lookupTable2_1SkillTargetPct,
  lookupTable2_2XenoFocusPct,
  lookupTable2_6TimeDivisor,
  lookupTable2_7GravityMods,
  lookupTable2_9EncumbranceEnduranceHours,
  lookupTable2_10Heat,
  lookupTable2_10PlusCold,
  TABLE_2_10_PLUS_COLD_ROWS,
  TABLE_2_11_PLUS_COLD_MODIFIERS
};

export function calcEncumbranceEfficiency(params: {
  ps?: number;
  move?: number;
  loadKg?: number;
  durationHours?: number;
}) {
  const safePs = Math.max(1, Number(params.ps) || 50);
  const safeMove = Math.max(1, Number(params.move) || 50);
  const safeLoad = Math.max(0, Number(params.loadKg) || 0);
  const safeHours = Math.max(0.25, Number(params.durationHours) || 1);

  const ratedLoadKg = Math.max(5, Math.round(safePs * 0.5));
  const enduranceHours = lookupTable2_9EncumbranceEnduranceHours(safeMove, Math.max(1, safeLoad));

  const overWeight = safeLoad > ratedLoadKg;
  const heavyOverWeight = safeLoad > ratedLoadKg * 2;
  const overTime = safeHours > enduranceHours;
  const heavyOverTime = safeHours > enduranceHours * 2;

  let efficiencyPct = 100;
  if (heavyOverWeight && heavyOverTime) {
    efficiencyPct = 15;
  } else if (overWeight && overTime) {
    efficiencyPct = 25;
  } else if (overWeight || overTime) {
    efficiencyPct = 50;
  }
  const efficiencyMultiplier = Number((efficiencyPct / 100).toFixed(4));

  const baseSpeedKmh = Number((2.5 + safeMove * 0.04).toFixed(1));
  const effectiveSpeedKmh = Number((baseSpeedKmh * efficiencyMultiplier).toFixed(2));
  const distanceKm = Number((effectiveSpeedKmh * safeHours).toFixed(1));

  return {
    ratedLoadKg,
    enduranceHours,
    efficiencyMultiplier,
    efficiencyPct,
    baseSpeedKmh,
    effectiveSpeedKmh,
    distanceKm,
    overWeight,
    overTime
  };
}

export function calcPerceivedHeatTempC(
  params: {
    airTempC?: number;
    humidityPct?: number;
    windKmh?: number;
    loadKg?: number;
    shade?: string;
    cooling?: string;
    underStress?: boolean;
    clothingMode?: string;
  } = {},
  charMetrics: ReturnType<typeof getCharacterMetrics>,
  armorIdOverride: string | null = null
) {
  const airTempC = Number(params.airTempC ?? 35);
  const humidityPct = Number(params.humidityPct ?? 60);
  const windKmh = Math.max(0, Number(params.windKmh ?? 0));
  const loadKg = Math.max(0, Number(params.loadKg ?? 10));
  const shade = params.shade || 'none';
  const cooling = params.cooling || 'none';
  const underStress = Boolean(params.underStress);
  const clothingMode = params.clothingMode || 'suit_auto';

  const offsetC = charMetrics?.xeno?.heatBaseOffsetC ?? 20;
  const activeArmorId =
    clothingMode === 'suit_auto' ? armorIdOverride || charMetrics?.armorId || 'none' : clothingMode;

  let attireModC = 0;
  let attireLabel = 'Light Clothing';
  if (activeArmorId === 'vacSuit') {
    attireModC = -50;
    attireLabel = 'VAC Suit (-50°C thermal seal)';
  } else if (activeArmorId === 'chilSuit') {
    attireModC = -25;
    attireLabel = 'CHIL Suit (-25°C cooling)';
  } else if (activeArmorId === 'armoredVest' || activeArmorId === 'prismSuit' || activeArmorId === 'livingArmor') {
    attireModC = 15;
    attireLabel = `${activeArmorId} Armor (+15°C heat trap)`;
  } else if (activeArmorId === 'heavy_clothing') {
    attireModC = 10;
    attireLabel = 'Heavy Clothing (+10°C)';
  } else if (activeArmorId === 'moderate_clothing') {
    attireModC = 2.5;
    attireLabel = 'Moderate Clothing (+2.5°C)';
  } else {
    attireModC = -5;
    attireLabel = 'Light Clothing (-5°C)';
  }

  const basePerceivedC = airTempC + 0.5 * humidityPct - offsetC;
  const stressModC = underStress ? 10 : 0;
  const psThresholdKg = Math.max(1, (charMetrics?.stats?.PS ?? 50) / 5);
  const massModC = Math.floor(loadKg / psThresholdKg) * 5;
  const windModC = -Math.floor(windKmh / 10) * 5;
  const shadeModC = shade === 'deep' ? -10 : shade === 'light' ? -5 : 0;
  const coolingModC = cooling === 'alcohol' ? -5 : cooling === 'water' ? -2.5 : 0;

  const perceivedTempC = Number(
    (basePerceivedC + attireModC + stressModC + massModC + windModC + shadeModC + coolingModC).toFixed(1)
  );

  return {
    perceivedTempC,
    basePerceivedC: Number(basePerceivedC.toFixed(1)),
    attireModC,
    attireLabel,
    stressModC,
    massModC,
    windModC,
    shadeModC,
    coolingModC
  };
}

/**
 * Regulum+ (Non-Canonical v5 Expansion) Table #2.11+ - Daily Cold Exposure perceived temp (°C).
 */
export function calcPerceivedColdTempC(
  params: {
    airTempC?: number;
    windKmh?: number;
    shelter?: string;
    clothingMode?: string;
    wet?: boolean;
    motionless?: boolean;
  } = {},
  charMetrics: ReturnType<typeof getCharacterMetrics>,
  armorIdOverride: string | null = null
) {
  const airTempC = Number(params.airTempC ?? -20);
  const windKmh = Math.max(0, Number(params.windKmh ?? 25));
  const windChillC = Math.round(airTempC - windKmh * 0.45);
  const clothingMode = params.clothingMode || 'suit_auto';
  const activeArmorId =
    clothingMode === 'suit_auto' ? armorIdOverride || charMetrics?.armorId || 'none' : clothingMode;

  let attireModC = 0;
  let attireLabel = 'Standard / Light Clothing (+0°C)';
  const isSealedVacSuit = activeArmorId === 'vacSuit';
  if (isSealedVacSuit) {
    attireModC = 45;
    attireLabel = 'VAC Suit (+45°C thermal seal)';
  } else if (activeArmorId === 'livingArmor') {
    attireModC = 25;
    attireLabel = 'Living Armor / Arctic Suit (+25°C)';
  } else if (activeArmorId === 'heavy_cold_clothing') {
    attireModC = 15;
    attireLabel = 'Heavy Cold-Weather Clothing (+15°C)';
  } else if (
    activeArmorId === 'armoredVest' ||
    activeArmorId === 'prismSuit' ||
    activeArmorId === 'moderate_clothing'
  ) {
    attireModC = 10;
    attireLabel = 'Layered / Armored Thermal (+10°C)';
  }

  const shelterModC =
    params.shelter === 'heated' ? 30 : params.shelter === 'windbreak' ? 10 : 0;
  const wetModC = params.wet ? -10 : 0;
  const motionlessModC = params.motionless ? -5 : 0;
  const speciesColdBonus = charMetrics?.xeno?.coldToleranceBonus ?? 0;

  const perceivedTempC = Number(
    (windChillC + attireModC + shelterModC + wetModC + motionlessModC + speciesColdBonus).toFixed(1)
  );

  return {
    perceivedTempC,
    windChillC,
    speciesColdBonus,
    attireModC,
    attireLabel,
    shelterModC,
    wetModC,
    motionlessModC,
    isSealedVacSuit
  };
}

// ============================================================================
// PHASE 1 DETERMINISTIC CHARACTER LIFE MCP CORE FUNCTIONS
// ============================================================================

export function computeSegmentAbilityPct(
  char: CharacterRecord,
  segmentKey?: string
): { ap: number; remainingDp: number; undamagedDp: number; segmentKey: string | null } {
  if (!segmentKey || !char.damagePoints) {
    return { ap: 1, remainingDp: 0, undamagedDp: 0, segmentKey: null };
  }
  const seg = char.damagePoints[segmentKey];
  if (!seg || seg.max <= 0) {
    return { ap: 1, remainingDp: 0, undamagedDp: 0, segmentKey };
  }
  const remainingDp = Math.max(0, Number(seg.current));
  const undamagedDp = Math.max(1, Number(seg.max));
  const ap = Math.max(0, Math.min(1, Number((remainingDp / undamagedDp).toFixed(4))));
  return { ap, remainingDp, undamagedDp, segmentKey };
}

function recordPerformanceTickInCharacter(char: CharacterRecord, category: PerformanceCategory, ticks = 1): CharacterRecord {
  const next = hydrateCharacter(char);
  const ledger = {
    ...createEmptyPerformanceLedger(),
    ...(next.vitals?.performancePoints || {})
  };
  ledger[category] = (ledger[category] || 0) + ticks;
  return {
    ...next,
    vitals: {
      ...(next.vitals || {}),
      performancePoints: ledger
    }
  };
}

export type AttributeStatKey = 'PS' | 'AG' | 'CO' | 'PR' | 'WS' | 'IT' | 'MC' | 'IN' | 'AIM' | 'BRAWL' | 'MOVE';

function readStatFromCharacter(char: CharacterRecord, stat: AttributeStatKey): number {
  const metrics = getCharacterMetrics(char);
  return metrics.stats[stat];
}

export interface AttributeCheckInput {
  mode: 'environmental' | 'opposed';
  attribute: AttributeStatKey;
  character: CharacterRecord;
  opponent?: CharacterRecord;
  opponentAttribute?: AttributeStatKey;
  efficiencyMultiplier?: number;
  segmentKey?: string;
  opponentSegmentKey?: string;
  opponentEfficiencyMultiplier?: number;
  environmentalModifier?: number;
  adversityModifier?: number;
  manualRolls?: number[];
  rngSeed?: string;
}

export function resolveAttributeCheck(input: AttributeCheckInput) {
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  const char = hydrateCharacter(input.character);
  const rawBase = readStatFromCharacter(char, input.attribute);

  const charEff = Math.max(
    0.05,
    Math.min(1, Number(input.efficiencyMultiplier ?? char.vitals?.activeEfficiency ?? 1))
  );
  const segInfo = computeSegmentAbilityPct(char, input.segmentKey);
  const envMod = Number(input.environmentalModifier ?? 0) - Number(input.adversityModifier ?? 0);

  const effectiveAttribute = Math.max(0, Math.round(rawBase * charEff * segInfo.ap + envMod));
  const roll = roller.rollD100(`${char.name} ${input.attribute} check`);
  const passed = roll <= effectiveAttribute;
  const margin = effectiveAttribute - roll;

  const updatedCharacter = recordPerformanceTickInCharacter(char, 'ATTR', 1);

  const modifiers: Array<{ label: string; value: number | string }> = [
    { label: `${char.name} Base ${input.attribute}`, value: rawBase },
    { label: `${char.name} Efficiency Multiplier`, value: charEff },
    {
      label: segInfo.segmentKey
        ? `Segment AP (${segInfo.segmentKey} ${segInfo.remainingDp}/${segInfo.undamagedDp})`
        : 'Segment Ability Percentage (AP)',
      value: segInfo.ap
    },
    { label: 'Environmental / Adversity Delta', value: envMod }
  ];
  const formulas = [
    `Effective ${input.attribute} = round(${rawBase} * ${charEff} * ${segInfo.ap} + (${envMod})) = ${effectiveAttribute}`,
    `Margin = ${effectiveAttribute} - ${roll} = ${margin}`
  ];

  if (input.mode === 'opposed' && input.opponent) {
    const opp = hydrateCharacter(input.opponent);
    const oppStat = input.opponentAttribute ?? input.attribute;
    const oppBase = readStatFromCharacter(opp, oppStat);
    const oppEff = Math.max(
      0.05,
      Math.min(1, Number(input.opponentEfficiencyMultiplier ?? opp.vitals?.activeEfficiency ?? 1))
    );
    const oppSeg = computeSegmentAbilityPct(opp, input.opponentSegmentKey);
    const oppEffective = Math.max(0, Math.round(oppBase * oppEff * oppSeg.ap));
    const oppRoll = roller.rollD100(`${opp.name} ${oppStat} opposed check`);
    const oppPassed = oppRoll <= oppEffective;
    const oppMargin = oppEffective - oppRoll;

    let winnerId: string | null = null;
    let winnerName: string | null = null;
    if (margin > oppMargin) {
      winnerId = char.id || 'challenger';
      winnerName = char.name;
    } else if (oppMargin > margin) {
      winnerId = opp.id || 'opponent';
      winnerName = opp.name;
    }

    const updatedOpponent = recordPerformanceTickInCharacter(opp, 'ATTR', 1);
    modifiers.push(
      { label: `${opp.name} Base ${oppStat}`, value: oppBase },
      { label: `${opp.name} Effective ${oppStat}`, value: oppEffective }
    );
    formulas.push(
      `${opp.name} Effective ${oppStat} = ${oppEffective}, Margin = ${oppEffective} - ${oppRoll} = ${oppMargin}`,
      `Opposed Winner = ${winnerName ? `${winnerName} (furthest under Attribute)` : 'Tie'}`
    );

    return {
      mode: 'opposed' as const,
      passed: margin > oppMargin,
      winnerId,
      winnerName,
      challenger: {
        name: char.name,
        attribute: input.attribute,
        baseAttribute: rawBase,
        effectiveAttribute,
        roll,
        margin,
        passed
      },
      opponent: {
        name: opp.name,
        attribute: oppStat,
        baseAttribute: oppBase,
        effectiveAttribute: oppEffective,
        roll: oppRoll,
        margin: oppMargin,
        passed: oppPassed
      },
      performanceTickAwarded: { category: 'ATTR' as const, amount: 1 },
      updatedCharacter,
      updatedOpponent,
      mathAudit: roller.buildMathAudit({
        tablesConsulted: ['Chapter 2 Attribute Checks (1:100sd Opposed)', 'Chapter 2 Performance Points (ATTR)'],
        modifiers,
        formulas,
        effectiveTarget: effectiveAttribute
      })
    };
  }

  return {
    mode: 'environmental' as const,
    passed,
    roll,
    margin,
    baseAttribute: rawBase,
    effectiveAttribute,
    efficiencyMultiplier: charEff,
    segmentAbilityPct: segInfo.ap,
    performanceTickAwarded: { category: 'ATTR' as const, amount: 1 },
    updatedCharacter,
    mathAudit: roller.buildMathAudit({
      tablesConsulted: ['Chapter 2 Attribute Checks (1:100sd)', 'Chapter 2 Performance Points (ATTR)'],
      modifiers,
      formulas,
      effectiveTarget: effectiveAttribute
    })
  };
}

export interface SkillCheckInput {
  character: CharacterRecord;
  skillName: string;
  skillCategory: SkillCategory;
  procedure: 1 | 2 | 3;
  skillAptitude?: number;
  categoryExperience?: number;
  totalAdversity?: number;
  baseSkillTimeTurns?: number;
  efficiencyMultiplier?: number;
  segmentKey?: string;
  woundPenaltyPct?: number;
  actionDomain?: 'physical' | 'mental';
  perceivedTempC?: number;
  heatImpactKind?: 'MOVE' | 'PER' | 'AIM' | 'BRAWL' | 'AG' | 'NONE';
  // Procedure 3 (Xeno-Disciplines Special Case)
  xenoAvailablePowerPoints?: number;
  xenoPowerPointsExpended?: number;
  xenoFocusPct?: number;
  xenoExperiencePoints?: number;
  manualRolls?: number[];
  rngSeed?: string;
}

export function resolveSkillCheck(input: SkillCheckInput) {
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  const char = hydrateCharacter(input.character);
  const category: SkillCategory = input.procedure === 3 ? 'XENO' : input.skillCategory;

  // Lookup skill from character's sheetSkills if skillAptitude not explicitly supplied
  const matchedSheetSkill = (char.sheetSkills || []).find(
    (s) => s.name.toLowerCase() === input.skillName.toLowerCase() || s.baseName.toLowerCase() === input.skillName.toLowerCase()
  );
  const baseAptitude = Number(input.skillAptitude ?? matchedSheetSkill?.aptitude ?? 50);
  const baseCategoryExp = Number(
    input.categoryExperience ?? char.vitals?.categoryExperience?.[category] ?? 1
  );

  // Efficiency & wound segment AP scaling
  const eff = Math.max(
    0.05,
    Math.min(1, Number(input.efficiencyMultiplier ?? char.vitals?.activeEfficiency ?? 1))
  );
  const segInfo = computeSegmentAbilityPct(char, input.segmentKey);
  const rawWoundPct = Math.max(0, Number(input.woundPenaltyPct ?? 0));
  const woundReductionPct =
    rawWoundPct > 0
      ? Math.round(rawWoundPct * (input.actionDomain === 'mental' ? 0.5 : 0.25))
      : 0;

  // Temperature modifiers (Heat Table #2.10 or Regulum+ Cold Table #2.10+)
  const rawTemp = input.perceivedTempC;
  const heatTable = rawTemp !== undefined && rawTemp >= 0 ? lookupTable2_10Heat(rawTemp) : null;
  const coldTable = rawTemp !== undefined && rawTemp < 0 ? lookupTable2_10PlusCold(rawTemp) : null;
  let heatPenaltyPct = 0;
  if (heatTable && input.heatImpactKind && input.heatImpactKind !== 'NONE') {
    if (input.heatImpactKind === 'MOVE') heatPenaltyPct = heatTable.movePenaltyPct;
    else if (input.heatImpactKind === 'PER') heatPenaltyPct = heatTable.perPenaltyPct;
    else if (input.heatImpactKind === 'AIM') heatPenaltyPct = heatTable.aimPenaltyPct;
    else if (input.heatImpactKind === 'BRAWL') heatPenaltyPct = heatTable.brawlPenaltyPct;
  } else if (coldTable && input.heatImpactKind && input.heatImpactKind !== 'NONE') {
    if (input.heatImpactKind === 'AG' || input.heatImpactKind === 'AIM') {
      heatPenaltyPct = coldTable.agAimPenaltyPct;
    } else if (input.heatImpactKind === 'MOVE') heatPenaltyPct = coldTable.movePenaltyPct;
    else if (input.heatImpactKind === 'PER') heatPenaltyPct = coldTable.perPenaltyPct;
    else if (input.heatImpactKind === 'BRAWL') heatPenaltyPct = coldTable.brawlPenaltyPct;
  }

  const effectiveAptitude = Math.max(
    1,
    Math.round(baseAptitude * segInfo.ap * eff - woundReductionPct - heatPenaltyPct)
  );
  const effectiveCombined = Math.max(
    1,
    Math.round((baseAptitude + baseCategoryExp) * segInfo.ap * eff - woundReductionPct - heatPenaltyPct)
  );

  let adversity = Math.max(0, Number(input.totalAdversity ?? 1));
  const tablesConsulted = [
    'Table #2.1 Skill Resolution',
    coldTable ? 'Regulum+ Table #2.10+ Cold' : 'Table #2.10 Heat',
    'Chapter 2 Performance Points'
  ];
  const modifiers: Array<{ label: string; value: number | string }> = [
    { label: 'Base Skill Aptitude', value: baseAptitude },
    { label: `Category Experience (${category})`, value: baseCategoryExp },
    { label: 'Encumbrance Efficiency Multiplier', value: eff },
    { label: 'Segment AP', value: segInfo.ap },
    { label: `Wound Deduction (${input.actionDomain ?? 'physical'})`, value: -woundReductionPct },
    {
      label: coldTable
        ? `Cold Penalty (${input.heatImpactKind ?? 'NONE'})`
        : `Heat Penalty (${input.heatImpactKind ?? 'NONE'})`,
      value: -heatPenaltyPct
    }
  ];
  const formulas: string[] = [];

  // Xeno Power Points adversity adjustment in Procedure 3
  let xenoAvailablePp = Number(
    input.xenoAvailablePowerPoints ?? char.vitals?.xenoPowerPoints?.current ?? baseAptitude + baseCategoryExp
  );
  let xenoExpendedPp = Math.max(0, Number(input.xenoPowerPointsExpended ?? 0));
  if (input.procedure === 3) {
    tablesConsulted.push('Table #2.2 Xeno-Discipline Focus');
    const ratioUsed = xenoAvailablePp > 0 ? xenoExpendedPp / xenoAvailablePp : 1;
    // Expending higher fraction of Power Points raises task strain adversity
    const ppAdvAdj = xenoExpendedPp > xenoAvailablePp ? 20 : Math.round(ratioUsed * 10);
    adversity = Math.max(1, adversity + ppAdvAdj);
    modifiers.push(
      { label: 'Xeno Available Power Points', value: xenoAvailablePp },
      { label: 'Xeno Expended Power Points', value: xenoExpendedPp },
      { label: 'Power Point Adversity Adjustment', value: ppAdvAdj }
    );
  }

  const table2_1Raw = lookupTable2_1RawValue(effectiveCombined, Math.max(1, adversity));
  const table2_1Target = lookupTable2_1SkillTargetPct(effectiveCombined, Math.max(1, adversity));
  const baseSkillTimeTurns = Math.max(0.1, Number(input.baseSkillTimeTurns ?? 10));
  // Canonical timeRequiredTurns calculated ALWAYS (pass or fail): baseSkillTime / table2_1Value
  const timeRequiredTurns = Number((baseSkillTimeTurns / Math.max(0.1, table2_1Raw)).toFixed(2));
  const timeDivisor = lookupTable2_6TimeDivisor(effectiveCombined, Math.max(0.5, adversity));

  let primaryRoll = roller.rollD100(`${input.skillName} Check (Proc ${input.procedure})`);
  let focusRoll: number | null = null;
  let focusTargetPct: number | null = null;
  let focusPassed: boolean | null = null;
  let passed = false;

  if (input.procedure === 1) {
    // Procedure 1 (Simple): roll + totalAdversity <= effectiveAptitude
    const modifiedRoll = primaryRoll + adversity;
    passed = modifiedRoll <= effectiveAptitude;
    formulas.push(
      `Proc 1 (Simple): roll(${primaryRoll}) + adversity(${adversity}) = ${modifiedRoll} <= effectiveAptitude(${effectiveAptitude}) -> ${passed ? 'PASS' : 'FAIL'}`
    );
  } else if (input.procedure === 2) {
    // Procedure 2 (Table #2.1): roll <= table2_1Target
    passed = primaryRoll <= table2_1Target;
    formulas.push(
      `Proc 2 (Table #2.1): (${effectiveCombined}, adv ${adversity}) -> target ${table2_1Target}%; roll ${primaryRoll} <= ${table2_1Target} -> ${passed ? 'PASS' : 'FAIL'}`
    );
  } else {
    // Procedure 3 (Xeno-Disciplines Special Case): Table #2.1 check AND mandatory Focus check
    const skillPassed = primaryRoll <= table2_1Target;
    const xenoXp = Number(input.xenoExperiencePoints ?? baseCategoryExp);
    focusTargetPct = Number(
      input.xenoFocusPct ??
        char.vitals?.xenoPowerPoints?.focusPct ??
        lookupTable2_2XenoFocusPct(Math.max(1, xenoXp))
    );
    focusRoll = roller.rollD100(`${input.skillName} Xeno Focus Check`);
    focusPassed = focusRoll <= focusTargetPct;
    passed = skillPassed && focusPassed;
    xenoAvailablePp = Math.max(0, xenoAvailablePp - xenoExpendedPp);
    formulas.push(
      `Proc 3 (Xeno): Table #2.1(${effectiveCombined}, adv ${adversity})=${table2_1Target}% [roll ${primaryRoll} -> ${skillPassed ? 'PASS' : 'FAIL'}] AND Focus(${focusTargetPct}%) [roll ${focusRoll} -> ${focusPassed ? 'PASS' : 'FAIL'}]`
    );
  }

  formulas.push(
    `timeRequiredTurns = ${baseSkillTimeTurns} / ${table2_1Raw} = ${timeRequiredTurns} turns`
  );

  let updatedCharacter = recordPerformanceTickInCharacter(char, category, 1);
  if (input.procedure === 3 && updatedCharacter.vitals?.xenoPowerPoints) {
    updatedCharacter = {
      ...updatedCharacter,
      vitals: {
        ...updatedCharacter.vitals,
        xenoPowerPoints: {
          ...updatedCharacter.vitals.xenoPowerPoints,
          current: xenoAvailablePp
        }
      }
    };
  }

  return {
    procedure: input.procedure,
    skillName: input.skillName,
    skillCategory: category,
    passed,
    roll: primaryRoll,
    effectiveTarget: input.procedure === 1 ? effectiveAptitude : table2_1Target,
    adversityUsed: adversity,
    table2_1Value: table2_1Raw,
    timeRequiredTurns,
    table2_6TimeDivisor: timeDivisor,
    focusRoll,
    focusTargetPct,
    focusPassed,
    xenoPowerPointsRemaining: input.procedure === 3 ? xenoAvailablePp : undefined,
    heatModifiers: heatTable
      ? {
          perceivedTempC: input.perceivedTempC,
          movePenaltyPct: heatTable.movePenaltyPct,
          perPenaltyPct: heatTable.perPenaltyPct,
          aimPenaltyPct: heatTable.aimPenaltyPct,
          brawlPenaltyPct: heatTable.brawlPenaltyPct,
          h2oMultiplier: heatTable.h2oMultiplier
        }
      : null,
    coldModifiers: coldTable
      ? {
          canonTier: 'regulum_plus' as const,
          perceivedTempC: input.perceivedTempC,
          bracketC: coldTable.bracketC,
          agAimPenaltyPct: coldTable.agAimPenaltyPct,
          movePenaltyPct: coldTable.movePenaltyPct,
          perPenaltyPct: coldTable.perPenaltyPct,
          brawlPenaltyPct: coldTable.brawlPenaltyPct,
          frostbiteRiskPctPerHour: coldTable.frostbiteRiskPctPerHour
        }
      : null,
    performanceTickAwarded: { category, amount: 1 },
    updatedCharacter,
    mathAudit: roller.buildMathAudit({
      tablesConsulted,
      modifiers,
      formulas,
      effectiveTarget: input.procedure === 1 ? effectiveAptitude : table2_1Target
    })
  };
}

export interface EncumbranceAndTravelInput {
  character: CharacterRecord;
  solveFor?: 'distance' | 'time' | 'velocity';
  distanceKm?: number;
  velocityKmh?: number;
  durationHours?: number;
  weaponIds?: string[];
  equipmentIds?: string[];
  armorId?: string;
  extraMassKg?: number;
  terrainSpeedMultiplier?: number;
  perceivedTempC?: number;
  airTempC?: number;
  windKmh?: number;
  shelter?: 'none' | 'windbreak' | 'heated';
  wet?: boolean;
  motionless?: boolean;
  coldClothingMode?: string;
  previewAttributeScore?: number;
  previewSkillPlusExp?: number;
}

export function resolveEncumbranceAndTravel(input: EncumbranceAndTravelInput) {
  const char = hydrateCharacter(input.character);
  const metrics = getCharacterMetrics(char);
  const armorId = input.armorId ?? metrics.armorId;

  const { totalMassKg: computedMass, itemized } = sumCarriedEquipmentMassKg({
    armorId,
    weaponIds: input.weaponIds,
    equipmentIds: input.equipmentIds,
    extraMassKg: input.extraMassKg,
    inventoryItems: char.vitals?.inventory
  });
  const carriedMassKg = computedMass > 0 ? computedMass : Math.max(0, Number(input.extraMassKg ?? 0));

  const ratedLoadKg = Math.max(5, Math.round(metrics.stats.PS * 0.5));
  const deadliftMaxKg = Math.round(metrics.stats.PS * 2.2);
  const ratedDurationHours = lookupTable2_9EncumbranceEnduranceHours(
    metrics.stats.MOVE,
    Math.max(1, carriedMassKg)
  );

  // Temperature & terrain velocity scaling (Table #2.10 Heat or Regulum+ Table #2.10+ Cold)
  const heatTable =
    input.perceivedTempC !== undefined && input.perceivedTempC >= 0
      ? lookupTable2_10Heat(input.perceivedTempC)
      : null;
  let coldCalc: ReturnType<typeof calcPerceivedColdTempC> | null = null;
  let coldTable: Table2_10PlusColdResult | null = null;
  if (input.perceivedTempC !== undefined && input.perceivedTempC < 0) {
    coldTable = lookupTable2_10PlusCold(input.perceivedTempC);
  } else if (input.perceivedTempC === undefined && input.airTempC !== undefined && input.airTempC < 0) {
    coldCalc = calcPerceivedColdTempC(
      {
        airTempC: input.airTempC,
        windKmh: input.windKmh,
        shelter: input.shelter,
        wet: input.wet,
        motionless: input.motionless,
        clothingMode: input.coldClothingMode
      },
      metrics,
      armorId
    );
    coldTable = lookupTable2_10PlusCold(coldCalc.perceivedTempC);
  }
  const moveHeatMult = heatTable ? Math.max(0.05, 1 - heatTable.movePenaltyPct / 100) : 1;
  const moveColdMult = coldTable ? Math.max(0.05, 1 - coldTable.movePenaltyPct / 100) : 1;
  const terrainMult = Math.max(0.1, Math.min(2.0, Number(input.terrainSpeedMultiplier ?? 1)));
  const nominalWalkKmh = Number(
    ((2.5 + metrics.stats.MOVE * 0.04) * terrainMult * moveHeatMult * moveColdMult).toFixed(2)
  );

  // Solve Newtonian travel equation (D = V * T, T = D / V, V = D / T)
  let solveFor = input.solveFor;
  if (!solveFor) {
    if (input.distanceKm === undefined) solveFor = 'distance';
    else if (input.durationHours === undefined) solveFor = 'time';
    else solveFor = 'velocity';
  }

  let velocityKmh = Number(input.velocityKmh ?? nominalWalkKmh);
  let durationHours = Number(input.durationHours ?? 1);
  let distanceKm = Number(input.distanceKm ?? 0);

  if (solveFor === 'distance') {
    distanceKm = Number((velocityKmh * durationHours).toFixed(2));
  } else if (solveFor === 'time') {
    velocityKmh = Math.max(0.1, velocityKmh);
    durationHours = Number((distanceKm / velocityKmh).toFixed(2));
  } else {
    durationHours = Math.max(0.01, durationHours);
    velocityKmh = Number((distanceKm / durationHours).toFixed(2));
  }

  // Canonical inverse Efficiency: 1.0 within weight & hour limits; inverse multiple when exceeded
  const weightFactor = carriedMassKg > ratedLoadKg ? carriedMassKg / ratedLoadKg : 1;
  const timeFactor = durationHours > ratedDurationHours ? durationHours / ratedDurationHours : 1;
  const efficiencyMultiplier =
    carriedMassKg <= ratedLoadKg && durationHours <= ratedDurationHours
      ? 1
      : Number((1 / (weightFactor * timeFactor)).toFixed(4));
  const efficiencyPct = Math.max(1, Math.round(efficiencyMultiplier * 100));

  const effectiveAttributePreview =
    input.previewAttributeScore !== undefined
      ? Math.round(input.previewAttributeScore * efficiencyMultiplier)
      : undefined;
  const effectiveSkillPlusExpPreview =
    input.previewSkillPlusExp !== undefined
      ? Math.round(input.previewSkillPlusExp * efficiencyMultiplier)
      : undefined;

  const updatedCharacter: CharacterRecord = {
    ...char,
    vitals: {
      ...(char.vitals || {}),
      activeEfficiency: efficiencyMultiplier
    }
  };

  const mathAudit: MathAudit = {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: 'random',
    rollsUsed: [],
    tablesConsulted: [
      'Table #2.9 Encumbrance Level',
      'Chapter 2 Movement (D = V * T)',
      ...(heatTable ? ['Table #2.10 Heat'] : []),
      ...(coldTable ? ['Regulum+ Table #2.10+ Cold'] : []),
      ...(coldCalc ? ['Regulum+ Table #2.11+ Daily Cold Exposure'] : [])
    ],
    modifiers: [
      { label: 'Carried Mass (kg)', value: carriedMassKg },
      { label: 'Rated Mass Limit (PS / 2)', value: ratedLoadKg },
      { label: 'Table #2.9 Endurance Limit (hrs)', value: ratedDurationHours },
      { label: 'Terrain Multiplier', value: terrainMult },
      { label: 'Heat MOVE Multiplier', value: moveHeatMult },
      ...(coldTable ? [{ label: 'Cold MOVE Multiplier', value: moveColdMult }] : [])
    ],
    formulas: [
      `weightFactor=${weightFactor.toFixed(2)}, timeFactor=${timeFactor.toFixed(2)}`,
      `Efficiency = 1 / (${weightFactor.toFixed(2)} * ${timeFactor.toFixed(2)}) = ${efficiencyMultiplier} (${efficiencyPct}%)`,
      solveFor === 'distance'
        ? `D = V(${velocityKmh}) * T(${durationHours}) = ${distanceKm} km`
        : solveFor === 'time'
          ? `T = D(${distanceKm}) / V(${velocityKmh}) = ${durationHours} hr`
          : `V = D(${distanceKm}) / T(${durationHours}) = ${velocityKmh} km/h`
    ],
    effectiveTarget: efficiencyPct
  };

  return {
    solvedFor: solveFor,
    carriedMassKg,
    itemizedGear: itemized,
    ratedLoadKg,
    deadliftMaxKg,
    ratedDurationHours,
    overWeight: carriedMassKg > ratedLoadKg,
    overTime: durationHours > ratedDurationHours,
    efficiencyMultiplier,
    efficiencyPct,
    distanceKm,
    velocityKmh,
    durationHours,
    effectiveAttributePreview,
    effectiveSkillPlusExpPreview,
    waterLitersPerHour: Number((1.0 * (heatTable?.h2oMultiplier ?? 1)).toFixed(2)),
    coldModifiers: coldTable
      ? {
          canonTier: 'regulum_plus' as const,
          perceivedTempC: coldCalc ? coldCalc.perceivedTempC : input.perceivedTempC,
          ...coldTable
        }
      : null,
    updatedCharacter,
    mathAudit
  };
}

export interface WoundsAndHealingInput {
  character: CharacterRecord;
  segmentKey?: string;
  damageDpInflicted?: number;
  damageType?: DamageTypeId;
  treatmentTier?: MedicalTreatmentTier;
  environmentTier?: HealingEnvironmentTier;
  isInfected?: boolean;
  daysElapsed?: number;
  untreatedRounds?: number;
  burnIntensity?: number;
  pharmaceuticals?: PharmaceuticalId[];
  hoursClinicallyDead?: number;
  customModifierDelta?: number;
  manualRolls?: number[];
  rngSeed?: string;
}

export function resolveWoundsAndHealing(input: WoundsAndHealingInput) {
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  let char = hydrateCharacter(input.character);
  const metrics = getCharacterMetrics(char);
  const raceKey = metrics.raceKey;
  const raceAvg = RACIAL_AVERAGES[raceKey] || RACIAL_AVERAGES.human;

  const segKey = input.segmentKey || 'upperTorso';
  const seg = char.damagePoints?.[segKey];
  const undamagedDp = Math.max(1, seg?.max ?? 28);
  const startingDamageDp = Math.max(
    0,
    Number(input.damageDpInflicted ?? (seg ? Math.max(0, seg.max - seg.current) : 14))
  );
  const startingDamagePct = Math.round((startingDamageDp / undamagedDp) * 100);

  // Evaluate pharmaceuticals first (including strict Grim Reaper compatibility check)
  const pharmaResults: Array<{ id: PharmaceuticalId; name: string; applied: boolean; note: string }> = [];
  let pharmaModDelta = 0;
  let immediatePharmaHealDp = 0;
  let infectionCleared = false;
  let bleedingStopped = false;
  let hasteFactor = 1;

  for (const pid of input.pharmaceuticals ?? []) {
    const spec = PHARMACEUTICALS[pid];
    if (!spec) continue;
    if (spec.compatibleSpecies === 'human_eebek_only' && raceKey !== 'human' && raceKey !== 'eebek') {
      pharmaResults.push({
        id: pid,
        name: spec.name,
        applied: false,
        note: `REJECTED: ${spec.name} is strictly calibrated for Human and Eebek vascular chemistry (${metrics.speciesLabel} rejection hazard).`
      });
      continue;
    }
    pharmaModDelta += spec.tableModDelta;
    immediatePharmaHealDp += spec.immediateDpHeal;
    if (spec.clearsInfection) infectionCleared = true;
    if (spec.stopsBleeding) bleedingStopped = true;
    if (pid === 'thenelin_rgf') hasteFactor *= 2;
    pharmaResults.push({ id: pid, name: spec.name, applied: true, note: spec.summary });
  }

  // Sum Table #3-25.1 modifiers
  const racialMod = RACIAL_HEALING_MODIFIERS_TABLE_3_25_1[raceKey] ?? 0;
  const coVarianceMod = Math.round((raceAvg.co - metrics.stats.CO) / 10);
  const dmgTypeMod = DAMAGE_TYPE_HEALING_MODIFIERS[input.damageType ?? 'laser_thermal'] ?? 0;
  const treatTierMod = TREATMENT_TIER_HEALING_MODIFIERS[input.treatmentTier ?? 'first_aid'] ?? 0;
  const envMod = ENVIRONMENT_HEALING_MODIFIERS[input.environmentTier ?? 'clean_shelter'] ?? 0;
  const infectedMod = input.isInfected && !infectionCleared ? 6 : 0;
  const customMod = Number(input.customModifierDelta ?? 0);

  const totalHealingMod =
    racialMod + coVarianceMod + dmgTypeMod + treatTierMod + envMod + infectedMod + pharmaModDelta + customMod;

  const t325 = lookupTable3_25HealingTime(totalHealingMod);
  const postPharmaDamageDp = Math.max(0, startingDamageDp - immediatePharmaHealDp);
  const daysElapsed = Math.max(0, Number(input.daysElapsed ?? 0));

  let healedInstantly = t325.immediate;
  let ghostPainFlag = t325.immediate && startingDamageDp > 0;
  let remainingDamageDp = postPharmaDamageDp;
  let dpPerDay = 0;
  let pctPerDay = 0;

  if (healedInstantly) {
    remainingDamageDp = 0;
  } else if (t325.totalDays > 0 && postPharmaDamageDp > 0) {
    dpPerDay = Number(((postPharmaDamageDp / t325.totalDays) * hasteFactor).toFixed(2));
    pctPerDay = Number((((postPharmaDamageDp / undamagedDp) * 100) / t325.totalDays * hasteFactor).toFixed(2));
    remainingDamageDp = Math.max(0, Math.round(postPharmaDamageDp - dpPerDay * daysElapsed));
  }

  const updatedDamagePct = Math.round((remainingDamageDp / undamagedDp) * 100);
  const injuryStage = describeDamagePercentage(updatedDamagePct);

  // Update character Damage Record segment
  if (char.damagePoints && char.damagePoints[segKey]) {
    char = {
      ...char,
      damagePoints: {
        ...char.damagePoints,
        [segKey]: {
          ...char.damagePoints[segKey],
          current: Math.max(0, undamagedDp - remainingDamageDp)
        }
      }
    };
  }

  // Unconsciousness & Shock/Infection checks
  const untreatedRounds = Math.max(0, Number(input.untreatedRounds ?? 0));
  const stageNow = describeDamagePercentage(startingDamagePct);
  const coDrain = bleedingStopped ? 0 : Math.round(startingDamageDp * 0.1) * untreatedRounds;
  const modifiedCo = Math.max(0, metrics.stats.CO - coDrain);
  const unconsciousCheckRoll =
    untreatedRounds > 0 ? roller.rollD100('Unconsciousness Save vs Modified CO') : null;
  const fellUnconscious =
    unconsciousCheckRoll !== null ? unconsciousCheckRoll > modifiedCo : false;

  const shockTotal = stageNow.shockRating * Math.max(1, untreatedRounds);
  const infectionTotal = infectionCleared ? 0 : stageNow.infectionRating * Math.max(1, untreatedRounds);
  const shockRoll = untreatedRounds > 0 ? roller.rollD100('Shock Check vs CO - Shock') : null;
  const shockTriggered = shockRoll !== null ? shockRoll > metrics.stats.CO - shockTotal : false;
  const infectionRoll =
    untreatedRounds > 0 && !infectionCleared
      ? roller.rollD100('Infection Check vs CO - Infection')
      : null;
  const infectionContracted =
    infectionRoll !== null ? infectionRoll > metrics.stats.CO - infectionTotal : false;

  // Burns (intensity * 10%, 5 days ES per severity; Promethel Gel halves heal duration)
  let burnResult: null | {
    intensity: number;
    burnSeverityPct: number;
    healingDaysES: number;
  } = null;
  if (input.burnIntensity !== undefined && input.burnIntensity > 0) {
    const intensity = Number(input.burnIntensity);
    const burnSeverityPct = Number((intensity * 10).toFixed(1));
    const hasPromethel = pharmaResults.some((p) => p.id === 'promethel_gel' && p.applied);
    const healingDaysES = Number(((5 * intensity) / (hasPromethel ? 2 : 1)).toFixed(2));
    burnResult = { intensity, burnSeverityPct, healingDaysES };
  }

  // Clinical Death Revival Window (80% - 20% per hour; 0% after 4h)
  let clinicalRevival: null | {
    hoursDead: number;
    revivalChancePct: number;
    roll: number;
    revived: boolean;
  } = null;
  if (input.hoursClinicallyDead !== undefined) {
    const hrs = Math.max(0, Number(input.hoursClinicallyDead));
    const chance = hrs >= 4 ? 0 : Math.max(0, Math.round(80 - hrs * 20));
    const revRoll = roller.rollD100('Clinical Revival Check');
    clinicalRevival = {
      hoursDead: hrs,
      revivalChancePct: chance,
      roll: revRoll,
      revived: chance > 0 && revRoll <= chance
    };
  }

  const attributeRecoveryPctPerDay =
    ATTRIBUTE_RECOVERY_PCT_PER_DAY[input.environmentTier ?? 'clean_shelter'] ?? 5;

  return {
    segmentKey: segKey,
    undamagedDp,
    startingDamageDp,
    startingDamagePct,
    totalTable3_25_1Modifier: totalHealingMod,
    healedInstantly,
    ghostPainFlag,
    healingSchedule: { days: t325.days, hours: t325.hours, totalDays: t325.totalDays },
    dailyRecovery: { dpPerDay, pctPerDay, hasteFactor, attributeRecoveryPctPerDay },
    remainingDamageDp,
    updatedDamagePct,
    updatedAbilityPct: Number((Math.max(0, undamagedDp - remainingDamageDp) / undamagedDp).toFixed(4)),
    injuryStage,
    unconsciousness: {
      untreatedRounds,
      coDrain,
      modifiedCo,
      roll: unconsciousCheckRoll,
      fellUnconscious
    },
    shockAndInfection: {
      shockTotal,
      infectionTotal,
      shockRoll,
      shockTriggered,
      infectionRoll,
      infectionContracted
    },
    burnResult,
    clinicalRevival,
    pharmaceuticals: pharmaResults,
    updatedCharacter: char,
    mathAudit: roller.buildMathAudit({
      tablesConsulted: [
        'Table #3-25.1 Healing Modifiers',
        'Table #3-25 Healing Time',
        'Tables #3-8..#3-22 Injury Stages',
        'Caudex Centia Medical Pharmaceuticals'
      ],
      modifiers: [
        { label: `Racial Modifier (${metrics.speciesLabel})`, value: racialMod },
        { label: 'Constitution Variance', value: coVarianceMod },
        { label: `Damage Type (${input.damageType ?? 'laser_thermal'})`, value: dmgTypeMod },
        { label: `Treatment Tier (${input.treatmentTier ?? 'first_aid'})`, value: treatTierMod },
        { label: `Environment (${input.environmentTier ?? 'clean_shelter'})`, value: envMod },
        { label: 'Infection Modifier', value: infectedMod },
        { label: 'Pharmaceutical Modifier Delta', value: pharmaModDelta }
      ],
      formulas: [
        `Total Table #3-25.1 Mod = ${totalHealingMod}`,
        healedInstantly
          ? `Mod < 0 -> Instant healing (Ghost Pain flagged for ${Math.min(3, Math.max(1, Math.ceil(startingDamagePct / 35)))} day(s))`
          : `Table #3-25 -> ${t325.days}d ${t325.hours}h (${dpPerDay} DP/day, ${pctPerDay}%/day)`,
        `Updated Segment DP Remaining = ${Math.max(0, undamagedDp - remainingDamageDp)}/${undamagedDp} (${updatedDamagePct}% damaged -> ${injuryStage.stageLabel})`
      ],
      effectiveTarget: modifiedCo
    })
  };
}

export interface PerformancePointsInput {
  character: CharacterRecord;
  action: 'award' | 'spend' | 'inspect';
  category: PerformanceCategory;
  points?: number;
  spendTargetType?: 'category_experience' | 'skill_aptitude' | 'attribute';
  targetSkillNameOrId?: string | number;
  targetAttribute?: AttributeStatKey;
}

/**
 * Strictly category-isolated Performance Point ledger & conversion engine:
 * - Award adds ticks to `vitals.performancePoints[category]`.
 * - Spend enforces category isolation (ATTR <-> Attribute only; Skill categories <-> same category only)
 *   and exact ratios: 1:1 Category Experience, 5:1 Skill Aptitude, 10:1 Attribute.
 */
export function awardOrSpendPerformancePoints(input: PerformancePointsInput) {
  const char = hydrateCharacter(input.character);
  const ledger: PerformanceLedger = {
    ...createEmptyPerformanceLedger(),
    ...(char.vitals?.performancePoints || {})
  };
  const categoryExp: Record<SkillCategory, number> = {
    ...createDefaultCategoryExperience(),
    ...(char.vitals?.categoryExperience || {})
  };

  const amount = Math.max(0, Math.floor(Number(input.points ?? 0)));
  const category = input.category;

  if (input.action === 'inspect') {
    return {
      action: 'inspect' as const,
      category,
      ledger,
      categoryExperience: categoryExp,
      updatedCharacter: char,
      mathAudit: createDiceRoller().buildMathAudit({
        tablesConsulted: ['Chapter 2 Performance Points'],
        modifiers: [{ label: `Balance (${category})`, value: ledger[category] }],
        formulas: ['Conversion ratios: 1:1 Category Experience, 5:1 Skill Aptitude, 10:1 Attribute']
      })
    };
  }

  if (input.action === 'award') {
    ledger[category] = (ledger[category] || 0) + amount;
    const updatedCharacter: CharacterRecord = {
      ...char,
      vitals: {
        ...(char.vitals || {}),
        performancePoints: ledger,
        categoryExperience: categoryExp
      }
    };
    return {
      action: 'award' as const,
      category,
      pointsAwarded: amount,
      newBalance: ledger[category],
      ledger,
      categoryExperience: categoryExp,
      updatedCharacter,
      mathAudit: createDiceRoller().buildMathAudit({
        tablesConsulted: ['Chapter 2 Performance Points'],
        modifiers: [{ label: `Awarded to ${category}`, value: amount }],
        formulas: [`${category} balance -> ${ledger[category]}`]
      })
    };
  }

  // action === 'spend'
  const available = ledger[category] || 0;
  if (amount <= 0) {
    throw new Error('Must specify a positive number of Performance Points to spend.');
  }
  if (available < amount) {
    throw new Error(
      `Insufficient ${category} Performance Points: have ${available}, tried to spend ${amount}.`
    );
  }

  const targetType = input.spendTargetType;
  if (!targetType) {
    throw new Error('spendTargetType is required when action="spend".');
  }

  let gainAmount = 0;
  const nextAttrs = { ...(char.attributes || { ps: 50, ag: 50, co: 50, pr: 50, ws: 50, it: 50, mc: 50, in: 50 }) };
  let nextSheetSkills = Array.isArray(char.sheetSkills) ? [...char.sheetSkills] : [];
  let appliedToLabel = '';

  if (targetType === 'attribute') {
    if (category !== 'ATTR') {
      throw new Error(
        `Category Isolation Violation: Performance Points in "${category}" cannot cross into "ATTR" attributes.`
      );
    }
    if (amount < 10) {
      throw new Error('Attribute improvement requires a 10:1 ratio (at least 10 ATTR Performance Points).');
    }
    gainAmount = Math.floor(amount / 10);
    const pointsConsumed = gainAmount * 10;
    const attrKey = String(input.targetAttribute || 'PS').toLowerCase();
    if (!['ps', 'ag', 'co', 'pr', 'ws', 'it', 'mc', 'in'].includes(attrKey)) {
      throw new Error(`Attribute "${input.targetAttribute}" must be one of PS, AG, CO, PR, WS, IT, MC, IN.`);
    }
    const typedAttrs = nextAttrs as AttributeBlock;
    typedAttrs[attrKey] = Number(typedAttrs[attrKey] ?? 50) + gainAmount;
    ledger[category] = available - pointsConsumed;
    appliedToLabel = `Attribute ${String(attrKey).toUpperCase()} +${gainAmount} (10:1)`;
  } else if (targetType === 'category_experience') {
    if (category === 'ATTR') {
      throw new Error(
        'Category Isolation Violation: "ATTR" Performance Points cannot be spent on Skill Category Experience.'
      );
    }
    gainAmount = amount; // 1:1
    categoryExp[category] = (categoryExp[category] || 0) + gainAmount;
    ledger[category] = available - amount;
    appliedToLabel = `Category Experience (${category}) +${gainAmount} (1:1)`;
  } else {
    // skill_aptitude (5:1)
    if (category === 'ATTR') {
      throw new Error(
        'Category Isolation Violation: "ATTR" Performance Points cannot cross into Skill Aptitudes.'
      );
    }
    if (amount < 5) {
      throw new Error('Skill Aptitude improvement requires a 5:1 ratio (at least 5 category Performance Points).');
    }
    gainAmount = Math.floor(amount / 5);
    const pointsConsumed = gainAmount * 5;
    const targetRef = input.targetSkillNameOrId;
    const idx = nextSheetSkills.findIndex((s) =>
      typeof targetRef === 'number'
        ? s.id === targetRef
        : s.name.toLowerCase() === String(targetRef || '').toLowerCase() ||
          s.baseName.toLowerCase() === String(targetRef || '').toLowerCase()
    );
    if (idx === -1) {
      throw new Error(`Target skill "${targetRef}" was not found on character sheetSkills.`);
    }
    const targetSkill = nextSheetSkills[idx];
    if (targetSkill.category !== category) {
      throw new Error(
        `Category Isolation Violation: ${category} Performance Points cannot increase "${targetSkill.name}" (belongs to ${targetSkill.category}).`
      );
    }
    nextSheetSkills[idx] = {
      ...targetSkill,
      aptitude: targetSkill.aptitude + gainAmount
    };
    ledger[category] = available - pointsConsumed;
    appliedToLabel = `Skill "${targetSkill.name}" (${category}) +${gainAmount} (5:1)`;
  }

  const nextSecondary = computeSecondaryStatsFromAttributes(nextAttrs, char.raceKey || 'human');
  const updatedCharacter: CharacterRecord = {
    ...char,
    attributes: nextAttrs,
    secondaryStats: nextSecondary,
    sheetSkills: nextSheetSkills,
    vitals: {
      ...(char.vitals || {}),
      performancePoints: ledger,
      categoryExperience: categoryExp
    }
  };

  return {
    action: 'spend' as const,
    category,
    gainAmount,
    appliedTo: appliedToLabel,
    remainingBalance: ledger[category],
    ledger,
    categoryExperience: categoryExp,
    updatedCharacter,
    mathAudit: createDiceRoller().buildMathAudit({
      tablesConsulted: ['Chapter 2 Performance Points (Strict Category Isolation)'],
      modifiers: [
        { label: 'Rule Applied', value: appliedToLabel },
        { label: `Remaining ${category} PP`, value: ledger[category] }
      ],
      formulas: ['Ratios enforced: 1:1 Category Exp | 5:1 Skill Aptitude | 10:1 Attribute']
    })
  };
}

export interface RacialAgingInput {
  character: CharacterRecord;
  yearsElapsed?: number;
  targetAge?: number;
  manualRolls?: number[];
  rngSeed?: string;
}

export function applyRacialAging(input: RacialAgingInput) {
  const roller = createDiceRoller({ manualRolls: input.manualRolls, rngSeed: input.rngSeed });
  const char = hydrateCharacter(input.character);
  const prevInfo = getCharacterAgeInfo(char);

  const nextAge =
    input.targetAge !== undefined
      ? Math.max(0, Number(input.targetAge))
      : prevInfo.age + Math.max(0, Number(input.yearsElapsed ?? 1));

  const nextInfo = getCharacterAgeInfo({
    ...char,
    vitals: { ...(char.vitals || {}), age: nextAge }
  });

  const prevDelta = AGING_BRACKET_ATTRIBUTE_DELTAS[prevInfo.bracket];
  const nextDelta = AGING_BRACKET_ATTRIBUTE_DELTAS[nextInfo.bracket];
  const bracketChanged = prevInfo.bracket !== nextInfo.bracket;

  const baseAttrs = char.attributes || { ps: 50, ag: 50, co: 50, pr: 50, ws: 50, it: 50, mc: 50, in: 50 };
  const netDelta = {
    ps: nextDelta.ps - prevDelta.ps,
    ag: nextDelta.ag - prevDelta.ag,
    co: nextDelta.co - prevDelta.co,
    pr: nextDelta.pr - prevDelta.pr,
    ws: nextDelta.ws - prevDelta.ws,
    it: nextDelta.it - prevDelta.it,
    mc: nextDelta.mc - prevDelta.mc,
    in: nextDelta.in - prevDelta.in
  };

  const nextAttrs: AttributeBlock = {
    ...baseAttrs,
    ps: Math.max(1, Number(baseAttrs.ps ?? 50) + netDelta.ps),
    ag: Math.max(1, Number(baseAttrs.ag ?? 50) + netDelta.ag),
    co: Math.max(1, Number(baseAttrs.co ?? 50) + netDelta.co),
    pr: Math.max(1, Number(baseAttrs.pr ?? 50) + netDelta.pr),
    ws: Math.max(1, Number(baseAttrs.ws ?? 50) + netDelta.ws),
    it: Math.max(1, Number(baseAttrs.it ?? 50) + netDelta.it),
    mc: Math.max(1, Number(baseAttrs.mc ?? 50) + netDelta.mc),
    in: Math.max(1, Number(baseAttrs.in ?? 50) + netDelta.in)
  };
  const nextSecondary = computeSecondaryStatsFromAttributes(nextAttrs, prevInfo.raceKey);

  // Optional longevity survival check when exceeding species natural lifespan
  const exceedsLifespan = Boolean(nextInfo.lifespan && nextAge > nextInfo.lifespan);
  let longevityCheck: null | { targetPct: number; roll: number; survived: boolean } = null;
  if (exceedsLifespan) {
    const yearsOver = nextAge - (nextInfo.lifespan || nextAge);
    const targetPct = Math.max(5, Math.min(95, Math.round((nextAttrs.co + (nextAttrs.mc ?? 50)) / 2 - yearsOver * 3)));
    const roll = roller.rollD100('Longevity Check past Racial Lifespan');
    longevityCheck = { targetPct, roll, survived: roll <= targetPct };
  }

  const updatedCharacter: CharacterRecord = {
    ...char,
    attributes: nextAttrs,
    secondaryStats: nextSecondary,
    vitals: {
      ...(char.vitals || {}),
      age: nextAge
    }
  };

  return {
    raceKey: prevInfo.raceKey,
    speciesLabel: prevInfo.speciesLabel,
    previousAge: prevInfo.age,
    newAge: nextAge,
    previousBracket: prevInfo.bracket,
    newBracket: nextInfo.bracket,
    bracketChanged,
    lifespan: nextInfo.lifespan,
    exceedsLifespan,
    longevityCheck,
    netAttributeAdjustments: netDelta,
    updatedCharacter,
    mathAudit: roller.buildMathAudit({
      tablesConsulted: ['Table #2.8 Racial Age Variance'],
      modifiers: Object.entries(netDelta).map(([k, v]) => ({
        label: `${k.toUpperCase()} Aging Delta`,
        value: v
      })),
      formulas: [
        `Age ${prevInfo.age} (${prevInfo.bracket}) -> ${nextAge} (${nextInfo.bracket})`,
        `Secondary Stats recomputed: AIM=${nextSecondary.aim}, BRAWL=${nextSecondary.brawl}, MOVE=${nextSecondary.move}`
      ],
      effectiveTarget: longevityCheck?.targetPct ?? null
    })
  };
}

// ============================================================================
// UI EVENT ADAPTER FOR /machina/life (CharacterLife.jsx & CharacterLife.test.jsx)
// ============================================================================

export const SCENE_LIFE_DEFAULTS: Record<string, Record<string, unknown>> = {
  'skyhook-tubecar': { recommendedEventId: 'gravity_atmosphere', airTempC: 22, humidityPct: 40, windKmh: 0, localGravityG: 0.9, atmosphere: 'depressurizing', radiationIntensity: 0.5, loadKg: 14, durationHours: 1 },
  'majestic-hotel': { recommendedEventId: 'skill_trial', airTempC: 24, humidityPct: 78, windKmh: 10, localGravityG: 1.0, atmosphere: 'standard', radiationIntensity: 0, loadKg: 12, durationHours: 2 },
  'minarus-bar': { recommendedEventId: 'wounds_shock_recovery', airTempC: 29, humidityPct: 68, windKmh: 0, localGravityG: 1.0, atmosphere: 'standard', radiationIntensity: 0, loadKg: 8, durationHours: 2 },
  'docking-bay-rose': { recommendedEventId: 'encumbered_walk', airTempC: 26, humidityPct: 50, windKmh: 20, localGravityG: 1.0, atmosphere: 'thin_exhaust', radiationIntensity: 0.5, loadKg: 25, durationHours: 3 },
  'arms-warehouse': { recommendedEventId: 'heat_exposure', airTempC: 36, humidityPct: 55, windKmh: 0, localGravityG: 1.0, atmosphere: 'industrial_fumes', radiationIntensity: 0.5, loadKg: 22, durationHours: 2 },
  'heliopause-intercept': { recommendedEventId: 'gravity_atmosphere', airTempC: 18, humidityPct: 30, windKmh: 0, localGravityG: 0.4, atmosphere: 'vacuum_breach', radiationIntensity: 1.2, loadKg: 18, durationHours: 1.5 },
  'chkoooka-boarding': { recommendedEventId: 'gravity_atmosphere', airTempC: 27, humidityPct: 35, windKmh: 0, localGravityG: 0.75, atmosphere: 'thin_smoke', radiationIntensity: 0.8, loadKg: 20, durationHours: 2 },
  'sedna-perimeter': { recommendedEventId: 'cold_exposure', airTempC: -32, humidityPct: 25, windKmh: 35, localGravityG: 0.8, atmosphere: 'standard', radiationIntensity: 0.4, loadKg: 28, durationHours: 4 },
  'pirate-base-rescue': { recommendedEventId: 'wounds_shock_recovery', airTempC: 14, humidityPct: 45, windKmh: 5, localGravityG: 0.8, atmosphere: 'nitrogen_heavy', radiationIntensity: 0.3, loadKg: 20, durationHours: 2 },
  'camp-dawn-ambush': { recommendedEventId: 'cold_exposure', airTempC: 8, humidityPct: 80, windKmh: 15, localGravityG: 1.0, atmosphere: 'standard', radiationIntensity: 0.2, loadKg: 16, durationHours: 3 },
  'deep-jungle-pursuit': { recommendedEventId: 'heat_exposure', airTempC: 39, humidityPct: 84, windKmh: 5, localGravityG: 1.0, atmosphere: 'spore_dense', radiationIntensity: 0.6, loadKg: 24, durationHours: 3.5 }
};

export interface LifeEventCatalogEntry {
  id: string;
  title: string;
  shortLabel: string;
  citation: string;
  description: string;
  canonTier?: 'canonical' | 'regulum_plus';
}

export const LIFE_EVENT_CATALOG: LifeEventCatalogEntry[] = [
  { id: 'encumbered_walk', title: 'Encumbered Walk & Forced March', shortLabel: 'Encumbered Walk', citation: 'Chapter 2 • Movement (D = V × T) & Table #2.9', description: 'Test sustained march endurance and Efficiency % while hauling heavy gear over distance and hours.' },
  { id: 'heat_exposure', title: 'Heat Exposure & Hyperthermia', shortLabel: 'Heat Exposure', citation: 'Tables #2.10 & #2.11 • Daily Perceived Temp & Continued Heat', description: 'Calculate perceived heat from ambient °C, humidity, wind, shade, load, and suit thermal load.' },
  { id: 'cold_exposure', title: 'Cold Exposure & Cryogenic Wind', shortLabel: 'Cold Exposure', citation: 'Regulum+ • Tables #2.10+ & #2.11+ • Cold & Cryogenic Exposure', description: 'Calculate perceived sub-zero chill from ambient °C, wind, shelter, cold gear, and species tolerance (non-canonical v5 expansion).', canonTier: 'regulum_plus' },
  { id: 'gravity_atmosphere', title: 'Gravity Shift, Atmosphere & Radiation', shortLabel: 'Gravity & Atmosphere', citation: 'Table #2.7 Gravity Modifiers • Respiration & Burns', description: 'Adapt to alien gravity differentials, toxic/thin atmosphere breaches, and radiation burn exposure.' },
  { id: 'wounds_shock_recovery', title: 'Wounds, Shock & Recovery Triage', shortLabel: 'Wounds & Healing', citation: 'Chapter 2 • Unconsciousness, Shock & Recovery Rate', description: 'Resist wound blackout (-10% DP on CO), cumulative shock/infection, and compute daily healing recovery.' },
  { id: 'skill_trial', title: 'Skill, Attribute & Focus Trial', shortLabel: 'Skill / Focus Trial', citation: 'Tables #2.1 Skill Resolution & #2.6 Time Divisor', description: 'Resolve any non-combat operational task against Adversity Factor, speed up execution time, and earn Performance Ticks.' },
  { id: 'aging_milestone', title: 'Time Passage & Racial Aging Check', shortLabel: 'Aging Milestone', citation: 'Table #2.8 • Racial Age Variance & Longevity', description: 'Assess how long-haul travel or years elapsed impact a character based on their species lifespan bracket.' }
];

function clampPct(n: number) {
  return Math.max(1, Math.min(99, Math.round(n)));
}

function makeUiRoll(manualRoll: unknown) {
  if (manualRoll !== null && manualRoll !== undefined && manualRoll !== '') {
    const parsed = Number(manualRoll);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
      return { roll: Math.round(parsed), isManualRoll: true };
    }
  }
  const roller = createDiceRoller();
  return { roll: roller.rollD100('Character Life Event'), isManualRoll: false };
}

export function resolveLifeEventForCharacter(
  eventId: string,
  params: Record<string, unknown> = {},
  rawChar: Partial<CharacterRecord>,
  loadout: { armorId?: string } = {},
  sceneContext: { sceneTitle?: string; adventureTitle?: string } = {},
  manualRoll: number | string | null = null
) {
  const c = getCharacterMetrics(rawChar, loadout);
  const { roll, isManualRoll } = makeUiRoll(manualRoll);
  const sceneTitle = sceneContext?.sceneTitle || 'Frontier Sector';
  const adventureTitle = sceneContext?.adventureTitle || 'Genesis Expedition';
  const eventMeta = LIFE_EVENT_CATALOG.find((ev) => ev.id === eventId) || LIFE_EVENT_CATALOG[0];

  let targetPct = 50;
  let metrics: Array<{ label: string; value: string }> = [];
  let formulaBreakdown = '';
  let outcomeLabel = '';
  let severity = 'cyan';
  let narrative = '';

  const agePhrase =
    c.bracket === 'Child' || c.bracket === 'Youth'
      ? `At just ${c.age} years old (${c.bracket} for a ${c.speciesLabel}), youthful resilience offsets inexperience`
      : c.bracket === 'Old' || c.bracket === 'Venerable' || c.bracket === 'Elder'
        ? `At ${c.age} years of age (${c.bracket} bracket against a ${c.lifespan ?? 'long'}-year ${c.speciesLabel} lifespan), decades of field instinct compete against aging tissue`
        : `In their prime at age ${c.age} (${c.bracket} ${c.speciesLabel})`;

  if (eventId === 'encumbered_walk') {
    const loadKg = Number(params.loadKg ?? 20);
    const durationHours = Number(params.durationHours ?? 3);
    const pace = String(params.pace || 'march');
    const paceMod = pace === 'forced_sprint' ? -15 : pace === 'cautious' ? +10 : 0;

    const enc = calcEncumbranceEfficiency({ ps: c.stats.PS, move: c.stats.MOVE, loadKg, durationHours });
    const enduranceRatioPenalty = enc.efficiencyPct === 100 ? 0 : enc.efficiencyPct >= 50 ? -15 : -35;
    targetPct = clampPct(Math.round(c.stats.CO * 0.45 + c.stats.PS * 0.3 + c.stats.MOVE * 0.25) + enduranceRatioPenalty + paceMod);
    const passed = roll <= targetPct;
    const finalEff = passed ? enc.efficiencyPct : Math.max(10, Math.round(enc.efficiencyPct * 0.75));
    outcomeLabel = passed ? `Endured March (${finalEff}% Efficiency)` : `Fatigue Strain (${finalEff}% Efficiency)`;
    severity = passed && enc.efficiencyPct === 100 ? 'emerald' : passed ? 'cyan' : 'rose';
    metrics = [
      { label: 'Pack Load', value: `${loadKg} kg (Rated ${enc.ratedLoadKg} kg)` },
      { label: 'Table #2.9 Limit', value: `${enc.enduranceHours} hrs` },
      { label: 'Efficiency', value: `${finalEff}%` },
      { label: 'Distance Covered', value: `${enc.distanceKm} km in ${durationHours}h` }
    ];
    formulaBreakdown = `Rated Load = PS/2 (${enc.ratedLoadKg} kg) • Table #2.9 Duration = ${enc.enduranceHours}h • Efficiency = ${enc.efficiencyPct}% • Save = ${targetPct}%`;
    narrative = `${c.name}, a ${c.ageDescriptor} ${c.speciesLabel} ${c.occupation} wearing ${c.armorName}, shoulders ${loadKg} kg of gear across ${sceneTitle} (${adventureTitle}). Relying on PS ${c.stats.PS}, CO ${c.stats.CO}, and MOVE ${c.stats.MOVE} with ${c.xeno.staminaFlavor}, ${passed ? `they lock into a steady cadence against their ${enc.enduranceHours}-hour rated threshold, covering ${enc.distanceKm} km at ${finalEff}% combat readiness.` : `the ${loadKg} kg burden outpaces their ${enc.ratedLoadKg} kg rated frame (roll ${roll} vs ${targetPct}%), sapping their ${c.xeno.anatomyCue} and dropping party efficiency to ${finalEff}% over ${enc.distanceKm} km.`} ${agePhrase}.`;
  } else if (eventId === 'heat_exposure') {
    const heat = calcPerceivedHeatTempC(params as Record<string, never>, c, c.armorId);
    const t210 = lookupTable2_10Heat(heat.perceivedTempC);
    const hasSalt = Boolean(params.saltTablet);
    const saltBonus = hasSalt && !c.xeno.hasExoskeleton ? 15 : 0;
    const tempSeverityMod = heat.perceivedTempC >= 40 ? -15 : heat.perceivedTempC >= 25 ? 0 : 15;
    targetPct = clampPct(c.stats.CO + saltBonus + tempSeverityMod);
    const passed = roll <= targetPct;
    outcomeLabel = t210.immobilized
      ? 'Heat Collapse Risk (100°C N/M)'
      : passed
        ? `Acclimated (${heat.perceivedTempC}°C Perceived)`
        : `Heat Exhaustion (${heat.perceivedTempC}°C Perceived)`;
    severity = t210.immobilized || (!passed && heat.perceivedTempC >= 40) ? 'rose' : heat.perceivedTempC >= 30 ? 'amber' : 'emerald';
    const coDelta = heat.perceivedTempC >= 40 ? (passed ? '-5 CO / 15m' : '-15 CO / 15m') : 'Stable CO';
    const saltNote = hasSalt ? (c.xeno.hasExoskeleton ? 'Ineffective (Exoskeleton)' : `+15 CO (${c.xeno.saltTabletsPerHour}/hr)`) : 'None';
    metrics = [
      { label: 'Perceived Temp', value: `${heat.perceivedTempC}°C (Table row ${t210.bracketC}°C)` },
      { label: 'MOVE / PER', value: `-${t210.movePenaltyPct}% / -${t210.perPenaltyPct}%` },
      { label: 'AIM / BRAWL', value: `-${t210.aimPenaltyPct}% / -${t210.brawlPenaltyPct}%` },
      { label: 'H₂O / Salt', value: `×${t210.h2oMultiplier} • ${saltNote} • ${coDelta}` }
    ];
    formulaBreakdown = `Table #2.11 = ${params.airTempC ?? 35}°C + 0.5×${params.humidityPct ?? 60}% - ${c.xeno.heatBaseOffsetC}°C(${c.speciesLabel}) + ${heat.attireModC}(${heat.attireLabel}) = ${heat.perceivedTempC}°C • Save Target = ${targetPct}%`;
    narrative = `${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}) endures ${heat.perceivedTempC}°C perceived heat in ${sceneTitle} while wearing ${heat.attireLabel}. With ${c.xeno.anatomyCue} and Constitution ${c.stats.CO}, ${passed ? `they regulate core stress cleanly (roll ${roll} <= ${targetPct}%), holding AIM to -${t210.aimPenaltyPct}% and MOVE to -${t210.movePenaltyPct}% while consuming ×${t210.h2oMultiplier} normal water.` : `oppressive thermal shimmer overwhelms their stamina (roll ${roll} vs ${targetPct}%), infusing dizziness alongside Table #2.10 penalties (-${t210.movePenaltyPct}% MOVE, -${t210.perPenaltyPct}% PER, -${t210.aimPenaltyPct}% AIM).`}`;
  } else if (eventId === 'cold_exposure') {
    const cold = calcPerceivedColdTempC(params as Record<string, never>, c, c.armorId);
    const t210Cold = lookupTable2_10PlusCold(cold.perceivedTempC);
    const tempSeverityMod = cold.perceivedTempC <= -40 ? -15 : cold.perceivedTempC <= -25 ? 0 : 15;
    targetPct = clampPct(c.stats.CO + tempSeverityMod);
    const passed = roll <= targetPct;
    const coDelta = cold.perceivedTempC <= -40 ? (passed ? '-5 CO / 15m' : '-15 CO / 15m') : 'Stable CO';
    const frostbiteRisk = cold.isSealedVacSuit ? 0 : t210Cold.frostbiteRiskPctPerHour;
    outcomeLabel = t210Cold.immobilized
      ? 'Cryogenic Seize Risk (-100°C)'
      : passed
        ? `Thermal Seal Held (${cold.perceivedTempC}°C Perceived)`
        : `Hypothermia Strain (${cold.perceivedTempC}°C Perceived)`;
    severity =
      t210Cold.immobilized || (!passed && cold.perceivedTempC <= -40)
        ? 'rose'
        : cold.perceivedTempC <= -25 || !passed
          ? 'amber'
          : 'emerald';
    metrics = [
      {
        label: 'Perceived Cold',
        value: `${cold.perceivedTempC}°C (Table #2.10+ row ${t210Cold.bracketC}°C)`
      },
      {
        label: 'AG / AIM & MOVE',
        value: `-${t210Cold.agAimPenaltyPct}% / -${t210Cold.movePenaltyPct}%`
      },
      {
        label: 'PER / BRAWL',
        value: `-${t210Cold.perPenaltyPct}% / -${t210Cold.brawlPenaltyPct}%`
      },
      {
        label: 'Frostbite / CO',
        value: `${frostbiteRisk}%/hr • ${coDelta}`
      }
    ];
    formulaBreakdown = `Regulum+ Table #2.11+ = ${params.airTempC ?? -20}°C − round(0.45×${params.windKmh ?? 25}) + ${cold.attireModC}(${cold.attireLabel}) + ${cold.shelterModC}(Shelter) + ${cold.wetModC + cold.motionlessModC}(Cond) + ${cold.speciesColdBonus}(${c.speciesLabel}) = ${cold.perceivedTempC}°C • Save = ${targetPct}%`;
    narrative = `Sub-zero winds at ${cold.windChillC}°C wind chill lash across ${sceneTitle}, testing ${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}, CO ${c.stats.CO} / AG ${c.stats.AG}) in ${cold.attireLabel} (perceived ${cold.perceivedTempC}°C per Regulum+ Table #2.11+). ${passed ? `Backed by ${c.xeno.staminaFlavor} and thermal buffering, they hold steady (roll ${roll} <= ${targetPct}%), limiting cold strain to Table #2.10+ (-${t210Cold.agAimPenaltyPct}% AG/AIM, -${t210Cold.movePenaltyPct}% MOVE).` : `Freezing strain bites into their ${c.xeno.anatomyCue} (roll ${roll} vs ${targetPct}%), compounding Table #2.10+ penalties (-${t210Cold.agAimPenaltyPct}% AG/AIM, -${t210Cold.movePenaltyPct}% MOVE, ${frostbiteRisk}%/hr frostbite risk).`} ${agePhrase}.`;
  } else if (eventId === 'gravity_atmosphere') {
    const localG = Number(params.localGravityG ?? 1.0);
    const gDiff = localG - c.xeno.homeworldG;
    const gMods = lookupTable2_7GravityMods(gDiff);
    const atmosphere = String(params.atmosphere || 'standard');
    const radiationIntensity = Number(params.radiationIntensity ?? 0.5);
    const hasSeal = c.armorId === 'vacSuit';
    const atmoImmune = hasSeal || c.xeno.respiration === 'gasless' || (atmosphere === 'nitrogen_heavy' && c.xeno.respiration === 'nitrogen') || atmosphere === 'standard';
    const envPenalty = atmoImmune ? 0 : atmosphere === 'vacuum_breach' ? -45 : -20;
    const adjustedCO = Math.max(5, c.stats.CO + gMods.coMod);
    targetPct = clampPct(adjustedCO + envPenalty - Math.round(radiationIntensity * 10));
    const passed = roll <= targetPct;
    const burnRiskPct = hasSeal ? 0 : Math.round((c.xeno.hasExoskeleton ? 5 : 10) * radiationIntensity);
    outcomeLabel = passed ? `Adapted to ${localG.toFixed(2)}G (${atmosphere.replace('_', ' ')})` : `Barotrauma / G-Strain (${localG.toFixed(2)}G)`;
    severity = passed ? 'cyan' : atmosphere === 'vacuum_breach' && !atmoImmune ? 'rose' : 'amber';
    metrics = [
      { label: 'Gravity Diff (Table #2.7)', value: `${gDiff >= 0 ? '+' : ''}${gDiff.toFixed(2)}G (Home ${c.xeno.homeworldG}G)` },
      { label: 'Adjusted PS / CO / AG', value: `${c.stats.PS + gMods.psMod} / ${adjustedCO} / ${c.stats.AG + gMods.agMod}` },
      { label: 'Respiration Match', value: atmoImmune ? `Compatible (${c.xeno.respiration})` : 'Hazard Exposure!' },
      { label: 'Radiation Burn / Hr', value: `${burnRiskPct}%` }
    ];
    formulaBreakdown = `Table #2.7 ΔG(${gMods.gravityDiffStep}): PS${gMods.psMod}, CO${gMods.coMod}, AG${gMods.agMod} • Save = ${targetPct}%`;
    narrative = `${c.name} (${c.ageDescriptor} ${c.speciesLabel}, homeworld ${c.xeno.homeworldG}G) steps into ${localG.toFixed(2)}G and ${atmosphere.replace('_', ' ')} conditions inside ${sceneTitle}. ${passed ? `Their ${c.xeno.anatomyCue} compensates smoothly (roll ${roll} <= ${targetPct}%) while ${c.armorName} holds radiation burn exposure to ${burnRiskPct}%/hr.` : `Balance and respiration strain sharply (roll ${roll} vs ${targetPct}%), leaving them winded despite ${c.xeno.staminaFlavor}.`}`;
  } else if (eventId === 'wounds_shock_recovery') {
    const recentDp = Math.max(0, Number(params.recentDp ?? 15));
    const shockRating = Math.max(0, Number(params.shockRating ?? 10));
    const careTier = String(params.careTier || 'first_aid') as MedicalTreatmentTier;
    const woundRes = resolveWoundsAndHealing({
      character: rawChar as CharacterRecord,
      damageDpInflicted: recentDp,
      treatmentTier: careTier,
      untreatedRounds: 1,
      manualRolls: [roll]
    });
    const dpPenalty = Math.round(recentDp * 0.1);
    targetPct = clampPct(c.stats.CO - dpPenalty - shockRating);
    const passed = roll <= targetPct;
    outcomeLabel = passed ? 'Conscious & Stabilized' : 'Pain / Shock Blackout';
    severity = passed ? 'emerald' : 'rose';
    metrics = [
      { label: 'Modified CO Target', value: `${targetPct}% (CO ${c.stats.CO} - ${dpPenalty} DP - ${shockRating} Shock)` },
      { label: 'Care Tier', value: careTier.replace('_', ' ').toUpperCase() },
      { label: 'Attribute Healing Rate', value: `${woundRes.dailyRecovery.attributeRecoveryPctPerDay}% / day` },
      { label: 'Table #3-25 Recovery', value: woundRes.healedInstantly ? 'Immediate (Ghost Pain)' : `${woundRes.healingSchedule.days}d ${woundRes.healingSchedule.hours}h` }
    ];
    formulaBreakdown = `CO(${c.stats.CO}) - 10% DP(${dpPenalty}) - Shock(${shockRating}) = ${targetPct}% • Table #3-25.1 Mod=${woundRes.totalTable3_25_1Modifier}`;
    narrative = `Suffering ${recentDp} inflicted Damage Points under ${shockRating} Shock Rating in ${sceneTitle}, ${c.name} (${c.ageDescriptor}, ${c.speciesLabel} ${c.occupation}) fights to hold consciousness against Constitution ${c.stats.CO}. ${passed ? `Their ${c.xeno.staminaFlavor} anchors them through blinding pain (roll ${roll} <= ${targetPct}%).` : `Neurological shock spikes past threshold (roll ${roll} vs ${targetPct}%), pitching ${c.name} into unconsciousness unless immediate ${c.speciesLabel}-compatible triage is applied!`}`;
  } else if (eventId === 'skill_trial') {
    const adversity = Math.max(1, Number(params.adversity ?? 6));
    const difficultyFactor = Math.max(0.5, Number(params.difficultyFactor ?? 2));
    const focusArea = String(params.focusArea || 'attribute_average');
    let skillValue = Math.round((c.stats.PS + c.stats.AG + c.stats.CO + c.stats.PR + c.stats.WS + c.stats.IT + c.stats.MC + c.stats.IN) / 8);
    let skillName = 'Attribute Average';
    if (focusArea === 'survival') {
      const match = c.sheetSkills.find((s) => s.baseName === 'Survival Science');
      skillValue = match?.aptitude ?? c.stats.IT;
      skillName = match?.name || 'Survival Science';
    } else if (focusArea === 'perception') {
      skillValue = c.stats.PR;
      skillName = 'Perception (PR)';
    } else if (focusArea === 'mental_control') {
      skillValue = c.stats.MC;
      skillName = 'Mental Control (MC)';
    } else if (focusArea === 'medical') {
      const match = c.sheetSkills.find((s) => s.baseName === 'Medical Science');
      skillValue = match?.aptitude ?? c.stats.IT;
      skillName = match?.name || 'Medical Science';
    }
    targetPct = Math.max(1, lookupTable2_1SkillTargetPct(skillValue, adversity));
    const divisor = lookupTable2_6TimeDivisor(skillValue, difficultyFactor);
    const passed = roll <= targetPct;
    outcomeLabel = passed ? `Task Succeeded (${roll} <= ${targetPct}%)` : `Complication (${roll} vs ${targetPct}%)`;
    severity = passed ? 'emerald' : 'amber';
    metrics = [
      { label: 'Focus Rating', value: `${skillName}: ${skillValue}` },
      { label: 'Table #2.1 Chance', value: `${targetPct}% (Adversity ${adversity})` },
      { label: 'Table #2.6 Divisor', value: `×${divisor} Time Speed` },
      { label: 'Perf. Point Tick', value: passed ? '+1 Earned' : 'Attempt Logged' }
    ];
    formulaBreakdown = `Table #2.1(${skillName}=${skillValue}, Adversity=${adversity}) -> ${targetPct}% • Table #2.6 Time Divisor = ${divisor}`;
    narrative = `Drawing on their training as a ${c.occupation} (${skillName} ${skillValue}, IT ${c.stats.IT}, PR ${c.stats.PR}), ${c.ageDescriptor} ${c.name} tackles an Adversity ${adversity} task amid ${sceneTitle}. ${passed ? `They execute with crisp precision (roll ${roll} <= ${targetPct}%), cutting completion time by Table #2.6 factor ${divisor} and earning a Performance Point tick.` : `Unexpected interference from ${sceneTitle} stalls the attempt (roll ${roll} vs ${targetPct}%), forcing a cautious fallback.`}`;
  } else {
    const yearsElapsed = Math.max(1, Number(params.yearsElapsed ?? 5));
    const agingRes = applyRacialAging({
      character: rawChar as CharacterRecord,
      yearsElapsed,
      manualRolls: [roll]
    });
    targetPct = agingRes.longevityCheck?.targetPct ?? clampPct(Math.round((c.stats.CO + c.stats.MC) / 2));
    const passed = roll <= targetPct;
    const lifespanPct = agingRes.lifespan ? Math.round((agingRes.newAge / agingRes.lifespan) * 100) : 20;
    outcomeLabel = `${agingRes.newBracket} Stage (Age ${agingRes.newAge})`;
    severity = passed ? 'emerald' : lifespanPct >= 85 ? 'rose' : 'amber';
    metrics = [
      { label: 'Age Progression', value: `${agingRes.previousAge} -> ${agingRes.newAge} yrs` },
      { label: 'Table #2.8 Stage', value: agingRes.newBracket },
      { label: 'Lifespan Ceiling', value: agingRes.lifespan ? `${agingRes.lifespan} yrs (${lifespanPct}%)` : 'Ageless / Uncharted' },
      { label: 'Vitality Check', value: `${roll} vs ${targetPct}%` }
    ];
    formulaBreakdown = `Table #2.8(${c.speciesLabel}): Adult=${RACIAL_AGE_VARIANCE_TABLE_2_8[c.raceKey]?.adult ?? '—'}, Lifespan=${agingRes.lifespan ?? '—'} • Save=${targetPct}%`;
    narrative = `${yearsElapsed} years pass beyond ${sceneTitle}, advancing ${c.name} (${c.speciesLabel} ${c.occupation}) from age ${agingRes.previousAge} to ${agingRes.newAge} (${agingRes.newBracket} stage). ${passed ? `Sustained by CO ${c.stats.CO} and MC ${c.stats.MC} alongside ${c.xeno.staminaFlavor}, they carry the years gracefully (roll ${roll} <= ${targetPct}%).` : `Entering ${lifespanPct}% of an expected ${c.speciesLabel} lifespan wears heavily on their ${c.xeno.anatomyCue} (roll ${roll} vs ${targetPct}%).`}`;
  }

  return {
    id: `life-${c.id}-${Date.now()}-${roll}`,
    eventId: eventMeta.id,
    eventTitle: eventMeta.title,
    canonTier: eventMeta.canonTier || 'canonical',
    tableCitation: eventMeta.citation,
    character: c,
    roll,
    isManualRoll,
    targetPct,
    margin: targetPct - roll,
    passed: roll <= targetPct,
    outcomeLabel,
    severity,
    metrics,
    formulaBreakdown,
    performanceTick: roll <= targetPct,
    narrative
  };
}

export function buildCombinedReadAloudScript(
  results: Array<{ character: { name: string }; narrative: string }> = [],
  adventure?: { title?: string },
  scene?: { title?: string },
  eventTitle = ''
) {
  if (!results || results.length === 0) return '';
  const header = `${adventure?.title || 'Genesis Campaign'} — ${scene?.title || 'Active Scene'} [${eventTitle}]`;
  const lines = results.map((r) => `${r.character.name}: ${r.narrative}`);
  return `${header}\n\n${lines.join('\n\n')}`;
}
