"use strict";

/**
 * Canonical Genesis Universe Personalities (#167, #168, #169, #170, #171).
 * Loads the shared `canonicalPersonalities.json` catalog for Cloud Functions
 * (`publicDirectoryFeed`, `characterShareMeta`, `characterShareImage`, `getAdminOverview`).
 */
const CANONICAL_UNIVERSE_PERSONALITIES = require("./canonicalPersonalities.json");

function isSoftDeleted(record) {
  return (
    typeof record?.status === "string" &&
    record.status.trim().toLowerCase() === "deleted"
  );
}

function mergeSingleCanonicalWithOverride(canon, overrideDoc) {
  if (!overrideDoc) return { ...canon };
  return {
    ...canon,
    ...overrideDoc,
    id: canon.id,
    isCanonical: true,
    isPublic: overrideDoc.isPublic !== undefined ? Boolean(overrideDoc.isPublic) : true,
    canonicalBatch: canon.canonicalBatch,
    canonicalGroup: canon.canonicalGroup,
    aliases: Array.from(new Set([...(canon.aliases || []), ...(overrideDoc.aliases || [])])),
    legacyIds: canon.legacyIds || [],
    storyAppearances:
      Array.isArray(overrideDoc.storyAppearances) && overrideDoc.storyAppearances.length > 0
        ? overrideDoc.storyAppearances
        : canon.storyAppearances,
    name:
      overrideDoc.id === canon.id && overrideDoc.name
        ? overrideDoc.name
        : canon.name,
    imageUrl:
      overrideDoc.id === canon.id && (overrideDoc.imageUrl || overrideDoc.aiPortrait)
        ? overrideDoc.imageUrl || overrideDoc.aiPortrait
        : canon.imageUrl,
    narrative:
      overrideDoc.narrative && String(overrideDoc.narrative).trim().length > 0
        ? overrideDoc.narrative
        : canon.narrative,
    vitals: {
      ...(canon.vitals || {}),
      ...(overrideDoc.id === canon.id ? overrideDoc.vitals || {} : {})
    }
  };
}

function findCanonicalPersonality(sheetId) {
  if (!sheetId) return null;
  const target = String(sheetId).trim().toLowerCase();
  return (
    CANONICAL_UNIVERSE_PERSONALITIES.find(
      (c) =>
        c.id.toLowerCase() === target ||
        (Array.isArray(c.legacyIds) &&
          c.legacyIds.some((lid) => String(lid).toLowerCase() === target))
    ) || null
  );
}

function mergeCanonicalWithPublicCharacters(firestoreDocs = []) {
  const byId = new Map();
  for (const raw of firestoreDocs) {
    if (raw && raw.id) {
      byId.set(raw.id, raw);
    }
  }

  const consumedIds = new Set();
  const mergedCanon = [];

  for (const canon of CANONICAL_UNIVERSE_PERSONALITIES) {
    const directDoc = byId.get(canon.id);
    if (directDoc) {
      consumedIds.add(canon.id);
      if (isSoftDeleted(directDoc)) {
        continue;
      }
    }

    let legacyDoc = null;
    for (const lid of canon.legacyIds || []) {
      if (byId.has(lid)) {
        legacyDoc = byId.get(lid);
        consumedIds.add(lid);
      }
    }

    const effectiveOverride = directDoc || legacyDoc;
    mergedCanon.push(mergeSingleCanonicalWithOverride(canon, effectiveOverride));
  }

  const community = [];
  for (const raw of firestoreDocs) {
    if (!raw || !raw.id || consumedIds.has(raw.id) || isSoftDeleted(raw)) continue;
    community.push(raw);
  }

  return [...mergedCanon, ...community];
}

module.exports = {
  CANONICAL_UNIVERSE_PERSONALITIES,
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  mergeCanonicalWithPublicCharacters
};
