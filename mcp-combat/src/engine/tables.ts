import type { Combatant, CombatTableProvider, SegmentKey, Table33Part } from './types.js';

/**
 * Simulates Table #3.1 (Marksmanship vs. Range in meters -> Base Percent To Hit)
 * Calibrated to hit the exact canonical Combat Example: Marksmanship 61 @ 5.5m = 78%!
 */
export function calcTable3_1(marksmanship: number, rangeM: number): number {
  const r = Math.max(0.5, rangeM);
  let factor: number;
  if (r <= 15) {
    // At 5.5m: 1 + (15 - 5.5) * 0.0293 = 1.27835 -> 61 * 1.27835 = 77.98 -> 78!
    factor = 1 + (15 - r) * 0.0293;
  } else {
    // Smooth logarithmic drop-off past 15m
    factor = Math.max(0.25, 1 - Math.log10(r / 15) * 0.38);
  }
  return Math.min(99, Math.max(5, Math.round(marksmanship * factor)));
}

/**
 * Simulates Table #3.2 (Adversity Modifier vs. Range -> Percent Against)
 * Calibrated to hit the exact canonical Combat Example: Adversity 19 @ 5.5m = 15%!
 */
export function calcTable3_2(adversityMod: number, rangeM: number): number {
  if (adversityMod <= 0) return 0;
  const r = Math.max(0.5, rangeM);
  // At 5.5m: 19 * (0.76 + 5.5 * 0.005) = 19 * 0.7875 = 14.9625 -> 15!
  const scale = 0.76 + Math.min(r, 120) * 0.005;
  return Math.max(0, Math.round(adversityMod * scale));
}

/**
 * Simulates Table #3.3 (Weapon Modifier vs. Range -> Tissue Damage Points)
 * Decomposes Wep Mod into canonical table columns [500,400,300,200,100,90..1]
 * using Noel Clarke's inverse power curve (0.33 * col * range^-0.575).
 * For Fusion Rifle Wep Mod 215 @ 5.5m -> (200->25) + (10->1) + (5->1) = 27 DP!
 */
export function calcTable3_3(
  wepMod: number,
  rangeM: number
): { total: number; parts: Table33Part[] } {
  const cols = [500, 400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 5, 4, 3, 2, 1];
  let rem = Math.max(1, Math.round(wepMod));
  const r = Math.max(0.25, rangeM);
  const parts: Table33Part[] = [];
  let total = 0;

  for (const c of cols) {
    while (rem >= c) {
      const val = Math.round(0.33 * c * Math.pow(r, -0.575));
      parts.push({ col: c, dmg: val });
      total += val;
      rem -= c;
    }
  }
  return { total: Math.max(1, total), parts };
}

/**
 * Resolves Table #3.3.3 Random Hit Location based on 1:100sd + Left/Right 1:10sd + Front/Back 1:10sd
 */
export function resolveRandomHitSegment(
  combatant: Pick<Combatant, 'race' | 'segments'>,
  d100Roll: number,
  lrD10: number,
  fbD10: number
): { key: SegmentKey; side: 'Left' | 'Right'; facing: 'Front' | 'Back' } {
  const side: 'Left' | 'Right' = lrD10 <= 5 ? 'Left' : 'Right';
  const facing: 'Front' | 'Back' = fbD10 <= 5 ? 'Front' : 'Back';
  const segs = combatant.segments;

  if (combatant.race === 'Sentry Construct') {
    const key: SegmentKey = d100Roll <= 60 ? 'upperTorso' : 'midTorso';
    return { key, side, facing };
  }

  let key: SegmentKey = 'upperTorso';
  if (d100Roll <= 14) {
    key = 'head';
  } else if (d100Roll <= 19) {
    key = segs.neck ? 'neck' : 'upperTorso';
  } else if (d100Roll <= 30) {
    key = 'upperTorso';
  } else if (d100Roll <= 48) {
    key = 'midTorso';
  } else if (d100Roll <= 58) {
    key = 'lowerTorso';
  } else if (d100Roll <= 64 && segs.tail) {
    key = 'tail';
  } else if (d100Roll <= 74) {
    key = side === 'Left' ? 'leftArm' : 'rightArm';
  } else if (d100Roll <= 79 && segs.secondArmPair) {
    key = 'secondArmPair';
  } else {
    if (segs.leftLeg && segs.rightLeg) {
      key = side === 'Left' ? 'leftLeg' : 'rightLeg';
    } else if (segs.tail) {
      key = 'tail';
    } else {
      key = 'lowerTorso';
    }
  }

  if (!segs[key]) {
    const firstKey = Object.keys(segs)[0] as SegmentKey | undefined;
    key = firstKey ?? 'upperTorso';
  }
  return { key, side, facing };
}

/**
 * Default pluggable TableProvider backed by Caudex Machina calibrated formulas.
 * Swap via `setCombatTableProvider` or pass an adapter into mechanics functions
 * to plug in digitized 2D arrays later without changing tool or state schemas.
 */
export const CURVE_COMBAT_TABLES: CombatTableProvider = {
  name: 'caudex-calibrated-curves-v1',
  lookupTable3_1: calcTable3_1,
  lookupTable3_2: calcTable3_2,
  lookupTable3_3: calcTable3_3,
  resolveTable3_3_3: resolveRandomHitSegment
};

let activeTableProvider: CombatTableProvider = CURVE_COMBAT_TABLES;

export function getCombatTableProvider(): CombatTableProvider {
  return activeTableProvider;
}

export function setCombatTableProvider(provider: CombatTableProvider): void {
  activeTableProvider = provider;
}
