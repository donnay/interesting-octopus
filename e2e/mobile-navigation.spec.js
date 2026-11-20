import { test, expect } from '@playwright/test';

test.describe('Mobile Navigation Drawer & Submenus', () => {
  test('opens navigation drawer, expands submenus, and interacts cleanly on mobile', async ({ page, isMobile }) => {
    // Navigate to local engine root
    await page.goto('/');

    // Wait for header to mount
    await expect(page.locator('.site-header')).toBeVisible();

    if (isMobile) {
      // 1. Hamburger button should be visible on mobile
      const hamburger = page.locator('#menu-open');
      await expect(hamburger).toBeVisible();

      // Drawer should not be visible before tap
      const drawer = page.locator('#main-navigation');
      await expect(drawer).not.toBeInViewport();

      // 2. Tap hamburger to open drawer
      await hamburger.click();

      // Drawer should slide in and be visible in viewport
      await expect(drawer).toBeInViewport();
      await expect(page.locator('body')).toHaveClass(/menu--opened/);

      // 3. Verify top-level navigation links exist and are visible
      const regulumItem = page.locator('.menu-item:has-text("Caudex Regulum")').first();
      await expect(regulumItem).toBeVisible();

      // Submenu should be closed initially
      const regulumSubmenu = regulumItem.locator('.submenu');
      await expect(regulumSubmenu).not.toBeVisible();

      // 4. Tap the submenu toggle chevron to expand
      const regulumToggle = regulumItem.locator('.submenu-toggle');
      await expect(regulumToggle).toBeVisible();
      await regulumToggle.click();

      // Submenu should now be expanded and visible
      await expect(regulumSubmenu).toBeVisible();

      // Verify submenu items are visible and readable
      const introLink = regulumSubmenu.locator('a:has-text("Introduction")');
      await expect(introLink).toBeVisible();

      // Verify Caudex Machina tools submenu is present
      const machinaItem = page.locator('.menu-item:has-text("Caudex Machina")').first();
      await expect(machinaItem).toBeVisible();

      const machinaToggle = machinaItem.locator('.submenu-toggle');
      await machinaToggle.click();

      const machinaSubmenu = machinaItem.locator('.submenu');
      await expect(machinaSubmenu).toBeVisible();
      await expect(machinaSubmenu.locator('text=Character Generator')).toBeVisible();

      // 5. Test Close button closes drawer
      const closeBtn = page.locator('#menu-close');
      await expect(closeBtn).toBeVisible();
      await closeBtn.click();

      await expect(page.locator('body')).not.toHaveClass(/menu--opened/);
      await expect(drawer).not.toBeInViewport();
    } else {
      // On desktop, hamburger should be hidden and top nav should be visible in header
      const hamburger = page.locator('#menu-open');
      await expect(hamburger).not.toBeVisible();
      await expect(page.locator('#main-navigation')).toBeVisible();
    }
  });

  test('switches tabs in Caudex Machina correctly', async ({ page }) => {
    await page.goto('/');

    // Check that engine header or title renders
    await expect(page.locator('#root')).toBeVisible();

    // Check dice roller button or tab works
    const diceTab = page.locator('button:has-text("Dice Roller Tray"), a:has-text("Dice Roller Tray"), button:has-text("Dice Roller")').first();
    if (await diceTab.isVisible()) {
      await diceTab.click();
      await expect(page.locator('text=Dice Tray').or(page.locator('text=Roll'))).toBeVisible();
    }
  });
});
