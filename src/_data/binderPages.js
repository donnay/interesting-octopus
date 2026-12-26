const BINDER_PAGES = [
  // Caudex Regulum (25 pages)
  { path: "/regulum/", url: "/regulum/", title: "Introduction", book: "Caudex Regulum" },
  { path: "/regulum/about/", url: "/regulum/about/", title: "About", book: "Caudex Regulum" },
  { path: "/regulum/about/updates/", url: "/regulum/about/updates/", title: "Feature Updates & Tool Guides", book: "Caudex Regulum" },
  { path: "/regulum/about/foreword/", url: "/regulum/about/foreword/", title: "Foreword", book: "Caudex Regulum" },
  { path: "/regulum/about/copyright/", url: "/regulum/about/copyright/", title: "Copyright", book: "Caudex Regulum" },
  { path: "/regulum/about/methods/", url: "/regulum/about/methods/", title: "Methods", book: "Caudex Regulum" },
  { path: "/regulum/about/mcp/", url: "/regulum/about/mcp/", title: "MCP & Agent API", book: "Caudex Regulum" },
  { path: "/regulum/about/donate/", url: "/regulum/about/donate/", title: "Donate", book: "Caudex Regulum" },
  { path: "/regulum/about/privacy/", url: "/regulum/about/privacy/", title: "Privacy Policy", book: "Caudex Regulum" },
  { path: "/regulum/about/terms/", url: "/regulum/about/terms/", title: "Terms of Service", book: "Caudex Regulum" },
  { path: "/regulum/characters/", url: "/regulum/characters/", title: "Character", book: "Caudex Regulum" },
  { path: "/regulum/characters/characters/", url: "/regulum/characters/characters/", title: "Description", book: "Caudex Regulum" },
  { path: "/regulum/characters/occupations/", url: "/regulum/characters/occupations/", title: "Occupations", book: "Caudex Regulum" },
  { path: "/regulum/characters/character-generation/", url: "/regulum/characters/character-generation/", title: "Character Generation Rules", book: "Caudex Regulum" },
  { path: "/regulum/characters/char-gen-tables/", url: "/regulum/characters/char-gen-tables/", title: "Character Generation Tables", book: "Caudex Regulum" },
  { path: "/regulum/characters/char-gen-example/", url: "/regulum/characters/char-gen-example/", title: "Character Generation Examples", book: "Caudex Regulum" },
  { path: "/regulum/characters/character-sheet/", url: "/regulum/characters/character-sheet/", title: "Character Sheet", book: "Caudex Regulum" },
  { path: "/regulum/character-life/", url: "/regulum/character-life/", title: "Character Life", book: "Caudex Regulum" },
  { path: "/regulum/character-life/character-life/", url: "/regulum/character-life/character-life/", title: "Character Life Description", book: "Caudex Regulum" },
  { path: "/regulum/character-life/star-travel/", url: "/regulum/character-life/star-travel/", title: "Star Travel", book: "Caudex Regulum" },
  { path: "/regulum/character-life/char-life-tables/", url: "/regulum/character-life/char-life-tables/", title: "Character Life Tables", book: "Caudex Regulum" },
  { path: "/regulum/combat/", url: "/regulum/combat/", title: "Combat", book: "Caudex Regulum" },
  { path: "/regulum/combat/combat/", url: "/regulum/combat/combat/", title: "Combat Rules", book: "Caudex Regulum" },
  { path: "/regulum/combat/combat-tables/", url: "/regulum/combat/combat-tables/", title: "Combat Tables", book: "Caudex Regulum" },
  { path: "/regulum/combat/combat-dam-tables/", url: "/regulum/combat/combat-dam-tables/", title: "Combat Damage Tables", book: "Caudex Regulum" },
  { path: "/regulum/combat/combat-example/", url: "/regulum/combat/combat-example/", title: "Combat Example", book: "Caudex Regulum" },
  { path: "/regulum/adventures/", url: "/regulum/adventures/", title: "Adventures", book: "Caudex Regulum" },
  { path: "/regulum/adventures/andromedianrose/", url: "/regulum/adventures/andromedianrose/", title: "The Andromedian Rose", book: "Caudex Regulum" },
  { path: "/regulum/adventures/andromedianrose/tape-02-andromedian-rose/", url: "/regulum/adventures/andromedianrose/tape-02-andromedian-rose/", title: "Tape 02: The Andromedian Rose Zine", book: "Caudex Regulum" },
  { path: "/regulum/adventures/sednarendezvous/", url: "/regulum/adventures/sednarendezvous/", title: "Sedna Rendezvous", book: "Caudex Regulum" },
  { path: "/regulum/adventures/sednarendezvous/tape-01-dead-signal/", url: "/regulum/adventures/sednarendezvous/tape-01-dead-signal/", title: "Tape 01: Dead Signal at Sedna Zine", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/", url: "/regulum/adventures/zines/", title: "Free Zines (Issues 01–06)", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/dead-signal-at-sedna/", url: "/regulum/adventures/zines/dead-signal-at-sedna/", title: "Zine 01: Dead Signal at Sedna", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/the-andromedian-rose/", url: "/regulum/adventures/zines/the-andromedian-rose/", title: "Zine 02: The Andromedian Rose", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/cold-signal-at-danderon-5/", url: "/regulum/adventures/zines/cold-signal-at-danderon-5/", title: "Zine 03: Cold Signal at Danderon 5", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/claim-jump-at-milmoth/", url: "/regulum/adventures/zines/claim-jump-at-milmoth/", title: "Zine 04: Claim Jump at Milmoth", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/red-moons-of-carakuss/", url: "/regulum/adventures/zines/red-moons-of-carakuss/", title: "Zine 05: Red Moons of Carakuss", book: "Caudex Regulum" },
  { path: "/regulum/adventures/zines/siege-at-berland-sea/", url: "/regulum/adventures/zines/siege-at-berland-sea/", title: "Zine 06: Siege at Berland Sea", book: "Caudex Regulum" },

  // Caudex Centia (34 pages)
  { path: "/centia/", url: "/centia/", title: "Introduction", book: "Caudex Centia" },
  { path: "/centia/history/", url: "/centia/history/", title: "History", book: "Caudex Centia" },
  { path: "/centia/races/", url: "/centia/races/", title: "All Races", book: "Caudex Centia" },
  { path: "/centia/player-races/", url: "/centia/player-races/", title: "Player Races Showcase", book: "Caudex Centia" },
  { path: "/centia/non-player-races/", url: "/centia/non-player-races/", title: "Non-Player Races Showcase", book: "Caudex Centia" },
  { path: "/centia/races/human/", url: "/centia/races/human/", title: "Human", book: "Caudex Centia" },
  { path: "/centia/races/aracnian/", url: "/centia/races/aracnian/", title: "Aracnian", book: "Caudex Centia" },
  { path: "/centia/races/eebek/", url: "/centia/races/eebek/", title: "Eebek", book: "Caudex Centia" },
  { path: "/centia/races/faborian/", url: "/centia/races/faborian/", title: "Faborian", book: "Caudex Centia" },
  { path: "/centia/races/fenbin/", url: "/centia/races/fenbin/", title: "Fenbin", book: "Caudex Centia" },
  { path: "/centia/races/krane/", url: "/centia/races/krane/", title: "Krane", book: "Caudex Centia" },
  { path: "/centia/races/lowkaa/", url: "/centia/races/lowkaa/", title: "Low Kaa", book: "Caudex Centia" },
  { path: "/centia/races/mahendoshi/", url: "/centia/races/mahendoshi/", title: "Mahendoshi", book: "Caudex Centia" },
  { path: "/centia/races/sooacoli/", url: "/centia/races/sooacoli/", title: "Sooaacoli", book: "Caudex Centia" },
  { path: "/centia/races/tanaian/", url: "/centia/races/tanaian/", title: "Tanaian", book: "Caudex Centia" },
  { path: "/centia/races/vjespere/", url: "/centia/races/vjespere/", title: "Vjesperé", book: "Caudex Centia" },
  { path: "/centia/politics/", url: "/centia/politics/", title: "Politics & Military", book: "Caudex Centia" },
  { path: "/centia/economics/", url: "/centia/economics/", title: "Economics & Commerce", book: "Caudex Centia" },
  { path: "/centia/star-systems/", url: "/centia/star-systems/", title: "Star Travel", book: "Caudex Centia" },
  { path: "/centia/star-systems/catalog/", url: "/centia/star-systems/catalog/", title: "3D Star Catalog", book: "Caudex Centia" },
  { path: "/centia/star-systems/sol/", url: "/centia/star-systems/sol/", title: "Sol System", book: "Caudex Centia" },
  { path: "/centia/star-systems/first-sphere/", url: "/centia/star-systems/first-sphere/", title: "First Sphere", book: "Caudex Centia" },
  { path: "/centia/technology/", url: "/centia/technology/", title: "Technology", book: "Caudex Centia" },
  { path: "/centia/technology/clothing/", url: "/centia/technology/clothing/", title: "Clothing", book: "Caudex Centia" },
  { path: "/centia/technology/communications/", url: "/centia/technology/communications/", title: "Communications", book: "Caudex Centia" },
  { path: "/centia/technology/computer/", url: "/centia/technology/computer/", title: "Computer", book: "Caudex Centia" },
  { path: "/centia/technology/defense/", url: "/centia/technology/defense/", title: "Defense", book: "Caudex Centia" },
  { path: "/centia/technology/equipment/", url: "/centia/technology/equipment/", title: "Equipment", book: "Caudex Centia" },
  { path: "/centia/technology/medical/", url: "/centia/technology/medical/", title: "Medical", book: "Caudex Centia" },
  { path: "/centia/technology/sensors/", url: "/centia/technology/sensors/", title: "Sensors", book: "Caudex Centia" },
  { path: "/centia/technology/starships/", url: "/centia/technology/starships/", title: "Starships", book: "Caudex Centia" },
  { path: "/centia/technology/transportation/", url: "/centia/technology/transportation/", title: "Transportation", book: "Caudex Centia" },
  { path: "/centia/technology/weapons/", url: "/centia/technology/weapons/", title: "Weapons", book: "Caudex Centia" },
  { path: "/centia/technology/equipment-tables/", url: "/centia/technology/equipment-tables/", title: "Equipment Tables", book: "Caudex Centia" },

  // Caudex Universum (8 pages)
  { path: "/universum/", url: "/universum/", title: "Stories", book: "Caudex Universum" },
  { path: "/universum/aninterstellarchristmas/", url: "/universum/aninterstellarchristmas/", title: "An Interstellar Christmas", book: "Caudex Universum" },
  { path: "/universum/writersguidetogenesis/", url: "/universum/writersguidetogenesis/", title: "Writers' Guide to Genesis", book: "Caudex Universum" },
  { path: "/universum/vaughn-marie-pendleton/", url: "/universum/vaughn-marie-pendleton/", title: "Vaughn Marie Pendleton", book: "Caudex Universum" },
  { path: "/universum/welcometotalemeed/", url: "/universum/welcometotalemeed/", title: "Welcome to Talemeed", book: "Caudex Universum" },
  { path: "/universum/hellofawaytodie/", url: "/universum/hellofawaytodie/", title: "Hell of a Way to Die", book: "Caudex Universum" },
  { path: "/universum/betweentherocks/", url: "/universum/betweentherocks/", title: "Between the Rocks!", book: "Caudex Universum" },
  { path: "/universum/risingsun/", url: "/universum/risingsun/", title: "The Rising Sun", book: "Caudex Universum" }
];

function normalizeBinderPath(pageUrl) {
  if (!pageUrl || typeof pageUrl !== "string") return "";
  let clean = pageUrl.split(/[?#]/)[0].trim();
  if (!clean) return "";
  if (!clean.startsWith("/")) clean = `/${clean}`;
  clean = clean.replace(/\/index\.html$/i, "/");
  if (!clean.endsWith("/")) clean = `${clean}/`;
  return clean;
}

function getBinderNav(pageUrl) {
  const normalized = normalizeBinderPath(pageUrl);
  const idx = BINDER_PAGES.findIndex((entry) => entry.path === normalized);
  if (idx === -1) return null;

  const current = BINDER_PAGES[idx];
  const prev = idx > 0 ? BINDER_PAGES[idx - 1] : null;
  const next = idx < BINDER_PAGES.length - 1 ? BINDER_PAGES[idx + 1] : null;
  const bookPages = BINDER_PAGES.filter((entry) => entry.book === current.book);
  const bookIdx = bookPages.findIndex((entry) => entry.path === normalized);

  return {
    index: idx + 1,
    total: BINDER_PAGES.length,
    book: current.book,
    bookIndex: bookIdx + 1,
    bookTotal: bookPages.length,
    current,
    prev,
    next,
    prevCrossBook: Boolean(prev && prev.book !== current.book),
    nextCrossBook: Boolean(next && next.book !== current.book)
  };
}

const BOOK_ROOT_LABELS = {
  regulum: { title: "Caudex Regulum", url: "/regulum/" },
  centia: { title: "Caudex Centia", url: "/centia/" },
  universum: { title: "Caudex Universum", url: "/universum/" }
};

function getBreadcrumbs(pageUrl, pageTitle = "") {
  const normalized = normalizeBinderPath(pageUrl);
  if (!normalized || normalized === "/") return null;

  const segments = normalized.split("/").filter(Boolean);
  // Render breadcrumbs on 2- and 3-level pages (e.g. /regulum/combat/ or /regulum/combat/combat-dam-tables/)
  if (segments.length < 2) return null;

  const rootKey = segments[0];
  const rootMeta = BOOK_ROOT_LABELS[rootKey];
  if (!rootMeta) return null;

  const trail = [
    { title: "Home", url: "/" },
    { title: rootMeta.title, url: rootMeta.url }
  ];

  // Add intermediate parent levels for 3- and 4-level pages (e.g., Adventures > Sedna Rendezvous > Tape 01)
  if (segments.length >= 3) {
    const parentPath = `/${segments[0]}/${segments[1]}/`;
    const parentEntry = BINDER_PAGES.find((entry) => entry.path === parentPath);
    if (parentEntry) {
      trail.push({ title: parentEntry.title, url: parentEntry.url });
    }
  }
  if (segments.length >= 4) {
    const subParentPath = `/${segments[0]}/${segments[1]}/${segments[2]}/`;
    const subParentEntry = BINDER_PAGES.find((entry) => entry.path === subParentPath);
    if (subParentEntry) {
      trail.push({ title: subParentEntry.title, url: subParentEntry.url });
    }
  }

  const currentEntry = BINDER_PAGES.find((entry) => entry.path === normalized);
  const currentTitle = currentEntry?.title || pageTitle || segments[segments.length - 1];
  trail.push({ title: currentTitle, url: null });

  return trail;
}

module.exports = {
  BINDER_PAGES,
  normalizeBinderPath,
  getBinderNav,
  getBreadcrumbs
};
