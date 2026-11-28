import crypto from 'node:crypto';
import { createPresetEncounter } from '../engine/presets.js';
import type {
  AlertnessKey,
  ArmorId,
  EncounterState,
  OrganDamageBreakdown,
  ProcedureTier,
  SegmentKey,
  StanceKey,
  WeaponId
} from '../engine/types.js';

export type DemoPlayerRole = 'nixole' | 'vaughn' | 'observer';
export type DemoRollMode = 'live_dice' | 'rulebook_benchmark';

export const DEFAULT_DEV_STATE_SECRET = 'theEngine-local-dev-carakuss-hmac-secret-v1';
export const DEFAULT_TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours

export class StateTokenError extends Error {
  public readonly code: 'MALFORMED_STATE_TOKEN' | 'TAMPERED_STATE_TOKEN' | 'EXPIRED_STATE_TOKEN';

  constructor(
    code: 'MALFORMED_STATE_TOKEN' | 'TAMPERED_STATE_TOKEN' | 'EXPIRED_STATE_TOKEN',
    message: string
  ) {
    super(message);
    this.name = 'StateTokenError';
    this.code = code;
  }
}

interface CompactCombatantState {
  id: string;
  ap: number;
  ammo: number;
  al: AlertnessKey;
  st: StanceKey;
  wp: WeaponId;
  ar: ArmorId;
  aw: boolean;
  lk: boolean;
  dmg: Partial<Record<SegmentKey, number>>;
}

export interface CarakussTokenEnvelope {
  v: 1;
  iat: number;
  exp: number;
  role: DemoPlayerRole;
  mode: DemoRollMode;
  vaughnShotsRound1: number;
  organ: Partial<Record<string, OrganDamageBreakdown>>;
  enc: {
    r: number;
    s: 1 | 2 | 3 | 4 | 5;
    p: ProcedureTier;
    rng: number;
    tc: number;
    sr: boolean;
    sw: string | null;
    io: string[];
    ac: string | null;
    ns: boolean;
    c: CompactCombatantState[];
  };
}

export interface DecodedCarakussSession {
  state: EncounterState;
  playerRole: DemoPlayerRole;
  mode: DemoRollMode;
  vaughnShotsRound1: number;
  organDamageByActor: Partial<Record<string, OrganDamageBreakdown>>;
  issuedAt: number;
  expiresAt: number;
}

export function resolveStateSecret(overrideSecret?: string): string {
  const fromOverride = (overrideSecret || '').trim();
  if (fromOverride) return fromOverride;
  const fromEnv = (process.env.MCP_STATE_SECRET || '').trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_DEV_STATE_SECRET;
}

function signPayloadB64Url(payloadB64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest('base64url');
}

export function encodeCarakussStateToken(
  input: {
    state: EncounterState;
    playerRole: DemoPlayerRole;
    mode: DemoRollMode;
    vaughnShotsRound1?: number;
    organDamageByActor?: Partial<Record<string, OrganDamageBreakdown>>;
  },
  options: { secret?: string; nowSec?: number; ttlSeconds?: number } = {}
): string {
  const secret = resolveStateSecret(options.secret);
  const iat = options.nowSec ?? Math.floor(Date.now() / 1000);
  const exp = iat + (options.ttlSeconds ?? DEFAULT_TOKEN_TTL_SECONDS);

  const compactCombatants: CompactCombatantState[] = input.state.combatants.map((c) => {
    const dmg: Partial<Record<SegmentKey, number>> = {};
    (Object.entries(c.segments) as Array<[SegmentKey, { taken: number; max: number }]>).forEach(
      ([segKey, seg]) => {
        if (seg && seg.taken > 0) {
          dmg[segKey] = seg.taken;
        }
      }
    );
    return {
      id: c.id,
      ap: c.ap,
      ammo: c.ammo,
      al: c.alertness,
      st: c.stance,
      wp: c.weaponId,
      ar: c.armorId,
      aw: c.awake,
      lk: c.lockedOut,
      dmg
    };
  });

  const envelope: CarakussTokenEnvelope = {
    v: 1,
    iat,
    exp,
    role: input.playerRole,
    mode: input.mode,
    vaughnShotsRound1: input.vaughnShotsRound1 ?? 0,
    organ: input.organDamageByActor ?? {},
    enc: {
      r: input.state.round,
      s: input.state.step,
      p: input.state.procedure,
      rng: input.state.rangeM,
      tc: input.state.terrainClass,
      sr: input.state.surpriseResolved,
      sw: input.state.surpriseWinnerId,
      io: input.state.initiativeOrder,
      ac: input.state.activeCombatantId,
      ns: Boolean(input.state.nixoleStabilized),
      c: compactCombatants
    }
  };

  const payloadB64 = Buffer.from(JSON.stringify(envelope), 'utf8').toString('base64url');
  const signature = signPayloadB64Url(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export function decodeCarakussStateToken(
  token: string,
  options: { secret?: string; nowSec?: number } = {}
): DecodedCarakussSession {
  if (typeof token !== 'string' || !token.includes('.')) {
    throw new StateTokenError(
      'MALFORMED_STATE_TOKEN',
      'Invalid stateToken format: expected "<payload>.<signature>". Call carakuss_start_encounter to begin a new encounter.'
    );
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new StateTokenError(
      'MALFORMED_STATE_TOKEN',
      'Invalid stateToken structure. Call carakuss_start_encounter to obtain a valid token.'
    );
  }

  const [payloadB64, providedSig] = parts;
  const secret = resolveStateSecret(options.secret);
  const expectedSig = signPayloadB64Url(payloadB64, secret);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new StateTokenError(
      'TAMPERED_STATE_TOKEN',
      'Rejected stateToken: HMAC-SHA256 signature verification failed (token was modified or signed with a different key).'
    );
  }

  let parsed: CarakussTokenEnvelope;
  try {
    const jsonStr = Buffer.from(payloadB64, 'base64url').toString('utf8');
    parsed = JSON.parse(jsonStr) as CarakussTokenEnvelope;
  } catch {
    throw new StateTokenError(
      'MALFORMED_STATE_TOKEN',
      'Rejected stateToken: payload could not be decoded.'
    );
  }

  if (!parsed || parsed.v !== 1 || !parsed.enc || !Array.isArray(parsed.enc.c)) {
    throw new StateTokenError(
      'MALFORMED_STATE_TOKEN',
      'Rejected stateToken: unsupported token schema version.'
    );
  }

  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  if (typeof parsed.exp === 'number' && nowSec > parsed.exp) {
    throw new StateTokenError(
      'EXPIRED_STATE_TOKEN',
      'State token has expired (24h limit). Call carakuss_start_encounter to launch a fresh Carakuss Dawn encounter.'
    );
  }

  const baseState = createPresetEncounter('carakuss', parsed.enc.p);
  const rehydratedCombatants = baseState.combatants.map((baseChar) => {
    const saved = parsed.enc.c.find((item) => item.id === baseChar.id);
    if (!saved) return baseChar;
    const restoredSegments = { ...baseChar.segments };
    (Object.keys(restoredSegments) as SegmentKey[]).forEach((segKey) => {
      const baseSeg = restoredSegments[segKey];
      if (!baseSeg) return;
      restoredSegments[segKey] = {
        max: baseSeg.max,
        taken: Math.max(0, Number(saved.dmg?.[segKey] ?? 0))
      };
    });
    return {
      ...baseChar,
      ap: saved.ap,
      ammo: saved.ammo,
      alertness: saved.al,
      stance: saved.st,
      weaponId: saved.wp,
      armorId: saved.ar,
      awake: saved.aw,
      lockedOut: saved.lk,
      segments: restoredSegments
    };
  });

  const state: EncounterState = {
    ...baseState,
    round: parsed.enc.r,
    step: parsed.enc.s,
    procedure: parsed.enc.p,
    rangeM: parsed.enc.rng,
    terrainClass: parsed.enc.tc,
    surpriseResolved: parsed.enc.sr,
    surpriseWinnerId: parsed.enc.sw,
    initiativeOrder: parsed.enc.io,
    activeCombatantId: parsed.enc.ac,
    hasLowKaaGrimReaper: true,
    nixoleStabilized: Boolean(parsed.enc.ns),
    combatants: rehydratedCombatants,
    combatLog: []
  };

  return {
    state,
    playerRole: parsed.role,
    mode: parsed.mode,
    vaughnShotsRound1: parsed.vaughnShotsRound1 ?? 0,
    organDamageByActor: parsed.organ ?? {},
    issuedAt: parsed.iat,
    expiresAt: parsed.exp
  };
}
