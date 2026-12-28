// Dynamic Meta & Open Graph / Twitter Card Manager for Genesis Engine Character Sheets
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';

const DEFAULT_META = {
  title: 'Genesis Engine — Game Master & Player Tools',
  description: 'Genesis RPG Engine — Interactive Character Generator, Official Character Sheet Vault, Dice Rolling, AI Portrait Generation, and Game Master narration tools.',
  url: 'https://genesisrpg.com/machina/',
  image: 'https://genesisrpg.com/machina/images/og-image.jpg',
  imageAlt: 'Genesis Engine Character Generator & Player Tools',
  type: 'website'
};

function setOrUpdateMetaTag(selector, attrName, attrValue, content) {
  let element = document.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export const FLIGHT_CALCULATOR_META = {
  title: 'Star Travel & Delta-Warp Flight Calculator — Genesis RPG Engine',
  description: 'Calculate interstellar travel times, 3D Euclidean distances, DWarp core mass-to-power DeltaRatio, and inertial dampening G-limits for space travel in Genesis RPG.',
  url: 'https://genesisrpg.com/machina/flight/',
  image: 'https://genesisrpg.com/images/space-travel-Einstein-Rosen-Bridge-JGabas-Esteban.webp',
  imageAlt: 'Einstein-Rosen Bridge wormhole illustration by J.Gabás Esteban',
  type: 'website'
};

/**
 * Updates document title, Open Graph, and Twitter metadata tags dynamically
 * for the Flight Calculator.
 */
export function updateFlightCalculatorMeta() {
  if (typeof document === 'undefined') return;

  document.title = FLIGHT_CALCULATOR_META.title;
  setOrUpdateMetaTag('meta[name="description"]', 'name', 'description', FLIGHT_CALCULATOR_META.description);
  setOrUpdateMetaTag('meta[property="og:title"]', 'property', 'og:title', FLIGHT_CALCULATOR_META.title);
  setOrUpdateMetaTag('meta[property="og:description"]', 'property', 'og:description', FLIGHT_CALCULATOR_META.description);
  setOrUpdateMetaTag('meta[property="og:url"]', 'property', 'og:url', FLIGHT_CALCULATOR_META.url);
  setOrUpdateMetaTag('meta[property="og:image"]', 'property', 'og:image', FLIGHT_CALCULATOR_META.image);
  setOrUpdateMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', FLIGHT_CALCULATOR_META.imageAlt);
  setOrUpdateMetaTag('meta[property="og:type"]', 'property', 'og:type', FLIGHT_CALCULATOR_META.type);

  setOrUpdateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', FLIGHT_CALCULATOR_META.title);
  setOrUpdateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', FLIGHT_CALCULATOR_META.description);
  setOrUpdateMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', FLIGHT_CALCULATOR_META.image);
  setOrUpdateMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', FLIGHT_CALCULATOR_META.imageAlt);
}

/**
 * Updates document title, Open Graph, and Twitter metadata tags dynamically
 * when viewing a shareable character sheet or modal.
 *
 * @param {Object|null} character - Genesis character sheet object, or null to reset to defaults.
 * @param {string|null} sheetUrl - Canonical shareable URL if available.
 */
export function updateCharacterShareMeta(character, sheetUrl = null) {
  if (typeof document === 'undefined') return;

  if (!character) {
    // Reset to default engine metadata
    document.title = DEFAULT_META.title;
    setOrUpdateMetaTag('meta[name="description"]', 'name', 'description', DEFAULT_META.description);
    setOrUpdateMetaTag('meta[property="og:title"]', 'property', 'og:title', DEFAULT_META.title);
    setOrUpdateMetaTag('meta[property="og:description"]', 'property', 'og:description', DEFAULT_META.description);
    setOrUpdateMetaTag('meta[property="og:url"]', 'property', 'og:url', DEFAULT_META.url);
    setOrUpdateMetaTag('meta[property="og:image"]', 'property', 'og:image', DEFAULT_META.image);
    setOrUpdateMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', DEFAULT_META.imageAlt);
    setOrUpdateMetaTag('meta[property="og:type"]', 'property', 'og:type', DEFAULT_META.type);

    setOrUpdateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', DEFAULT_META.title);
    setOrUpdateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', DEFAULT_META.description);
    setOrUpdateMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', DEFAULT_META.image);
    setOrUpdateMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', DEFAULT_META.imageAlt);
    return;
  }

  // Extract character details
  const name = character.name || 'Unnamed Operative';
  const race = character.raceName || character.raceKey || 'Operative';
  const occupation = character.vitals?.occupation || character.occupation || 'Wanderer';
  const sex = character.sex || 'Unknown';
  const age = character.vitals?.age ? `${character.vitals.age} yrs` : '';

  // Determine character portrait preview photo
  let previewPhoto = character.imageUrl || character.aiPortrait;
  if (!previewPhoto || previewPhoto.trim() === '') {
    const raceKey = (character.raceKey || '').toLowerCase();
    const raceProfile = RACE_VISUAL_PROFILES[raceKey];
    if (raceProfile && raceProfile.image) {
      previewPhoto = raceProfile.image;
    }
  }

  // Convert relative image path to absolute URL if needed
  if (previewPhoto && !previewPhoto.startsWith('http://') && !previewPhoto.startsWith('https://') && !previewPhoto.startsWith('data:')) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://genesisrpg.com';
    previewPhoto = `${origin}${previewPhoto.startsWith('/') ? '' : '/'}${previewPhoto}`;
  }

  // If still no valid image or data URI (which social bots reject), fallback to share-image endpoint if ID exists, else high-res engine og-image
  if (previewPhoto && previewPhoto.startsWith('data:') && character.id) {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://genesisrpg.com';
    previewPhoto = `${origin}/machina/share-image/${character.id}`;
  } else if (!previewPhoto || previewPhoto.startsWith('data:')) {
    previewPhoto = 'https://genesisrpg.com/machina/images/og-image.jpg';
  }

  // Compose title and descriptive meta
  const title = `${name} — Genesis RPG Character Sheet (${race} ${occupation})`;
  
  // Format primary attributes if present
  let attrSummary = '';
  if (character.attributes) {
    const { ps, ag, co, pr, ws, it, mc, in: charIn } = character.attributes;
    const parts = [];
    if (ps !== undefined) parts.push(`PS ${ps}`);
    if (ag !== undefined) parts.push(`AG ${ag}`);
    if (co !== undefined) parts.push(`CO ${co}`);
    if (pr !== undefined) parts.push(`PR ${pr}`);
    if (ws !== undefined) parts.push(`WS ${ws}`);
    if (it !== undefined) parts.push(`IT ${it}`);
    if (mc !== undefined) parts.push(`MC ${mc}`);
    if (charIn !== undefined) parts.push(`IN ${charIn}`);
    if (parts.length > 0) {
      attrSummary = ` • [${parts.slice(0, 5).join(' | ')}]`;
    }
  }

  const bioParts = [race, occupation, sex, age].filter(Boolean).join(' • ');
  const description = `Official Genesis RPG Character Sheet: ${name} (${bioParts})${attrSummary}. View complete attributes, skills, trauma boxes, and gear.`;

  const canonicalUrl = sheetUrl || (typeof window !== 'undefined' ? window.location.href : DEFAULT_META.url);

  // Update DOM Title
  document.title = title;

  // Update Standard & Open Graph Meta Tags
  setOrUpdateMetaTag('meta[name="description"]', 'name', 'description', description);
  setOrUpdateMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setOrUpdateMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setOrUpdateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setOrUpdateMetaTag('meta[property="og:image"]', 'property', 'og:image', previewPhoto);
  setOrUpdateMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', `Portrait of ${name}`);
  setOrUpdateMetaTag('meta[property="og:type"]', 'property', 'og:type', 'profile');

  // Update Twitter Cards
  setOrUpdateMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setOrUpdateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setOrUpdateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setOrUpdateMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', previewPhoto);
  setOrUpdateMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', `Portrait of ${name}`);

  // Inject or update Schema.org Person JSON-LD
  let jsonLdScript = document.getElementById('genesis-character-jsonld');
  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = 'genesis-character-jsonld';
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }

  const schemaJson = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: name,
    description: description,
    image: previewPhoto,
    url: canonicalUrl,
    jobTitle: occupation,
    gender: sex,
    isPartOf: {
      '@type': 'Game',
      name: 'Genesis: The Role-Playing Game',
      url: 'https://genesisrpg.com'
    }
  };

  jsonLdScript.textContent = JSON.stringify(schemaJson);
}
