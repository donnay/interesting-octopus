import { describe, expect, it } from 'vitest';
import {
  chargenCreateCharacter,
  computeDamagePointsRecord,
  computeRolledHeight,
  getEnculturedSkills,
  HEIGHT_VARIATION_TABLE_11,
  RACES_TABLE_1
} from '../chargenRules';
import {
  ADVENTURES_CATALOG,
  STARTER_TEAMS,
  advanceAdventureMilestone,
  buildAdventureEncounterPayload,
  initializeAdventureSession
} from '../adventuresCatalog';
import { resolveSkillCheck, resolveWoundsAndHealing } from '../characterLifeEngine';
import { calculateStellarTransit, PRESET_SHIPS, PRESET_SYSTEMS } from '@genesis-rules/flight';
import { AIPC_DOCTRINES, normalizeAiDoctrine, normalizeControlMode } from '../aipcDoctrines';

describe('/machina/ <-> MCP Single Source of Truth Parity Suite', () => {
  it('verifies chargenRules.js re-exports the exact deterministic generator & tables from shared/genesis-rules', () => {
    expect(RACES_TABLE_1.length).toBeGreaterThan(10);
    const generated = chargenCreateCharacter({
      name: 'Parity-Human',
      raceKey: 'human',
      sex: 'Female',
      mode: 'racial_average',
      rngSeed: 'machina-parity-1'
    });
    expect(generated.character.attributes.ps).toBe(50);
    expect(generated.character.vitals.height).toBe(1.71);
    expect(generated.character.damagePoints).toEqual(computeDamagePointsRecord('human', 50));
    expect(generated.mathAudit.engine).toBe('theEngine');

    // Verify Table #1.11 1:10sd height variation in rolled mode
    expect(HEIGHT_VARIATION_TABLE_11.human.male).toEqual({ avg: 1.84, base: 1.62, step: 0.04 });
    expect(computeRolledHeight('human', 'male', 1)).toBe(1.66);
    expect(computeRolledHeight('human', 'male', 10)).toBe(2.02);
    const rolledHuman = chargenCreateCharacter({
      name: 'Rolled-Human',
      raceKey: 'human',
      sex: 'Male',
      mode: 'rolled',
      rngSeed: 'height-seed-1'
    });
    expect(rolledHuman.character.vitals.height).toBeGreaterThanOrEqual(1.66);
    expect(rolledHuman.character.vitals.height).toBeLessThanOrEqual(2.02);

    const kraneFemale = getEnculturedSkills('krane', 'Female').map((s) => s.name);
    expect(kraneFemale).toContain('Logistics');
    expect(kraneFemale).toContain('Monduan (Southern Krane Native)');
    expect(kraneFemale).not.toEqual(getEnculturedSkills('krane', 'Male').map((s) => s.name));
  });

  it('verifies FlightCalculator shared engine matches Sol -> Alpha Centauri Andromedian baseline', () => {
    const res = calculateStellarTransit({
      originPreset: PRESET_SYSTEMS[0].name,
      destPreset: PRESET_SYSTEMS[1].name,
      shipPreset: PRESET_SHIPS[0].name,
      isRoundTrip: false
    });
    expect(PRESET_SYSTEMS.length).toBeGreaterThanOrEqual(55);
    expect(res.distLy).toBe('4.373');
    expect(res.deltaRatio).toBe('1.3900e-5');
    expect(res.warpTime.totalHours).toBe('5.33');
    expect(res.accelTime.totalHours).toBe('3.33');
    expect(res.totalTrip.totalHours).toBe('8.66');
    expect(res.isCrunch).toBe(false);
    expect(res.mathAudit.engine).toBe('theEngine');
  });

  it('verifies CharacterLife, AdventureSetup, and aiPC doctrines share exact rules across /machina/', () => {
    expect(AIPC_DOCTRINES).toHaveLength(5);
    expect(normalizeControlMode('aipc')).toBe('aiPC');
    expect(normalizeAiDoctrine(undefined, 'P.S.F. Medical Officer')).toBe('medic_support');

    const { session } = initializeAdventureSession({
      adventureId: ADVENTURES_CATALOG[0].id,
      squadId: STARTER_TEAMS[0].id
    });
    expect(session.epiphanyUnlocked).toBe(false);

    const next = advanceAdventureMilestone(session, { hoursElapsed: 3 });
    expect(next.environmentalClock.waterUsedThisStepLiters).toBeGreaterThan(0);

    const payload = buildAdventureEncounterPayload({
      team: STARTER_TEAMS[2],
      characters: STARTER_TEAMS[2].members,
      adventure: ADVENTURES_CATALOG[2],
      scene: ADVENTURES_CATALOG[2].scenes[0]
    });
    expect(payload.adventureId).toBe('carakuss-frontier');

    // Skill check + Grim Reaper parity through engine/src/data/characterLifeEngine.js
    const skillRes = resolveSkillCheck({
      character: STARTER_TEAMS[0].members[0],
      skillName: 'Computer Programming',
      category: 'TECH',
      procedure: 2,
      totalAdversity: 0,
      manualRolls: [10]
    });
    expect(skillRes.mathAudit.engine).toBe('theEngine');

    const grimLowKaa = resolveWoundsAndHealing({
      character: STARTER_TEAMS[0].members[0], // Nixole (Low Kaa)
      pharmaceuticals: ['grim_reaper']
    });
    expect(grimLowKaa.pharmaceuticals[0].applied).toBe(false);

    const grimEebek = resolveWoundsAndHealing({
      character: STARTER_TEAMS[0].members[2], // Dr. Jelan (Eebek)
      pharmaceuticals: ['grim_reaper']
    });
    expect(grimEebek.pharmaceuticals[0].applied).toBe(true);
  });
});
