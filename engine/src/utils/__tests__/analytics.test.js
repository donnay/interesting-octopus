import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  GA_MEASUREMENT_ID,
  CLARITY_PROJECT_ID,
  isAnalyticsAllowedHost,
  normalizeEnginePagePath,
  resolveEngineRouteMeta,
  sanitizeGa4Params,
  trackEvent,
  setClarityTags,
  setUserProperties,
  syncStoredUserProperties,
  trackEnginePageView,
  classifyPortraitError,
  sanitizeSourceFile,
  trackException,
  initRuntimeTelemetry,
  _resetRuntimeTelemetryForTest
} from '../analytics';
import {
  FIRESTORE_MEMORY_FALLBACK_KEY,
  FIRESTORE_RELOAD_GUARD_KEY
} from '../errorRecovery';

describe('GA4 Analytics Client Helper (engine/src/utils/analytics.js)', () => {
  beforeEach(() => {
    window.gtag = vi.fn();
    delete window.clarity;
  });

  it('normalizes root, index.html, and trailing-slash routes into canonical /machina/* paths', () => {
    expect(GA_MEASUREMENT_ID).toBe('G-WQ787F9BJ0');
    expect(normalizeEnginePagePath('/')).toBe('/machina/generator');
    expect(normalizeEnginePagePath('/machina/')).toBe('/machina/generator');
    expect(normalizeEnginePagePath('/combat/index.html')).toBe('/machina/combat');
    expect(normalizeEnginePagePath('/mcp/')).toBe('/machina/mcp');
    expect(normalizeEnginePagePath('/machina/flight')).toBe('/machina/flight');
  });

  it('resolves descriptive module names and page titles for SPA routes', () => {
    expect(resolveEngineRouteMeta('/combat')).toEqual({
      module: 'combat',
      title: '5-Step Combat Wizard — theEngine | Genesis RPG'
    });
    expect(resolveEngineRouteMeta('/machina/mcp')).toEqual({
      module: 'mcp',
      title: 'MCP & Agent API — theEngine | Genesis RPG'
    });
    expect(resolveEngineRouteMeta('/tapes/tape-01')).toEqual({
      module: 'tapes',
      title: 'Digital Tapes CRT Console — theEngine | Genesis RPG'
    });
    expect(resolveEngineRouteMeta('/tapes/tape-01/unlock')).toEqual({
      module: 'tapes_unlock',
      title: 'Unlock Side B — Digital Tapes | Genesis RPG'
    });
    expect(resolveEngineRouteMeta('/machina/tapes/tape-02/unlock')).toEqual({
      module: 'tapes_unlock',
      title: 'Unlock Side B — Digital Tapes | Genesis RPG'
    });
    expect(resolveEngineRouteMeta('/tapes/plans')).toEqual({
      module: 'tapes_unlock',
      title: 'Digital Tape Plans — theEngine | Genesis RPG'
    });
    expect(normalizeEnginePagePath('/tapes/tape-01/')).toBe('/tapes/tape-01');
    expect(normalizeEnginePagePath('/machina/tapes/tape-01/unlock/')).toBe('/tapes/tape-01/unlock');
    expect(normalizeEnginePagePath('/machina/tapes/plans/')).toBe('/tapes/plans');
    expect(normalizeEnginePagePath('/machina/tapes')).toBe('/tapes');
  });

  it('sanitizes custom event parameters and omits empty/null values', () => {
    const cleaned = sanitizeGa4Params({
      engine_module: 'generator',
      species: 'lowkaa',
      is_anonymous: true,
      dits_spent: 42.567,
      ignored_null: null,
      ignored_undef: undefined,
      ignored_empty: ''
    });
    expect(cleaned).toEqual({
      engine_module: 'generator',
      species: 'lowkaa',
      is_anonymous: 'true',
      dits_spent: 42.57
    });
  });

  it('dispatches SPA page_view and updates document.title on route transitions', () => {
    const res = trackEnginePageView('/flight');
    expect(res.sent).toBe(true);
    expect(document.title).toBe('Delta-Warp Flight Calculator — theEngine | Genesis RPG');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'page_view',
      expect.objectContaining({
        page_path: '/machina/flight',
        page_title: 'Delta-Warp Flight Calculator — theEngine | Genesis RPG',
        engine_module: 'flight'
      })
    );
  });

  it('dispatches milestone events safely and returns false when window.gtag is absent', () => {
    expect(trackEvent('character_generate', { species: 'human', procedure_level: 3 })).toBe(true);
    expect(window.gtag).toHaveBeenCalledWith('event', 'character_generate', {
      species: 'human',
      procedure_level: 3
    });

    delete window.gtag;
    expect(trackEvent('character_generate', { species: 'human' })).toBe(false);
  });

  it('classifies portrait generation errors into bounded categories', () => {
    expect(classifyPortraitError(new Error('HTTP 402 Prepayment Required'))).toBe('payment_required_402');
    expect(classifyPortraitError(new Error('429 Resource exhausted quota'))).toBe('rate_limit');
    expect(classifyPortraitError(new Error('401 Invalid API key'))).toBe('missing_key');
    expect(classifyPortraitError(new Error('Unexpected upstream failure'))).toBe('api_error');
  });

  it('sanitizes exception descriptions to strip PII and API keys', () => {
    expect(
      trackException('Failed for user@example.com with AIzaSyAbCdEfGhIjKlMnOpQr', false)
    ).toBe(true);
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        description: 'Failed for [email] with [key]',
        fatal: 'false',
        surface: 'machina'
      })
    );
  });

  it('initializes runtime telemetry once and caps session exception events', () => {
    _resetRuntimeTelemetryForTest();
    expect(initRuntimeTelemetry('machina')).toBe(true);
    expect(initRuntimeTelemetry('machina')).toBe(false);

    for (let i = 0; i < 8; i += 1) {
      window.dispatchEvent(new ErrorEvent('error', { message: `Boom ${i}` }));
    }
    const exceptionCalls = window.gtag.mock.calls.filter(
      ([cmd, name]) => cmd === 'event' && name === 'exception'
    );
    expect(exceptionCalls.length).toBe(5);
  });

  it('excludes localhost, dev subdomains, Firebase preview hosts, and WebDriver from GA4', () => {
    expect(isAnalyticsAllowedHost('localhost')).toBe(false);
    expect(isAnalyticsAllowedHost('127.0.0.1')).toBe(false);
    expect(isAnalyticsAllowedHost('[::1]')).toBe(false);
    expect(isAnalyticsAllowedHost('foo.local')).toBe(false);
    expect(isAnalyticsAllowedHost('dev.genesisrpg.com')).toBe(false);
    expect(isAnalyticsAllowedHost('devengine.genesisrpg.com')).toBe(false);
    expect(isAnalyticsAllowedHost('genesisrpg-site.web.app')).toBe(false);
    expect(isAnalyticsAllowedHost('genesisrpg-engine.firebaseapp.com')).toBe(false);
    expect(isAnalyticsAllowedHost('')).toBe(false);
    expect(isAnalyticsAllowedHost('genesisrpg.com', true)).toBe(false);

    expect(isAnalyticsAllowedHost('genesisrpg.com')).toBe(true);
    expect(isAnalyticsAllowedHost('www.genesisrpg.com')).toBe(true);
    expect(isAnalyticsAllowedHost('engine.genesisrpg.com')).toBe(true);
    expect(isAnalyticsAllowedHost('genesis.theengine.com')).toBe(true);
  });

  it('sets sanitized GA4 user_properties and syncs zero-PII auth/preference state', () => {
    window.localStorage.clear();
    expect(setUserProperties({ auth_state: 'guest', has_gemini_key: false })).toBe(true);
    expect(window.gtag).toHaveBeenCalledWith('set', 'user_properties', {
      auth_state: 'guest',
      has_gemini_key: 'false'
    });

    window.localStorage.setItem('genesis_theme', 'theme-dark');
    window.localStorage.setItem('genesis_gemini_api_key', 'AIzaSySecretKeyNeverLeak');
    window.localStorage.setItem('genesis_has_saved_char', '1');

    expect(syncStoredUserProperties({ uid: 'u-1', isAnonymous: false })).toBe(true);
    expect(window.gtag).toHaveBeenLastCalledWith('set', 'user_properties', {
      auth_state: 'signed_in',
      preferred_theme: 'dark',
      has_gemini_key: 'true',
      has_saved_character: 'true',
      is_staff: 'false'
    });

    expect(syncStoredUserProperties({ uid: 'g-1', isAnonymous: true })).toBe(true);
    expect(window.gtag).toHaveBeenLastCalledWith('set', 'user_properties', {
      auth_state: 'anonymous',
      preferred_theme: 'dark',
      has_gemini_key: 'true',
      has_saved_character: 'true',
      is_staff: 'false'
    });

    expect(syncStoredUserProperties({ uid: 'a-1', isAnonymous: false }, true)).toBe(true);
    expect(window.gtag).toHaveBeenLastCalledWith('set', 'user_properties', {
      auth_state: 'signed_in',
      preferred_theme: 'dark',
      has_gemini_key: 'true',
      has_saved_character: 'true',
      is_staff: 'true'
    });
  });

  it('mirrors zero-PII custom tags and SPA module transitions to Microsoft Clarity when loaded', () => {
    expect(CLARITY_PROJECT_ID).toBe('zo23rnn2be');
    expect(setClarityTags({ engine_module: 'generator' })).toBe(false);

    window.clarity = vi.fn();
    expect(setClarityTags({ engine_module: 'generator', is_staff: false, ignored: null })).toBe(true);
    expect(window.clarity).toHaveBeenCalledWith('set', 'engine_module', 'generator');
    expect(window.clarity).toHaveBeenCalledWith('set', 'is_staff', 'false');

    window.clarity.mockClear();
    syncStoredUserProperties({ uid: 'staff-1', isAnonymous: false }, true);
    expect(window.clarity).toHaveBeenCalledWith('set', 'auth_state', 'signed_in');
    expect(window.clarity).toHaveBeenCalledWith('set', 'is_staff', 'true');

    window.clarity.mockClear();
    trackEnginePageView('/combat');
    expect(window.clarity).toHaveBeenCalledWith('set', 'engine_module', 'combat');
    expect(window.clarity).toHaveBeenCalledWith('set', 'surface', 'machina');
  });

  it('sanitizes source_file URLs and enriches first-party error telemetry while filtering extensions', () => {
    window.sessionStorage.clear();
    _resetRuntimeTelemetryForTest();
    window.clarity = vi.fn();
    window.history.replaceState({}, '', '/machina/combat');

    expect(sanitizeSourceFile('https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js?v=1#top')).toBe(
      'https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js'
    );
    expect(sanitizeSourceFile(`${window.location.origin}/machina/assets/app.js?token=secret#line`)).toBe(
      '/machina/assets/app.js'
    );
    expect(sanitizeSourceFile('chrome-extension://abcdef/script.js')).toBe('');

    expect(initRuntimeTelemetry('machina')).toBe(true);

    // Extension errors are ignored (no GA4, no Clarity tag, no cap consumed)
    window.dispatchEvent(
      new ErrorEvent('error', {
        message: 'Extension boom',
        filename: 'chrome-extension://abcdef/script.js',
        lineno: 4,
        colno: 9
      })
    );
    expect(window.gtag).not.toHaveBeenCalled();
    expect(window.clarity).not.toHaveBeenCalled();

    // First-party error reports sanitized location + Clarity has_js_error flag
    window.dispatchEvent(
      new ErrorEvent('error', {
        message: 'Real boom for player@example.com',
        filename: `${window.location.origin}/machina/assets/index.js?cache=1#frag`,
        lineno: 42,
        colno: 7,
        error: new TypeError('Real boom for player@example.com')
      })
    );
    expect(window.clarity).toHaveBeenCalledWith('set', 'has_js_error', 'true');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        description: 'Real boom for [email]',
        fatal: 'false',
        surface: 'machina',
        page_path: '/machina/combat',
        source_file: '/machina/assets/index.js',
        line_col: '42:7',
        error_name: 'TypeError'
      })
    );
  });

  it('reports Firestore b815/b7de assertion failures as fatal and trips the memory fallback circuit-breaker', () => {
    window.sessionStorage.clear();
    // Pre-set reload guard so jsdom does not attempt navigation reload
    window.sessionStorage.setItem(FIRESTORE_RELOAD_GUARD_KEY, '1');
    _resetRuntimeTelemetryForTest();
    window.clarity = vi.fn();

    expect(initRuntimeTelemetry('machina')).toBe(true);
    window.dispatchEvent(
      new ErrorEvent('error', {
        message: 'FIRESTORE (13.4.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)'
      })
    );
    expect(window.sessionStorage.getItem(FIRESTORE_MEMORY_FALLBACK_KEY)).toBe('1');
    expect(window.clarity).toHaveBeenCalledWith('set', 'has_js_error', 'true');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'exception',
      expect.objectContaining({
        fatal: 'true',
        surface: 'machina'
      })
    );
  });
});
