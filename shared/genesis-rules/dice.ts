import type { MathAudit, MathAuditModifier, MathAuditRoll, RollSource } from './types.js';

/**
 * Deterministic Hybrid Dice Engine for Genesis RPG (1:10sd, 1:100sd, 1:1000sd).
 * Supports physical tabletop `manualRolls`, deterministic `rngSeed` (xmur3 + mulberry32),
 * or standard cryptographic/Math.random rolls while building a complete `mathAudit`.
 */

function xmur3Hash(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DiceRollerOptions {
  manualRolls?: number[];
  rngSeed?: string;
}

export interface DiceRoller {
  rollDie(sides: number, label?: string): number;
  rollDice(count: number, sides: number, labelPrefix?: string): { rolls: number[]; sum: number };
  rollD10(label?: string): number;
  rollD100(label?: string): number;
  rollD1000(label?: string): number;
  getRollsUsed(): MathAuditRoll[];
  getPrimarySource(): RollSource;
  buildMathAudit(params: {
    tablesConsulted?: string[];
    modifiers?: MathAuditModifier[];
    formulas?: string[];
    effectiveTarget?: number | null;
  }): MathAudit;
}

export function createDiceRoller(options: DiceRollerOptions = {}): DiceRoller {
  const queue = Array.isArray(options.manualRolls) ? [...options.manualRolls] : [];
  const seededPrng =
    options.rngSeed !== undefined && options.rngSeed !== ''
      ? mulberry32(xmur3Hash(String(options.rngSeed))())
      : null;

  const rollsUsed: MathAuditRoll[] = [];

  const rollDie = (sides: number, label = `1:${sides}sd`): number => {
    const safeSides = Math.max(2, Math.round(sides));
    let value: number;
    let source: RollSource;

    if (queue.length > 0) {
      const nextRaw = Number(queue.shift());
      if (Number.isFinite(nextRaw)) {
        // Normalize Genesis d100 "00" / "0" convention if 0 is passed for d100 -> 100
        const normalized = nextRaw === 0 && (safeSides === 10 || safeSides === 100 || safeSides === 1000)
          ? safeSides
          : Math.round(nextRaw);
        value = Math.max(1, Math.min(safeSides, normalized));
        source = 'manual';
      } else {
        const u = seededPrng ? seededPrng() : Math.random();
        value = Math.floor(u * safeSides) + 1;
        source = seededPrng ? 'seeded' : 'random';
      }
    } else if (seededPrng) {
      value = Math.floor(seededPrng() * safeSides) + 1;
      source = 'seeded';
    } else {
      value = Math.floor(Math.random() * safeSides) + 1;
      source = 'random';
    }

    rollsUsed.push({ label, sides: safeSides, value, source });
    return value;
  };

  const rollDice = (count: number, sides: number, labelPrefix = 'roll'): { rolls: number[]; sum: number } => {
    const rolls: number[] = [];
    let sum = 0;
    for (let i = 0; i < count; i += 1) {
      const val = rollDie(sides, `${labelPrefix}#${i + 1} (1:${sides}sd)`);
      rolls.push(val);
      sum += val;
    }
    return { rolls, sum };
  };

  const getPrimarySource = (): RollSource => {
    if (rollsUsed.some((r) => r.source === 'manual')) {
      return 'manual';
    }
    if (seededPrng) {
      return 'seeded';
    }
    return 'random';
  };

  const buildMathAudit = (params: {
    tablesConsulted?: string[];
    modifiers?: MathAuditModifier[];
    formulas?: string[];
    effectiveTarget?: number | null;
  }): MathAudit => ({
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: getPrimarySource(),
    ...(options.rngSeed ? { rngSeed: options.rngSeed } : {}),
    rollsUsed: [...rollsUsed],
    tablesConsulted: params.tablesConsulted ?? [],
    modifiers: params.modifiers ?? [],
    formulas: params.formulas ?? [],
    effectiveTarget: params.effectiveTarget ?? null
  });

  return {
    rollDie,
    rollDice,
    rollD10: (label = '1:10sd') => rollDie(10, label),
    rollD100: (label = '1:100sd') => rollDie(100, label),
    rollD1000: (label = '1:1000sd') => rollDie(1000, label),
    getRollsUsed: () => [...rollsUsed],
    getPrimarySource,
    buildMathAudit
  };
}
