#!/usr/bin/env node
/**
 * Automatically builds the unified site + theEngine search index:
 *   - public/search-index.json
 *   - src/assets/search-index.json
 *   - engine/public/search-index.json
 *
 * Scans all built Eleventy HTML pages in public/ (excluding /machina/ SPA
 * shells and utility redirect stubs) and appends curated entries for
 * theEngine (Caudex Machina) tools and Digital Tapes so visitors can find
 * every rulebook chapter, zine, gallery, tool, and tape from Search.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const srcOut = path.join(rootDir, 'src', 'assets', 'search-index.json');
const publicOut = path.join(publicDir, 'search-index.json');
const enginePublicOut = path.join(rootDir, 'engine', 'public', 'search-index.json');

const SKIP_URLS = new Set(['/404.html', '/success/', '/play/', '/uplink/']);

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
  '&hellip;': '…',
  '&bull;': '•',
  '&middot;': '·',
  '&copy;': '©',
  '&rarr;': '→',
  '&larr;': '←'
};

function decodeEntities(str) {
  return String(str || '')
    .replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|([a-zA-Z]+));/g, (match, dec, hex, name) => {
      if (dec) return String.fromCodePoint(Number(dec));
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      return HTML_ENTITIES[`&${name};`] ?? match;
    });
}

function cleanWhitespace(str) {
  return decodeEntities(str).replace(/\s+/g, ' ').trim();
}

function extractTitle(html, fallbackUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch && titleMatch[1].trim()) {
    return cleanWhitespace(titleMatch[1]);
  }
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match && h1Match[1].trim()) {
    return cleanWhitespace(h1Match[1].replace(/<[^>]+>/g, ' '));
  }
  return fallbackUrl;
}

function extractDescription(html) {
  const metaMatch =
    html.match(/<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) ||
    html.match(/<meta\s+[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
  return metaMatch ? cleanWhitespace(metaMatch[1]) : '';
}

function extractMainContent(html) {
  const mainMatch =
    html.match(/<div[^>]*class=["'][^"']*post-content[^"']*["'][^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

  let chunk = mainMatch ? mainMatch[1] : html;
  chunk = chunk
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  return cleanWhitespace(chunk).slice(0, 2000);
}

function walkHtmlFiles(dir, relBase = '') {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (entry.name === 'machina' || entry.name === 'downloads' || entry.name === 'images' || entry.name === 'audio') {
        continue;
      }
      results.push(...walkHtmlFiles(fullPath, relPath));
    } else if (entry.name === 'index.html') {
      const url = relBase ? `/${relBase}/` : '/';
      if (!SKIP_URLS.has(url)) {
        results.push({ fullPath, url });
      }
    }
  }
  return results;
}

const MACHINA_STATIC_ENTRIES = [
  {
    title: 'Play Digital Tapes — Solo & Co-op Interactive Adventures | theEngine',
    description: 'Launch interactive cassette-style solo and 4-player drop-in co-op Genesis RPG adventures with MOTHER narration and deterministic 1:100sd dice rolls.',
    url: '/tapes',
    content: 'Digital Tapes interactive solo co-op adventures cassette deck MOTHER narration Dead Signal at Sedna Andromedian Rose Danderon 5 Milmoth Carakuss Talemeed Berland Sea'
  },
  {
    title: 'theEngine (Caudex Machina) — Digital Tabletop Suite',
    description: 'Launch theEngine (Caudex Machina): interactive character generator, combat wizard, adventure studio, flight calculator, outfitter shop, and squads.',
    url: '/machina/',
    content: 'theEngine Caudex Machina interactive Genesis RPG web application character generator combat wizard adventure setup studio flight calculator outfitter shop squads dice roller'
  },
  {
    title: 'Character Generator | theEngine (Caudex Machina)',
    description: 'Generate canonical Genesis RPG characters across all 11 alien species with automated attributes, Table #1.5 Damage Records, IGAL schooling, skills, and Dits.',
    url: '/machina/generator',
    content: 'Character Generator chargen create character alien species attributes skills IGAL schooling damage record dits xeno disciplines'
  },
  {
    title: 'Manual Character Creator | theEngine (Caudex Machina)',
    description: 'Enter physical dice rolls or custom attributes to build and save a Genesis RPG character sheet in your vault.',
    url: '/machina/manual',
    content: 'Manual Character Creator physical dice rolls custom character sheet vault'
  },
  {
    title: 'Outfitter & Genesis Shop | theEngine (Caudex Machina)',
    description: 'Browse and purchase canonical Caudex Centia weapons, armor, suits, medical gear, sensors, vehicles, and starships with 1988 Canon and Year 2239 illustrations.',
    url: '/machina/shop',
    content: 'Outfitter Shop equipment weapons armor clothing medical sensors starships transportation vehicles dits wallet inventory'
  },
  {
    title: 'Adventure Setup & Community Shelf | theEngine (Caudex Machina)',
    description: 'Conduct Formula Approach Genesis RPG sessions with Keep the Action Alive pacing, PC/aiPC squads, and community-published adventures.',
    url: '/machina/adventure',
    content: 'Adventure Setup Formula Approach GM conductor Keep the Action Alive aiPC squads community shelf'
  },
  {
    title: 'GM Adventure Studio | theEngine (Caudex Machina)',
    description: 'Author, playtest, and publish custom Genesis RPG adventures and digital tapes with structured scenes, checks, and optional GitLab merge request submission.',
    url: '/machina/adventure/studio',
    content: 'GM Adventure Studio author custom adventure builder scenes encounters publish community shelf GitLab merge request'
  },
  {
    title: 'Character Life Simulator | theEngine (Caudex Machina)',
    description: 'Resolve Procedure 1/2/3 attribute and skill checks, encumbrance, travel, perceived heat, trauma healing, performance points, and racial aging.',
    url: '/machina/life',
    content: 'Character Life attribute check skill check encumbrance travel hydration trauma healing pharmaceuticals performance points aging'
  },
  {
    title: '5-Step Combat Wizard | theEngine (Caudex Machina)',
    description: 'Run canonical Genesis RPG 5-step combat: Surprise, Primary Attack, Action & Agility Points, Percent to Hit, and Tissue Damage & Armor deflection.',
    url: '/machina/combat',
    content: 'Combat Wizard 5-step combat surprise primary attack action points agility points percent to hit tissue damage armor prism'
  },
  {
    title: 'Interstellar Flight Calculator | theEngine (Caudex Machina)',
    description: 'Calculate 3D Delta-Warp interstellar transits, DeltaRatio drive tuning, G-dampener acceleration, and Micro-Singularity Crunch Hazard warnings.',
    url: '/machina/flight',
    content: 'Interstellar Flight Calculator Delta-Warp DWarp DeltaRatio G-dampener Micro-Singularity Crunch Hazard astrogation star travel'
  },
  {
    title: 'Currency & Planetary Trade Converter | theEngine (Caudex Machina)',
    description: 'Convert Alliance Dits (Đ), Eebekian Bolbs, Free League Coins, and Terran Rupees, estimate underworld Slash collateral, and calculate Equations 2a/2b planetary market prices.',
    url: '/machina/currency',
    content: 'Currency Converter Dit Bolb Free League Coin Rupee Slash planetary trade calculator Equations 2a 2b supply demand equilibrium price'
  },
  {
    title: 'Planetary Vehicle Travel Time Calculator | theEngine (Caudex Machina)',
    description: 'Calculate travel times and Batt swaps for canonical non-spacefaring Genesis RPG vehicles (Hover Bike, Wind Current, Wheel, STAN Truck, Dolphin, Climber, etc.) at Average or Max speed.',
    url: '/machina/travel',
    content: 'Vehicle Travel Time Calculator planetary non-spacefaring Hover Bike Wind Current Wheel Skif Car CCV STAN Truck Dolphin Climber average speed max speed distance'
  },
  {
    title: 'Personalities Directory | theEngine (Caudex Machina)',
    description: 'Explore public Genesis RPG characters and canonical Caudex Universum character dossiers.',
    url: '/machina/universe',
    content: 'Personalities Directory public characters canonical dossiers Caudex Universum'
  },
  {
    title: 'Squads & aiPC Teams | theEngine (Caudex Machina)',
    description: 'Assemble PC and aiPC companion squads with tactical doctrines for adventures and combat.',
    url: '/machina/teams',
    content: 'Squads teams aiPC companions tactical doctrines vanguard medic support bodyguard'
  },
  {
    title: 'Dice Roller Tray | theEngine (Caudex Machina)',
    description: 'Roll canonical Genesis RPG 1:100sd and 1:10sd percentile dice with verifiable MathAudit logs.',
    url: '/machina/dice',
    content: 'Dice Roller Tray 1:100sd 1:10sd percentile dice MathAudit roll log'
  }
];

async function loadTapeEntries() {
  try {
    const metaUrl = pathToFileURL(path.join(rootDir, 'engine', 'src', 'components', 'tapes', 'tapeMetadata.js')).href;
    const { TAPE_METADATA_MAP } = await import(metaUrl);
    return Object.values(TAPE_METADATA_MAP).map((tape) => ({
      title: `${tape.code}: ${tape.title} — Digital Tape | theEngine`,
      description: `${tape.headerLine} ${tape.openingNarrationText}`.slice(0, 260),
      url: `/tapes/${tape.slug}`,
      content: `${tape.code} ${tape.title} ${tape.directorName} ${tape.headerLine} ${tape.openingNarrationText} ${tape.sideBTeaserCaption || ''}`.trim()
    }));
  } catch (err) {
    console.warn('Warning: Could not load tapeMetadata.js for search index:', err.message);
    return [];
  }
}

async function main() {
  if (!fs.existsSync(publicDir)) {
    console.error(`Error: ${publicDir} does not exist. Run eleventy first.`);
    process.exit(1);
  }

  const htmlFiles = walkHtmlFiles(publicDir).sort((a, b) => a.url.localeCompare(b.url));
  const staticEntries = [];

  for (const { fullPath, url } of htmlFiles) {
    const html = fs.readFileSync(fullPath, 'utf8');
    // Skip meta-refresh redirect stubs
    if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) continue;

    staticEntries.push({
      title: extractTitle(html, url),
      description: extractDescription(html),
      url,
      content: extractMainContent(html)
    });
  }

  const tapeEntries = await loadTapeEntries();
  const entries = [...staticEntries, ...MACHINA_STATIC_ENTRIES, ...tapeEntries];
  const json = `${JSON.stringify(entries, null, 2)}\n`;

  fs.writeFileSync(publicOut, json, 'utf8');
  fs.writeFileSync(srcOut, json, 'utf8');
  if (fs.existsSync(path.dirname(enginePublicOut))) {
    fs.writeFileSync(enginePublicOut, json, 'utf8');
  }

  const sizeKb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  console.log(
    `Indexed ${entries.length} entries (${staticEntries.length} static pages + ${MACHINA_STATIC_ENTRIES.length} theEngine tools + ${tapeEntries.length} Digital Tapes) -> ${sizeKb} KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
