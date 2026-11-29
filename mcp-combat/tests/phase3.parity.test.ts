import { describe, expect, it } from 'vitest';
import { chargenCreateCharacter, getEnculturedSkills } from '../../shared/genesis-rules/chargen.js';
import {
  resolveSkillCheck,
  resolveWoundsAndHealing
} from '../../shared/genesis-rules/characterLife.js';
import { calculateStellarTransit } from '../../shared/genesis-rules/flight.js';
import {
  buildAdventureEncounterPayload,
  ADVENTURES_CATALOG,
  STARTER_TEAMS
} from '../../shared/genesis-rules/adventures.js';
import {
  createPresetEncounter,
  previewToHit,
  resolveAttackAndDamage,
  resolveSurprise
} from '../src/engine/index.js';
import { TOOL_DEFINITIONS } from '../src/server/tools.js';
import { EncounterStore } from '../src/state/store.js';

const TOOL_MAP = new Map(TOOL_DEFINITIONS.map((t) => [t.name, t]));

describe('Phase 3: Cross-Module & MCP Tool Deterministic Parity', () => {
  it('matches chargen_create_character MCP tool output identically to shared/genesis-rules/chargen (including Krane Female split & I.G.A.L.)', async () => {
    const store = new EncounterStore();
    const params = {
      name: 'Krell-Vah',
      mode: 'rolled' as const,
      raceKey: 'krane',
      sex: 'Female' as const,
      occupationId: 'militia',
      controlMode: 'aiPC' as const,
      aiDoctrine: 'bodyguard' as const,
      yearsAtIgal: 3,
      igalSkillIds: [1, 2],
      checkXenoDiscipline: true,
      rngSeed: 'parity-krane-seed-1'
    };

    const sharedRes = chargenCreateCharacter(params);
    const mcpRes = await TOOL_MAP.get('chargen_create_character')!.execute(
      {
        character_id: 'krane-parity-1',
        ...params
      },
      store
    );

    const mcpChar = mcpRes.character as any;
    expect(mcpChar.attributes).toEqual(sharedRes.character.attributes);
    expect(mcpChar.vitals.height).toBe(sharedRes.character.vitals!.height);
    expect(mcpChar.vitals.height).toBeGreaterThanOrEqual(2.62);
    expect(mcpChar.vitals.height).toBeLessThanOrEqual(3.16);
    expect(mcpChar.secondaryStats).toEqual(sharedRes.character.secondaryStats);
    expect(mcpChar.damagePoints).toEqual(sharedRes.character.damagePoints);
    expect(mcpChar.enculturedSkills).toEqual(sharedRes.character.enculturedSkills);
    expect((mcpRes.igalSummary as any).coursesTaken).toEqual(sharedRes.igalSummary.coursesTaken);
    expect(mcpRes.xenoSummary).toEqual(sharedRes.xenoSummary);
    expect((mcpRes.mathAudit as any).engine).toBe('theEngine');
    expect((mcpRes.mathAudit as any).rollSource).toBe('seeded');

    // Verify Krane Female encultured skills strictly differ from male Krane defaults
    const names = mcpChar.enculturedSkills.map((s: any) => s.name);
    expect(names).toContain('Logistics');
    expect(names).toContain('Monduan (Southern Krane Native)');
    expect(mcpChar.enculturedSkills).not.toEqual(getEnculturedSkills('krane', 'Male'));
  });

  it('matches flight_calculate_transit MCP tool output identically to shared/genesis-rules/flight', async () => {
    const store = new EncounterStore();
    const sharedFlight = calculateStellarTransit({
      originPreset: 'Sol (Earth / Core Worlds)',
      destPreset: 'Alpha Centauri (Toliman / Proxima)',
      shipPreset: 'Andromedian Class Explorer (Default)',
      isRoundTrip: false
    });

    const mcpFlight = await TOOL_MAP.get('flight_calculate_transit')!.execute(
      {
        originPreset: 'Sol (Earth / Core Worlds)',
        destPreset: 'Alpha Centauri (Toliman / Proxima)',
        shipPreset: 'Andromedian Class Explorer (Default)',
        isRoundTrip: false
      },
      store
    );

    expect(mcpFlight.distLy).toBe('4.373');
    expect(mcpFlight.deltaRatio).toBe('1.3900e-5');
    expect((mcpFlight.warpTime as any).totalHours).toBe('5.33');
    expect((mcpFlight.accelTime as any).totalHours).toBe('3.33');
    expect((mcpFlight.totalTrip as any).totalHours).toBe('8.66');
    expect(mcpFlight.isCrunch).toBe(false);
    expect(mcpFlight.totalSeconds).toBe(sharedFlight.totalSeconds);
    expect((mcpFlight.mathAudit as any).engine).toBe('theEngine');

    // Verify supercritical Court Crunch triggers when DeltaRatio is compressed <= 1.39e-8
    const crunchFlight = calculateStellarTransit({
      originPreset: 'Sol',
      destPreset: 'Carakuss',
      deltaRatioOverride: 1.0e-8,
      astrogation: {
        procedure: 2,
        skillAptitude: 70,
        categoryExperience: 20,
        hazards: ['deltawarp_sensor'],
        manualRoll: 25
      }
    });
    expect(crunchFlight.isCrunch).toBe(true);
    expect(crunchFlight.astrogationCheck?.passed).toBe(true);
    expect(crunchFlight.astrogationCheck?.outcomeTier).toBe('gravity_crunch');
  });

  it('maintains identical Character Life Procedure 2/3 & Pharmaceutical Grim Reaper parity', async () => {
    const store = new EncounterStore();
    const created = chargenCreateCharacter({
      name: 'LowKaa-Scholar',
      mode: 'racial_average',
      raceKey: 'lowkaa',
      checkXenoDiscipline: true,
      manualRolls: [10, 10, 9]
    });

    // Procedure 2 Table #2.1 Skill check
    const lifeRes = await TOOL_MAP.get('character_life_skill_check')!.execute(
      {
        character: created.character as any,
        skillName: 'Computer Programming',
        category: 'TECH',
        procedure: 2,
        totalAdversity: 10,
        baseSkillTimeTurns: 10,
        manualRolls: [12]
      },
      store
    );
    const directRes = resolveSkillCheck({
      character: created.character,
      skillName: 'Computer Programming',
      category: 'TECH',
      procedure: 2,
      totalAdversity: 10,
      baseSkillTimeTurns: 10,
      manualRolls: [12]
    });
    expect(lifeRes.success).toBe(directRes.success);
    expect(lifeRes.effectiveTarget).toBe(directRes.effectiveTarget);

    // Grim Reaper strictly rejected for Low Kaa
    const healLowKaa = await TOOL_MAP.get('character_life_wounds_and_healing')!.execute(
      {
        character: created.character as any,
        pharmaceuticals: ['grim_reaper'],
        segmentKey: 'upperTorso'
      },
      store
    );
    const directHeal = resolveWoundsAndHealing({
      character: created.character,
      pharmaceuticals: ['grim_reaper'],
      segmentKey: 'upperTorso'
    });
    expect(healLowKaa.pharmaceuticals).toEqual(directHeal.pharmaceuticals);
    expect((healLowKaa.pharmaceuticals as any)[0].applied).toBe(false);
  });

  it('reproduces Carakuss Dawn Ambush benchmark numbers identically across engine and MCP', async () => {
    const enc = createPresetEncounter('carakuss', 3);
    const surprised = resolveSurprise(enc, { useCanonicalExample: true }).state;
    const preview = previewToHit(surprised, { attackerId: 'vaughn', targetId: 'nixole' });
    expect(preview.marksmanship).toBe(61);
    expect(preview.baseToHit).toBe(78);
    expect(preview.percentAgainst).toBe(15);
    expect(preview.netToHit).toBe(63);

    const attack = resolveAttackAndDamage(surprised, {
      attackerId: 'vaughn',
      targetId: 'nixole',
      aimedSegment: 'rightArm',
      manualRolls: { hitD100: 35 }
    });
    expect(attack.damage?.rawDamage).toBe(27);
    expect(attack.damage?.netDamage).toBe(27);
    expect(attack.damage?.pctDamage).toBe(123);
    expect(attack.damage?.organDamage?.circulatoryPct).toBe(308);

    // Adventure Setup payload produces valid encounter using shared STARTER_TEAMS
    const payload = buildAdventureEncounterPayload({
      team: STARTER_TEAMS[2],
      characters: STARTER_TEAMS[2].members as any,
      adventure: ADVENTURES_CATALOG[2],
      scene: ADVENTURES_CATALOG[2].scenes[0]
    });
    expect(payload.encounterState.combatants.length).toBe(3);
  });
});
