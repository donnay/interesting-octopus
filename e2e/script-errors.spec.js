import { test, expect } from '@playwright/test';

const PORTAL_ROUTES = [
  '/',
  '/regulum/',
  '/centia/technology/equipment-tables/',
  '/centia/technology/gallery/',
  '/contact/',
  '/regulum/about/mcp/',
  '/play/',
  '/uplink/'
];

const ENGINE_ROUTES = [
  '/machina/',
  '/machina/generator',
  '/machina/shop',
  '/machina/combat',
  '/machina/universe',
  '/machina/teams',
  '/machina/flight',
  '/machina/dice'
];

function isIgnoredExternalError(text) {
  if (
    /fonts\.googleapis\.com|fonts\.gstatic\.com|googletagmanager\.com|clarity\.ms/i.test(text) &&
    /net::ERR_|Failed to load resource/i.test(text)
  ) {
    return true;
  }
  // WebKit/Safari reports aborted cross-origin Firestore long-polling Listen/channel XHRs
  // on rapid route navigation as "due to access control checks." or transient code=unavailable
  // (not a JS crash, permission error, or Firestore b815/b7de assertion)
  if (/firestore\.googleapis\.com\/google\.firestore\.v1\.Firestore\/Listen\/channel/i.test(text) && /access control checks/i.test(text)) {
    return true;
  }
  if (/@firebase\/firestore/i.test(text) && /Could not reach Cloud Firestore backend/i.test(text) && /code=unavailable/i.test(text)) {
    return true;
  }
  return false;
}

function attachErrorCollectors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => {
    const text = err?.message || String(err);
    if (isIgnoredExternalError(text)) return;
    pageErrors.push(text);
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text() || '';
    if (isIgnoredExternalError(text)) return;
    consoleErrors.push(text);
  });
  return { pageErrors, consoleErrors };
}

test.describe('Zero Runtime Script Errors Gate (#217)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'genesis_machina_tutorial_v1',
        JSON.stringify({ hasSeenWelcome: true, jitEnabled: false, seenTools: [] })
      );
    });
  });

  test('portal pages load with zero pageerror and zero unexpected console.error', async ({ page }) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    for (const route of PORTAL_ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);
    }
    expect(pageErrors, `Portal pageerrors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Portal console.errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('theEngine routes load with zero pageerror and zero unexpected console.error', async ({ page }) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    for (const route of ENGINE_ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(450);
    }
    expect(pageErrors, `theEngine pageerrors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `theEngine console.errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('handles malformed URL hash, missing TOC anchors, and scroll cleanly', async ({ page }) => {
    const { pageErrors, consoleErrors } = attachErrorCollectors(page);
    await page.goto('/regulum/#%E0%A4%A', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const toc = document.getElementById('page-nav-link-container');
      if (toc) {
        const badLink = document.createElement('a');
        badLink.href = '#%E0%A4%A';
        badLink.textContent = 'Broken Anchor';
        toc.appendChild(badLink);
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await page.waitForTimeout(250);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('handles search-index 404 without throwing syntax or runtime errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));
    await page.route('**/search-index.json', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'text/html',
        body: '<html><body>Not Found</body></html>'
      })
    );
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const searchInput = page.locator('#search-input');
    if (await searchInput.count()) {
      await searchInput.fill('human');
      await page.waitForTimeout(300);
    }
    expect(pageErrors).toEqual([]);
  });

  test('contact page renders friendly inline fallback when Firebase CDN is blocked', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));
    await page.route('https://www.gstatic.com/**', (route) => route.abort());
    await page.goto('/contact/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#contact-status')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('concurrent multi-tab /machina/ and Dice Tray pop-out produce zero script errors', async ({ context }) => {
    const page1 = await context.newPage();
    const page2 = await context.newPage();
    const errors1 = attachErrorCollectors(page1);
    const errors2 = attachErrorCollectors(page2);

    await Promise.all([
      page1.goto('/machina/generator', { waitUntil: 'domcontentloaded' }),
      page2.goto('/machina/dice?popup=1', { waitUntil: 'domcontentloaded' })
    ]);
    await page1.waitForTimeout(600);
    await page2.waitForTimeout(600);

    expect(errors1.pageErrors).toEqual([]);
    expect(errors2.pageErrors).toEqual([]);
    expect(errors1.consoleErrors).toEqual([]);
    expect(errors2.consoleErrors).toEqual([]);

    await page2.close();
    await page1.close();
  });
});
