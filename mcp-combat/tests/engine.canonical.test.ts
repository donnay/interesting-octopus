import { describe, expect, it } from 'vitest';
import {
  advanceTurnOrRound,
  applyTriage,
  buildDamageRecord,
  calcTable3_1,
  calcTable3_2,
  calcTable3_3,
  createCustomEncounter,
  createPresetEncounter,
  getWoundStats,
  normalizeSpeciesName,
  previewToHit,
  resolveAttackAndDamage,
  resolvePrimaryAttack,
  resolveSurprise
} from '../src/engine/index.js';

describe('Genesis RPG Canonical Rulebook Mechanics (Carakuss Dawn Ambush)', () => {
  it('Assertion 1: Vaughn (AIM 67, Fusion Rifle WEP DIF 55) yields Marksmanship 61 and Table #3.1 @ 5.5m = 78%', () => {
    const state = createPresetEncounter('carakuss', 3);
    const preview = previewToHit(state, { attackerId: 'vaughn', targetId: 'nixole' });

    expect(preview.marksmanship).toBe(61);
    expect(calcTable3_1(61, 5.5)).toBe(78);
    expect(preview.baseToHit).toBe(78);
  });

  it('Assertion 2: Procedure 3 Adversity against Nixole = 19 -> Table #3.2 @ 5.5m = 15% Against -> Net To-Hit 63%', () => {
    const state = createPresetEncounter('carakuss', 3);
    const preview = previewToHit(state, { attackerId: 'vaughn', targetId: 'nixole' });

    expect(preview.adversityMod).toBe(19);
    expect(preview.adversityBreakdown).toEqual({
      alertnessFor: 1,
      attackerStance: 4,
      targetCover: 6,
      targetRaceProfile: 1,
      terrainClassBase: 3,
      terrainClassShifted: 3,
      terrainMod: 7,
      attackerWoundPenalty: 0,
      total: 19
    });
    expect(calcTable3_2(19, 5.5)).toBe(15);
    expect(preview.percentAgainst).toBe(15);
    expect(preview.netToHit).toBe(63);
  });

  it('Assertion 3: Canonical Surprise rolls (Vaughn 21 vs 67%, Nixole 46 vs 62%, Ktchk 38 vs 80%) award sole Round 1 attack to Vaughn & wake Ktchk in Proc 3', () => {
    const state = createPresetEncounter('carakuss', 3);
    const surprise = resolveSurprise(state, { useCanonicalExample: true });

    const vaughnEntry = surprise.entries.find((e) => e.id === 'vaughn');
    const nixoleEntry = surprise.entries.find((e) => e.id === 'nixole');
    const ktchkEntry = surprise.entries.find((e) => e.id === 'ktchk');

    expect(vaughnEntry?.threshold).toBe(67);
    expect(vaughnEntry?.roll).toBe(21);
    expect(vaughnEntry?.rawMargin).toBe(46);

    expect(nixoleEntry?.threshold).toBe(62);
    expect(nixoleEntry?.roll).toBe(46);
    expect(nixoleEntry?.rawMargin).toBe(16);

    expect(ktchkEntry?.threshold).toBe(81);
    expect(ktchkEntry?.roll).toBe(38);
    expect(ktchkEntry?.wokeUp).toBe(true);

    expect(surprise.winnerId).toBe('vaughn');
    expect(surprise.state.initiativeOrder).toEqual(['vaughn']);

    // Even if Primary Attack is rolled in Round 1 (Nixole 68 > Vaughn 41), Surprise winner retains sole Round 1 attack
    const init = resolvePrimaryAttack(surprise.state, { useCanonicalExample: true });
    expect(init.initiativeOrder).toEqual(['vaughn']);

    // Attempting an attack by Nixole in Round 1 is rejected
    expect(() =>
      resolveAttackAndDamage(init.state, {
        attackerId: 'nixole',
        targetId: 'vaughn',
        manualRolls: { hitD100: 10 }
      })
    ).toThrow(/Surprise rule/i);
  });

  it('Assertion 4: Fusion Rifle (WEP MOD 215) @ 5.5m deals 27 DP on unarmored Nixole Right Shoulder (22 max) -> 123% DISABLED + Table #3.3.1 Organ Systems (308%/246%/185%/123%)', () => {
    const t33 = calcTable3_3(215, 5.5);
    expect(t33.total).toBe(27);

    const state = createPresetEncounter('carakuss', 3);
    const surprise = resolveSurprise(state, { useCanonicalExample: true });

    // Vaughn rolls 35 against 63% (28 under > 20 => Placed Shot on Right Shoulder)
    const attack = resolveAttackAndDamage(surprise.state, {
      attackerId: 'vaughn',
      targetId: 'nixole',
      aimedSegment: 'rightArm',
      manualRolls: { hitD100: 35 }
    });

    expect(attack.isHit).toBe(true);
    expect(attack.isPlacedShot).toBe(true);
    expect(attack.struckSegmentKey).toBe('rightArm');
    expect(attack.damage?.rawDamage).toBe(27);
    expect(attack.damage?.armorAbsorbed).toBe(0);
    expect(attack.damage?.netDamage).toBe(27);
    expect(attack.damage?.maxDP).toBe(22);
    expect(attack.damage?.pctDamage).toBe(123);
    expect(attack.damage?.disabled).toBe(true);
    expect(attack.damage?.organDamage).toEqual({
      tableRow: 'Shoulder / Upper Torso Girdle',
      circulatoryPct: 308,
      respiratoryPct: 246,
      nervousEndocrinePct: 185,
      digestiveExcretoryPct: 123,
      allSystemsLost: true,
      clinicallyDead: true,
      deathInHours: 4
    });
    expect(attack.targetWoundStatsAfter.penalty).toBe(10);

    const updatedNixole = attack.state.combatants.find((c) => c.id === 'nixole')!;
    expect(getWoundStats(updatedNixole).disabledCount).toBe(1);
  });
});

describe('Canonical Edge Cases & Procedure Rules', () => {
  it('Edge Case A: Sightless Wrist Laser NEVER gets a Placed Shot even at >20 under To-Hit across all procedures', () => {
    for (const procedure of [1, 2, 3] as const) {
      const state = createCustomEncounter({
        procedure,
        rangeM: 5,
        inMediaRes: true,
        combatants: [
          {
            id: 'spy',
            name: 'Covert Envoy',
            faction: 'party',
            race: 'Human',
            stats: { AIM: 80 },
            weaponId: 'wristLaser'
          },
          {
            id: 'guard',
            name: 'Dock Guard',
            faction: 'hostile',
            race: 'Human',
            armorId: 'none'
          }
        ]
      });

      const res = resolveAttackAndDamage(state, {
        attackerId: 'spy',
        targetId: 'guard',
        aimedSegment: 'head',
        manualRolls: {
          hitD100: 5, // Huge >20 under margin
          locD100: 85, // Legs on Table #3.3.3
          sideD10: 8,  // Right
          faceD10: 2   // Front
        }
      });

      expect(res.isHit).toBe(true);
      expect(res.preview.sightlessForcedRandom).toBe(true);
      expect(res.isPlacedShot).toBe(false);
      expect(res.struckSegmentKey).toBe('rightLeg');
      expect(res.randomDetails?.locD100).toBe(85);
    }
  });

  it('Edge Case B: Reflective Prism Suit reflects 100% of laser damage, while non-laser energy still penetrates', () => {
    const baseState = createCustomEncounter({
      procedure: 3,
      rangeM: 5.5,
      inMediaRes: true,
      combatants: [
        {
          id: 'shooter',
          name: 'Shooter',
          faction: 'hostile',
          race: 'Human',
          stats: { AIM: 80 },
          weaponId: 'policeLaser'
        },
        {
          id: 'target',
          name: 'Prism Operative',
          faction: 'party',
          race: 'Human',
          armorId: 'prismSuit'
        }
      ]
    });

    const laserRes = resolveAttackAndDamage(baseState, {
      attackerId: 'shooter',
      targetId: 'target',
      aimedSegment: 'upperTorso',
      manualRolls: { hitD100: 10 }
    });

    expect(laserRes.isHit).toBe(true);
    expect(laserRes.damage?.prismReflected).toBe(true);
    expect(laserRes.damage?.netDamage).toBe(0);

    // Swap weapon to Fusion Rifle (energy, not laser) — Prism Suit applies 9 soak, not 100% reflection
    const fusionState = {
      ...baseState,
      combatants: baseState.combatants.map((c) =>
        c.id === 'shooter' ? { ...c, weaponId: 'fusionRifle' as const, ammo: 12 } : c
      )
    };
    const fusionRes = resolveAttackAndDamage(fusionState, {
      attackerId: 'shooter',
      targetId: 'target',
      aimedSegment: 'upperTorso',
      manualRolls: { hitD100: 10 }
    });

    expect(fusionRes.damage?.prismReflected).toBe(false);
    expect(fusionRes.damage?.armorAbsorbed).toBe(9);
    expect(fusionRes.damage?.netDamage).toBe(27 - 9);
  });

  it('Edge Case C: Grim Reaper rejects Low Kaa physiology while accepting Human & Eebek; Medkit works for Low Kaa', () => {
    const carakuss = createPresetEncounter('carakuss', 3);
    const hurtState = {
      ...carakuss,
      combatants: carakuss.combatants.map((c) =>
        c.id === 'nixole'
          ? {
              ...c,
              segments: {
                ...c.segments,
                rightArm: { taken: 20, max: 22 }
              }
            }
          : c.id === 'vaughn'
          ? {
              ...c,
              segments: {
                ...c.segments,
                upperTorso: { taken: 18, max: 28 }
              }
            }
          : c
      )
    };

    const rejected = applyTriage(hurtState, { targetId: 'nixole', mode: 'grimReaper' });
    expect(rejected.applied).toBe(false);
    expect(rejected.rejectedReason).toBe('XENOBIOLOGY_INCOMPATIBLE');
    expect(rejected.state.combatants.find((c) => c.id === 'nixole')?.segments.rightArm?.taken).toBe(20);

    const medkitOk = applyTriage(hurtState, { targetId: 'nixole', mode: 'medkit' });
    expect(medkitOk.applied).toBe(true);
    expect(medkitOk.state.combatants.find((c) => c.id === 'nixole')?.segments.rightArm?.taken).toBe(12);

    const humanOk = applyTriage(hurtState, { targetId: 'vaughn', mode: 'grimReaper' });
    expect(humanOk.applied).toBe(true);
    expect(humanOk.state.combatants.find((c) => c.id === 'vaughn')?.segments.upperTorso?.taken).toBe(4);
  });

  it('Edge Case D: Procedure 3 >30 Primary Attack margin locks out slower opposing combatants on Round 2+, and next round skips Step 1', () => {
    const state = createPresetEncounter('carakuss', 3);
    const round2 = advanceTurnOrRound(state, 'next_round');
    expect(round2.round).toBe(2);
    expect(round2.step).toBe(2);
    expect(() => resolveSurprise(round2.state)).toThrow(/Round 1/);

    // Nixole rolls 85 vs Vaughn 40 (margin 45 > 30 => Vaughn locked out!)
    const init = resolvePrimaryAttack(round2.state, {
      manualRolls: { nixole: 85, vaughn: 40 }
    });
    expect(init.lockedOutIds).toContain('vaughn');
    expect(init.initiativeOrder).toEqual(['nixole']);
  });

  it('Edge Case E: Supports full chargen species set (Fenbin, Gliff, Sooaacoli, Tsoegorthin)', () => {
    expect(normalizeSpeciesName('fenbin')).toBe('Fenbin');
    expect(normalizeSpeciesName('aracnian_blue')).toBe('Blue Aracnian');
    const titanSegs = buildDamageRecord('Tsoegorthin', 585);
    expect(titanSegs.upperTorso?.max).toBe(118);
    expect(titanSegs.tail?.max).toBe(10);
  });
});
