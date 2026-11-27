import {
  collection,
  collectionGroup,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';
import { isAdminUser } from '../context/AuthContext';

export const ANONYMOUS_SOFT_DELETE_MS = 48 * 60 * 60 * 1000; // 48 hours
export const ANONYMOUS_HARD_DELETE_MS = 7 * 24 * 60 * 60 * 1000; // 1 week (168 hours)

export function isRecordSoftDeleted(record) {
  return typeof record?.status === 'string' && record.status.trim().toLowerCase() === 'deleted';
}

/**
 * Formats any Firestore Timestamp, ISO string, or Date into a normalized ISO string or null
 */
export function normalizeTimestamp(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch (e) {
      return null;
    }
  }
  if (typeof val.seconds === 'number') {
    return new Date(val.seconds * 1000).toISOString();
  }
  if (typeof val._seconds === 'number') {
    return new Date(val._seconds * 1000).toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  return null;
}

/**
 * Fetches all users, their user info, and all records they have created
 * (Private Vault Characters, Public Universe Characters, and Teams/Squads).
 *
 * Uses a hybrid strategy:
 * 1. Calls the `getAdminOverview` Cloud Function (which uses Firebase Admin SDK `auth().listUsers()`
 *    and `admin.firestore()` to retrieve all registered Firebase Auth accounts and all records).
 * 2. Simultaneously queries Firestore directly (`users`, `collectionGroup('characters')`,
 *    `public_characters`, `teams`) so the Admin Menu works immediately even in local dev or
 *    before Cloud Functions are redeployed, and merges both sources seamlessly.
 */
export async function getAdminSiteOverview(currentUser = null) {
  const userMap = new Map();
  const vaultCharactersMap = new Map(); // key: `${userId}/${charId}`
  const publicCharactersMap = new Map(); // key: charId
  const teamsMap = new Map(); // key: teamId
  const sourcesUsed = [];

  const ensureUserEntry = (uid, partial = {}) => {
    if (!uid) return null;
    const existing = userMap.get(uid) || {
      uid,
      email: null,
      displayName: null,
      photoURL: null,
      isAnonymous: false,
      emailVerified: false,
      disabled: false,
      providerIds: [],
      createdAt: null,
      lastLoginAt: null,
      source: 'inferred'
    };

    const merged = {
      ...existing,
      email: partial.email || existing.email || null,
      displayName: partial.displayName || existing.displayName || null,
      photoURL: partial.photoURL || existing.photoURL || null,
      isAnonymous: partial.isAnonymous !== undefined ? Boolean(partial.isAnonymous) : existing.isAnonymous,
      emailVerified: partial.emailVerified !== undefined ? Boolean(partial.emailVerified) : existing.emailVerified,
      disabled: partial.disabled !== undefined ? Boolean(partial.disabled) : existing.disabled,
      providerIds: Array.from(new Set([...(existing.providerIds || []), ...(partial.providerIds || [])])),
      createdAt: normalizeTimestamp(partial.createdAt) || existing.createdAt || null,
      lastLoginAt: normalizeTimestamp(partial.lastLoginAt) || existing.lastLoginAt || null,
      source: partial.source === 'firebase-auth'
        ? 'firebase-auth'
        : (existing.source === 'firebase-auth' ? 'firebase-auth' : (partial.source || existing.source))
    };

    userMap.set(uid, merged);
    return merged;
  };

  // Seed current logged-in admin user so they are always present with full Auth info
  if (currentUser && currentUser.uid) {
    ensureUserEntry(currentUser.uid, {
      email: currentUser.email,
      displayName: currentUser.displayName,
      photoURL: currentUser.photoURL,
      isAnonymous: currentUser.isAnonymous,
      emailVerified: currentUser.emailVerified,
      providerIds: Array.isArray(currentUser.providerData)
        ? currentUser.providerData.map(p => p?.providerId).filter(Boolean)
        : [],
      createdAt: currentUser.metadata?.creationTime,
      lastLoginAt: currentUser.metadata?.lastSignInTime,
      source: 'firebase-auth'
    });
  }

  // 1. Try Cloud Function `getAdminOverview` (provides full Firebase Auth `listUsers` + Admin Firestore scan)
  try {
    const callGetAdminOverview = httpsCallable(functions, 'getAdminOverview');
    const result = await callGetAdminOverview();
    const data = result?.data;
    if (data) {
      sourcesUsed.push('Cloud Function (Firebase Auth + Admin Firestore)');
      if (Array.isArray(data.users)) {
        data.users.forEach((u) => {
          ensureUserEntry(u.uid, {
            email: u.email,
            displayName: u.displayName,
            photoURL: u.photoURL,
            isAnonymous: u.isAnonymous,
            emailVerified: u.emailVerified,
            disabled: u.disabled,
            providerIds: u.providerIds || [],
            createdAt: u.createdAt,
            lastLoginAt: u.lastLoginAt,
            source: u.source || 'firebase-auth'
          });
        });
      }

      if (Array.isArray(data.vaultCharacters)) {
        data.vaultCharacters.forEach((c) => {
          const ownerUid = c.ownerUid || c.userId || c.authorId || 'unknown';
          const charId = c.id;
          if (charId) {
            vaultCharactersMap.set(`${ownerUid}/${charId}`, {
              ...c,
              ownerUid,
              createdAtIso: normalizeTimestamp(c.createdAt) || normalizeTimestamp(c.createdAtClient),
              updatedAtIso: normalizeTimestamp(c.updatedAt)
            });
            if (ownerUid !== 'unknown') {
              ensureUserEntry(ownerUid, {
                email: c.authorEmail || null,
                displayName: c.authorName || null
              });
            }
          }
        });
      }

      if (Array.isArray(data.publicCharacters)) {
        data.publicCharacters.forEach((c) => {
          if (c.id) {
            const ownerUid = c.authorId || c.ownerUid || c.userId || 'unknown';
            publicCharactersMap.set(c.id, {
              ...c,
              ownerUid,
              createdAtIso: normalizeTimestamp(c.createdAt) || normalizeTimestamp(c.createdAtClient),
              updatedAtIso: normalizeTimestamp(c.updatedAt)
            });
            if (ownerUid !== 'unknown') {
              ensureUserEntry(ownerUid, {
                email: c.authorEmail || null,
                displayName: c.authorName || null
              });
            }
          }
        });
      }

      if (Array.isArray(data.teams)) {
        data.teams.forEach((t) => {
          if (t.id) {
            teamsMap.set(t.id, {
              ...t,
              createdAtIso: normalizeTimestamp(t.createdAt) || t.formationDate || null,
              updatedAtIso: normalizeTimestamp(t.updatedAt)
            });
          }
        });
      }
    }
  } catch (fnErr) {
    console.debug('Cloud Function getAdminOverview unavailable, using direct Firestore queries:', fnErr?.message || fnErr);
  }

  // 2. Direct Client-Side Firestore Queries (ensures real-time accuracy & works even without Cloud Function deploy)
  const [usersRes, vaultGroupRes, publicCharsRes, teamsRes] = await Promise.allSettled([
    getDocs(collection(db, 'users')),
    getDocs(collectionGroup(db, 'characters')),
    getDocs(collection(db, 'public_characters')),
    getDocs(collection(db, 'teams'))
  ]);

  if (usersRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Users Collection');
    usersRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const uid = d.uid || docSnap.id;
      ensureUserEntry(uid, {
        email: d.email,
        displayName: d.displayName,
        photoURL: d.photoURL,
        isAnonymous: d.isAnonymous,
        emailVerified: d.emailVerified,
        providerIds: d.providerIds || [],
        createdAt: d.createdAt,
        lastLoginAt: d.lastLoginAt,
        source: 'firestore-profile'
      });
    });
  }

  if (vaultGroupRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Vault Subcollections');
    vaultGroupRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const charId = docSnap.id;
      // Path is users/{userId}/characters/{charId}
      const parentUserDoc = docSnap.ref.parent?.parent;
      const ownerUid = parentUserDoc?.id || d.userId || d.authorId || 'unknown';
      const key = `${ownerUid}/${charId}`;
      vaultCharactersMap.set(key, {
        id: charId,
        ...d,
        ownerUid,
        createdAtIso: normalizeTimestamp(d.createdAt) || normalizeTimestamp(d.createdAtClient),
        updatedAtIso: normalizeTimestamp(d.updatedAt)
      });
      if (ownerUid && ownerUid !== 'unknown') {
        ensureUserEntry(ownerUid, {
          email: d.authorEmail || null,
          displayName: d.authorName || null
        });
      }
    });
  }

  if (publicCharsRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Public Universe');
    publicCharsRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const charId = docSnap.id;
      const ownerUid = d.authorId || d.userId || 'unknown';
      publicCharactersMap.set(charId, {
        id: charId,
        ...d,
        ownerUid,
        isPublic: true,
        createdAtIso: normalizeTimestamp(d.createdAt) || normalizeTimestamp(d.createdAtClient),
        updatedAtIso: normalizeTimestamp(d.updatedAt)
      });
      if (ownerUid && ownerUid !== 'unknown') {
        ensureUserEntry(ownerUid, {
          email: d.authorEmail || null,
          displayName: d.authorName || null
        });
      }
    });
  }

  if (teamsRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Teams');
    teamsRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const teamId = docSnap.id;
      teamsMap.set(teamId, {
        id: teamId,
        ...d,
        createdAtIso: normalizeTimestamp(d.createdAt) || d.formationDate || null,
        updatedAtIso: normalizeTimestamp(d.updatedAt)
      });
    });
  }

  // Enrich user entries from team owner / member metadata
  teamsMap.forEach((team) => {
    if (team.ownerId) {
      ensureUserEntry(team.ownerId, {
        email: team.ownerEmail || null
      });
    }
    if (Array.isArray(team.userIds)) {
      team.userIds.forEach((uid) => {
        if (uid) ensureUserEntry(uid, {});
      });
    }
    if (Array.isArray(team.members)) {
      team.members.forEach((member) => {
        if (member.userId) {
          ensureUserEntry(member.userId, {
            email: member.userEmail || null
          });
        }
      });
    }
  });

  // Combine Vault + Public characters into unified per-user and global character records
  const unifiedCharactersByOwner = new Map(); // ownerUid -> Map(charId -> charRecord)
  const allUnifiedCharacters = [];

  const registerCharacterForOwner = (ownerUid, charId, record, sourceType) => {
    const safeOwner = ownerUid || 'unknown';
    if (!unifiedCharactersByOwner.has(safeOwner)) {
      unifiedCharactersByOwner.set(safeOwner, new Map());
    }
    const ownerCharMap = unifiedCharactersByOwner.get(safeOwner);
    const existing = ownerCharMap.get(charId);

    if (!existing) {
      ownerCharMap.set(charId, {
        ...record,
        id: charId,
        ownerUid: safeOwner,
        inVault: sourceType === 'vault',
        inPublic: sourceType === 'public' || Boolean(record.isPublic),
        createdAtIso: record.createdAtIso || null,
        updatedAtIso: record.updatedAtIso || null
      });
    } else {
      ownerCharMap.set(charId, {
        ...existing,
        ...record,
        id: charId,
        ownerUid: safeOwner,
        inVault: existing.inVault || sourceType === 'vault',
        inPublic: existing.inPublic || sourceType === 'public' || Boolean(record.isPublic),
        createdAtIso: existing.createdAtIso || record.createdAtIso || null,
        updatedAtIso: record.updatedAtIso || existing.updatedAtIso || null
      });
    }
  };

  vaultCharactersMap.forEach((char) => {
    registerCharacterForOwner(char.ownerUid, char.id, char, 'vault');
  });

  publicCharactersMap.forEach((pubChar) => {
    // Check if this character ID already exists under a known vault owner if authorId was missing
    let ownerUid = pubChar.ownerUid || pubChar.authorId || 'unknown';
    if (ownerUid === 'unknown') {
      for (const [vOwner, vMap] of unifiedCharactersByOwner.entries()) {
        if (vMap.has(pubChar.id)) {
          ownerUid = vOwner;
          break;
        }
      }
    }
    registerCharacterForOwner(ownerUid, pubChar.id, pubChar, 'public');
  });

  // Ensure every owner in unifiedCharactersByOwner has a userMap entry
  for (const ownerUid of unifiedCharactersByOwner.keys()) {
    if (ownerUid && !userMap.has(ownerUid)) {
      ensureUserEntry(ownerUid, {});
    }
  }

  // Build final enriched user list
  const allTeams = Array.from(teamsMap.values()).sort((a, b) => {
    const tA = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : 0;
    const tB = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : 0;
    return tB - tA;
  });

  const enrichedUsers = Array.from(userMap.values()).map((u) => {
    const ownerCharsMap = unifiedCharactersByOwner.get(u.uid);
    const characters = ownerCharsMap
      ? Array.from(ownerCharsMap.values()).sort((a, b) => {
          const tA = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : (a.createdAtIso ? new Date(a.createdAtIso).getTime() : 0);
          const tB = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : (b.createdAtIso ? new Date(b.createdAtIso).getTime() : 0);
          return tB - tA;
        })
      : [];

    const ownedTeams = allTeams.filter((t) => t.ownerId === u.uid);
    const memberTeams = allTeams.filter(
      (t) =>
        t.ownerId !== u.uid &&
        ((Array.isArray(t.userIds) && t.userIds.includes(u.uid)) ||
          (Array.isArray(t.members) && t.members.some((m) => m.userId === u.uid)))
    );

    // Derive earliest/latest activity from records if Auth timestamps are not present
    const recordDates = [
      ...characters.map((c) => c.updatedAtIso || c.createdAtIso),
      ...ownedTeams.map((t) => t.updatedAtIso || t.createdAtIso)
    ]
      .filter(Boolean)
      .map((iso) => new Date(iso).getTime())
      .filter((ms) => !isNaN(ms));

    const latestRecordIso = recordDates.length > 0 ? new Date(Math.max(...recordDates)).toISOString() : null;
    const earliestRecordIso = recordDates.length > 0 ? new Date(Math.min(...recordDates)).toISOString() : null;

    const isAdmin = isAdminUser(u);
    const isGuest = Boolean(u.isAnonymous) || (!u.email && u.providerIds.length === 0 && u.uid !== 'unknown');

    // Add owner metadata to each character for global table view
    characters.forEach((c) => {
      allUnifiedCharacters.push({
        ...c,
        ownerEmail: u.email || c.authorEmail || null,
        ownerDisplayName: u.displayName || c.authorName || null
      });
    });

    return {
      ...u,
      isAdmin,
      isGuest,
      createdAt: u.createdAt || earliestRecordIso,
      lastActiveAt: u.lastLoginAt || latestRecordIso || u.createdAt || earliestRecordIso,
      characters,
      vaultCount: characters.filter((c) => c.inVault).length,
      publicCount: characters.filter((c) => c.inPublic).length,
      ownedTeams,
      memberTeams,
      totalRecords: characters.length + ownedTeams.length
    };
  });

  // Sort users: Admins first, then users with most records / most recent activity
  enrichedUsers.sort((a, b) => {
    if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
    const timeA = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
    const timeB = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
    return timeB - timeA;
  });

  allUnifiedCharacters.sort((a, b) => {
    const tA = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : (a.createdAtIso ? new Date(a.createdAtIso).getTime() : 0);
    const tB = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : (b.createdAtIso ? new Date(b.createdAtIso).getTime() : 0);
    return tB - tA;
  });

  return {
    users: enrichedUsers,
    characters: allUnifiedCharacters,
    teams: allTeams,
    sourcesUsed: Array.from(new Set(sourcesUsed)),
    stats: {
      totalUsers: enrichedUsers.length,
      registeredUsers: enrichedUsers.filter((u) => !u.isGuest).length,
      guestUsers: enrichedUsers.filter((u) => u.isGuest).length,
      usersWithRecords: enrichedUsers.filter((u) => u.totalRecords > 0).length,
      totalCharacters: allUnifiedCharacters.length,
      totalVaultCharacters: vaultCharactersMap.size,
      totalPublicCharacters: publicCharactersMap.size,
      softDeletedCharacters: allUnifiedCharacters.filter((c) => isRecordSoftDeleted(c)).length,
      totalTeams: allTeams.length,
      publicTeams: allTeams.filter((t) => t.isPublic).length,
      softDeletedTeams: allTeams.filter((t) => isRecordSoftDeleted(t)).length
    }
  };
}

/**
 * Admin Action: Run the 48-hour soft-delete (`status: 'Deleted'`) and 1-week permanent purge
 * for all records created by Anonymous users.
 * Invokes `runAnonymousRecordCleanup` Cloud Function when deployed, and falls back to a direct
 * Firestore sweep using Engine Staff permissions in local/un-deployed environments.
 */
export async function adminRunAnonymousCleanup(currentUser = null) {
  try {
    const callRunCleanup = httpsCallable(functions, 'runAnonymousRecordCleanup');
    const result = await callRunCleanup();
    if (result?.data) {
      return result.data;
    }
  } catch (fnErr) {
    console.debug('Cloud Function runAnonymousRecordCleanup unavailable, running direct admin sweep:', fnErr?.message || fnErr);
  }

  const nowMs = Date.now();
  const [usersRes, vaultRes, pubRes, teamsRes, advRes] = await Promise.allSettled([
    getDocs(collection(db, 'users')),
    getDocs(collectionGroup(db, 'characters')),
    getDocs(collection(db, 'public_characters')),
    getDocs(collection(db, 'teams')),
    getDocs(collection(db, 'adventures'))
  ]);

  const anonymousUids = new Set();
  const registeredUids = new Set();
  if (currentUser?.uid && (currentUser.email || !currentUser.isAnonymous)) {
    registeredUids.add(currentUser.uid);
  }

  if (usersRes.status === 'fulfilled') {
    usersRes.value.docs.forEach((dSnap) => {
      const d = dSnap.data() || {};
      const uid = d.uid || dSnap.id;
      const providers = Array.isArray(d.providerIds)
        ? d.providerIds.filter((p) => p && p !== 'anonymous')
        : [];
      if (d.email || providers.length > 0 || d.isAnonymous === false) {
        registeredUids.add(uid);
        anonymousUids.delete(uid);
      } else if (d.isAnonymous === true) {
        anonymousUids.add(uid);
      }
    });
  }

  const isAnonRecord = (data, ownerUid) => {
    if (ownerUid && registeredUids.has(ownerUid)) return false;
    if (data?.authorEmail || data?.ownerEmail) return false;
    if (data?.createdByAnonymous === true) return true;
    return Boolean(ownerUid && anonymousUids.has(ownerUid));
  };

  let softDeletedCount = 0;
  let hardDeletedCount = 0;
  const writes = [];

  const processDocs = (docs, getOwner) => {
    for (const dSnap of docs) {
      const data = dSnap.data() || {};
      const ownerUid = getOwner(dSnap, data);
      if (!isAnonRecord(data, ownerUid)) continue;
      const createdIso =
        normalizeTimestamp(data.createdAt) ||
        normalizeTimestamp(data.createdAtClient) ||
        normalizeTimestamp(data.updatedAt);
      if (!createdIso) continue;
      const createdMs = Date.parse(createdIso);
      if (Number.isNaN(createdMs)) continue;
      const ageMs = nowMs - createdMs;

      if (ageMs >= ANONYMOUS_HARD_DELETE_MS) {
        writes.push(deleteDoc(dSnap.ref));
        hardDeletedCount += 1;
      } else if (ageMs >= ANONYMOUS_SOFT_DELETE_MS && !isRecordSoftDeleted(data)) {
        writes.push(
          setDoc(
            dSnap.ref,
            {
              status: 'Deleted',
              deletedAt: serverTimestamp(),
              cleanupReason: 'anonymous_48h_ttl',
              purgeAfter: new Date(createdMs + ANONYMOUS_HARD_DELETE_MS).toISOString()
            },
            { merge: true }
          )
        );
        softDeletedCount += 1;
      }
    }
  };

  if (vaultRes.status === 'fulfilled') {
    processDocs(vaultRes.value.docs, (dSnap, data) => dSnap.ref.parent?.parent?.id || data.userId || data.authorId);
  }
  if (pubRes.status === 'fulfilled') {
    processDocs(pubRes.value.docs, (_dSnap, data) => data.authorId || data.userId);
  }
  if (teamsRes.status === 'fulfilled') {
    processDocs(teamsRes.value.docs, (_dSnap, data) => data.ownerId);
  }
  if (advRes.status === 'fulfilled') {
    processDocs(advRes.value.docs, (_dSnap, data) => data.ownerId);
  }

  await Promise.allSettled(writes);
  return {
    executedAt: new Date(nowMs).toISOString(),
    softDeletedCount,
    hardDeletedCount
  };
}

/**
 * Admin Action: Delete a character record from Vault and/or Public Universe
 */
export async function adminDeleteCharacterRecord(character) {
  if (!character || !character.id) throw new Error('Character ID required');
  const promises = [];

  if (character.inVault && character.ownerUid && character.ownerUid !== 'unknown') {
    promises.push(deleteDoc(doc(db, 'users', character.ownerUid, 'characters', character.id)));
  }
  if (character.inPublic) {
    promises.push(deleteDoc(doc(db, 'public_characters', character.id)));
  }
  await Promise.allSettled(promises);
  return true;
}

/**
 * Admin Action: Delete a team record
 */
export async function adminDeleteTeamRecord(teamId) {
  if (!teamId) throw new Error('Team ID required');
  await deleteDoc(doc(db, 'teams', teamId));
  return true;
}
