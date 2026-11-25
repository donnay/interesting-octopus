import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { EncounterState } from '../engine/index.js';
import { EncounterStateSchema } from './schemas.js';

export interface EncounterStoreOptions {
  filePath?: string;
}

export interface ResolvedEncounter {
  state: EncounterState;
  stateful: boolean;
}

function deepClone<T>(val: T): T {
  return structuredClone(val);
}

/**
 * Dual-mode EncounterStore:
 * - Stateful: stores encounters in memory (and optional JSON file on disk) keyed by encounter_id
 * - Stateless: validates and passes through caller-supplied EncounterState JSON objects
 */
export class EncounterStore {
  private readonly sessions = new Map<string, EncounterState>();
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
      for (const [id, candidate] of Object.entries(parsed)) {
        const res = EncounterStateSchema.safeParse(candidate);
        if (res.success) {
          this.sessions.set(id, res.data);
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
    const obj: Record<string, EncounterState> = {};
    for (const [id, st] of this.sessions.entries()) {
      obj[id] = st;
    }
    fs.writeFileSync(this.filePath, JSON.stringify(obj, null, 2), 'utf8');
  }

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
}
