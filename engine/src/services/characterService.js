import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  getDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  limit,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  CANONICAL_UNIVERSE_PERSONALITIES,
  getCanonicalPersonalityById,
  mergeSingleCanonicalPersonality,
  mergeWithCanonicalPersonalities
} from '../data/universePersonalities';

const SHOP_LEDGER_PREFIX = 'genesis_shop_ledger_';
const QUERY_CACHE_TTL_MS = 3 * 60 * 1000; // 3-minute client read cache to curb repeat Firestore reads
const characterMemoryCache = new Map();

function getCachedEntry(key) {
  const entry = characterMemoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    characterMemoryCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedEntry(key, value, ttlMs = QUERY_CACHE_TTL_MS) {
  characterMemoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs
  });
  return value;
}

export function invalidateCharacterCaches(characterId = null, userId = null) {
  for (const key of Array.from(characterMemoryCache.keys())) {
    if (
      key.startsWith('universe_') ||
      (characterId && key.includes(characterId)) ||
      (userId && key.includes(userId))
    ) {
      characterMemoryCache.delete(key);
    }
  }
}

function canUseCdnDirectoryFeed() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  if (import.meta.env?.MODE === 'test' || import.meta.env?.VITEST) return false;
  const host = window.location?.hostname || '';
  if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
    return false;
  }
  return true;
}

const ALLOWED_CHARACTER_FIRESTORE_KEYS = new Set([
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

export function isSoftDeletedRecord(record) {
  return typeof record?.status === 'string' && record.status.trim().toLowerCase() === 'deleted';
}

export function sanitizeCharacterForFirestore(characterData) {
  const sanitized = {};
  for (const [key, value] of Object.entries(characterData || {})) {
    if (value !== undefined && ALLOWED_CHARACTER_FIRESTORE_KEYS.has(key)) {
      sanitized[key] = value;
    }
  }

  if ('portraitSeed' in sanitized) {
    if (sanitized.portraitSeed != null && !isNaN(Number(sanitized.portraitSeed))) {
      sanitized.portraitSeed = Math.abs(Math.floor(Number(sanitized.portraitSeed)));
    } else {
      sanitized.portraitSeed = null;
    }
  }

  // Deduplicate inline base64 portraits so we never store & transfer two 200KB strings per document
  if (sanitized.aiPortrait && !sanitized.imageUrl) {
    sanitized.imageUrl = sanitized.aiPortrait;
    sanitized.aiPortrait = null;
  } else if (sanitized.imageUrl && sanitized.aiPortrait && sanitized.aiPortrait === sanitized.imageUrl) {
    sanitized.aiPortrait = null;
  }

  // Persist aiPC fields inside `vitals` map so saves succeed against both deployed and upcoming firestore.rules
  const resolvedMode =
    (sanitized.controlMode ?? sanitized.vitals?.controlMode) === 'aiPC' ? 'aiPC' : 'pc';
  const resolvedDoctrine =
    sanitized.aiDoctrine || sanitized.vitals?.aiDoctrine || 'balanced';
  const rawPersona = sanitized.aiPersona ?? sanitized.vitals?.aiPersona ?? '';
  const resolvedPersona = typeof rawPersona === 'string' ? rawPersona.slice(0, 1000) : '';

  if (sanitized.vitals || sanitized.controlMode !== undefined || sanitized.aiDoctrine !== undefined || sanitized.aiPersona !== undefined) {
    sanitized.vitals = {
      ...(sanitized.vitals || {}),
      controlMode: resolvedMode,
      aiDoctrine: String(resolvedDoctrine).slice(0, 50),
      aiPersona: resolvedPersona
    };
  }
  delete sanitized.controlMode;
  delete sanitized.aiDoctrine;
  delete sanitized.aiPersona;

  return sanitized;
}

/**
 * Overlay local Outfitter shopping ledger & cached portrait when newer than cloud record.
 */
export function mergeWithLocalShopState(char) {
  if (!char) return char;

  let next = { ...char };

  const liftVitalsAiFields = (obj) => {
    if (!obj?.vitals || typeof obj.vitals !== 'object') return obj;
    const out = { ...obj };
    if (!out.controlMode && obj.vitals.controlMode) {
      out.controlMode = obj.vitals.controlMode;
    }
    if (!out.aiDoctrine && obj.vitals.aiDoctrine) {
      out.aiDoctrine = obj.vitals.aiDoctrine;
    }
    if (out.aiPersona === undefined && typeof obj.vitals.aiPersona === 'string') {
      out.aiPersona = obj.vitals.aiPersona;
    }
    return out;
  };

  const charId = char.id || char.characterId;
  if (typeof window === 'undefined' || !charId) {
    return liftVitalsAiFields(next);
  }

  try {
    const cachedSheetRaw = window.localStorage?.getItem(`genesis_sheet_${charId}`);
    if (cachedSheetRaw) {
      const cachedSheet = JSON.parse(cachedSheetRaw);
      if (!next.imageUrl && !next.aiPortrait && (cachedSheet?.imageUrl || cachedSheet?.aiPortrait)) {
        const img = cachedSheet.imageUrl || cachedSheet.aiPortrait;
        next.imageUrl = img;
        next.aiPortrait = img;
      }
    }
  } catch {}

  try {
    const ledgerRaw = window.localStorage?.getItem(`${SHOP_LEDGER_PREFIX}${charId}`);
    if (ledgerRaw) {
      const ledger = JSON.parse(ledgerRaw);
      const cloudUpdated = next.updatedAt?.toMillis
        ? next.updatedAt.toMillis()
        : next.updatedAt?.seconds
          ? next.updatedAt.seconds * 1000
          : 0;

      if (!cloudUpdated || !ledger.updatedAt || ledger.updatedAt >= cloudUpdated) {
        next = {
          ...next,
          vitals: {
            ...(next.vitals || {}),
            ...(ledger.vitals || {})
          },
          equipmentNotes: ledger.equipmentNotes ?? next.equipmentNotes,
          weaponsNotes: ledger.weaponsNotes ?? next.weaponsNotes,
          vehiclesNotes: ledger.vehiclesNotes ?? next.vehiclesNotes,
          notes: ledger.notes ?? next.notes
        };
      }
    }
  } catch {}

  return liftVitalsAiFields(next);
}

async function syncUpdateToPublicMirror(
  userId,
  characterId,
  partialFields,
  { baseCharacter = null, createIfMissing = false } = {}
) {
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (!snap.exists()) {
      if (!createIfMissing) return;
      const seedSource = baseCharacter || getCanonicalPersonalityById(characterId);
      if (!seedSource) return;
      const sanitizedBase = sanitizeCharacterForFirestore(seedSource);
      const payload = {
        ...sanitizedBase,
        ...partialFields,
        id: characterId,
        authorId: sanitizedBase.authorId || userId,
        isPublic: true,
        status: sanitizedBase.status || 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(publicRef, payload, { merge: true });
      return;
    }

    const pubData = snap.data() || {};
    if (!pubData.authorId && userId) {
      // Legacy public_characters record missing authorId: hydrate from owner's vault doc so rules pass
      const userSnap = await getDoc(doc(db, 'users', userId, 'characters', characterId));
      const baseDoc = userSnap.exists()
        ? sanitizeCharacterForFirestore(userSnap.data())
        : sanitizeCharacterForFirestore(pubData);
      await setDoc(
        publicRef,
        {
          ...baseDoc,
          ...partialFields,
          id: characterId,
          authorId: userId,
          isPublic: true,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    } else {
      await setDoc(
        publicRef,
        {
          ...partialFields,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }
  } catch (err) {
    if (createIfMissing) throw err;
    console.warn('Could not sync update to public_characters mirror:', err);
  }
}

async function upsertCharacterPatch(userId, characterId, partialFields, baseCharacter = null) {
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const existingSnap = await getDoc(docRef);
  const canonMatch = getCanonicalPersonalityById(characterId);
  const seedBase = baseCharacter
    ? { ...(canonMatch || {}), ...baseCharacter }
    : canonMatch;

  if (existingSnap.exists()) {
    await setDoc(docRef, { ...partialFields, updatedAt: serverTimestamp() }, { merge: true });
  } else if (seedBase) {
    const sanitizedBase = sanitizeCharacterForFirestore(seedBase);
    const fullPayload = {
      ...sanitizedBase,
      ...partialFields,
      id: characterId,
      authorId: sanitizedBase.authorId || userId,
      isPublic: Boolean(canonMatch || seedBase.isPublic),
      status: sanitizedBase.status || 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(docRef, fullPayload, { merge: true });
  } else {
    await setDoc(docRef, { ...partialFields, updatedAt: serverTimestamp() }, { merge: true });
  }

  const createPublicIfMissing = Boolean(
    canonMatch ||
      baseCharacter?.isCanonical ||
      baseCharacter?.isPublic ||
      (existingSnap.exists() && existingSnap.data()?.isPublic)
  );
  await syncUpdateToPublicMirror(userId, characterId, partialFields, {
    baseCharacter: seedBase,
    createIfMissing: createPublicIfMissing
  });
  invalidateCharacterCaches(characterId, userId);
}

export async function saveCharacter(userId, characterData, characterId = null) {
  if (!userId) throw new Error("Must be logged in to save character");
  
  const charCollection = collection(db, 'users', userId, 'characters');
  const docRef = characterId ? doc(charCollection, characterId) : doc(charCollection);
  
  const sanitized = sanitizeCharacterForFirestore(characterData);

  const payload = {
    ...sanitized,
    id: docRef.id,
    updatedAt: serverTimestamp(),
  };

  if (!characterId) {
    payload.createdAt = serverTimestamp();
    if (!payload.status) {
      payload.status = 'Active';
    }
  }

  try {
    // Add timeout protection (30s) so calls don't hang indefinitely if network is severely throttled or blocked
    const savePromise = setDoc(docRef, payload, { merge: true });
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Database operation timed out. Please check your internet connection or try again.")), 30000)
    );

    await Promise.race([savePromise, timeoutPromise]);

    if (characterId) {
      await syncUpdateToPublicMirror(userId, docRef.id, sanitized);
    }

    invalidateCharacterCaches(docRef.id, userId);
    return docRef.id;
  } catch (err) {
    console.error("Save character failed for user:", userId, "doc:", docRef.id, "error:", err);
    throw err;
  }
}

export async function getCharacters(userId, { forceRefresh = false } = {}) {
  if (!userId) return [];
  const cacheKey = `user_chars_${userId}`;
  if (!forceRefresh) {
    const cached = getCachedEntry(cacheKey);
    if (cached) return cached.map((c) => mergeWithLocalShopState(c));
  }

  const charCollection = collection(db, 'users', userId, 'characters');
  const q = query(charCollection, orderBy('updatedAt', 'desc'), limit(200));
  const snapshot = await getDocs(q);
  
  const rawDocs = snapshot.docs
    .map(doc => ({
      ...doc.data(),
      id: doc.id
    }))
    .filter(c => !isSoftDeletedRecord(c));
  setCachedEntry(cacheKey, rawDocs);
  return rawDocs.map(c => mergeWithLocalShopState(c));
}

export async function updateCharacterNotes(userId, characterId, notesData, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update notes.");
  const sanitizedNotes = sanitizeCharacterForFirestore(notesData);
  await upsertCharacterPatch(userId, characterId, sanitizedNotes, baseCharacter);
  return true;
}

export async function updateCharacterShopping(userId, characterId, shoppingUpdate) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update shopping inventory.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const cleanFields = {
    vitals: shoppingUpdate.vitals,
    equipmentNotes: shoppingUpdate.equipmentNotes ?? '',
    weaponsNotes: shoppingUpdate.weaponsNotes ?? '',
    vehiclesNotes: shoppingUpdate.vehiclesNotes ?? '',
    notes: shoppingUpdate.notes ?? {}
  };

  await setDoc(docRef, { ...cleanFields, updatedAt: serverTimestamp() }, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, cleanFields);
  invalidateCharacterCaches(characterId, userId);
  return true;
}

export async function updateCharacterNarrative(userId, characterId, narrative, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update narrative.");
  const cleanFields = { narrative: narrative || '' };
  await upsertCharacterPatch(userId, characterId, cleanFields, baseCharacter);
  return true;
}

export async function updateCharacterAiConfig(userId, characterId, { controlMode, aiDoctrine, aiPersona }, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update aiPC settings.");
  const cleanFields = {
    vitals: {
      ...(baseCharacter?.vitals || {}),
      controlMode: controlMode === 'aiPC' ? 'aiPC' : 'pc',
      aiDoctrine: aiDoctrine ? String(aiDoctrine).slice(0, 50) : 'balanced',
      aiPersona: typeof aiPersona === 'string' ? aiPersona.slice(0, 1000) : ''
    }
  };
  await upsertCharacterPatch(userId, characterId, cleanFields, baseCharacter);
  return true;
}

export async function updateCharacterSkills(userId, characterId, sheetSkills, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update skills.");
  const cleanFields = { sheetSkills };
  await upsertCharacterPatch(userId, characterId, cleanFields, baseCharacter);
  return true;
}

export async function updateCharacterImage(userId, characterId, imageUrl, portraitSeed = null, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update image.");
  // Store portrait once in `imageUrl` and clear duplicate `aiPortrait` to halve document storage & egress
  const cleanFields = {
    imageUrl,
    aiPortrait: null,
    ...(portraitSeed != null ? { portraitSeed } : {})
  };
  await upsertCharacterPatch(userId, characterId, cleanFields, baseCharacter);
  return true;
}

export async function updateCharacterDamage(userId, characterId, damagePoints, baseCharacter = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update damage.");
  const cleanFields = { damagePoints };
  await upsertCharacterPatch(userId, characterId, cleanFields, baseCharacter);
  return true;
}

export async function deleteCharacter(userId, characterId) {
  if (!userId || !characterId) return;
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  await deleteDoc(docRef);
  invalidateCharacterCaches(characterId, userId);
}

export async function getCharacterById(userId, characterId) {
  if (!userId || !characterId) return null;
  const cacheKey = `vault_char_${userId}_${characterId}`;
  const cached = getCachedEntry(cacheKey);
  if (cached) return mergeWithLocalShopState(cached);

  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const raw = { ...snap.data(), id: snap.id };
  if (isSoftDeletedRecord(raw)) return null;
  setCachedEntry(cacheKey, raw);
  return mergeWithLocalShopState(raw);
}

export async function publishCharacterToPublic(userId, characterData, characterId = null) {
  if (!userId) throw new Error("Must be logged in to share character");
  if (isSoftDeletedRecord(characterData)) {
    throw new Error("Deleted character records cannot be published.");
  }
  const targetId = characterId || characterData?.id || doc(collection(db, 'public_characters')).id;
  const docRef = doc(db, 'public_characters', targetId);
  const existingSnap = await getDoc(docRef).catch(() => null);

  const sanitized = sanitizeCharacterForFirestore(characterData);
  const payload = {
    ...sanitized,
    id: targetId,
    authorId: sanitized.authorId || userId,
    isPublic: true,
    status: sanitized.status || 'Active',
    ...(!existingSnap?.exists() && !sanitized.createdAt ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp()
  };

  await setDoc(docRef, payload, { merge: true });

  // Also mark isPublic: true on the user's private vault copy if it exists
  try {
    const userCharRef = doc(db, 'users', userId, 'characters', targetId);
    const snap = await getDoc(userCharRef);
    if (snap.exists()) {
      await setDoc(userCharRef, { isPublic: true, updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync isPublic status to user vault:", err);
  }

  invalidateCharacterCaches(targetId, userId);
  return targetId;
}

export async function unpublishCharacterFromPublic(userId, characterId) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to unpublish.");
  
  // 1. Delete from public_characters collection
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    await deleteDoc(publicRef);
  } catch (err) {
    console.warn("Could not delete from public_characters:", err);
  }

  // 2. Update isPublic: false on user vault copy
  try {
    const userCharRef = doc(db, 'users', userId, 'characters', characterId);
    await setDoc(userCharRef, { isPublic: false, updatedAt: serverTimestamp() }, { merge: true });
  } catch (err) {
    console.warn("Could not update isPublic on user vault copy:", err);
  }

  invalidateCharacterCaches(characterId, userId);
  return true;
}

export async function getPublicCharacterById(characterId) {
  if (!characterId) return null;
  const cacheKey = `pub_char_${characterId}`;
  const cached = getCachedEntry(cacheKey);
  if (cached) return mergeWithLocalShopState(cached);

  const canonMatch = getCanonicalPersonalityById(characterId);

  if (canUseCdnDirectoryFeed()) {
    try {
      const res = await fetch(`/machina/api/public-directory?type=character&id=${encodeURIComponent(characterId)}`);
      if (res.status === 404 && !canonMatch) return null;
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (json?.character) {
          const resolvedCdn = canonMatch
            ? mergeSingleCanonicalPersonality(canonMatch, json.character)
            : json.character;
          setCachedEntry(cacheKey, resolvedCdn);
          return mergeWithLocalShopState(resolvedCdn);
        }
      }
    } catch {
      // Fall back seamlessly to direct Firestore read
    }
  }

  try {
    const docRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const raw = { ...snap.data(), id: snap.id };
      if (isSoftDeletedRecord(raw)) return null;
      const resolvedDoc = canonMatch
        ? mergeSingleCanonicalPersonality(canonMatch, raw)
        : raw;
      setCachedEntry(cacheKey, resolvedDoc);
      return mergeWithLocalShopState(resolvedDoc);
    }
  } catch (err) {
    if (!canonMatch) throw err;
  }

  if (canonMatch) {
    setCachedEntry(cacheKey, canonMatch);
    return mergeWithLocalShopState(canonMatch);
  }
  return null;
}

/**
 * Resolves the most complete, up-to-date character record across:
 * 1. Signed-in owner's Vault (`users/{uid}/characters/{id}`) — authoritative for portrait, wealth, inventory & edits
 * 2. Public Universe mirror (`public_characters/{id}`)
 * 3. Team roster member thumbnail fallback (for legacy public stubs missing `imageUrl`)
 * 4. Local Outfitter shopping ledger (`genesis_shop_ledger_{id}`)
 *
 * Also auto-heals stale legacy `public_characters` records in the background when viewed by their owner.
 */
export async function resolveFullCharacterById(
  characterId,
  { userUid = null, ownerUid = null, fallbackStub = null } = {}
) {
  if (!characterId) return fallbackStub ? mergeWithLocalShopState(fallbackStub) : null;

  const vaultLookupPromise = userUid
    ? getCharacterById(userUid, characterId).catch(() => null)
    : Promise.resolve(null);

  const altOwnerLookupPromise =
    ownerUid && ownerUid !== userUid
      ? getCharacterById(ownerUid, characterId).catch(() => null)
      : Promise.resolve(null);

  const publicLookupPromise = getPublicCharacterById(characterId).catch(() => null);

  const [vaultChar, altOwnerChar, pubChar] = await Promise.all([
    vaultLookupPromise,
    altOwnerLookupPromise,
    publicLookupPromise
  ]);

  const authoritativeVault = vaultChar || altOwnerChar;
  if (!authoritativeVault && !pubChar) {
    return fallbackStub ? mergeWithLocalShopState(fallbackStub) : null;
  }

  let merged = {
    ...(fallbackStub || {}),
    ...(pubChar || {}),
    ...(authoritativeVault || {}),
    id: characterId,
    isPublic: Boolean(authoritativeVault?.isPublic || pubChar),
    vitals: {
      ...(fallbackStub?.vitals || {}),
      ...(pubChar?.vitals || {}),
      ...(authoritativeVault?.vitals || {})
    }
  };

  // Preserve fallbackStub image if neither Firestore doc had an image yet
  if (!merged.imageUrl && !merged.aiPortrait && (fallbackStub?.imageUrl || fallbackStub?.aiPortrait)) {
    const stubImg = fallbackStub.imageUrl || fallbackStub.aiPortrait;
    merged.imageUrl = stubImg;
    merged.aiPortrait = stubImg;
  }

  merged = mergeWithLocalShopState(merged);

  // Fallback for unauthenticated visitors viewing a legacy public_characters stub whose portrait lives on a public Team
  if (!merged.imageUrl && !merged.aiPortrait) {
    try {
      const teamsQ = query(
        collection(db, 'teams'),
        where('isPublic', '==', true),
        where('memberIds', 'array-contains', characterId)
      );
      const teamSnap = await getDocs(teamsQ);
      for (const tDoc of teamSnap.docs) {
        const members = tDoc.data()?.members || [];
        const matchMember = members.find((m) => m.characterId === characterId && m.imageUrl);
        if (matchMember?.imageUrl) {
          merged.imageUrl = matchMember.imageUrl;
          merged.aiPortrait = matchMember.imageUrl;
          break;
        }
      }
    } catch {
      // Non-fatal if query index or permissions prevent lookup
    }
  }

  // Background self-heal: if owner is signed in and public mirror is stale (missing authorId, imageUrl, or wealth), sync it
  if (vaultChar && pubChar && userUid) {
    const pubNeedsHeal =
      !pubChar.authorId ||
      (!pubChar.imageUrl && Boolean(merged.imageUrl)) ||
      pubChar.vitals?.wealth !== merged.vitals?.wealth;

    if (pubNeedsHeal) {
      publishCharacterToPublic(userUid, merged, characterId).catch((err) => {
        console.debug('Background public mirror sync skipped:', err?.message || err);
      });
    }
  }

  return merged;
}

export async function getUniverseCharacters(limitCount = 60, { forceRefresh = false } = {}) {
  const safeLimit = Math.min(Math.max(Number(limitCount) || 60, 1), 100);
  const cacheKey = `universe_chars_${safeLimit}`;
  if (!forceRefresh) {
    const cached = getCachedEntry(cacheKey);
    if (cached) return cached.map((c) => mergeWithLocalShopState(c));
  }

  // 1. In production, read through Fastly CDN-cached endpoint (s-maxage=300) to avoid N Firestore reads per visitor
  if (canUseCdnDirectoryFeed()) {
    try {
      const url = `/machina/api/public-directory?type=characters&limit=${safeLimit}`;
      const res = await fetch(url);
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = await res.json();
        if (Array.isArray(json?.characters)) {
          const activeChars = json.characters.filter((c) => !isSoftDeletedRecord(c));
          const merged = mergeWithCanonicalPersonalities(activeChars).slice(0, safeLimit);
          setCachedEntry(cacheKey, merged);
          return merged.map((c) => mergeWithLocalShopState(c));
        }
      }
    } catch {
      // Fall back seamlessly to bounded Firestore query
    }
  }

  // 2. Bounded Firestore fallback (strictly capped by limit(safeLimit) so we never scan the full collection)
  try {
    const pubCol = collection(db, 'public_characters');
    let snapshot;
    try {
      const q = query(pubCol, orderBy('updatedAt', 'desc'), limit(safeLimit));
      snapshot = await getDocs(q);
    } catch (orderErr) {
      console.warn("Ordering by updatedAt failed (possibly no index), falling back to bounded unordered getDocs:", orderErr);
      snapshot = await getDocs(query(pubCol, limit(safeLimit)));
    }

    const rawChars = snapshot.docs
      .map(doc => ({
        ...doc.data(),
        id: doc.id
      }))
      .filter(c => !isSoftDeletedRecord(c));

    rawChars.sort((a, b) => {
      const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt?.seconds ? a.updatedAt.seconds * 1000 : 0);
      const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt?.seconds ? b.updatedAt.seconds * 1000 : 0);
      return timeB - timeA;
    });

    const merged = mergeWithCanonicalPersonalities(rawChars).slice(0, safeLimit);
    setCachedEntry(cacheKey, merged);
    return merged.map((c) => mergeWithLocalShopState(c));
  } catch (err) {
    console.error("Failed to fetch universe characters:", err);
    const fallbackCanon = CANONICAL_UNIVERSE_PERSONALITIES.slice(0, safeLimit);
    return fallbackCanon.map((c) => mergeWithLocalShopState(c));
  }
}




