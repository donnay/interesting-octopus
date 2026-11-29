import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearCatalogOverlayCaches,
  getMergedCatalog,
  getAdminCatalogRecords,
  saveCatalogItemOverride,
  hideOrDeleteCatalogItem,
  restoreHiddenCatalogItem,
  revertCatalogItemToCanon,
  resetCatalogDomainToCanon,
  bulkImportCatalogItems
} from '../catalogOverlayService';
import { previewAdminJsonImport } from '../adminService';

describe('catalogOverlayService & Admin JSON Import Dry-Run', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearCatalogOverlayCaches();
  });

  it('merges custom additions, edits canonical stars/equipment, hides canon items, and reverts to canon', async () => {
    const baseStars = getMergedCatalog('stars');
    expect(baseStars.length).toBeGreaterThanOrEqual(55);

    // 1. Modify canonical Alpha Centauri notes
    await saveCatalogItemOverride('stars', {
      id: 'star-alpha-centauri',
      name: 'Alpha Centauri',
      quadrant: 'C27-2',
      quadrantLetter: 'C',
      x: -1.63,
      y: -1.37,
      z: -3.82,
      distFromSolLy: 4.373,
      spectralClass: 'G2 V, K0 V, M5 V',
      notes: 'Admin-updated Pelion Naval Shipyard'
    });

    // 2. Add net-new custom frontier star
    await saveCatalogItemOverride('stars', {
      id: 'star-nova-haven',
      name: 'Nova Haven',
      quadrant: 'D12-4',
      quadrantLetter: 'D',
      x: 14.2,
      y: -8.5,
      z: 21.0,
      distFromSolLy: 26.74
    });

    const afterAdd = getMergedCatalog('stars');
    expect(afterAdd.length).toBe(baseStars.length + 1);
    expect(afterAdd.find((s) => s.name === 'Alpha Centauri')?.notes).toBe(
      'Admin-updated Pelion Naval Shipyard'
    );
    expect(afterAdd.some((s) => s.name === 'Nova Haven')).toBe(true);

    // Verify Admin status tags
    const adminRows = getAdminCatalogRecords('stars');
    expect(adminRows.find((r) => r.id === 'star-alpha-centauri')?.status).toBe('modified');
    expect(adminRows.find((r) => r.id === 'star-nova-haven')?.status).toBe('custom');

    // 3. Hide canonical star & restore
    await hideOrDeleteCatalogItem('stars', 'star-alpha-centauri');
    expect(getMergedCatalog('stars').some((s) => s.name === 'Alpha Centauri')).toBe(false);
    await restoreHiddenCatalogItem('stars', 'star-alpha-centauri');
    expect(getMergedCatalog('stars').some((s) => s.name === 'Alpha Centauri')).toBe(true);

    // 4. Revert modified star to canon
    await revertCatalogItemToCanon('stars', 'star-alpha-centauri');
    expect(getMergedCatalog('stars').find((s) => s.name === 'Alpha Centauri')?.notes).not.toBe(
      'Admin-updated Pelion Naval Shipyard'
    );

    // 5. Reset entire domain
    await resetCatalogDomainToCanon('stars');
    expect(getMergedCatalog('stars').length).toBe(baseStars.length);
  });

  it('supports bulk JSON import in merge, skip_existing, and replace modes with accurate dry-run diff', async () => {
    const incomingPayload = {
      domain: 'life_events',
      items: [
        {
          id: 'heat_exposure',
          title: 'Heat Exposure (Admin Rebalanced)',
          shortLabel: 'Heat',
          citation: 'Table #2.10',
          description: 'Updated description'
        },
        {
          id: 'zero_g_drift',
          title: 'Zero-G Tether Drift Check',
          shortLabel: 'Zero-G Drift',
          citation: 'Chapter 2 • EVA Operations',
          description: 'Recover attitude control in microgravity.'
        }
      ]
    };

    const mergeDiff = previewAdminJsonImport(incomingPayload, { importMode: 'merge' });
    expect(mergeDiff.valid).toBe(true);
    expect(mergeDiff.totalCreates).toBe(1);
    expect(mergeDiff.totalUpdates).toBe(1);
    expect(mergeDiff.totalRemovals).toBe(0);

    const skipDiff = previewAdminJsonImport(incomingPayload, { importMode: 'skip_existing' });
    expect(skipDiff.totalCreates).toBe(1);
    expect(skipDiff.totalUpdates).toBe(0);
    expect(skipDiff.totalSkips).toBe(1);

    const replaceDiff = previewAdminJsonImport(incomingPayload, { importMode: 'replace' });
    expect(replaceDiff.totalRemovals).toBeGreaterThanOrEqual(5);

    const applied = await bulkImportCatalogItems('life_events', incomingPayload.items, 'merge');
    expect(applied.created).toBe(1);
    expect(applied.updated).toBe(1);
    expect(getMergedCatalog('life_events').some((e) => e.id === 'zero_g_drift')).toBe(true);
  });
});
