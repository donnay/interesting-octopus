import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUploadBytes = vi.fn();
const mockGetDownloadURL = vi.fn();
const mockOptimizeImage = vi.fn(async () => 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=');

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
      'https://firebasestorage.googleapis.com/v0/b/genesisrpg-site.firebasestorage.app/o/portraits%2Ftest.webp?alt=media'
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

  it('compresses PNG uploads to WebP before uploading canonical staff portraits to Cloud Storage', async () => {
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
    expect(mockOptimizeImage).toHaveBeenCalledTimes(1);
    expect(mockUploadBytes).toHaveBeenCalledTimes(1);
    const [refArg, blobArg, metaArg] = mockUploadBytes.mock.calls[0];
    expect(refArg.fullPath).toMatch(/^portraits\/canonical\/vaughn-marie-pendleton\/\d+\.webp$/);
    expect(blobArg).toBeInstanceOf(Blob);
    expect(blobArg.type).toBe('image/webp');
    expect(metaArg).toEqual({
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    });
  });

  it('passes through already-compact WebP files without re-encoding', async () => {
    const webpFile = new File([new Uint8Array([82, 73, 70, 70])], 'compact.webp', {
      type: 'image/webp'
    });

    await resolvePortraitForPersistence(webpFile, {
      userId: 'user-42',
      characterId: 'char-5'
    });

    expect(mockOptimizeImage).not.toHaveBeenCalled();
    expect(mockUploadBytes).toHaveBeenCalledTimes(1);
    expect(mockUploadBytes.mock.calls[0][1]).toBe(webpFile);
    expect(mockUploadBytes.mock.calls[0][0].fullPath).toMatch(/^portraits\/users\/user-42\/char-5-\d+\.webp$/);
  });

  it('compresses data:image/* AI portraits to WebP before uploading for users and teams', async () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const userUrl = await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      characterId: 'char-9'
    });
    expect(userUrl).toMatch(/^https:\/\/firebasestorage\.googleapis\.com\//);
    expect(mockOptimizeImage).toHaveBeenCalledTimes(1);
    expect(mockUploadBytes.mock.calls[0][0].fullPath).toMatch(/^portraits\/users\/user-42\/char-9-\d+\.webp$/);

    await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      teamId: 'team-alpha'
    });
    expect(mockUploadBytes.mock.calls[1][0].fullPath).toMatch(/^portraits\/teams\/team-alpha\/\d+\.webp$/);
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
    expect(guestRes).toBe('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=');
    expect(mockUploadBytes).not.toHaveBeenCalled();

    mockUploadBytes.mockRejectedValueOnce(new Error('storage/unauthorized'));
    const fallbackRes = await resolvePortraitForPersistence(dataUrl, {
      userId: 'user-42',
      characterId: 'char-1'
    });
    expect(fallbackRes).toBe('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=');
  });
});
