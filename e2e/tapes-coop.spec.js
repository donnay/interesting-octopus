import { test, expect } from '@playwright/test';

/**
 * Helper: creates an isolated Playwright BrowserContext representing a unique
 * anonymous player (separate localStorage, sessionStorage, IndexedDB, cookies,
 * and unique Bearer token) with SSE real-time Co-op sync enabled.
 */
async function createIsolatedPlayerContext(browser, playerUid) {
  const context = await browser.newContext();
  await context.addInitScript((uid) => {
    window.__GENESIS_TAPE_E2E__ = {
      token: `e2e-anon-${uid}`,
      sseStream: true
    };
  }, playerUid);
  const page = await context.newPage();
  return { context, page };
}

async function resetE2eServer(request) {
  const res = await request.post('/__e2e__/reset');
  expect(res.ok()).toBe(true);
}

async function getE2eMetrics(request) {
  const res = await request.get('/__e2e__/metrics');
  expect(res.ok()).toBe(true);
  return res.json();
}

async function extractShipCode(page) {
  const codeBtn = page.getByTestId('ship-join-code');
  await expect(codeBtn).toBeVisible({ timeout: 15000 });
  const text = (await codeBtn.textContent()) || '';
  const match = text.match(/CO-OP:\s*([A-Z0-9]{4})/);
  expect(match, `Expected 4-character ship code in "${text}"`).not.toBeNull();
  return match[1];
}

test.describe('Digital Tapes CRT Console — Solo & 4-Player Anonymous Co-op E2E (#200)', () => {
  test.beforeEach(async ({ request }) => {
    await resetE2eServer(request);
  });

  test('1. Anonymous Solo Mode (Act I Free, No Login) & 1:100sd resolution', async ({ browser }) => {
    const { context, page } = await createIsolatedPlayerContext(browser, 'solo_p1');
    try {
      await page.goto('/tapes/tape-01');
      await expect(page.getByTestId('digital-tape-console')).toBeVisible();
      await expect(page.getByTestId('mother-readout-screen')).toBeVisible();
      await expect(page.getByTestId('o2-meter')).toContainText('24/24');

      // Execute first Act I tactical action (Fenbin decrypt SOS)
      const firstAction = page.getByTestId('tactical-btn-act1_decrypt_sos');
      await expect(firstAction).toBeVisible();
      await firstAction.click();

      // Verify MOTHER narration + O2 decrement (-1 on PASS -> 23/24, -2 on FAIL fail-forward -> 22/24) + MathAudit pill
      await expect(page.getByTestId('o2-meter')).toContainText(/(23|22)\/24/, { timeout: 10000 });
      await expect(page.getByTestId('mother-readout-screen')).toContainText('MOTHER relays clack');
      await expect(page.getByRole('button', { name: /MathAudit/i }).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('2–4 & 6. Host 4-Letter Code, Full 4-Player Co-op Sync, 5th Player Cap, & Guest Reload Resilience', async ({
    browser,
    request
  }) => {
    const p1 = await createIsolatedPlayerContext(browser, 'coop_host');
    const p2 = await createIsolatedPlayerContext(browser, 'coop_guest1');
    const p3 = await createIsolatedPlayerContext(browser, 'coop_guest2');
    const p4 = await createIsolatedPlayerContext(browser, 'coop_guest3');
    const p5 = await createIsolatedPlayerContext(browser, 'coop_guest5_overflow');

    try {
      // --- Scenario 2: Host creates Co-op session & gets 4-letter ship code ---
      await p1.page.goto('/tapes/tape-01');
      const shipCode = await extractShipCode(p1.page);
      expect(shipCode).toMatch(/^[A-Z0-9]{4}$/);

      // --- Scenario 3: 3 additional isolated players join & pick distinct roles ---
      const joins = [
        { player: p2, slot: 'eebek', callsign: 'ENG-TWO' },
        { player: p3, slot: 'fenbin', callsign: 'SCOUT-THREE' },
        { player: p4, slot: 'human', callsign: 'PILOT-FOUR' }
      ];

      for (const { player, slot, callsign } of joins) {
        await player.page.goto(`/tapes/tape-01?join=${shipCode}`);
        await expect(player.page.getByTestId('crew-picker-modal')).toBeVisible({ timeout: 15000 });
        await player.page.getByTestId('crew-picker-callsign').fill(callsign);
        await player.page.getByTestId(`crew-pick-${slot}`).click();
        await player.page.getByRole('button', { name: /BOARD AS/i }).click();
        await expect(player.page.getByTestId('crew-picker-modal')).toBeHidden({ timeout: 10000 });
        await expect(player.page.getByTestId('ship-join-code')).toContainText(shipCode);
      }

      // Real-time sync check: Host executes a turn; all 3 guests receive identical decremented O2 & narration live via SSE
      await p1.page.getByTestId('tactical-btn-act1_decrypt_sos').click();
      await expect(p1.page.getByTestId('mission-briefing-card')).toHaveAttribute('data-collapsed', 'true');
      await expect(p1.page.getByTestId('o2-meter')).toContainText(/(23|22)\/24/, { timeout: 10000 });
      const syncedO2 = ((await p1.page.getByTestId('o2-meter').textContent()) || '').trim();

      for (const { player } of joins) {
        await expect(player.page.getByTestId('o2-meter')).toContainText(syncedO2, { timeout: 10000 });
        await expect(player.page.getByTestId('mother-readout-screen')).toContainText('MOTHER relays clack');
        // Briefing stays open for crewmates until their own first action (1C)
        await expect(player.page.getByTestId('mission-briefing-card')).toHaveAttribute('data-collapsed', 'false');
      }

      // --- Scenario 4: 5th player is blocked (room full) without evicting existing players ---
      await p5.page.goto(`/tapes/tape-01?join=${shipCode}`);
      await expect(p5.page.getByTestId('crew-picker-modal')).toBeVisible({ timeout: 15000 });
      for (const slot of ['krane', 'eebek', 'fenbin', 'human']) {
        await expect(p5.page.getByTestId(`crew-pick-${slot}`)).toBeDisabled();
      }
      // Also verify backend 409 rejection if 5th player calls /api/tape/join directly
      const overflowRes = await request.post('/api/tape/join', {
        headers: { Authorization: 'Bearer e2e-anon-coop_guest5_overflow' },
        data: { shipJoinCode: shipCode, displayName: 'INTRUDER' }
      });
      expect(overflowRes.status()).toBe(409);
      const overflowJson = await overflowRes.json();
      expect(overflowJson.error).toMatch(/already claimed/i);

      // --- Scenario 6: Guest 1 reloads mid-session and reconnects cleanly without duplicating slot ---
      await p2.page.reload();
      await expect(p2.page.getByTestId('digital-tape-console')).toBeVisible({ timeout: 15000 });
      await expect(p2.page.getByTestId('ship-join-code')).toContainText(shipCode);
      await expect(p2.page.getByTestId('o2-meter')).toContainText(syncedO2);
      // Crew picker should NOT re-open since Guest 1 already owns their slot
      await expect(p2.page.getByTestId('crew-picker-modal')).toBeHidden();

      // Hygiene check: still only 1 active session in the store (no stray solo session created on reload!)
      const metrics = await getE2eMetrics(request);
      expect(metrics.activeSessionsCount).toBe(1);
      expect(metrics.uniqueAnonymousAuthCount).toBe(5);
      // No runaway polling loops: total API calls for a full 4-player + 5th-reject + reload flow stays tight (<25)
      expect(metrics.totalApiCalls).toBeLessThan(25);
    } finally {
      await Promise.all([
        p1.context.close(),
        p2.context.close(),
        p3.context.close(),
        p4.context.close(),
        p5.context.close()
      ]);
    }
  });

  test('5. Invalid / Non-Existent 4-Letter Code shows clean error without crashing UI', async ({ browser }) => {
    const { context, page } = await createIsolatedPlayerContext(browser, 'invalid_code_p1');
    try {
      await page.goto('/tapes/tape-01?join=ZZZZ');
      await expect(page.getByTestId('digital-tape-console')).toBeVisible({ timeout: 15000 });
      await expect(page.getByText(/Ship code "ZZZZ" not found or expired/i)).toBeVisible({ timeout: 10000 });
    } finally {
      await context.close();
    }
  });

  test('7. Tape 02 Side B Gate protects paid content & Function-call hygiene check', async ({ browser, request }) => {
    const { context, page } = await createIsolatedPlayerContext(browser, 'sideb_gate_p1');
    try {
      await page.goto('/tapes/tape-02');
      await expect(page.getByTestId('digital-tape-console')).toBeVisible({ timeout: 15000 });

      // Play Tape 02 Act I turns until Side A cliffhanger triggers Side B Paywall (Tape 01 is free in full)
      let hitPaywall = false;
      for (let i = 0; i < 10; i++) {
        const paywallVisible = await page.getByText(/FLIP CASSETTE TO SIDE B|UNLOCK SIDE B/i).first().isVisible().catch(() => false);
        if (paywallVisible) {
          hitPaywall = true;
          break;
        }
        const actionBtn = page.locator('[data-testid^="tactical-btn-"]').first();
        if (await actionBtn.isVisible().catch(() => false)) {
          await actionBtn.click();
          await page.waitForTimeout(350);
        }
      }

      // Assert Side B unlock endpoint rejects anonymous player with 403
      const unlockAttempt = await request.post('/api/tape/unlock', {
        headers: { Authorization: 'Bearer e2e-anon-sideb_gate_p1' },
        data: {}
      });
      expect(unlockAttempt.status()).toBe(403);

      const metrics = await getE2eMetrics(request);
      expect(metrics.activeSessionsCount).toBe(1);
      expect(metrics.uniqueAnonymousAuthCount).toBe(1);
      // Confirm no background polling spam (<= 15 total API calls for entire Act I + unlock check)
      expect(metrics.totalApiCalls).toBeLessThanOrEqual(15);
      // If Act I rolls reached keycard theft, verify the button routes to the dedicated /unlock page
      if (hitPaywall) {
        const unlockBtn = page.getByTestId('flip-cassette-unlock-btn');
        await expect(unlockBtn).toBeVisible();
        await expect(unlockBtn).not.toContainText(/FREE/i);
        await unlockBtn.click();
        await expect(page).toHaveURL(/\/tapes\/tape-02\/unlock/);
        await expect(page.getByTestId('side-flip-unlock-page')).toBeVisible();
        await expect(page.getByTestId('side-b-teaser-art')).toBeVisible();
        await expect(page.getByTestId('unlock-step-1')).toBeVisible();
        await expect(page.getByTestId('plans-locked-banner')).toBeVisible();
        await expect(page.getByTestId('checkout-tape-02-btn')).toBeDisabled();
      }
    } finally {
      await context.close();
    }
  });

  test('8. Mobile viewport animated mission briefing collapse & persistent manual re-open (#207)', async ({
    browser
  }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => {
      window.__GENESIS_TAPE_E2E__ = {
        token: 'e2e-anon-mobile_briefing_p1',
        sseStream: true
      };
    });
    const page = await context.newPage();
    try {
      await page.goto('/tapes/tape-01');
      const card = page.getByTestId('mission-briefing-card');
      const toggle = page.getByTestId('mission-briefing-toggle');
      const body = page.getByTestId('mission-briefing-body');

      await expect(card).toBeVisible({ timeout: 15000 });
      await expect(card).toHaveAttribute('data-collapsed', 'false');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      const expandedBox = await body.boundingBox();
      expect(expandedBox?.height || 0).toBeGreaterThan(60);

      // First action collapses briefing immediately on mobile and shows the "Show" hint
      await page.getByTestId('tactical-btn-act1_decrypt_sos').click();
      await expect(card).toHaveAttribute('data-collapsed', 'true');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByTestId('briefing-collapsed-hint')).toHaveText('Show');
      await expect(page.getByTestId('o2-meter')).toContainText(/(23|22)\/24/, { timeout: 10000 });

      // Wait for 400ms CSS grid-template-rows collapse animation to settle
      await page.waitForTimeout(500);
      const collapsedBox = await body.boundingBox();
      expect(collapsedBox?.height || 0).toBeLessThanOrEqual(1);

      // Manual re-open stays open across the next turn (2A)
      await toggle.click();
      await expect(card).toHaveAttribute('data-collapsed', 'false');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      const nextAction = page.locator('[data-testid^="tactical-btn-"]').first();
      if (await nextAction.isVisible().catch(() => false)) {
        await nextAction.click();
        await page.waitForTimeout(350);
        await expect(card).toHaveAttribute('data-collapsed', 'false');
      }
    } finally {
      await context.close();
    }
  });
});
