import { test, expect } from '@playwright/test';

test.describe('Rulebook Polish: <pre> Blocks, Formula Cards, Type I/II Procedures & Responsive Tables (#159, #164, #165)', () => {
  test('combat-example <pre> blocks have compact vertical rhythm, keyboard scroll regions, and no viewport overflow', async ({ page }) => {
    await page.goto('/regulum/combat/combat-example/');
    const preBlocks = page.locator('.post-content pre');
    await expect(preBlocks.first()).toBeVisible();
    expect(await preBlocks.count()).toBeGreaterThanOrEqual(7);

    const firstPreMetrics = await preBlocks.first().evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        marginTop: parseFloat(style.marginTop),
        marginBottom: parseFloat(style.marginBottom),
        tabIndex: el.getAttribute('tabindex'),
        role: el.getAttribute('role'),
        docOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      };
    });

    expect(firstPreMetrics.marginTop).toBeLessThan(24);
    expect(firstPreMetrics.marginBottom).toBeLessThan(24);
    expect(firstPreMetrics.tabIndex).toBe('0');
    expect(firstPreMetrics.role).toBe('region');
    expect(firstPreMetrics.docOverflow).toBe(true);
  });

  test('char-gen-example formula cards and responsive tables render cleanly in Light and Dark modes', async ({ page }) => {
    await page.goto('/regulum/characters/char-gen-example/');

    // Force Light Mode and check .formula-card contrast (light background, dark text)
    await page.evaluate(() => {
      document.documentElement.classList.remove('theme-dark', 'dark');
      document.documentElement.classList.add('theme-light');
    });

    const formulaLight = await page.locator('.formula-card').first().evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { bg: style.backgroundColor, color: style.color };
    });
    expect(formulaLight.bg).toBe('rgb(248, 250, 252)');
    expect(formulaLight.color).toBe('rgb(15, 23, 42)');

    // Force Dark Mode and check .formula-card contrast (dark background, light text)
    await page.evaluate(() => {
      document.documentElement.classList.remove('theme-light');
      document.documentElement.classList.add('theme-dark');
    });

    const formulaDark = await page.locator('.formula-card').first().evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { color: style.color };
    });
    expect(formulaDark.color).toBe('rgb(248, 250, 252)');

    // Check accessible responsive tables & repaired headers/typos
    const tables = page.locator('.post-content .responsive-table[role="region"][tabindex="0"]');
    expect(await tables.count()).toBe(5);
    await expect(page.locator('th:has-text("Skill Category")')).toBeVisible();
    await expect(page.locator('td:has-text("Galactic Pidgin")')).toBeVisible();
  });

  test('character-generation uses upper-Roman Type I & II procedures and links Table #1.16', async ({ page }) => {
    await page.goto('/regulum/characters/character-generation/');

    const romanLists = page.locator('ol.procedure-list-roman');
    expect(await romanLists.count()).toBe(4);
    const listStyle = await romanLists.first().evaluate((el) => window.getComputedStyle(el).listStyleType);
    expect(listStyle).toBe('upper-roman');

    const table16Link = page.locator('a[href*="#16_occupation_prerequisites"]');
    await expect(table16Link).toBeVisible();

    await page.goto('/regulum/characters/char-gen-tables/#16_occupation_prerequisites');
    await expect(page.locator('[id="16_occupation_prerequisites"]')).toContainText('Table #1.16 - Occupation Prerequisite Skills');
  });

  test('star-travel Astro-navigation rules and 55-system 3D Star Catalog filter & sort cleanly (#160)', async ({ page }) => {
    await page.goto('/regulum/character-life/star-travel/');
    await expect(page.locator('#astro-navigation')).toContainText('Astro-Navigation Rules & Mechanics');
    await expect(page.locator('#astrogation-modifiers')).toBeVisible();
    await expect(page.locator('.post-content')).toContainText('8.9 hours');

    await page.goto('/centia/star-systems/catalog/');
    const rows = page.locator('#master-star-catalog-table tbody tr');
    expect(await rows.count()).toBe(55);

    // Filter by search query
    await page.fill('#star-catalog-query', 'Awmonee');
    await expect(page.locator('#star-catalog-visible-count')).toContainText('Showing 1 of 55');

    // Reset search and sort by System ascending/descending
    await page.fill('#star-catalog-query', '');
    await expect(page.locator('#star-catalog-visible-count')).toContainText('Showing 55 of 55');
    const systemSortBtn = page.locator('#master-star-catalog-table thead th').first().locator('button');
    await systemSortBtn.click();
    await expect(page.locator('#master-star-catalog-table thead th').first()).toHaveAttribute('aria-sort', 'ascending');
  });
});
