import { test, expect } from '@playwright/test';

const EXPECTED_ERAS = [
  {
    id: 'era_pre_2068',
    heading: 'Up to 2067: From Superpowers to 17 Superstates',
  },
  {
    id: 'era_2068_first_contact',
    heading: '2068: First Contact Beyond Neptune’s Orbit',
  },
  {
    id: 'era_2084_deltawarp',
    heading: '2083–2107: The Deltawarp Breakthrough & World Parliament',
  },
  {
    id: 'era_2080s_ecological_gutter',
    heading: '2080s–2097: The "Ecological Gutter" & First Exodus',
  },
  {
    id: 'era_2119_corporate',
    heading: '2119–2183: Corporate Skyhooks & The Carakan War',
  },
  {
    id: 'era_2183_awmonee_summit',
    heading: '2183–2186: The Awmonee Summit & Poly Solar Foundation',
  },
  {
    id: 'era_2212_second_sphere',
    heading: '2212–2239: The Second Sphere & The Thro Threat',
  },
];

function contrastRatio(rgbA, rgbB) {
  const parse = (str) => str.match(/[\d.]+/g).slice(0, 3).map(Number);
  const luminance = ([r, g, b]) => {
    const channel = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const l1 = luminance(parse(rgbA));
  const l2 = luminance(parse(rgbB));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test.describe('Caudex Centia — Historical Eras (/centia/history/, #216)', () => {
  test('renders 7 semantic era anchors, clean headings, placed prose, and archival plates', async ({ page }) => {
    await page.goto('/centia/history/');

    // Single H1 on the page; closing coda stays a paragraph excluded from TOC
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('History');
    await expect(page.locator('p.history-coda')).toHaveText('This is truly the beginning.');

    // All 7 era headings and matching subtitle leads
    for (const era of EXPECTED_ERAS) {
      const heading = page.locator(`h2#${era.id}`);
      await expect(heading).toBeVisible();
      await expect(heading).toContainText(era.heading);
    }
    await expect(page.locator('.post-content p.era-subtitle')).toHaveCount(7);

    // Ecological Gutter collapse prose sits inside Era 4 (before Era 5)
    const era4Text = await page.evaluate(() => {
      const start = document.getElementById('era_2080s_ecological_gutter');
      const end = document.getElementById('era_2119_corporate');
      let node = start?.nextElementSibling;
      let combined = '';
      while (node && node !== end) {
        combined += ' ' + (node.textContent || '');
        node = node.nextElementSibling;
      }
      return combined;
    });
    expect(era4Text).toContain('14.2 billion in 2097');
    expect(era4Text).toContain('ecological gutter');
    expect(era4Text).toContain('West Antarctic ice shelf');
    expect(era4Text).toContain('vanished ozone layer');

    // HistoryHandshake.webp sits inside Era 2 (before Era 3) with corrected alt text
    const handshakeInEra2 = await page.evaluate(() => {
      const img = document.querySelector('img[src="/images/HistoryHandshake.webp"]');
      const start = document.getElementById('era_2068_first_contact');
      const end = document.getElementById('era_2084_deltawarp');
      if (!img || !start || !end) return null;
      return {
        alt: img.getAttribute('alt'),
        afterStart: Boolean(start.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING),
        beforeEnd: Boolean(img.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING),
      };
    });
    expect(handshakeInEra2).toEqual({
      alt: 'Eebek and Human handshake',
      afterStart: true,
      beforeEnd: true,
    });

    // No broken images and fixed legacy typos absent
    const contentText = await page.locator('.post-content').innerText();
    expect(contentText).not.toContain('Eeebek');
    expect(contentText).not.toContain("where the'll appear");
    expect(contentText).not.toContain('The of the modern era');
    await expect(page.locator('img[src="/images/HistoryChaendler.webp"]')).toBeVisible();

    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
    );
    expect(docOverflow).toBe(true);
  });

  test('era subtitles maintain WCAG AA contrast in both Light and Dark themes', async ({ page }) => {
    await page.goto('/centia/history/');
    const subtitle = page.locator('.post-content p.era-subtitle').first();
    await expect(subtitle).toBeVisible();

    for (const theme of ['theme-light', 'theme-dark']) {
      const metrics = await page.evaluate((cls) => {
        document.documentElement.classList.remove('theme-light', 'theme-dark', 'dark', 'light');
        document.documentElement.classList.add(cls);
        const sub = document.querySelector('.post-content p.era-subtitle');
        const surface = document.querySelector('.post.type-docs .post-inside') || document.body;
        const subStyle = window.getComputedStyle(sub);
        const surfStyle = window.getComputedStyle(surface);
        return {
          color: subStyle.color,
          fontStyle: subStyle.fontStyle,
          bg: surfStyle.backgroundColor,
        };
      }, theme);

      expect(metrics.fontStyle).toBe('italic');
      const ratio = contrastRatio(metrics.color, metrics.bg);
      expect(ratio, `${theme} subtitle contrast (${metrics.color} on ${metrics.bg})`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('Jump to Section TOC lists all 7 clean era links and respects desktop/mobile layout', async ({ page }) => {
    await page.goto('/centia/history/');
    const viewport = page.viewportSize();
    const tocInside = page.locator('#page-nav-inside');
    const tocLinks = page.locator('#page-nav-link-container a');

    await expect(tocLinks).toHaveCount(EXPECTED_ERAS.length);
    for (let i = 0; i < EXPECTED_ERAS.length; i++) {
      const link = tocLinks.nth(i);
      await expect(link).toHaveAttribute('href', `#${EXPECTED_ERAS[i].id}`);
      await expect(link).toHaveText(EXPECTED_ERAS[i].heading);
    }

    if (viewport && viewport.width >= 1100) {
      const stickyMetrics = await tocInside.evaluate((el) => {
        const s = window.getComputedStyle(el);
        return {
          overflowY: s.overflowY,
          maxHeight: s.maxHeight,
          position: s.position,
        };
      });
      expect(stickyMetrics.position).toBe('sticky');
      expect(stickyMetrics.overflowY).toBe('auto');
      expect(stickyMetrics.maxHeight).not.toBe('none');
      await expect(page.locator('#page-nav-link-container')).toBeVisible();
    } else {
      const toggle = page.locator('#page-nav-toggle');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#page-nav-link-container')).toBeHidden();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#page-nav-link-container')).toBeVisible();

      // Clicking a link collapses the mobile TOC
      await tocLinks.first().click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    }
  });
});
