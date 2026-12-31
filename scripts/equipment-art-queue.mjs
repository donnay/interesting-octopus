#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SHOPPING_ITEMS } from '../engine/src/data/shoppingCatalog.js';

const require = createRequire(import.meta.url);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const QUEUE_PATH = path.join(REPO_ROOT, 'scripts', 'equipment-art-queue.json');
const PORTAL_MANIFEST_PATH = path.join(REPO_ROOT, 'src', '_data', 'equipmentImages.json');
const ENGINE_MANIFEST_PATH = path.join(REPO_ROOT, 'engine', 'src', 'data', 'equipmentImages.json');
const OUTPUT_DIR = path.join(REPO_ROOT, 'src', 'assets', 'images', 'equipment');
const TECH_HTML_DIR = path.join(REPO_ROOT, 'src', 'centia', 'technology');

const PRIORITY_ORDER = [
  'weapons_ammo',
  'vehicles_space',
  'clothing_armor',
  'tech_medical',
  'gear_containers',
  'living_animals'
];

const SKIP_CATEGORIES = new Set(['services_transit']);

const CATEGORY_TO_CENTIA_PAGE = {
  '10.1': 'clothing',
  '10.2': 'defense',
  '10.3': 'equipment',
  '10.4': 'equipment',
  '10.5': 'equipment',
  '10.6': 'computer',
  '10.7': 'computer',
  '10.8': 'medical',
  '10.9': 'medical',
  '10.10': 'weapons',
  '10.11': 'weapons',
  '10.12': 'weapons',
  '10.13': 'defense',
  '10.14': 'equipment',
  '10.15': 'equipment',
  '10.16': 'transportation',
  '10.17': 'transportation',
  '10.18': 'transportation',
  '10.19': 'starships',
  '10.20': 'starships',
  '10.21': 'starships',
  '10.22': 'sensors'
};

const MISC_COMMUNICATIONS_IDS = new Set([
  '10-5-3-audio-ampufactors',
  '10-5-20-commpac-standard',
  '10-5-21-commpac-long',
  '10-5-28-distress-beacon',
  '10-5-97-transmitter-locator',
  '10-5-102-visor-radio'
]);

const MISC_SENSORS_IDS = new Set([
  '10-5-22-compass-magnetic',
  '10-5-23-compass-geographic',
  '10-5-24-compass-stellar',
  '10-5-74-sensor-hand',
  '10-5-75-sensor-box',
  '10-5-76-sensor-pad-point',
  '10-5-77-sensor-blanket',
  '10-5-99-visor-night'
]);

function resolveCentiaPage(item) {
  if (MISC_COMMUNICATIONS_IDS.has(item.id)) return 'communications';
  if (MISC_SENSORS_IDS.has(item.id)) return 'sensors';
  return CATEGORY_TO_CENTIA_PAGE[item.tableId] || 'equipment';
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

/**
 * Extract lightweight canon flavor hints from src/centia/technology/*.html
 * by matching <h3>Item Name</h3> followed by <p>...</p>.
 */
function buildLoreHintMap() {
  const hints = new Map();
  if (!fs.existsSync(TECH_HTML_DIR)) return hints;
  const subdirs = fs.readdirSync(TECH_HTML_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const dir of subdirs) {
    const htmlPath = path.join(TECH_HTML_DIR, dir.name, 'index.html');
    if (!fs.existsSync(htmlPath)) continue;
    const html = fs.readFileSync(htmlPath, 'utf8');
    const regex = /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = regex.exec(html)) !== null) {
      const heading = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const body = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (heading && body && !hints.has(heading)) {
        hints.set(heading, body.slice(0, 260));
      }
    }
  }
  return hints;
}

function buildYear2239Prompt(item) {
  const displayName = item.subcategory ? `${item.name} (${item.subcategory})` : item.name;
  const contextParts = [
    item.tableTitle ? `Category: ${item.tableTitle}` : '',
    item.details ? `Specs: ${item.details}` : '',
    item.massDisplay ? `Mass: ${item.massDisplay}` : '',
    item.loreHint ? `Canon lore: ${item.loreHint}` : ''
  ].filter(Boolean);

  return [
    `Generate a square 1:1 product illustration of a Year 2239 futuristic Genesis RPG "${displayName}".`,
    contextParts.length ? contextParts.join(' | ') : '',
    '',
    'Style requirements:',
    '- Sleek Year 2239 hard-sci-fi futuristic technical product illustration (advanced 23rd-century aerospace & precision engineering — NOT retro 1980s)',
    '- Centered single object on a matte dark-slate studio background (#0b1120)',
    '- Crisp studio rim lighting, brushed titanium, carbon-ceramic composites, anodized alloys, and subtle cyan/amber energy or telemetry accents where appropriate',
    '- Square 1:1 composition with clean margin around the object',
    '- Strictly NO text, NO labels, NO numbers, NO watermarks, NO borders, NO human faces or hands',
    '',
    'Return the saved image file path.'
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

function cmdInit() {
  const existing = loadJson(QUEUE_PATH, { version: 1, items: [] });
  const existingMap = new Map((existing.items || []).map((i) => [i.id, i]));
  const manifest = loadJson(PORTAL_MANIFEST_PATH, {});
  const loreHints = buildLoreHintMap();

  const physicalItems = SHOPPING_ITEMS.filter((item) => !SKIP_CATEGORIES.has(item.categoryGroup));
  physicalItems.sort((a, b) => {
    const pa = PRIORITY_ORDER.indexOf(a.categoryGroup);
    const pb = PRIORITY_ORDER.indexOf(b.categoryGroup);
    const ra = pa === -1 ? 99 : pa;
    const rb = pb === -1 ? 99 : pb;
    if (ra !== rb) return ra - rb;
    return a.id.localeCompare(b.id);
  });

  const nextItems = physicalItems.map((item, idx) => {
    const prev = existingMap.get(item.id);
    const nameKey = String(item.name || '').toLowerCase().trim();
    const loreHint = loreHints.get(nameKey) || prev?.loreHint || '';
    const hasManifest = Boolean(manifest[item.id]);
    return {
      order: idx + 1,
      id: item.id,
      name: item.name,
      subcategory: item.subcategory || '',
      categoryGroup: item.categoryGroup,
      tableId: item.tableId,
      tableTitle: item.tableTitle,
      centiaPage: resolveCentiaPage(item),
      details: item.details || '',
      massDisplay: item.massDisplay || '',
      loreHint,
      status: hasManifest ? 'done' : prev?.status || 'pending',
      attempts: prev?.attempts || 0,
      lastError: prev?.lastError || null,
      imagePath: manifest[item.id]?.path || prev?.imagePath || null
    };
  });

  const queue = {
    version: 1,
    styleEra: 'Year 2239 Hard-Sci-Fi Technical Plate (512x512 WebP, #0b1120)',
    updatedAt: new Date().toISOString(),
    totalPhysicalItems: nextItems.length,
    items: nextItems
  };

  saveJson(QUEUE_PATH, queue);
  if (!fs.existsSync(PORTAL_MANIFEST_PATH)) saveJson(PORTAL_MANIFEST_PATH, {});
  if (!fs.existsSync(ENGINE_MANIFEST_PATH)) saveJson(ENGINE_MANIFEST_PATH, {});

  console.log(`Initialized ${QUEUE_PATH} with ${nextItems.length} physical items.`);
  cmdStatus();
}

function cmdNext(limit = 10) {
  const queue = loadJson(QUEUE_PATH, null);
  if (!queue) {
    console.error('Queue not initialized. Run: node scripts/equipment-art-queue.mjs init');
    process.exit(1);
  }
  const pending = queue.items.filter((i) => i.status === 'pending').slice(0, limit);
  const payload = pending.map((item) => ({
    order: item.order,
    id: item.id,
    name: item.name,
    subcategory: item.subcategory,
    categoryGroup: item.categoryGroup,
    tableId: item.tableId,
    centiaPage: item.centiaPage,
    prompt: buildYear2239Prompt(item)
  }));
  console.log(JSON.stringify({ count: payload.length, items: payload }, null, 2));
}

function cmdComplete(itemId, sourceImagePath, altText) {
  if (!itemId || !sourceImagePath) {
    console.error('Usage: node scripts/equipment-art-queue.mjs complete <itemId> <sourceImagePath> [--alt "..."]');
    process.exit(1);
  }
  if (!fs.existsSync(sourceImagePath)) {
    console.error(`Source image not found: ${sourceImagePath}`);
    process.exit(1);
  }
  const queue = loadJson(QUEUE_PATH, null);
  if (!queue) {
    console.error('Queue not initialized.');
    process.exit(1);
  }
  const item = queue.items.find((i) => i.id === itemId);
  if (!item) {
    console.error(`Item ID not found in queue: ${itemId}`);
    process.exit(1);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const outFile = path.join(OUTPUT_DIR, `${itemId}.webp`);
  const publicPath = `/images/equipment/${itemId}.webp`;

  execFileSync('cwebp', ['-q', '82', '-resize', '512', '512', sourceImagePath, '-o', outFile], {
    stdio: 'pipe'
  });

  const stat = fs.statSync(outFile);
  const manifest = loadJson(PORTAL_MANIFEST_PATH, {});
  const displayName = item.subcategory ? `${item.name} (${item.subcategory})` : item.name;
  manifest[itemId] = {
    id: itemId,
    name: item.name,
    displayName,
    subcategory: item.subcategory,
    categoryGroup: item.categoryGroup,
    tableId: item.tableId,
    tableTitle: item.tableTitle,
    centiaPage: item.centiaPage,
    path: publicPath,
    width: 512,
    height: 512,
    bytes: stat.size,
    alt: altText || `Year 2239 Genesis RPG ${displayName} technical illustration`,
    generatedAt: new Date().toISOString()
  };

  // Keep manifest keys sorted for clean git diffs
  const sortedManifest = Object.fromEntries(
    Object.keys(manifest)
      .sort()
      .map((k) => [k, manifest[k]])
  );

  saveJson(PORTAL_MANIFEST_PATH, sortedManifest);
  saveJson(ENGINE_MANIFEST_PATH, sortedManifest);

  item.status = 'done';
  item.lastError = null;
  item.imagePath = publicPath;
  queue.updatedAt = new Date().toISOString();
  saveJson(QUEUE_PATH, queue);

  console.log(`Completed ${itemId} -> ${publicPath} (${(stat.size / 1024).toFixed(1)} KB)`);
}

function cmdFail(itemId, reason = 'Unknown error') {
  const queue = loadJson(QUEUE_PATH, null);
  if (!queue) process.exit(1);
  const item = queue.items.find((i) => i.id === itemId);
  if (!item) {
    console.error(`Item ID not found: ${itemId}`);
    process.exit(1);
  }
  item.attempts = (item.attempts || 0) + 1;
  item.lastError = reason;
  if (item.attempts >= 3) {
    item.status = 'skipped';
  }
  queue.updatedAt = new Date().toISOString();
  saveJson(QUEUE_PATH, queue);
  console.log(`Recorded failure #${item.attempts} for ${itemId} (status: ${item.status}): ${reason}`);
}

function cmdStatus() {
  const queue = loadJson(QUEUE_PATH, null);
  if (!queue) {
    console.log('Queue not initialized.');
    return;
  }
  const byCat = {};
  let done = 0;
  let pending = 0;
  let skipped = 0;
  for (const item of queue.items) {
    byCat[item.categoryGroup] = byCat[item.categoryGroup] || { done: 0, total: 0 };
    byCat[item.categoryGroup].total++;
    if (item.status === 'done') {
      done++;
      byCat[item.categoryGroup].done++;
    } else if (item.status === 'skipped') {
      skipped++;
    } else {
      pending++;
    }
  }
  const total = queue.items.length;
  const pct = total ? ((done / total) * 100).toFixed(1) : '0.0';
  console.log(`Equipment Art Progress: ${done}/${total} (${pct}%) | pending: ${pending} | skipped: ${skipped}`);
  for (const cat of PRIORITY_ORDER) {
    if (!byCat[cat]) continue;
    const c = byCat[cat];
    const cp = ((c.done / c.total) * 100).toFixed(0);
    console.log(`  - ${cat.padEnd(16)} ${String(c.done).padStart(3)}/${String(c.total).padEnd(3)} (${cp}%)`);
  }
}

async function cmdGenerateVertex(limit = 10, model = 'gemini-2.5-flash-image', location = 'global', project = 'genesisrpg-site') {
  const queue = loadJson(QUEUE_PATH, null);
  if (!queue) {
    console.error('Queue not initialized. Run: node scripts/equipment-art-queue.mjs init');
    process.exit(1);
  }
  const pending = queue.items.filter((i) => i.status === 'pending').slice(0, limit);
  if (pending.length === 0) {
    console.log('No pending items remaining!');
    cmdStatus();
    return;
  }

  const { GoogleAuth } = require(path.join(REPO_ROOT, 'functions', 'node_modules', 'google-auth-library'));
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  const client = await auth.getClient();
  const { token } = await client.getAccessToken();

  const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
  const endpoint = `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;
  let succeeded = 0;

  for (let idx = 0; idx < pending.length; idx++) {
    const item = pending[idx];
    if (idx > 0) {
      await new Promise((r) => setTimeout(r, 12000));
    }
    const displayName = item.subcategory ? `${item.name} (${item.subcategory})` : item.name;
    const prompt = buildYear2239Prompt(item).replace(/\nReturn the saved image file path\.$/, '');
    console.log(`[Vertex ${model}] Generating ${item.id} (${displayName})...`);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: '1:1' }
        }
      })
    });
    const json = await res.json();
    if (!res.ok) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      console.error(`Vertex error for ${item.id}: ${msg}`);
      if (res.status === 429 || res.status === 503) {
        console.error('Stopping batch early due to quota/capacity status.');
        break;
      }
      cmdFail(item.id, msg.slice(0, 200));
      continue;
    }
    const imgPart = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const b64 = imgPart?.inlineData?.data;
    if (!b64) {
      cmdFail(item.id, 'No image returned by Vertex AI (possibly safety filtered)');
      continue;
    }
    const ext = (imgPart.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
    const tmpFile = path.join(os.tmpdir(), `${item.id}-${Date.now()}.${ext}`);
    fs.writeFileSync(tmpFile, Buffer.from(b64, 'base64'));
    try {
      cmdComplete(item.id, tmpFile, `Year 2239 Genesis RPG ${displayName} technical plate`);
      succeeded++;
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  }

  console.log(`\nVertex batch finished: ${succeeded}/${pending.length} succeeded.`);
  cmdStatus();
}

const [, , cmd, ...args] = process.argv;
if (cmd === 'init') {
  cmdInit();
} else if (cmd === 'next') {
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Math.max(1, parseInt(args[limitIdx + 1], 10) || 10) : 10;
  cmdNext(limit);
} else if (cmd === 'complete') {
  const altIdx = args.indexOf('--alt');
  const altText = altIdx !== -1 ? args[altIdx + 1] : '';
  cmdComplete(args[0], args[1], altText);
} else if (cmd === 'fail') {
  cmdFail(args[0], args.slice(1).join(' '));
} else if (cmd === 'status') {
  cmdStatus();
} else if (cmd === 'generate-vertex') {
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Math.max(1, parseInt(args[limitIdx + 1], 10) || 10) : 10;
  const modelIdx = args.indexOf('--model');
  const model = modelIdx !== -1 ? args[modelIdx + 1] : 'gemini-2.5-flash-image';
  cmdGenerateVertex(limit, model).catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  console.log('Usage: node scripts/equipment-art-queue.mjs <init|next|complete|fail|status|generate-vertex>');
  process.exit(1);
}
