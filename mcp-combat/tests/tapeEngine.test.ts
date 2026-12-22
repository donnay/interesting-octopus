import { describe, it, expect } from 'vitest';
import {
  TAPE_01_SEDNA,
  createInitialTapeSession,
  createSeededRng,
  computeLimbPenalty,
  resolveTapeTurn,
  computeGeminiCostUsd
} from '../src/tapes/index.js';

describe('Cassette-Lite Deterministic Tape Engine (Tape 01)', () => {
  it('initializes Tape 01 with canonical Krane Breacher (not Low Kaa) and Turn 0 history', () => {
    const session = createInitialTapeSession({
      sessionId: 'sess-1',
      cartridge: TAPE_01_SEDNA,
      hostUid: 'uid-host-1',
      hostSlot: 'krane',
      shipJoinCode: 'ICRS'
    });

    expect(session.crew.krane.species).toBe('Krane');
    expect(session.crew.krane.role).toContain('Breacher');
    expect(session.crew.krane.controlledByUid).toBe('uid-host-1');
    expect(session.crew.eebek.controlledByUid).toBe('aiPC');
    expect(session.oxygenRemaining).toBe(24);
    expect(session.recentHistory).toHaveLength(1);
    expect(session.suggestedActions).toHaveLength(3);
  });

  it('resolves 1:100sd PASS, CRIT_TRIUMPH (doubles <= target), and emits mathAudit', () => {
    const session = createInitialTapeSession({
      sessionId: 'sess-2',
      cartridge: TAPE_01_SEDNA,
      hostUid: 'uid-1'
    });

    const intent = TAPE_01_SEDNA.nodes.act1_bridge_sos.defaultActions[0]; // Fenbin sensors 80%
    const { updatedSession, resolution } = resolveTapeTurn({
      session,
      cartridge: TAPE_01_SEDNA,
      intent,
      rng: createSeededRng([44]) // doubles <= 80 -> CRIT_TRIUMPH
    });

    expect(resolution.outcome).toBe('CRIT_TRIUMPH');
    expect(resolution.mathAudit.engine).toBe('theEngine');
    expect(resolution.mathAudit.rollsUsed[0].value).toBe(44);
    expect(updatedSession.worldFlags).toContain('SOS_DECRYPTED');
    expect(updatedSession.currentNodeId).toBe('act1_airlock_approach');
  });

  it('triggers Human Adrenaline Surge digit flip (83 -> 38) once per Act on Piloting/Medicine', () => {
    const session = createInitialTapeSession({
      sessionId: 'sess-3',
      cartridge: TAPE_01_SEDNA,
      hostUid: 'uid-1'
    });

    const shuttleIntent = TAPE_01_SEDNA.nodes.act1_bridge_sos.defaultActions[2]; // Human piloting 80 + 5 = 85%
    const { updatedSession, resolution } = resolveTapeTurn({
      session,
      cartridge: TAPE_01_SEDNA,
      intent: { ...shuttleIntent, situationalMod: 0 }, // target 80%
      rng: createSeededRng([83]) // 83 > 80 -> flips to 38 <= 80!
    });

    expect(resolution.humanDigitFlipped).toBe(true);
    expect(resolution.rawRoll).toBe(83);
    expect(resolution.finalRoll).toBe(38);
    expect(resolution.outcome).toBe('PASS');
    expect(updatedSession.crew.human.edgeUsedThisAct).toBe(true);
  });

  it('triggers Side A -> Side B paywall at AIRLOCK_BREACHED when isUnlockedSideB is false', () => {
    const session = createInitialTapeSession({
      sessionId: 'sess-4',
      cartridge: TAPE_01_SEDNA,
      hostUid: 'uid-1'
    });
    session.currentNodeId = 'act1_airlock_approach';

    const breachIntent = TAPE_01_SEDNA.nodes.act1_airlock_approach.defaultActions[2];
    const { updatedSession, resolution } = resolveTapeTurn({
      session,
      cartridge: TAPE_01_SEDNA,
      intent: breachIntent,
      rng: createSeededRng([25])
    });

    expect(resolution.triggeredSideBPaywall).toBe(true);
    expect(updatedSession.status).toBe('PAYWALL_SIDE_A');
    expect(updatedSession.currentNodeId).toBe('act1_airlock_approach');
  });

  it('applies Krane Boarding Shield Intercept on first hit, then 1:10sd limb trauma + Eebek 4-arm immunity', () => {
    const session = createInitialTapeSession({
      sessionId: 'sess-5',
      cartridge: TAPE_01_SEDNA,
      hostUid: 'uid-1'
    });
    session.isUnlockedSideB = true;
    session.currentNodeId = 'act2_racine_cargo_bay';
    session.currentAct = 2;
    session.activeEnemies = TAPE_01_SEDNA.nodes.act2_racine_cargo_bay.enemies.map((e) => ({ ...e }));

    const eebekIntent = TAPE_01_SEDNA.nodes.act2_racine_cargo_bay.defaultActions[2];

    // 1st fail: Krane shield absorbs the hit
    const first = resolveTapeTurn({
      session,
      cartridge: TAPE_01_SEDNA,
      intent: eebekIntent,
      rng: createSeededRng([99], [5])
    });
    expect(first.resolution.incomingHit?.absorbedByKraneShield).toBe(true);
    expect(first.updatedSession.crew.eebek.limbs.rArm).toBe('OK');

    // 2nd fail: Eebek takes right arm graze (1:10sd = 5), 4-arm edge ignores -20% penalty
    const second = resolveTapeTurn({
      session: first.updatedSession,
      cartridge: TAPE_01_SEDNA,
      intent: eebekIntent,
      rng: createSeededRng([99], [5])
    });
    expect(second.resolution.incomingHit?.zone).toBe('rArm');
    expect(second.resolution.incomingHit?.newStatus).toBe('GRAZED');
    expect(second.resolution.incomingHit?.ignoredByEebekArms).toBe(true);
    expect(computeLimbPenalty(second.updatedSession.crew.eebek, ['rArm'])).toBe(0);

    // 3rd fail: 2nd hit to right arm -> CRIPPLED (-40% penalty)
    const third = resolveTapeTurn({
      session: second.updatedSession,
      cartridge: TAPE_01_SEDNA,
      intent: eebekIntent,
      rng: createSeededRng([99], [6])
    });
    expect(third.resolution.incomingHit?.newStatus).toBe('CRIPPLED');
    expect(computeLimbPenalty(third.updatedSession.crew.eebek, ['rArm'])).toBe(-40);
  });

  it('calculates Gemini 2.5 Flash token cost accurately', () => {
    const cost = computeGeminiCostUsd({
      promptTokenCount: 100_000,
      cachedContentTokenCount: 80_000,
      candidatesTokenCount: 10_000
    });
    // uncached 20k @ $0.30/1M = $0.006, cached 80k @ $0.03/1M = $0.0024, output 10k @ $2.50/1M = $0.025 -> $0.0334
    expect(cost).toBeCloseTo(0.0334, 6);
  });
});
