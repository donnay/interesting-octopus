import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { optimizeImageForStorage } from '../utils/imageOptimizer';

const DIRECT_WEBP_MAX_BYTES = 350 * 1024;

function extFromMime(mimeType = '') {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('avif')) return 'avif';
  return 'jpg';
}

export function sanitizeSegment(raw, fallback = 'item') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function dataUrlToBlob(dataUrl) {
  const match = String(dataUrl || '').match(/^data:([^;,]+)(?:;charset=[^;,]+)?;base64,(.+)$/i);
  if (!match) {
    throw new Error('Invalid image data URL.');
  }
  const mimeType = match[1].toLowerCase();
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    blob: new Blob([bytes], { type: mimeType }),
    contentType: mimeType,
    ext: extFromMime(mimeType)
  };
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function buildPortraitStoragePath({
  userId,
  characterId,
  teamId,
  isCanonical = false,
  isStaff = false,
  ext = 'webp'
} = {}) {
  const stamp = Date.now();
  const safeExt = sanitizeSegment(ext, 'webp');
  if (isCanonical && isStaff && characterId) {
    return `portraits/canonical/${sanitizeSegment(characterId)}/${stamp}.${safeExt}`;
  }
  if (teamId) {
    return `portraits/teams/${sanitizeSegment(teamId)}/${stamp}.${safeExt}`;
  }
  return `portraits/users/${sanitizeSegment(userId, 'anon')}/${sanitizeSegment(characterId || 'draft')}-${stamp}.${safeExt}`;
}

export async function preparePortraitBlob(
  fileOrDataUrl,
  { maxDimension = 1024, quality = 0.84 } = {}
) {
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:image/')) {
    const optimized = await optimizeImageForStorage(fileOrDataUrl, maxDimension, quality, {
      forceConvert: true
    });
    return dataUrlToBlob(optimized);
  }

  if (typeof Blob !== 'undefined' && fileOrDataUrl instanceof Blob) {
    const mimeType = String(fileOrDataUrl.type || '').toLowerCase();
    // Keep already-compact WebP files as-is; compress & convert PNG/JPEG/oversized uploads to WebP
    if (
      mimeType === 'image/webp' &&
      fileOrDataUrl.size > 0 &&
      fileOrDataUrl.size <= DIRECT_WEBP_MAX_BYTES
    ) {
      return {
        blob: fileOrDataUrl,
        contentType: mimeType,
        ext: 'webp'
      };
    }
    const rawDataUrl = await fileToDataUrl(fileOrDataUrl);
    const optimized = await optimizeImageForStorage(rawDataUrl, maxDimension, quality, {
      forceConvert: true
    });
    return dataUrlToBlob(optimized);
  }

  throw new Error('Unsupported portrait input type.');
}

export async function uploadPortraitToStorage(fileOrDataUrl, options = {}) {
  if (!storage) {
    throw new Error('Firebase Cloud Storage is not initialized.');
  }
  if (!options.userId && !options.isStaff) {
    throw new Error('Authentication required to upload portraits to Cloud Storage.');
  }

  const { blob, contentType, ext } = await preparePortraitBlob(fileOrDataUrl, {
    maxDimension: options.maxDimension,
    quality: options.quality
  });
  const path = buildPortraitStoragePath({ ...options, ext });
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, {
    contentType,
    cacheControl: 'public, max-age=31536000, immutable'
  });
  return getDownloadURL(storageRef);
}

/**
 * Resolves any portrait input (File, Blob, data:image/*, or URL) to a persistent URL:
 * uploads binary portraits to Firebase Cloud Storage when signed in, and falls back to
 * size-bounded inline optimization if unauthenticated or if Storage upload is unavailable.
 */
export async function resolvePortraitForPersistence(fileOrDataUrl, options = {}) {
  if (!fileOrDataUrl) return '';

  if (typeof fileOrDataUrl === 'string' && !fileOrDataUrl.startsWith('data:image/')) {
    return fileOrDataUrl;
  }

  if (options.userId) {
    try {
      return await uploadPortraitToStorage(fileOrDataUrl, options);
    } catch (err) {
      console.warn(
        'Portrait Cloud Storage upload skipped; falling back to compressed inline image:',
        err?.message || err
      );
    }
  }

  const rawDataUrl =
    typeof fileOrDataUrl === 'string' ? fileOrDataUrl : await fileToDataUrl(fileOrDataUrl);
  return optimizeImageForStorage(rawDataUrl, 1024, 0.84);
}
