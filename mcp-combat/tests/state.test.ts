import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPresetEncounter, resolveSurprise } from '../src/engine/index.js';
import { EncounterStateSchema, EncounterStore } from '../src/index.js';

describe('EncounterStore — Stateful (encounter_id) & Stateless (encounter_state) Modes', () => {
  it('supports stateful encounter_id persistence to disk and reload across stores', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caudex-store-'));
    const stateFile = path.join(tmpDir, 'encounters.json');

    const store1 = new EncounterStore({ filePath: stateFile });
    const created = store1.create(createPresetEncounter('carakuss', 3), 'session-carakuss');
    expect(created.id).toBe('session-carakuss');

    const { state, stateful } = store1.resolve({ encounter_id: 'session-carakuss' });
    expect(stateful).toBe(true);

    const surprised = resolveSurprise(state, { useCanonicalExample: true });
    store1.commit(surprised.state, stateful);

    // Load a fresh store pointing at the same file
    const store2 = new EncounterStore({ filePath: stateFile });
    const reloaded = store2.get('session-carakuss');
    expect(reloaded?.surpriseWinnerId).toBe('vaughn');
    expect(reloaded?.step).toBe(3);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('supports stateless pass-through EncounterState without touching store map', () => {
    const store = new EncounterStore();
    const statelessInput = createPresetEncounter('andromedian', 2, 'stateless-demo');

    const resolved = store.resolve({ encounter_state: statelessInput });
    expect(resolved.stateful).toBe(false);
    expect(store.listIds()).toHaveLength(0);

    const modified = { ...resolved.state, rangeM: 8.5 };
    const committed = store.commit(modified, resolved.stateful);
    expect(committed.rangeM).toBe(8.5);
    expect(store.listIds()).toHaveLength(0);
  });

  it('rejects malformed EncounterState payloads via strict Zod schema', () => {
    expect(() =>
      EncounterStateSchema.parse({
        id: 'bad',
        title: 'Bad',
        ambient: '',
        terrainClass: 99, // Invalid max 9
        rangeM: 5,
        inMediaRes: false,
        procedure: 4, // Invalid tier
        round: 1,
        step: 1,
        surpriseResolved: false,
        surpriseWinnerId: null,
        surpriseResults: null,
        initiativeOrder: [],
        initiativeRolls: null,
        activeCombatantId: null,
        combatants: [],
        combatLog: []
      })
    ).toThrow();
  });
});
