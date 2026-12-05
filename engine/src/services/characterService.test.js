import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDocSnapshots = new Map();
const mockSetDocCalls = [];

vi.mock('../firebase', () => ({
  db: { __mockDb: true }
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, ...segments) => ({ path: segments.join('/') })),
  doc: vi.fn((dbOrCol, ...segments) => {
    const base = dbOrCol?.path ? `${dbOrCol.path}/` : '';
    const fullPath = `${base}${segments.join('/')}`;
    return { path: fullPath, id: fullPath.split('/').pop() };
  }),
  getDoc: vi.fn(async (ref) => {
    const data = mockDocSnapshots.get(ref.path);
    return {
      exists: () => Boolean(data),
      id: ref.id,
      data: () => data
    };
  }),
  setDoc: vi.fn(async (ref, payload, options) => {
    mockSetDocCalls.push({ path: ref.path, payload, options });
  }),
  getDocs: vi.fn(async () => ({ docs: [] })),
  deleteDoc: vi.fn(async () => {}),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => '__SERVER_TIMESTAMP__')
}));

import {
  sanitizeCharacterForFirestore,
  updateCharacterImage
} from './characterService';
import { getCanonicalPersonalityById } from '../data/universePersonalities';

const FIRESTORE_ALLOWED_CHARACTER_KEYS = new Set([
  'id',
  'name',
  'sex',
  'raceKey',
  'raceName',
  'occupation',
  'occupationName',
  'attributes',
  'appearance',
  'appearanceInfo',
  'secondaryStats',
  'damagePoints',
  'bgSkills',
  'enculturedSkills',
  'sheetSkills',
  'vitals',
  'narrative',
  'imageUrl',
  'aiPortrait',
  'portraitPrompt',
  'portraitSeed',
  'equipmentNotes',
  'weaponsNotes',
  'vehiclesNotes',
  'commentsNotes',
  'generalNotes',
  'notes',
  'isPublic',
  'controlMode',
  'aiDoctrine',
  'aiPersona',
  'userId',
  'authorId',
  'authorEmail',
  'authorName',
  'status',
  'createdByAnonymous',
  'deletedAt',
  'cleanupReason',
  'purgeAfter',
  'createdAt',
  'updatedAt',
  'createdAtClient'
]);

describe('characterService canonical persistence & Firestore alignment', () => {
  beforeEach(() => {
    mockDocSnapshots.clear();
    mockSetDocCalls.length = 0;
  });

  it('strips static-only canonical metadata in sanitizeCharacterForFirestore so writes comply with firestore.rules', () => {
    const vaughn = getCanonicalPersonalityById('vaughn-marie-pendleton');
    expect(vaughn).toBeTruthy();

    const sanitized = sanitizeCharacterForFirestore(vaughn);
    expect(sanitized.name).toBe('Vaughn Marie Pendleton');
    expect(sanitized.sex).toBe('Female');
    expect(sanitized.raceKey).toBe('human');
    expect(sanitized.attributes).toBeTruthy();

    for (const key of Object.keys(sanitized)) {
      expect(FIRESTORE_ALLOWED_CHARACTER_KEYS.has(key)).toBe(true);
    }
    expect(sanitized.isCanonical).toBeUndefined();
    expect(sanitized.canonicalBatch).toBeUndefined();
    expect(sanitized.canonicalGroup).toBeUndefined();
    expect(sanitized.aliases).toBeUndefined();
    expect(sanitized.legacyIds).toBeUndefined();
    expect(sanitized.storyAppearances).toBeUndefined();
    expect(sanitized.skillOverrides).toBeUndefined();
  });

  it('upserts full valid documents to both user vault and public_characters when updating portrait on vaughn-marie-pendleton before docs exist', async () => {
    const ok = await updateCharacterImage(
      'staff-uid-1',
      'vaughn-marie-pendleton',
      'data:image/jpeg;base64,abc123'
    );
    expect(ok).toBe(true);
    expect(mockSetDocCalls).toHaveLength(2);

    const vaultWrite = mockSetDocCalls.find(
      (c) => c.path === 'users/staff-uid-1/characters/vaughn-marie-pendleton'
    );
    const publicWrite = mockSetDocCalls.find(
      (c) => c.path === 'public_characters/vaughn-marie-pendleton'
    );
    expect(vaultWrite).toBeTruthy();
    expect(publicWrite).toBeTruthy();

    for (const write of [vaultWrite, publicWrite]) {
      const p = write.payload;
      expect(p.id).toBe('vaughn-marie-pendleton');
      expect(p.name).toBe('Vaughn Marie Pendleton');
      expect(p.sex).toBe('Female');
      expect(p.raceKey).toBe('human');
      expect(p.attributes).toBeTruthy();
      expect(p.authorId).toBeTruthy();
      expect(p.imageUrl).toBe('data:image/jpeg;base64,abc123');
      expect(p.aiPortrait).toBeNull();
      expect(p.isPublic).toBe(true);
      for (const key of Object.keys(p)) {
        expect(FIRESTORE_ALLOWED_CHARACTER_KEYS.has(key)).toBe(true);
      }
    }
  });

  it('updates an existing private vault character image without auto-creating a public_characters doc', async () => {
    mockDocSnapshots.set('users/owner-uid/characters/private-char-1', {
      id: 'private-char-1',
      name: 'Private Agent',
      sex: 'Male',
      raceKey: 'human',
      attributes: { ps: 50 },
      isPublic: false
    });

    await updateCharacterImage('owner-uid', 'private-char-1', 'data:image/jpeg;base64,xyz789');

    expect(mockSetDocCalls).toHaveLength(1);
    expect(mockSetDocCalls[0].path).toBe('users/owner-uid/characters/private-char-1');
    expect(mockSetDocCalls[0].payload.imageUrl).toBe('data:image/jpeg;base64,xyz789');
  });
});
