import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUploadBytes = vi.fn();
const mockGetDownloadURL = vi.fn();
const mockOptimizeImage = vi.fn(async () => 'data:image/jpeg;base64,fallback123');

vi.mock('../firebase', () => ({
  storage: { __mockStorage: true }
}));

vi.mock('firebase/storage', () => ({
  ref: vi.fn((_storage, path) => ({ fullPath: path })),
  uploadBytes: (...args) => mockUploadBytes(...args),
  getDownloadURL: (...args) => mockGetDownloadURL(...args)
}));

vi.mock('../utils/imageOptimizer', () => ({
  optimizeImageForStorage: (...args) => mockOptimizeImage(...args)
}));

import {
  buildPortraitStoragePath,
  resolvePortraitForPersistence
} from './portraitStorageService';

describe('portraitStorageService (Firebase Cloud Storage uploads)', () => {
  beforeEach(() => {
    mockUploadBytes.mockReset();
    mockGetDownloadURL.mockReset();
    mockOptimizeImage.mockClear();
    mockUploadBytes.mockResolvedValue({});
    mockGetDownloadURL.mockResolvedValue(
      'https://firebasestorage.googleapis.com/v0/b/genesisrpg-site.firebasestorage.app/o/portraits%2Ftest.jpg?alt=media'
    );
  });

  it('builds canonical, team, and user storage paths safely', () => {
    expect(
      buildPortraitStoragePath({
        userId: 'staff-1',
        characterId: 'vaughn-marie-pendleton',
        isCanonical: true,
        isStaff: true,
        ext: 'png'
      })
    ).toMatch(/^portraits\/canonical\/vaughn-marie-pendleton\/\d+\.png$/);

    expect(
      buildPortraitStoragePath({
        userId: 'user-1',
        teamId: 'team-alpha',
        ext: 'webp'
      })
    ).toMatch(/^portraits\/teams\/team-alpha\/\d+\.webp$/);

    expect(
      buildPortraitStoragePath({
        userId: 'user-42',
        characterId: 'char-7',
        ext: 'jpg'
      })
    ).toMatch(/^portraits\/users\/user-42\/char-7-\d+\.jpg$/);
  });

  it('uploads canonical staff portraits to Cloud Storage and returns HTTPS download URL', async () => {
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'vaughn.png', {
      type: 'image/png'
    });

    const url = await resolvePortraitForPersistence(file, {
      userId: 'staff-1',
      characterId: 'vaughn-marie-pendleton',
      isCanonical: true,
      isStaff: true
    });

    expect(url).toMatch(/^https:\/\/firebasestorage\.googleapis\.com\//);
    expect(mockUploadBytes).toHaveBeenCalledTimes(1);
    const [refArg, blobArg, metaArg] = mockUploadBytes.mock.calls[0];
    expect(refArg.fullPath).toMatch(/^portraits\/canonical\/vaughn-marie-pendleton\/\d+\.png$/);
    expect(blobArg).toBe(file);
    expect(metaArg).toEqual({
      contentType: 'image/png',
      cacheControl: 'public, max-age=31536000, immutable'
    });
  });

  it('uploads data:image/* portraits for users and teams and returns HTTPS URLs', async () => {
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQ';
    const userUrl = await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      characterId: 'char-9'
    });
    expect(userUrl).toMatch(/^https:\/\/firebasestorage\.googleapis\.com\//);
    expect(mockUploadBytes.mock.calls[0][0].fullPath).toMatch(/^portraits\/users\/user-42\/char-9-\d+\.jpg$/);

    await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      teamId: 'team-alpha'
    });
    expect(mockUploadBytes.mock.calls[1][0].fullPath).toMatch(/^portraits\/teams\/team-alpha\/\d+\.jpg$/);
  });

  it('returns existing HTTPS or local asset URLs unchanged without calling uploadBytes', async () => {
    expect(
      await resolvePortraitForPersistence('/images/Portrait-VaughnPendleton-Adult.webp', {
        userId: 'staff-1'
      })
    ).toBe('/images/Portrait-VaughnPendleton-Adult.webp');

    expect(
      await resolvePortraitForPersistence('https://firebasestorage.googleapis.com/existing.jpg', {
        userId: 'staff-1'
      })
    ).toBe('https://firebasestorage.googleapis.com/existing.jpg');

    expect(mockUploadBytes).not.toHaveBeenCalled();
  });

  it('falls back gracefully to inline compression when Storage upload fails or user is unauthenticated', async () => {
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQ';

    const guestRes = await resolvePortraitForPersistence(dataUrl, {});
    expect(guestRes).toBe('data:image/jpeg;base64,fallback123');
    expect(mockUploadBytes).not.toHaveBeenCalled();

    mockUploadBytes.mockRejectedValueOnce(new Error('storage/unauthorized'));
    const fallbackRes = await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      characterId: 'char-1'
    });
    expect(fallbackRes).toBe('data:image/jpeg;base64,fallback123');
  });
});
