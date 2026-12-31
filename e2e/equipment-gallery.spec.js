import { test, expect } from '@playwright/test';

test.describe('Illustrated Equipment Compendium (/centia/technology/gallery/)', () => {
  test('filters every category accurately and toggles 1988 Canon Art Only vs 2239 Plates Only', async ({ page }) => {
    await page.goto('/centia/technology/gallery/');

    const countEl = page.locator('[data-equip-count]');
    const catSelect = page.locator('[data-equip-category]');
    const tableSelect = page.locator('[data-equip-table]');
    const gridCards = page.locator('[data-equip-grid] .equip-card');

    await expect(countEl).toContainText('of 572 items (33 with 1988 Canon art)');

    // 1. Transportation & Vehicles must show Land/Air/Sea Vehicles (Tables 10.16–10.18), NEVER Ammo (10.12)
    await catSelect.selectOption('transportation');
    await expect(countEl).toContainText('of 45 items');
    const transportTables = await tableSelect.locator('option').allTextContents();
    expect(transportTables).toEqual([
      'All Tables',
      'Table #10.16 — Land Vehicles',
      'Table #10.17 — Air Vehicles',
      'Table #10.18 — Sea Vehicles'
    ]);
    const transportText = await page.locator('[data-equip-grid]').innerText();
    expect(transportText).not.toContain('#10.12');
    expect(transportText).toContain('#10.16');

    // 2. Weapons & Ammo must include Table #10.12 Ammunition (139 items total)
    await catSelect.selectOption('weapons');
    await expect(countEl).toContainText('of 139 items');
    const weaponTables = await tableSelect.locator('option').allTextContents();
    expect(weaponTables.some((t) => t.includes('10.12'))).toBe(true);

    // 3. Starships & Aerospace must show 21 items from Tables 10.19–10.21
    await catSelect.selectOption('starships');
    await expect(countEl).toContainText('of 21 items');
    const starshipTables = await tableSelect.locator('option').allTextContents();
    expect(starshipTables).toEqual([
      'All Tables',
      'Table #10.19 — Aero-spacecraft',
      'Table #10.20 — Spacecraft',
      'Table #10.21 — Deltawarp Units'
    ]);

    // Reset to All Categories
    await catSelect.selectOption('all');
    await expect(countEl).toContainText('of 572 items');

    // 4. Toggle: 1988 Canon Art Only -> 33 cards, all rendered as 1988_canon
    await page.locator('[data-equip-prov="canon"]').click();
    await expect(countEl).toContainText('Showing 33 of 33 original 1988 Canon archival illustrations');
    await expect(gridCards).toHaveCount(33);
    await expect(page.locator('[data-equip-grid] .equip-card[data-equip-provenance="year_2239_plate"]')).toHaveCount(0);

    // 5. Toggle: 2239 Plates Only -> 572 items, every visible card rendered as year_2239_plate (even items with Canon art)
    await page.locator('[data-equip-prov="plate"]').click();
    await expect(countEl).toContainText('of 572 Year 2239 technical plates');
    await expect(page.locator('[data-equip-grid] .equip-card[data-equip-provenance="1988_canon"]')).toHaveCount(0);
    await expect(page.locator('[data-equip-grid] .equip-card[data-equip-provenance="year_2239_plate"]').first()).toBeVisible();

    // Clicking the first card (which has both Canon + Plate) in 2239 Plates Only mode opens the lightbox on Year 2239 Plate
    await gridCards.first().locator('.equip-card-trigger').click();
    const lightbox = page.locator('#genesis-equip-lightbox');
    await expect(lightbox).toBeVisible();
    await expect(lightbox.locator('.equip-lightbox-tab[data-mode="year_2239_plate"]')).toHaveAttribute('aria-selected', 'true');
  });
});
