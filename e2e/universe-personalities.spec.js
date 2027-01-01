const { test, expect } = require('@playwright/test');

test.describe('Universe Personalities & Story Cross-Links (#168–#171)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'genesis_machina_tutorial_v1',
        JSON.stringify({ hasSeenWelcome: true, jitEnabled: false, seenTools: [] })
      );
    });
  });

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

  test('provides print-ready paper mode without /machina/ and downloadable Original Canon PDF (#182)', async ({ page, request, isMobile }) => {
    await page.goto('/regulum/combat/combat/index.html');
    await expect(page.locator('.canon-print-bar')).toBeVisible();
    await expect(page.locator('.canon-pdf-link')).toHaveAttribute(
      'href',
      '/downloads/Genesis-RPG-Original-Rulebook.pdf'
    );

    // Emulate paper print media: /machina/ callouts, header, sidebar, and print bar must hide
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.machina-callout').first()).not.toBeVisible();
    await expect(page.locator('.canon-print-bar')).not.toBeVisible();
    await expect(page.locator('#masthead')).not.toBeVisible();
    await expect(page.locator('h1.post-title')).toBeVisible();

    // Non-canon MCP page omits the canon print bar; mobile hides live sandbox and refers to desktop/visual wizard
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/regulum/about/mcp/index.html');
    await expect(page.locator('.canon-print-bar')).toHaveCount(0);
    if (isMobile) {
      await expect(page.locator('.mcp-live-sandbox')).not.toBeVisible();
      await expect(page.locator('#mcp-live-start-btn')).not.toBeVisible();
      await expect(page.locator('.mcp-mobile-only')).toBeVisible();
      await expect(page.locator('a[href="/machina/combat?preset=carakuss"]')).toBeVisible();
    } else {
      await expect(page.locator('.mcp-live-sandbox')).toBeVisible();
      await expect(page.locator('#mcp-live-start-btn')).toBeVisible();
      await expect(page.locator('.mcp-mobile-only')).not.toBeVisible();
    }
    await expect(page.locator('#snip-starter-prompt')).toBeVisible();

    const mcpTablist = page.locator('#mcp-client-tabs [role="tablist"]');
    await expect(mcpTablist).toBeVisible();
    const claudeTab = page.locator('#mcp-tab-claude-code');
    await claudeTab.click();
    await expect(claudeTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#snip-claude-code')).toBeVisible();

    // Downloadable PDF is served cleanly
    const pdfRes = await request.head('/downloads/Genesis-RPG-Original-Rulebook.pdf');
    expect(pdfRes.status()).toBe(200);

    // #213: Methods #version-3 card exposes Original v3 Rulebook CTA (hidden in print),
    // and Regulum sidebar + top-nav dropdown include the separated Rulebook PDF link
    await page.goto('/regulum/about/methods/index.html');
    const methodsCta = page.locator('#version-3 .canon-download-block a.canon-download-cta');
    await expect(methodsCta).toBeVisible();
    await expect(methodsCta).toHaveAttribute('href', '/downloads/Genesis-RPG-Original-Rulebook.pdf');
    await expect(methodsCta).toHaveAttribute('download', '');
    await expect(methodsCta).toContainText(/Original v3 Rulebook \(PDF, \d+ MB\)/);

    const sidebarPdfLink = page.locator('#docs-menu a.nav-pdf-download-link');
    await expect(sidebarPdfLink).toHaveAttribute('href', '/downloads/Genesis-RPG-Original-Rulebook.pdf');
    await expect(sidebarPdfLink).toHaveAttribute('download', '');
    await expect(sidebarPdfLink).toContainText(/Rulebook PDF \(\d+ MB\)/);
    await expect(sidebarPdfLink).not.toHaveAttribute('aria-current', 'page');
    if (!isMobile) {
      await expect(sidebarPdfLink).toBeVisible();
    }

    const headerPdfLink = page.locator('#main-navigation .submenu a.nav-pdf-download-link');
    await expect(headerPdfLink).toHaveAttribute('href', '/downloads/Genesis-RPG-Original-Rulebook.pdf');
    await expect(headerPdfLink).toHaveAttribute('download', '');
    await expect(headerPdfLink).toContainText(/Rulebook PDF \(\d+ MB\)/);

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#version-3 .canon-download-block')).not.toBeVisible();
    await page.emulateMedia({ media: 'screen' });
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

  test('desktop /mcp live demo advances past Step 1 Surprise & Initiative into Step 3-5 actions', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Live /mcp gameplay sandbox is intentionally hidden on mobile viewports.');

    await page.route('https://genesisrpg.com/mcp', async (route) => {
      const body = route.request().postDataJSON();
      const toolName = body?.params?.name;

      if (toolName === 'carakuss_start_encounter') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              structuredContent: {
                round: 1,
                procedureLevel: 3,
                stateToken: 'tok_start_1234567890',
                sensoryBriefing: {
                  sight: 'Pre-dawn mist hangs at 8C over Carakuss.',
                  narrationCue: 'Vaughn sights her Fusion Rifle 5.5m away.'
                },
                toHitPreview: {
                  vaughnVsNixole: {
                    weapon: 'Fusion Rifle',
                    aimedTarget: 'Right Shoulder',
                    marksmanship: 61,
                    baseToHitPct: 78,
                    percentAgainst: 15,
                    netToHitPct: 63
                  }
                },
                mathAudit: { zeroLlmMath: true },
                legalNextActions: [
                  'Call `carakuss_resolve_surprise_and_initiative` to roll Step 1 (Surprise) and Step 2 (Primary Attack) for Round 1.'
                ]
              }
            }
          })
        });
        return;
      }

      if (toolName === 'carakuss_resolve_surprise_and_initiative') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              structuredContent: {
                round: 1,
                procedureLevel: 3,
                stateToken: 'tok_step1_1234567890',
                step1Surprise: {
                  resolved: true,
                  winnerActor: 'vaughn',
                  summary: 'Vaughn wins Surprise in Round 1.'
                },
                step2PrimaryAttack: {
                  activeTurnOrder: ['vaughn'],
                  lockedOutActors: ['nixole', 'aracnian_ally'],
                  round2Note: 'Vaughn claims the sole attack of Round 1 via Surprise.'
                },
                sensoryNarrationCue: 'Vaughn shoulders her Fusion Rifle before Nixole can draw.',
                combatants: [
                  {
                    actor: 'vaughn',
                    awake: true,
                    lockedOutThisRound: false,
                    apRemaining: 7,
                    weapon: { name: 'Fusion Rifle', ammoRemaining: 8 }
                  }
                ],
                legalNextActions: [
                  'Call `carakuss_execute_action` for `actor: "vaughn"` (7 AP, 8 ammo): "aimed_shot", "fire_weapon", "take_cover", "move", or "draw_or_reload" (set `endTurn: true` when finished acting).'
                ],
                mathAudit: { zeroLlmMath: true }
              }
            }
          })
        });
        return;
      }

      if (toolName === 'carakuss_execute_action') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              structuredContent: {
                round: 2,
                procedureLevel: 3,
                stateToken: 'tok_step3_1234567890',
                actionSummary: 'Shot 1: roll 35 vs 63% (HIT)',
                turnTransition: 'Round 1 ends; Round 2 begins.',
                shots: [{ shotNumber: 1, d100Roll: 35, netToHitPct: 63, isHit: true }],
                sensoryCues: {
                  readAloud: 'A violet-white fusion bolt tears into Nixole’s right shoulder!'
                },
                combatants: [
                  {
                    actor: 'nixole',
                    awake: false,
                    lockedOutThisRound: true,
                    apRemaining: 0,
                    weapon: { name: 'Auto Pistol', ammoRemaining: 12 }
                  },
                  {
                    actor: 'aracnian_ally',
                    awake: true,
                    lockedOutThisRound: false,
                    apRemaining: 8,
                    weapon: { name: 'Unarmed / Medical Kit', ammoRemaining: 0 }
                  }
                ],
                legalNextActions: [
                  'URGENT (4-hour clinical death window): Call `carakuss_execute_action` with `actor: "aracnian_ally"` (once awake in Round 2) and `actionType: "stabilize_with_grim_reaper"` to attach the camp ship\'s Low Kaa-compatible Grim Reaper bio-stabilizer!'
                ],
                mathAudit: { zeroLlmMath: true }
              }
            }
          })
        });
        return;
      }

      await route.abort();
    });

    await page.goto('/regulum/about/mcp/index.html');
    const startBtn = page.locator('#mcp-live-start-btn');
    const nextBtn = page.locator('#mcp-live-surprise-btn');

    await startBtn.click();
    await expect(nextBtn).toBeVisible();
    await expect(nextBtn).toHaveText('Step 1–2: Roll Surprise & Initiative →');

    await nextBtn.click();
    await expect(page.locator('#mcp-live-summary')).toContainText('Vaughn shoulders her Fusion Rifle');
    await expect(page.locator('#mcp-live-json')).toContainText('step1Surprise');
    await expect(page.locator('#mcp-live-json')).toContainText('step2PrimaryAttack');
    await expect(nextBtn).toHaveText("Round 1 (Steps 3–5): Fire Vaughn's Fusion Rifle →");

    await nextBtn.click();
    await expect(page.locator('#mcp-live-summary')).toContainText('violet-white fusion bolt');
    await expect(page.locator('#mcp-live-json')).toContainText('"shots"');
    await expect(nextBtn).toHaveText("Step 5 Triage: Attach Grim Reaper (K'tchk) →");
  });

  test('hides web chrome & unclips tables in print mode (#191) and shows Caudex hints on mobile (#190)', async ({ page }) => {
    await page.goto('/centia/technology/equipment-tables/index.html');

    // #190 / #211: verify plain-English primary labels + Caudex parenthetical hints exist in nav markup
    const nav = page.locator('#main-navigation');
    await expect(nav).toContainText('Play Tapes');
    await expect(nav).toContainText('Rules (Regulum)');
    await expect(nav).toContainText('Lore & Gear (Centia)');
    await expect(nav).toContainText('Stories (Universum)');
    await expect(nav).toContainText('theEngine (Machina)');

    // Verify uniform height across all visible utility-bar controls & 2-letter user initials
    await page.evaluate(() => {
      localStorage.setItem(
        'genesis_auth_user',
        JSON.stringify({ uid: 'u-1', displayName: 'Kevin Clarke', email: 'kevindclarke@gmail.com' })
      );
      window.dispatchEvent(new Event('storage'));
    });

    const utilityCheck = await page.evaluate(() => {
      const sels = [
        '#portal-admin-menu-btn',
        '#utility-dice-tray-toggle',
        '#theme-toggle',
        '#portal-user-menu-btn'
      ];
      const heights = sels
        .map((sel) => document.querySelector(sel))
        .filter((el) => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0)
        .map((el) => Math.round(el.getBoundingClientRect().height));
      const label = document.querySelector('#portal-user-menu-label')?.textContent?.trim() || '';
      return { heights, label };
    });
    expect(utilityCheck.label).toBe('KC');
    expect(new Set(utilityCheck.heights).size).toBe(1);

    // Verify Admin Menu dropdown never clips off the left edge on mobile viewports & says "ADMIN" (#193)
    const adminBtn = page.locator('#portal-admin-menu-btn');
    if (await adminBtn.isVisible()) {
      await expect(adminBtn).toHaveText(/^\s*ADMIN\s*$/);
      await adminBtn.click();
      const adminDropdownLeft = await page.evaluate(() => {
        const dd = document.querySelector('#portal-admin-menu-dropdown');
        return dd ? dd.getBoundingClientRect().left : -1;
      });
      expect(adminDropdownLeft).toBeGreaterThanOrEqual(0);
      await adminBtn.click();
    }

    // #193: Footer must NOT have Admin Menu link and MUST link to What's New & Guides (#195)
    const footer = page.locator('#colophon');
    await expect(footer.locator('.admin-footer-link')).toHaveCount(0);
    await expect(footer).toContainText("What's New & Guides");

    // #192: print-only brand header must be hidden on screen
    const screenBrandDisplay = await page.evaluate(() => {
      const el = document.querySelector('.print-only-brand-header');
      return el ? getComputedStyle(el).display : 'missing';
    });
    expect(screenBrandDisplay).toBe('none');

    // #191 & #192: verify print media hides big black header/footer, shows upper-left Genesis logo,
    // and enforces high-contrast dark ink even when the user was browsing in dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add('theme-dark');
    });
    await page.emulateMedia({ media: 'print' });

    const printCheck = await page.evaluate(() => {
      const hiddenSels = ['.site-utility-bar', '#masthead', '#colophon', '#back-to-top'];
      const hiddenStatus = hiddenSels.map((sel) => {
        const el = document.querySelector(sel);
        return { sel, display: el ? getComputedStyle(el).display : 'missing' };
      });
      const brand = document.querySelector('.print-only-brand-header');
      const brandImg = brand ? brand.querySelector('img') : null;
      const respTable = document.querySelector('.responsive-table');
      const tableStyle = respTable ? getComputedStyle(respTable) : null;

      // Sample visible text elements in .site-content to ensure none have light/white text in print
      const lightInkOffenders = [];
      const nodes = document.querySelectorAll('.site-content h1, .site-content h2, .site-content h3, .site-content p, .site-content li, .site-content th, .site-content td, .site-content a');
      for (const el of nodes) {
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (cs.display === 'none' || cs.visibility === 'hidden' || rect.height === 0 || rect.width === 0) continue;
        const m = cs.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (m) {
          const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
          if (lum > 0.45) {
            lightInkOffenders.push({ tag: el.tagName, color: cs.color, text: (el.textContent || '').trim().slice(0, 30) });
          }
        }
      }

      return {
        hiddenStatus,
        brandDisplay: brand ? getComputedStyle(brand).display : 'missing',
        brandImgSrc: brandImg ? brandImg.getAttribute('src') : '',
        tableOverflowX: tableStyle ? tableStyle.overflowX : 'none',
        tableBgImage: tableStyle ? tableStyle.backgroundImage : 'none',
        lightInkOffenders
      };
    });

    for (const item of printCheck.hiddenStatus) {
      expect(item.display).toBe('none');
    }
    expect(printCheck.brandDisplay).toBe('block');
    expect(printCheck.brandImgSrc).toContain('Genesislogo1.webp');
    expect(printCheck.lightInkOffenders).toEqual([]);
    if (printCheck.tableOverflowX !== 'none') {
      expect(printCheck.tableOverflowX).toBe('visible');
      expect(printCheck.tableBgImage).toBe('none');
    }

    // #195: Verify Feature Updates & Tool Guides page renders roadmap, posts, and all 12 Machina guides
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/regulum/about/updates/index.html');
    await expect(page.locator('#coming-soon')).toBeVisible();
    await expect(page.locator('#whats-new')).toBeVisible();
    await expect(page.locator('#machina-guides .updates-guide-card')).toHaveCount(12);
  });
});
