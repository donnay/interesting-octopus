/**
 * Canonical Equipment, Weapon, Armor & Survival Mass/Cost Reference (Caudex Centia).
 * Used by both /machina/ (theEngine) Encumbrance/Shop and MCP tools.
 */

export interface EquipmentMassEntry {
  id: string;
  name: string;
  massKg: number;
  priceDits: number;
  category: 'weapon' | 'armor' | 'medical' | 'survival' | 'gear';
}

export const CANONICAL_EQUIPMENT_CATALOG: Record<string, EquipmentMassEntry> = {
  // Weapons
  fusionRifle: { id: 'fusionRifle', name: 'Fusion Rifle', massKg: 6.2, priceDits: 2400, category: 'weapon' },
  stingRay: { id: 'stingRay', name: 'CCOP Sting Ray Pistol', massKg: 1.1, priceDits: 650, category: 'weapon' },
  autolaser: { id: 'autolaser', name: 'Autolaser Pistol', massKg: 1.4, priceDits: 850, category: 'weapon' },
  policeLaser: { id: 'policeLaser', name: 'Police Laser Carbine', massKg: 3.1, priceDits: 1450, category: 'weapon' },
  stormHvlcmg: { id: 'stormHvlcmg', name: 'Storm HVLCMG', massKg: 5.4, priceDits: 1950, category: 'weapon' },
  wristLaser: { id: 'wristLaser', name: 'Diplomat Wrist Laser', massKg: 0.6, priceDits: 1600, category: 'weapon' },
  screamer: { id: 'screamer', name: 'Screamer Sonic Stunner', massKg: 1.3, priceDits: 720, category: 'weapon' },
  ee99Flamer: { id: 'ee99Flamer', name: 'EE-99 Flamer Rifle', massKg: 6.8, priceDits: 1800, category: 'weapon' },
  laserSword: { id: 'laserSword', name: 'Laser Sword (Melee)', massKg: 1.2, priceDits: 1100, category: 'weapon' },
  sphereBeam: { id: 'sphereBeam', name: 'Sphere Gun Bio-Laser', massKg: 3.5, priceDits: 4500, category: 'weapon' },

  // Armors & Suits
  none: { id: 'none', name: 'Unarmoured / Street Clothes', massKg: 1.0, priceDits: 25, category: 'armor' },
  vacSuit: { id: 'vacSuit', name: 'Standard VAC Suit', massKg: 9.5, priceDits: 950, category: 'armor' },
  chilSuit: { id: 'chilSuit', name: 'CHIL Thermal Suit', massKg: 7.0, priceDits: 780, category: 'armor' },
  armoredVest: { id: 'armoredVest', name: 'Ballistic / Ablative Vest', massKg: 4.5, priceDits: 650, category: 'armor' },
  prismSuit: { id: 'prismSuit', name: 'Reflective Prism Suit', massKg: 8.5, priceDits: 2800, category: 'armor' },
  livingArmor: { id: 'livingArmor', name: 'Bio-Engineered Living Armour', massKg: 6.0, priceDits: 3500, category: 'armor' },

  // Medical & Field Gear
  firstAidKit: { id: 'firstAidKit', name: 'First-Aid Kit', massKg: 1.5, priceDits: 120, category: 'medical' },
  medicalPouch: { id: 'medicalPouch', name: 'Medical Pouch', massKg: 2.2, priceDits: 320, category: 'medical' },
  grimReaper: { id: 'grimReaper', name: 'Grim Reaper Bio-Organism', massKg: 4.5, priceDits: 1800, category: 'medical' },
  rationPack: { id: 'rationPack', name: 'Ration Pack (1 day)', massKg: 0.9, priceDits: 12, category: 'survival' },
  waterCanteen2L: { id: 'waterCanteen2L', name: '2L Water Reservoir', massKg: 2.2, priceDits: 18, category: 'survival' },
  survivalPack: { id: 'survivalPack', name: 'Frontier Survival Pack', massKg: 6.5, priceDits: 240, category: 'survival' }
};

export function sumCarriedEquipmentMassKg(params: {
  armorId?: string;
  weaponIds?: string[];
  equipmentIds?: string[];
  extraMassKg?: number;
  inventoryItems?: Array<{ id?: string; name?: string; massKg?: number; qty?: number }>;
}): { totalMassKg: number; itemized: Array<{ name: string; massKg: number }> } {
  const itemized: Array<{ name: string; massKg: number }> = [];
  let total = 0;

  if (params.armorId && params.armorId !== 'none') {
    const entry = CANONICAL_EQUIPMENT_CATALOG[params.armorId];
    const m = entry ? entry.massKg : 4.5;
    itemized.push({ name: entry?.name || params.armorId, massKg: m });
    total += m;
  }

  for (const wid of params.weaponIds ?? []) {
    const entry = CANONICAL_EQUIPMENT_CATALOG[wid];
    const m = entry ? entry.massKg : 2.0;
    itemized.push({ name: entry?.name || wid, massKg: m });
    total += m;
  }

  for (const eid of params.equipmentIds ?? []) {
    const entry = CANONICAL_EQUIPMENT_CATALOG[eid];
    const m = entry ? entry.massKg : 1.0;
    itemized.push({ name: entry?.name || eid, massKg: m });
    total += m;
  }

  for (const item of params.inventoryItems ?? []) {
    const qty = Math.max(1, Number(item.qty) || 1);
    const catalogHit = item.id ? CANONICAL_EQUIPMENT_CATALOG[item.id] : undefined;
    const unitMass = Number(item.massKg ?? catalogHit?.massKg ?? 0);
    if (unitMass > 0) {
      const m = Number((unitMass * qty).toFixed(2));
      itemized.push({ name: `${item.name || item.id || 'Item'} (x${qty})`, massKg: m });
      total += m;
    }
  }

  if (typeof params.extraMassKg === 'number' && Number.isFinite(params.extraMassKg) && params.extraMassKg > 0) {
    itemized.push({ name: 'Additional Pack / Cargo Mass', massKg: params.extraMassKg });
    total += params.extraMassKg;
  }

  return {
    totalMassKg: Number(total.toFixed(2)),
    itemized
  };
}
