#!/usr/bin/env node
/**
 * Compresses existing non-WebP Cloud Storage portraits and inline base64 portraits
 * across Firestore (`public_characters`, `users/*\/characters`, and `teams`) into
 * resized (max 1024px) WebP objects in Firebase Cloud Storage.
 *
 * Usage:
 *   node scripts/compress-cloud-portraits.mjs            # dry-run (no writes)
 *   node scripts/compress-cloud-portraits.mjs --apply    # upload WebP & update Firestore
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const functionsRequire = createRequire(path.join(__dirname, '..', 'functions', 'package.json'));

const { initializeApp, applicationDefault } = functionsRequire('firebase-admin/app');
const { getFirestore, FieldValue } = functionsRequire('firebase-admin/firestore');
const { getStorage } = functionsRequire('firebase-admin/storage');

const PROJECT_ID = 'genesisrpg-site';
const BUCKET_NAME = 'genesisrpg-site.firebasestorage.app';
const MAX_DIMENSION = 1024;
const WEBP_QUALITY = 80;
const APPLY = process.argv.includes('--apply');

initializeApp({
  credential: applicationDefault(),
  projectId: PROJECT_ID,
  storageBucket: BUCKET_NAME
});

const db = getFirestore();
const bucket = getStorage().bucket();

const PYTHON_COMPRESS_SCRIPT = `
import io, sys
from PIL import Image, ImageOps

max_dim = int(sys.argv[1])
quality = int(sys.argv[2])
raw = sys.stdin.buffer.read()
img = Image.open(io.BytesIO(raw))
img = ImageOps.exif_transpose(img)
if img.mode not in ('RGB', 'RGBA'):
    img = img.convert('RGBA' if 'A' in img.getbands() else 'RGB')
w, h = img.size
if w > max_dim or h > max_dim:
    img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
out = io.BytesIO()
img.save(out, format='WEBP', quality=quality, method=6)
sys.stdout.buffer.write(out.getvalue())
`;

function compressBufferToWebp(inputBuffer) {
  return execFileSync('python3', ['-c', PYTHON_COMPRESS_SCRIPT, String(MAX_DIMENSION), String(WEBP_QUALITY)], {
    input: inputBuffer,
    maxBuffer: 50 * 1024 * 1024
  });
}

function sanitizeSegment(raw, fallback = 'item') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

function parseStorageObjectPath(url) {
  if (!url || !url.includes('firebasestorage.googleapis.com')) return null;
  const match = url.match(/\/o\/([^?]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function decodeDataUrl(dataUrl) {
  const match = String(dataUrl || '').match(/^data:([^;,]+)(?:;charset=[^;,]+)?;base64,(.+)$/i);
  if (!match) return null;
  return {
    mimeType: match[1].toLowerCase(),
    buffer: Buffer.from(match[2], 'base64')
  };
}

function buildFirebaseDownloadUrl(objectPath, token) {
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(objectPath)}?alt=media&token=${token}`;
}

const urlConversionCache = new Map();
const hashConversionCache = new Map();

let totalOriginalBytes = 0;
let totalWebpBytes = 0;
let uploadedCount = 0;
let updatedDocsCount = 0;

async function uploadWebpBuffer(objectPath, webpBuffer) {
  const token = crypto.randomUUID();
  if (APPLY) {
    const file = bucket.file(objectPath);
    await file.save(webpBuffer, {
      resumable: false,
      metadata: {
        contentType: 'image/webp',
        cacheControl: 'public, max-age=31536000, immutable',
        metadata: {
          firebaseStorageDownloadTokens: token
        }
      }
    });
  }
  uploadedCount += 1;
  return buildFirebaseDownloadUrl(objectPath, token);
}

async function convertImageValue(rawValue, targetPathBuilder) {
  if (!rawValue || typeof rawValue !== 'string') return null;

  // Case 1: Existing Firebase Storage non-WebP URL
  if (rawValue.includes('firebasestorage.googleapis.com')) {
    const objectPath = parseStorageObjectPath(rawValue);
    if (!objectPath || objectPath.toLowerCase().endsWith('.webp')) {
      return null;
    }
    if (urlConversionCache.has(rawValue)) {
      return urlConversionCache.get(rawValue);
    }

    const [inputBuffer] = await bucket.file(objectPath).download();
    const webpBuffer = compressBufferToWebp(inputBuffer);
    totalOriginalBytes += inputBuffer.length;
    totalWebpBytes += webpBuffer.length;

    const newObjectPath = objectPath.replace(/\.[a-zA-Z0-9]+$/, '') + '.webp';
    const newUrl = await uploadWebpBuffer(newObjectPath, webpBuffer);
    urlConversionCache.set(rawValue, newUrl);

    const savingsPct = ((1 - webpBuffer.length / inputBuffer.length) * 100).toFixed(1);
    console.log(
      `  [storage] ${objectPath} (${(inputBuffer.length / 1024).toFixed(0)} KB) -> ${newObjectPath} (${(webpBuffer.length / 1024).toFixed(0)} KB, -${savingsPct}%)`
    );
    return newUrl;
  }

  // Case 2: Inline base64 data:image/* URI
  if (rawValue.startsWith('data:image/')) {
    const decoded = decodeDataUrl(rawValue);
    if (!decoded) return null;
    const hash = crypto.createHash('sha256').update(decoded.buffer).digest('hex');
    if (hashConversionCache.has(hash)) {
      return hashConversionCache.get(hash);
    }

    const webpBuffer = compressBufferToWebp(decoded.buffer);
    totalOriginalBytes += decoded.buffer.length;
    totalWebpBytes += webpBuffer.length;

    const newObjectPath = targetPathBuilder(hash.slice(0, 12));
    const newUrl = await uploadWebpBuffer(newObjectPath, webpBuffer);
    hashConversionCache.set(hash, newUrl);

    const savingsPct = ((1 - webpBuffer.length / decoded.buffer.length) * 100).toFixed(1);
    console.log(
      `  [inline]  ${decoded.mimeType} (${(decoded.buffer.length / 1024).toFixed(0)} KB) -> ${newObjectPath} (${(webpBuffer.length / 1024).toFixed(0)} KB, -${savingsPct}%)`
    );
    return newUrl;
  }

  return null;
}

async function processCharacterDoc(docSnap, { isPublicCollection = false, userId = null } = {}) {
  const data = docSnap.data() || {};
  const sourceImage = data.imageUrl || data.aiPortrait || '';
  if (!sourceImage) return;

  const isCanonical = Boolean(data.isCanonical || data.authorId === 'genesis-canon');
  const ownerId = userId || data.authorId || data.userId || 'migrated';
  const charId = docSnap.id;

  const newUrl = await convertImageValue(sourceImage, (shortHash) => {
    if (isCanonical) {
      return `portraits/canonical/${sanitizeSegment(charId)}/migrated-${shortHash}.webp`;
    }
    return `portraits/users/${sanitizeSegment(ownerId)}/${sanitizeSegment(charId)}-${shortHash}.webp`;
  });

  if (!newUrl) return;

  const label = isPublicCollection
    ? `public_characters/${charId}`
    : `users/${ownerId}/characters/${charId}`;
  console.log(`  -> Update ${label}`);

  if (APPLY) {
    await docSnap.ref.set(
      {
        imageUrl: newUrl,
        aiPortrait: null,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  }
  updatedDocsCount += 1;
}

async function processTeamDoc(docSnap) {
  const data = docSnap.data() || {};
  const teamId = docSnap.id;
  const patch = {};
  let changed = false;

  if (data.imageUrl) {
    const newUrl = await convertImageValue(
      data.imageUrl,
      (shortHash) => `portraits/teams/${sanitizeSegment(teamId)}/migrated-${shortHash}.webp`
    );
    if (newUrl) {
      patch.imageUrl = newUrl;
      changed = true;
    }
  }

  if (Array.isArray(data.members) && data.members.length > 0) {
    let membersChanged = false;
    const nextMembers = [];
    for (const member of data.members) {
      if (member?.imageUrl) {
        const memberId = member.characterId || member.id || 'member';
        const newMemberUrl = await convertImageValue(
          member.imageUrl,
          (shortHash) => `portraits/teams/${sanitizeSegment(teamId)}/member-${sanitizeSegment(memberId)}-${shortHash}.webp`
        );
        if (newMemberUrl) {
          nextMembers.push({ ...member, imageUrl: newMemberUrl });
          membersChanged = true;
          continue;
        }
      }
      nextMembers.push(member);
    }
    if (membersChanged) {
      patch.members = nextMembers;
      changed = true;
    }
  }

  if (!changed) return;
  console.log(`  -> Update teams/${teamId}`);
  if (APPLY) {
    await docSnap.ref.set({ ...patch, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  updatedDocsCount += 1;
}

async function main() {
  console.log(`Mode: ${APPLY ? 'APPLY (writing to Cloud Storage & Firestore)' : 'DRY-RUN (no writes)'}\n`);

  console.log('1. Scanning public_characters...');
  const pubSnap = await db.collection('public_characters').get();
  for (const d of pubSnap.docs) {
    await processCharacterDoc(d, { isPublicCollection: true });
  }

  console.log('\n2. Scanning users/*/characters...');
  const userCharsSnap = await db.collectionGroup('characters').get();
  for (const d of userCharsSnap.docs) {
    const parentUserId = d.ref.parent.parent?.id || null;
    await processCharacterDoc(d, { isPublicCollection: false, userId: parentUserId });
  }

  console.log('\n3. Scanning teams...');
  const teamsSnap = await db.collection('teams').get();
  for (const d of teamsSnap.docs) {
    await processTeamDoc(d);
  }

  const savedMB = ((totalOriginalBytes - totalWebpBytes) / 1024 / 1024).toFixed(2);
  const origMB = (totalOriginalBytes / 1024 / 1024).toFixed(2);
  const newMB = (totalWebpBytes / 1024 / 1024).toFixed(2);
  const pct = totalOriginalBytes > 0 ? ((1 - totalWebpBytes / totalOriginalBytes) * 100).toFixed(1) : '0.0';

  console.log('\n=== Summary ===');
  console.log(`Unique images ${APPLY ? 'uploaded' : 'to upload'}: ${uploadedCount}`);
  console.log(`Firestore docs ${APPLY ? 'updated' : 'to update'}: ${updatedDocsCount}`);
  console.log(`Total size: ${origMB} MB -> ${newMB} MB (saved ${savedMB} MB / -${pct}%)`);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
