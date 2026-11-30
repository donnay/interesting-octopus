const { test, expect } = require('@playwright/test');

test.describe('Universe Personalities & Story Cross-Links (#168–#171)', () => {
  test('renders canonical personalities in /machina/universe and navigates to interactive character dossiers', async ({ page }) => {
    await page.goto('/machina/universe');

    await expect(page.getByRole('heading', { name: 'THE UNIVERSE' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Vaughn Marie Pendleton', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Kão Pueblo', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Rikky Jack', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'High Chaendler Barene', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Phillip Trent', exact: true })).toBeVisible();

    // Search via legacy/alias spelling ("Marcher" -> Mr. Harcher)
    const searchInput = page.locator('#universe-search-input');
    await searchInput.fill('Marcher');
    await expect(page.getByRole('link', { name: 'Mr. Harcher', exact: true })).toBeVisible();

    // Clear and open Phillip Trent's standalone dossier
    await searchInput.fill('');
    await page.getByRole('link', { name: 'Phillip Trent', exact: true }).click();

    await expect(page).toHaveURL(/\/machina\/character\/phillip-trent/);
    await expect(page.getByRole('heading', { name: 'Phillip Trent' })).toBeVisible();
    await expect(page.getByText('Canonical Story & Caudex Appearances')).toBeVisible();
    await expect(page.getByAltText(/Council for Clandestine Operations on Planets official emblem/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /The Rising Sun/i }).first()).toBeVisible();
  });

  test('displays all 10 official PSF branch SVG and PNG seals on Politics & Military (#176)', async ({ page }) => {
    await page.goto('/centia/politics/index.html');
    await expect(
      page.getByRole('heading', { name: /Official PSF Branch Seals & Tactical Patches/i })
    ).toBeVisible();
    await expect(page.locator('.psf-patch-card')).toHaveCount(10);
    await expect(page.locator('img[src="/images/patches/igal-seal.svg"]').first()).toBeVisible();
    await expect(page.locator('img[src="/images/patches/ccop-patch.svg"]').first()).toBeVisible();
    await expect(page.locator('a[href="/images/patches/igal-seal.png"]')).toBeVisible();
  });

  test('displays all 10 occupation, guild, and faction logos on Occupations (#175)', async ({ page }) => {
    await page.goto('/regulum/characters/occupations/index.html');
    await expect(
      page.getByRole('heading', { name: /Occupations, Guilds & Factions Heraldry/i })
    ).toBeVisible();
    await expect(page.locator('.psf-patch-card')).toHaveCount(10);
    await expect(page.locator('img[src="/images/occupations/stevin-guild.svg"]').first()).toBeVisible();
    await expect(page.locator('img[src="/images/occupations/jjaro-guild.svg"]').first()).toBeVisible();
    await expect(page.locator('img[src="/images/occupations/chchen-wbow-guild.svg"]').first()).toBeVisible();
    await expect(page.locator('img[src="/images/occupations/uel-league.svg"]').first()).toBeVisible();
    await expect(page.locator('img[src="/images/occupations/bounty-hunters.svg"]').first()).toBeVisible();
    await expect(page.locator('a[href="/images/occupations/stevin-guild.png"]')).toBeVisible();
  });

  test('cross-links Caudex Universum stories directly to Universe character sheets', async ({ page }) => {
    await page.goto('/universum/betweentherocks/index.html');
    await expect(page.getByRole('heading', { name: /Dramatis Personae/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mr. Kielan' })).toHaveAttribute(
      'href',
      '/machina/character/mr-kielan'
    );
    await expect(page.getByRole('link', { name: 'Mr. Raoklan' })).toHaveAttribute(
      'href',
      '/machina/character/mr-raoklan'
    );

    await page.goto('/universum/hellofawaytodie/index.html');
    const firstTechLink = page.getByRole('link', {
      name: 'The First Tech (Delta-Warp Specialist)'
    });
    await expect(firstTechLink).toBeVisible();
    await firstTechLink.click();

    await expect(page).toHaveURL(/\/machina\/character\/first-tech-drive-specialist/);
    await expect(
      page.getByRole('heading', { name: 'The First Tech (Delta-Warp Specialist)' })
    ).toBeVisible();
  });
});
