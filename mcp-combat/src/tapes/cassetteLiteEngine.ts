import crypto from 'node:crypto';
import type { CombatMathAudit } from '../engine/mathAudit.js';
import type {
  BodySegmentHitResult,
  CrewMemberState,
  CrewSlotId,
  DeterministicRng,
  EngineIntent,
  LimbZone,
  LiveTapeSession,
  TapeCartridge,
  TapeRollResolution
} from './types.js';

const BODY_ZONE_TABLE: Record<
  number,
  { zone: LimbZone; label: string; grazedText: string; crippledText: string; o2Leak: number }
> = {
  1: {
    zone: 'head',
    label: 'HEAD / VISOR',
    grazedText: 'Helmet faceplate spider-webs; oxygen hisses! (-20% Aim/Sensors)',
    crippledText: 'Knocked unconscious; requires immediate Field Medicine.',
    o2Leak: 2
  },
  2: {
    zone: 'head',
    label: 'HEAD / VISOR',
    grazedText: 'Helmet faceplate spider-webs; oxygen hisses! (-20% Aim/Sensors)',
    crippledText: 'Knocked unconscious; requires immediate Field Medicine.',
    o2Leak: 2
  },
  3: {
    zone: 'torso',
    label: 'TORSO / RIG',
    grazedText: 'Suit rig scorched; pressure warning blares (-10% physical, -2 O₂).',
    crippledText: 'Internal trauma! Collapsed to deck; requires stabilization.',
    o2Leak: 2
  },
  4: {
    zone: 'torso',
    label: 'TORSO / RIG',
    grazedText: 'Suit rig scorched; pressure warning blares (-10% physical, -2 O₂).',
    crippledText: 'Internal trauma! Collapsed to deck; requires stabilization.',
    o2Leak: 2
  },
  5: {
    zone: 'rArm',
    label: 'UPPER / RIGHT ARM',
    grazedText: 'Manipulator numb; weapon jolted (-20% rolls using right arm).',
    crippledText: 'Right arm disabled until splinted in Sickbay.',
    o2Leak: 1
  },
  6: {
    zone: 'rArm',
    label: 'UPPER / RIGHT ARM',
    grazedText: 'Manipulator numb; weapon jolted (-20% rolls using right arm).',
    crippledText: 'Right arm disabled until splinted in Sickbay.',
    o2Leak: 1
  },
  7: {
    zone: 'lArm',
    label: 'LOWER / LEFT ARM',
    grazedText: 'Suit sleeve punctured; patch tape needed (-20% two-handed gear).',
    crippledText: 'Left arm useless; drop two-handed gear immediately.',
    o2Leak: 1
  },
  8: {
    zone: 'lArm',
    label: 'LOWER / LEFT ARM',
    grazedText: 'Suit sleeve punctured; patch tape needed (-20% two-handed gear).',
    crippledText: 'Left arm useless; drop two-handed gear immediately.',
    o2Leak: 1
  },
  9: {
    zone: 'rLeg',
    label: 'RIGHT LEG',
    grazedText: 'Boot mag-clamp shorted (-20% Zero-G leaps/movement).',
    crippledText: 'Pinned in place! Must crawl or fire prone.',
    o2Leak: 1
  },
  10: {
    zone: 'lLeg',
    label: 'LEFT LEG',
    grazedText: 'Knee wrenched / mag-boot cracked (-20% Zero-G leaps/movement).',
    crippledText: 'Pinned in place! Must crawl or fire prone.',
    o2Leak: 1
  }
};

export function createCryptoRng(): DeterministicRng {
  return {
    source: 'random',
    d100: () => crypto.randomInt(1, 101),
    d10: () => crypto.randomInt(1, 11)
  };
}

export function createSeededRng(rolls100: number[], rolls10: number[] = []): DeterministicRng {
  let idx100 = 0;
  let idx10 = 0;
  return {
    source: 'manual',
    d100: () => {
      const val = rolls100[idx100 % Math.max(1, rolls100.length)] ?? 50;
      idx100 += 1;
      return Math.max(1, Math.min(100, Math.round(val)));
    },
    d10: () => {
      const val = rolls10[idx10 % Math.max(1, rolls10.length)] ?? 5;
      idx10 += 1;
      return Math.max(1, Math.min(10, Math.round(val)));
    }
  };
}

export function generateShipJoinCode(): string {
  // Excludes ambiguous O/0/I/1 characters
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return code;
}

export function createInitialTapeSession(params: {
  sessionId: string;
  cartridge: TapeCartridge;
  hostUid: string;
  hostDisplayName?: string;
  hostSlot?: CrewSlotId;
  shipJoinCode?: string;
  nowIso?: string;
}): LiveTapeSession {
  const nowIso = params.nowIso || new Date().toISOString();
  const availableSlots = Object.keys(params.cartridge.crewTemplates);
  const hostSlot: CrewSlotId =
    params.hostSlot && params.cartridge.crewTemplates[params.hostSlot]
      ? params.hostSlot
      : availableSlots[0] || 'krane';
  const initialNode = params.cartridge.nodes[params.cartridge.initialNodeId];

  const crew = {} as Record<CrewSlotId, CrewMemberState>;
  (Object.keys(params.cartridge.crewTemplates) as CrewSlotId[]).forEach((slotId) => {
    const tpl = params.cartridge.crewTemplates[slotId];
    crew[slotId] = {
      ...tpl,
      skills: { ...tpl.skills },
      inventory: [...tpl.inventory],
      controlledByUid: slotId === hostSlot ? params.hostUid : 'aiPC',
      playerDisplayName: slotId === hostSlot ? params.hostDisplayName || 'HOST' : 'aiPC',
      limbs: {
        head: 'OK',
        torso: 'OK',
        rArm: 'OK',
        lArm: 'OK',
        rLeg: 'OK',
        lLeg: 'OK'
      },
      isDown: false,
      edgeUsedThisScene: false,
      edgeUsedThisAct: false,
      armInjuryIgnored: false
    };
  });

  return {
    sessionId: params.sessionId,
    tapeId: params.cartridge.tapeId,
    shipJoinCode: params.shipJoinCode || generateShipJoinCode(),
    hostUid: params.hostUid,
    memberUids: [params.hostUid],
    rulesMode: 'cassette_lite',
    isUnlockedSideB: false,
    currentNodeId: initialNode.nodeId,
    currentAct: initialNode.act,
    turnNumber: 0,
    oxygenRemaining: params.cartridge.maxOxygenTicks,
    maxOxygenTicks: params.cartridge.maxOxygenTicks,
    status: 'ACTIVE',
    worldFlags: [],
    activeTurnSlot: hostSlot,
    crew,
    activeEnemies: initialNode.enemies.map((e) => ({ ...e })),
    suggestedActions: initialNode.defaultActions.map((a) => ({ ...a })),
    recentHistory: [
      {
        turn: 0,
        actorSlot: hostSlot,
        actorLabel: 'MOTHER OS v3.88',
        actionLabel: 'TAPE INSERTED',
        telemetrySummary: `${params.cartridge.code} // ${initialNode.locationLabel}`,
        outcome: 'SYSTEM',
        motherNarration: params.cartridge.openingNarration,
        timestampIso: nowIso
      }
    ],
    createdAtIso: nowIso,
    updatedAtIso: nowIso
  };
}

export function computeLimbPenalty(actor: CrewMemberState, requiredLimbs: LimbZone[]): number {
  let penalty = 0;
  if (actor.limbs.torso === 'GRAZED') {
    penalty -= 10;
  } else if (actor.limbs.torso === 'CRIPPLED') {
    penalty -= 30;
  }

  for (const limb of requiredLimbs) {
    if (limb === 'torso') continue;
    const status = actor.limbs[limb];
    if (status === 'GRAZED') {
      // Eebek 4-arm edge ignores first arm graze penalty
      if (actor.slotId === 'eebek' && (limb === 'rArm' || limb === 'lArm') && actor.armInjuryIgnored) {
        continue;
      }
      penalty -= 20;
    } else if (status === 'CRIPPLED') {
      penalty -= 40;
    }
  }
  return Math.max(-60, penalty);
}

export function isDoublesRoll(roll: number): boolean {
  return roll >= 11 && roll <= 99 && roll % 11 === 0;
}

export function flipTensAndOnes(roll: number): number {
  if (roll === 100) return 1;
  const tens = Math.floor(roll / 10);
  const ones = roll % 10;
  const flipped = ones * 10 + tens;
  return flipped === 0 ? 100 : flipped;
}

export function applyBodySegmentHit(
  session: LiveTapeSession,
  targetSlot: CrewSlotId,
  roll1d10: number
): BodySegmentHitResult {
  const entry = BODY_ZONE_TABLE[roll1d10] || BODY_ZONE_TABLE[3];
  const target = session.crew[targetSlot];

  // Krane Alien Edge: once per scene absorb a hit onto alloy boarding shield
  const krane = session.crew.krane;
  if (krane && !krane.isDown && !krane.edgeUsedThisScene) {
    krane.edgeUsedThisScene = true;
    return {
      targetSlot,
      roll1d10,
      zone: entry.zone,
      zoneLabel: entry.label,
      previousStatus: target.limbs[entry.zone],
      newStatus: target.limbs[entry.zone],
      effectText: 'KRANE BOARDING SHIELD INTERCEPT: Incoming fire deflected off alloy shield!',
      oxygenPenalty: 0,
      absorbedByKraneShield: true
    };
  }

  const prev = target.limbs[entry.zone];
  let next: 'OK' | 'GRAZED' | 'CRIPPLED' = prev;
  let effectText = entry.grazedText;
  let oxygenPenalty = entry.o2Leak;
  let ignoredByEebekArms = false;

  if (prev === 'OK') {
    next = 'GRAZED';
    if (
      target.slotId === 'eebek' &&
      (entry.zone === 'rArm' || entry.zone === 'lArm') &&
      !target.armInjuryIgnored
    ) {
      target.armInjuryIgnored = true;
      ignoredByEebekArms = true;
      effectText = 'EEBEK 4-ARM EDGE: Arm grazed, but 3 spare manipulators negate the -20% penalty!';
    }
  } else {
    next = 'CRIPPLED';
    effectText = entry.crippledText;
    oxygenPenalty = entry.o2Leak + 1;
    if (entry.zone === 'head' || entry.zone === 'torso') {
      target.isDown = true;
    }
  }

  target.limbs[entry.zone] = next;

  return {
    targetSlot,
    roll1d10,
    zone: entry.zone,
    zoneLabel: entry.label,
    previousStatus: prev,
    newStatus: next,
    effectText,
    oxygenPenalty,
    ignoredByEebekArms
  };
}

export function resolveTapeTurn(params: {
  session: LiveTapeSession;
  cartridge: TapeCartridge;
  intent: EngineIntent;
  rng?: DeterministicRng;
}): { updatedSession: LiveTapeSession; resolution: TapeRollResolution } {
  const rng = params.rng || createCryptoRng();
  const updated: LiveTapeSession = structuredClone(params.session);
  const currentNode = params.cartridge.nodes[updated.currentNodeId];
  const actor = updated.crew[params.intent.actorSlot] || Object.values(updated.crew)[0];

  const baseSkillPct = actor.skills[params.intent.skillKey] ?? 50;
  const limbPenalty = computeLimbPenalty(actor, params.intent.requiredLimbs || []);
  const situationalMod = Math.max(-30, Math.min(30, Number(params.intent.situationalMod) || 0));
  const effectiveTarget = Math.max(5, Math.min(95, baseSkillPct + limbPenalty + situationalMod));

  const rawRoll = rng.d100();
  let finalRoll = rawRoll;
  let humanDigitFlipped = false;

  // Human Alien Edge: Adrenaline Surge flips tens/ones once per Act on failed Piloting/Medicine
  if (
    actor.slotId === 'human' &&
    !actor.edgeUsedThisAct &&
    (params.intent.skillKey === 'piloting' || params.intent.skillKey === 'medicine') &&
    rawRoll > effectiveTarget
  ) {
    const flipped = flipTensAndOnes(rawRoll);
    if (flipped <= effectiveTarget) {
      finalRoll = flipped;
      humanDigitFlipped = true;
      actor.edgeUsedThisAct = true;
    }
  }

  let outcome: 'CRIT_TRIUMPH' | 'PASS' | 'FAIL' = 'FAIL';
  if (finalRoll <= effectiveTarget) {
    outcome = isDoublesRoll(finalRoll) ? 'CRIT_TRIUMPH' : 'PASS';
  }

  const rollsUsed: CombatMathAudit['rollsUsed'] = [
    {
      label: `${actor.callsign} ${params.intent.skillKey.toUpperCase()} (1:100sd)`,
      sides: 100,
      value: rawRoll,
      source: rng.source
    }
  ];
  const modifiers: CombatMathAudit['modifiers'] = [
    { label: 'Base Skill', value: `${baseSkillPct}%`, source: `${actor.species} Dossier` },
    { label: 'Limb Trauma Penalty', value: `${limbPenalty}%`, source: '6-Zone Body Segment Table' }
  ];
  if (situationalMod !== 0) {
    modifiers.push({
      label: 'Situational Modifier',
      value: `${situationalMod > 0 ? '+' : ''}${situationalMod}%`,
      source: currentNode.locationLabel
    });
  }
  if (humanDigitFlipped) {
    modifiers.push({
      label: 'Human Adrenaline Surge',
      value: `${rawRoll} -> ${finalRoll}`,
      source: 'Alien Biology Edge'
    });
  }

  const formulas: string[] = [
    `effectiveTarget = clamp(5..95, ${baseSkillPct} + (${limbPenalty}) + (${situationalMod})) = ${effectiveTarget}%`,
    `1:100sd roll ${finalRoll} vs ${effectiveTarget}% => ${outcome}`
  ];

  const tablesConsulted = ['Cassette-Lite 1:100sd Percentile Check'];
  const flagsAdded: string[] = [];
  let enemyDamageDealt = 0;
  let enemyDefeated = false;
  let incomingHit: BodySegmentHitResult | null = null;
  let oxygenDelta = -(Math.max(1, params.intent.oxygenCost ?? 1));

  // Apply success effects
  if (outcome === 'PASS' || outcome === 'CRIT_TRIUMPH') {
    if (params.intent.flagOnSuccess && !updated.worldFlags.includes(params.intent.flagOnSuccess)) {
      updated.worldFlags.push(params.intent.flagOnSuccess);
      flagsAdded.push(params.intent.flagOnSuccess);
    }

    if (params.intent.skillKey === 'medicine' && params.intent.flagOnSuccess === 'CREW_STABILIZED') {
      // Field Medicine patches one grazed limb across the crew
      for (const slot of Object.keys(updated.crew) as CrewSlotId[]) {
        const c = updated.crew[slot];
        for (const z of Object.keys(c.limbs) as LimbZone[]) {
          if (c.limbs[z] === 'GRAZED') {
            c.limbs[z] = 'OK';
            break;
          }
        }
      }
    }

    if (params.intent.enemyTargetId) {
      const targetEnemy = updated.activeEnemies.find(
        (e) => e.id === params.intent.enemyTargetId && e.status === 'ACTIVE'
      );
      if (targetEnemy) {
        enemyDamageDealt = outcome === 'CRIT_TRIUMPH' ? 2 : 1;
        targetEnemy.hp = Math.max(0, targetEnemy.hp - enemyDamageDealt);
        if (targetEnemy.hp === 0) {
          targetEnemy.status = 'DOWN';
          enemyDefeated = true;
        }
        formulas.push(
          `Enemy ${targetEnemy.name}: -${enemyDamageDealt} integrity (${targetEnemy.hp}/${targetEnemy.maxHp})`
        );
      }
    }

    // If all active enemies in cargo bay are down, auto-set CARGO_BAY_CLEARED
    if (
      updated.currentNodeId === 'act2_racine_cargo_bay' &&
      updated.activeEnemies.length > 0 &&
      updated.activeEnemies.every((e) => e.status === 'DOWN') &&
      !updated.worldFlags.includes('CARGO_BAY_CLEARED')
    ) {
      updated.worldFlags.push('CARGO_BAY_CLEARED');
      flagsAdded.push('CARGO_BAY_CLEARED');
    }
  } else {
    // On FAIL: active enemy retaliates or environmental hazard triggers body-segment hit
    const activeEnemy = updated.activeEnemies.find((e) => e.status === 'ACTIVE');
    const shouldTakeHit = Boolean(activeEnemy) || currentNode.hazards.includes('VACUUM_LEAK_RISK') || currentNode.hazards.includes('SURFACE_TO_ORBIT_LASER');

    if (shouldTakeHit) {
      const hitRoll = rng.d10();
      rollsUsed.push({
        label: `Incoming Body-Segment Hit on ${actor.callsign} (1:10sd)`,
        sides: 10,
        value: hitRoll,
        source: rng.source
      });
      tablesConsulted.push('Tape 01 6-Zone Body-Segment Hit Location Table (1:10sd)');
      incomingHit = applyBodySegmentHit(updated, actor.slotId, hitRoll);
      oxygenDelta -= incomingHit.oxygenPenalty;
      formulas.push(
        `1:10sd=${hitRoll} -> ${incomingHit.zoneLabel} (${incomingHit.previousStatus} -> ${incomingHit.newStatus})`
      );
    } else {
      oxygenDelta -= 1; // Extra O2 tick burned on non-combat setback
    }
  }

  updated.turnNumber += 1;
  updated.oxygenRemaining = Math.max(0, updated.oxygenRemaining + oxygenDelta);

  // Check deterministic scene exit triggers
  let sceneTransitionedTo: string | null = null;
  let triggeredSideBPaywall = false;

  for (const trigger of currentNode.exitTriggers) {
    if (updated.worldFlags.includes(trigger.conditionFlag)) {
      if (trigger.isSideBPaywall && !updated.isUnlockedSideB) {
        updated.status = 'PAYWALL_SIDE_A';
        triggeredSideBPaywall = true;
      } else {
        const nextNode = params.cartridge.nodes[trigger.nextNodeId];
        if (nextNode) {
          sceneTransitionedTo = nextNode.nodeId;
          updated.currentNodeId = nextNode.nodeId;
          if (nextNode.act !== updated.currentAct) {
            updated.currentAct = nextNode.act;
            // Reset per-Act edges
            (Object.keys(updated.crew) as CrewSlotId[]).forEach((slot) => {
              updated.crew[slot].edgeUsedThisAct = false;
            });
          }
          // Reset per-scene edges
          (Object.keys(updated.crew) as CrewSlotId[]).forEach((slot) => {
            updated.crew[slot].edgeUsedThisScene = false;
          });
          updated.activeEnemies = nextNode.enemies.map((e) => ({ ...e }));
          updated.suggestedActions = nextNode.defaultActions.map((a) => ({ ...a }));
          if (nextNode.isEnding && nextNode.endingOutcome) {
            updated.status = nextNode.endingOutcome;
          }
        }
      }
      break;
    }
  }

  // Check loss conditions (O2 depleted or all crew down)
  const allCrewDown = (Object.keys(updated.crew) as CrewSlotId[]).every((slot) => updated.crew[slot].isDown);
  if (updated.status === 'ACTIVE' && (updated.oxygenRemaining <= 0 || allCrewDown || updated.turnNumber >= params.cartridge.maxTurns)) {
    updated.status = 'LOST';
  }

  const telemetryBadge = incomingHit
    ? `1:100sd=${finalRoll} vs ${effectiveTarget}% [${outcome}] • 1:10sd=${incomingHit.roll1d10} ${incomingHit.zoneLabel} ${incomingHit.newStatus}`
    : `1:100sd=${finalRoll} vs ${effectiveTarget}% [${outcome}]`;

  const mathAudit: CombatMathAudit = {
    engine: 'theEngine',
    ruleset: 'Caudex Regulum',
    rollSource: rng.source,
    rollsUsed,
    tablesConsulted,
    modifiers,
    formulas,
    effectiveTarget
  };

  return {
    updatedSession: updated,
    resolution: {
      actorSlot: actor.slotId,
      actorLabel: actor.callsign,
      skillKey: params.intent.skillKey,
      baseSkillPct,
      limbPenalty,
      situationalMod,
      effectiveTarget,
      rawRoll,
      finalRoll,
      humanDigitFlipped,
      outcome,
      enemyDamageDealt,
      enemyTargetId: params.intent.enemyTargetId,
      enemyDefeated,
      incomingHit,
      oxygenDelta,
      flagsAdded,
      sceneTransitionedTo,
      triggeredSideBPaywall,
      telemetryBadge,
      mathAudit
    }
  };
}

export function buildCompactSnapshot(session: LiveTapeSession, cartridge: TapeCartridge): Record<string, unknown> {
  const node = cartridge.nodes[session.currentNodeId];
  return {
    tapeId: session.tapeId,
    act: session.currentAct,
    location: node?.locationLabel || session.currentNodeId,
    objective: node?.objectiveBrief || '',
    turnNumber: session.turnNumber,
    oxygenRemaining: session.oxygenRemaining,
    worldFlags: session.worldFlags,
    activeEnemies: session.activeEnemies.map((e) => ({
      id: e.id,
      name: e.name,
      hp: `${e.hp}/${e.maxHp}`,
      status: e.status
    })),
    crew: (Object.keys(session.crew) as CrewSlotId[]).map((slot) => {
      const c = session.crew[slot];
      return {
        slot,
        species: c.species,
        role: c.role,
        isDown: c.isDown,
        limbs: c.limbs
      };
    }),
    recentTurns: session.recentHistory.slice(-5).map((h) => ({
      turn: h.turn,
      actor: h.actorLabel,
      action: h.actionLabel,
      telemetry: h.telemetrySummary
    }))
  };
}

// Published Vertex AI / Google AI pricing (USD per 1M tokens)
export const GEMINI_3_FLASH_PREVIEW_PRICING = {
  inputPerMillionUsd: 0.5,
  cachedInputPerMillionUsd: 0.05,
  outputPerMillionUsd: 3.0
};

export const GEMINI_35_FLASH_LITE_PRICING = {
  inputPerMillionUsd: 0.3,
  cachedInputPerMillionUsd: 0.03,
  outputPerMillionUsd: 2.5
};

export const GEMINI_MODEL_PRICING: Record<
  string,
  { inputPerMillionUsd: number; cachedInputPerMillionUsd: number; outputPerMillionUsd: number }
> = {
  'gemini-3-flash-preview': GEMINI_3_FLASH_PREVIEW_PRICING,
  'gemini-3.5-flash-lite': GEMINI_35_FLASH_LITE_PRICING
};

export function computeGeminiCostUsd(
  usage: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
  },
  model: string = 'gemini-3-flash-preview'
): number {
  const pricing = GEMINI_MODEL_PRICING[model] || GEMINI_3_FLASH_PREVIEW_PRICING;
  const totalPrompt = Math.max(0, Number(usage?.promptTokenCount) || 0);
  const cached = Math.min(totalPrompt, Math.max(0, Number(usage?.cachedContentTokenCount) || 0));
  const uncachedPrompt = Math.max(0, totalPrompt - cached);
  const output = Math.max(0, Number(usage?.candidatesTokenCount) || 0);

  const cost =
    (uncachedPrompt / 1_000_000) * pricing.inputPerMillionUsd +
    (cached / 1_000_000) * pricing.cachedInputPerMillionUsd +
    (output / 1_000_000) * pricing.outputPerMillionUsd;

  return Math.round(cost * 1_000_000) / 1_000_000;
}
