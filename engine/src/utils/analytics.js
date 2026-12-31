import {
  isBrowserExtensionSource,
  isFirestoreAssertionError,
  recoverFromFirestoreAssertion
} from './errorRecovery';

// Unified Google Analytics 4 (GA4) telemetry helper for theEngine (/machina/*)
// Property: Genesis (properties/264032881) — Measurement ID: G-WQ787F9BJ0
// Strictly zero-PII: never pass user emails, character names, free-text notes, or API keys.

export const GA_MEASUREMENT_ID = 'G-WQ787F9BJ0';
export const CLARITY_PROJECT_ID = 'zo23rnn2be';

/**
 * Returns true only for production hostnames when not running under WebDriver automation.
 * Keeps localhost, loopback, dev/staging subdomains, and Firebase preview channels out of PROD GA4.
 */
export function isAnalyticsAllowedHost(hostname = '', isWebdriver = false) {
  if (isWebdriver) return false;
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return false;
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    /^(dev|devengine|staging)\./i.test(h) ||
    h.endsWith('.web.app') ||
    h.endsWith('.firebaseapp.com')
  ) {
    return false;
  }
  return true;
}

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
  },
  tapes: {
    module: 'tapes',
    title: 'Digital Tapes CRT Console — theEngine | Genesis RPG'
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

  // Digital Tapes live at public root /tapes and /tapes/* (even when normalized under /machina/tapes/*)
  if (clean === '/tapes' || clean === '/tapes/' || clean === '/machina/tapes' || clean === '/machina/tapes/') {
    return '/tapes';
  }
  if (clean.startsWith('/machina/tapes/')) {
    return clean.replace(/^\/machina/, '').replace(/\/+$/, '');
  }
  if (clean.startsWith('/tapes/')) {
    return clean.replace(/\/+$/, '');
  }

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
  const parts = stripped.split('/').filter(Boolean);
  const seg = (parts[0] || 'generator').toLowerCase();
  if (seg === 'tapes') {
    const sub1 = (parts[1] || '').toLowerCase();
    const sub2 = (parts[2] || '').toLowerCase();
    if (sub1 === 'plans') {
      return {
        module: 'tapes_unlock',
        title: 'Digital Tape Plans — theEngine | Genesis RPG'
      };
    }
    if (sub2 === 'unlock') {
      return {
        module: 'tapes_unlock',
        title: 'Unlock Side B — Digital Tapes | Genesis RPG'
      };
    }
  }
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
 * Sets zero-PII custom session tags on Microsoft Clarity when loaded.
 */
export function setClarityTags(tags = {}) {
  if (typeof window === 'undefined' || typeof window.clarity !== 'function') {
    return false;
  }
  try {
    const cleanTags = sanitizeGa4Params(tags);
    const entries = Object.entries(cleanTags);
    if (entries.length === 0) return false;
    for (const [key, val] of entries) {
      window.clarity('set', key, String(val));
    }
    return true;
  } catch (err) {
    console.debug('Clarity tags skipped:', err?.message || err);
    return false;
  }
}

/**
 * Sets GA4 user-scoped properties safely (strictly zero-PII) and mirrors them to Clarity.
 */
export function setUserProperties(props = {}) {
  if (typeof window === 'undefined') return false;
  const cleanProps = sanitizeGa4Params(props);
  if (Object.keys(cleanProps).length === 0) return false;

  let sentGtag = false;
  if (typeof window.gtag === 'function') {
    try {
      window.gtag('set', 'user_properties', cleanProps);
      sentGtag = true;
    } catch (err) {
      console.debug('GA4 user_properties skipped:', err?.message || err);
    }
  }

  const sentClarity = setClarityTags(cleanProps);
  return sentGtag || sentClarity;
}

/**
 * Syncs non-PII user-scoped GA4 properties from current auth + browser preferences.
 */
export function syncStoredUserProperties(user = null, isStaff = false) {
  if (typeof window === 'undefined') return false;
  let storedTheme = '';
  let hasGeminiKey = false;
  let hasSavedCharacter = false;
  try {
    storedTheme = window.localStorage?.getItem('genesis_theme') || '';
    hasGeminiKey = Boolean(window.localStorage?.getItem('genesis_gemini_api_key'));
    hasSavedCharacter = window.localStorage?.getItem('genesis_has_saved_char') === '1';
  } catch {}

  const preferredTheme =
    storedTheme === 'theme-dark' ||
    (!storedTheme &&
      typeof document !== 'undefined' &&
      document.documentElement?.classList?.contains('theme-dark'))
      ? 'dark'
      : 'light';

  const authState = user ? (user.isAnonymous ? 'anonymous' : 'signed_in') : 'guest';

  return setUserProperties({
    auth_state: authState,
    preferred_theme: preferredTheme,
    has_gemini_key: hasGeminiKey,
    has_saved_character: hasSavedCharacter,
    is_staff: Boolean(isStaff)
  });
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

  setClarityTags({ engine_module: engineModule, surface: 'machina' });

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

/**
 * Classifies Gemini / portrait generation errors into a bounded low-cardinality category.
 */
export function classifyPortraitError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  if (!msg) return 'api_error';
  if (msg.includes('402') || msg.includes('prepayment') || msg.includes('credit')) {
    return 'payment_required_402';
  }
  if (msg.includes('429') || msg.includes('rate') || msg.includes('quota') || msg.includes('resource_exhausted')) {
    return 'rate_limit';
  }
  if (msg.includes('api key') || msg.includes('401') || msg.includes('403') || msg.includes('unauthorized')) {
    return 'missing_key';
  }
  return 'api_error';
}

function sanitizeExceptionDescription(raw) {
  return String(raw || 'Unknown client error')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[key]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function sanitizeSourceFile(rawSource) {
  const raw = String(rawSource || '').trim();
  if (!raw) return '';
  if (isBrowserExtensionSource(raw)) return '';
  const withoutHash = raw.split('#')[0].split('?')[0];
  try {
    const parsed = new URL(withoutHash);
    if (
      typeof window !== 'undefined' &&
      window.location?.origin &&
      parsed.origin === window.location.origin
    ) {
      return parsed.pathname.slice(0, 100);
    }
    return `${parsed.origin}${parsed.pathname}`.slice(0, 100);
  } catch {
    return withoutHash.slice(0, 100);
  }
}

function getTelemetryPagePath(surface) {
  if (typeof window === 'undefined') return '';
  const rawPath = String(window.location?.pathname || '/').split('#')[0].split('?')[0];
  if (surface === 'machina') {
    return normalizeEnginePagePath(rawPath).slice(0, 100);
  }
  return rawPath.replace(/\/index\.html$/i, '/').slice(0, 100);
}

/**
 * Dispatches GA4's recommended `exception` event without leaking PII or API keys.
 */
export function trackException(description, fatal = false, extra = {}) {
  return trackEvent('exception', {
    description: sanitizeExceptionDescription(description),
    fatal: Boolean(fatal),
    surface: extra.surface || 'machina',
    ...extra
  });
}

let runtimeTelemetryInitialized = false;
let runtimeErrorHandler = null;
let runtimeRejectionHandler = null;

/**
 * Registers global runtime error/rejection tracking and native Web Vitals reporting once per page load.
 */
export function initRuntimeTelemetry(surface = 'machina') {
  if (runtimeTelemetryInitialized || typeof window === 'undefined') {
    return false;
  }
  runtimeTelemetryInitialized = true;

  let exceptionCount = 0;
  const MAX_EXCEPTIONS_PER_SESSION = 5;

  const emitException = (msg, fatal = false, extra = {}) => {
    setClarityTags({ has_js_error: 'true' });
    if (exceptionCount >= MAX_EXCEPTIONS_PER_SESSION) return;
    exceptionCount += 1;
    trackException(msg, fatal, {
      surface,
      page_path: getTelemetryPagePath(surface),
      ...extra
    });
  };

  runtimeErrorHandler = (event) => {
    const filename = event?.filename || event?.error?.fileName || '';
    const stack = event?.error?.stack || '';
    if (isBrowserExtensionSource(filename) || isBrowserExtensionSource(stack)) {
      return;
    }
    const errInput = event?.error || event?.message || '';
    const isFirestoreFatal = isFirestoreAssertionError(errInput);
    const msg = event?.message || event?.error?.message || 'Uncaught window error';
    const lineno = Number(event?.lineno);
    const colno = Number(event?.colno);
    const lineCol =
      Number.isFinite(lineno) && lineno > 0
        ? `${lineno}:${Number.isFinite(colno) && colno > 0 ? colno : 0}`
        : '';
    emitException(msg, isFirestoreFatal, {
      source_file: sanitizeSourceFile(filename),
      line_col: lineCol,
      error_name: event?.error?.name || ''
    });
    if (isFirestoreFatal) {
      recoverFromFirestoreAssertion(errInput);
    }
  };

  runtimeRejectionHandler = (event) => {
    const reason = event?.reason;
    const stack = reason?.stack || '';
    const fileName = reason?.fileName || '';
    if (isBrowserExtensionSource(fileName) || isBrowserExtensionSource(stack)) {
      return;
    }
    const isFirestoreFatal = isFirestoreAssertionError(reason);
    const msg =
      reason?.message || (typeof reason === 'string' ? reason : 'Unhandled promise rejection');
    emitException(msg, isFirestoreFatal, {
      source_file: sanitizeSourceFile(fileName),
      error_name: reason?.name || ''
    });
    if (isFirestoreFatal) {
      recoverFromFirestoreAssertion(reason);
    }
  };

  window.addEventListener('error', runtimeErrorHandler);
  window.addEventListener('unhandledrejection', runtimeRejectionHandler);

  if (typeof PerformanceObserver === 'function') {
    const vitals = { lcp: null, cls: 0, inp: 0 };
    const sentMetrics = new Set();

    const rateMetric = (name, val) => {
      if (name === 'LCP') return val <= 2500 ? 'good' : val <= 4000 ? 'needs_improvement' : 'poor';
      if (name === 'INP') return val <= 200 ? 'good' : val <= 500 ? 'needs_improvement' : 'poor';
      return val <= 0.1 ? 'good' : val <= 0.25 ? 'needs_improvement' : 'poor';
    };

    const flushVitals = () => {
      if (vitals.lcp !== null && !sentMetrics.has('LCP')) {
        sentMetrics.add('LCP');
        const val = Math.round(vitals.lcp);
        trackEvent('web_vitals', {
          metric_name: 'LCP',
          metric_value: val,
          metric_rating: rateMetric('LCP', val),
          surface
        });
      }
      if (vitals.cls > 0 && !sentMetrics.has('CLS')) {
        sentMetrics.add('CLS');
        const val = Math.round(vitals.cls * 1000) / 1000;
        trackEvent('web_vitals', {
          metric_name: 'CLS',
          metric_value: val,
          metric_rating: rateMetric('CLS', val),
          surface
        });
      }
      if (vitals.inp > 0 && !sentMetrics.has('INP')) {
        sentMetrics.add('INP');
        const val = Math.round(vitals.inp);
        trackEvent('web_vitals', {
          metric_name: 'INP',
          metric_value: val,
          metric_rating: rateMetric('INP', val),
          surface
        });
      }
    };

    try {
      const lcpObs = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) vitals.lcp = last.startTime;
      });
      lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {}

    try {
      let clsWindowValue = 0;
      let clsWindowStart = 0;
      let clsLastShift = 0;
      const clsObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          const start = entry.startTime || 0;
          if (
            clsWindowValue === 0 ||
            start - clsLastShift > 1000 ||
            start - clsWindowStart > 5000
          ) {
            clsWindowStart = start;
            clsWindowValue = entry.value || 0;
          } else {
            clsWindowValue += entry.value || 0;
          }
          clsLastShift = start;
          if (clsWindowValue > vitals.cls) {
            vitals.cls = clsWindowValue;
          }
        }
      });
      clsObs.observe({ type: 'layout-shift', buffered: true });
    } catch {}

    try {
      const inpObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.interactionId) continue;
          if ((entry.duration || 0) > vitals.inp) {
            vitals.inp = entry.duration;
          }
        }
      });
      inpObs.observe({ type: 'event', durationThreshold: 40, buffered: true });
    } catch {}

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushVitals();
      });
    }
    window.addEventListener('pagehide', flushVitals);
  }

  return true;
}

export function _resetRuntimeTelemetryForTest() {
  if (typeof window !== 'undefined') {
    if (runtimeErrorHandler) {
      window.removeEventListener('error', runtimeErrorHandler);
    }
    if (runtimeRejectionHandler) {
      window.removeEventListener('unhandledrejection', runtimeRejectionHandler);
    }
  }
  runtimeErrorHandler = null;
  runtimeRejectionHandler = null;
  runtimeTelemetryInitialized = false;
}
