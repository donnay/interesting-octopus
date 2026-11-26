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
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';

const SHOP_LEDGER_PREFIX = 'genesis_shop_ledger_';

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
  'userId',
  'authorId',
  'authorEmail',
  'authorName',
  'createdAt',
  'updatedAt',
  'createdAtClient'
]);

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

  return sanitized;
}

/**
 * Overlay local Outfitter shopping ledger & cached portrait when newer than cloud record.
 */
export function mergeWithLocalShopState(char) {
  if (!char || typeof window === 'undefined') return char;
  const charId = char.id || char.characterId;
  if (!charId) return char;

  let next = { ...char };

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

  return next;
}

async function syncUpdateToPublicMirror(userId, characterId, partialFields) {
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (!snap.exists()) return;

    const pubData = snap.data() || {};
    if (!pubData.authorId && userId) {
      // Legacy public_characters record missing authorId: hydrate from owner's vault doc so rules pass
      const userSnap = await getDoc(doc(db, 'users', userId, 'characters', characterId));
      const baseDoc = userSnap.exists() ? sanitizeCharacterForFirestore(userSnap.data()) : sanitizeCharacterForFirestore(pubData);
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
    console.warn('Could not sync update to public_characters mirror:', err);
  }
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

    return docRef.id;
  } catch (err) {
    console.error("Save character failed for user:", userId, "doc:", docRef.id, "error:", err);
    throw err;
  }
}

export async function getCharacters(userId) {
  if (!userId) return [];
  const charCollection = collection(db, 'users', userId, 'characters');
  const q = query(charCollection, orderBy('updatedAt', 'desc'));
  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => mergeWithLocalShopState({
    id: doc.id,
    ...doc.data()
  }));
}

export async function updateCharacterNotes(userId, characterId, notesData) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update notes.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const sanitizedNotes = sanitizeCharacterForFirestore(notesData);
  const payload = {
    ...sanitizedNotes,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, sanitizedNotes);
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
  return true;
}

export async function updateCharacterNarrative(userId, characterId, narrative) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update narrative.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const cleanFields = { narrative: narrative || '' };
  await setDoc(docRef, { ...cleanFields, updatedAt: serverTimestamp() }, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, cleanFields);
  return true;
}

export async function updateCharacterSkills(userId, characterId, sheetSkills) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update skills.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const cleanFields = { sheetSkills };
  await setDoc(docRef, { ...cleanFields, updatedAt: serverTimestamp() }, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, cleanFields);
  return true;
}

export async function updateCharacterImage(userId, characterId, imageUrl, portraitSeed = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update image.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const cleanFields = {
    imageUrl,
    aiPortrait: imageUrl,
    ...(portraitSeed != null ? { portraitSeed } : {})
  };
  await setDoc(docRef, { ...cleanFields, updatedAt: serverTimestamp() }, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, cleanFields);
  return true;
}

export async function updateCharacterDamage(userId, characterId, damagePoints) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update damage.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const cleanFields = { damagePoints };
  await setDoc(docRef, { ...cleanFields, updatedAt: serverTimestamp() }, { merge: true });
  await syncUpdateToPublicMirror(userId, characterId, cleanFields);
  return true;
}

export async function deleteCharacter(userId, characterId) {
  if (!userId || !characterId) return;
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  await deleteDoc(docRef);
}

export async function getCharacterById(userId, characterId) {
  if (!userId || !characterId) return null;
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return mergeWithLocalShopState({
    id: snap.id,
    ...snap.data()
  });
}

export async function publishCharacterToPublic(userId, characterData, characterId = null) {
  if (!userId) throw new Error("Must be logged in to share character");
  const targetId = characterId || characterData?.id || doc(collection(db, 'public_characters')).id;
  const docRef = doc(db, 'public_characters', targetId);

  const sanitized = sanitizeCharacterForFirestore(characterData);
  const payload = {
    ...sanitized,
    id: targetId,
    authorId: sanitized.authorId || userId,
    isPublic: true,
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

  return true;
}

export async function getPublicCharacterById(characterId) {
  if (!characterId) return null;
  const docRef = doc(db, 'public_characters', characterId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return mergeWithLocalShopState({
    id: snap.id,
    ...snap.data()
  });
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

export async function getUniverseCharacters(limitCount = 60) {
  try {
    const pubCol = collection(db, 'public_characters');
    // Fetch with fallback if compound index is building or not present
    let snapshot;
    try {
      const q = query(pubCol, orderBy('updatedAt', 'desc'));
      snapshot = await getDocs(q);
    } catch (orderErr) {
      console.warn("Ordering by updatedAt failed (possibly no index), falling back to unordered getDocs:", orderErr);
      snapshot = await getDocs(pubCol);
    }

    const characters = snapshot.docs.map(doc => mergeWithLocalShopState({
      id: doc.id,
      ...doc.data()
    }));

    // In-memory sort fallback just in case
    characters.sort((a, b) => {
      const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt?.seconds ? a.updatedAt.seconds * 1000 : 0);
      const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt?.seconds ? b.updatedAt.seconds * 1000 : 0);
      return timeB - timeA;
    });

    return characters.slice(0, limitCount);
  } catch (err) {
    console.error("Failed to fetch universe characters:", err);
    return [];
  }
}




