import { describe, it, expect } from 'vitest';
import {
  buildBlankStandardAdventure,
  buildBlankMiniZineAdventure,
  buildStarterDigitalTape,
  validateAdventureRecord,
  buildRepoExportPack
} from '../adventureSchema';

describe('adventureSchema', () => {
  it('validates all 3 starter templates cleanly', () => {
    const user = { uid: 'admin-1', email: 'kevin@theengine.com' };
    const standard = buildBlankStandardAdventure(user);
    const zine = buildBlankMiniZineAdventure(user);
    const tape = buildStarterDigitalTape(user, { cloneTape01: true });

    expect(validateAdventureRecord(standard).valid).toBe(true);
    expect(validateAdventureRecord(zine).valid).toBe(true);
    expect(validateAdventureRecord(tape).valid).toBe(true);
    expect(tape.ownerUid).toBe('admin-1');
    expect(tape.visibility).toBe('draft');
  });

  it('catches malformed IDs, invalid skills, broken node transitions, and out-of-range O2/turn caps', () => {
    const brokenTape = buildStarterDigitalTape();
    brokenTape.id = 'Invalid ID With Spaces!';
    brokenTape.tapeCartridge.maxOxygenTicks = 99;
    brokenTape.tapeCartridge.nodes.act1_opening.defaultActions[0].skillKey = 'magic_fireball';
    brokenTape.tapeCartridge.nodes.act1_opening.exitTriggers[0].nextNodeId = 'nonexistent_node';

    const result = validateAdventureRecord(brokenTape);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('kebab-case'))).toBe(true);
    expect(result.errors.some((e) => e.includes('maxOxygenTicks'))).toBe(true);
    expect(result.errors.some((e) => e.includes('unknown skillKey'))).toBe(true);
    expect(result.errors.some((e) => e.includes('missing node'))).toBe(true);
  });

  it('builds deterministic repo export packs for Digital Tapes and Mini-Zines', () => {
    const tape = buildStarterDigitalTape(null, { cloneTape01: false });
    tape.id = 'tape-03-europa-drift';
    const tapePack = buildRepoExportPack(tape);
    expect(tapePack.jsonRepoPath).toBe('shared/genesis-rules/tapes/tape-03-europa-drift.json');
    expect(tapePack.markdownStub).toBeNull();
    expect(JSON.parse(tapePack.jsonContent).id).toBe('tape-03-europa-drift');

    const zine = buildBlankMiniZineAdventure();
    zine.id = 'tape-04-titan-run';
    const zinePack = buildRepoExportPack(zine);
    expect(zinePack.jsonRepoPath).toBe('shared/genesis-rules/adventures/tape-04-titan-run.json');
    expect(zinePack.markdownStub).toContain('layout: layouts/regulum.njk');
    expect(zinePack.instructions).toContain('contrib/adventure-tape-04-titan-run');
  });
});
