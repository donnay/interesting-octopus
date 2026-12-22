"use strict";

/**
 * Automatic Two-Stage Cleanup for Anonymous User Records:
 * - Stage 1 (>= 48 hours after creation): Mark record `status: 'Deleted'` (soft-delete).
 * - Stage 2 (>= 7 days / 168 hours after creation): Permanently delete record from Firestore.
 *
 * Applies across all user-created collections:
 *   1. `users/{userId}/characters/{characterId}` (Private Vault character sheets)
 *   2. `public_characters/{characterId}` (Public Universe character mirrors)
 *   3. `teams/{teamId}` (Operative Squads / Teams)
 *   4. `adventures/{adventureId}` (Synchronized Adventure Sessions)
 *
 * Account-Upgrade Safety:
 * If a user originally started anonymously (`createdByAnonymous: true`) and subsequently
 * linked/upgraded their Firebase Auth account to a permanent provider (Google or Email/Password),
 * their UID is added to `registeredUids` and their records are protected from cleanup.
 */

const ANONYMOUS_SOFT_DELETE_MS = 48 * 60 * 60 * 1000; // 48 hours
const ANONYMOUS_HARD_DELETE_MS = 7 * 24 * 60 * 60 * 1000; // 1 week (168 hours)
const MAX_BATCH_OPS = 400;

function extractTimestampMs(val) {
  if (val == null) return null;
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return val;
  }
  if (typeof val.toMillis === "function") {
    try {
      const ms = val.toMillis();
      if (Number.isFinite(ms) && ms > 0) return ms;
    } catch {}
  }
  if (typeof val.toDate === "function") {
    try {
      const d = val.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) return d.getTime();
    } catch {}
  }
  if (typeof val === "object") {
    const secs =
      typeof val.seconds === "number"
        ? val.seconds
        : typeof val._seconds === "number"
          ? val._seconds
          : null;
    if (secs !== null && Number.isFinite(secs)) {
      const nanos =
        typeof val.nanoseconds === "number"
          ? val.nanoseconds
          : typeof val._nanoseconds === "number"
            ? val._nanoseconds
            : 0;
      return Math.floor(secs * 1000 + nanos / 1e6);
    }
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.getTime();
  }
  if (typeof val === "string" && val.trim()) {
    const parsed = Date.parse(val.trim());
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function getDocumentCreatedAtMs(docSnap, data) {
  const d = data || {};
  return (
    extractTimestampMs(d.createdAt) ??
    extractTimestampMs(d.createdAtClient) ??
    extractTimestampMs(docSnap && docSnap.createTime) ??
    extractTimestampMs(d.updatedAt) ??
    extractTimestampMs(docSnap && docSnap.updateTime) ??
    null
  );
}

function isRecordSoftDeleted(data) {
  if (!data || typeof data.status !== "string") return false;
  return data.status.trim().toLowerCase() === "deleted";
}

async function resolveAnonymousUserSets(db, authClient) {
  const anonymousUids = new Set();
  const registeredUids = new Set();

  // 1. Authoritative Firebase Auth scan (supports pagination over all users)
  if (authClient && typeof authClient.listUsers === "function") {
    let nextPageToken;
    do {
      const res = await authClient.listUsers(1000, nextPageToken);
      const users = (res && res.users) || [];
      for (const u of users) {
        if (!u || !u.uid) continue;
        const providers = Array.isArray(u.providerData)
          ? u.providerData.filter((p) => p && p.providerId && p.providerId !== "anonymous")
          : [];
        if (u.email || providers.length > 0) {
          registeredUids.add(u.uid);
          anonymousUids.delete(u.uid);
        } else {
          anonymousUids.add(u.uid);
        }
      }
      nextPageToken = res && res.pageToken;
    } while (nextPageToken);
  }

  // 2. Supplement with Firestore `users/{uid}` profile metadata
  try {
    const usersSnap = await db.collection("users").get();
    for (const docSnap of usersSnap.docs || []) {
      const d = docSnap.data() || {};
      const uid = d.uid || docSnap.id;
      if (!uid || registeredUids.has(uid)) continue;

      const providers = Array.isArray(d.providerIds)
        ? d.providerIds.filter((p) => p && p !== "anonymous")
        : [];
      if (d.email || providers.length > 0 || d.isAnonymous === false) {
        registeredUids.add(uid);
        anonymousUids.delete(uid);
      } else if (d.isAnonymous === true) {
        anonymousUids.add(uid);
      }
    }
  } catch (err) {
    console.warn("Could not read Firestore users collection during anonymous cleanup:", err);
  }

  return { anonymousUids, registeredUids };
}

function isOwnedByAnonymousUser(data, ownerUid, { anonymousUids, registeredUids }) {
  const d = data || {};
  if (ownerUid && registeredUids.has(ownerUid)) {
    return false;
  }
  if (d.authorEmail || d.ownerEmail) {
    return false;
  }
  if (d.createdByAnonymous === true) {
    return true;
  }
  if (ownerUid && anonymousUids.has(ownerUid)) {
    return true;
  }
  return false;
}

async function cleanupAnonymousRecords(db, authClient, options = {}) {
  const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
  const softDeleteThresholdMs =
    typeof options.softDeleteThresholdMs === "number"
      ? options.softDeleteThresholdMs
      : ANONYMOUS_SOFT_DELETE_MS;
  const hardDeleteThresholdMs =
    typeof options.hardDeleteThresholdMs === "number"
      ? options.hardDeleteThresholdMs
      : ANONYMOUS_HARD_DELETE_MS;

  const makeDeletedTimestamp =
    typeof options.serverTimestamp === "function"
      ? options.serverTimestamp
      : () => new Date(nowMs).toISOString();
  const makeTimestampFromMillis =
    typeof options.fromMillis === "function"
      ? options.fromMillis
      : (ms) => new Date(ms).toISOString();

  const { anonymousUids, registeredUids } = await resolveAnonymousUserSets(db, authClient);

  const [vaultSnap, publicSnap, teamsSnap, adventuresSnap] = await Promise.all([
    db.collectionGroup("characters").get(),
    db.collection("public_characters").get(),
    db.collection("teams").get(),
    db.collection("adventures").get()
  ]);

  const operations = [];
  const breakdown = {
    vaultCharacters: { softDeleted: 0, hardDeleted: 0 },
    publicCharacters: { softDeleted: 0, hardDeleted: 0 },
    teams: { softDeleted: 0, hardDeleted: 0 },
    adventures: { softDeleted: 0, hardDeleted: 0 }
  };

  let skippedActiveCount = 0;
  let alreadySoftDeletedCount = 0;

  const evaluateDocs = (docs, bucketKey, resolveOwnerUid) => {
    for (const docSnap of docs || []) {
      const data = docSnap.data() || {};
      const ownerUid = resolveOwnerUid(docSnap, data);
      if (!isOwnedByAnonymousUser(data, ownerUid, { anonymousUids, registeredUids })) {
        continue;
      }

      const createdAtMs = getDocumentCreatedAtMs(docSnap, data);
      if (createdAtMs === null) {
        continue;
      }

      const ageMs = nowMs - createdAtMs;

      if (ageMs >= hardDeleteThresholdMs) {
        operations.push({
          type: "delete",
          ref: docSnap.ref
        });
        breakdown[bucketKey].hardDeleted += 1;
      } else if (ageMs >= softDeleteThresholdMs) {
        if (isRecordSoftDeleted(data)) {
          alreadySoftDeletedCount += 1;
        } else {
          operations.push({
            type: "soft_delete",
            ref: docSnap.ref,
            payload: {
              status: "Deleted",
              deletedAt: makeDeletedTimestamp(),
              cleanupReason: "anonymous_48h_ttl",
              purgeAfter: makeTimestampFromMillis(createdAtMs + hardDeleteThresholdMs)
            }
          });
          breakdown[bucketKey].softDeleted += 1;
        }
      } else {
        skippedActiveCount += 1;
      }
    }
  };

  evaluateDocs(vaultSnap.docs, "vaultCharacters", (docSnap, data) => {
    const parentUserDoc = docSnap.ref && docSnap.ref.parent && docSnap.ref.parent.parent;
    return (parentUserDoc && parentUserDoc.id) || data.userId || data.authorId || null;
  });

  evaluateDocs(publicSnap.docs, "publicCharacters", (_docSnap, data) => {
    return data.authorId || data.userId || null;
  });

  evaluateDocs(teamsSnap.docs, "teams", (_docSnap, data) => {
    return data.ownerId || null;
  });

  evaluateDocs(adventuresSnap.docs, "adventures", (_docSnap, data) => {
    return data.ownerId || null;
  });

  // Also purge expired Digital Tape anonymous sessions & 4-letter join codes
  let expiredTapeDocsDeleted = 0;
  if (typeof db.collection === "function") {
    for (const colName of ["tapeSessions", "tapeJoinCodes"]) {
      try {
        const colRef = db.collection(colName);
        if (colRef && typeof colRef.where === "function") {
          const expiredSnap = await colRef.where("expiresAtMs", "<", nowMs).get();
          for (const d of expiredSnap.docs || []) {
            operations.push({ type: "delete", ref: d.ref });
            expiredTapeDocsDeleted += 1;
          }
        }
      } catch {
        // Ignore in minimal mock Firestore environments
      }
    }
  }

  // Commit in bounded WriteBatches (<= 400 mutations per batch)
  for (let i = 0; i < operations.length; i += MAX_BATCH_OPS) {
    const slice = operations.slice(i, i + MAX_BATCH_OPS);
    const batch = db.batch();
    for (const op of slice) {
      if (op.type === "delete") {
        batch.delete(op.ref);
      } else {
        batch.set(op.ref, op.payload, { merge: true });
      }
    }
    await batch.commit();
  }

  const softDeletedCount =
    breakdown.vaultCharacters.softDeleted +
    breakdown.publicCharacters.softDeleted +
    breakdown.teams.softDeleted +
    breakdown.adventures.softDeleted;

  const hardDeletedCount =
    breakdown.vaultCharacters.hardDeleted +
    breakdown.publicCharacters.hardDeleted +
    breakdown.teams.hardDeleted +
    breakdown.adventures.hardDeleted;

  return {
    executedAt: new Date(nowMs).toISOString(),
    anonymousUsersDetected: anonymousUids.size,
    softDeletedCount,
    hardDeletedCount,
    expiredTapeDocsDeleted,
    alreadySoftDeletedCount,
    skippedActiveCount,
    breakdown
  };
}

module.exports = {
  ANONYMOUS_SOFT_DELETE_MS,
  ANONYMOUS_HARD_DELETE_MS,
  extractTimestampMs,
  getDocumentCreatedAtMs,
  isRecordSoftDeleted,
  isOwnedByAnonymousUser,
  resolveAnonymousUserSets,
  cleanupAnonymousRecords
};
