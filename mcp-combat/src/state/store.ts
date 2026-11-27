import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AdventureSessionState,
  CharacterRecord,
  SquadRecord
} from '../../../shared/genesis-rules/types.js';
import type { EncounterState } from '../engine/index.js';
import { EncounterStateSchema } from './schemas.js';

export interface EncounterStoreOptions {
  filePath?: string;
}

export interface ResolvedEncounter {
  state: EncounterState;
  stateful: boolean;
}

export interface ResolvedRecord<T> {
  record: T;
  stateful: boolean;
}

function deepClone<T>(val: T): T {
  return structuredClone(val);
}

/**
 * Dual-mode GenesisStateStore (`EncounterStore` backward-compatible alias):
 * - Stateful: stores Encounters, Characters, Squads, and Adventure sessions in memory (+ optional JSON disk file)
 * - Stateless: accepts and returns caller-supplied JSON objects without requiring Firebase auth
 */
export class EncounterStore {
  private readonly sessions = new Map<string, EncounterState>();
  private readonly characters = new Map<string, CharacterRecord>();
  private readonly squads = new Map<string, SquadRecord>();
  private readonly adventures = new Map<string, AdventureSessionState>();
  private readonly filePath?: string;

  constructor(options: EncounterStoreOptions = {}) {
    this.filePath = options.filePath ?? process.env.CAUDEX_STATE_FILE;
    if (this.filePath) {
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;

      // Legacy flat format (map of encounterId -> EncounterState) vs expanded envelope
      if (parsed && typeof parsed === 'object' && ('encounters' in parsed || 'characters' in parsed || 'adventures' in parsed)) {
        const encMap = (parsed.encounters as Record<string, unknown>) || {};
        for (const [id, candidate] of Object.entries(encMap)) {
          const res = EncounterStateSchema.safeParse(candidate);
          if (res.success) this.sessions.set(id, res.data);
        }
        const charMap = (parsed.characters as Record<string, CharacterRecord>) || {};
        for (const [id, c] of Object.entries(charMap)) {
          this.characters.set(id, c);
        }
        const squadMap = (parsed.squads as Record<string, SquadRecord>) || {};
        for (const [id, s] of Object.entries(squadMap)) {
          this.squads.set(id, s);
        }
        const advMap = (parsed.adventures as Record<string, AdventureSessionState>) || {};
        for (const [id, a] of Object.entries(advMap)) {
          this.adventures.set(id, a);
        }
      } else {
        for (const [id, candidate] of Object.entries(parsed)) {
          const res = EncounterStateSchema.safeParse(candidate);
          if (res.success) {
            this.sessions.set(id, res.data);
          }
        }
      }
    } catch {
      // Ignore corrupt or empty initial file; fresh store starts cleanly
    }
  }

  private persistToDisk(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const encounters: Record<string, EncounterState> = {};
    for (const [id, st] of this.sessions.entries()) encounters[id] = st;

    const characters: Record<string, CharacterRecord> = {};
    for (const [id, ch] of this.characters.entries()) characters[id] = ch;

    const squads: Record<string, SquadRecord> = {};
    for (const [id, sq] of this.squads.entries()) squads[id] = sq;

    const adventures: Record<string, AdventureSessionState> = {};
    for (const [id, adv] of this.adventures.entries()) adventures[id] = adv;

    const hasExpanded =
      this.characters.size > 0 || this.squads.size > 0 || this.adventures.size > 0;
    const payload = hasExpanded
      ? { encounters, characters, squads, adventures }
      : encounters;

    fs.writeFileSync(this.filePath, JSON.stringify(payload, null, 2), 'utf8');
  }

  // --- Combat Encounter State (backward-compatible) ---
  create(initialState: EncounterState, customId?: string): EncounterState {
    const id = customId ?? `${initialState.presetKey ?? 'enc'}-${crypto.randomUUID().slice(0, 8)}`;
    const stored: EncounterState = deepClone({ ...initialState, id });
    this.sessions.set(id, stored);
    this.persistToDisk();
    return deepClone(stored);
  }

  get(encounterId: string): EncounterState | undefined {
    const found = this.sessions.get(encounterId);
    return found ? deepClone(found) : undefined;
  }

  listIds(): string[] {
    return Array.from(this.sessions.keys());
  }

  resolve(input: { encounter_id?: string; encounter_state?: unknown }): ResolvedEncounter {
    if (input.encounter_state !== undefined) {
      const validated = EncounterStateSchema.parse(input.encounter_state);
      const cloned = deepClone(validated);
      if (input.encounter_id) {
        const synced = { ...cloned, id: input.encounter_id };
        this.sessions.set(synced.id, deepClone(synced));
        this.persistToDisk();
        return { state: synced, stateful: true };
      }
      return { state: cloned, stateful: false };
    }

    if (input.encounter_id) {
      const found = this.sessions.get(input.encounter_id);
      if (!found) {
        const active = this.listIds();
        throw new Error(
          `Encounter "${input.encounter_id}" not found. Active sessions: ${
            active.length > 0 ? active.join(', ') : '(none — call machina_create_encounter first)'
          }.`
        );
      }
      return { state: deepClone(found), stateful: true };
    }

    throw new Error(
      'Missing encounter reference: pass either "encounter_id" (stateful session) or "encounter_state" (stateless JSON object).'
    );
  }

  commit(nextState: EncounterState, stateful: boolean): EncounterState {
    const cloned = deepClone(nextState);
    if (stateful) {
      this.sessions.set(cloned.id, deepClone(cloned));
      this.persistToDisk();
    }
    return cloned;
  }

  // --- Character / Personality State ---
  saveCharacter(character: CharacterRecord, customId?: string): CharacterRecord {
    const id = customId || character.id || `char-${crypto.randomUUID().slice(0, 8)}`;
    const stored: CharacterRecord = deepClone({ ...character, id });
    this.characters.set(id, stored);
    this.persistToDisk();
    return deepClone(stored);
  }

  getCharacter(characterId: string): CharacterRecord | undefined {
    const found = this.characters.get(characterId);
    return found ? deepClone(found) : undefined;
  }

  listCharacterIds(): string[] {
    return Array.from(this.characters.keys());
  }

  resolveCharacter(input: { character_id?: string; character?: CharacterRecord }): ResolvedRecord<CharacterRecord> {
    if (input.character !== undefined) {
      const cloned = deepClone(input.character);
      if (input.character_id) {
        const synced = { ...cloned, id: input.character_id };
        this.characters.set(input.character_id, deepClone(synced));
        this.persistToDisk();
        return { record: synced, stateful: true };
      }
      return { record: cloned, stateful: false };
    }
    if (input.character_id) {
      const found = this.characters.get(input.character_id);
      if (!found) {
        throw new Error(
          `Character "${input.character_id}" not found in local store. Pass a "character" JSON object or create one via chargen_create_character.`
        );
      }
      return { record: deepClone(found), stateful: true };
    }
    throw new Error('Missing character reference: pass "character_id" or "character" JSON object.');
  }

  // --- Squad State ---
  saveSquad(squad: SquadRecord, customId?: string): SquadRecord {
    const id = customId || squad.id || `squad-${crypto.randomUUID().slice(0, 8)}`;
    const stored: SquadRecord = deepClone({ ...squad, id });
    this.squads.set(id, stored);
    this.persistToDisk();
    return deepClone(stored);
  }

  getSquad(squadId: string): SquadRecord | undefined {
    const found = this.squads.get(squadId);
    return found ? deepClone(found) : undefined;
  }

  listSquadIds(): string[] {
    return Array.from(this.squads.keys());
  }

  // --- Adventure Session State ---
  saveAdventure(session: AdventureSessionState, customId?: string): AdventureSessionState {
    const id = customId || session.id || `adv-${crypto.randomUUID().slice(0, 8)}`;
    const stored: AdventureSessionState = deepClone({ ...session, id });
    this.adventures.set(id, stored);
    this.persistToDisk();
    return deepClone(stored);
  }

  getAdventure(sessionId: string): AdventureSessionState | undefined {
    const found = this.adventures.get(sessionId);
    return found ? deepClone(found) : undefined;
  }

  listAdventureIds(): string[] {
    return Array.from(this.adventures.keys());
  }

  resolveAdventure(input: { session_id?: string; adventure_state?: AdventureSessionState }): ResolvedRecord<AdventureSessionState> {
    if (input.adventure_state !== undefined) {
      const cloned = deepClone(input.adventure_state);
      if (input.session_id) {
        const synced = { ...cloned, id: input.session_id };
        this.adventures.set(input.session_id, deepClone(synced));
        this.persistToDisk();
        return { record: synced, stateful: true };
      }
      return { record: cloned, stateful: false };
    }
    if (input.session_id) {
      const found = this.adventures.get(input.session_id);
      if (!found) {
        throw new Error(
          `Adventure session "${input.session_id}" not found. Call adventure_initialize_session first or pass "adventure_state" JSON.`
        );
      }
      return { record: deepClone(found), stateful: true };
    }
    throw new Error('Missing adventure session reference: pass "session_id" or "adventure_state".');
  }
}
