import equipmentImages from '../data/equipmentImages.json';
import canonEquipmentArt from '../data/canonEquipmentArt.json';

export const PROVENANCE = {
  CANON: '1988_canon',
  PLATE: 'year_2239_plate'
};

export const PROVENANCE_LABELS = {
  [PROVENANCE.CANON]: '1988 Canon',
  [PROVENANCE.PLATE]: 'Year 2239 Plate'
};

function normalizeName(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const NAME_TO_ID_MAP = (() => {
  const map = new Map();
  for (const [id, plate] of Object.entries(equipmentImages)) {
    const keys = [
      normalizeName(plate.displayName),
      normalizeName(plate.name),
      plate.subcategory ? normalizeName(`${plate.name} ${plate.subcategory}`) : '',
      plate.subcategory ? normalizeName(`${plate.subcategory} ${plate.name}`) : ''
    ].filter(Boolean);
    for (const k of keys) {
      if (!map.has(k)) map.set(k, id);
    }
  }
  // Ensure Canon-only items (not yet generated as plates) are also resolvable by common aliases
  const extraAliases = {
    'laser pistol': '10-10-57-laser',
    'maser pistol': '10-10-58-maser',
    'mazer pistol': '10-10-58-maser',
    'laser rifle': '10-10-64-laser',
    'maser rifle': '10-10-65-maser',
    'mazer rifle': '10-10-65-maser',
    'pocket surgeon': '10-8-13-medpac-medical-pouch',
    'medical pouch': '10-8-13-medpac-medical-pouch',
    'medpac': '10-8-13-medpac-medical-pouch',
    'krane battle armour': '10-13-7-heavy-combat-suit',
    'krane battle armor': '10-13-7-heavy-combat-suit',
    'thermal suit': '10-1-38-thermal-suit',
    'hoverbike': '10-16-8-hoverbike',
    'hover bike': '10-16-8-hoverbike',
    'hovercar': '10-16-6-hover-car',
    'hover car': '10-16-6-hover-car',
    'commpac': '10-5-20-commpac-standard',
    'communicator': '10-5-20-commpac-standard',
    'gatling laser': '10-10-56-gatling-laser',
    'micro missile gun': '10-10-75-micro-missile',
    'sting ray': '10-10-78-sting-ray',
    'mark v': '10-10-74-mark-v',
    'mark vii': '10-10-79-mark-vii',
    'l 15': '10-10-73-l-15'
  };
  for (const [alias, id] of Object.entries(extraAliases)) {
    map.set(alias, id);
  }
  return map;
})();

/**
 * Resolves equipment artwork with Canon-first precedence.
 * Always returns 1988 Canon art as `primary` when present, with `plate` available
 * for toggling in the lightbox. Returns `null` when neither exists.
 */
export function resolveEquipmentArt(itemId) {
  if (!itemId) return null;
  const id = String(itemId).trim();
  const canonEntry = canonEquipmentArt[id] || null;
  const plateEntry = equipmentImages[id] || null;

  const canonViews = Array.isArray(canonEntry?.views) ? canonEntry.views : [];
  const plate = plateEntry
    ? {
        src: plateEntry.path,
        alt: plateEntry.alt || `Year 2239 Genesis RPG ${plateEntry.displayName || plateEntry.name} technical plate`,
        width: plateEntry.width || 512,
        height: plateEntry.height || 512,
        tableId: plateEntry.tableId || '',
        tableTitle: plateEntry.tableTitle || '',
        centiaPage: plateEntry.centiaPage || canonEntry?.centiaPage || '',
        name: plateEntry.displayName || plateEntry.name || id
      }
    : null;

  if (canonViews.length === 0 && !plate) return null;

  const hasCanon = canonViews.length > 0;
  const primary = hasCanon
    ? {
        src: canonViews[0].src,
        alt: canonViews[0].alt,
        provenance: PROVENANCE.CANON,
        label: PROVENANCE_LABELS[PROVENANCE.CANON]
      }
    : {
        src: plate.src,
        alt: plate.alt,
        provenance: PROVENANCE.PLATE,
        label: PROVENANCE_LABELS[PROVENANCE.PLATE]
      };

  return {
    id,
    primary,
    canon: canonViews,
    plate,
    hasCanon,
    hasPlate: Boolean(plate),
    hasBoth: hasCanon && Boolean(plate),
    centiaPage: plate?.centiaPage || canonEntry?.centiaPage || ''
  };
}

/**
 * Fallback resolver for legacy character inventory / combat entries that store a
 * display name rather than a canonical shopping catalog ID.
 */
export function resolveEquipmentArtByName(name) {
  const norm = normalizeName(name);
  if (!norm) return null;
  const matchedId = NAME_TO_ID_MAP.get(norm);
  if (!matchedId) return null;
  return resolveEquipmentArt(matchedId);
}

/**
 * Resolves artwork from a heterogeneous item object (catalog item, inventory row,
 * combat weapon, or armor entry).
 */
export function resolveEquipmentArtForRecord(record) {
  if (!record) return null;
  if (typeof record === 'string') {
    return resolveEquipmentArt(record) || resolveEquipmentArtByName(record);
  }
  const direct =
    resolveEquipmentArt(record.catalogId) ||
    resolveEquipmentArt(record.shoppingId) ||
    resolveEquipmentArt(record.id);
  if (direct) return direct;
  return resolveEquipmentArtByName(record.name || record.displayName || record.label);
}
