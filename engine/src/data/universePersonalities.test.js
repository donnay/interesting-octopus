import { describe, it, expect } from 'vitest';
import {
  CANONICAL_UNIVERSE_PERSONALITIES,
  getCanonicalPersonalityById,
  mergeWithCanonicalPersonalities
} from './universePersonalities';

describe('Canonical Universe Personalities (#167–#171)', () => {
  it('defines all 17 canonical Universe characters across batches #168, #169, #170, and #171', () => {
    expect(CANONICAL_UNIVERSE_PERSONALITIES).toHaveLength(17);

    const expectedIds = [
      // #168 Core Universe
      'vaughn-marie-pendleton',
      'kao-pueblo',
      'rikky-jack',
      // #169 The Rising Sun & Stevin Guild (+ Carakuss Dawn CCOP team)
      'high-chaendler-barene',
      'phillip-trent',
      'nixole',
      'ktchk',
      // #170 Between the Rocks! First & Second Crews (+1)
      'btr-first-crew-captain',
      'mr-kielan',
      'mr-harcher',
      'mr-dlameani',
      'mr-bycore',
      'btr-second-crew-captain',
      'mr-raoklan',
      'mr-garone',
      // #171 Hell of a Way to Die
      'first-tech-drive-specialist',
      'tech-number-2-ship-owner'
    ];

    expect(CANONICAL_UNIVERSE_PERSONALITIES.map((c) => c.id)).toEqual(expectedIds);

    for (const char of CANONICAL_UNIVERSE_PERSONALITIES) {
      expect(char.isCanonical).toBe(true);
      expect(char.isPublic).toBe(true);
      expect(char.narrative.length).toBeGreaterThan(120);
      expect(Array.isArray(char.storyAppearances)).toBe(true);
      expect(char.storyAppearances.length).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(char.sheetSkills)).toBe(true);
      expect(char.sheetSkills).toHaveLength(69);
      expect(Object.keys(char.damagePoints || {}).length).toBeGreaterThan(5);
    }
  });

  it('resolves Vaughn Marie Pendleton by both canonical slug and legacy Firestore ID 2t5DlS2EdbhSptu2t4pi', () => {
    const bySlug = getCanonicalPersonalityById('vaughn-marie-pendleton');
    const byLegacyId = getCanonicalPersonalityById('2t5DlS2EdbhSptu2t4pi');

    expect(bySlug).not.toBeNull();
    expect(bySlug.name).toBe('Vaughn Marie Pendleton');
    expect(bySlug.secondaryStats.aim).toBe(67);
    expect(byLegacyId?.id).toBe('vaughn-marie-pendleton');
  });

  it('deduplicates legacy Vaughn Pendelton stub during Universe directory merge while keeping community entries', () => {
    const mockFirestore = [
      {
        id: '2t5DlS2EdbhSptu2t4pi',
        name: 'Vaughn Pendelton',
        raceKey: 'human',
        narrative: ''
      },
      {
        id: 'community-1',
        name: 'I am Doprin',
        raceKey: 'lowkaa',
        narrative: 'Very round skull, with camel like lips'
      }
    ];

    const merged = mergeWithCanonicalPersonalities(mockFirestore);
    expect(merged.filter((c) => c.name.includes('Vaughn'))).toHaveLength(1);
    const vaughn = merged.find((c) => c.id === 'vaughn-marie-pendleton');
    expect(vaughn.name).toBe('Vaughn Marie Pendleton');
    expect(vaughn.narrative).toContain('March 21, 2198');
    expect(merged.some((c) => c.id === 'community-1')).toBe(true);
  });

  it('respects admin soft-deletes on canonical personality overrides', () => {
    const merged = mergeWithCanonicalPersonalities([
      { id: 'phillip-trent', status: 'Deleted' }
    ]);
    expect(merged.some((c) => c.id === 'phillip-trent')).toBe(false);
  });
});
