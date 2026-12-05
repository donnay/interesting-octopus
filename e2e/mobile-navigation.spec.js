import { test, expect } from '@playwright/test';

test.describe('Mobile Navigation Drawer & Submenus', () => {
  test('opens navigation drawer, expands submenus, and interacts cleanly on mobile', async ({ page, isMobile }) => {
    // Navigate to local engine root
    await page.goto('/machina/');

    // Wait for header to mount
    await expect(page.locator('.site-header')).toBeVisible();

    if (isMobile) {
      // 1. Hamburger button should be visible on mobile
      const hamburger = page.locator('#menu-open');
      await expect(hamburger).toBeVisible();

      // Drawer should not be visible before tap
      const drawer = page.locator('#main-navigation');
      await expect(drawer).not.toBeVisible();

      // 2. Tap hamburger to open drawer
      await hamburger.click();

      // Drawer should slide in and be visible
      await expect(drawer).toBeVisible();
      await expect(page.locator('body')).toHaveClass(/menu--opened/);

      // Verify .menu is display: block (vertically stacked, not horizontal flex)
      const menuDisplay = await drawer.locator('.menu').evaluate((el) => window.getComputedStyle(el).display);
      expect(menuDisplay).toBe('block');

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
      await expect(drawer).not.toBeVisible();
    } else {
      // On desktop, hamburger should be hidden and top nav should be visible in header
      const hamburger = page.locator('#menu-open');
      await expect(hamburger).not.toBeVisible();
      await expect(page.locator('#main-navigation')).toBeVisible();
    }
  });

  test('switches tabs in Caudex Machina and opens Floating Dice Tray in-place (#150)', async ({ page, isMobile }) => {
    await page.goto('/machina/');

    // Check that engine header or title renders
    await expect(page.locator('#root')).toBeVisible();

    // Clicking utility bar DICE toggle opens the non-modal floating tray in-place without leaving /machina/
    const diceUtilityBtn = page.locator('#utility-dice-tray-toggle');
    await expect(diceUtilityBtn).toBeVisible();
    await diceUtilityBtn.click();

    const floatingTray = page.locator('[data-testid="floating-dice-tray-dialog"]');
    await expect(floatingTray).toBeVisible();
    await expect(floatingTray.locator('h2:has-text("Dice Roll Tray")')).toBeVisible();
    await expect(page).toHaveURL(/.*\/machina\/$/);

    // Dismiss floating tray via Close button
    await floatingTray.getByRole('button', { name: 'Close Dice Roll tray' }).click();
    await expect(floatingTray).not.toBeVisible();

    if (!isMobile) {
      // Hover Caudex Machina menu and verify Dice Roller Tray link opens floating tray in-place
      const machinaMenu = page.locator('.site-navigation .menu-item:has-text("Caudex Machina")').first();
      await machinaMenu.hover();
      const diceLink = machinaMenu.locator('a:has-text("Dice Roller Tray")');
      await diceLink.click();
      await expect(floatingTray).toBeVisible();
    }
  });

  test('Floating Dice Roll Tray (#150) persists rolls across static rulebook and theEngine and supports ?popup=1', async ({ page }) => {
    // 1. Open on static rulebook page (/regulum/combat/index.html) via .machina-callout /machina/dice link
    await page.goto('/regulum/combat/index.html');
    const portalCalloutDiceLink = page.locator('.machina-callout a[href*="/machina/dice"]').first();
    await expect(portalCalloutDiceLink).toBeVisible();
    await portalCalloutDiceLink.click();

    // Should stay on /regulum/combat and open #portal-floating-dice-tray
    await expect(page).toHaveURL(/.*\/regulum\/combat/);
    const portalTray = page.locator('#portal-floating-dice-tray');
    await expect(portalTray).toBeVisible();

    // Configure roller identity, check label, and guaranteed PASS target %
    await page.fill('#portal-roller-name', 'Cmdr. Vaughn');
    await page.fill('#portal-check-label', 'Ambush Aim');
    await page.fill('#portal-target-pct', '100');
    await page.click('#portal-dice-exec-btn');

    await expect(portalTray.locator('[data-testid="latest-roll-banner"]')).toContainText('PASS');
    await expect(portalTray.locator('#portal-dice-log-list')).toContainText('Cmdr. Vaughn');
    await expect(portalTray.locator('#portal-dice-log-list')).toContainText('Ambush Aim');

    // Minimize to corner pill on rulebook page
    await page.click('#portal-dice-min-btn');
    await expect(page.locator('#portal-dice-minimized-pill')).toBeVisible();

    // 2. Navigate across to theEngine (/machina/) and verify roll log & minimized pill state persisted!
    await page.goto('/machina/');
    const enginePill = page.locator('[data-testid="dice-tray-minimized-pill"]');
    await expect(enginePill).toBeVisible();
    await expect(enginePill).toContainText('PASS');

    // Expand pill in theEngine and verify shared roll history entry is present
    await enginePill.locator('.genesis-dice-pill-expand').click();
    const engineTray = page.locator('[data-testid="floating-dice-tray-dialog"]');
    await expect(engineTray).toBeVisible();
    await expect(engineTray).toContainText('Cmdr. Vaughn');
    await expect(engineTray).toContainText('Ambush Aim');

    // 3. Verify dedicated chromeless pop-out window route (/machina/dice?popup=1)
    await page.goto('/machina/dice?popup=1');
    await expect(page.locator('text=GENESIS DICE TRAY • POP-OUT')).toBeVisible();
    await expect(page.locator('.site-header')).toHaveCount(0);
    await expect(page.locator('text=Ambush Aim').first()).toBeVisible();
  });

  test('deep links to specific routes in Caudex Machina directly via React Router', async ({ page }) => {
    // Test direct navigation to /machina/dice
    await page.goto('/machina/dice');
    await expect(page.locator('#root')).toBeVisible();
    await expect(page.locator('h2:has-text("GAME MASTER DICE TRAY")')).toBeVisible();

    // Test direct navigation to /machina/universe
    await page.goto('/machina/universe');
    await expect(page.locator('#root')).toBeVisible();
    await expect(page.locator('h1:has-text("THE UNIVERSE")')).toBeVisible();

    // Test backward compatibility with legacy hash route /machina/#vault
    await page.goto('/machina/#vault');
    await expect(page).toHaveURL(/.*\/machina\/vault/);
  });

  test('toggles light and dark theme cleanly with proper contrast', async ({ page }) => {
    await page.goto('/machina/');
    await expect(page.locator('#theme-toggle')).toBeVisible();

    // Check default dark theme
    const html = page.locator('html');
    await expect(html).toHaveClass(/theme-dark/);

    // Click theme toggle button in utility bar
    const toggleBtn = page.locator('#theme-toggle');
    await toggleBtn.click();

    // Verify light theme classes applied to html
    await expect(html).toHaveClass(/theme-light/);
    await expect(html).toHaveClass(/light/);

    // Verify main card or heading has dark high-contrast color in light mode
    const mainHeading = page.locator('h2', { hasText: 'CHARACTER GENERATOR' });
    await expect(mainHeading).toBeVisible();
    const headingColor = await mainHeading.evaluate((el) => window.getComputedStyle(el).color);
    // In light mode, heading color should be deep slate (#0f172a / rgb(15, 23, 42)), not white rgb(255, 255, 255)
    expect(headingColor).toBe('rgb(15, 23, 42)');

    // Toggle back to dark theme
    await toggleBtn.click();
    await expect(html).toHaveClass(/theme-dark/);
  });

  test('search input uses Lato font matching the lore site', async ({ page }) => {
    await page.goto('/machina/');
    const searchInput = page.locator('#search-input');
    await expect(searchInput).toBeVisible();

    const fontFamily = await searchInput.evaluate((el) => window.getComputedStyle(el).fontFamily);
    expect(fontFamily.toLowerCase()).toContain('lato');
  });

  test('shared site-chrome styling is applied on lore pages and engine pages', async ({ page }) => {
    // Lore portal page check
    await page.goto('/index.html');
    const loreHeader = page.locator('.site-header');
    await expect(loreHeader).toBeVisible();
    const loreBg = await loreHeader.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(loreBg).toBe('rgb(0, 0, 0)');

    const loreSearch = page.locator('#search-input');
    await expect(loreSearch).toBeVisible();
    const loreSearchFont = await loreSearch.evaluate((el) => window.getComputedStyle(el).fontFamily);
    expect(loreSearchFont.toLowerCase()).toContain('lato');

    // Engine app (/machina/) check
    await page.goto('/machina/');
    const engineHeader = page.locator('.site-header');
    await expect(engineHeader).toBeVisible();
    const engineBg = await engineHeader.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(engineBg).toBe('rgb(0, 0, 0)');

    const engineSearch = page.locator('#search-input');
    await expect(engineSearch).toBeVisible();
    const engineSearchFont = await engineSearch.evaluate((el) => window.getComputedStyle(el).fontFamily);
    expect(engineSearchFont.toLowerCase()).toContain('lato');

    // Footer check: verify both lore and engine use identical colophon classes and structure
    const loreFooterCols = await page.goto('/index.html').then(() => page.locator('#colophon .footer-nav-col').count());
    expect(loreFooterCols).toBe(5);

    // Verify logo height and utility bar on lore page
    const loreLogoHeight = await page.locator('.site-logo img').evaluate((el) => window.getComputedStyle(el).height);
    expect(loreLogoHeight).toBe('70px');

    const loreUtilityBg = await page.locator('.site-utility-bar').evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(loreUtilityBg).toBe('rgb(0, 0, 0)');

    // Verify no unrendered search-results box is visible
    const loreSearchResults = page.locator('#search-results');
    await expect(loreSearchResults).toBeHidden();

    await page.goto('/machina/');
    const engineFooter = page.locator('#colophon');
    await expect(engineFooter).toBeVisible();
    const engineFooterCols = await page.locator('#colophon .footer-nav-col').count();
    expect(engineFooterCols).toBe(5);

    // Verify logo height and utility bar on engine page
    const engineLogoHeight = await page.locator('.site-logo img').evaluate((el) => window.getComputedStyle(el).height);
    expect(engineLogoHeight).toBe('70px');

    const engineUtilityBg = await page.locator('.site-utility-bar').evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(engineUtilityBg).toBe('rgb(0, 0, 0)');

    // Verify footer headings and font parity match lore site
    const engineHeadings = await page.locator('#colophon .footer-nav-heading').allTextContents();
    expect(engineHeadings.map(h => h.trim())).toEqual([
      'Home',
      'Caudex Regulum',
      'Caudex Centia',
      'Caudex Universum',
      'Caudex Machina'
    ]);

    const engineHeadingFont = await page.locator('#colophon .footer-nav-heading a').first().evaluate((el) => window.getComputedStyle(el).fontFamily.toLowerCase());
    expect(engineHeadingFont).toContain('lato');

    const engineLinkFont = await page.locator('#colophon .footer-nav-list a').first().evaluate((el) => window.getComputedStyle(el).fontFamily.toLowerCase());
    expect(engineLinkFont).toContain('lato');
  });

  test('lore pages in dark mode have high contrast on body, cards, and text', async ({ page }) => {
    // Navigate to a documentation/lore page in Caudex Regulum
    await page.goto('/regulum/characters/index.html');

    const html = page.locator('html');
    // Ensure dark theme is active
    if (!await html.evaluate((el) => el.classList.contains('theme-dark'))) {
      const toggle = page.locator('#theme-toggle');
      if (await toggle.isVisible()) {
        await toggle.click();
      }
    }
    await expect(html).toHaveClass(/theme-dark/);

    // 1. Verify dark background of body
    const bodyBg = await page.locator('body').evaluate((el) => window.getComputedStyle(el).backgroundColor);
    // #0b0f19 -> rgb(11, 15, 25)
    expect(bodyBg).toBe('rgb(11, 15, 25)');

    // 2. Verify dark card surface of post-inside
    const postInside = page.locator('.post-inside').first();
    await expect(postInside).toBeVisible();
    const postBg = await postInside.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    // #111827 -> rgb(17, 24, 39)
    expect(postBg).toBe('rgb(17, 24, 39)');

    // 3. Verify text color of paragraphs inside post-content is light slate (#cbd5e1 -> rgb(203, 213, 225))
    const pWithText = page.locator('.post-content p', { hasText: 'character' }).first();
    await expect(pWithText).toBeVisible();
    const pColor = await pWithText.evaluate((el) => window.getComputedStyle(el).color);
    expect(pColor).toBe('rgb(203, 213, 225)');

    // 4. Verify heading color is crisp off-white (#f8fafc -> rgb(248, 250, 252) or #f1f5f9 -> rgb(241, 245, 249))
    const heading = page.locator('.post-title').first();
    await expect(heading).toBeVisible();
    const headingColor = await heading.evaluate((el) => window.getComputedStyle(el).color);
    expect(headingColor).toBe('rgb(248, 250, 252)');
  });

  test('homepage hero has two prominent quickstart callout buttons above the fold', async ({ page }) => {
    await page.goto('/');

    const heroSection = page.locator('#hero');
    await expect(heroSection).toBeVisible();

    const buttons = heroSection.locator('.block-buttons a.button');
    await expect(buttons).toHaveCount(2);

    const primaryBtn = buttons.nth(0);
    await expect(primaryBtn).toHaveText('Roll a Character');
    await expect(primaryBtn).toHaveAttribute('href', '/machina/generator');

    const secondaryBtn = buttons.nth(1);
    await expect(secondaryBtn).toHaveText('Play via AI / MCP');
    await expect(secondaryBtn).toHaveAttribute('href', '/regulum/about/mcp/');
    await expect(secondaryBtn).toHaveClass(/button-secondary/);

    const introLink = heroSection.locator('.hero-secondary-link a');
    await expect(introLink).toHaveAttribute('href', '/regulum/index.html');
  });

  test('discreet Admin Menu link in sub-footer is present and navigates to /machina/admin', async ({ page }) => {
    await page.goto('/index.html');
    const loreAdminLink = page.locator('#colophon .sub-footer a.admin-footer-link');
    await expect(loreAdminLink).toBeVisible();
    await expect(loreAdminLink).toHaveText('Admin Menu');
    await expect(loreAdminLink).toHaveAttribute('href', '/machina/admin');

    await page.goto('/machina/');
    const engineAdminLink = page.locator('#colophon .sub-footer a.admin-footer-link');
    await expect(engineAdminLink).toBeVisible();
    await expect(engineAdminLink).toHaveText('Admin Menu');
    await engineAdminLink.click();
    await expect(page).toHaveURL(/.*\/machina\/admin/);
    await expect(page.locator('h1:has-text("ADMINISTRATION CONSOLE")')).toBeVisible();
  });

  test('User Menu in utility bar opens and provides My Characters, My Teams, and AI Key Configuration', async ({ page }) => {
    await page.goto('/machina/');
    const userMenuBtn = page.locator('.user-menu-wrapper .utility-login-btn');
    await expect(userMenuBtn).toBeVisible();
    await userMenuBtn.click();

    const dropdown = page.locator('.user-menu-dropdown');
    await expect(dropdown).toBeVisible();
    await expect(dropdown.locator('text=My Characters')).toBeVisible();
    await expect(dropdown.locator('text=My Teams')).toBeVisible();
    await expect(dropdown.locator('text=AI Key Configuration')).toBeVisible();

    await dropdown.locator('text=AI Key Configuration').click();
    await expect(page).toHaveURL(/.*\/machina\/ai-key/);
  });

  test('Upper-right Admin Menu (#149) stays hidden for guests/non-admins and opens CRUD & JSON I/O sections for admins', async ({ page }) => {
    // 1. Unauthenticated visitor on static rulebook page -> Admin Menu hidden
    await page.goto('/index.html');
    await expect(page.locator('#portal-admin-menu-wrapper')).toBeHidden();

    // 2. Non-admin user in localStorage -> Admin Menu still hidden
    await page.evaluate(() => {
      localStorage.setItem(
        'genesis_auth_user',
        JSON.stringify({ uid: 'player-99', email: 'player@example.com', displayName: 'Player' })
      );
      window.dispatchEvent(new StorageEvent('storage', { key: 'genesis_auth_user' }));
    });
    await expect(page.locator('#portal-admin-menu-wrapper')).toBeHidden();

    // 2b. Unverified staff email in localStorage -> Admin Menu stays hidden
    await page.evaluate(() => {
      localStorage.setItem(
        'genesis_auth_user',
        JSON.stringify({ uid: 'unverified-1', email: 'spoof@theengine.com', displayName: 'Spoof', emailVerified: false })
      );
      window.dispatchEvent(new StorageEvent('storage', { key: 'genesis_auth_user' }));
    });
    await expect(page.locator('#portal-admin-menu-wrapper')).toBeHidden();

    // 3. Verified Administrator user -> Upper-right Admin Menu appears to the left of Dice / Theme / Login
    await page.evaluate(() => {
      localStorage.setItem(
        'genesis_auth_user',
        JSON.stringify({ uid: 'admin-1', email: 'kevindclarke@gmail.com', displayName: 'Kevin Clarke', emailVerified: true })
      );
      window.dispatchEvent(new StorageEvent('storage', { key: 'genesis_auth_user' }));
    });
    const portalAdminBtn = page.locator('#portal-admin-menu-btn');
    await expect(portalAdminBtn).toBeVisible();

    // Verify Admin Menu is positioned to the left of the Utility Login button
    const [adminBox, loginBox] = await Promise.all([
      portalAdminBtn.boundingBox(),
      page.locator('#portal-user-menu-btn').boundingBox()
    ]);
    expect(adminBox.x).toBeLessThan(loginBox.x);

    await portalAdminBtn.click();
    const portalAdminDropdown = page.locator('#portal-admin-menu-dropdown');
    await expect(portalAdminDropdown).toBeVisible();
    await expect(portalAdminDropdown.locator('a[href="/machina/admin?tab=equipment"]')).toBeVisible();
    await expect(portalAdminDropdown.locator('a[href="/machina/admin?tab=io"]')).toBeVisible();
  });

  test('Regulum portal loads versioned site-chrome.css before main.css without @import and sizes callout SVGs', async ({ page }) => {
    await page.goto('/regulum/');

    const stylesheetHrefs = await page.locator('link[rel="stylesheet"]').evaluateAll((links) =>
      links.map((el) => el.getAttribute('href') || '')
    );
    const chromeIdx = stylesheetHrefs.findIndex((href) => /^\/css\/site-chrome\.css\?v=[0-9a-f]{8}$/.test(href));
    const mainIdx = stylesheetHrefs.findIndex((href) => /^\/css\/main\.css\?v=[0-9a-f]{8}$/.test(href));
    expect(chromeIdx).toBeGreaterThanOrEqual(0);
    expect(mainIdx).toBeGreaterThan(chromeIdx);

    const icon = page.locator('.machina-callout-icon').first();
    await expect(icon).toHaveAttribute('width', '18');
    await expect(icon).toHaveAttribute('height', '18');
    const iconBox = await icon.boundingBox();
    expect(iconBox).not.toBeNull();
    expect(iconBox.width).toBeGreaterThanOrEqual(16);
    expect(iconBox.width).toBeLessThanOrEqual(24);
    expect(iconBox.height).toBeGreaterThanOrEqual(16);
    expect(iconBox.height).toBeLessThanOrEqual(24);

    const calloutBg = await page.locator('.machina-callout').first().evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(calloutBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(calloutBg).not.toBe('rgb(255, 255, 255)');

    const calloutBtnBg = await page.locator('.machina-callout-btn').first().evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(calloutBtnBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(calloutBtnBg).not.toBe('rgb(255, 255, 255)');

    const printBarDisplay = await page.locator('.canon-print-bar').first().evaluate((el) => window.getComputedStyle(el).display);
    expect(['inline-flex', 'flex']).toContain(printBarDisplay);
  });

  test('3-ring binder Previous / Next Page navigation walks across Caudex books and hides on homepage & print', async ({ page }) => {
    // 1. First binder page (/regulum/): Page 1 of 67, Next only
    await page.goto('/regulum/');
    const pager = page.locator('nav.binder-pager');
    await expect(pager).toHaveCount(1);
    await expect(pager).toContainText('Page 1 of 67');
    await expect(pager.locator('.binder-pager-prev')).toHaveCount(0);
    await expect(pager.locator('.binder-pager-next')).toHaveAttribute('href', '/regulum/about/index.html');

    // Navigate sequentially without touching the menu
    await pager.locator('.binder-pager-next').click();
    await expect(page).toHaveURL(/\/regulum\/about/);
    await expect(pager).toContainText('Page 2 of 67');
    await expect(pager.locator('.binder-pager-prev')).toHaveAttribute('href', '/regulum/index.html');
    await expect(pager.locator('.binder-pager-next')).toHaveAttribute('href', '/regulum/about/foreword/index.html');

    // Print media hides binder pager
    await page.emulateMedia({ media: 'print' });
    await expect(pager).not.toBeVisible();
    await page.emulateMedia({ media: 'screen' });

    // 2. Cross-book transition from Caudex Regulum end -> Caudex Centia start
    await page.goto('/regulum/adventures/sednarendezvous/index.html');
    await expect(pager).toHaveCount(1);
    await expect(pager.locator('.binder-pager-next')).toContainText('Caudex Centia');
    await expect(pager.locator('.binder-pager-next')).toHaveAttribute('href', '/centia/index.html');

    // 3. Standalone base.njk binder pages render exactly 1 pager
    await page.goto('/centia/player-races/index.html');
    await expect(pager).toHaveCount(1);
    await expect(pager.locator('.binder-pager-prev')).toHaveAttribute('href', '/centia/races/index.html');
    await expect(pager.locator('.binder-pager-next')).toHaveAttribute('href', '/centia/non-player-races/index.html');

    await page.goto('/universum/risingsun/index.html');
    await expect(pager).toHaveCount(1);
    await expect(pager).toContainText('Page 67 of 67');
    await expect(pager.locator('.binder-pager-prev')).toHaveAttribute('href', '/universum/betweentherocks/index.html');
    await expect(pager.locator('.binder-pager-next')).toHaveCount(0);

    // 4. Homepage omits binder pager
    await page.goto('/index.html');
    await expect(page.locator('nav.binder-pager')).toHaveCount(0);
  });

  test('mobile viewports (320px) wrap long headers, code tokens, and cards without extending off-screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 667 });
    const routes = [
      '/centia/technology/communications/',
      '/regulum/about/mcp/',
      '/machina/mcp',
      '/machina/combat',
      '/machina/universe',
      '/machina/character/vaughn-marie-pendleton'
    ];

    for (const route of routes) {
      await page.goto(route);
      if (route.startsWith('/machina')) {
        await page.waitForTimeout(400);
      }

      const overflowing = await page.evaluate(() => {
        const vw = window.innerWidth;
        const hits = [];
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
          if (el.closest('#main-navigation') || el.classList.contains('screen-reader-text') || el.classList.contains('sr-only')) continue;
          if (cs.position === 'absolute' && cs.pointerEvents === 'none') continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;

          let insideScroll = false;
          let p = el.parentElement;
          while (p && p !== document.documentElement) {
            const pcs = getComputedStyle(p);
            if ((pcs.overflowX === 'auto' || pcs.overflowX === 'scroll') && p.getBoundingClientRect().right <= vw + 2) {
              insideScroll = true;
              break;
            }
            p = p.parentElement;
          }
          if (insideScroll) continue;

          if (rect.right > vw + 2 || rect.left < -2) {
            hits.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}(R:${Math.round(rect.right)}>${vw})`);
          }
        }
        return hits;
      });

      expect(overflowing, `Route ${route} overflowed 320px viewport`).toEqual([]);
    }
  });
});
