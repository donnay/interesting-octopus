import { createDiceRoller } from '@genesis-rules/dice';

// Re-export single source of truth from shared/genesis-rules/tables/chargenTables & shared/genesis-rules/chargen
export {
  ARACNIAN_SUB_ROLL,
  ATTRIBUTE_BASES,
  BACKGROUND_SKILLS_TABLE_6,
  DAMAGE_POINTS_TABLE_5,
  ENCULTURED_SKILLS_TABLE_7,
  HEIGHT_TABLE_12,
  HEIGHT_VARIATION_TABLE_11,
  IGAL_COURSES_TABLE_8,
  INFLUENCE_TABLE_4,
  KRANE_FEMALE_ENCULTURED_SKILLS,
  LANGUAGES_TABLE_9,
  MASS_TABLE_10,
  OCCUPATIONS_TABLE_14,
  RACE_CODE_MAP,
  RACES_TABLE_1,
  RACIAL_AVERAGES,
  SHEET_SKILLS_MANIFEST,
  STARTING_AGE_TABLE_13,
  computeRolledHeight,
  getInfluenceMod,
  lookupTable1_8IgalCourseYears
} from '@genesis-rules/tables/chargenTables';

export {
  calculateSheetSkills,
  chargenCreateCharacter,
  computeDamagePointsRecord,
  computeSecondaryStatsFromAttributes,
  createDefaultCategoryExperience,
  createEmptyPerformanceLedger,
  getEnculturedSkills,
  hydrateCharacter
} from '@genesis-rules/chargen';

export function rollDie(sides) {
  return createDiceRoller().rollDie(sides);
}

export function rollDice(count, sides) {
  return createDiceRoller().rollDice(count, sides);
}
