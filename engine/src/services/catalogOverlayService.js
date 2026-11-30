import { useState, useEffect, useMemo, useCallback } from 'react';
import { ADVENTURES_CATALOG } from '../data/adventuresCatalog';
import { MASTER_STAR_CATALOG, PLANETARY_DOSSIERS } from '@genesis-rules/flight';
import { LIFE_EVENT_CATALOG } from '@genesis-rules/characterLife';
import { AIPC_DOCTRINES } from '../data/aipcDoctrines';
import { WEAPONS, ARMORS } from '../../../mcp-combat/src/engine/index.ts';

let loadedShoppingItems = null;
let shoppingItemsPromise = null;

export function registerCanonicalShoppingItems(items) {
  if (Array.isArray(items) && items.length > 0) {
    loadedShoppingItems = items;
  }
}

export async function ensureCatalogDomainLoaded(domain) {
  if (domain !== 'equipment') return;
  if (loadedShoppingItems) return loadedShoppingItems;
  if (!shoppingItemsPromise) {
    shoppingItemsPromise = import('../data/shoppingCatalog')
      .then((mod) => {
        loadedShoppingItems = mod.SHOPPING_ITEMS || [];
        return loadedShoppingItems;
      })
      .catch((err) => {
        shoppingItemsPromise = null;
        throw err;
      });
  }
  return shoppingItemsPromise;
}

export const OVERLAY_STORAGE_PREFIX = 'genesis_catalog_overlay_v1_';
export const OVERLAY_BUS_EVENT = 'genesis:catalog-overlay-updated';
const OVERLAY_CACHE_TTL_MS = 3 * 60 * 1000;

export const CATALOG_DOMAIN_META = {
  equipment: {
    id: 'equipment',
    label: 'Equipment & Outfitter',
    shortLabel: 'Equipment',
    idField: 'id',
    nameField: 'name'
  },
  adventures: {
    id: 'adventures',
    label: 'Adventure Modules',
    shortLabel: 'Adventures',
    idField: 'id',
    nameField: 'title'
  },
  stars: {
    id: 'stars',
    label: '3D Star Catalog',
    shortLabel: 'Stars',
    idField: 'id',
    nameField: 'name'
  },
  dossiers: {
    id: 'dossiers',
    label: 'Planetary Dossiers',
    shortLabel: 'Dossiers',
    idField: 'id',
    nameField: 'planet'
  },
  life_events: {
    id: 'life_events',
    label: 'Character Life Events',
    shortLabel: 'Life Events',
    idField: 'id',
    nameField: 'title'
  },
  weapons: {
    id: 'weapons',
    label: 'Combat Weapons',
    shortLabel: 'Weapons',
    idField: 'id',
    nameField: 'name'
  },
  armors: {
    id: 'armors',
    label: 'Combat Armours',
    shortLabel: 'Armours',
    idField: 'id',
    nameField: 'name'
  },
  doctrines: {
    id: 'doctrines',
    label: 'AI Tactical Doctrines',
    shortLabel: 'AI Doctrines',
    idField: 'id',
    nameField: 'label'
  }
};

export const ALL_CATALOG_DOMAINS = Object.keys(CATALOG_DOMAIN_META);

const memoryOverlays = new Map();
const inflightFetches = new Map();

export function slugifyCatalogKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export function getCatalogItemId(domain, item) {
  if (!item || typeof item !== 'object') return '';
  if (item.id && String(item.id).trim()) return String(item.id).trim();
  if (domain === 'stars' && item.name) return `star-${slugifyCatalogKey(item.name)}`;
  if (domain === 'dossiers' && item.planet) return `planet-${slugifyCatalogKey(item.planet)}`;
  if (item.name) return slugifyCatalogKey(item.name);
  if (item.title) return slugifyCatalogKey(item.title);
  return '';
}

export function getCanonicalCatalogItems(domain) {
  switch (domain) {
    case 'equipment':
      return (loadedShoppingItems || []).map((it) => ({ ...it, id: getCatalogItemId('equipment', it) }));
    case 'adventures':
      return ADVENTURES_CATALOG.map((it) => ({ ...it, id: getCatalogItemId('adventures', it) }));
    case 'stars':
      return MASTER_STAR_CATALOG.map((it) => ({ ...it, id: getCatalogItemId('stars', it) }));
    case 'dossiers':
      return PLANETARY_DOSSIERS.map((it) => ({ ...it, id: getCatalogItemId('dossiers', it) }));
    case 'life_events':
      return LIFE_EVENT_CATALOG.map((it) => ({ ...it, id: getCatalogItemId('life_events', it) }));
    case 'weapons':
      return Object.values(WEAPONS).map((it) => ({ ...it, id: getCatalogItemId('weapons', it) }));
    case 'armors':
      return Object.values(ARMORS).map((it) => ({ ...it, id: getCatalogItemId('armors', it) }));
    case 'doctrines':
      return AIPC_DOCTRINES.map((it) => ({ ...it, id: getCatalogItemId('doctrines', it) }));
    default:
      return [];
  }
}

function emptyOverlay(domain) {
  return {
    id: domain,
    domain,
    upserts: {},
    deletedIds: [],
    updatedAt: null,
    updatedBy: null,
    updatedByEmail: null
  };
}

function normalizeOverlayDoc(domain, raw) {
  if (!raw || typeof raw !== 'object') return emptyOverlay(domain);
  const upserts =
    raw.upserts && typeof raw.upserts === 'object' && !Array.isArray(raw.upserts)
      ? { ...raw.upserts }
      : {};
  const deletedIds = Array.isArray(raw.deletedIds)
    ? Array.from(new Set(raw.deletedIds.map((id) => String(id)).filter(Boolean)))
    : [];
  return {
    id: domain,
    domain,
    upserts,
    deletedIds,
    updatedAt: raw.updatedAt || null,
    updatedBy: raw.updatedBy || null,
    updatedByEmail: raw.updatedByEmail || null
  };
}

export function getCachedCatalogOverlay(domain) {
  const mem = memoryOverlays.get(domain);
  if (mem) return mem.overlay;

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(`${OVERLAY_STORAGE_PREFIX}${domain}`);
      if (stored) {
        const parsed = normalizeOverlayDoc(domain, JSON.parse(stored));
        memoryOverlays.set(domain, { overlay: parsed, fetchedAt: 0 });
        return parsed;
      }
    } catch {
      // Ignore storage parse issues
    }
  }
  return emptyOverlay(domain);
}

function setCachedCatalogOverlay(domain, rawOverlay) {
  const normalized = normalizeOverlayDoc(domain, rawOverlay);
  memoryOverlays.set(domain, { overlay: normalized, fetchedAt: Date.now() });
  if (typeof window !== 'undefined') {
    try {
      const serializable = {
        id: domain,
        domain,
        upserts: normalized.upserts,
        deletedIds: normalized.deletedIds,
        updatedBy: normalized.updatedBy || null,
        updatedByEmail: normalized.updatedByEmail || null,
        updatedAt:
          typeof normalized.updatedAt === 'string'
            ? normalized.updatedAt
            : new Date().toISOString()
      };
      window.localStorage.setItem(`${OVERLAY_STORAGE_PREFIX}${domain}`, JSON.stringify(serializable));
      window.dispatchEvent(
        new CustomEvent(OVERLAY_BUS_EVENT, { detail: { domain, overlay: normalized } })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function clearCatalogOverlayCaches() {
  memoryOverlays.clear();
  inflightFetches.clear();
  if (typeof window !== 'undefined') {
    try {
      for (const domain of ALL_CATALOG_DOMAINS) {
        window.localStorage.removeItem(`${OVERLAY_STORAGE_PREFIX}${domain}`);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

function stripUndefinedDeep(val) {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(stripUndefinedDeep);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined) {
      out[k] = stripUndefinedDeep(v);
    }
  }
  return out;
}

export async function fetchCatalogOverlay(domain, { forceRefresh = false } = {}) {
  if (!CATALOG_DOMAIN_META[domain]) return emptyOverlay(domain);
  await ensureCatalogDomainLoaded(domain);

  const mem = memoryOverlays.get(domain);
  if (!forceRefresh && mem && mem.fetchedAt > 0 && Date.now() - mem.fetchedAt < OVERLAY_CACHE_TTL_MS) {
    return mem.overlay;
  }

  if (
    typeof window === 'undefined' ||
    import.meta.env?.MODE === 'test' ||
    import.meta.env?.VITEST
  ) {
    return getCachedCatalogOverlay(domain);
  }

  if (!forceRefresh && inflightFetches.has(domain)) {
    return inflightFetches.get(domain);
  }

  const promise = Promise.all([import('../firebase'), import('firebase/firestore')])
    .then(async ([{ db }, { doc, getDoc }]) => {
      const snap = await getDoc(doc(db, 'system_catalogs', domain));
      if (!snap.exists()) {
        return setCachedCatalogOverlay(domain, emptyOverlay(domain));
      }
      return setCachedCatalogOverlay(domain, snap.data());
    })
    .catch(() => getCachedCatalogOverlay(domain))
    .finally(() => {
      inflightFetches.delete(domain);
    });

  inflightFetches.set(domain, promise);
  return promise;
}

export async function fetchAllCatalogOverlays({ forceRefresh = false } = {}) {
  const results = await Promise.all(
    ALL_CATALOG_DOMAINS.map(async (domain) => [
      domain,
      await fetchCatalogOverlay(domain, { forceRefresh })
    ])
  );
  return Object.fromEntries(results);
}

/**
 * Returns the active merged catalog array (canonical + admin upserts - deletedIds)
 * ready for direct consumption by game wizards.
 */
export function getMergedCatalog(domain, customOverlay = null) {
  const canon = getCanonicalCatalogItems(domain);
  const overlay = customOverlay ? normalizeOverlayDoc(domain, customOverlay) : getCachedCatalogOverlay(domain);
  const deletedSet = new Set(overlay.deletedIds || []);
  const upserts = overlay.upserts || {};
  const seenIds = new Set();
  const merged = [];

  for (const baseItem of canon) {
    const id = getCatalogItemId(domain, baseItem);
    seenIds.add(id);
    if (deletedSet.has(id)) continue;
    if (upserts[id]) {
      merged.push({ ...baseItem, ...upserts[id], id });
    } else {
      merged.push(baseItem);
    }
  }

  // Append net-new custom admin items
  for (const [customId, customItem] of Object.entries(upserts)) {
    if (seenIds.has(customId) || deletedSet.has(customId)) continue;
    merged.push({ ...customItem, id: customId });
  }

  return merged;
}

export function getMergedCatalogMap(domain, customOverlay = null) {
  const list = getMergedCatalog(domain, customOverlay);
  const map = {};
  for (const item of list) {
    const key = item.id || getCatalogItemId(domain, item);
    if (key) map[key] = item;
  }
  return map;
}

/**
 * Returns full Admin CRUD view rows including canon, modified, custom, and hidden items.
 */
export function getAdminCatalogRecords(domain, customOverlay = null) {
  const canon = getCanonicalCatalogItems(domain);
  const overlay = customOverlay ? normalizeOverlayDoc(domain, customOverlay) : getCachedCatalogOverlay(domain);
  const deletedSet = new Set(overlay.deletedIds || []);
  const upserts = overlay.upserts || {};
  const canonMap = new Map();
  const rows = [];

  for (const baseItem of canon) {
    const id = getCatalogItemId(domain, baseItem);
    canonMap.set(id, baseItem);
    const hasOverride = Boolean(upserts[id]);
    const isHidden = deletedSet.has(id);
    const effective = hasOverride ? { ...baseItem, ...upserts[id], id } : baseItem;
    rows.push({
      id,
      domain,
      status: isHidden ? 'hidden' : hasOverride ? 'modified' : 'canon',
      isCanon: true,
      hasOverride,
      isHidden,
      item: effective,
      canonItem: baseItem
    });
  }

  for (const [customId, customItem] of Object.entries(upserts)) {
    if (canonMap.has(customId)) continue;
    const isHidden = deletedSet.has(customId);
    rows.push({
      id: customId,
      domain,
      status: isHidden ? 'hidden' : 'custom',
      isCanon: false,
      hasOverride: true,
      isHidden,
      item: { ...customItem, id: customId },
      canonItem: null
    });
  }

  return rows;
}

async function persistOverlayToFirestore(domain, nextOverlay, user = null) {
  const cleanOverlay = {
    id: domain,
    domain,
    upserts: stripUndefinedDeep(nextOverlay.upserts || {}),
    deletedIds: Array.from(new Set((nextOverlay.deletedIds || []).map(String))).slice(0, 2000),
    updatedBy: user?.uid || nextOverlay.updatedBy || null,
    updatedByEmail: user?.email || nextOverlay.updatedByEmail || null
  };

  setCachedCatalogOverlay(domain, {
    ...cleanOverlay,
    updatedAt: new Date().toISOString()
  });

  if (
    typeof window !== 'undefined' &&
    import.meta.env?.MODE !== 'test' &&
    !import.meta.env?.VITEST
  ) {
    const [{ db }, { doc, setDoc, serverTimestamp }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore')
    ]);
    await setDoc(doc(db, 'system_catalogs', domain), {
      ...cleanOverlay,
      updatedAt: serverTimestamp()
    });
  }

  return getCachedCatalogOverlay(domain);
}

export async function saveCatalogItemOverride(domain, rawItem, user = null) {
  if (!CATALOG_DOMAIN_META[domain]) throw new Error(`Unsupported catalog domain: ${domain}`);
  const id = getCatalogItemId(domain, rawItem) || `custom-${Date.now()}`;
  const cleanItem = stripUndefinedDeep({ ...rawItem, id });
  const current = await fetchCatalogOverlay(domain);
  const nextUpserts = { ...(current.upserts || {}), [id]: cleanItem };
  const nextDeleted = (current.deletedIds || []).filter((d) => d !== id);

  await persistOverlayToFirestore(
    domain,
    {
      ...current,
      upserts: nextUpserts,
      deletedIds: nextDeleted
    },
    user
  );
  return cleanItem;
}

export async function hideOrDeleteCatalogItem(domain, itemId, { hardDeleteCustom = true, user = null } = {}) {
  const id = String(itemId || '').trim();
  if (!id) throw new Error('Item ID is required');
  const current = await fetchCatalogOverlay(domain);
  const canonIds = new Set(getCanonicalCatalogItems(domain).map((it) => getCatalogItemId(domain, it)));

  const nextUpserts = { ...(current.upserts || {}) };
  let nextDeleted = Array.from(new Set([...(current.deletedIds || [])]));

  if (!canonIds.has(id) && hardDeleteCustom) {
    delete nextUpserts[id];
    nextDeleted = nextDeleted.filter((d) => d !== id);
  } else if (!nextDeleted.includes(id)) {
    nextDeleted.push(id);
  }

  return persistOverlayToFirestore(
    domain,
    {
      ...current,
      upserts: nextUpserts,
      deletedIds: nextDeleted
    },
    user
  );
}

export async function restoreHiddenCatalogItem(domain, itemId, user = null) {
  const id = String(itemId || '').trim();
  if (!id) return getCachedCatalogOverlay(domain);
  const current = await fetchCatalogOverlay(domain);
  const nextDeleted = (current.deletedIds || []).filter((d) => d !== id);
  return persistOverlayToFirestore(
    domain,
    {
      ...current,
      deletedIds: nextDeleted
    },
    user
  );
}

export async function revertCatalogItemToCanon(domain, itemId, user = null) {
  const id = String(itemId || '').trim();
  if (!id) return getCachedCatalogOverlay(domain);
  const current = await fetchCatalogOverlay(domain);
  const nextUpserts = { ...(current.upserts || {}) };
  delete nextUpserts[id];
  const nextDeleted = (current.deletedIds || []).filter((d) => d !== id);
  return persistOverlayToFirestore(
    domain,
    {
      ...current,
      upserts: nextUpserts,
      deletedIds: nextDeleted
    },
    user
  );
}

export async function resetCatalogDomainToCanon(domain, user = null) {
  return persistOverlayToFirestore(
    domain,
    {
      id: domain,
      domain,
      upserts: {},
      deletedIds: []
    },
    user
  );
}

export async function bulkImportCatalogItems(domain, incomingItems, mode = 'merge', user = null) {
  if (!CATALOG_DOMAIN_META[domain]) throw new Error(`Unsupported catalog domain: ${domain}`);
  if (!Array.isArray(incomingItems)) throw new Error('Catalog import expects an array of items');

  await ensureCatalogDomainLoaded(domain);
  const canonItems = getCanonicalCatalogItems(domain);
  const canonMap = new Map(canonItems.map((it) => [getCatalogItemId(domain, it), it]));
  const current = await fetchCatalogOverlay(domain);

  let nextUpserts = mode === 'replace' ? {} : { ...(current.upserts || {}) };
  let nextDeleted = mode === 'replace' ? [] : [...(current.deletedIds || [])];

  const existingActiveIds = new Set(getMergedCatalog(domain, current).map((it) => getCatalogItemId(domain, it)));
  const incomingIds = new Set();

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const raw of incomingItems) {
    if (!raw || typeof raw !== 'object') continue;
    const id = getCatalogItemId(domain, raw) || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    incomingIds.add(id);

    if (mode === 'skip_existing' && existingActiveIds.has(id)) {
      skipped += 1;
      continue;
    }

    const clean = stripUndefinedDeep({ ...raw, id });
    const baseCanon = canonMap.get(id);
    if (baseCanon && JSON.stringify(baseCanon) === JSON.stringify({ ...baseCanon, ...clean, id })) {
      // Matches canon verbatim — no override entry needed, just ensure unhidden
      delete nextUpserts[id];
    } else {
      nextUpserts[id] = clean;
    }
    nextDeleted = nextDeleted.filter((d) => d !== id);

    if (existingActiveIds.has(id)) updated += 1;
    else created += 1;
  }

  let removed = 0;
  if (mode === 'replace') {
    for (const canonId of canonMap.keys()) {
      if (!incomingIds.has(canonId)) {
        nextDeleted.push(canonId);
        removed += 1;
      }
    }
  }

  await persistOverlayToFirestore(
    domain,
    {
      id: domain,
      domain,
      upserts: nextUpserts,
      deletedIds: Array.from(new Set(nextDeleted))
    },
    user
  );

  return { domain, created, updated, skipped, removed };
}

/**
 * React hook returning live merged items and map for any catalog domain.
 * Initializes synchronously from canon + cached overlay (zero flicker) and refreshes in background.
 */
export function useMergedCatalog(domain) {
  const [overlay, setOverlay] = useState(() => getCachedCatalogOverlay(domain));
  const [canonVersion, setCanonVersion] = useState(0);

  const refresh = useCallback(
    async (force = false) => {
      await ensureCatalogDomainLoaded(domain);
      const latest = await fetchCatalogOverlay(domain, { forceRefresh: force });
      setCanonVersion((v) => v + 1);
      setOverlay(latest);
      return latest;
    },
    [domain]
  );

  useEffect(() => {
    let active = true;
    ensureCatalogDomainLoaded(domain).then(() => {
      if (active) setCanonVersion((v) => v + 1);
    });
    fetchCatalogOverlay(domain).then((latest) => {
      if (active) setOverlay(latest);
    });

    const handleBus = (e) => {
      if (!e?.detail || e.detail.domain === domain) {
        setOverlay(getCachedCatalogOverlay(domain));
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener(OVERLAY_BUS_EVENT, handleBus);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(OVERLAY_BUS_EVENT, handleBus);
      }
    };
  }, [domain]);

  const items = useMemo(() => getMergedCatalog(domain, overlay), [domain, overlay, canonVersion]);
  const itemMap = useMemo(() => getMergedCatalogMap(domain, overlay), [domain, overlay, canonVersion]);

  return { items, itemMap, overlay, refresh };
}
