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
import { sanitizeCharacterForFirestore, invalidateCharacterCaches } from './characterService';
import { invalidateTeamCaches } from './teamService';
import { hydrateCharacter } from '../data/chargenRules';
import { CANONICAL_UNIVERSE_PERSONALITIES, mergeSingleCanonicalPersonality } from '../data/universePersonalities';
import {
  ALL_CATALOG_DOMAINS,
  CATALOG_DOMAIN_META,
  fetchAllCatalogOverlays,
  getMergedCatalog,
  getCatalogItemId,
  bulkImportCatalogItems
} from './catalogOverlayService';

export const ANONYMOUS_SOFT_DELETE_MS = 48 * 60 * 60 * 1000; // 48 hours
export const ANONYMOUS_HARD_DELETE_MS = 7 * 24 * 60 * 60 * 1000; // 1 week (168 hours)
export const ADMIN_EXPORT_SCHEMA_VERSION = '1.34.0';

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
    } catch {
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
 * (Private Vault Characters, Public Universe Characters, Teams/Squads, and Cloud Adventure Sessions).
 */
export async function getAdminSiteOverview(currentUser = null) {
  const userMap = new Map();
  const vaultCharactersMap = new Map(); // key: `${userId}/${charId}`
  const publicCharactersMap = new Map(); // key: charId
  const teamsMap = new Map(); // key: teamId
  const adventuresMap = new Map(); // key: adventureId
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
      hasByokKey: false,
      byokUpdatedAt: null,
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
      hasByokKey:
        partial.hasByokKey !== undefined ? Boolean(partial.hasByokKey) : Boolean(existing.hasByokKey),
      byokUpdatedAt: normalizeTimestamp(partial.byokUpdatedAt) || existing.byokUpdatedAt || null,
      source:
        partial.source === 'firebase-auth'
          ? 'firebase-auth'
          : existing.source === 'firebase-auth'
            ? 'firebase-auth'
            : partial.source || existing.source
    };

    userMap.set(uid, merged);
    return merged;
  };

  if (currentUser && currentUser.uid) {
    ensureUserEntry(currentUser.uid, {
      email: currentUser.email,
      displayName: currentUser.displayName,
      photoURL: currentUser.photoURL,
      isAnonymous: currentUser.isAnonymous,
      emailVerified: currentUser.emailVerified,
      providerIds: Array.isArray(currentUser.providerData)
        ? currentUser.providerData.map((p) => p?.providerId).filter(Boolean)
        : [],
      createdAt: currentUser.metadata?.creationTime,
      lastLoginAt: currentUser.metadata?.lastSignInTime,
      source: 'firebase-auth'
    });
  }

  // 1. Try Cloud Function `getAdminOverview`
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

  // 2. Direct Client-Side Firestore Queries
  const [usersRes, vaultGroupRes, publicCharsRes, teamsRes, advSessionsRes] = await Promise.allSettled([
    getDocs(collection(db, 'users')),
    getDocs(collectionGroup(db, 'characters')),
    getDocs(collection(db, 'public_characters')),
    getDocs(collection(db, 'teams')),
    getDocs(collection(db, 'adventures'))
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
        hasByokKey: d.hasByokKey,
        byokUpdatedAt: d.byokUpdatedAt,
        source: 'firestore-profile'
      });
    });
  }

  if (vaultGroupRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Vault Subcollections');
    vaultGroupRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const charId = docSnap.id;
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

  // Merge canonical Universe personalities so admins can inspect/edit them in Characters CRUD
  CANONICAL_UNIVERSE_PERSONALITIES.forEach((canon) => {
    const directOverride = publicCharactersMap.get(canon.id) || null;
    let legacyOverride = null;
    for (const lid of canon.legacyIds || []) {
      if (publicCharactersMap.has(lid)) {
        legacyOverride = publicCharactersMap.get(lid);
        publicCharactersMap.delete(lid);
      }
    }
    const merged = mergeSingleCanonicalPersonality(canon, directOverride || legacyOverride);
    publicCharactersMap.set(canon.id, {
      ...merged,
      ...(directOverride ? { status: directOverride.status || 'Active' } : {}),
      ownerUid: directOverride?.ownerUid || 'XTdG7JgItJVxETeLTGiPPT1eBpy1',
      isPublic: true,
      isCanonical: true
    });
  });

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

  if (advSessionsRes.status === 'fulfilled') {
    sourcesUsed.push('Firestore Adventure Sessions');
    advSessionsRes.value.docs.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const advId = docSnap.id;
      adventuresMap.set(advId, {
        id: advId,
        ...d,
        createdAtIso: normalizeTimestamp(d.createdAt),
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
  const unifiedCharactersByOwner = new Map();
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

  for (const ownerUid of unifiedCharactersByOwner.keys()) {
    if (ownerUid && !userMap.has(ownerUid)) {
      ensureUserEntry(ownerUid, {});
    }
  }

  const allTeams = Array.from(teamsMap.values()).sort((a, b) => {
    const tA = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : 0;
    const tB = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : 0;
    return tB - tA;
  });

  const allAdventureSessions = Array.from(adventuresMap.values()).sort((a, b) => {
    const tA = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : 0;
    const tB = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : 0;
    return tB - tA;
  });

  const enrichedUsers = Array.from(userMap.values()).map((u) => {
    const ownerCharsMap = unifiedCharactersByOwner.get(u.uid);
    const characters = ownerCharsMap
      ? Array.from(ownerCharsMap.values()).sort((a, b) => {
          const tA = a.updatedAtIso
            ? new Date(a.updatedAtIso).getTime()
            : a.createdAtIso
              ? new Date(a.createdAtIso).getTime()
              : 0;
          const tB = b.updatedAtIso
            ? new Date(b.updatedAtIso).getTime()
            : b.createdAtIso
              ? new Date(b.createdAtIso).getTime()
              : 0;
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

    const recordDates = [
      ...characters.map((c) => c.updatedAtIso || c.createdAtIso),
      ...ownedTeams.map((t) => t.updatedAtIso || t.createdAtIso)
    ]
      .filter(Boolean)
      .map((iso) => new Date(iso).getTime())
      .filter((ms) => !isNaN(ms));

    const latestRecordIso =
      recordDates.length > 0 ? new Date(Math.max(...recordDates)).toISOString() : null;
    const earliestRecordIso =
      recordDates.length > 0 ? new Date(Math.min(...recordDates)).toISOString() : null;

    const isAdmin = isAdminUser(u);
    const isGuest =
      Boolean(u.isAnonymous) || (!u.email && u.providerIds.length === 0 && u.uid !== 'unknown');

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

  enrichedUsers.sort((a, b) => {
    if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
    const timeA = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
    const timeB = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
    return timeB - timeA;
  });

  allUnifiedCharacters.sort((a, b) => {
    const tA = a.updatedAtIso
      ? new Date(a.updatedAtIso).getTime()
      : a.createdAtIso
        ? new Date(a.createdAtIso).getTime()
        : 0;
    const tB = b.updatedAtIso
      ? new Date(b.updatedAtIso).getTime()
      : b.createdAtIso
        ? new Date(b.createdAtIso).getTime()
        : 0;
    return tB - tA;
  });

  return {
    users: enrichedUsers,
    characters: allUnifiedCharacters,
    teams: allTeams,
    adventureSessions: allAdventureSessions,
    sourcesUsed: Array.from(new Set(sourcesUsed)),
    stats: {
      totalUsers: enrichedUsers.length,
      registeredUsers: enrichedUsers.filter((u) => !u.isGuest).length,
      guestUsers: enrichedUsers.filter((u) => u.isGuest).length,
      byokUsers: enrichedUsers.filter((u) => u.hasByokKey).length,
      usersWithRecords: enrichedUsers.filter((u) => u.totalRecords > 0).length,
      totalCharacters: allUnifiedCharacters.length,
      totalVaultCharacters: vaultCharactersMap.size,
      totalPublicCharacters: publicCharactersMap.size,
      softDeletedCharacters: allUnifiedCharacters.filter((c) => isRecordSoftDeleted(c)).length,
      totalTeams: allTeams.length,
      publicTeams: allTeams.filter((t) => t.isPublic).length,
      softDeletedTeams: allTeams.filter((t) => isRecordSoftDeleted(t)).length,
      totalAdventureSessions: allAdventureSessions.length
    }
  };
}

/**
 * Admin Action: Run the 48-hour soft-delete (`status: 'Deleted'`) and 1-week permanent purge
 * for all records created by Anonymous users.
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

// ============================================================================
// ADMIN CRUD OPERATIONS FOR USERS, CHARACTERS, TEAMS & ADVENTURE SESSIONS
// ============================================================================

export async function adminSaveUserProfile(profilePayload) {
  const uid = String(profilePayload?.uid || '').trim();
  if (!uid) throw new Error('User UID is required');
  const clean = {
    uid,
    email: profilePayload.email ? String(profilePayload.email).trim().slice(0, 255) : null,
    displayName: profilePayload.displayName ? String(profilePayload.displayName).trim().slice(0, 200) : null,
    photoURL: profilePayload.photoURL ? String(profilePayload.photoURL).trim().slice(0, 2000) : null,
    isAnonymous: Boolean(profilePayload.isAnonymous),
    emailVerified: Boolean(profilePayload.emailVerified),
    providerIds: Array.isArray(profilePayload.providerIds)
      ? profilePayload.providerIds.slice(0, 20).map(String)
      : [],
    updatedAt: serverTimestamp()
  };
  await setDoc(doc(db, 'users', uid), clean, { merge: true });
  return clean;
}

export async function adminDeleteUserProfile(uid) {
  if (!uid) throw new Error('User UID is required');
  await deleteDoc(doc(db, 'users', uid));
  return true;
}

export async function adminSaveCharacterRecord(rawChar, currentUser = null) {
  if (!rawChar || typeof rawChar !== 'object') {
    throw new Error('Valid character object is required');
  }
  const hydrated = hydrateCharacter({
    name: rawChar.name || 'Unnamed Operative',
    sex: rawChar.sex || 'Male',
    raceKey: rawChar.raceKey || 'human',
    ...rawChar
  });

  const charId = String(rawChar.id || hydrated.id || `char-${Date.now()}`).trim();
  const ownerUid =
    String(rawChar.ownerUid || rawChar.userId || rawChar.authorId || currentUser?.uid || '').trim() ||
    currentUser?.uid;
  if (!ownerUid) throw new Error('Owner UID is required to save character');

  const inVault = rawChar.inVault !== undefined ? Boolean(rawChar.inVault) : true;
  const isPublic =
    rawChar.isPublic !== undefined
      ? Boolean(rawChar.isPublic)
      : Boolean(rawChar.inPublic);

  const sanitized = sanitizeCharacterForFirestore({
    ...hydrated,
    ...rawChar,
    id: charId,
    name: String(rawChar.name || hydrated.name || 'Unnamed Operative').slice(0, 100),
    sex: String(rawChar.sex || hydrated.sex || 'Male').slice(0, 20),
    raceKey: String(rawChar.raceKey || hydrated.raceKey || 'human').slice(0, 50),
    attributes: hydrated.attributes || {
      ps: 50,
      ag: 50,
      co: 50,
      pr: 50,
      ws: 50,
      it: 50,
      mc: 50,
      in: 50
    },
    isPublic,
    userId: ownerUid,
    authorId: ownerUid,
    authorEmail: rawChar.authorEmail || rawChar.ownerEmail || currentUser?.email || '',
    authorName: rawChar.authorName || rawChar.ownerDisplayName || currentUser?.displayName || '',
    status: rawChar.status === 'Deleted' ? 'Deleted' : 'Active'
  });
  // Never overwrite immutable createdAt timestamp on existing docs via merge
  delete sanitized.createdAt;

  const writes = [];
  if (inVault && ownerUid !== 'unknown') {
    writes.push(
      setDoc(
        doc(db, 'users', ownerUid, 'characters', charId),
        {
          ...sanitized,
          id: charId,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
    );
  }

  if (isPublic) {
    writes.push(
      setDoc(
        doc(db, 'public_characters', charId),
        {
          ...sanitized,
          id: charId,
          authorId: ownerUid === 'unknown' ? (currentUser?.uid || 'admin') : ownerUid,
          isPublic: true,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
    );
  } else if (rawChar.inPublic) {
    writes.push(deleteDoc(doc(db, 'public_characters', charId)));
  }

  await Promise.all(writes);
  invalidateCharacterCaches(charId, ownerUid);
  return { ...sanitized, id: charId, ownerUid, inVault, inPublic: isPublic };
}

export async function adminDeleteCharacterRecord(character) {
  if (!character || !character.id) throw new Error('Character ID required');
  const promises = [];

  if ((character.inVault || character.ownerUid) && character.ownerUid && character.ownerUid !== 'unknown') {
    promises.push(deleteDoc(doc(db, 'users', character.ownerUid, 'characters', character.id)));
  }
  if (character.inPublic || character.isPublic) {
    promises.push(deleteDoc(doc(db, 'public_characters', character.id)));
  }
  await Promise.allSettled(promises);
  invalidateCharacterCaches(character.id, character.ownerUid);
  return true;
}

const ALLOWED_TEAM_KEYS = new Set([
  'id',
  'name',
  'purpose',
  'notes',
  'formationDate',
  'imageUrl',
  'isPublic',
  'ownerId',
  'ownerEmail',
  'members',
  'memberIds',
  'userIds',
  'invitations',
  'recentRolls',
  'adventureState',
  'status',
  'createdByAnonymous',
  'deletedAt',
  'cleanupReason',
  'purgeAfter'
]);

export function sanitizeTeamForFirestore(rawTeam, teamId, fallbackOwnerUid = '') {
  const clean = {};
  for (const [k, v] of Object.entries(rawTeam || {})) {
    if (ALLOWED_TEAM_KEYS.has(k) && v !== undefined) {
      clean[k] = v;
    }
  }
  const ownerId = String(clean.ownerId || fallbackOwnerUid || '').trim();
  const members = Array.isArray(clean.members) ? clean.members.slice(0, 100) : [];
  const memberIds = Array.isArray(clean.memberIds)
    ? clean.memberIds.slice(0, 100)
    : members.map((m) => m?.characterId || m?.id).filter(Boolean);
  const userIds = Array.isArray(clean.userIds) && clean.userIds.length > 0
    ? Array.from(new Set([ownerId, ...clean.userIds])).filter(Boolean).slice(0, 100)
    : ownerId
      ? [ownerId]
      : [];

  return {
    ...clean,
    id: teamId,
    name: String(clean.name || 'Unnamed Squad').trim().slice(0, 100),
    purpose: clean.purpose ? String(clean.purpose).slice(0, 5000) : '',
    notes: clean.notes ? String(clean.notes).slice(0, 10000) : '',
    formationDate: clean.formationDate || new Date().toISOString().split('T')[0],
    imageUrl: clean.imageUrl ? String(clean.imageUrl).slice(0, 500000) : '',
    isPublic: Boolean(clean.isPublic),
    ownerId,
    ownerEmail: clean.ownerEmail ? String(clean.ownerEmail).slice(0, 255) : '',
    members,
    memberIds,
    userIds,
    invitations: Array.isArray(clean.invitations) ? clean.invitations.slice(0, 100) : [],
    status: clean.status === 'Deleted' ? 'Deleted' : 'Active'
  };
}

export async function adminSaveTeamRecord(rawTeam, currentUser = null) {
  if (!rawTeam || typeof rawTeam !== 'object') throw new Error('Valid team object is required');
  const teamId = String(rawTeam.id || `team-${Date.now()}`).trim();
  const sanitized = sanitizeTeamForFirestore(rawTeam, teamId, currentUser?.uid);
  if (!sanitized.ownerId) throw new Error('Team ownerId is required');

  await setDoc(
    doc(db, 'teams', teamId),
    {
      ...sanitized,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  invalidateTeamCaches(teamId, sanitized.ownerId);
  return sanitized;
}

export async function adminDeleteTeamRecord(teamId) {
  if (!teamId) throw new Error('Team ID required');
  await deleteDoc(doc(db, 'teams', teamId));
  invalidateTeamCaches(teamId);
  return true;
}

const ALLOWED_ADVENTURE_SESSION_KEYS = new Set([
  'id',
  'title',
  'adventureId',
  'themeThesis',
  'lure',
  'motivation',
  'disclosureEpiphany',
  'conclusion',
  'inMediaRes',
  'procedure',
  'currentMilestoneIndex',
  'completedMilestoneIds',
  'unlockedDisclosures',
  'epiphanyUnlocked',
  'elapsedHours',
  'partyWaterConsumedLiters',
  'partyEfficiency',
  'pacingPressure',
  'activeEncounterId',
  'status',
  'squadId',
  'ownerId',
  'userIds',
  'isPublic',
  'state',
  'createdByAnonymous'
]);

export async function adminSaveAdventureSession(rawSession, currentUser = null) {
  if (!rawSession || typeof rawSession !== 'object') {
    throw new Error('Valid adventure session object is required');
  }
  const sessionId = String(rawSession.id || `adv-${Date.now()}`).trim();
  const clean = {};
  for (const [k, v] of Object.entries(rawSession)) {
    if (ALLOWED_ADVENTURE_SESSION_KEYS.has(k) && v !== undefined) {
      clean[k] = v;
    }
  }
  const ownerId = String(clean.ownerId || currentUser?.uid || '').trim();
  if (!ownerId) throw new Error('Adventure session ownerId is required');

  const payload = {
    ...clean,
    id: sessionId,
    title: String(clean.title || 'Untitled Adventure Session').trim().slice(0, 150),
    ownerId,
    procedure: Math.min(3, Math.max(1, Number(clean.procedure) || 2)),
    status: clean.status || 'active',
    isPublic: Boolean(clean.isPublic),
    userIds: Array.isArray(clean.userIds) ? clean.userIds.slice(0, 100) : [ownerId],
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, 'adventures', sessionId), payload, { merge: true });
  return payload;
}

export async function adminDeleteAdventureSession(sessionId) {
  if (!sessionId) throw new Error('Adventure session ID is required');
  await deleteDoc(doc(db, 'adventures', sessionId));
  return true;
}

// ============================================================================
// JSON DATA EXPORT & IMPORT (DRY-RUN DIFF + MERGE / SKIP / REPLACE)
// ============================================================================

export const EXPORTABLE_DOMAINS = [
  { id: 'all', label: 'Full-Site Bundle (All Collections & Catalogs)' },
  { id: 'characters', label: 'Characters (Vault & Public)' },
  { id: 'teams', label: 'Teams / Squads' },
  { id: 'equipment', label: 'Equipment & Outfitter Catalog' },
  { id: 'adventures', label: 'Adventure Module Templates' },
  { id: 'adventure_sessions', label: 'Active Cloud Adventure Sessions' },
  { id: 'stars', label: '3D Star Systems Catalog' },
  { id: 'dossiers', label: 'Planetary & Homeworld Dossiers' },
  { id: 'life_events', label: 'Character Life Events' },
  { id: 'weapons', label: 'Combat Weapons' },
  { id: 'armors', label: 'Combat Armours' },
  { id: 'doctrines', label: 'AI Tactical Doctrines' },
  { id: 'users', label: 'User Profiles' }
];

export async function buildAdminExportPayload({
  domain = 'all',
  overview = null,
  catalogScope = 'merged', // 'merged' | 'overrides_only'
  currentUser = null
} = {}) {
  const overlays = await fetchAllCatalogOverlays();
  const buildCatalogSlice = (catDomain) => {
    if (catalogScope === 'overrides_only') {
      const ov = overlays[catDomain] || { upserts: {}, deletedIds: [] };
      return Object.values(ov.upserts || {});
    }
    return getMergedCatalog(catDomain, overlays[catDomain]);
  };

  const domainPayloads = {
    users: overview?.users?.map(({ characters: _c, ownedTeams: _o, memberTeams: _m, ...u }) => u) || [],
    characters: overview?.characters || [],
    teams: overview?.teams || [],
    adventure_sessions: overview?.adventureSessions || [],
    equipment: buildCatalogSlice('equipment'),
    adventures: buildCatalogSlice('adventures'),
    stars: buildCatalogSlice('stars'),
    dossiers: buildCatalogSlice('dossiers'),
    life_events: buildCatalogSlice('life_events'),
    weapons: buildCatalogSlice('weapons'),
    armors: buildCatalogSlice('armors'),
    doctrines: buildCatalogSlice('doctrines')
  };

  if (domain !== 'all') {
    if (!(domain in domainPayloads)) {
      throw new Error(`Unknown export domain: ${domain}`);
    }
    return {
      schemaVersion: ADMIN_EXPORT_SCHEMA_VERSION,
      bundleType: 'genesis_domain_export',
      domain,
      catalogScope,
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser?.email || currentUser?.uid || 'admin',
      count: domainPayloads[domain].length,
      items: domainPayloads[domain]
    };
  }

  return {
    schemaVersion: ADMIN_EXPORT_SCHEMA_VERSION,
    bundleType: 'genesis_full_bundle',
    catalogScope,
    exportedAt: new Date().toISOString(),
    exportedBy: currentUser?.email || currentUser?.uid || 'admin',
    domains: domainPayloads
  };
}

export function downloadJsonFile(payload, filenamePrefix = 'genesis-admin-export') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const content = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${filenamePrefix}-${stamp}.json`;
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resolveRecordIdForDomain(domain, item) {
  if (!item || typeof item !== 'object') return '';
  if (ALL_CATALOG_DOMAINS.includes(domain)) {
    return getCatalogItemId(domain, item);
  }
  if (domain === 'users') return String(item.uid || item.id || '').trim();
  return String(item.id || '').trim();
}

function normalizeParsedImport(parsedJson, fallbackDomain = 'equipment') {
  if (Array.isArray(parsedJson)) {
    const target = fallbackDomain === 'all' ? 'equipment' : fallbackDomain;
    return {
      bundleType: 'raw_array',
      domains: { [target]: parsedJson }
    };
  }
  if (parsedJson && typeof parsedJson === 'object') {
    if (parsedJson.domains && typeof parsedJson.domains === 'object') {
      return {
        bundleType: parsedJson.bundleType || 'genesis_full_bundle',
        domains: parsedJson.domains
      };
    }
    if (parsedJson.domain && Array.isArray(parsedJson.items)) {
      return {
        bundleType: parsedJson.bundleType || 'genesis_domain_export',
        domains: { [parsedJson.domain]: parsedJson.items }
      };
    }
    // Single record object fallback
    const target = fallbackDomain === 'all' ? 'equipment' : fallbackDomain;
    return {
      bundleType: 'single_record',
      domains: { [target]: [parsedJson] }
    };
  }
  throw new Error('JSON must be a Genesis Export Bundle, a Domain Export object, or an array of records.');
}

function getExistingIdsForDomain(domain, overview = null) {
  if (ALL_CATALOG_DOMAINS.includes(domain)) {
    return new Set(getMergedCatalog(domain).map((it) => getCatalogItemId(domain, it)));
  }
  switch (domain) {
    case 'characters':
      return new Set((overview?.characters || []).map((c) => String(c.id)));
    case 'teams':
      return new Set((overview?.teams || []).map((t) => String(t.id)));
    case 'adventure_sessions':
      return new Set((overview?.adventureSessions || []).map((a) => String(a.id)));
    case 'users':
      return new Set((overview?.users || []).map((u) => String(u.uid)));
    default:
      return new Set();
  }
}

function validateDomainRecord(domain, item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return 'Entry must be a JSON object';
  }
  switch (domain) {
    case 'characters':
      if (!item.name || typeof item.name !== 'string') return 'Character missing required "name"';
      return null;
    case 'teams':
      if (!item.name || typeof item.name !== 'string') return 'Team missing required "name"';
      return null;
    case 'adventure_sessions':
      if (!item.title || typeof item.title !== 'string') return 'Adventure session missing "title"';
      return null;
    case 'users':
      if (!item.uid && !item.id) return 'User profile missing "uid"';
      return null;
    case 'stars':
      if (!item.name || typeof item.name !== 'string') return 'Star system missing "name"';
      return null;
    case 'dossiers':
      if (!item.planet || typeof item.planet !== 'string') return 'Planetary dossier missing "planet"';
      return null;
    case 'adventures':
      if (!item.title || typeof item.title !== 'string') return 'Adventure template missing "title"';
      return null;
    case 'life_events':
      if (!item.title || typeof item.title !== 'string') return 'Life event missing "title"';
      return null;
    case 'doctrines':
      if (!item.label && !item.id) return 'Doctrine missing "id" or "label"';
      return null;
    case 'equipment':
    case 'weapons':
    case 'armors':
      if (!item.name || typeof item.name !== 'string') return `${domain} item missing "name"`;
      return null;
    default:
      return `Unsupported domain "${domain}"`;
  }
}

export function previewAdminJsonImport(
  rawJsonOrObject,
  { targetDomain = 'equipment', importMode = 'merge', overview = null } = {}
) {
  const parsed = typeof rawJsonOrObject === 'string' ? JSON.parse(rawJsonOrObject) : rawJsonOrObject;
  const normalized = normalizeParsedImport(parsed, targetDomain);

  const domainSummaries = [];
  const validationErrors = [];
  let totalCreates = 0;
  let totalUpdates = 0;
  let totalSkips = 0;
  let totalRemovals = 0;

  for (const [domain, list] of Object.entries(normalized.domains)) {
    if (!Array.isArray(list)) {
      validationErrors.push(`Domain "${domain}" must map to an array of records.`);
      continue;
    }

    const existingIds = getExistingIdsForDomain(domain, overview);
    const incomingIds = new Set();
    let toCreate = 0;
    let toUpdate = 0;
    let toSkip = 0;
    const domainErrors = [];
    const sampleLabels = [];

    list.forEach((item, idx) => {
      const err = validateDomainRecord(domain, item);
      if (err) {
        domainErrors.push(`Row #${idx + 1}: ${err}`);
        validationErrors.push(`[${domain} #${idx + 1}] ${err}`);
        return;
      }
      const recId = resolveRecordIdForDomain(domain, item) || `new-${idx}`;
      incomingIds.add(recId);
      const label = item.name || item.title || item.planet || item.label || item.email || recId;

      if (existingIds.has(recId)) {
        if (importMode === 'skip_existing') {
          toSkip += 1;
        } else {
          toUpdate += 1;
          if (sampleLabels.length < 5) sampleLabels.push(`Update: ${label}`);
        }
      } else {
        toCreate += 1;
        if (sampleLabels.length < 5) sampleLabels.push(`Create: ${label}`);
      }
    });

    let toRemove = 0;
    if (importMode === 'replace') {
      for (const exId of existingIds) {
        if (!incomingIds.has(exId)) {
          toRemove += 1;
        }
      }
    }

    totalCreates += toCreate;
    totalUpdates += toUpdate;
    totalSkips += toSkip;
    totalRemovals += toRemove;

    domainSummaries.push({
      domain,
      label:
        CATALOG_DOMAIN_META[domain]?.label ||
        EXPORTABLE_DOMAINS.find((d) => d.id === domain)?.label ||
        domain,
      incomingCount: list.length,
      existingCount: existingIds.size,
      toCreate,
      toUpdate,
      toSkip,
      toRemove,
      errors: domainErrors,
      sampleLabels
    });
  }

  return {
    valid: validationErrors.length === 0 && domainSummaries.length > 0,
    bundleType: normalized.bundleType,
    importMode,
    domainSummaries,
    totalCreates,
    totalUpdates,
    totalSkips,
    totalRemovals,
    validationErrors
  };
}

export async function executeAdminJsonImport(
  rawJsonOrObject,
  { targetDomain = 'equipment', importMode = 'merge', overview = null, currentUser = null } = {}
) {
  const parsed = typeof rawJsonOrObject === 'string' ? JSON.parse(rawJsonOrObject) : rawJsonOrObject;
  const preview = previewAdminJsonImport(parsed, { targetDomain, importMode, overview });
  if (!preview.valid) {
    throw new Error(`Import validation failed: ${preview.validationErrors[0] || 'Invalid JSON structure'}`);
  }

  const normalized = normalizeParsedImport(parsed, targetDomain);
  const results = [];

  for (const [domain, list] of Object.entries(normalized.domains)) {
    if (!Array.isArray(list)) continue;

    if (ALL_CATALOG_DOMAINS.includes(domain)) {
      const catSummary = await bulkImportCatalogItems(domain, list, importMode, currentUser);
      results.push(catSummary);
      continue;
    }

    const existingIds = getExistingIdsForDomain(domain, overview);
    const incomingIds = new Set();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let removed = 0;

    for (const item of list) {
      const recId = resolveRecordIdForDomain(domain, item);
      if (recId) incomingIds.add(recId);
      const exists = Boolean(recId && existingIds.has(recId));

      if (exists && importMode === 'skip_existing') {
        skipped += 1;
        continue;
      }

      if (domain === 'characters') {
        await adminSaveCharacterRecord(item, currentUser);
      } else if (domain === 'teams') {
        await adminSaveTeamRecord(item, currentUser);
      } else if (domain === 'adventure_sessions') {
        await adminSaveAdventureSession(item, currentUser);
      } else if (domain === 'users') {
        await adminSaveUserProfile({ ...item, uid: item.uid || item.id });
      }

      if (exists) updated += 1;
      else created += 1;
    }

    if (importMode === 'replace') {
      if (domain === 'characters') {
        for (const existingChar of overview?.characters || []) {
          if (!incomingIds.has(String(existingChar.id))) {
            await adminDeleteCharacterRecord(existingChar);
            removed += 1;
          }
        }
      } else if (domain === 'teams') {
        for (const existingTeam of overview?.teams || []) {
          if (!incomingIds.has(String(existingTeam.id))) {
            await adminDeleteTeamRecord(existingTeam.id);
            removed += 1;
          }
        }
      } else if (domain === 'adventure_sessions') {
        for (const existingAdv of overview?.adventureSessions || []) {
          if (!incomingIds.has(String(existingAdv.id))) {
            await adminDeleteAdventureSession(existingAdv.id);
            removed += 1;
          }
        }
      } else if (domain === 'users') {
        for (const existingUser of overview?.users || []) {
          if (
            existingUser.uid &&
            existingUser.uid !== currentUser?.uid &&
            !incomingIds.has(String(existingUser.uid))
          ) {
            await adminDeleteUserProfile(existingUser.uid);
            removed += 1;
          }
        }
      }
    }

    results.push({ domain, created, updated, skipped, removed });
  }

  return {
    executedAt: new Date().toISOString(),
    importMode,
    results
  };
}

/**
 * Fetches live Cloud Monitoring usage metrics (Agent/MCP requests, Cloud Functions,
 * Firestore reads/writes/deletes, Cloud Storage bytes) and estimated Blaze cost
 * from the staff-only `getAdminUsageMetrics` callable Cloud Function.
 */
export async function getAdminUsageMetrics(window = 'mtd', { forceRefresh = false } = {}) {
  const callable = httpsCallable(functions, 'getAdminUsageMetrics');
  const result = await callable({ window, forceRefresh });
  return result?.data || null;
}
