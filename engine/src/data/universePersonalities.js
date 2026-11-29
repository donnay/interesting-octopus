import { hydrateCharacter } from './chargenRules';
import rawList from '../../../functions/canonicalPersonalities.json';

function hydrateCanonicalEntry(raw) {
  const baseHydrated = hydrateCharacter({ ...raw });
  const overrides = Array.isArray(raw.skillOverrides) ? raw.skillOverrides : [];
  if (overrides.length > 0 && Array.isArray(baseHydrated.sheetSkills)) {
    const overrideMap = new Map(overrides.map((o) => [Number(o.id), o]));
    baseHydrated.sheetSkills = baseHydrated.sheetSkills.map((sk) => {
      const ov = overrideMap.get(Number(sk.id));
      if (!ov) return sk;
      return {
        ...sk,
        name: ov.name || sk.name,
        aptitude: Number.isFinite(Number(ov.aptitude)) ? Number(ov.aptitude) : sk.aptitude
      };
    });
  }
  return baseHydrated;
}

export const CANONICAL_UNIVERSE_PERSONALITIES = rawList.map(hydrateCanonicalEntry);

function isSoftDeleted(record) {
  return (
    typeof record?.status === 'string' &&
    record.status.trim().toLowerCase() === 'deleted'
  );
}

export function mergeSingleCanonicalPersonality(canon, overrideDoc = null) {
  if (!overrideDoc) return hydrateCanonicalEntry(canon);
  const mergedRaw = {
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
    name: overrideDoc.id === canon.id && overrideDoc.name ? overrideDoc.name : canon.name,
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
  return hydrateCanonicalEntry(mergedRaw);
}

export function getCanonicalPersonalityById(characterId) {
  if (!characterId) return null;
  const target = String(characterId).trim().toLowerCase();
  return (
    CANONICAL_UNIVERSE_PERSONALITIES.find(
      (c) =>
        c.id.toLowerCase() === target ||
        (Array.isArray(c.legacyIds) &&
          c.legacyIds.some((lid) => String(lid).toLowerCase() === target))
    ) || null
  );
}

export function mergeWithCanonicalPersonalities(firestoreCharacters = []) {
  const byId = new Map();
  for (const raw of firestoreCharacters) {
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
    mergedCanon.push(mergeSingleCanonicalPersonality(canon, effectiveOverride));
  }

  const community = [];
  for (const raw of firestoreCharacters) {
    if (!raw || !raw.id || consumedIds.has(raw.id) || isSoftDeleted(raw)) continue;
    community.push(raw);
  }

  return [...mergedCanon, ...community];
}
