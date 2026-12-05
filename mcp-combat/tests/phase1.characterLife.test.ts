import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createCaudexMachinaMcpServer, EncounterStore } from '../src/index.js';
import {
  applyRacialAging,
  awardOrSpendPerformancePoints,
  calcPerceivedColdTempC,
  calcPerceivedHeatTempC,
  getCharacterMetrics,
  lookupTable2_10Heat,
  lookupTable2_10PlusCold,
  resolveAttributeCheck,
  resolveEncumbranceAndTravel,
  resolveSkillCheck,
  resolveWoundsAndHealing
} from '../../shared/genesis-rules/characterLife.js';

const BASE_HUMAN = {
  id: 'bixx-1',
  name: 'Bixx',
  raceKey: 'human',
  sex: 'Male',
  attributes: { ps: 50, ag: 50, co: 50, pr: 50, ws: 50, it: 50, mc: 50, in: 50 },
  vitals: { age: 25, occupationName: 'Explorer (Scout)', wealth: 500 }
};

describe('Phase 1: Character Life Deterministic Rules & MCP Tools (theEngine)', () => {
  it('reproduces Bixx Heat Exposure textbook example (33.5°C -> Table #2.10)', () => {
    const metrics = getCharacterMetrics(BASE_HUMAN, { armorId: 'none' });
    const heat = calcPerceivedHeatTempC(
      {
        airTempC: 43,
        humidityPct: 71,
        windKmh: 30,
        shade: 'light',
        cooling: 'alcohol',
        clothingMode: 'light_clothing',
        loadKg: 10,
        underStress: false
      },
      metrics
    );
    expect(heat.perceivedTempC).toBe(33.5);
    const t210 = lookupTable2_10Heat(heat.perceivedTempC);
    expect(t210.bracketC).toBe(35);
    expect(t210.movePenaltyPct).toBe(35);
    expect(t210.perPenaltyPct).toBe(30);
    expect(t210.aimPenaltyPct).toBe(25);
    expect(t210.brawlPenaltyPct).toBe(20);
    expect(t210.h2oMultiplier).toBe(1.5);
  });

  it('resolves environmental & opposed Attribute checks with Efficiency, segment AP, and +1 ATTR tick', () => {
    const damagedBixx = {
      ...BASE_HUMAN,
      damagePoints: {
        rightArm: { name: 'Right Arm', base: 27, current: 13.5, max: 27 } // 50% AP
      }
    };
    const env = resolveAttributeCheck({
      mode: 'environmental',
      attribute: 'PS',
      character: damagedBixx,
      efficiencyMultiplier: 0.5,
      segmentKey: 'rightArm',
      manualRolls: [12]
    });
    expect(env.effectiveAttribute).toBe(13); // round(50 * 0.5 * 0.5)
    expect(env.passed).toBe(true);
    expect(env.performanceTickAwarded).toEqual({ category: 'ATTR', amount: 1 });
    expect(env.updatedCharacter.vitals?.performancePoints?.ATTR).toBe(1);
    expect(env.mathAudit.engine).toBe('theEngine');
    expect(env.mathAudit.rollSource).toBe('manual');

    const strongOpponent = {
      id: 'krane-1',
      name: 'Krrk',
      raceKey: 'krane',
      sex: 'Male',
      attributes: { ps: 235, ag: 25, co: 105, pr: 35, ws: 40, it: 40, mc: 40, in: 40 }
    };
    const opposed = resolveAttributeCheck({
      mode: 'opposed',
      attribute: 'PS',
      character: BASE_HUMAN,
      opponent: strongOpponent,
      manualRolls: [40, 90] // Bixx margin = 50-40=10, Krane margin = 235-90=145 -> Krane wins
    });
    expect(opposed.winnerName).toBe('Krrk');
    expect(opposed.updatedOpponent?.vitals?.performancePoints?.ATTR).toBe(1);
  });

  it('resolves Skill Checks across Procedures 1, 2 (Table #2.1), and 3 (Xeno + Focus + PP) with category ticks', () => {
    // Procedure 1: roll 32 + adv 10 = 42 <= 55
    const proc1 = resolveSkillCheck({
      character: BASE_HUMAN,
      skillName: 'Survival Science',
      skillCategory: 'NON-TECH',
      procedure: 1,
      skillAptitude: 55,
      totalAdversity: 10,
      baseSkillTimeTurns: 20,
      manualRolls: [32]
    });
    expect(proc1.passed).toBe(true);
    expect(proc1.timeRequiredTurns).toBeGreaterThan(0);
    expect(proc1.performanceTickAwarded).toEqual({ category: 'NON-TECH', amount: 1 });

    // Procedure 2: Table #2.1 lookup for Aptitude 60 + CatExp 40 = 100 at Adversity 2 -> 45%
    const proc2 = resolveSkillCheck({
      character: BASE_HUMAN,
      skillName: 'Mechanics',
      skillCategory: 'TECH',
      procedure: 2,
      skillAptitude: 60,
      categoryExperience: 40,
      totalAdversity: 2,
      baseSkillTimeTurns: 90,
      manualRolls: [44]
    });
    expect(proc2.effectiveTarget).toBe(45);
    expect(proc2.table2_1Value).toBe(45);
    expect(proc2.timeRequiredTurns).toBe(2); // 90 / 45 = 2 turns
    expect(proc2.passed).toBe(true);
    expect(proc2.updatedCharacter.vitals?.performancePoints?.TECH).toBe(1);

    // Procedure 3: Xeno-Discipline checks Table #2.1 AND Focus check; fails if Focus fails
    const proc3 = resolveSkillCheck({
      character: BASE_HUMAN,
      skillName: 'Latagrea: Accelerate',
      skillCategory: 'XENO',
      procedure: 3,
      skillAptitude: 80,
      categoryExperience: 20,
      totalAdversity: 1,
      xenoAvailablePowerPoints: 40,
      xenoPowerPointsExpended: 8,
      xenoExperiencePoints: 20, // Table #2.2 -> 49% Focus
      manualRolls: [20, 65] // Passes Table #2.1, fails 49% Focus
    });
    expect(proc3.passed).toBe(false);
    expect(proc3.focusTargetPct).toBe(49);
    expect(proc3.focusPassed).toBe(false);
    expect(proc3.xenoPowerPointsRemaining).toBe(32);
    expect(proc3.performanceTickAwarded).toEqual({ category: 'XENO', amount: 1 });
  });

  it('computes Newtonian travel equations and exact inverse Efficiency (1.0 -> 0.5 -> 0.25)', () => {
    // Rated load = PS/2 = 25 kg; Table #2.9 Move 50, Weight 50 -> (50*2.4)/50 = 2.4h
    const doubleWeightDoubleTime = resolveEncumbranceAndTravel({
      character: BASE_HUMAN,
      solveFor: 'distance',
      velocityKmh: 4,
      durationHours: 4.8, // 2x 2.4h rated endurance at 50 kg
      extraMassKg: 50,    // 2x 25 kg rated load
      previewAttributeScore: 80
    });
    expect(doubleWeightDoubleTime.distanceKm).toBe(19.2);
    expect(doubleWeightDoubleTime.efficiencyMultiplier).toBe(0.25);
    expect(doubleWeightDoubleTime.effectiveAttributePreview).toBe(20); // 80 * 0.25

    const solveT = resolveEncumbranceAndTravel({
      character: BASE_HUMAN,
      solveFor: 'time',
      distanceKm: 24,
      velocityKmh: 6,
      extraMassKg: 10
    });
    expect(solveT.durationHours).toBe(4);
    expect(solveT.efficiencyMultiplier).toBe(1);
  });

  it('resolves Table #3-25.1 / #3-25 wounds (<0 instant ghost pain vs >=0 daily DP recovery) & Grim Reaper gate', () => {
    // Genetic surgery (-15) + sterile hospital (-5) + Eebek (-4) + bruise (-2) -> mod < 0 -> instant heal!
    const instant = resolveWoundsAndHealing({
      character: { ...BASE_HUMAN, raceKey: 'eebek' },
      damageDpInflicted: 10,
      damageType: 'bruise_bludgeon',
      treatmentTier: 'genetic_surgery',
      environmentTier: 'hospital_sterile'
    });
    expect(instant.healedInstantly).toBe(true);
    expect(instant.ghostPainFlag).toBe(true);
    expect(instant.remainingDamageDp).toBe(0);

    // Untreated field wound + Low Kaa trying Grim Reaper -> rejected xenobiology
    const lowKaa = { ...BASE_HUMAN, raceKey: 'lowkaa', attributes: { ...BASE_HUMAN.attributes, co: 40 } };
    const prolonged = resolveWoundsAndHealing({
      character: lowKaa,
      segmentKey: 'upperTorso',
      damageDpInflicted: 16,
      damageType: 'projectile',
      treatmentTier: 'first_aid',
      environmentTier: 'field_camp',
      daysElapsed: 3,
      burnIntensity: 2.3,
      pharmaceuticals: ['grim_reaper', 'bioxin'],
      manualRolls: [15]
    });
    expect(prolonged.healedInstantly).toBe(false);
    expect(prolonged.healingSchedule.days).toBeGreaterThanOrEqual(7);
    expect(prolonged.burnResult?.burnSeverityPct).toBe(23);
    expect(prolonged.pharmaceuticals.find((p) => p.id === 'grim_reaper')?.applied).toBe(false);
    expect(prolonged.pharmaceuticals.find((p) => p.id === 'bioxin')?.applied).toBe(true);
  });

  it('enforces strict Performance Point category isolation (1:1 Exp, 5:1 Skill, 10:1 Attr) and Table #2.8 aging', async () => {
    // Reject cross-category spend
    expect(() =>
      awardOrSpendPerformancePoints({
        character: { ...BASE_HUMAN, vitals: { performancePoints: { COM: 10 } } },
        action: 'spend',
        category: 'COM',
        points: 5,
        spendTargetType: 'skill_aptitude',
        targetSkillNameOrId: 'Mechanics' // Belongs to TECH!
      })
    ).toThrow(/Category Isolation Violation/i);

    // Valid 10:1 Attribute spend & 5:1 Skill Aptitude spend
    const attrSpend = awardOrSpendPerformancePoints({
      character: { ...BASE_HUMAN, vitals: { performancePoints: { ATTR: 10, COM: 5 } } },
      action: 'spend',
      category: 'ATTR',
      points: 10,
      spendTargetType: 'attribute',
      targetAttribute: 'PS'
    });
    expect(attrSpend.updatedCharacter.attributes?.ps).toBe(51);

    // Table #2.8 Human aging 32 -> 62 (Adult -> Middle-Aged)
    const aged = applyRacialAging({
      character: { ...BASE_HUMAN, vitals: { ...BASE_HUMAN.vitals, age: 32 } },
      targetAge: 62
    });
    expect(aged.previousBracket).toBe('Adult');
    expect(aged.newBracket).toBe('Middle-Aged');
    expect(aged.updatedCharacter.attributes?.ps).toBe(45);
    expect(aged.updatedCharacter.attributes?.ws).toBe(55);

    // MCP InMemory Transport test calling Character Life tool over protocol
    const store = new EncounterStore();
    const server = createCaudexMachinaMcpServer(store);
    const client = new Client({ name: 'phase1-test', version: '1.0.0' });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    const mcpRes = await client.callTool({
      name: 'character_life_encumbrance_and_travel',
      arguments: {
        character: BASE_HUMAN,
        solveFor: 'distance',
        velocityKmh: 5,
        durationHours: 2,
        extraMassKg: 10
      }
    });
    const parsed = JSON.parse((mcpRes.content as Array<{ text: string }>)[0].text);
    expect(parsed.distanceKm).toBe(10);
    expect(parsed.efficiencyMultiplier).toBe(1);
    expect(parsed.firestoreSync.synced).toBe(false);
    await Promise.all([client.close(), server.close()]);
  });

  it('resolves Regulum+ Table #2.10+ & #2.11+ Cold Exposure, Skill/Travel parity, and exposes resource metadata', async () => {
    const metrics = getCharacterMetrics(BASE_HUMAN, { armorId: 'none' });
    const cold = calcPerceivedColdTempC(
      {
        airTempC: -32,
        windKmh: 35,
        clothingMode: 'heavy_cold_clothing',
        shelter: 'none'
      },
      metrics
    );
    expect(cold.windChillC).toBe(-48);
    expect(cold.perceivedTempC).toBe(-33);

    const t210Cold = lookupTable2_10PlusCold(cold.perceivedTempC);
    expect(t210Cold.bracketC).toBe(-35);
    expect(t210Cold.agAimPenaltyPct).toBe(35);
    expect(t210Cold.movePenaltyPct).toBe(30);
    expect(t210Cold.perPenaltyPct).toBe(25);
    expect(t210Cold.brawlPenaltyPct).toBe(20);
    expect(t210Cold.frostbiteRiskPctPerHour).toBe(20);
    expect(t210Cold.immobilized).toBe(false);

    expect(lookupTable2_10PlusCold(0).agAimPenaltyPct).toBe(0);
    expect(lookupTable2_10PlusCold(-100).immobilized).toBe(true);

    // Skill check with sub-zero perceivedTempC applies Regulum+ Table #2.10+ AG penalty
    const coldSkill = resolveSkillCheck({
      character: BASE_HUMAN,
      skillName: 'Survival Science',
      skillCategory: 'NON-TECH',
      procedure: 1,
      skillAptitude: 75,
      totalAdversity: 0,
      perceivedTempC: -33,
      heatImpactKind: 'AG',
      manualRolls: [35]
    });
    expect(coldSkill.effectiveTarget).toBe(40); // 75 - 35 AG/AIM penalty
    expect(coldSkill.coldModifiers?.bracketC).toBe(-35);
    expect(coldSkill.heatModifiers).toBeNull();
    expect(coldSkill.mathAudit.tablesConsulted).toContain('Regulum+ Table #2.10+ Cold');

    // Encumbrance & travel with sub-zero airTempC scales walk speed by Table #2.10+ MOVE penalty (-30%)
    const coldMarch = resolveEncumbranceAndTravel({
      character: BASE_HUMAN,
      airTempC: -32,
      windKmh: 35,
      coldClothingMode: 'heavy_cold_clothing',
      durationHours: 2
    });
    expect(coldMarch.coldModifiers?.bracketC).toBe(-35);
    expect(coldMarch.coldModifiers?.movePenaltyPct).toBe(30);
    // Human MOVE=50 -> base 4.5 km/h * (1 - 0.30) = 3.15 km/h * 2h = 6.3 km
    expect(coldMarch.velocityKmh).toBe(3.15);
    expect(coldMarch.distanceKm).toBe(6.3);
    expect(coldMarch.mathAudit.tablesConsulted).toContain('Regulum+ Table #2.10+ Cold');
    expect(coldMarch.mathAudit.tablesConsulted).toContain('Regulum+ Table #2.11+ Daily Cold Exposure');

    // MCP resource demarcates REG_PLUS cleanly under REGULUM_PLUS_EXPANSIONS
    const store = new EncounterStore();
    const server = createCaudexMachinaMcpServer(store);
    const client = new Client({ name: 'phase1-cold-test', version: '1.0.0' });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(st), client.connect(ct)]);

    const res = await client.readResource({ uri: 'genesis://tables/character-life' });
    const tablesJson = JSON.parse((res.contents[0] as { text: string }).text);
    expect(tablesJson.REGULUM_PLUS_EXPANSIONS.canonStatus).toContain('non-canonical');
    expect(tablesJson.REGULUM_PLUS_EXPANSIONS.TABLE_2_10_PLUS_COLD_ROWS).toHaveLength(21);
    await Promise.all([client.close(), server.close()]);
  });
});
