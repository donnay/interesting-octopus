import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { isSoftDeletedRecord, sanitizeCharacterForFirestore } from '../characterService';

const require = createRequire(import.meta.url);
const {
  ANONYMOUS_SOFT_DELETE_MS,
  ANONYMOUS_HARD_DELETE_MS,
  cleanupAnonymousRecords,
  isRecordSoftDeleted
} = require('../../../../functions/cleanupAnonymous.js');

function makeDoc(id, data, { parentUserId = null, createTimeMs = null } = {}) {
  const ref = {
    id,
    path: parentUserId ? `users/${parentUserId}/characters/${id}` : `col/${id}`,
    parent: parentUserId ? { parent: { id: parentUserId } } : null
  };
  return {
    id,
    ref,
    createTime: createTimeMs ? { toMillis: () => createTimeMs } : undefined,
    data: () => data
  };
}

describe('Automatic Anonymous User Record Cleanup (48h Soft-Delete & 7d Purge)', () => {
  const NOW_MS = Date.parse('2026-11-27T12:00:00.000Z');
  const HOUR_MS = 60 * 60 * 1000;
  const DAY_MS = 24 * HOUR_MS;

  it('defines canonical 48-hour soft-delete and 7-day permanent purge thresholds', () => {
    expect(ANONYMOUS_SOFT_DELETE_MS).toBe(48 * HOUR_MS);
    expect(ANONYMOUS_HARD_DELETE_MS).toBe(7 * DAY_MS);
    expect(isRecordSoftDeleted({ status: 'Deleted' })).toBe(true);
    expect(isRecordSoftDeleted({ status: 'deleted' })).toBe(true);
    expect(isRecordSoftDeleted({ status: 'Active' })).toBe(false);
    expect(isSoftDeletedRecord({ status: 'Deleted' })).toBe(true);
    expect(isSoftDeletedRecord({ status: 'Active' })).toBe(false);
  });

  it('retains anonymous records <48h, marks >=48h as status "Deleted", purges >=7d, and never touches registered or upgraded users', async () => {
    const authUsers = [
      // Active anonymous guest
      { uid: 'anon-1', email: null, providerData: [] },
      // Registered user
      { uid: 'reg-1', email: 'player@genesisrpg.com', providerData: [{ providerId: 'password' }] },
      // Formerly anonymous user who linked/upgraded their account to Google
      { uid: 'upgraded-1', email: 'upgraded@genesisrpg.com', providerData: [{ providerId: 'google.com' }] }
    ];

    const vaultDocs = [
      // 12h old anonymous character -> KEEP untouched
      makeDoc(
        'char-fresh-12h',
        { name: 'Fresh Guest', createdAt: NOW_MS - 12 * HOUR_MS, status: 'Active' },
        { parentUserId: 'anon-1' }
      ),
      // 50h old anonymous character -> MARK status: 'Deleted'
      makeDoc(
        'char-stale-50h',
        { name: 'Stale Guest', createdAt: NOW_MS - 50 * HOUR_MS, status: 'Active' },
        { parentUserId: 'anon-1' }
      ),
      // 60h old anonymous character ALREADY marked Deleted -> SKIP redundant write
      makeDoc(
        'char-already-deleted-60h',
        { name: 'Already Soft-Deleted', createdAt: NOW_MS - 60 * HOUR_MS, status: 'Deleted' },
        { parentUserId: 'anon-1' }
      ),
      // 8d old anonymous character -> PERMANENTLY DELETE from database
      makeDoc(
        'char-expired-8d',
        { name: 'Expired Guest', createdAt: NOW_MS - 8 * DAY_MS, status: 'Deleted' },
        { parentUserId: 'anon-1' }
      ),
      // 10d old registered user character -> NEVER TOUCH
      makeDoc(
        'char-registered-10d',
        { name: 'Veteran PC', createdAt: NOW_MS - 10 * DAY_MS, status: 'Active' },
        { parentUserId: 'reg-1' }
      ),
      // 9d old upgraded user character with createdByAnonymous: true -> PROTECTED because account upgraded!
      makeDoc(
        'char-upgraded-9d',
        { name: 'Upgraded PC', createdByAnonymous: true, createdAt: NOW_MS - 9 * DAY_MS, status: 'Active' },
        { parentUserId: 'upgraded-1' }
      )
    ];

    const publicDocs = [
      // 49h old anonymous public mirror missing createdAt field (uses doc createTime fallback) -> MARK Deleted
      makeDoc(
        'pub-anon-49h',
        { name: 'Public Guest', authorId: 'anon-1' },
        { createTimeMs: NOW_MS - 49 * HOUR_MS }
      ),
      // 7.5d old anonymous public mirror -> HARD DELETE
      makeDoc(
        'pub-anon-7.5d',
        { name: 'Old Public Guest', authorId: 'anon-1', status: 'Deleted', createdAt: NOW_MS - 7.5 * DAY_MS }
      )
    ];

    const teamDocs = [
      // 72h old anonymous squad -> MARK Deleted
      makeDoc('team-anon-72h', {
        name: 'Temp Squad',
        ownerId: 'anon-1',
        createdAt: new Date(NOW_MS - 72 * HOUR_MS).toISOString()
      }),
      // 14d old anonymous squad -> HARD DELETE
      makeDoc('team-anon-14d', {
        name: 'Ancient Temp Squad',
        ownerId: 'anon-1',
        status: 'Deleted',
        createdAt: NOW_MS - 14 * DAY_MS
      })
    ];

    const adventureDocs = [
      // 48h exact boundary anonymous adventure -> MARK Deleted
      makeDoc('adv-anon-48h', {
        title: 'Sedna Trial',
        ownerId: 'anon-2-firestore-only',
        createdByAnonymous: true,
        createdAt: NOW_MS - 48 * HOUR_MS,
        status: 'active'
      })
    ];

    const setCalls = [];
    const deleteCalls = [];
    const commitMock = vi.fn().mockResolvedValue(undefined);

    const mockDb = {
      collection: (name) => ({
        get: async () => {
          if (name === 'users') {
            return { docs: [makeDoc('anon-2-firestore-only', { uid: 'anon-2-firestore-only', isAnonymous: true })] };
          }
          if (name === 'public_characters') return { docs: publicDocs };
          if (name === 'teams') return { docs: teamDocs };
          if (name === 'adventures') return { docs: adventureDocs };
          return { docs: [] };
        }
      }),
      collectionGroup: (name) => ({
        get: async () => (name === 'characters' ? { docs: vaultDocs } : { docs: [] })
      }),
      batch: () => ({
        set: (ref, payload, opts) => setCalls.push({ id: ref.id, payload, opts }),
        delete: (ref) => deleteCalls.push(ref.id),
        commit: commitMock
      })
    };

    const mockAuth = {
      listUsers: async () => ({ users: authUsers, pageToken: undefined })
    };

    const summary = await cleanupAnonymousRecords(mockDb, mockAuth, { nowMs: NOW_MS });

    expect(summary.softDeletedCount).toBe(4);
    expect(summary.hardDeletedCount).toBe(3);
    expect(summary.alreadySoftDeletedCount).toBe(1);
    expect(summary.skippedActiveCount).toBe(1);

    // Verify exact records marked Status: 'Deleted' (>= 48h and < 7d)
    const softDeletedIds = setCalls.map((c) => c.id).sort();
    expect(softDeletedIds).toEqual([
      'adv-anon-48h',
      'char-stale-50h',
      'pub-anon-49h',
      'team-anon-72h'
    ]);
    for (const call of setCalls) {
      expect(call.payload.status).toBe('Deleted');
      expect(call.payload.cleanupReason).toBe('anonymous_48h_ttl');
      expect(call.opts).toEqual({ merge: true });
    }

    // Verify exact records permanently removed from database (>= 7d)
    expect(deleteCalls.sort()).toEqual([
      'char-expired-8d',
      'pub-anon-7.5d',
      'team-anon-14d'
    ]);

    // Verify registered & upgraded users were completely untouched
    expect(softDeletedIds).not.toContain('char-registered-10d');
    expect(softDeletedIds).not.toContain('char-upgraded-9d');
    expect(deleteCalls).not.toContain('char-registered-10d');
    expect(deleteCalls).not.toContain('char-upgraded-9d');
    expect(commitMock).toHaveBeenCalledTimes(1);
  });

  it('preserves status and createdByAnonymous metadata when sanitizing character payloads for Firestore', () => {
    const sanitized = sanitizeCharacterForFirestore({
      name: 'Guest Scout',
      sex: 'F',
      raceKey: 'human',
      attributes: { ps: 50 },
      status: 'Active',
      createdByAnonymous: true
    });
    expect(sanitized.status).toBe('Active');
    expect(sanitized.createdByAnonymous).toBe(true);
  });
});
