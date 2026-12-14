import type {
  AttackResolutionResult,
  InitiativeRollEntry,
  ProcedureTier,
  SurpriseRollEntry,
  ToHitPreview,
  TriageResult
} from './types.js';

export type CombatRollSource = 'random' | 'manual' | 'seeded';

export interface CombatMathAuditRoll {
  label: string;
  sides: number;
  value: number;
  source: CombatRollSource;
}

export interface CombatMathAuditModifier {
  label: string;
  value: number | string;
  source?: string;
}

export interface CombatMathAudit {
  engine: 'theEngine';
  ruleset: 'Caudex Regulum';
  rollSource: CombatRollSource;
  rollsUsed: CombatMathAuditRoll[];
  tablesConsulted: string[];
  modifiers: CombatMathAuditModifier[];
  formulas: string[];
  effectiveTarget: number | null;
}

export function buildSurpriseMathAudit(params: {
  procedure: ProcedureTier;
  entries: SurpriseRollEntry[];
  winnerId: string | null;
  manualRolls?: Record<string, number>;
  useCanonicalExample?: boolean;
}): CombatMathAudit {
  const hasManual =
    Boolean(params.useCanonicalExample) ||
    (params.manualRolls !== undefined && Object.keys(params.manualRolls).length > 0);
  const rollSource: CombatRollSource = hasManual ? 'manual' : 'random';

  const rollsUsed: CombatMathAuditRoll[] = [];
  const formulas: string[] = [];

  for (const e of params.entries) {
    if (typeof e.roll === 'number') {
      const isManual =
        Boolean(params.useCanonicalExample) ||
        (params.manualRolls !== undefined && params.manualRolls[e.id] !== undefined);
      rollsUsed.push({
        label: `${e.name} Surprise (1:100sd)`,
        sides: 100,
        value: e.roll,
        source: isManual ? 'manual' : 'random'
      });
    }
    formulas.push(
      e.roll !== null
        ? `${e.name}: roll ${e.roll} vs threshold ${e.threshold} => margin ${e.margin >= 0 ? '+' : ''}${e.margin} (${e.note})`
        : `${e.name}: ${e.note}`
    );
  }

  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource,
    rollsUsed,
    tablesConsulted:
      params.procedure === 1
        ? ['Combat Step 1 (Procedure 1 Surprise vs PR)']
        : ['Combat Step 1 (Procedure 2-3 Surprise = round((PR + AlertnessAgainst)/2))', 'Table #3.4.1 (Alertness)'],
    modifiers: [
      { label: 'Combat Procedure', value: `Procedure ${params.procedure}` },
      { label: 'Surprise Winner', value: params.winnerId ?? 'None (proceed to Step 2)' }
    ],
    formulas,
    effectiveTarget: params.entries[0]?.threshold ?? null
  };
}

export function buildPrimaryAttackMathAudit(params: {
  procedure: ProcedureTier;
  rolls: InitiativeRollEntry[];
  lockedOutIds: string[];
  manualRolls?: Record<string, number>;
  useCanonicalExample?: boolean;
}): CombatMathAudit {
  const hasManual =
    Boolean(params.useCanonicalExample) ||
    (params.manualRolls !== undefined && Object.keys(params.manualRolls).length > 0);
  const rollSource: CombatRollSource = hasManual ? 'manual' : 'random';

  const rollsUsed: CombatMathAuditRoll[] = params.rolls.map((r) => {
    const isManual =
      Boolean(params.useCanonicalExample) ||
      (params.manualRolls !== undefined && params.manualRolls[r.id] !== undefined);
    return {
      label: `${r.name} Primary Attack (1:100sd)`,
      sides: 100,
      value: r.roll,
      source: isManual ? 'manual' : 'random'
    };
  });

  const topRoll = params.rolls[0]?.roll ?? null;
  const formulas = params.rolls.map((r, idx) => {
    const locked = params.lockedOutIds.includes(r.id) ? ' [LOCKED OUT: >30 margin]' : '';
    return `#${idx + 1} ${r.name}: 1:100sd = ${r.roll}${locked}`;
  });
  if (params.procedure === 3 && topRoll !== null) {
    formulas.push(`Procedure 3 Lockout Rule: roll < ${topRoll} - 30 (${topRoll - 30}) => locked out for round`);
  }

  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource,
    rollsUsed,
    tablesConsulted: ['Combat Step 2 (Primary Attack / Initiative)'],
    modifiers: [
      { label: 'Combat Procedure', value: `Procedure ${params.procedure}` },
      { label: 'Top Initiative Roll', value: topRoll ?? 0 },
      { label: 'Locked Out Count', value: params.lockedOutIds.length }
    ],
    formulas,
    effectiveTarget: topRoll !== null && params.procedure === 3 ? Math.max(0, topRoll - 30) : null
  };
}

export function buildActionApMathAudit(params: {
  procedure: ProcedureTier;
  action: string;
  apSpent: number;
  apRemaining: number;
  rangeM: number;
  description: string;
}): CombatMathAudit {
  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: 'random',
    rollsUsed: [],
    tablesConsulted: ['Table #3.5.3 (Agility Point Action Costs)'],
    modifiers: [
      { label: 'Action', value: params.action },
      { label: 'AP Spent', value: -params.apSpent },
      { label: 'AP Remaining', value: params.apRemaining },
      { label: 'Range (m)', value: params.rangeM }
    ],
    formulas: [params.description],
    effectiveTarget: params.apRemaining
  };
}

export function buildToHitPreviewMathAudit(preview: ToHitPreview): CombatMathAudit {
  const modifiers: CombatMathAuditModifier[] = [
    { label: 'Marksmanship', value: preview.marksmanship },
    { label: 'Table #3.1 Base To-Hit', value: `${preview.baseToHit}%`, source: 'Table #3.1' }
  ];

  if (preview.adversityBreakdown) {
    const ab = preview.adversityBreakdown;
    modifiers.push(
      { label: 'Alertness (For)', value: ab.alertnessFor, source: 'Table #3.4.1' },
      { label: 'Attacker Stance', value: ab.attackerStance, source: 'Table #3.4.2' },
      { label: 'Target Cover', value: ab.targetCover, source: 'Table #3.4.2' },
      { label: 'Target Race Profile', value: ab.targetRaceProfile, source: 'Table #3.4.3' },
      {
        label: `Terrain Class ${ab.terrainClassShifted} (base ${ab.terrainClassBase})`,
        value: ab.terrainMod,
        source: 'Table #3.4.5'
      },
      { label: 'Attacker Wound Penalty', value: ab.attackerWoundPenalty, source: 'Table #1.5' },
      { label: 'Table #3.2 Percent Against', value: `-${preview.percentAgainst}%`, source: 'Table #3.2' }
    );
  }

  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: 'random',
    rollsUsed: [],
    tablesConsulted:
      preview.procedure === 3
        ? ['Table #3.1 (Base To-Hit)', 'Table #3.2 (Percent Against)', 'Tables #3.4.1-#3.4.5 (Adversity)']
        : ['Table #3.1 (Base To-Hit)'],
    modifiers,
    formulas: [
      ...preview.breakdown,
      `Net To-Hit = ${preview.baseToHit}% - ${preview.percentAgainst}% = ${preview.netToHit}%`,
      ...(preview.placedShotMaxRoll !== null
        ? [`Placed Shot Threshold: roll <= ${preview.placedShotMaxRoll} (>20 under Net To-Hit)`]
        : ['Sightless weapon: Placed Shots unavailable (random hit location)'])
    ],
    effectiveTarget: preview.netToHit
  };
}

export function buildAttackResolutionMathAudit(
  res: AttackResolutionResult,
  manualRolls?: { hitD100?: number; toHit?: number; locD100?: number; sideD10?: number; faceD10?: number }
): CombatMathAudit {
  const baseAudit = buildToHitPreviewMathAudit(res.preview);
  const rollsUsed: CombatMathAuditRoll[] = [
    {
      label: `To-Hit Roll (${res.preview.weapon.name})`,
      sides: 100,
      value: res.roll,
      source: manualRolls?.hitD100 !== undefined || manualRolls?.toHit !== undefined ? 'manual' : 'random'
    }
  ];

  const tablesConsulted = [...baseAudit.tablesConsulted];
  const formulas = [
    ...baseAudit.formulas,
    `To-Hit Check: 1:100sd = ${res.roll} vs ${res.netToHit}% => ${res.isHit ? `HIT (margin ${res.marginUnder})` : 'MISS'}`
  ];

  if (res.randomDetails) {
    tablesConsulted.push('Table #3.3.3 (Random Hit Location)');
    rollsUsed.push(
      {
        label: 'Random Hit Location (1:100sd)',
        sides: 100,
        value: res.randomDetails.locD100,
        source: manualRolls?.locD100 !== undefined ? 'manual' : 'random'
      },
      {
        label: `Side Left/Right (1:10sd => ${res.randomDetails.side})`,
        sides: 10,
        value: res.randomDetails.sideD10,
        source: manualRolls?.sideD10 !== undefined ? 'manual' : 'random'
      },
      {
        label: `Facing Front/Back (1:10sd => ${res.randomDetails.facing})`,
        sides: 10,
        value: res.randomDetails.faceD10,
        source: manualRolls?.faceD10 !== undefined ? 'manual' : 'random'
      }
    );
    formulas.push(
      `Hit Location: d100=${res.randomDetails.locD100}, side=${res.randomDetails.side} (${res.randomDetails.sideD10}), facing=${res.randomDetails.facing} (${res.randomDetails.faceD10}) => ${res.struckSegmentKey}`
    );
  } else if (res.isHit && res.isPlacedShot && res.struckSegmentKey) {
    formulas.push(`Placed Shot (>20 under): struck aimed segment "${res.struckSegmentKey}"`);
  }

  const modifiers = [...baseAudit.modifiers];
  if (res.damage) {
    const d = res.damage;
    tablesConsulted.push('Table #3.3 (Weapon Damage)');
    if (d.organDamage) {
      tablesConsulted.push('Table #3.3.1 (System / Organ Damage)');
    }
    const partsStr = d.tableParts.map((p) => `col ${p.col}: ${p.dmg}`).join(' + ');
    formulas.push(
      `Damage: raw ${d.rawDamage} DP (${partsStr || 'base'}) - armor soak ${d.armorAbsorbed} (${d.armorName}${d.prismReflected ? ', Prism Reflected' : ''}) = ${d.netDamage} net DP`,
      `Segment ${d.struckSegmentLabel}: ${d.prevTaken} -> ${d.newTaken} / ${d.maxDP} DP (${d.pctDamage}%${d.disabled ? ' DISABLED' : d.injured ? ' INJURED' : ''})`
    );
    modifiers.push(
      { label: 'Raw Tissue Damage', value: `${d.rawDamage} DP`, source: 'Table #3.3' },
      { label: `Armor Soak (${d.armorName})`, value: `-${d.armorAbsorbed} DP` },
      { label: 'Net Tissue Damage', value: `${d.netDamage} DP` }
    );
  }

  const anyManual = rollsUsed.some((r) => r.source === 'manual');
  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: anyManual ? 'manual' : 'random',
    rollsUsed,
    tablesConsulted: Array.from(new Set(tablesConsulted)),
    modifiers,
    formulas,
    effectiveTarget: res.netToHit
  };
}

export function buildTriageMathAudit(res: TriageResult): CombatMathAudit {
  return {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: 'random',
    rollsUsed: [],
    tablesConsulted: ['Table #1.5 (Damage Record)', 'Medical Triage & Xenobiology Rules'],
    modifiers: [
      { label: 'Triage Mode', value: res.mode },
      { label: 'Target Species', value: res.targetRace },
      { label: 'Heal Amount', value: res.applied ? `+${res.healAmount} DP` : '0 DP (rejected)' }
    ],
    formulas: [res.message],
    effectiveTarget: res.applied ? res.healAmount : 0
  };
}
