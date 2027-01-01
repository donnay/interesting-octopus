#!/usr/bin/env node
/**
 * Builds the Print-Ready Original Canon Rulebook PDF (#182):
 *   src/assets/downloads/Genesis-RPG-Original-Rulebook.pdf
 *
 * Styled after the original 1988 Genesis print layout:
 * - Full-width hatched running header with Chapter Title (left), Genesis spiral
 *   emblem (center), and Section/Part Title (right) on every chapter page
 * - Stepped solid-black left-edge thumb-index tabs (e.g. "7 Races") per Part
 * - Classic 2-column justified serif prose with first-line paragraph indents and
 *   thin top-ruled sans-serif subheadings for all appropriate prose/rules chapters
 * - Single-column layout for wide table/sheet/showcase chapters, plus automatic
 *   full-width spanning for wide tables & landscape plates inside 2-column chapters
 * - Authentic bottom-left short rule + Part-Page numbering (e.g. "7-18")
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';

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

// Canonical book order matching the Original Canon (excluding /machina/, mcp/, star-systems/catalog/, non-canon tapes)
const BOOK_PARTS = [
  {
    partNum: 1,
    partNumber: 'PART I',
    partTitle: 'About Genesis & Methods',
    tabLabel: 'About',
    chapters: [
      { file: 'regulum/about/index.html', title: 'About Genesis' },
      { file: 'regulum/about/foreword/index.html', title: 'Foreword & Credits' },
      { file: 'regulum/about/copyright/index.html', title: 'Copyright & Edition Notice' },
      { file: 'regulum/about/methods/index.html', title: 'Methods & Dice Conventions' }
    ]
  },
  {
    partNum: 2,
    partNumber: 'PART II',
    partTitle: 'Characters & Occupations',
    tabLabel: 'Characters',
    chapters: [
      { file: 'regulum/characters/index.html', title: 'Characters Overview' },
      { file: 'regulum/characters/characters/index.html', title: 'Attributes & Skills' },
      { file: 'regulum/characters/character-generation/index.html', title: 'Character Generation' },
      { file: 'regulum/characters/char-gen-example/index.html', title: 'Character Generation Example' },
      { file: 'regulum/characters/char-gen-tables/index.html', title: 'Character Generation Tables', layout: 'single-col' },
      { file: 'regulum/characters/character-sheet/index.html', title: 'Character Sheet', layout: 'full-page-sheets' },
      { file: 'regulum/characters/occupations/index.html', title: 'Occupations' }
    ]
  },
  {
    partNum: 3,
    partNumber: 'PART III',
    partTitle: 'Character Life & Star Travel',
    tabLabel: 'Char Life',
    chapters: [
      { file: 'regulum/character-life/index.html', title: 'Character Life Overview' },
      { file: 'regulum/character-life/character-life/index.html', title: 'Character Life Rules' },
      { file: 'regulum/character-life/char-life-tables/index.html', title: 'Character Life Tables', layout: 'single-col' },
      { file: 'regulum/character-life/star-travel/index.html', title: 'Star Travel Rules' }
    ]
  },
  {
    partNum: 4,
    partNumber: 'PART IV',
    partTitle: 'Combat System',
    tabLabel: 'Combat',
    chapters: [
      { file: 'regulum/combat/index.html', title: 'Combat Overview' },
      { file: 'regulum/combat/combat/index.html', title: 'Combat Rules' },
      { file: 'regulum/combat/combat-example/index.html', title: 'Combat Example' },
      { file: 'regulum/combat/combat-tables/index.html', title: 'Combat Tables', layout: 'single-col' },
      { file: 'regulum/combat/combat-dam-tables/index.html', title: 'Combat Damage Tables', layout: 'single-col' }
    ]
  },
  {
    partNum: 5,
    partNumber: 'PART V',
    partTitle: 'Adventures',
    tabLabel: 'Adventures',
    chapters: [
      { file: 'regulum/adventures/index.html', title: 'Adventures Overview' },
      { file: 'regulum/adventures/andromedianrose/index.html', title: 'The Andromedian Rose' },
      { file: 'regulum/adventures/sednarendezvous/index.html', title: 'Sedna Rendezvous' }
    ]
  },
  {
    partNum: 6,
    partNumber: 'PART VI',
    partTitle: 'History, Politics & Economics',
    tabLabel: 'History',
    chapters: [
      { file: 'centia/history/index.html', title: 'History of Known Space' },
      { file: 'centia/politics/index.html', title: 'Politics & Military' },
      { file: 'centia/economics/index.html', title: 'Economics & Commerce' }
    ]
  },
  {
    partNum: 7,
    partNumber: 'PART VII',
    partTitle: 'Races of Known Space',
    tabLabel: 'Races',
    chapters: [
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
    partNum: 8,
    partNumber: 'PART VIII',
    partTitle: 'Star Systems',
    tabLabel: 'Systems',
    chapters: [
      { file: 'centia/star-systems/index.html', title: 'Star Systems Overview' },
      { file: 'centia/star-systems/first-sphere/index.html', title: 'The First Sphere', layout: 'single-col' },
      { file: 'centia/star-systems/sol/index.html', title: 'The Sol System' }
    ]
  },
  {
    partNum: 9,
    partNumber: 'PART IX',
    partTitle: 'Technology & Equipment',
    tabLabel: 'Technology',
    chapters: [
      { file: 'centia/technology/index.html', title: 'Technology Overview' },
      { file: 'centia/technology/clothing/index.html', title: 'Clothing & Suits' },
      { file: 'centia/technology/communications/index.html', title: 'Communications' },
      { file: 'centia/technology/computer/index.html', title: 'Computers & Implants' },
      { file: 'centia/technology/defense/index.html', title: 'Defense & Armour' },
      { file: 'centia/technology/equipment/index.html', title: 'General Equipment' },
      { file: 'centia/technology/equipment-tables/index.html', title: 'Equipment Tables', layout: 'single-col' },
      { file: 'centia/technology/medical/index.html', title: 'Medical Technology' },
      { file: 'centia/technology/sensors/index.html', title: 'Sensors' },
      { file: 'centia/technology/starships/index.html', title: 'Starships' },
      { file: 'centia/technology/transportation/index.html', title: 'Transportation' },
      { file: 'centia/technology/weapons/index.html', title: 'Weapons' }
    ]
  },
  {
    partNum: 10,
    partNumber: 'PART X',
    partTitle: 'Fiction & Universe Stories',
    tabLabel: 'Stories',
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

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

function startAssetServer(getCurrentHtml) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/render.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(getCurrentHtml());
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

// Authentic Genesis v3 calligraphic "g" emblem (extracted from gemini-svg.svg) for Part Dividers
const GENESIS_SPIRAL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="368 4 62 98" width="44" height="70" style="display:block;margin:0 auto;">
  <g fill="#000000">
    <path d="M 422.11 44.42 C 422.89 72.86 413.87 97.13 375.72 98.00 Q 383.87 93.84 389.08 86.03 C 406.42 81.01 416.82 68.52 419.25 52.74 C 413.87 57.94 407.28 60.54 399.65 60.54 C 385.38 60.54 373.82 48.89 373.82 34.53 C 373.82 19.88 385.38 8.00 399.65 8.00 C 412.14 8.00 419.77 16.84 422.11 29.50 L 421.76 29.59 C 419.08 19.62 411.45 13.55 401.04 13.55 C 389.65 13.55 380.40 23.10 380.40 34.88 C 380.40 46.84 389.80 56.55 401.39 56.55 C 411.10 56.55 418.21 51.53 421.81 44.42 Z" />
    <circle cx="422.20" cy="37.31" r="3.99" />
  </g>
</svg>`;

/**
 * Builds the authentic Genesis v3 SVG running header for every chapter page
 * using the exact vector geometry from gemini-svg.svg.
 */
function buildChapterHeaderTemplate(chapterTitle, partTabLabel) {
  const safeChapter = escapeHtml(chapterTitle);
  const safePart = escapeHtml(partTabLabel);
  const leftFontSize = chapterTitle.length > 26 ? 17 : chapterTitle.length > 18 ? 20 : 25;
  const leftTextY = leftFontSize === 25 ? 62 : leftFontSize === 20 ? 60 : 59;

  return `
    <div style="width:100%;padding:8px 46px 0 56px;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 90" style="width:100%;height:auto;display:block;">
        <g id="left-panel">
          <g stroke="#000000" stroke-width="0.75">
            <line x1="10" y1="50" x2="31" y2="71" />
            <line x1="30" y1="35" x2="66" y2="71" />
            <line x1="65" y1="35" x2="101" y2="71" />
            <line x1="100" y1="35" x2="136" y2="71" />
            <line x1="135" y1="35" x2="171" y2="71" />
            <line x1="170" y1="35" x2="206" y2="71" />
            <line x1="205" y1="35" x2="241" y2="71" />
            <line x1="240" y1="35" x2="276" y2="71" />
            <line x1="275" y1="35" x2="311" y2="71" />
            <line x1="310" y1="35" x2="346" y2="71" />
            <line x1="345" y1="35" x2="375" y2="65" />
          </g>
          <rect x="10" y="35" width="365" height="36" fill="none" stroke="#000000" stroke-width="1" />
          <line x1="10" y1="76.5" x2="375" y2="76.5" stroke="#000000" stroke-width="1.25" />
          <text x="26" y="${leftTextY}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="${leftFontSize}" font-weight="700" fill="#000000">${safeChapter}</text>
        </g>

        <g id="genesis-logo" fill="#000000" transform="translate(169.394, 25.199) scale(0.576389)">
          <path id="genesis-g-body" d="M 422.11 44.42 C 422.89 72.86 413.87 97.13 375.72 98.00 Q 383.87 93.84 389.08 86.03 C 406.42 81.01 416.82 68.52 419.25 52.74 C 413.87 57.94 407.28 60.54 399.65 60.54 C 385.38 60.54 373.82 48.89 373.82 34.53 C 373.82 19.88 385.38 8.00 399.65 8.00 C 412.14 8.00 419.77 16.84 422.11 29.50 L 421.76 29.59 C 419.08 19.62 411.45 13.55 401.04 13.55 C 389.65 13.55 380.40 23.10 380.40 34.88 C 380.40 46.84 389.80 56.55 401.39 56.55 C 411.10 56.55 418.21 51.53 421.81 44.42 Z" />
          <circle id="genesis-g-dot" cx="422.20" cy="37.31" r="3.99" />
        </g>

        <g id="right-panel">
          <g stroke="#000000" stroke-width="0.75">
            <line x1="425" y1="65" x2="455" y2="35" />
            <line x1="454" y1="71" x2="490" y2="35" />
            <line x1="489" y1="71" x2="525" y2="35" />
            <line x1="524" y1="71" x2="560" y2="35" />
            <line x1="559" y1="71" x2="595" y2="35" />
            <line x1="594" y1="71" x2="630" y2="35" />
            <line x1="629" y1="71" x2="665" y2="35" />
            <line x1="664" y1="71" x2="700" y2="35" />
            <line x1="699" y1="71" x2="735" y2="35" />
            <line x1="734" y1="71" x2="770" y2="35" />
            <line x1="769" y1="71" x2="790" y2="50" />
          </g>
          <rect x="425" y="35" width="365" height="36" fill="none" stroke="#000000" stroke-width="1" />
          <line x1="425" y1="76.5" x2="790" y2="76.5" stroke="#000000" stroke-width="1.25" />
          <text x="774" y="62" text-anchor="end" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="25" font-weight="700" fill="#000000">${safePart}</text>
        </g>
      </svg>
    </div>
  `;
}

// Authentic Genesis calligraphic "g" emblem (gold-foil variant for the Version 2 black binder cover)
const GENESIS_COVER_GOLD_G_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="368 4 62 98" width="210" height="332" style="display:block;margin:0 auto;">
  <defs>
    <linearGradient id="binderGoldFoil" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#d7bc7d" />
      <stop offset="48%" stop-color="#bfa05a" />
      <stop offset="100%" stop-color="#9e8040" />
    </linearGradient>
  </defs>
  <g fill="url(#binderGoldFoil)">
    <path d="M 422.11 44.42 C 422.89 72.86 413.87 97.13 375.72 98.00 Q 383.87 93.84 389.08 86.03 C 406.42 81.01 416.82 68.52 419.25 52.74 C 413.87 57.94 407.28 60.54 399.65 60.54 C 385.38 60.54 373.82 48.89 373.82 34.53 C 373.82 19.88 385.38 8.00 399.65 8.00 C 412.14 8.00 419.77 16.84 422.11 29.50 L 421.76 29.59 C 419.08 19.62 411.45 13.55 401.04 13.55 C 389.65 13.55 380.40 23.10 380.40 34.88 C 380.40 46.84 389.80 56.55 401.39 56.55 C 411.10 56.55 418.21 51.53 421.81 44.42 Z" />
    <circle cx="422.20" cy="37.31" r="3.99" />
  </g>
</svg>`;

// Authentic Version 2 binder gold-foil IUV publisher mark (solid serif I, half-outlined U, outlined V)
const GENESIS_COVER_IUV_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 66" width="108" height="44" style="display:block;">
  <defs>
    <linearGradient id="iuvGoldFoil" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#d7bc7d" />
      <stop offset="50%" stop-color="#bfa05a" />
      <stop offset="100%" stop-color="#9e8040" />
    </linearGradient>
  </defs>
  <g font-family="Georgia, 'Times New Roman', serif" font-size="56" font-weight="700" letter-spacing="1">
    <text x="4" y="54" fill="url(#iuvGoldFoil)">I</text>
    <text x="34" y="54" fill="url(#iuvGoldFoil)">U</text>
    <text x="34" y="54" fill="none" stroke="#0d0e10" stroke-width="2.2" transform="translate(2.5,-0.5)">U</text>
    <text x="34" y="54" fill="none" stroke="url(#iuvGoldFoil)" stroke-width="1.35">U</text>
    <text x="86" y="54" fill="none" stroke="url(#iuvGoldFoil)" stroke-width="2.2">V</text>
  </g>
</svg>`;

function buildCoverHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 8.5in;
      height: 11in;
      background: #0d0e10;
      color: #c5a869;
      font-family: Georgia, "Times New Roman", Times, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      overflow: hidden;
    }
    .binder-cover {
      position: relative;
      width: 8.5in;
      height: 11in;
      background:
        radial-gradient(ellipse at 50% 34%, rgba(255, 255, 255, 0.045) 0%, rgba(0, 0, 0, 0) 64%),
        linear-gradient(155deg, #16181c 0%, #0d0e10 46%, #090a0c 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 0.9in 0.85in 1.15in 0.85in;
    }
    /* Subtle gold debossed hairline border framing the vinyl cover */
    .binder-cover::before {
      content: "";
      position: absolute;
      inset: 0.34in;
      border: 0.75pt solid rgba(197, 168, 105, 0.22);
      pointer-events: none;
    }
    .binder-emblem {
      margin-bottom: 0.42in;
    }
    .binder-wordmark {
      text-align: center;
      width: 4.55in;
    }
    .binder-title-row {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      line-height: 0.86;
      color: #c5a869;
      letter-spacing: 0.03em;
    }
    .binder-cap-g,
    .binder-cap-s {
      font-size: 62pt;
      font-weight: 400;
      line-height: 0.88;
    }
    .binder-mid-stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 2px;
    }
    .binder-mid-letters {
      font-size: 46pt;
      font-weight: 400;
      line-height: 0.94;
      letter-spacing: 0.055em;
    }
    .binder-subtitle {
      margin-top: 3pt;
      font-size: 10.6pt;
      font-weight: 400;
      letter-spacing: 0.095em;
      text-transform: uppercase;
      color: #c5a869;
      white-space: nowrap;
    }
    .binder-rule {
      width: 4.35in;
      height: 1.8pt;
      background: linear-gradient(90deg, #9e8040 0%, #d7bc7d 50%, #9e8040 100%);
      margin: 10pt auto 0 auto;
    }
    .binder-edition-tag {
      margin-top: 0.42in;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 8.5pt;
      font-weight: 600;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: rgba(197, 168, 105, 0.72);
    }
    .binder-footer-left {
      position: absolute;
      left: 0.68in;
      bottom: 0.62in;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 7.5pt;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(197, 168, 105, 0.58);
      line-height: 1.55;
    }
    .binder-iuv-mark {
      position: absolute;
      right: 0.64in;
      bottom: 0.56in;
    }
  </style>
</head>
<body>
  <section class="binder-cover">
    <div class="binder-emblem">${GENESIS_COVER_GOLD_G_SVG}</div>
    <div class="binder-wordmark">
      <div class="binder-title-row">
        <span class="binder-cap-g">G</span>
        <span class="binder-mid-stack">
          <span class="binder-mid-letters">ENESI</span>
          <span class="binder-subtitle">The Role-Playing Game</span>
        </span>
        <span class="binder-cap-s">S</span>
      </div>
      <div class="binder-rule"></div>
    </div>
    <div class="binder-edition-tag">Original Canon Edition</div>
    <div class="binder-footer-left">
      &copy; Inkeptum Ultra Visio<br />
      genesisrpg.com &bull; TheEngine.com
    </div>
    <div class="binder-iuv-mark">${GENESIS_COVER_IUV_SVG}</div>
  </section>
</body>
</html>`;
}

function buildTocHtml() {
  const tocBlocks = BOOK_PARTS.map((part) => {
    const items = part.chapters.map((ch) => `<li>${escapeHtml(ch.title)}</li>`).join('\n');
    return `
      <div class="toc-part">
        <h3><span class="toc-part-num">${part.partNum}</span> ${escapeHtml(part.partNumber)}: ${escapeHtml(part.partTitle)}</h3>
        <ul>${items}</ul>
      </div>
    `;
  }).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0.72in 0.65in; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: #ffffff; color: #111111; font-family: "Times New Roman", Times, Georgia, serif; }
    .book-toc { page-break-after: auto; }
    .toc-edition-banner {
      border: 1px solid #333333;
      background: #f7f7f5;
      padding: 0.14in 0.2in;
      font-size: 8.6pt;
      line-height: 1.45;
      color: #222222;
      margin: 0 0 14px 0;
    }
    .toc-heading {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 18pt;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      border-bottom: 2px solid #111111;
      padding-bottom: 6px;
      margin: 0 0 12px 0;
    }
    .toc-grid { column-count: 2; column-gap: 0.35in; }
    .toc-part { break-inside: avoid; page-break-inside: avoid; margin-bottom: 12px; }
    .toc-part h3 {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 9.2pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 0 0 4px 0;
      border-bottom: 1px solid #888888;
      padding-bottom: 2px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .toc-part-num {
      display: inline-block;
      background: #111111;
      color: #ffffff;
      font-size: 8pt;
      padding: 1px 5px;
      line-height: 1.2;
    }
    .toc-part ul { margin: 0; padding-left: 16px; font-size: 8.8pt; line-height: 1.38; }
  </style>
</head>
<body>
  <section class="book-toc">
    <h1 class="toc-heading">Table of Contents</h1>
    <div class="toc-edition-banner">
      <strong>Print-Ready Original Canon Edition</strong> &mdash; Compiled from <em>Caudex Regulum</em>, <em>Caudex Centia</em>, and <em>Caudex Universum</em> in the classic two-column binder print layout (with OCR fixes, typographical corrections, and remastered anatomical plates preserved; free of digital <code>/machina/</code> web overlays). Styled after the original 1990 Inkeptum Ultra Visio (IUV) black &amp; gold-foil three-ring binder.
    </div>
    <div class="toc-grid">${tocBlocks}</div>
  </section>
</body>
</html>`;
}

function buildPartDividerHtml(part) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0.72in 0.65in; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: #ffffff; color: #111111; }
    .book-part-divider {
      min-height: 9.2in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      border-top: 2px solid #111111;
      border-bottom: 2px solid #111111;
    }
    .part-spiral { margin-bottom: 18px; transform: scale(1.45); }
    .part-kicker {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 12pt;
      font-weight: 700;
      letter-spacing: 0.25em;
      color: #333333;
      margin-bottom: 10px;
    }
    .part-title {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 26pt;
      font-weight: 900;
      margin: 0 0 16px 0;
      color: #000000;
    }
    .part-rule { width: 2.4in; height: 2px; background: #111111; }
    .part-chapters {
      margin-top: 24px;
      font-family: "Times New Roman", Times, Georgia, serif;
      font-size: 10pt;
      color: #444444;
      max-width: 4.8in;
      line-height: 1.55;
    }
  </style>
</head>
<body>
  <section class="book-part-divider">
    <div class="part-spiral">${GENESIS_SPIRAL_SVG}</div>
    <div class="part-kicker">${escapeHtml(part.partNumber)} &mdash; SECTION ${part.partNum}</div>
    <h1 class="part-title">${escapeHtml(part.partTitle)}</h1>
    <div class="part-rule"></div>
    <div class="part-chapters">${part.chapters.map((c) => escapeHtml(c.title)).join(' &bull; ')}</div>
  </section>
</body>
</html>`;
}

function buildFullPageSheetsHtml(baseUrl, normalizedBody) {
  const imgTags = [...normalizedBody.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const pages = imgTags
    .map(
      (tag, idx) =>
        `<section class="sheet-page${idx < imgTags.length - 1 ? ' sheet-break' : ''}">${tag}</section>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    .sheet-page {
      width: 8.5in;
      height: 11in;
      padding: 0.25in;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .sheet-break {
      page-break-after: always;
      break-after: page;
    }
    .sheet-page img {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
  </style>
</head>
<body>
  ${pages}
</body>
</html>`;
}

function buildChapterHtml(baseUrl, normalizedBody, layoutMode, isRaceChapter = false) {
  const isTwoCol = layoutMode !== 'single-col';
  const bodyClasses = [
    'chapter-body',
    isTwoCol ? 'two-col' : 'single-col',
    isRaceChapter ? 'is-race-chapter' : ''
  ].filter(Boolean).join(' ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page {
      size: letter portrait;
      margin: 1.04in 0.68in 0.76in 0.86in;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111111;
      font-family: "Times New Roman", Times, Georgia, serif;
      font-size: 9.4pt;
      line-height: 1.38;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .chapter-body.two-col {
      column-count: 2;
      column-gap: 0.28in;
      column-fill: auto;
    }

    .chapter-body.single-col {
      column-count: 1;
    }

    /* Classic 1988 subheadings: crisp thin rule ABOVE bold sans-serif heading */
    .chapter-body h1,
    .chapter-body h2,
    .chapter-body h3,
    .chapter-body h4,
    .chapter-body h5 {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      color: #111111;
      text-align: left;
      text-indent: 0;
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }

    .chapter-body h2 {
      font-size: 9.8pt;
      font-weight: 700;
      border-top: 0.8pt solid #111111;
      padding-top: 3.5pt;
      margin: 10pt 0 4.5pt 0;
    }

    .chapter-body h3 {
      font-size: 9.2pt;
      font-weight: 700;
      border-top: 0.6pt solid #555555;
      padding-top: 3pt;
      margin: 8.5pt 0 4pt 0;
    }

    .chapter-body h4,
    .chapter-body h5 {
      font-size: 8.8pt;
      font-weight: 700;
      margin: 7pt 0 3pt 0;
    }

    .chapter-body > h2:first-child,
    .chapter-body > h3:first-child {
      margin-top: 0;
    }

    /* Justified classic book paragraphs with first-line indent */
    .chapter-body p {
      margin: 0 0 5.5pt 0;
      text-align: justify;
      hyphens: auto;
      -webkit-hyphens: auto;
      text-indent: 1.55em;
      orphans: 3;
      widows: 3;
    }

    /* Paragraphs that only contain an image or lead-in label shouldn't indent */
    .chapter-body p.no-indent,
    .chapter-body p.era-subtitle,
    .chapter-body p.history-coda,
    .chapter-body li p,
    .chapter-body blockquote p,
    .chapter-body td p,
    .chapter-body th p,
    .chapter-body figcaption p {
      text-indent: 0;
    }

    .chapter-body p.era-subtitle {
      font-style: italic;
      font-size: 8.8pt;
      color: #333333;
      border-left: 1.5pt solid #666666;
      padding-left: 6pt;
      margin: 0 0 6pt 0;
      text-align: left;
      break-after: avoid;
      page-break-after: avoid;
    }

    .chapter-body p.history-coda {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 12pt;
      font-weight: 700;
      margin: 10pt 0 6pt 0;
      text-align: left;
      break-after: avoid;
      page-break-after: avoid;
    }

    .chapter-body ul,
    .chapter-body ol {
      margin: 3pt 0 6pt 0;
      padding-left: 14pt;
      text-align: left;
    }
    .chapter-body li {
      margin-bottom: 2.5pt;
      orphans: 2;
      widows: 2;
    }

    .chapter-body blockquote {
      margin: 6pt 0 7pt 0;
      padding: 4pt 8pt;
      border-left: 1.5pt solid #333333;
      font-style: italic;
      background: #f8f8f6;
      break-inside: avoid;
    }

    a { color: #111111; text-decoration: none; }

    img {
      max-width: 100%;
      max-height: 4.6in;
      height: auto;
      display: block;
      margin: 6pt auto;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .single-col img {
      max-height: 7.4in;
    }

    /* Race chapters: Hero in upper-right corner of Page 1, aligned to the 2-column grid */
    .race-top-band {
      column-span: all;
      -webkit-column-span: all;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: 0.28in;
      align-items: start;
      margin-bottom: 6pt;
    }
    .race-top-left > h2:first-child,
    .race-top-left > h3:first-child {
      margin-top: 0;
    }
    .race-top-right {
      display: flex;
      justify-content: flex-end;
      align-items: flex-start;
    }
    .race-top-right .race-hero-image {
      width: 100%;
      margin: 0;
      text-align: right;
    }
    .race-top-right .race-hero-image img {
      width: 100%;
      max-width: 100%;
      max-height: 8.85in;
      height: auto;
      object-fit: contain;
      margin: 0;
      display: block;
    }
    .chapter-body.is-race-chapter img:not(.race-hero-img) {
      max-height: 2.35in;
      max-width: 82%;
      margin: 5pt auto;
    }
    .chapter-body.is-race-chapter .span-all img:not(.race-hero-img) {
      max-height: 2.1in;
      max-width: 84%;
    }

    figure,
    .note,
    .figure-keep {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    figcaption {
      break-before: avoid;
      page-break-before: avoid;
      text-indent: 0;
      font-size: 8.4pt;
      margin-top: 4pt;
    }

    /* Elements that should span both columns cleanly */
    .span-all {
      column-span: all;
      -webkit-column-span: all;
    }
    .span-all img {
      max-height: 5.8in;
    }
    .span-all.full-width-plate img {
      width: 100%;
      max-width: 100%;
      max-height: 7.6in;
      height: auto;
    }
    img.tall-column-plate {
      width: 100%;
      max-width: 100%;
      height: 8.1in;
      max-height: 8.1in;
      object-fit: contain;
      margin: 4pt auto 0 auto;
    }

    .psf-branch-emblem-block {
      display: flex;
      flex-direction: row;
      gap: 10px;
      align-items: flex-start;
      margin: 6pt 0 8pt 0;
      break-inside: avoid;
    }
    .psf-branch-emblem-img {
      width: 62px !important;
      height: 62px !important;
      margin: 0 !important;
      flex-shrink: 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 6pt 0 9pt 0;
      font-size: 7.8pt;
      line-height: 1.28;
      text-align: left;
    }
    table.compact-col-table {
      font-size: 7.1pt;
      line-height: 1.22;
      margin: 4pt 0 8pt 0;
    }
    table.compact-col-table th,
    table.compact-col-table td {
      padding: 2pt 2.5pt;
    }
    table.keep-table-together,
    .table-group.keep-table-together {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .table-heading-lock {
      break-after: avoid;
      page-break-after: avoid;
    }
    table.table-after-heading {
      break-before: avoid;
      page-break-before: avoid;
    }
    table.table-after-heading tbody tr:nth-child(-n+2) {
      break-after: avoid;
      page-break-after: avoid;
    }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td {
      border: 0.75pt solid #333333;
      padding: 2.5pt 4pt;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #e9e9e9;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-weight: 700;
    }
    tbody tr:nth-child(even) td { background: #fafafa; }

    hr {
      border: none;
      border-top: 0.75pt solid #888888;
      margin: 8pt 0;
    }

    .forward-credits-grid {
      column-span: all;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    /* Hide legacy web section link lists at bottom of overview pages */
    #docs-section-items,
    .docs-section-items {
      display: none !important;
    }
  </style>
</head>
<body>
  <div class="${bodyClasses}">
    ${normalizedBody}
  </div>
</body>
</html>`;
}

async function cleanAndOptimizeDom(page, isTwoCol) {
  return page.evaluate(async (twoCol) => {
    const removeSelectors = [
      '.canon-methods-box',
      '.machina-callout',
      '.canon-download-block',
      '.v2-binder-archive',
      '.v2-binder-lightbox',
      '.regulum-plus-block',
      '.dramatis-personae',
      '.universe-dossier-section',
      '.universe-dossiers-section',
      '.universe-dossiers-header',
      '.universe-dossiers-subhead',
      '.universe-dossiers-all',
      '.universe-dossier-grid',
      '.psf-subbranch-strip',
      '.psf-heraldry-grid',
      '.mcp-demo-hero',
      '.mcp-snippet-bar',
      '#docs-section-items',
      '.docs-section-items',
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

    for (const id of ['psf-heraldry', 'occupation-heraldry']) {
      const heading = document.getElementById(id);
      if (heading) {
        const next = heading.nextElementSibling;
        if (next && next.tagName === 'P') next.remove();
        heading.remove();
        removed++;
      }
    }

    // Remove broken images & print-optimize raster images to JPEG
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

      const w = img.naturalWidth;
      const h = img.naturalHeight;

      // Explicit full-page-width illustrations (e.g. Thermozine cartoon & Combat Example "Noel" cartoon)
      const isForcedFullWidth = /(?:Wehavethebiotechnology|Noel)\./i.test(img.src);
      // Explicit full-column-height portrait illustrations (e.g. Character Generation eye-patch portrait on 2-10)
      if (/Genesis-v2-Scan-178\./i.test(img.src)) {
        img.classList.add('tall-column-plate');
      }

      // Span wide landscape diagrams/maps (or explicit full-width plates) across both columns
      if (twoCol && (isForcedFullWidth || (w >= 600 && w / Math.max(1, h) >= 1.55))) {
        const parentNote = img.closest('.note');
        const parentFig = img.closest('figure');
        const parentP = img.closest('p');
        if (parentNote) {
          parentNote.classList.add('span-all', 'no-indent');
          if (isForcedFullWidth) parentNote.classList.add('full-width-plate');
        } else if (parentFig) {
          parentFig.classList.add('span-all', 'no-indent');
          if (isForcedFullWidth) parentFig.classList.add('full-width-plate');
        } else if (parentP && parentP.textContent.trim().length === 0) {
          parentP.classList.add('span-all', 'no-indent');
          if (isForcedFullWidth) parentP.classList.add('full-width-plate');
        } else if (parentP && parentP.parentNode) {
          // Paragraph contains both prose AND a wide image: extract the image so prose stays in 2 columns!
          const wrap = document.createElement('div');
          wrap.className = isForcedFullWidth ? 'span-all no-indent full-width-plate' : 'span-all no-indent';
          parentP.parentNode.insertBefore(wrap, parentP.nextSibling);
          wrap.appendChild(img);
        } else {
          img.classList.add('span-all');
          if (isForcedFullWidth) img.classList.add('full-width-plate');
        }
      }

      if (/\.svg(\?|$)/i.test(img.src)) continue;

      try {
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
        img.src = canvas.toDataURL('image/jpeg', 0.72);
        optimized++;
      } catch {
        // Leave untouched if canvas export fails
      }
    }

    // Normalize all tables for print pagination:
    // 1. Ensure leading header rows live inside <thead> so Chromium repeats them on page splits
    // 2. Keep any table that fits on a single page intact (break-inside: avoid)
    // 3. In 2-column mode, auto-span wide tables (>= 4 columns) so data isn't cramped
    for (const table of document.querySelectorAll('table')) {
      if (!table.querySelector('thead')) {
        const tbody = table.querySelector('tbody') || table;
        const rows = Array.from(tbody.children).filter((el) => el.tagName === 'TR');
        if (rows.length >= 2) {
          const headerRows = [];
          for (const row of rows) {
            const cells = Array.from(row.children).filter((c) => c.tagName === 'TH' || c.tagName === 'TD');
            const isThRow = cells.length > 0 && cells.every((c) => c.tagName === 'TH');
            const isBoldFirstRow =
              headerRows.length === 0 &&
              cells.length > 0 &&
              cells.every((c) => {
                const text = c.textContent.trim();
                if (!text) return true;
                const bold = c.querySelector('strong, b');
                return bold && bold.textContent.trim().length >= text.length * 0.8;
              });
            if (isThRow || isBoldFirstRow) {
              headerRows.push(row);
            } else {
              break;
            }
          }
          if (headerRows.length > 0 && headerRows.length < rows.length) {
            const thead = document.createElement('thead');
            for (const hr of headerRows) {
              thead.appendChild(hr);
            }
            table.insertBefore(thead, table.firstChild);
          }
        }
      }

      if (twoCol) {
        const firstRow = table.querySelector('tr');
        const colCount = firstRow ? firstRow.children.length : 0;
        if (colCount >= 4) {
          // Keep compact numeric/short-label tables (like Nixole's attribute & skill roll tables)
          // inside their own column so they stay directly beneath their explaining paragraph
          const headerCells = firstRow ? Array.from(firstRow.children) : [];
          const totalHeaderChars = headerCells.reduce((s, c) => s + c.textContent.trim().length, 0);
          const allCells = Array.from(table.querySelectorAll('th, td'));
          const maxCellChars = allCells.reduce((m, c) => Math.max(m, c.textContent.trim().length), 0);
          const fitsInColumn = colCount <= 7 && totalHeaderChars <= 48 && maxCellChars <= 18;
          if (fitsInColumn) {
            table.classList.add('compact-col-table');
          } else {
            const wrapper = table.closest('.responsive-table, .table-wrapper');
            if (wrapper) {
              wrapper.classList.add('span-all');
            } else {
              table.classList.add('span-all');
            }
          }
        }
      }

      // If the table fits within one printable page (~8.2in / 790px), keep all its rows together
      // AND group any immediately preceding table heading(s) with the table so titles are never orphaned
      const tableContainer = table.closest('.responsive-table, .table-wrapper') || table;
      const tableRect = tableContainer.getBoundingClientRect();
      const precedingHeadings = [];
      let prev = tableContainer.previousElementSibling;
      // Include an optional short table subtitle/lead-in <p> (e.g. "Course Duration in Years based on Intellect:")
      if (
        prev &&
        prev.tagName === 'P' &&
        prev.querySelectorAll('img').length === 0 &&
        prev.textContent.trim().length > 0 &&
        prev.textContent.trim().length <= 140
      ) {
        precedingHeadings.unshift(prev);
        prev = prev.previousElementSibling;
      }
      while (prev && /^H[1-5]$/.test(prev.tagName)) {
        precedingHeadings.unshift(prev);
        prev = prev.previousElementSibling;
      }

      const headingsHeight = precedingHeadings.reduce(
        (sum, h) => sum + (h.getBoundingClientRect().height || 0),
        0
      );

      if (tableRect.height > 0 && tableRect.height + headingsHeight <= 790) {
        if (precedingHeadings.length > 0 && tableContainer.parentNode) {
          const group = document.createElement('div');
          group.className = 'table-group keep-table-together';
          if (tableContainer.classList.contains('span-all')) {
            group.classList.add('span-all');
          }
          tableContainer.parentNode.insertBefore(group, precedingHeadings[0]);
          for (const h of precedingHeadings) {
            h.classList.add('table-heading-lock');
            group.appendChild(h);
          }
          group.appendChild(tableContainer);
        } else {
          table.classList.add('keep-table-together');
        }
      } else if (precedingHeadings.length > 0) {
        // Multi-page table: lock the heading(s) to the table header and first few rows
        for (const h of precedingHeadings) {
          h.classList.add('table-heading-lock');
        }
        table.classList.add('table-after-heading');
      }
    }

    // Remove empty <p> tags, stray "---" separators, "Here are the sections of this book:" web artifacts,
    // and mark image-only <p> as no-indent
    const bodyElForClean = document.querySelector('.chapter-body');
    if (bodyElForClean) {
      for (const node of Array.from(bodyElForClean.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE && /^[-–—_]{2,}$/.test(node.textContent.trim())) {
          node.remove();
        }
      }
    }
    for (const p of document.querySelectorAll('p')) {
      const hasImg = p.querySelectorAll('img').length > 0;
      const txt = p.textContent.trim();
      if (
        (!txt && !hasImg) ||
        (!hasImg && /^[-–—_]{2,}$/.test(txt)) ||
        (!hasImg && /^here are the sections of this (?:book|section|chapter)\s*:?$/i.test(txt))
      ) {
        p.remove();
        removed++;
      } else if (hasImg && !txt) {
        p.classList.add('no-indent');
      }
    }

    // Remove trailing <hr> elements at the very end of a chapter to prevent blank trailing pages
    if (bodyElForClean) {
      while (bodyElForClean.lastElementChild && bodyElForClean.lastElementChild.tagName === 'HR') {
        bodyElForClean.lastElementChild.remove();
      }
    }

    // Keep short caption/note <p> elements glued to their preceding image block so they never orphan
    for (const p of Array.from(document.querySelectorAll('.chapter-body > p.no-indent'))) {
      if (p.querySelectorAll('img').length === 0) continue;
      const next = p.nextElementSibling;
      if (
        next &&
        next.tagName === 'P' &&
        next.querySelectorAll('img').length === 0 &&
        next.textContent.trim().length > 0 &&
        next.textContent.trim().length <= 160 &&
        p.parentNode
      ) {
        const wrap = document.createElement('div');
        wrap.className = 'figure-keep';
        if (p.classList.contains('span-all')) wrap.classList.add('span-all');
        p.parentNode.insertBefore(wrap, p);
        wrap.appendChild(p);
        next.classList.add('no-indent');
        wrap.appendChild(next);
      }
    }

    // Ensure all newly assigned data-URL images finish decoding BEFORE measuring hero height
    await Promise.all(
      Array.from(document.querySelectorAll('img')).map((img) =>
        img.decode ? img.decode().catch(() => {}) : Promise.resolve()
      )
    );

    // For race chapters, place .race-hero-image in the upper-right corner of Page 1
    // aligned to Column 2 beside the opening Physiology prose, with secondary images smaller than Hero
    const heroBox = document.querySelector('.chapter-body.is-race-chapter .race-hero-image');
    if (heroBox) {
      const heroImg = heroBox.querySelector('img');
      if (heroImg) heroImg.classList.add('race-hero-img');

      const bodyEl = document.querySelector('.chapter-body');
      const band = document.createElement('div');
      band.className = 'race-top-band';
      const leftCol = document.createElement('div');
      leftCol.className = 'race-top-left';
      const rightCol = document.createElement('div');
      rightCol.className = 'race-top-right';

      heroBox.remove();
      rightCol.appendChild(heroBox);
      band.appendChild(leftCol);
      band.appendChild(rightCol);
      bodyEl.insertBefore(band, bodyEl.firstChild);

      // Wrap any bare text nodes at the top of .chapter-body into <p> so layout flows cleanly
      for (const node of Array.from(bodyEl.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          const p = document.createElement('p');
          p.textContent = node.textContent.trim();
          bodyEl.replaceChild(p, node);
        }
      }

      // Measure actual decoded full-column hero height and balance leftCol alongside it
      const targetHeight = Math.max(520, Math.min(845, rightCol.getBoundingClientRect().height || 760));
      let nextEl = band.nextElementSibling;
      while (nextEl && leftCol.getBoundingClientRect().height < targetHeight - 20) {
        if (nextEl.querySelector && nextEl.querySelector('img')) break;
        const candidate = nextEl;
        nextEl = candidate.nextElementSibling;

        leftCol.appendChild(candidate);
        if (candidate.tagName === 'P' && leftCol.getBoundingClientRect().height > targetHeight + 16) {
          const fullText = candidate.textContent.replace(/\s+/g, ' ').trim();
          const sentences = fullText.split(/(?<=[.!?])\s+/);
          if (sentences.length > 2) {
            let kept = [];
            let splitIdx = 0;
            candidate.textContent = '';
            for (let i = 0; i < sentences.length; i++) {
              kept.push(sentences[i]);
              candidate.textContent = kept.join(' ');
              if (leftCol.getBoundingClientRect().height > targetHeight + 8 && i > 0) {
                kept.pop();
                candidate.textContent = kept.join(' ');
                splitIdx = i;
                break;
              }
              splitIdx = i + 1;
            }
            if (splitIdx > 0 && splitIdx < sentences.length) {
              const remainder = document.createElement('p');
              remainder.className = 'no-indent';
              remainder.textContent = sentences.slice(splitIdx).join(' ');
              bodyEl.insertBefore(remainder, nextEl);
            }
          }
          break;
        }
      }
    }

    const finalBodyEl = document.querySelector('.chapter-body');
    const hasContent = Boolean(
      finalBodyEl &&
      (finalBodyEl.textContent.trim().length > 0 || finalBodyEl.querySelectorAll('img, table').length > 0)
    );

    return {
      hasContent,
      images: document.querySelectorAll('img').length,
      optimizedImages: optimized,
      brokenImages: broken,
      removedWidgets: removed
    };
  }, isTwoCol);
}

/**
 * Stamps the authentic 1988 left-edge black thumb-index tab (e.g. "7 Races")
 * and bottom-left short horizontal rule + Part-Page number (e.g. "7-18")
 * directly onto a merged chapter page using pdf-lib.
 */
function stamp1988PageChrome(pdfPage, { partNum, tabLabel, pageInPart, fontBold, fontRegular, fontSerif }) {
  // Letter page = 612 x 792 pt
  const tabWidth = 28;
  const tabHeight = 104;
  const tabX = 12;
  // Step progressively down the left edge across Parts 1..10
  const tabY = Math.max(96, 566 - (partNum - 1) * 48);

  // Solid black thumb-index rectangle
  pdfPage.drawRectangle({
    x: tabX,
    y: tabY,
    width: tabWidth,
    height: tabHeight,
    color: rgb(0.08, 0.08, 0.08)
  });

  // Rotated 90deg counterclockwise white Part Number (bottom of tab) + Part Label (above number)
  const numStr = String(partNum);
  const numSize = 18;
  const labelSize = 9.5;
  const numWidth = fontBold.widthOfTextAtSize(numStr, numSize);

  pdfPage.drawText(numStr, {
    x: tabX + 20,
    y: tabY + 10,
    size: numSize,
    font: fontBold,
    color: rgb(1, 1, 1),
    rotate: degrees(90)
  });

  pdfPage.drawText(tabLabel, {
    x: tabX + 19,
    y: tabY + 16 + numWidth,
    size: labelSize,
    font: fontRegular,
    color: rgb(1, 1, 1),
    rotate: degrees(90)
  });

  // Bottom-left short horizontal rule + "Part-Page" number (e.g. "7-18")
  const footerRuleX = 62;
  const footerRuleY = 44;
  pdfPage.drawLine({
    start: { x: footerRuleX, y: footerRuleY },
    end: { x: footerRuleX + 74, y: footerRuleY },
    thickness: 0.75,
    color: rgb(0.1, 0.1, 0.1)
  });

  pdfPage.drawText(`${partNum}-${pageInPart}`, {
    x: footerRuleX + 8,
    y: footerRuleY - 12,
    size: 9.5,
    font: fontSerif,
    color: rgb(0.1, 0.1, 0.1)
  });
}

async function appendPdfBytes(mergedPdf, bytes, onEachPage) {
  const srcDoc = await PDFDocument.load(bytes);
  const indices = srcDoc.getPageIndices();
  const copiedPages = await mergedPdf.copyPages(srcDoc, indices);
  for (const p of copiedPages) {
    if (onEachPage) onEachPage(p);
    mergedPdf.addPage(p);
  }
  return copiedPages.length;
}

async function main() {
  let currentHtml = '';
  const { server, baseUrl } = await startAssetServer(() => currentHtml);
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    const mergedPdf = await PDFDocument.create();
    mergedPdf.setTitle('Genesis: The Role Playing Game — Original Canon Edition');
    mergedPdf.setAuthor('Inkeptum Ultra Visio');
    mergedPdf.setSubject('Classic 1988 Two-Column Print-Ready Rulebook');

    const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);
    const fontSerif = await mergedPdf.embedFont(StandardFonts.TimesRoman);

    // 1a. Render Full-Bleed Version 2 Black & Gold-Foil Binder Cover
    currentHtml = buildCoverHtml();
    await page.goto(`${baseUrl}/render.html`, { waitUntil: 'networkidle', timeout: 60000 });
    const coverBytes = await page.pdf({
      format: 'Letter',
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: '0in', bottom: '0in', left: '0in', right: '0in' }
    });
    await appendPdfBytes(mergedPdf, coverBytes);

    // 1b. Render Table of Contents (no running header/thumb tab)
    currentHtml = buildTocHtml();
    await page.goto(`${baseUrl}/render.html`, { waitUntil: 'networkidle', timeout: 60000 });
    const tocBytes = await page.pdf({
      format: 'Letter',
      printBackground: true,
      displayHeaderFooter: false,
      margin: { top: '0.72in', bottom: '0.72in', left: '0.65in', right: '0.65in' }
    });
    await appendPdfBytes(mergedPdf, tocBytes);

    let totalChapters = 0;
    let totalImages = 0;
    let totalOptimized = 0;
    let totalRemoved = 0;
    const allBroken = [];

    // 2. Render each Part Divider + Chapters with authentic 1988 chrome
    for (const part of BOOK_PARTS) {
      currentHtml = buildPartDividerHtml(part);
      await page.goto(`${baseUrl}/render.html`, { waitUntil: 'networkidle', timeout: 60000 });
      const dividerBytes = await page.pdf({
        format: 'Letter',
        printBackground: true,
        displayHeaderFooter: false,
        margin: { top: '0.72in', bottom: '0.72in', left: '0.65in', right: '0.65in' }
      });
      await appendPdfBytes(mergedPdf, dividerBytes);

      let pageInPart = 1;

      for (const ch of part.chapters) {
        const fullPath = path.join(srcDir, ch.file);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`Missing canonical chapter file: ${ch.file}`);
        }
        const raw = fs.readFileSync(fullPath, 'utf8');
        const { meta, body } = stripFrontmatter(raw);
        const chapterTitle = ch.title || meta.title || ch.file;
        const layoutMode = ch.layout || 'two-col';

        const normalizedBody = body
          .replace(/(src=["'])(?:\.\.\/)+images\//gi, `$1${baseUrl}/images/`)
          .replace(/(src=["'])\/images\//gi, `$1${baseUrl}/images/`)
          .replace(/loading=["']lazy["']/gi, 'loading="eager"');

        const isRaceChapter = ch.file.startsWith('centia/races/');
        const isFullPageSheets = layoutMode === 'full-page-sheets';

        if (isFullPageSheets) {
          currentHtml = buildFullPageSheetsHtml(baseUrl, normalizedBody);
          await page.goto(`${baseUrl}/render.html`, { waitUntil: 'networkidle', timeout: 90000 });
          const sheetImgs = await page.evaluate(async () => {
            const imgs = Array.from(document.querySelectorAll('img'));
            let optimized = 0;
            const MAX_DIM = 1600;
            for (const img of imgs) {
              if (!img.complete || img.naturalWidth === 0) continue;
              try {
                const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
                const tw = Math.max(1, Math.round(img.naturalWidth * scale));
                const th = Math.max(1, Math.round(img.naturalHeight * scale));
                const canvas = document.createElement('canvas');
                canvas.width = tw;
                canvas.height = th;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, tw, th);
                ctx.drawImage(img, 0, 0, tw, th);
                img.src = canvas.toDataURL('image/jpeg', 0.85);
                optimized++;
              } catch {
                // Keep original
              }
            }
            await Promise.all(
              imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))
            );
            return { images: imgs.length, optimizedImages: optimized };
          });
          totalChapters++;
          totalImages += sheetImgs.images;
          totalOptimized += sheetImgs.optimizedImages;

          const sheetBytes = await page.pdf({
            format: 'Letter',
            printBackground: true,
            displayHeaderFooter: false,
            margin: { top: '0in', bottom: '0in', left: '0in', right: '0in' }
          });

          const addedCount = await appendPdfBytes(mergedPdf, sheetBytes);
          pageInPart += addedCount;
          continue;
        }

        currentHtml = buildChapterHtml(baseUrl, normalizedBody, layoutMode, isRaceChapter);
        await page.goto(`${baseUrl}/render.html`, { waitUntil: 'networkidle', timeout: 90000 });

        const stats = await cleanAndOptimizeDom(page, layoutMode === 'two-col');
        if (!stats.hasContent) {
          continue;
        }
        totalChapters++;
        totalImages += stats.images;
        totalOptimized += stats.optimizedImages;
        totalRemoved += stats.removedWidgets;
        allBroken.push(...stats.brokenImages);

        const chapterBytes = await page.pdf({
          format: 'Letter',
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate: buildChapterHeaderTemplate(chapterTitle, part.tabLabel),
          footerTemplate: '<div></div>',
          margin: {
            top: '1.04in',
            bottom: '0.76in',
            left: '0.86in',
            right: '0.68in'
          }
        });

        await appendPdfBytes(mergedPdf, chapterBytes, (pdfPage) => {
          stamp1988PageChrome(pdfPage, {
            partNum: part.partNum,
            tabLabel: part.tabLabel,
            pageInPart,
            fontBold,
            fontRegular,
            fontSerif
          });
          pageInPart++;
        });
      }
    }

    const finalBytes = await mergedPdf.save({ useObjectStreams: true });
    const outPath = path.join(outDir, pdfFilename);
    fs.writeFileSync(outPath, finalBytes);
    fs.copyFileSync(outPath, path.join(publicOutDir, pdfFilename));

    const sizeMb = (finalBytes.length / (1024 * 1024)).toFixed(2);
    console.log(
      `Assembled ${totalChapters} canon chapters (${mergedPdf.getPageCount()} pages), ${totalImages} images (${totalOptimized} print-optimized JPEGs, stripped ${totalRemoved} web/machina widgets).`
    );
    if (allBroken.length > 0) {
      console.warn('Removed unreachable legacy images:', allBroken);
    }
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
