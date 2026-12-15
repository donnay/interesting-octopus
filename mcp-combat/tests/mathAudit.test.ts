import { describe, expect, it } from 'vitest';
import {
  applyTriage,
  buildActionApMathAudit,
  buildAttackResolutionMathAudit,
  buildPrimaryAttackMathAudit,
  buildSurpriseMathAudit,
  buildToHitPreviewMathAudit,
  buildTriageMathAudit,
  createPresetEncounter,
  previewToHit,
  resolveAttackAndDamage,
  resolvePrimaryAttack,
  resolveSurprise
} from '../src/engine/index.js';

describe('MCP Combat mathAudit Builders (All 6 Steps & Edge Cases)', () => {
  it('buildSurpriseMathAudit emits rollsUsed, Surprise tables, and manual rollSource for canonical example', () => {
    const state = createPresetEncounter('carakuss', 3);
    const res = resolveSurprise(state, { useCanonicalExample: true });
    const audit = buildSurpriseMathAudit({
      procedure: state.procedure,
      entries: res.entries,
      winnerId: res.winnerId,
      useCanonicalExample: true
    });

    expect(audit.engine).toBe('theEngine');
    expect(audit.ruleset).toBe('Caudex Regulum');
    expect(audit.rollSource).toBe('manual');
    expect(audit.rollsUsed.length).toBeGreaterThanOrEqual(2);
    expect(audit.tablesConsulted.some((t) => t.includes('Surprise'))).toBe(true);
    expect(audit.formulas.length).toBeGreaterThan(0);
  });

  it('buildPrimaryAttackMathAudit emits initiative rolls, lockout rule, and manual rollSource for Step 2', () => {
    const state = createPresetEncounter('carakuss', 3);
    const manualRolls = { vaughn: 82, nixole: 45 };
    const res = resolvePrimaryAttack(state, { manualRolls });
    const audit = buildPrimaryAttackMathAudit({
      procedure: state.procedure,
      rolls: res.rolls,
      lockedOutIds: res.lockedOutIds,
      manualRolls
    });

    expect(audit.engine).toBe('theEngine');
    expect(audit.rollSource).toBe('manual');
    expect(audit.rollsUsed).toHaveLength(2);
    expect(audit.tablesConsulted).toContain('Combat Step 2 (Primary Attack / Initiative)');
    expect(audit.formulas.some((f) => f.includes('Procedure 3 Lockout Rule'))).toBe(true);
    expect(audit.effectiveTarget).toBe(52); // 82 - 30
  });

  it('buildActionApMathAudit emits Table #3.5.3 AP spent and remaining AP for Step 3', () => {
    const audit = buildActionApMathAudit({
      procedure: 3,
      action: 'aimedFire',
      apSpent: 15,
      apRemaining: 40,
      rangeM: 5.5,
      description: 'Vaughn spends 15 AP for Aimed Fire (40 AP remaining).'
    });

    expect(audit.engine).toBe('theEngine');
    expect(audit.tablesConsulted).toContain('Table #3.5.3 (Agility Point Action Costs)');
    expect(audit.modifiers.some((m) => m.label === 'AP Spent' && m.value === -15)).toBe(true);
    expect(audit.effectiveTarget).toBe(40);
  });

  it('buildToHitPreviewMathAudit emits Table #3.1, #3.2, and effectiveTarget for Step 4 preview', () => {
    const state = createPresetEncounter('carakuss', 3);
    const preview = previewToHit(state, { attackerId: 'vaughn', targetId: 'nixole' });
    const audit = buildToHitPreviewMathAudit(preview);

    expect(audit.effectiveTarget).toBe(63);
    expect(audit.tablesConsulted).toEqual(
      expect.arrayContaining(['Table #3.1 (Base To-Hit)', 'Table #3.2 (Percent Against)'])
    );
    expect(audit.formulas.some((f) => f.includes('Net To-Hit = 78% - 15% = 63%'))).toBe(true);
  });

  it('buildAttackResolutionMathAudit handles MISS cleanly with 1 roll and no damage tables', () => {
    const state = createPresetEncounter('carakuss', 3);
    const manualRolls = { hitD100: 95 };
    const res = resolveAttackAndDamage(state, {
      attackerId: 'vaughn',
      targetId: 'nixole',
      manualRolls
    });
    const audit = buildAttackResolutionMathAudit(res, manualRolls);

    expect(res.isHit).toBe(false);
    expect(audit.rollSource).toBe('manual');
    expect(audit.rollsUsed).toHaveLength(1);
    expect(audit.rollsUsed[0]).toMatchObject({ sides: 100, value: 95, source: 'manual' });
    expect(audit.tablesConsulted).not.toContain('Table #3.3 (Weapon Damage)');
    expect(audit.formulas.some((f) => f.includes('=> MISS'))).toBe(true);
  });

  it('buildAttackResolutionMathAudit handles non-placed HIT with Table #3.3.3 random hit location (4 rolls)', () => {
    const state = createPresetEncounter('carakuss', 3);
    const manualRolls = { hitD100: 55, locD100: 42, sideD10: 3, faceD10: 7 };
    const res = resolveAttackAndDamage(state, {
      attackerId: 'vaughn',
      targetId: 'nixole',
      manualRolls
    });
    const audit = buildAttackResolutionMathAudit(res, manualRolls);

    expect(res.isHit).toBe(true);
    expect(res.isPlacedShot).toBe(false);
    expect(res.randomDetails).toBeTruthy();
    expect(audit.rollSource).toBe('manual');
    expect(audit.rollsUsed).toHaveLength(4);
    expect(audit.tablesConsulted).toEqual(
      expect.arrayContaining([
        'Table #3.3.3 (Random Hit Location)',
        'Table #3.3 (Weapon Damage)'
      ])
    );
    expect(audit.formulas.some((f) => f.includes('Hit Location:'))).toBe(true);
  });

  it('buildTriageMathAudit records both applied medkit and rejected xenobiology Grim Reaper', () => {
    const state = createPresetEncounter('carakuss', 3);
    const medkitRes = applyTriage(state, { targetId: 'nixole', mode: 'medkit' });
    const medkitAudit = buildTriageMathAudit(medkitRes);
    expect(medkitAudit.effectiveTarget).toBe(medkitRes.healAmount);
    expect(medkitAudit.modifiers.some((m) => m.label === 'Triage Mode' && m.value === 'medkit')).toBe(true);

    const grimRes = applyTriage(state, { targetId: 'nixole', mode: 'grimReaper' });
    const grimAudit = buildTriageMathAudit(grimRes);
    expect(grimRes.applied).toBe(false);
    expect(grimAudit.effectiveTarget).toBe(0);
    expect(grimAudit.modifiers.some((m) => String(m.value).includes('rejected'))).toBe(true);
  });
});
