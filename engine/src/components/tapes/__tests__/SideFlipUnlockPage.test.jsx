import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import SideFlipUnlockPage from '../SideFlipUnlockPage';

let lastEmbeddedOptions = null;

vi.mock('@stripe/stripe-js', () => ({
  loadStripe: vi.fn(async (key) => ({ __mockStripe: true, key }))
}));

vi.mock('@stripe/react-stripe-js', () => ({
  EmbeddedCheckoutProvider: ({ options, children }) => {
    lastEmbeddedOptions = options;
    return (
      <div
        data-testid="mock-embedded-checkout-provider"
        data-client-secret={options?.clientSecret || ''}
      >
        {children}
        <button
          type="button"
          data-testid="mock-complete-payment-btn"
          onClick={() => options?.onComplete?.()}
        >
          Complete mock payment
        </button>
      </div>
    );
  },
  EmbeddedCheckout: ({ className }) => (
    <div data-testid="mock-embedded-checkout" className={className}>
      Stripe Embedded Checkout
    </div>
  )
}));

const mockAuthState = {
  user: null,
  loading: false,
  authError: null,
  loginWithGoogle: vi.fn(),
  loginWithEmail: vi.fn(),
  signupWithEmail: vi.fn(),
  logout: vi.fn()
};

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mockAuthState
}));

vi.mock('../../../firebase', () => ({
  auth: {
    get currentUser() {
      return mockAuthState.user;
    }
  },
  db: null
}));

function LocationSpy() {
  const location = useLocation();
  return <div data-testid="location-spy">{`${location.pathname}${location.search}`}</div>;
}

function renderUnlockRoute(initialEntry = '/tapes/tape-01/unlock?session=sess_123&source=command_deck') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/tapes" element={<LocationSpy />} />
        <Route path="/tapes/plans" element={<SideFlipUnlockPage isPlansRoute={true} />} />
        <Route path="/tapes/:tapeSlug/unlock" element={<SideFlipUnlockPage />} />
        <Route path="/tapes/:tapeSlug" element={<LocationSpy />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('SideFlipUnlockPage', () => {
  beforeEach(() => {
    lastEmbeddedOptions = null;
    window.sessionStorage.clear();
    window.gtag = vi.fn();
    mockAuthState.user = {
      uid: 'anon-1',
      isAnonymous: true,
      getIdToken: async () => 'anon-token'
    };
    mockAuthState.loading = false;
    mockAuthState.authError = null;
    mockAuthState.loginWithGoogle = vi.fn();
    mockAuthState.loginWithEmail = vi.fn();
    mockAuthState.signupWithEmail = vi.fn();
    mockAuthState.logout = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows inline Step 1 auth above dimmed locked Step 2 plans for anonymous players', () => {
    renderUnlockRoute();

    const step1 = screen.getByTestId('unlock-step-1');
    const step2 = screen.getByTestId('unlock-step-2');
    // Step 1 precedes Step 2 in DOM order
    expect(step1.compareDocumentPosition(step2) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Inline auth controls visible (no nested modal)
    expect(screen.getByTestId('auth-google-btn')).toBeTruthy();
    expect(screen.getByTestId('auth-submit-btn').textContent).toBe('SIGN IN');
    expect(screen.getByTestId('side-flip-unlock-page').textContent).toContain(
      'Only 1 host needs to sign in and unlock Side B'
    );

    // Toggle between Sign In and Create Account inline
    fireEvent.click(screen.getByTestId('auth-mode-toggle-btn'));
    expect(screen.getByTestId('auth-submit-btn').textContent).toBe('CREATE ACCOUNT');

    // Step 2 plan grid is visibly dimmed with disabled buttons + lock banner
    expect(screen.getByTestId('side-b-teaser-art')).toBeTruthy();
    expect(screen.getByTestId('side-b-teaser-art').querySelector('img').getAttribute('src')).toBe(
      '/images/tapes/tape-01-act2-racine-cargo-bay.webp'
    );
    expect(screen.getByTestId('plans-locked-banner')).toBeTruthy();
    expect(screen.getByTestId('plans-grid').className).toContain('opacity-50');
    expect(screen.getByTestId('checkout-tape-01-btn').disabled).toBe(true);
    expect(screen.getByTestId('checkout-uplink-monthly-btn').disabled).toBe(true);
    expect(screen.getByTestId('checkout-uplink-annual-btn').disabled).toBe(true);

    // Zero-PII paywall view event dispatched
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'tape_paywall_view',
      expect.objectContaining({
        engine_module: 'tapes_unlock',
        tape_id: 'tape_01_sedna',
        auth_state: 'anonymous',
        has_session: 'true',
        source: 'command_deck'
      })
    );
  });

  it('collapses Step 1 after sign-in, mounts Embedded Checkout on plan selection, supports Change plan, and completes into Side B', async () => {
    let unlockCalls = 0;
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/api/tape/unlock')) {
        unlockCalls += 1;
        if (unlockCalls === 1) {
          return { ok: false, status: 402, json: async () => ({ error: 'Payment required' }) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            unlocked: true,
            tier: 'tape_01',
            session: { sessionId: 'sess_123', status: 'ACTIVE', isUnlockedSideB: true }
          })
        };
      }
      if (String(url).endsWith('/api/stripe/checkout')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            mode: 'embedded_page',
            clientSecret: 'cs_emb_test_1_secret',
            publishableKey: 'pk_test_123',
            checkoutSessionId: 'cs_emb_test_1'
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, origin: 'https://genesisrpg.com', assign: vi.fn() }
    });

    mockAuthState.user = {
      uid: 'user-42',
      isAnonymous: false,
      email: 'pilot@genesisrpg.com',
      getIdToken: async () => 'reg-token'
    };

    renderUnlockRoute('/tapes/tape-01/unlock?session=sess_123&source=command_deck');

    // Step 1 collapsed with masked email container
    const collapsed = await screen.findByTestId('step-1-collapsed');
    expect(collapsed.textContent).toContain('pilot@genesisrpg.com');
    expect(screen.getByTestId('switch-account-btn')).toBeTruthy();

    // After 402 entitlement check settles, Step 2 plans are active
    await waitFor(() => {
      expect(screen.getByTestId('checkout-tape-01-btn').disabled).toBe(false);
    });
    expect(screen.queryByTestId('plans-locked-banner')).toBeNull();
    expect(screen.getByTestId('plans-grid').className).toContain('opacity-100');

    // Clicking Single Tape calls POST /api/stripe/checkout and renders Embedded Checkout inline
    fireEvent.click(screen.getByTestId('checkout-tape-01-btn'));
    const embeddedPanel = await screen.findByTestId('embedded-checkout-panel');
    expect(embeddedPanel).toBeTruthy();
    expect(screen.getByTestId('embedded-plan-label').textContent).toContain('$5.99');
    expect(screen.getByTestId('mock-embedded-checkout-provider').getAttribute('data-client-secret')).toBe(
      'cs_emb_test_1_secret'
    );
    expect(lastEmbeddedOptions?.clientSecret).toBe('cs_emb_test_1_secret');
    // Step 1 remains visible above the embedded checkout
    expect(screen.getByTestId('step-1-collapsed')).toBeTruthy();
    expect(window.location.assign).not.toHaveBeenCalled();

    const checkoutCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/api/stripe/checkout'));
    expect(checkoutCall).toBeTruthy();
    expect(JSON.parse(checkoutCall[1].body)).toEqual({
      plan: 'tape_01',
      sessionId: 'sess_123',
      tapeId: 'tape_01_sedna',
      tapeSlug: 'tape-01',
      returnOrigin: 'https://genesisrpg.com'
    });

    // Clicking Change plan returns to the 3 plan cards cleanly
    fireEvent.click(screen.getByTestId('embedded-change-plan-btn'));
    expect(screen.queryByTestId('embedded-checkout-panel')).toBeNull();
    expect(screen.getByTestId('plans-grid')).toBeTruthy();

    // Selecting Uplink Pass mounts embedded checkout again and onComplete transitions to Side B
    fireEvent.click(screen.getByTestId('checkout-uplink-monthly-btn'));
    const completeBtn = await screen.findByTestId('mock-complete-payment-btn');
    fireEvent.click(completeBtn);

    expect(await screen.findByTestId('location-spy')).toHaveTextContent(
      '/tapes/tape-01?session=sess_123&unlocked=1'
    );

    // Zero-PII check: email and clientSecret never sent to gtag
    const gtagDump = JSON.stringify(window.gtag.mock.calls);
    expect(gtagDump).not.toContain('pilot@genesisrpg.com');
    expect(gtagDump).not.toContain('cs_emb_test_1_secret');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'tape_checkout_start',
      expect.objectContaining({
        engine_module: 'tapes_unlock',
        tape_id: 'tape_01_sedna',
        plan: 'tape_01'
      })
    );
  });

  it('falls back to hosted_page redirect when server returns a URL instead of clientSecret', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/api/tape/unlock')) {
        return { ok: false, status: 402, json: async () => ({ error: 'Payment required' }) };
      }
      if (String(url).endsWith('/api/stripe/checkout')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            mode: 'hosted_page',
            url: 'https://checkout.stripe.com/c/pay/cs_hosted_fallback'
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const assignSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, origin: 'https://genesisrpg.com', assign: assignSpy }
    });

    mockAuthState.user = {
      uid: 'user-42',
      isAnonymous: false,
      email: 'pilot@genesisrpg.com',
      getIdToken: async () => 'reg-token'
    };

    renderUnlockRoute('/tapes/tape-01/unlock?session=sess_123');
    await waitFor(() => {
      expect(screen.getByTestId('checkout-tape-01-btn').disabled).toBe(false);
    });
    fireEvent.click(screen.getByTestId('checkout-tape-01-btn'));
    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_hosted_fallback');
    });
  });

  it('auto-unlocks Side B for entitled or staff users without charging again', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/api/tape/unlock')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            unlocked: true,
            tier: 'engine_staff',
            session: { sessionId: 'sess_staff', status: 'ACTIVE', isUnlockedSideB: true }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    mockAuthState.user = {
      uid: 'staff-1',
      isAnonymous: false,
      email: 'dev@theengine.com',
      getIdToken: async () => 'staff-token'
    };

    renderUnlockRoute('/tapes/tape-01/unlock?session=sess_staff');

    const banner = await screen.findByTestId('existing-access-unlocked-banner');
    expect(banner.textContent).toContain('engine_staff');
    expect(screen.getByTestId('checkout-tape-01-btn').disabled).toBe(true);
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'tape_paywall_existing_unlock',
      expect.objectContaining({
        engine_module: 'tapes_unlock',
        tape_id: 'tape_01_sedna',
        tier: 'engine_staff'
      })
    );

    fireEvent.click(screen.getByTestId('resume-side-b-btn'));
    expect(await screen.findByTestId('location-spy')).toHaveTextContent(
      '/tapes/tape-01?session=sess_staff&unlocked=1'
    );
  });

  it('fires tape_paywall_auth_complete when completing inline Google sign-in', async () => {
    mockAuthState.loginWithGoogle = vi.fn(async () => ({
      _tokenResponse: { isNewUser: true },
      user: { uid: 'g-new', isAnonymous: false, email: 'new@example.com' }
    }));

    renderUnlockRoute('/tapes/tape-01/unlock?session=sess_123');
    fireEvent.click(screen.getByTestId('auth-google-btn'));

    await waitFor(() => {
      expect(window.gtag).toHaveBeenCalledWith(
        'event',
        'tape_paywall_auth_complete',
        expect.objectContaining({
          engine_module: 'tapes_unlock',
          tape_id: 'tape_01_sedna',
          method: 'Google',
          is_new_user: 'true'
        })
      );
    });
    expect(JSON.stringify(window.gtag.mock.calls)).not.toContain('new@example.com');
  });

  it('displays cancelled checkout banner, adapts copy for tape-02, and supports /tapes/plans browse mode', () => {
    const { unmount } = renderUnlockRoute(
      '/tapes/tape-02/unlock?session=sess_rose&checkout=cancelled'
    );

    expect(screen.getByTestId('checkout-cancelled-banner').textContent).toContain('Checkout cancelled');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('The Andromedian Rose');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'tape_checkout_cancel',
      expect.objectContaining({
        engine_module: 'tapes_unlock',
        tape_id: 'tape_02_rose',
        has_session: 'true'
      })
    );

    fireEvent.click(screen.getByTestId('unlock-back-link'));
    expect(screen.getByTestId('location-spy').textContent).toBe('/tapes/tape-02?session=sess_rose');
    expect(window.gtag).toHaveBeenCalledWith(
      'event',
      'tape_paywall_back_to_deck',
      expect.objectContaining({
        engine_module: 'tapes_unlock',
        tape_id: 'tape_02_rose',
        has_session: 'true'
      })
    );
    unmount();

    renderUnlockRoute('/tapes/plans');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Unlock Every Digital Tape & Co-op Hosting'
    );
    expect(screen.getByTestId('side-b-teaser-art').querySelector('img').getAttribute('src')).toBe(
      '/images/tapes/tape-02-act2-arboretum-vault.webp'
    );
    expect(screen.getByTestId('unlock-back-link').textContent).toContain('All Tapes');
  });

  it('shows active-plan confirmation banner on /tapes/plans when returning with checkout=success', () => {
    renderUnlockRoute('/tapes/plans?checkout=success&checkout_session_id=cs_emb_done');
    expect(screen.getByTestId('payment-confirmed-banner').textContent).toContain(
      'Payment confirmed'
    );
    expect(screen.getByTestId('browse-tapes-after-payment-btn')).toBeTruthy();
    expect(screen.queryByTestId('tape-feedback-widget-unlock_page')).toBeNull();
  });

  it('fires deduplicated server-side paywall_view beacon and submits tape_02 single-tape checkout plan', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/api/tape/event')) {
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      if (String(url).endsWith('/api/tape/unlock')) {
        return { ok: false, status: 402, json: async () => ({ error: 'Payment required' }) };
      }
      if (String(url).endsWith('/api/stripe/checkout')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            mode: 'embedded_page',
            clientSecret: 'cs_emb_rose_secret',
            publishableKey: 'pk_test_123',
            checkoutSessionId: 'cs_emb_rose'
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    mockAuthState.user = {
      uid: 'user-99',
      isAnonymous: false,
      email: 'heist@genesisrpg.com',
      getIdToken: async () => 'reg-token'
    };

    const { unmount } = renderUnlockRoute('/tapes/tape-02/unlock?session=sess_rose&source=shelf_card');
    expect(screen.getByTestId('tape-feedback-widget-unlock_page')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByTestId('checkout-tape-02-btn').disabled).toBe(false);
    });
    fireEvent.click(screen.getByTestId('checkout-tape-02-btn'));

    await waitFor(() => {
      const checkoutCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/api/stripe/checkout'));
      expect(checkoutCall).toBeTruthy();
      expect(JSON.parse(checkoutCall[1].body)).toEqual(
        expect.objectContaining({
          plan: 'tape_02',
          tapeId: 'tape_02_rose',
          tapeSlug: 'tape-02',
          sessionId: 'sess_rose'
        })
      );
    });

    const eventCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/api/tape/event'));
    expect(eventCalls).toHaveLength(1);
    expect(JSON.parse(eventCalls[0][1].body)).toEqual({
      event: 'paywall_view',
      tapeId: 'tape_02_rose',
      source: 'shelf_card'
    });
    unmount();

    // Re-visiting in same browser session does NOT double-count paywall_view
    renderUnlockRoute('/tapes/tape-02/unlock?session=sess_rose&source=shelf_card');
    await waitFor(() => {
      expect(screen.getByTestId('checkout-tape-02-btn').disabled).toBe(false);
    });
    const totalEventCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/api/tape/event'));
    expect(totalEventCalls).toHaveLength(1);
  });
});
