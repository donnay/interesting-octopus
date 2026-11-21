import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  getDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';

export async function saveCharacter(userId, characterData, characterId = null) {
  if (!userId) throw new Error("Must be logged in to save character");
  
  const charCollection = collection(db, 'users', userId, 'characters');
  const docRef = characterId ? doc(charCollection, characterId) : doc(charCollection);
  
  // Sanitize payload to eliminate any undefined values or invalid data types before persisting
  const sanitized = {};
  for (const [key, value] of Object.entries(characterData || {})) {
    if (value !== undefined) {
      sanitized[key] = value;
    }
  }

  // Ensure portraitSeed is strictly a number or null if present
  if ('portraitSeed' in sanitized) {
    if (sanitized.portraitSeed != null && !isNaN(Number(sanitized.portraitSeed))) {
      sanitized.portraitSeed = Math.abs(Math.floor(Number(sanitized.portraitSeed)));
    } else {
      sanitized.portraitSeed = null;
    }
  }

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
  
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

export async function updateCharacterNotes(userId, characterId, notesData) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update notes.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    ...notesData,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });

  // If public mirror exists, keep it in sync
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await setDoc(publicRef, { ...notesData, updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync updated notes to public record:", err);
  }

  return true;
}

export async function updateCharacterNarrative(userId, characterId, narrative) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update narrative.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    narrative: narrative || '',
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });

  // If public mirror exists, keep it in sync
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await setDoc(publicRef, { narrative: narrative || '', updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync updated narrative to public record:", err);
  }

  return true;
}

export async function updateCharacterSkills(userId, characterId, sheetSkills) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update skills.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    sheetSkills,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });

  // If public mirror exists, keep it in sync
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await setDoc(publicRef, { sheetSkills, updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync updated skills to public record:", err);
  }

  return true;
}

export async function updateCharacterImage(userId, characterId, imageUrl, portraitSeed = null) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update image.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    imageUrl,
    aiPortrait: imageUrl,
    ...(portraitSeed != null ? { portraitSeed } : {}),
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });

  // If public mirror exists, keep it in sync
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await setDoc(publicRef, { 
        imageUrl, 
        aiPortrait: imageUrl, 
        ...(portraitSeed != null ? { portraitSeed } : {}),
        updatedAt: serverTimestamp() 
      }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync updated image to public record:", err);
  }

  return true;
}

export async function updateCharacterDamage(userId, characterId, damagePoints) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update damage.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    damagePoints,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });

  // If public mirror exists, keep it in sync
  try {
    const publicRef = doc(db, 'public_characters', characterId);
    const snap = await getDoc(publicRef);
    if (snap.exists()) {
      await setDoc(publicRef, { damagePoints, updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch (err) {
    console.warn("Could not sync updated damage points to public record:", err);
  }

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
  return {
    id: snap.id,
    ...snap.data()
  };
}

export async function publishCharacterToPublic(userId, characterData, characterId = null) {
  if (!userId) throw new Error("Must be logged in to share character");
  const targetId = characterId || characterData.id || doc(collection(db, 'public_characters')).id;
  const docRef = doc(db, 'public_characters', targetId);

  const payload = {
    ...characterData,
    id: targetId,
    authorId: userId,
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
  return {
    id: snap.id,
    ...snap.data()
  };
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

    const characters = snapshot.docs.map(doc => ({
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




