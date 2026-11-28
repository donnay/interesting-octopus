// Unified Google Analytics 4 (GA4) telemetry helper for theEngine (/machina/*)
// Property: Genesis (properties/264032881) — Measurement ID: G-WQ787F9BJ0
// Strictly zero-PII: never pass user emails, character names, free-text notes, or API keys.

export const GA_MEASUREMENT_ID = 'G-WQ787F9BJ0';

const MODULE_TITLES = {
  generator: {
    module: 'generator',
    title: 'Character Generator — theEngine | Genesis RPG'
  },
  vault: {
    module: 'vault',
    title: 'Character Vault — theEngine | Genesis RPG'
  },
  universe: {
    module: 'universe',
    title: 'Personalities Directory — theEngine | Genesis RPG'
  },
  personalities: {
    module: 'universe',
    title: 'Personalities Directory — theEngine | Genesis RPG'
  },
  teams: {
    module: 'teams',
    title: 'Operative Squads & aiPCs — theEngine | Genesis RPG'
  },
  squads: {
    module: 'teams',
    title: 'Operative Squads & aiPCs — theEngine | Genesis RPG'
  },
  adventure: {
    module: 'adventure',
    title: 'Adventure Setup & Briefing — theEngine | Genesis RPG'
  },
  life: {
    module: 'life',
    title: 'Character Life & Survival — theEngine | Genesis RPG'
  },
  'character-life': {
    module: 'life',
    title: 'Character Life & Survival — theEngine | Genesis RPG'
  },
  combat: {
    module: 'combat',
    title: '5-Step Combat Wizard — theEngine | Genesis RPG'
  },
  flight: {
    module: 'flight',
    title: 'Delta-Warp Flight Calculator — theEngine | Genesis RPG'
  },
  navigation: {
    module: 'flight',
    title: 'Delta-Warp Flight Calculator — theEngine | Genesis RPG'
  },
  shop: {
    module: 'shop',
    title: 'Foundation Outfitter & Shop — theEngine | Genesis RPG'
  },
  outfitter: {
    module: 'shop',
    title: 'Foundation Outfitter & Shop — theEngine | Genesis RPG'
  },
  dice: {
    module: 'dice',
    title: 'Game Master Dice Tray — theEngine | Genesis RPG'
  },
  mcp: {
    module: 'mcp',
    title: 'MCP & Agent API — theEngine | Genesis RPG'
  },
  'ai-key': {
    module: 'ai_key',
    title: 'AI Key Configuration — theEngine | Genesis RPG'
  },
  admin: {
    module: 'admin',
    title: 'Administration Console — theEngine | Genesis RPG'
  },
  character: {
    module: 'sheet',
    title: 'Character Record — theEngine | Genesis RPG'
  },
  share: {
    module: 'share',
    title: 'Shared Operative Record — theEngine | Genesis RPG'
  }
};

/**
 * Normalizes a React Router pathname (relative to /machina basename or full path)
 * into a canonical GA4 page_path so /index.html and trailing slashes never split rows.
 */
export function normalizeEnginePagePath(rawPathname = '/') {
  let clean = String(rawPathname || '/').trim();
  clean = clean.replace(/\/index\.html$/i, '/');
  if (!clean.startsWith('/')) clean = `/${clean}`;

  // Prefix /machina when given React Router's basename-stripped path
  if (clean === '/') {
    return '/machina/generator';
  }
  if (!clean.startsWith('/machina/') && clean !== '/machina') {
    clean = `/machina${clean}`;
  }
  if (clean === '/machina' || clean === '/machina/') {
    return '/machina/generator';
  }
  // Strip trailing slash on leaf routes for uniform GA4 grouping
  return clean.replace(/\/+$/, '');
}

/**
 * Resolves { module, title } metadata for a React Router pathname.
 */
export function resolveEngineRouteMeta(rawPathname = '/') {
  const stripped = String(rawPathname || '/')
    .replace(/^\/machina\/?/i, '')
    .replace(/^\/+|\/+$/g, '');
  const seg = (stripped.split('/')[0] || 'generator').toLowerCase();
  return (
    MODULE_TITLES[seg] || {
      module: seg || 'generator',
      title: 'theEngine (Caudex Machina) — Genesis RPG'
    }
  );
}

/**
 * Sanitizes custom event parameters for GA4 (strips null/undefined, caps strings at 100 chars).
 */
export function sanitizeGa4Params(params = {}) {
  const out = {};
  if (!params || typeof params !== 'object') return out;
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === '') continue;
    if (typeof val === 'boolean') {
      out[key] = val ? 'true' : 'false';
    } else if (typeof val === 'number') {
      if (Number.isFinite(val)) out[key] = Math.round(val * 100) / 100;
    } else {
      out[key] = String(val).trim().slice(0, 100);
    }
  }
  return out;
}

/**
 * Dispatches a custom GA4 event if window.gtag is present. Never throws.
 */
export function trackEvent(eventName, params = {}) {
  if (!eventName || typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return false;
  }
  try {
    const cleanParams = sanitizeGa4Params(params);
    window.gtag('event', eventName, cleanParams);
    return true;
  } catch (err) {
    console.debug('GA4 event skipped:', err?.message || err);
    return false;
  }
}

/**
 * Updates document.title and dispatches a normalized SPA page_view to GA4.
 */
export function trackEnginePageView(rawPathname = '/') {
  const pagePath = normalizeEnginePagePath(rawPathname);
  const { module: engineModule, title: pageTitle } = resolveEngineRouteMeta(rawPathname);

  if (typeof document !== 'undefined' && pageTitle) {
    document.title = pageTitle;
  }

  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return { pagePath, engineModule, pageTitle, sent: false };
  }

  try {
    const origin = window.location?.origin || 'https://genesisrpg.com';
    window.gtag('event', 'page_view', {
      page_title: pageTitle,
      page_path: pagePath,
      page_location: `${origin}${pagePath}`,
      engine_module: engineModule
    });
    return { pagePath, engineModule, pageTitle, sent: true };
  } catch (err) {
    console.debug('GA4 SPA page_view skipped:', err?.message || err);
    return { pagePath, engineModule, pageTitle, sent: false };
  }
}
