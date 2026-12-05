#!/usr/bin/env node
/**
 * Builds the Print-Ready Original Canon Rulebook PDF (#182):
 *   src/assets/downloads/Genesis-RPG-Original-Rulebook.pdf
 *
 * Includes every original canon page present in the [2026-05-23] Usability &
 * Performance Remaster (keeping all subsequent typo, OCR, and anatomical art
 * corrections), while stripping all /machina/ web widgets, MCP docs, and modern
 * interactive overlays.
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const assetsDir = path.join(srcDir, 'assets');
const outDir = path.join(assetsDir, 'downloads');
const publicOutDir = path.join(rootDir, 'public', 'downloads');
const pdfFilename = 'Genesis-RPG-Original-Rulebook.pdf';

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(publicOutDir, { recursive: true });

// Canonical book order matching the 2026-05-23 Original Canon (excluding /machina/, mcp/, star-systems/catalog/)
const BOOK_PARTS = [
  {
    partNumber: 'PART I',
    partTitle: 'About Genesis & Methods',
    chapters: [
      { file: 'regulum/about/index.html', title: 'About Genesis' },
      { file: 'regulum/about/forward/index.html', title: 'Foreword & Credits' },
      { file: 'regulum/about/copyright/index.html', title: 'Copyright & Edition Notice' },
      { file: 'regulum/about/methods/index.html', title: 'Methods & Dice Conventions' }
    ]
  },
  {
    partNumber: 'PART II',
    partTitle: 'Characters & Occupations',
    chapters: [
      { file: 'regulum/characters/index.html', title: 'Characters Overview' },
      { file: 'regulum/characters/characters/index.html', title: 'Attributes & Skills' },
      { file: 'regulum/characters/character-generation/index.html', title: 'Character Generation' },
      { file: 'regulum/characters/char-gen-example/index.html', title: 'Character Generation Example' },
      { file: 'regulum/characters/char-gen-tables/index.html', title: 'Character Generation Tables' },
      { file: 'regulum/characters/character-sheet/index.html', title: 'Character Sheet' },
      { file: 'regulum/characters/occupations/index.html', title: 'Occupations' }
    ]
  },
  {
    partNumber: 'PART III',
    partTitle: 'Character Life & Star Travel',
    chapters: [
      { file: 'regulum/character-life/index.html', title: 'Character Life Overview' },
      { file: 'regulum/character-life/character-life/index.html', title: 'Character Life Rules' },
      { file: 'regulum/character-life/char-life-tables/index.html', title: 'Character Life Tables' },
      { file: 'regulum/character-life/star-travel/index.html', title: 'Star Travel Rules' }
    ]
  },
  {
    partNumber: 'PART IV',
    partTitle: 'Combat System',
    chapters: [
      { file: 'regulum/combat/index.html', title: 'Combat Overview' },
      { file: 'regulum/combat/combat/index.html', title: 'Combat Rules' },
      { file: 'regulum/combat/combat-example/index.html', title: 'Combat Example' },
      { file: 'regulum/combat/combat-tables/index.html', title: 'Combat Tables' },
      { file: 'regulum/combat/combat-dam-tables/index.html', title: 'Combat Damage Tables' }
    ]
  },
  {
    partNumber: 'PART V',
    partTitle: 'Adventures',
    chapters: [
      { file: 'regulum/adventures/index.html', title: 'Adventures Overview' },
      { file: 'regulum/adventures/andromedianrose/index.html', title: 'The Andromedian Rose' },
      { file: 'regulum/adventures/sednarendezvous/index.html', title: 'Sedna Rendezvous' }
    ]
  },
  {
    partNumber: 'PART VI',
    partTitle: 'History, Politics & Economics',
    chapters: [
      { file: 'centia/history/index.html', title: 'History of Known Space' },
      { file: 'centia/politics/index.html', title: 'Politics & Military' },
      { file: 'centia/economics/index.html', title: 'Economics & Commerce' }
    ]
  },
  {
    partNumber: 'PART VII',
    partTitle: 'Races of Known Space',
    chapters: [
      { file: 'centia/player-races/index.html', title: 'Player Races' },
      { file: 'centia/non-player-races/index.html', title: 'Non-Player Races' },
      { file: 'centia/races/aracnian/index.html', title: 'Aracnian' },
      { file: 'centia/races/eebek/index.html', title: 'Eebek' },
      { file: 'centia/races/faborian/index.html', title: 'Faborian' },
      { file: 'centia/races/fenbin/index.html', title: 'Fenbin' },
      { file: 'centia/races/human/index.html', title: 'Human' },
      { file: 'centia/races/krane/index.html', title: 'Krane' },
      { file: 'centia/races/lowkaa/index.html', title: 'Low Kaa' },
      { file: 'centia/races/mahendoshi/index.html', title: 'Mahendoshi' },
      { file: 'centia/races/sooacoli/index.html', title: 'Sooaacoli' },
      { file: 'centia/races/tanaian/index.html', title: 'Tanaian' },
      { file: 'centia/races/vjespere/index.html', title: 'Vjesperé' }
    ]
  },
  {
    partNumber: 'PART VIII',
    partTitle: 'Star Systems',
    chapters: [
      { file: 'centia/star-systems/index.html', title: 'Star Systems Overview' },
      { file: 'centia/star-systems/first-sphere/index.html', title: 'The First Sphere' },
      { file: 'centia/star-systems/sol/index.html', title: 'The Sol System' }
    ]
  },
  {
    partNumber: 'PART IX',
    partTitle: 'Technology & Equipment',
    chapters: [
      { file: 'centia/technology/index.html', title: 'Technology Overview' },
      { file: 'centia/technology/clothing/index.html', title: 'Clothing & Suits' },
      { file: 'centia/technology/communications/index.html', title: 'Communications' },
      { file: 'centia/technology/computer/index.html', title: 'Computers & Implants' },
      { file: 'centia/technology/defense/index.html', title: 'Defense & Armour' },
      { file: 'centia/technology/equipment/index.html', title: 'General Equipment' },
      { file: 'centia/technology/equipment-tables/index.html', title: 'Equipment Tables' },
      { file: 'centia/technology/medical/index.html', title: 'Medical Technology' },
      { file: 'centia/technology/sensors/index.html', title: 'Sensors' },
      { file: 'centia/technology/starships/index.html', title: 'Starships' },
      { file: 'centia/technology/transportation/index.html', title: 'Transportation' },
      { file: 'centia/technology/weapons/index.html', title: 'Weapons' }
    ]
  },
  {
    partNumber: 'PART X',
    partTitle: 'Fiction & Universe Stories (Caudex Universum)',
    chapters: [
      { file: 'universum/writersguidetogenesis/index.html', title: "Writers' Guide to Genesis" },
      { file: 'universum/aninterstellarchristmas/index.html', title: 'An Interstellar Christmas' },
      { file: 'universum/vaughn-marie-pendleton/index.html', title: 'Vaughn Marie Pendleton' },
      { file: 'universum/welcometotalemeed/index.html', title: 'Welcome to Talemeed' },
      { file: 'universum/hellofawaytodie/index.html', title: 'Hell of a Way to Die' },
      { file: 'universum/betweentherocks/index.html', title: 'Between the Rocks!' },
      { file: 'universum/risingsun/index.html', title: 'The Rising Sun' }
    ]
  }
];

function stripFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*"?([^"]*)"?$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  return { meta, body: match[2] };
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

function startAssetServer(getBookHtml) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/book.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(getBookHtml());
        return;
      }
      const rel = cleanUrl.replace(/^\/+/, '');
      const fullPath = path.join(assetsDir, rel);
      if (!fullPath.startsWith(assetsDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*'
      });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function buildBookHtml(baseUrl) {
  const tocBlocks = [];
  const bodyBlocks = [];

  for (const part of BOOK_PARTS) {
    const partId = slugify(`${part.partNumber}-${part.partTitle}`);
    const chapterLinks = [];

    bodyBlocks.push(`
      <section class="book-part-divider" id="${partId}">
        <div class="part-kicker">${part.partNumber}</div>
        <h1 class="part-title">${part.partTitle}</h1>
        <div class="part-rule"></div>
      </section>
    `);

    for (const ch of part.chapters) {
      const fullPath = path.join(srcDir, ch.file);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Missing canonical chapter file: ${ch.file}`);
      }
      const raw = fs.readFileSync(fullPath, 'utf8');
      const { meta, body } = stripFrontmatter(raw);
      const chapterTitle = ch.title || meta.title || ch.file;
      const chId = `ch-${slugify(ch.file.replace(/\/index\.html$/, ''))}`;

      chapterLinks.push(`<li><a href="#${chId}">${chapterTitle}</a></li>`);

      // Rewrite relative or root-relative image paths to the local static asset server
      const normalizedBody = body
        .replace(/(src=["'])(?:\.\.\/)+images\//gi, `$1${baseUrl}/images/`)
        .replace(/(src=["'])\/images\//gi, `$1${baseUrl}/images/`)
        .replace(/loading=["']lazy["']/gi, 'loading="eager"');

      bodyBlocks.push(`
        <article class="book-chapter" id="${chId}" data-source="${ch.file}">
          <header class="chapter-header">
            <div class="chapter-part-label">${part.partNumber} &bull; ${part.partTitle}</div>
            <h2 class="chapter-title">${chapterTitle}</h2>
          </header>
          <div class="chapter-body">
            ${normalizedBody}
          </div>
        </article>
      `);
    }

    tocBlocks.push(`
      <div class="toc-part">
        <h3><a href="#${partId}">${part.partNumber}: ${part.partTitle}</a></h3>
        <ul>${chapterLinks.join('\n')}</ul>
      </div>
    `);
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Genesis: The Role Playing Game — Original Canon Rulebook</title>
  <style>
    @page {
      size: letter portrait;
      margin: 0.72in 0.65in 0.75in 0.65in;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111111;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 9.8pt;
      line-height: 1.44;
    }

    /* Cover Page */
    .book-cover {
      page-break-after: always;
      break-after: page;
      min-height: 9.2in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      border: 3px double #111111;
      padding: 0.8in 0.65in;
    }
    .cover-logo {
      max-width: 3.4in;
      height: auto;
      margin-bottom: 0.45in;
    }
    .cover-kicker {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #333333;
      margin-bottom: 0.18in;
    }
    .cover-title {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 32pt;
      font-weight: 900;
      letter-spacing: 0.08em;
      margin: 0 0 0.14in 0;
      color: #000000;
    }
    .cover-subtitle {
      font-family: Georgia, serif;
      font-size: 14pt;
      font-style: italic;
      color: #222222;
      margin: 0 0 0.45in 0;
    }
    .cover-rule {
      width: 3in;
      height: 2px;
      background: #111111;
      margin: 0 auto 0.45in auto;
    }
    .cover-edition-box {
      max-width: 4.9in;
      border: 1px solid #444444;
      background: #f7f7f5;
      padding: 0.22in 0.28in;
      font-size: 9.5pt;
      line-height: 1.5;
      color: #222222;
      margin-bottom: 0.5in;
    }
    .cover-footer {
      margin-top: auto;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 8.5pt;
      color: #444444;
      line-height: 1.5;
    }

    /* Table of Contents */
    .book-toc {
      page-break-after: always;
      break-after: page;
    }
    .toc-heading {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      border-bottom: 2px solid #111111;
      padding-bottom: 6px;
      margin: 0 0 14px 0;
    }
    .toc-grid {
      column-count: 2;
      column-gap: 0.35in;
    }
    .toc-part {
      break-inside: avoid;
      page-break-inside: avoid;
      margin-bottom: 12px;
    }
    .toc-part h3 {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 9.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 0 0 4px 0;
      border-bottom: 1px solid #999999;
      padding-bottom: 2px;
    }
    .toc-part ul {
      margin: 0;
      padding-left: 14px;
      font-size: 8.8pt;
      line-height: 1.38;
    }
    .toc-part a {
      color: #111111;
      text-decoration: none;
    }

    /* Part Dividers */
    .book-part-divider {
      page-break-before: always;
      break-before: page;
      page-break-after: always;
      break-after: page;
      min-height: 8.6in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      border-top: 2px solid #111111;
      border-bottom: 2px solid #111111;
    }
    .part-kicker {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 12pt;
      font-weight: 700;
      letter-spacing: 0.25em;
      color: #444444;
      margin-bottom: 10px;
    }
    .part-title {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 26pt;
      font-weight: 900;
      margin: 0 0 16px 0;
      color: #000000;
    }
    .part-rule {
      width: 2.2in;
      height: 2px;
      background: #111111;
    }

    /* Chapters */
    .book-chapter {
      page-break-before: always;
      break-before: page;
    }
    .chapter-header {
      border-bottom: 2px solid #111111;
      padding-bottom: 6px;
      margin-bottom: 12px;
    }
    .chapter-part-label {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #555555;
    }
    .chapter-title {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 17pt;
      font-weight: 800;
      margin: 2px 0 0 0;
      color: #000000;
    }

    h2, h3, h4, h5 {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      color: #000000;
      break-after: avoid;
      page-break-after: avoid;
    }
    .chapter-body h2 {
      font-size: 13pt;
      border-bottom: 1px solid #888888;
      padding-bottom: 2px;
      margin-top: 14px;
    }
    .chapter-body h3 {
      font-size: 11pt;
      margin-top: 10px;
    }

    p, li, blockquote {
      orphans: 3;
      widows: 3;
    }

    a {
      color: #111111;
      text-decoration: none;
    }

    img {
      max-width: 100%;
      max-height: 7.2in;
      height: auto;
      display: block;
      margin: 8px auto;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .psf-branch-emblem-block {
      display: flex;
      flex-direction: row;
      gap: 12px;
      align-items: flex-start;
      margin: 8px 0 12px 0;
    }
    .psf-branch-emblem-img {
      width: 78px !important;
      height: 78px !important;
      margin: 0 !important;
      flex-shrink: 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px 0;
      font-size: 8pt;
      line-height: 1.3;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #333333;
      padding: 3px 5px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #e9e9e9;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-weight: 700;
    }
    tbody tr:nth-child(even) td {
      background: #fafafa;
    }

    hr {
      border: none;
      border-top: 1px solid #aaaaaa;
      margin: 12px 0;
    }

    .forward-credits-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
  </style>
</head>
<body>
  <section class="book-cover">
    <img src="${baseUrl}/images/Genesislogo1.webp" alt="Genesis RPG Logo" class="cover-logo" />
    <div class="cover-kicker">The Classic Paper-Based Science Fiction RPG</div>
    <h1 class="cover-title">GENESIS</h1>
    <div class="cover-subtitle">The Role Playing Game — Original Canon Edition</div>
    <div class="cover-rule"></div>
    <div class="cover-edition-box">
      <strong>Print-Ready Tabletop Reference</strong><br />
      Compiled directly from the original canon (<em>Caudex Regulum</em>, <em>Caudex Centia</em>, and <em>Caudex Universum</em>) with all OCR fixes, typographical corrections, and remastered anatomical reference plates preserved — free of digital <code>/machina/</code> web overlays.
    </div>
    <div class="cover-footer">
      &copy; Inkeptum Ultra Visio. All rights reserved.<br />
      Published at genesisrpg.com &bull; Hosted by TheEngine.com
    </div>
  </section>

  <section class="book-toc">
    <h1 class="toc-heading">Table of Contents</h1>
    <div class="toc-grid">
      ${tocBlocks.join('\n')}
    </div>
  </section>

  ${bodyBlocks.join('\n')}
</body>
</html>`;
}

async function main() {
  let bookHtml = '';
  const { server, baseUrl } = await startAssetServer(() => bookHtml);
  bookHtml = buildBookHtml(baseUrl);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseUrl}/book.html`, { waitUntil: 'networkidle', timeout: 120000 });

    // Strip all modern /machina/, interactive web widgets, and download galleries from DOM
    // and re-encode raster images as print-optimized JPEGs so Chromium embeds DCTDecode streams
    const stats = await page.evaluate(async () => {
      const removeSelectors = [
        '.machina-callout',
        '.regulum-plus-block',
        '.dramatis-personae',
        '.universe-dossier-section',
        '.universe-dossier-grid',
        '.psf-subbranch-strip',
        '.psf-heraldry-grid',
        '.mcp-demo-hero',
        '.mcp-snippet-bar',
        'script',
        'style:not(head style)'
      ];
      let removed = 0;
      for (const sel of removeSelectors) {
        for (const el of document.querySelectorAll(sel)) {
          el.remove();
          removed++;
        }
      }

      // Remove modern heraldry gallery headings that preceded .psf-heraldry-grid
      for (const id of ['psf-heraldry', 'occupation-heraldry']) {
        const heading = document.getElementById(id);
        if (heading) {
          const next = heading.nextElementSibling;
          if (next && next.tagName === 'P') next.remove();
          heading.remove();
          removed++;
        }
      }

      // Remove any broken images (e.g. legacy dead external URLs) and optimize raster images for print PDF
      const imgs = Array.from(document.querySelectorAll('img'));
      const broken = [];
      let optimized = 0;
      const MAX_DIM = 900;

      for (const img of imgs) {
        if (!img.complete || img.naturalWidth === 0) {
          broken.push(img.src);
          img.remove();
          continue;
        }
        // Keep crisp vector SVGs as-is
        if (/\.svg(\?|$)/i.test(img.src)) continue;

        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          const scale = Math.min(1, MAX_DIM / Math.max(w, h));
          const tw = Math.max(1, Math.round(w * scale));
          const th = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tw, th);
          ctx.drawImage(img, 0, 0, tw, th);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          img.src = dataUrl;
          optimized++;
        } catch {
          // Leave untouched if canvas export fails
        }
      }

      // Remove empty <p> tags left behind
      for (const p of document.querySelectorAll('p')) {
        if (!p.textContent.trim() && p.querySelectorAll('img').length === 0) {
          p.remove();
        }
      }

      // Ensure all newly assigned data-URL images finish decoding
      await Promise.all(
        Array.from(document.querySelectorAll('img')).map((img) =>
          img.decode ? img.decode().catch(() => {}) : Promise.resolve()
        )
      );

      return {
        chapters: document.querySelectorAll('.book-chapter').length,
        images: document.querySelectorAll('img').length,
        optimizedImages: optimized,
        brokenImages: broken,
        removedWidgets: removed
      };
    });

    console.log(
      `Assembled ${stats.chapters} canon chapters, ${stats.images} images (${stats.optimizedImages} print-optimized JPEGs, stripped ${stats.removedWidgets} web/machina widgets).`
    );
    if (stats.brokenImages.length > 0) {
      console.warn('Removed unreachable legacy images:', stats.brokenImages);
    }

    const outPath = path.join(outDir, pdfFilename);
    await page.pdf({
      path: outPath,
      format: 'Letter',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate:
        '<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7pt;color:#666666;text-align:center;letter-spacing:0.12em;padding:0 0.65in;">GENESIS: THE ROLE PLAYING GAME &mdash; ORIGINAL CANON EDITION</div>',
      footerTemplate:
        '<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#555555;display:flex;justify-content:space-between;padding:0 0.65in;"><span>&copy; Inkeptum Ultra Visio &bull; genesisrpg.com</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
      margin: {
        top: '0.72in',
        bottom: '0.72in',
        left: '0.65in',
        right: '0.65in'
      }
    });

    fs.copyFileSync(outPath, path.join(publicOutDir, pdfFilename));
    const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
    console.log(`Generated ${outPath} (${sizeMb} MB)`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
