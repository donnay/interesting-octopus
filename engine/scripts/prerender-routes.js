import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CANONICAL_UNIVERSE_PERSONALITIES = JSON.parse(
  fs.readFileSync(new URL('../../functions/canonicalPersonalities.json', import.meta.url), 'utf8')
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, '../dist');
const indexHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('dist/index.html does not exist. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');

// Route-specific metadata definitions for pre-rendered crawler support
const ROUTES = [
  {
    path: 'tapes',
    title: 'Digital Tapes — 1988 Hard Sci-Fi Solo & Co-op Survival | Genesis RPG',
    description: 'Play all 3 Acts of Tape 01 free (no login required). Narrated by MOTHER with zero-fudge 1:100sd & 1:10sd limb trauma by theEngine. Solo or 4-player Co-op.',
    image: 'https://genesisrpg.com/images/tapes/tape-01-act1-bridge-sos.webp',
    imageAlt: 'E.S. Icarus bridge overlooking the wreckage of L.C.M.S. Condor — Genesis RPG Digital Tapes',
    url: 'https://genesisrpg.com/tapes/'
  },
  {
    path: 'tapes/tape-01',
    title: 'TAPE 01: Dead Signal at Sedna — Play Free (Solo or Co-op) | Genesis RPG',
    description: 'Zero-prep 1988 hard sci-fi survival night aboard E.S. Icarus. Play all 3 Acts completely free with no login, zero-fudge 1:100sd dice by theEngine, and 4-letter Drop-In Co-op.',
    image: 'https://genesisrpg.com/images/tapes/tape-01-act1-bridge-sos.webp',
    imageAlt: 'Tape 01: Dead Signal at Sedna — E.S. Icarus Deck 01 Bridge',
    url: 'https://genesisrpg.com/tapes/tape-01/'
  },
  {
    path: 'tapes/tape-01/unlock',
    title: 'Digital Tape Plans — TAPE 01: Dead Signal at Sedna | Genesis RPG',
    description: 'Tape 01 is free to play in full. Unlock Tape 02 or subscribe to the Poly Solar Uplink Pass — 1 paid host unlocks Co-op for all 3 friends.',
    image: 'https://genesisrpg.com/images/tapes/tape-01-act2-racine-cargo-bay.webp',
    imageAlt: 'Tape 01: E.S. Racine Zero-G Cargo Bay Ambush',
    url: 'https://genesisrpg.com/tapes/tape-01/unlock/',
    noindex: true
  },
  {
    path: 'tapes/tape-02',
    title: 'TAPE 02: The Andromedian Rose — Play Act I Free (Solo or Co-op) | Genesis RPG',
    description: 'Orbital luxury liner heist & bio-spore containment thriller aboard M.V. Golden Borealis. Play Act I free with no login; 1 host unlocks Co-op for 3 friends.',
    image: 'https://genesisrpg.com/images/tapes/tape-02-act1-promenade-gala.webp',
    imageAlt: 'Tape 02: The Andromedian Rose — M.V. Golden Borealis Deck A Promenade',
    url: 'https://genesisrpg.com/tapes/tape-02/'
  },
  {
    path: 'tapes/tape-03',
    title: 'TAPE 03: Cold Signal at Danderon 5 — Play Act I Free (Solo or Co-op) | Genesis RPG',
    description: 'Sub-zero sulfur-snow extraction at Outpost Danderon 5. Play Act I free with ElevenLabs voice narration; Side B unlocked via Poly Solar Uplink Pass or BYOK.',
    image: 'https://genesisrpg.com/images/tapes/tape-03-act1-whiteout-drop.webp',
    imageAlt: 'Tape 03: Cold Signal at Danderon 5 — Kossenajar Crevasse',
    url: 'https://genesisrpg.com/tapes/tape-03/'
  },
  {
    path: 'tapes/tape-04',
    title: 'TAPE 04: Claim Jump at Milmoth — Play Act I Free (Solo or Co-op) | Genesis RPG',
    description: 'Zero-G asteroid rush aboard M.V. Kirkwood in the Milmoth accretion disk. Play Act I free with ElevenLabs voice narration; Side B unlocked via Uplink Pass or BYOK.',
    image: 'https://genesisrpg.com/images/tapes/tape-04-act1-kirkwood-drop.webp',
    imageAlt: 'Tape 04: Claim Jump at Milmoth — Asteroid 9-Mil Approach',
    url: 'https://genesisrpg.com/tapes/tape-04/'
  },
  {
    path: 'tapes/tape-05',
    title: 'TAPE 05: Red Moons of Carakuss — Play Act I Free (Solo or Co-op) | Genesis RPG',
    description: 'Rain-slicked CCOP noir sting under three red moons on Carakuss. Play Act I free with ElevenLabs voice narration; Side B unlocked via Uplink Pass or BYOK.',
    image: 'https://genesisrpg.com/images/tapes/tape-05-act1-kdit-market.webp',
    imageAlt: 'Tape 05: Red Moons of Carakuss — Kdit Market',
    url: 'https://genesisrpg.com/tapes/tape-05/'
  },
  {
    path: 'tapes/tape-07',
    title: 'TAPE 07: Siege at Berland Sea — Play Act I Free (Solo or Co-op) | Genesis RPG',
    description: 'Hold the fog-bound Talemeed coastal seawall against 4.5m Throw predators. Play Act I free with ElevenLabs voice narration; Side B unlocked via Uplink Pass or BYOK.',
    image: 'https://genesisrpg.com/images/tapes/tape-07-act1-hour672-pad2.webp',
    imageAlt: 'Tape 07: Siege at Berland Sea — Talemeed Seawall',
    url: 'https://genesisrpg.com/tapes/tape-07/'
  },
  {
    path: 'adventure/studio',
    title: 'GM Adventure & Digital Tape Studio — Genesis RPG Engine',
    description: 'Create, playtest, and contribute Standard GM Modules, Printable Mini-Zines, and Solo/Co-op Digital Tapes for Genesis RPG with BYOK Gemini AI drafting.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis RPG GM Adventure Studio',
    url: 'https://genesisrpg.com/machina/adventure/studio/'
  },
  {
    path: 'tapes/plans',
    title: 'Digital Tape Plans — Poly Solar Uplink | Genesis RPG',
    description: 'Compare Single Tape and Poly Solar Uplink plans for Genesis RPG Digital Tapes.',
    image: 'https://genesisrpg.com/images/tapes/tape-02-act2-arboretum-vault.webp',
    imageAlt: 'Genesis RPG Digital Tape Plans — Zero-G Arboretum Vault',
    url: 'https://genesisrpg.com/tapes/plans/',
    noindex: true
  },
  {
    path: 'generator',
    title: 'Character Generator — Genesis RPG Engine',
    description: 'Create canonical Genesis RPG operatives across 11 alien species using Tables #1.1-#1.14, roll d100 attributes, complete I.G.A.L. courses, and allocate occupational skills.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Generator & Player Tools',
    url: 'https://genesisrpg.com/machina/generator/'
  },
  {
    path: 'manual',
    title: 'Manual Character Creator — Genesis RPG Engine',
    description: 'Manually enter and customize a Genesis RPG operative sheet with direct attribute, trauma segment, skill, equipment, and portrait controls plus optional derived-stat calculation.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Manual Character Creator',
    url: 'https://genesisrpg.com/machina/manual/'
  },
  {
    path: 'flight',
    title: 'Star Travel & Delta-Warp Flight Calculator — Genesis RPG Engine',
    description: 'Calculate interstellar travel times, 3D Euclidean distances, DWarp core mass-to-power DeltaRatio, and inertial dampening G-limits for space travel in Genesis RPG.',
    image: 'https://genesisrpg.com/images/space-travel-Einstein-Rosen-Bridge-JGabas-Esteban.webp',
    imageAlt: 'Einstein-Rosen Bridge wormhole illustration by J.Gabás Esteban',
    url: 'https://genesisrpg.com/machina/flight/'
  },
  {
    path: 'currency',
    title: 'Currency & Planetary Trade Converter — Genesis RPG Engine',
    description: 'Convert Genesis RPG Alliance Dits (Đ), Eebekian Bolbs, Free League Coins, and Terran Rupees, estimate underworld Slash collateral, and calculate Equations 2a/2b planetary market prices.',
    image: 'https://genesisrpg.com/images/economics/dit-disk-2239.webp',
    imageAlt: 'Alliance Financial Trust Dit-Disk visual plate',
    url: 'https://genesisrpg.com/machina/currency/'
  },
  {
    path: 'travel',
    title: 'Planetary Vehicle Travel Time Calculator — Genesis RPG Engine',
    description: 'Calculate planetary surface, hover, air, and water travel times and Batt endurance for all canonical non-spacefaring Genesis RPG vehicles at Average or Max speed.',
    image: 'https://genesisrpg.com/images/HOVRBIK.webp',
    imageAlt: 'Genesis RPG Hover Bike illustration',
    url: 'https://genesisrpg.com/machina/travel/'
  },
  {
    path: 'combat',
    title: 'Combat Wizard & GM Co-Pilot — Genesis RPG Engine',
    description: 'Interactive 5-step Genesis RPG tactical combat conductor supporting Procedures 1-3, Table #3.1/#3.2/#3.3 calculations, hit location trauma resolution, and GM coaching.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Combat Wizard',
    url: 'https://genesisrpg.com/machina/combat/'
  },
  {
    path: 'shop',
    title: 'Foundation Outfitter & Exchange — Genesis RPG Engine',
    description: 'Acquire canonical Genesis RPG equipment, weapons, armour, pharmaceuticals, vehicles, and starport transit using Alliance Financial Trust Dit-Disk balances.',
    image: 'https://genesisrpg.com/images/Genesis-dit-disc.webp',
    imageAlt: 'Genesis RPG Alliance Financial Trust Dit-Disk',
    url: 'https://genesisrpg.com/machina/shop/'
  },
  {
    path: 'outfitter',
    title: 'Foundation Outfitter & Exchange — Genesis RPG Engine',
    description: 'Acquire canonical Genesis RPG equipment, weapons, armour, pharmaceuticals, vehicles, and starport transit using Alliance Financial Trust Dit-Disk balances.',
    image: 'https://genesisrpg.com/images/Genesis-dit-disc.webp',
    imageAlt: 'Genesis RPG Alliance Financial Trust Dit-Disk',
    url: 'https://genesisrpg.com/machina/outfitter/',
    canonical: 'https://genesisrpg.com/machina/shop/'
  },
  {
    path: 'adventure',
    title: 'Adventure Setup & Scene Briefing — Genesis RPG Engine',
    description: 'Select an operative team, choose a canonical Genesis RPG adventure, and launch tactical scenes directly into the Caudex Machina Combat Wizard.',
    image: 'https://genesisrpg.com/images/Adventures.webp',
    imageAlt: 'Alien landscape from Genesis RPG Adventures',
    url: 'https://genesisrpg.com/machina/adventure/'
  },
  {
    path: 'life',
    title: 'Character Life & Hazard Resolution — Genesis RPG Engine',
    description: 'Resolve canonical Genesis RPG Character Life events—encumbered marches, heat and cold exposure, gravity shifts, wounds, and skill trials—for your team and active scene.',
    image: 'https://genesisrpg.com/images/Adventures2.webp',
    imageAlt: 'Genesis RPG Character Life & Frontier Survival',
    url: 'https://genesisrpg.com/machina/life/'
  },
  {
    path: 'navigation',
    title: 'Star Travel & Delta-Warp Flight Calculator — Genesis RPG Engine',
    description: 'Calculate interstellar travel times, 3D Euclidean distances, DWarp core mass-to-power DeltaRatio, and inertial dampening G-limits for space travel in Genesis RPG.',
    image: 'https://genesisrpg.com/images/space-travel-Einstein-Rosen-Bridge-JGabas-Esteban.webp',
    imageAlt: 'Einstein-Rosen Bridge wormhole illustration by J.Gabás Esteban',
    url: 'https://genesisrpg.com/machina/navigation/',
    canonical: 'https://genesisrpg.com/machina/flight/'
  },
  {
    path: 'dice',
    title: 'Dice Roller Tray — Genesis RPG Engine',
    description: 'Interactive dice rolling tray for Genesis RPG: roll D100 percentiles, skill check pools, and trauma injury tables with realistic audio and roll logs.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Generator & Player Tools',
    url: 'https://genesisrpg.com/machina/dice/'
  },
  {
    path: 'vault',
    title: 'Character Vault — Genesis RPG Engine',
    description: 'Cloud archive of your saved Genesis RPG operative character sheets. Manage, level up, export PDF sheets, and share public links.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Generator & Player Tools',
    url: 'https://genesisrpg.com/machina/vault/',
    noindex: true
  },
  {
    path: 'teams',
    title: 'Character Teams & Squads — Genesis RPG Engine',
    description: 'Assemble and manage player operative teams, view squad member summaries, and generate shareable tactical group cards.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Generator & Player Tools',
    url: 'https://genesisrpg.com/machina/teams/'
  },
  {
    path: 'universe',
    title: 'Universe Directory — Genesis RPG Engine',
    description: 'Browse public operatives created across Foundation and Pleiades space by the Genesis RPG community.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Generator & Player Tools',
    url: 'https://genesisrpg.com/machina/universe/'
  },
  {
    path: 'admin',
    title: 'Administration Console — Genesis RPG Engine',
    description: 'Foundation Database Administration Console for Genesis RPG.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Administration Console',
    url: 'https://genesisrpg.com/machina/admin/',
    noindex: true
  },
  {
    path: 'ai-key',
    title: 'AI Key Configuration — Genesis RPG Engine',
    description: 'Configure your Google Gemini API key for AI character portraits and squad photography in Genesis RPG.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine AI Key Configuration',
    url: 'https://genesisrpg.com/machina/ai-key/',
    noindex: true
  },
  {
    path: 'mcp',
    title: 'MCP & Agent API — theEngine (Carakuss Dawn Demo)',
    description: 'Connect Google Antigravity, Google Gemini CLI, Claude Desktop, Claude Code/Web, Cursor, or any Streamable HTTP MCP client directly to https://genesisrpg.com/mcp for zero-LLM-math Genesis RPG tactical play.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'theEngine Public MCP & Agent API Connection Guide',
    url: 'https://genesisrpg.com/machina/mcp/'
  },
  {
    path: 'character',
    title: 'Character Sheet Viewer — Genesis RPG Engine',
    description: 'Inspect official Genesis RPG character sheets, d100 attributes, anatomical trauma records, skills, and canonical backstories.',
    image: 'https://genesisrpg.com/machina/images/og-image.jpg',
    imageAlt: 'Genesis Engine Character Sheet Viewer',
    url: 'https://genesisrpg.com/machina/character/'
  },
  ...CANONICAL_UNIVERSE_PERSONALITIES.map((char) => {
    const imgPath = char.imageUrl || '/machina/images/og-image.jpg';
    const fullImg = imgPath.startsWith('http')
      ? imgPath
      : imgPath.startsWith('/images/')
        ? `https://genesisrpg.com${imgPath}`
        : `https://genesisrpg.com/machina${imgPath.startsWith('/') ? '' : '/'}${imgPath}`;
    const occ = char.vitals?.occupationName || 'Operative';
    return {
      path: `character/${char.id}`,
      title: `${char.name} — Genesis Universe Dossier (${char.raceName} ${occ})`,
      description: `Canonical Genesis RPG Universe Character Dossier for ${char.name} (${char.raceName} • ${occ}). Explore full attributes, skills, gear, and Caudex story appearances.`,
      image: fullImg,
      imageAlt: `Portrait of ${char.name}`,
      url: `https://genesisrpg.com/machina/character/${char.id}/`
    };
  })
];

function injectMeta(html, route) {
  let modified = html;

  // Title
  modified = modified.replace(/<title>.*?<\/title>/i, `<title>${route.title}</title>`);

  // Meta description
  modified = modified.replace(/<meta name="description" content=".*?" \/>/i, `<meta name="description" content="${route.description}" />`);

  // Self-referencing canonical URL (or alias target)
  const canonicalUrl = route.canonical || route.url;
  if (/<link rel="canonical" href=".*?" \/>/i.test(modified)) {
    modified = modified.replace(/<link rel="canonical" href=".*?" \/>/i, `<link rel="canonical" href="${canonicalUrl}" />`);
  } else {
    modified = modified.replace(/<\/head>/i, `    <link rel="canonical" href="${canonicalUrl}" />\n  </head>`);
  }

  // Optional noindex for private / admin routes
  if (route.noindex && !/<meta name="robots"/i.test(modified)) {
    modified = modified.replace(/<\/head>/i, `    <meta name="robots" content="noindex, nofollow" />\n  </head>`);
  }

  // Open Graph
  modified = modified.replace(/<meta property="og:title" content=".*?" \/>/i, `<meta property="og:title" content="${route.title}" />`);
  modified = modified.replace(/<meta property="og:description" content=".*?" \/>/i, `<meta property="og:description" content="${route.description}" />`);
  modified = modified.replace(/<meta property="og:url" content=".*?" \/>/i, `<meta property="og:url" content="${route.url}" />`);
  modified = modified.replace(/<meta property="og:image" content=".*?" \/>/i, `<meta property="og:image" content="${route.image}" />`);
  modified = modified.replace(/<meta property="og:image:alt" content=".*?" \/>/i, `<meta property="og:image:alt" content="${route.imageAlt}" />`);

  // Twitter Cards
  modified = modified.replace(/<meta name="twitter:title" content=".*?" \/>/i, `<meta name="twitter:title" content="${route.title}" />`);
  modified = modified.replace(/<meta name="twitter:description" content=".*?" \/>/i, `<meta name="twitter:description" content="${route.description}" />`);
  modified = modified.replace(/<meta name="twitter:image" content=".*?" \/>/i, `<meta name="twitter:image" content="${route.image}" />`);
  modified = modified.replace(/<meta name="twitter:image:alt" content=".*?" \/>/i, `<meta name="twitter:image:alt" content="${route.imageAlt}" />`);

  return modified;
}

for (const route of ROUTES) {
  const routeDir = path.join(distDir, route.path);
  if (!fs.existsSync(routeDir)) {
    fs.mkdirSync(routeDir, { recursive: true });
  }
  const routeHtml = injectMeta(baseHtml, route);
  fs.writeFileSync(path.join(routeDir, 'index.html'), routeHtml, 'utf8');
  console.log(`Pre-rendered route HTML with custom social meta: /machina/${route.path}/index.html`);
}
