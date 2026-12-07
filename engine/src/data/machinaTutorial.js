export const TUTORIAL_STORAGE_KEY = 'genesis_machina_tutorial_v1';

export const DEFAULT_TUTORIAL_STATE = {
  hasSeenWelcome: false,
  jitEnabled: true,
  seenTools: []
};

export const TUTORIAL_STOPS = [
  {
    id: 'generator',
    title: 'Character Generator',
    route: '/generator',
    tagline: 'Roll a full 1988-canon operative in minutes.',
    tips: [
      'Choose any of the 11 sentient species to apply authentic racial bases, dice variances, and body-segment damage boxes.',
      'Step through IGAL schooling, occupation prerequisites, and starting Dits—or toggle AI portrait generation.',
      'Sign in with a registered account to save operatives to your Cloud Vault and share read-only character links.'
    ],
    rulebookUrl: '/regulum/characters/character-generation/index.html',
    rulebookLabel: 'Character Generation Rules'
  },
  {
    id: 'manual',
    title: 'Manual Character Creator',
    route: '/manual',
    tagline: 'Transcribe paper binders or hand-craft exact stats.',
    tips: [
      'Enter custom Primary Attributes directly; Secondary Attributes (AIM, BRAWL, MOVE) and CO-scaled damage boxes auto-calculate.',
      'Ideal for digitizing tabletop sheets from original 1988 sessions or building bespoke NPCs for your campaign.',
      'Save directly into your Cloud Vault to use with Outfitter, Character Life, and Combat Wizard.'
    ],
    rulebookUrl: '/regulum/characters/character-generation/index.html',
    rulebookLabel: 'Character Generation Rules'
  },
  {
    id: 'vault',
    title: 'My Characters (Vault)',
    route: '/vault',
    tagline: 'Manage, print, export, and share your saved operatives.',
    tips: [
      'Open any saved character for a full live sheet with AIM/BRAWL/MOVE math, anatomical trauma boxes, and inventory.',
      'Export clean Markdown dossiers for tabletop prep or share public read-only links with your Game Master.',
      'Upload or generate compressed WebP portraits that sync across Squads and Adventure Setup.'
    ],
    rulebookUrl: '/regulum/characters/character-sheet/index.html',
    rulebookLabel: 'Character Sheet'
  },
  {
    id: 'shop',
    title: 'Outfitter & Shop',
    route: '/shop',
    tagline: 'Browse and equip all 605 canonical Genesis items.',
    tips: [
      'Filter across Clothing, Weapons, Defense, Sensors, Medical, Computers, and Transport with live Dit pricing.',
      'Assign gear directly to a Vault character to track real-time kg encumbrance and movement penalties.',
      'Use 1-click aiPC loadouts to kit out an operative for vacuum, frontier, or boarding missions fast.'
    ],
    rulebookUrl: '/centia/technology/index.html',
    rulebookLabel: 'Technology & Equipment'
  },
  {
    id: 'teams',
    title: 'Squads & Teams',
    route: '/teams',
    tagline: 'Assemble crews and boarding parties for campaign play.',
    tips: [
      'Group Vault operatives and canonical Universe Personalities into a single active squad.',
      'Share squad links with your table so everyone can inspect crew rosters and roles at a glance.',
      'Load any squad directly into Adventure Setup, Character Life, or Combat Wizard in one click.'
    ],
    rulebookUrl: '/regulum/adventures/index.html',
    rulebookLabel: 'Adventures & Squads'
  },
  {
    id: 'universe',
    title: 'Universe Personalities',
    route: '/universe',
    tagline: 'Explore 17 canonical figures from Known Space.',
    tips: [
      'Inspect canon characters from Caudex Universum stories—like Nixole, Vaughn Marie Pendleton, and K’tchk.',
      'Use them as instant pre-generated PCs, rival NPCs, or guest crew members in your adventures.',
      'Open any personality card to view full stats, lore background, and shareable dossier links.'
    ],
    rulebookUrl: '/centia/races/index.html',
    rulebookLabel: 'All Races & Lore'
  },
  {
    id: 'adventure',
    title: 'Adventure Setup',
    route: '/adventure',
    tagline: 'Run pre-loaded 1988 modules or custom missions.',
    tips: [
      'Load Sedna Rendezvous or The Andromedian Rose with pre-built scenes, NPC rosters, and read-aloud briefings.',
      'Assign your boarding squad, track mission milestones, and trigger pacing events at the table.',
      'Escalate any encounter directly into the Combat Wizard or Character Life simulator with one click.'
    ],
    rulebookUrl: '/regulum/adventures/index.html',
    rulebookLabel: 'Adventures Chapter'
  },
  {
    id: 'life',
    title: 'Character Life',
    route: '/life',
    tagline: 'Resolve day-to-day survival, healing, and skill trials.',
    tips: [
      'Run 1:100sd attribute and skill checks, encumbered marches, gravity shifts, and extreme heat/cold exposure.',
      'Track wound stabilization, Sickbay healing recovery, Performance Points, and multi-year aging.',
      'Apply trials to a single operative or across an entire active squad at once.'
    ],
    rulebookUrl: '/regulum/character-life/character-life/index.html',
    rulebookLabel: 'Character Life Rules'
  },
  {
    id: 'combat',
    title: 'Combat Wizard',
    route: '/combat',
    tagline: 'Step through Genesis’s 5-step ballistic & trauma combat.',
    tips: [
      'Follow the guided sequence: Surprise → Primary Attack → Action Points → To-Hit & Range → Hit-Location Trauma.',
      'Preview exact To-Hit modifiers (AIM vs. range and adversity) before committing each shot.',
      'Track per-limb damage, organ-system percentages, and field triage without flipping through five tables.'
    ],
    rulebookUrl: '/regulum/combat/combat/index.html',
    rulebookLabel: 'Combat Rules'
  },
  {
    id: 'flight',
    title: 'Flight Calculator',
    route: '/flight',
    tagline: 'Plot Delta-Warp jumps and sublight system transits.',
    tips: [
      'Calculate interstellar Delta-Warp travel times across the First Sphere and Sol System star catalog.',
      'Compare sublight propulsion drives (Chemical, Ion, Fusion, and Tanaian Reactionless) with transit timelines.',
      'Jump straight to the 3D Star Catalog or Sol System Astrography from the Rulebook Reference link above.'
    ],
    rulebookUrl: '/centia/star-systems/index.html',
    rulebookLabel: 'Star Travel & Systems'
  },
  {
    id: 'dice',
    title: 'Dice Roller Tray',
    route: '/dice',
    tagline: 'Fast 1:100sd, 1:10sd, and custom dice with roll history.',
    tips: [
      'Roll percentile (1:100sd), 1:10sd hit locations, or multi-die attribute spreads with instant history logging.',
      'Pop out the standalone compact Dice Tray window (?popup=1) to keep beside your notes or virtual tabletop.',
      'Use quick presets for common Genesis checks during live sessions.'
    ],
    rulebookUrl: '/regulum/about/methods/index.html',
    rulebookLabel: 'Dice & Mechanics'
  },
  {
    id: 'mcp',
    title: 'AI Key & MCP Agent API',
    route: '/mcp',
    tagline: 'Connect AI Game Masters or bring your own Gemini key.',
    tips: [
      'Connect Claude, Gemini CLI, or Antigravity directly to theEngine rules via the public MCP server (com.genesisrpg/the-engine).',
      'Optional: add your own Gemini API key in AI Key Configuration (/machina/ai-key) to unlock custom AI portrait generation.',
      'All core Genesis tabletop tools work 100% free without any API key.'
    ],
    rulebookUrl: '/regulum/about/mcp/index.html',
    rulebookLabel: 'MCP Documentation'
  }
];

const ROUTE_TO_TUTORIAL_ID = {
  generator: 'generator',
  manual: 'manual',
  create: 'manual',
  vault: 'vault',
  character: 'vault',
  shop: 'shop',
  outfitter: 'shop',
  teams: 'teams',
  squads: 'teams',
  universe: 'universe',
  personalities: 'universe',
  adventure: 'adventure',
  life: 'life',
  'character-life': 'life',
  combat: 'combat',
  wizard: 'combat',
  flight: 'flight',
  navigation: 'flight',
  dice: 'dice',
  mcp: 'mcp',
  'ai-key': 'mcp'
};

export function resolveTutorialToolId(pathname = '/') {
  const clean = String(pathname || '/')
    .replace(/^\/machina\/?/i, '')
    .replace(/^\/+|\/+$/g, '');
  const firstSegment = clean.split('/')[0]?.toLowerCase() || 'generator';
  return ROUTE_TO_TUTORIAL_ID[firstSegment] || null;
}

export function getTutorialStop(toolId) {
  return TUTORIAL_STOPS.find((stop) => stop.id === toolId) || TUTORIAL_STOPS[0];
}

export function loadTutorialState() {
  try {
    const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TUTORIAL_STATE, seenTools: [] };
    const parsed = JSON.parse(raw);
    return {
      hasSeenWelcome: Boolean(parsed?.hasSeenWelcome),
      jitEnabled: parsed?.jitEnabled !== false,
      seenTools: Array.isArray(parsed?.seenTools) ? [...new Set(parsed.seenTools)] : []
    };
  } catch {
    return { ...DEFAULT_TUTORIAL_STATE, seenTools: [] };
  }
}

export function saveTutorialState(state) {
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function resetTutorialState() {
  const fresh = { hasSeenWelcome: true, jitEnabled: true, seenTools: [] };
  saveTutorialState(fresh);
  return fresh;
}
