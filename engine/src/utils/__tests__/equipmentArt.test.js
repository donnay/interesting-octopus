import { describe, it, expect } from 'vitest';
import {
  PROVENANCE,
  PROVENANCE_LABELS,
  resolveEquipmentArt,
  resolveEquipmentArtByName,
  resolveEquipmentArtForRecord
} from '../equipmentArt';

describe('equipmentArt resolver (Canon-first precedence)', () => {
  it('returns 1988 Canon as primary when both Canon and Year 2239 plate exist', () => {
    const art = resolveEquipmentArt('10-10-57-laser');
    expect(art).not.toBeNull();
    expect(art.hasCanon).toBe(true);
    expect(art.hasPlate).toBe(true);
    expect(art.hasBoth).toBe(true);
    expect(art.primary.provenance).toBe(PROVENANCE.CANON);
    expect(art.primary.label).toBe(PROVENANCE_LABELS[PROVENANCE.CANON]);
    expect(art.primary.src).toBe('/images/LASPIS.webp');
    expect(art.plate.src).toBe('/images/equipment/10-10-57-laser.webp');
  });

  it('supports multi-view 1988 Canon arrays (Krane Battle Tank Front/Side/Top)', () => {
    const art = resolveEquipmentArt('10-16-4-centaur-class-light-tank');
    expect(art).not.toBeNull();
    expect(art.canon).toHaveLength(3);
    expect(art.canon.map((v) => v.viewLabel)).toEqual(['Front', 'Side', 'Top']);
    expect(art.primary.src).toBe('/images/KBTFRONT.webp');
    expect(art.hasBoth).toBe(true);
  });

  it('returns Year 2239 plate as primary when no Canon illustration exists', () => {
    const art = resolveEquipmentArt('10-1-1-athletic-shoes');
    expect(art).not.toBeNull();
    expect(art.hasCanon).toBe(false);
    expect(art.hasPlate).toBe(true);
    expect(art.hasBoth).toBe(false);
    expect(art.primary.provenance).toBe(PROVENANCE.PLATE);
    expect(art.primary.src).toBe('/images/equipment/10-1-1-athletic-shoes.webp');
  });

  it('resolves legacy character inventory items by name alias', () => {
    const art = resolveEquipmentArtByName('Mazer Rifle');
    expect(art).not.toBeNull();
    expect(art.id).toBe('10-10-65-maser');
    expect(art.primary.src).toBe('/images/MAZER.webp');
  });

  it('resolves heterogeneous records and degrades gracefully to null for unknown items', () => {
    expect(resolveEquipmentArtForRecord({ name: 'Thermal Suit' })?.primary.src).toBe('/images/Tech-ThermalSuit.webp');
    expect(resolveEquipmentArt('nonexistent-id-xyz')).toBeNull();
    expect(resolveEquipmentArtForRecord(null)).toBeNull();
  });
});
