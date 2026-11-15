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
  
  const payload = {
    ...characterData,
    id: docRef.id,
    updatedAt: serverTimestamp(),
  };

  if (!characterId) {
    payload.createdAt = serverTimestamp();
  }

  // Add timeout protection (30s) so calls don't hang indefinitely if network is severely throttled or blocked
  const savePromise = setDoc(docRef, payload, { merge: true });
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Database operation timed out. Please check your internet connection or try again.")), 30000)
  );

  await Promise.race([savePromise, timeoutPromise]);
  return docRef.id;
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

export async function updateCharacterImage(userId, characterId, imageUrl) {
  if (!userId || !characterId) throw new Error("Authentication and character ID required to update image.");
  const docRef = doc(db, 'users', userId, 'characters', characterId);
  const payload = {
    imageUrl,
    aiPortrait: imageUrl,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload, { merge: true });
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
  return targetId;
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



