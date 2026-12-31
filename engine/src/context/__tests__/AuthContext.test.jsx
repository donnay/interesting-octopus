import { describe, it, expect, vi, beforeEach } from 'vitest';

const getDocMock = vi.fn(() => Promise.resolve({ exists: () => false, data: () => null }));
const setDocMock = vi.fn(() => Promise.resolve());
const docMock = vi.fn((_db, col, id) => ({ path: `${col}/${id}` }));
const serverTimestampMock = vi.fn(() => 'SERVER_TS');
const memoryLocalCacheMock = vi.fn(() => ({ kind: 'memory' }));
const persistentLocalCacheMock = vi.fn(() => ({ kind: 'persistent' }));
const initializeFirestoreMock = vi.fn(() => ({ name: 'mock-db' }));

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({ name: 'mock-app' }))
}));

vi.mock('firebase/app-check', () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaEnterpriseProvider: vi.fn(),
  ReCaptchaV3Provider: vi.fn()
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({ name: 'mock-auth' })),
  onAuthStateChanged: vi.fn(() => () => {}),
  signInWithPopup: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  getAdditionalUserInfo: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInAnonymously: vi.fn(),
  signOut: vi.fn()
}));

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(() => ({ name: 'mock-functions' }))
}));

vi.mock('firebase/storage', () => ({
  getStorage: vi.fn(() => ({ name: 'mock-storage' }))
}));

vi.mock('firebase/firestore', () => ({
  initializeFirestore: initializeFirestoreMock,
  memoryLocalCache: memoryLocalCacheMock,
  persistentLocalCache: persistentLocalCacheMock,
  persistentMultipleTabManager: vi.fn(),
  doc: docMock,
  getDoc: getDocMock,
  setDoc: setDocMock,
  serverTimestamp: serverTimestampMock
}));

describe('Firestore memoryLocalCache & AuthContext cross-tab profile sync dedupe', () => {
  beforeEach(() => {
    window.localStorage.clear();
    getDocMock.mockClear();
    setDocMock.mockClear();
    docMock.mockClear();
    memoryLocalCacheMock.mockClear();
    persistentLocalCacheMock.mockClear();
    initializeFirestoreMock.mockClear();
  });

  it('configures Firestore with memoryLocalCache and never uses persistentLocalCache', async () => {
    vi.resetModules();
    const firebaseMod = await import('../../firebase');
    expect(memoryLocalCacheMock).toHaveBeenCalledTimes(1);
    expect(persistentLocalCacheMock).not.toHaveBeenCalled();
    expect(initializeFirestoreMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        localCache: { kind: 'memory' },
        experimentalAutoDetectLongPolling: true
      })
    );
    expect(firebaseMod.resolveFirestoreCache()).toEqual({ kind: 'memory' });
  });

  it('deduplicates startup users/{uid} setDoc across tabs using a 15-minute localStorage TTL', async () => {
    const {
      syncUserProfileToFirestore,
      getProfileSyncStorageKey,
      PROFILE_SYNC_TTL_MS
    } = await import('../AuthContext');

    const user = {
      uid: 'uid-cross-tab-1',
      email: 'agent@example.com',
      displayName: 'Agent One',
      photoURL: null,
      isAnonymous: false,
      emailVerified: true,
      providerData: [{ providerId: 'google.com' }],
      metadata: { creationTime: '2026-01-01T00:00:00Z', lastSignInTime: '2026-12-31T00:00:00Z' }
    };

    const t0 = 1_700_000_000_000;
    const first = await syncUserProfileToFirestore(user, { now: t0, db: { name: 'mock-db' } });
    expect(first).toBe(true);
    expect(setDocMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(getProfileSyncStorageKey(user.uid))).toBe(String(t0));

    // Second tab opening 5 seconds later skips setDoc
    const second = await syncUserProfileToFirestore(user, { now: t0 + 5_000, db: { name: 'mock-db' } });
    expect(second).toBe(false);
    expect(setDocMock).toHaveBeenCalledTimes(1);

    // After TTL expires, profile sync runs again
    const third = await syncUserProfileToFirestore(user, {
      now: t0 + PROFILE_SYNC_TTL_MS + 1,
      db: { name: 'mock-db' }
    });
    expect(third).toBe(true);
    expect(setDocMock).toHaveBeenCalledTimes(2);
  });

  it('clears the localStorage sync claim if setDoc fails so a later load can retry', async () => {
    const { syncUserProfileToFirestore, getProfileSyncStorageKey } = await import('../AuthContext');
    setDocMock.mockRejectedValueOnce(new Error('offline'));

    const user = {
      uid: 'uid-retry-1',
      isAnonymous: true,
      emailVerified: false,
      providerData: []
    };
    const t0 = 1_700_000_010_000;
    const ok1 = await syncUserProfileToFirestore(user, { now: t0, db: { name: 'mock-db' } });
    expect(ok1).toBe(false);
    expect(window.localStorage.getItem(getProfileSyncStorageKey(user.uid))).toBeNull();

    const ok2 = await syncUserProfileToFirestore(user, { now: t0 + 1_000, db: { name: 'mock-db' } });
    expect(ok2).toBe(true);
    expect(setDocMock).toHaveBeenCalledTimes(2);
  });

  it('prevents concurrent in-flight setDoc mutations for the same user', async () => {
    let resolveWrite;
    setDocMock.mockImplementationOnce(
      () => new Promise((resolve) => { resolveWrite = resolve; })
    );
    const { syncUserProfileToFirestore } = await import('../AuthContext');
    const user = { uid: 'uid-concurrent-1', isAnonymous: true, providerData: [] };
    const t0 = 1_700_000_020_000;

    const p1 = syncUserProfileToFirestore(user, { now: t0, db: { name: 'mock-db' } });
    const p2 = syncUserProfileToFirestore(user, { now: t0, db: { name: 'mock-db' } });
    await Promise.resolve();
    await Promise.resolve();
    resolveWrite();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect([r1, r2]).toEqual([true, false]);
    expect(setDocMock).toHaveBeenCalledTimes(1);
  });
});
