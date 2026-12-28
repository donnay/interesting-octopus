import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import SideFlipUnlockPage from '../SideFlipUnlockPage';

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

  it('collapses Step 1 after sign-in, falls through on 402, and launches Stripe Checkout with tapeSlug', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/api/tape/unlock')) {
        return { ok: false, status: 402, json: async () => ({ error: 'Payment required' }) };
      }
      if (String(url).endsWith('/api/stripe/checkout')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' })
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

    // Clicking Single Tape calls POST /api/stripe/checkout with tapeSlug
    fireEvent.click(screen.getByTestId('checkout-tape-01-btn'));
    await waitFor(() => {
      const checkoutCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/api/stripe/checkout'));
      expect(checkoutCall).toBeTruthy();
      expect(JSON.parse(checkoutCall[1].body)).toEqual({
        plan: 'tape_01',
        sessionId: 'sess_123',
        tapeId: 'tape_01_sedna',
        tapeSlug: 'tape-01',
        returnOrigin: 'https://genesisrpg.com'
      });
      expect(assignSpy).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1');
    });

    // Zero-PII check: email never sent to gtag
    expect(JSON.stringify(window.gtag.mock.calls)).not.toContain('pilot@genesisrpg.com');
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
    expect(screen.getByTestId('unlock-back-link').textContent).toContain('All Tapes');
  });
});
