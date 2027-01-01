#!/usr/bin/env node
/**
 * Builds all 6 printable 4-page US Letter Free Zine PDFs:
 *   src/assets/downloads/zines/genesis_zine_01_dead_signal_at_sedna.pdf ... 06
 *
 * Features:
 * - Authentic 1988 analog hard sci-fi zine typography & layout
 * - Canonical 1988 race portrait next to every Pre-Generated Crew ID Dossier
 * - Scannable vector SVG QR codes to https://genesisrpg.com/play and https://genesisrpg.com/uplink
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
const zinesSrcDir = path.join(rootDir, 'src', 'regulum', 'adventures', 'zines');
const assetsDir = path.join(rootDir, 'src', 'assets');
const outDir = path.join(assetsDir, 'downloads', 'zines');
const publicOutDir = path.join(rootDir, 'public', 'downloads', 'zines');

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(publicOutDir, { recursive: true });

const ZINES = [
  { md: 'dead-signal-at-sedna.md', pdf: 'genesis_zine_01_dead_signal_at_sedna.pdf' },
  { md: 'the-andromedian-rose.md', pdf: 'genesis_zine_02_the_andromedian_rose.pdf' },
  { md: 'cold-signal-at-danderon-5.md', pdf: 'genesis_zine_03_cold_signal_at_danderon_5.pdf' },
  { md: 'claim-jump-at-milmoth.md', pdf: 'genesis_zine_04_claim_jump_at_milmoth.pdf' },
  { md: 'red-moons-of-carakuss.md', pdf: 'genesis_zine_05_red_moons_of_carakuss.pdf' },
  { md: 'siege-at-berland-sea.md', pdf: 'genesis_zine_06_siege_at_berland_sea.pdf' }
];

const RACE_IMAGE_MAP = {
  aracnian: 'Aracnian_grey.webp',
  eebek: 'Eebek_grey.webp',
  faborian: 'Faborian_grey.webp',
  fenbin: 'Fenbin_grey.webp',
  human: 'Human_grey.webp',
  krane: 'Krane_grey.webp',
  'low kaa': 'LowKaa_grey.webp',
  mahendoshi: 'Mahendoshi_grey.webp',
  sooaacoli: 'Sooaacoli_grey.webp',
  tanaian: 'Tanaian-grey.webp',
  vjesperé: 'vjespere_grey.webp',
  vjespere: 'vjespere_grey.webp',
  // Zine 02 role-named dossiers mapped to their canonical species
  'xeno-botanist': 'Fenbin_grey.webp',
  'trade broker': 'Faborian_grey.webp',
  'deep-suit rigger': 'Sooaacoli_grey.webp',
  'honor muscle': 'Krane_grey.webp'
};

function resolveRacePortrait(heading) {
  const norm = String(heading || '').toLowerCase().trim();
  for (const [key, file] of Object.entries(RACE_IMAGE_MAP)) {
    if (norm === key || norm.startsWith(`${key} `) || norm.startsWith(`${key}(`)) {
      return file;
    }
  }
  return 'Human_grey.webp';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMd(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

function stripFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*"?([^"]*)"?$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  return { meta, body: m[2] };
}

function renderSimpleBlocks(mdText) {
  const lines = mdText.split(/\r?\n/);
  const out = [];
  let inList = false;
  let inQuote = false;
  let tableRows = [];

  const flushList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };
  const flushQuote = () => {
    if (inQuote) {
      out.push('</blockquote>');
      inQuote = false;
    }
  };
  const flushTable = () => {
    if (!tableRows.length) return;
    const header = tableRows[0];
    const body = tableRows.slice(2);
    out.push('<table><thead><tr>');
    for (const cell of header) out.push(`<th>${inlineMd(cell)}</th>`);
    out.push('</tr></thead><tbody>');
    for (const row of body) {
      out.push('<tr>');
      for (const cell of row) out.push(`<td>${inlineMd(cell)}</td>`);
      out.push('</tr>');
    }
    out.push('</tbody></table>');
    tableRows = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^---+$/.test(line)) {
      flushList();
      flushQuote();
      flushTable();
      continue;
    }
    if (line.startsWith('|') && line.endsWith('|')) {
      flushList();
      flushQuote();
      const cells = line.slice(1, -1).split('|').map((c) => c.trim());
      tableRows.push(cells);
      continue;
    }
    flushTable();

    if (line.startsWith('>')) {
      flushList();
      if (!inQuote) {
        out.push('<blockquote>');
        inQuote = true;
      }
      out.push(`<p>${inlineMd(line.replace(/^>\s?/, ''))}</p>`);
      continue;
    }
    flushQuote();

    if (line.startsWith('* ') || line.startsWith('- ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineMd(line.slice(2))}</li>`);
      continue;
    }
    flushList();

    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      out.push(`<h3>${inlineMd(h3[1].replace(/\s*\{#[^}]+\}\s*$/, ''))}</h3>`);
      continue;
    }
    out.push(`<p>${inlineMd(line)}</p>`);
  }
  flushList();
  flushQuote();
  flushTable();
  return out.join('\n');
}

function parseZineSections(rawMd) {
  const { meta, body } = stripFrontmatter(rawMd);
  const titleMatch = body.match(/^#\s+(.+)$/m);
  const kickerMatch = body.match(/^\*\*(POLY SOLAR FOUNDATION[^*]+)\*\*$/m);
  const subtitleMatch = body.match(/^\*([^*]+)\*$/m);

  const sectionParts = body.split(/^##\s+/m).slice(1);
  const sections = {};
  for (const part of sectionParts) {
    const firstNewline = part.indexOf('\n');
    const headingLine = (firstNewline === -1 ? part : part.slice(0, firstNewline)).trim();
    const content = firstNewline === -1 ? '' : part.slice(firstNewline + 1).trim();
    const idMatch = headingLine.match(/\{#([^}]+)\}/);
    const id = idMatch ? idMatch[1] : headingLine.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const title = headingLine.replace(/\s*\{#[^}]+\}\s*$/, '').trim();
    sections[id] = { title, content };
  }

  // Parse Crew Dossiers into individual cards
  const crewContent = sections.crew_dossiers?.content || '';
  const crewChunks = crewContent.split(/^###\s+/m).slice(1);
  const dossiers = crewChunks.map((chunk) => {
    const nl = chunk.indexOf('\n');
    const name = (nl === -1 ? chunk : chunk.slice(0, nl)).trim();
    const rest = nl === -1 ? '' : chunk.slice(nl + 1).trim();
    const lines = rest.split(/\r?\n/).filter((l) => l.trim() && !/^---+$/.test(l.trim()));
    const roleLine = lines[0] || '';
    const bullets = lines.slice(1).filter((l) => l.trim().startsWith('* ') || l.trim().startsWith('- '));
    return {
      name,
      roleHtml: inlineMd(roleLine),
      portraitFile: resolveRacePortrait(name),
      bulletsHtml: bullets.map((b) => `<li>${inlineMd(b.trim().slice(2))}</li>`).join('')
    };
  });

  // Split Director Log into Act I vs Act II+III for balanced 4-page layout
  const dirContent = sections.director_log?.content || '';
  const act2Idx = dirContent.search(/^###\s+Act II/m);
  const dirPart1 = act2Idx === -1 ? dirContent : dirContent.slice(0, act2Idx).trim();
  const dirPart2 = act2Idx === -1 ? '' : dirContent.slice(act2Idx).trim();

  return {
    meta,
    mainTitle: titleMatch ? titleMatch[1].trim() : meta.title || 'Genesis Free Zine',
    kicker: kickerMatch ? kickerMatch[1].trim() : 'POLY SOLAR FOUNDATION // FREE ZINE • EST. CALGARY 1988',
    subtitle: subtitleMatch ? subtitleMatch[1].trim() : meta.description || '',
    sections,
    dossiers,
    dirPart1,
    dirPart2
  };
}

function buildZineHtml(zine, baseUrl, qrPlaySvg, qrUplinkSvg) {
  const dossierCardsHtml = zine.dossiers
    .map(
      (d) => `
      <article class="dossier-card">
        <div class="dossier-top">
          <div class="dossier-portrait-wrap">
            <img src="${baseUrl}/images/${d.portraitFile}" alt="${escapeHtml(d.name)} race portrait" class="dossier-portrait" />
          </div>
          <div class="dossier-head">
            <div class="dossier-species">${escapeHtml(d.name)}</div>
            <div class="dossier-role">${d.roleHtml}</div>
          </div>
        </div>
        <ul class="dossier-bullets">${d.bulletsHtml}</ul>
      </article>`
    )
    .join('\n');

  const zineNum = zine.meta.zine_number || '01';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0.38in 0.44in; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111111;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      font-size: 8.2pt;
      line-height: 1.31;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .zine-page {
      page-break-after: always;
      break-after: page;
    }
    .zine-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .masthead {
      border: 2px solid #111111;
      background: #111111;
      color: #ffffff;
      padding: 10px 14px;
      margin-bottom: 10px;
    }
    .masthead-kicker {
      font-size: 7.4pt;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #e5c678;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .masthead-title {
      font-size: 16pt;
      font-weight: 900;
      margin: 0 0 3px 0;
      letter-spacing: 0.02em;
    }
    .masthead-sub {
      font-size: 8.4pt;
      font-style: italic;
      color: #e2e8f0;
      margin: 0;
    }
    .page-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #111111;
      padding-bottom: 3px;
      margin-bottom: 8px;
      font-size: 7.4pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #333333;
    }
    h2 {
      font-size: 11pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-top: 2px solid #111111;
      border-bottom: 0.75px solid #666666;
      padding: 3px 0;
      margin: 8px 0 5px 0;
    }
    h3 {
      font-size: 9.2pt;
      font-weight: 800;
      margin: 6px 0 3px 0;
      color: #111111;
    }
    p { margin: 0 0 4.5px 0; }
    ul { margin: 2px 0 5px 0; padding-left: 14px; }
    li { margin-bottom: 2px; }
    code {
      font-family: "Courier New", Courier, monospace;
      font-size: 8pt;
      background: #f1f5f9;
      padding: 0 2px;
      border-radius: 2px;
    }
    a { color: #111111; text-decoration: none; }
    blockquote {
      margin: 5px 0;
      padding: 6px 9px;
      border: 1.25px dashed #111111;
      background: #f8f8f5;
      font-family: "Courier New", Courier, monospace;
      font-size: 7.8pt;
      line-height: 1.32;
    }
    blockquote p { margin: 0 0 2px 0; }
    blockquote p:last-child { margin-bottom: 0; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.8pt;
      margin: 4px 0 7px 0;
    }
    th, td {
      border: 0.75px solid #333333;
      padding: 3px 5px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: #111111;
      color: #ffffff;
      font-weight: 700;
      font-size: 7.5pt;
      letter-spacing: 0.03em;
    }
    tbody tr:nth-child(even) td { background: #f8f8f6; }

    /* Page 2: 2x2 Crew ID Dossier Cards with Canonical Race Portraits */
    .dossier-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
      margin-top: 6px;
    }
    .dossier-card {
      border: 1.5px solid #111111;
      border-radius: 4px;
      padding: 7px 8px;
      background: #ffffff;
      break-inside: avoid;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .dossier-top {
      display: flex;
      gap: 8px;
      align-items: center;
      border-bottom: 1px solid #333333;
      padding-bottom: 5px;
    }
    .dossier-portrait-wrap {
      width: 68px;
      height: 82px;
      flex: 0 0 68px;
      border: 1px solid #111111;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      padding: 2px;
    }
    .dossier-portrait {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
    .dossier-head {
      flex: 1 1 auto;
      min-width: 0;
    }
    .dossier-species {
      font-size: 11.5pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      line-height: 1.1;
      margin-bottom: 3px;
    }
    .dossier-role {
      font-size: 8.1pt;
      color: #333333;
      line-height: 1.25;
    }
    .dossier-bullets {
      margin: 0;
      padding-left: 13px;
      font-size: 7.7pt;
      line-height: 1.32;
    }
    .dossier-bullets li {
      margin-bottom: 2.5px;
    }

    /* Page 4: QR Code Strip for /play and /uplink */
    .qr-strip {
      margin-top: 10px;
      border: 1.75px solid #111111;
      background: #f8f8f5;
      padding: 8px 10px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      break-inside: avoid;
    }
    .qr-card {
      display: flex;
      align-items: center;
      gap: 9px;
      background: #ffffff;
      border: 1px solid #333333;
      padding: 6px 8px;
    }
    .qr-box {
      width: 68px;
      height: 68px;
      flex: 0 0 68px;
    }
    .qr-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .qr-text-title {
      font-size: 8.6pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 2px;
    }
    .qr-text-url {
      font-family: "Courier New", Courier, monospace;
      font-size: 7.8pt;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .qr-text-desc {
      font-size: 7.3pt;
      color: #333333;
      line-height: 1.28;
    }
  </style>
</head>
<body>
  <!-- PAGE 1: Masthead + Table Ritual + 60-Second Percentile Rule -->
  <section class="zine-page">
    <div class="masthead">
      <div class="masthead-kicker">${escapeHtml(zine.kicker)}</div>
      <h1 class="masthead-title">${escapeHtml(zine.mainTitle)}</h1>
      <p class="masthead-sub">${escapeHtml(zine.subtitle)}</p>
    </div>
    <h2>${escapeHtml(zine.sections.table_ritual?.title || '1. Table Ritual')}</h2>
    ${renderSimpleBlocks(zine.sections.table_ritual?.content || '')}
    <h2>${escapeHtml(zine.sections.percentile_rule?.title || '2. Percentile Rule')}</h2>
    ${renderSimpleBlocks(zine.sections.percentile_rule?.content || '')}
  </section>

  <!-- PAGE 2: Pre-Generated Crew ID Dossiers with 1988 Race Portraits -->
  <section class="zine-page">
    <div class="page-bar">
      <span>GENESIS FREE ZINE ${escapeHtml(zineNum)} — PLAYER HANDOUT</span>
      <span>PAGE 2 OF 4</span>
    </div>
    <h2 style="margin-top:0;">${escapeHtml(zine.sections.crew_dossiers?.title || '3. Pre-Generated Crew ID Dossiers')}</h2>
    <p><em>Spread these four specialists across the table. Read your Biology and Alien Edge aloud, invent a gritty 1980s callsign, and keep your Personal Agenda in mind when tough calls hit.</em></p>
    <div class="dossier-grid">
      ${dossierCardsHtml}
    </div>
  </section>

  <!-- PAGE 3: Tactical Directory, Cut-Out Prop & Director Log (Act I) -->
  <section class="zine-page">
    <div class="page-bar">
      <span>GENESIS FREE ZINE ${escapeHtml(zineNum)} — TACTICAL DIRECTORY &amp; DIRECTOR LOG</span>
      <span>PAGE 3 OF 4</span>
    </div>
    <h2 style="margin-top:0;">${escapeHtml(zine.sections.sector_directory?.title || '4. Directory & Prop')}</h2>
    ${renderSimpleBlocks(zine.sections.sector_directory?.content || '')}
    <h2>${escapeHtml(zine.sections.director_log?.title || '5. Director Log (Eyes Only)')}</h2>
    ${renderSimpleBlocks(zine.dirPart1)}
  </section>

  <!-- PAGE 4: Director Log (Acts II–III) + Credits + /play & /uplink QR Codes -->
  <section class="zine-page">
    <div class="page-bar">
      <span>GENESIS FREE ZINE ${escapeHtml(zineNum)} — DIRECTOR LOG (CONT.) &amp; DIGITAL COMPANION</span>
      <span>PAGE 4 OF 4</span>
    </div>
    ${renderSimpleBlocks(zine.dirPart2)}
    <h2>${escapeHtml(zine.sections.credits_hosting?.title || '6. Credits, Home Printing & theEngine')}</h2>
    ${renderSimpleBlocks(zine.sections.credits_hosting?.content || '')}

    <div class="qr-strip">
      <div class="qr-card">
        <div class="qr-box">${qrPlaySvg}</div>
        <div>
          <div class="qr-text-title">&#9654; Play Free Online</div>
          <div class="qr-text-url">genesisrpg.com/play</div>
          <div class="qr-text-desc">Launch interactive Solo or 4-Player Co-op Digital Tapes with MOTHER narration &amp; 1:100sd dice.</div>
        </div>
      </div>
      <div class="qr-card">
        <div class="qr-box">${qrUplinkSvg}</div>
        <div>
          <div class="qr-text-title">&#9733; Poly Solar Uplink</div>
          <div class="qr-text-url">genesisrpg.com/uplink</div>
          <div class="qr-text-desc">Unlock Side B across all Digital Tapes, unlimited co-op ship hosting, and GM Adventure Studio tools.</div>
        </div>
      </div>
    </div>
  </section>
</body>
</html>`;
}

const MIME = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function startAssetServer(getCurrentHtml) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/zine.html') {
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
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  const qrPlaySvg = fs.readFileSync(path.join(assetsDir, 'images', 'qr-play.svg'), 'utf8');
  const qrUplinkSvg = fs.readFileSync(path.join(assetsDir, 'images', 'qr-uplink.svg'), 'utf8');

  let currentHtml = '';
  const { server, baseUrl } = await startAssetServer(() => currentHtml);
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    for (const item of ZINES) {
      const raw = fs.readFileSync(path.join(zinesSrcDir, item.md), 'utf8');
      const parsed = parseZineSections(raw);
      currentHtml = buildZineHtml(parsed, baseUrl, qrPlaySvg, qrUplinkSvg);

      await page.goto(`${baseUrl}/zine.html`, { waitUntil: 'networkidle', timeout: 30000 });
      // Print-optimize race portrait thumbnails to crisp 360px JPEGs so 4-page Zine PDFs stay ~250 KB
      await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll('img.dossier-portrait'));
        for (const img of imgs) {
          if (!img.complete || img.naturalWidth === 0) continue;
          const MAX_DIM = 360;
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
          img.src = canvas.toDataURL('image/jpeg', 0.84);
        }
        await Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
      });

      const pdfBytes = await page.pdf({
        format: 'Letter',
        printBackground: true,
        displayHeaderFooter: false,
        margin: { top: '0.38in', bottom: '0.38in', left: '0.44in', right: '0.44in' }
      });

      const outPath = path.join(outDir, item.pdf);
      fs.writeFileSync(outPath, pdfBytes);
      fs.copyFileSync(outPath, path.join(publicOutDir, item.pdf));
      console.log(`Generated ${item.pdf} (${(pdfBytes.length / 1024).toFixed(1)} KB, ${parsed.dossiers.length} race portraits + 2 QR codes)`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
