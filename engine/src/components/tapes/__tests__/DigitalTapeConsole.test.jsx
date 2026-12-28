import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import DigitalTapeConsole from '../DigitalTapeConsole';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'test-uid-1', isAnonymous: false, email: 'pilot@genesisrpg.com' },
    loading: false
  })
}));

vi.mock('../../../firebase', () => ({
  auth: { currentUser: { uid: 'test-uid-1', getIdToken: async () => 'mock-token' } },
  db: null
}));

const MOCK_SESSION = {
  sessionId: 'tape_mock_01',
  tapeId: 'tape_01_sedna',
  shipJoinCode: 'ICRS',
  isUnlockedSideB: false,
  currentNodeId: 'act1_bridge_sos',
  currentAct: 1,
  turnNumber: 2,
  oxygenRemaining: 22,
  maxOxygenTicks: 24,
  status: 'ACTIVE',
  activeTurnSlot: 'krane',
  crew: {
    krane: {
      slotId: 'krane',
      species: 'Krane',
      role: 'Security Officer (Breacher)',
      callsign: 'SEC. KRANE',
      portraitUrl: '/images/races/krane.webp',
      alienEdgeName: 'Boarding Shield Intercept',
      alienEdgeSummary: 'Absorb one hit per scene.',
      skills: { aim: 75, brawl: 72, nerve: 70 },
      inventory: ['Alloy Boarding Shield'],
      controlledByUid: 'test-uid-1',
      playerDisplayName: 'HOST',
      limbs: { head: 'OK', torso: 'OK', rArm: 'GRAZED', lArm: 'OK', rLeg: 'OK', lLeg: 'OK' },
      isDown: false
    }
  },
  suggestedActions: [
    {
      id: 'krane_shot',
      label: 'Krane: Fire recoilless carbine',
      actorSlot: 'krane',
      skillKey: 'aim',
      situationalMod: 0,
      requiredLimbs: ['rArm']
    }
  ],
  recentHistory: [
    {
      turn: 0,
      actorSlot: 'krane',
      actorLabel: 'MOTHER OS v3.88',
      actionLabel: 'TAPE INSERTED',
      telemetrySummary: 'TAPE 01 // BRIDGE',
      outcome: 'SYSTEM',
      motherNarration: 'E.S. ICARUS drops out of Delta-Warp.'
    }
  ]
};

describe('DigitalTapeConsole', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders live limb-penalized % on tactical buttons, 6-zone SVG wireframe, theme toggle, and social Obituary modal', () => {
    render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={MOCK_SESSION} />
      </MemoryRouter>
    );

    // 75% Aim - 20% GRAZED rArm = 55% (-20%)
    const btn = screen.getByTestId('tactical-btn-krane_shot');
    expect(btn.textContent).toContain('55%');
    expect(btn.textContent).toContain('-20%');

    // Primary MOTHER OS readout screen is visually distinct with header & active scene artwork
    const readout = screen.getByTestId('mother-readout-screen');
    expect(readout.textContent).toContain('MOTHER OS v3.88 // LIVE READOUT');
    const sceneBanner = screen.getByTestId('scene-art-banner');
    expect(sceneBanner.querySelector('img').getAttribute('src')).toBe('/images/tapes/tape-01-act1-bridge-sos.webp');
    expect(screen.getByTestId('scene-art-caption').textContent).toContain('E.S. ICARUS');
    expect(screen.getByTestId('play-briefing-btn').textContent).toContain('Play Briefing');

    // Mission Briefing starts open even on mid-game sessions (1C); Quick Help starts collapsed inside it
    const briefingToggle = screen.getByTestId('mission-briefing-toggle');
    const briefingBody = screen.getByTestId('mission-briefing-body');
    expect(briefingToggle.getAttribute('aria-expanded')).toBe('true');
    expect(briefingBody.getAttribute('aria-hidden')).toBe('false');
    expect(briefingToggle.getAttribute('aria-controls')).toBe(briefingBody.id);
    expect(screen.queryByTestId('quick-help-content')).toBeNull();
    fireEvent.click(screen.getByTestId('quick-help-toggle'));
    expect(screen.getByTestId('quick-help-content').textContent).toContain('1. ZERO-FUDGE 1:100sd');

    // 6-zone wireframe present
    expect(screen.getByTestId('limb-wireframe-svg')).toBeTruthy();

    // O2 meter is always visible (not hidden on mobile)
    const o2Meter = screen.getByTestId('o2-meter');
    expect(o2Meter.textContent).toContain('22/24');
    expect(o2Meter.className).not.toContain('hidden');

    // Top back link returns to /tapes with compact TAPES label and no G favicon
    const backLink = screen.getByTestId('back-to-tapes-link');
    expect(backLink.getAttribute('href')).toBe('/tapes');
    expect(backLink.getAttribute('aria-label')).toBe('Back to Digital Tapes');
    expect(backLink.textContent).toBe('TAPES');
    expect(backLink.querySelector('img')).toBeNull();

    // Mobile bottom action bar renders all 5 quick actions
    const mobileNav = screen.getByTestId('tape-mobile-nav');
    expect(mobileNav.textContent).toContain('Deck');
    expect(mobileNav.textContent).toContain('Crew');
    expect(mobileNav.textContent).toContain('Co-op');
    expect(mobileNav.textContent).toContain('Log');
    expect(mobileNav.textContent).toContain('Settings');

    // Mobile Settings tab opens full-page view with Theme toggle and exactly ONE Billing button
    fireEvent.click(screen.getByTestId('mobile-nav-settings'));
    expect(screen.getByTestId('mobile-settings-view')).toBeTruthy();
    expect(screen.getAllByTestId('billing-portal-btn')).toHaveLength(1);
    const themeBtn = screen.getByTestId('theme-toggle-btn');
    fireEvent.click(themeBtn);
    expect(themeBtn.textContent).toContain('CRT AMBER');
    fireEvent.click(screen.getByTestId('mobile-nav-deck'));

    // Co-op join input rejects URLs and accepts clean 4-letter codes
    const joinInput = screen.getByTestId('coop-join-input');
    fireEvent.change(joinInput, { target: { value: 'https://genesisrpg.com/tapes/tape-01?join=ICRS' } });
    expect(joinInput.value).toBe('');
    expect(screen.getByTestId('coop-join-warning').textContent).toContain('URLs are not accepted');
    fireEvent.change(joinInput, { target: { value: 'icrs' } });
    expect(joinInput.value).toBe('ICRS');

    // Mobile Log tab opens full-screen inline view (not modal card)
    fireEvent.click(screen.getByTestId('mobile-nav-log'));
    expect(screen.getByTestId('obituary-inline-view').textContent).toContain('Download PNG');
    fireEvent.click(screen.getByTestId('mobile-nav-deck'));

    // Desktop button opens Dot-Matrix Obituary & Social Share modal
    fireEvent.click(screen.getByTestId('open-obituary-btn'));
    const modal = screen.getByTestId('obituary-modal');
    expect(modal.textContent).toContain('Download PNG');
    expect(modal.textContent).not.toContain('Post to X');
    expect(modal.textContent).toContain('Post to Threads');
    expect(modal.textContent).toContain('Bluesky');
    expect(modal.textContent).toContain('Reddit');
    expect(screen.getByTestId('copy-readout-md-btn')).toBeTruthy();
    expect(screen.getByTestId('copy-readout-json-btn')).toBeTruthy();
  });

  it('previews ship roster and lets joining players choose an open specialist via 4-letter code', async () => {
    const fetchMock = vi.fn(async (url, opts) => {
      const body = JSON.parse(opts.body);
      if (String(url).endsWith('/preview')) {
        return {
          ok: true,
          json: async () => ({
            shipJoinCode: body.shipJoinCode,
            sessionId: 'tape_coop_99',
            tapeId: 'tape_01_sedna',
            currentAct: 1,
            turnNumber: 3,
            existingSlot: null,
            crew: [
              {
                slotId: 'krane',
                species: 'Krane',
                role: 'Security Officer (Breacher)',
                callsign: 'SEC. KRANE',
                alienEdgeName: 'Boarding Shield Intercept',
                isAvailable: false,
                isMe: false,
                playerDisplayName: 'HOST'
              },
              {
                slotId: 'fenbin',
                species: 'Fenbin',
                role: 'Exo-Scout / Sensor Specialist',
                callsign: 'SCT. FENBIN',
                alienEdgeName: 'Low-G Reflex',
                isAvailable: true,
                isMe: false,
                playerDisplayName: 'OPEN (aiPC)'
              }
            ]
          })
        };
      }
      if (String(url).endsWith('/join')) {
        return {
          ok: true,
          json: async () => ({
            assignedSlot: body.slotId,
            session: { ...MOCK_SESSION, shipJoinCode: body.shipJoinCode }
          })
        };
      }
      return { ok: false, json: async () => ({ error: 'unexpected' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={MOCK_SESSION} />
      </MemoryRouter>
    );

    const joinInput = screen.getByTestId('coop-join-input');
    fireEvent.change(joinInput, { target: { value: 'ZETA' } });
    fireEvent.submit(joinInput.closest('form'));

    const picker = await screen.findByTestId('crew-picker-modal');
    expect(picker.textContent).toContain('BOARD SHIP ZETA');
    expect(screen.getByTestId('crew-pick-krane').disabled).toBe(true);
    expect(screen.getByTestId('crew-pick-fenbin').disabled).toBe(false);

    fireEvent.change(screen.getByTestId('crew-picker-callsign'), { target: { value: 'ALEX' } });
    fireEvent.click(screen.getByTestId('crew-pick-fenbin'));
    fireEvent.click(screen.getByTestId('crew-picker-confirm-btn'));

    await vi.waitFor(() => {
      const joinCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/join'));
      expect(joinCall).toBeTruthy();
      const payload = JSON.parse(joinCall[1].body);
      expect(payload).toEqual({
        shipJoinCode: 'ZETA',
        slotId: 'fenbin',
        displayName: 'ALEX'
      });
    });

    vi.unstubAllGlobals();
  });

  it('navigates to /tapes/tape-01/unlock with updated copy on PAYWALL_SIDE_A without FREE text', async () => {
    function RouteReadout() {
      const loc = useLocation();
      return <div data-testid="unlock-route-target">{`${loc.pathname}${loc.search}`}</div>;
    }

    const paywallSession = {
      ...MOCK_SESSION,
      status: 'PAYWALL_SIDE_A'
    };

    render(
      <MemoryRouter initialEntries={['/tapes/tape-01']}>
        <Routes>
          <Route path="/tapes/:tapeSlug" element={<DigitalTapeConsole initialSessionOverride={paywallSession} />} />
          <Route path="/tapes/:tapeSlug/unlock" element={<RouteReadout />} />
        </Routes>
      </MemoryRouter>
    );

    const flipBtn = screen.getByTestId('flip-cassette-unlock-btn');
    expect(flipBtn.textContent).toContain('FLIP CASSETTE TO SIDE B');
    expect(flipBtn.textContent).not.toContain('FREE');
    expect(screen.getByTestId('tape-feedback-widget-side_a_console')).toBeTruthy();

    fireEvent.click(flipBtn);
    expect(await screen.findByTestId('unlock-route-target')).toHaveTextContent(
      '/tapes/tape-01/unlock?session=tape_mock_01&source=command_deck'
    );
  });

  it('auto-collapses briefing immediately on first tactical action with pulse cue and respects manual re-open', async () => {
    vi.useFakeTimers();
    let resolveTurn;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveTurn = resolve;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const turnZeroSession = { ...MOCK_SESSION, turnNumber: 0 };
    render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={turnZeroSession} />
      </MemoryRouter>
    );

    const card = screen.getByTestId('mission-briefing-card');
    const toggle = screen.getByTestId('mission-briefing-toggle');
    const body = screen.getByTestId('mission-briefing-body');

    expect(card.getAttribute('data-collapsed')).toBe('false');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(body.getAttribute('aria-hidden')).toBe('false');
    expect(body.hasAttribute('inert')).toBe(false);
    expect(screen.queryByTestId('briefing-collapsed-hint')).toBeNull();

    // Click first tactical action — briefing collapses BEFORE /api/tape/turn resolves
    fireEvent.click(screen.getByTestId('tactical-btn-krane_shot'));

    expect(card.getAttribute('data-collapsed')).toBe('true');
    expect(card.getAttribute('data-auto-pulse')).toBe('true');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.getAttribute('aria-hidden')).toBe('true');
    expect(body.hasAttribute('inert')).toBe(true);
    expect(screen.getByTestId('briefing-collapsed-hint').textContent).toBe('Show');

    // Pulse clears after ~900ms
    act(() => {
      vi.advanceTimersByTime(950);
    });
    expect(card.getAttribute('data-auto-pulse')).toBe('false');

    // Flush async getIdToken() microtask so fetchMock is invoked, then resolve turn 1
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveTurn({
        ok: true,
        json: async () => ({
          status: 'ACTIVE',
          session: { ...MOCK_SESSION, turnNumber: 1 }
        })
      });
    });
    expect(card.getAttribute('data-collapsed')).toBe('true');

    // Player manually re-opens briefing — stays open on subsequent action (2A)
    fireEvent.click(toggle);
    expect(card.getAttribute('data-collapsed')).toBe('false');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(body.hasAttribute('inert')).toBe(false);

    let resolveTurnTwo;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveTurnTwo = resolve;
        })
    );
    fireEvent.click(screen.getByTestId('tactical-btn-krane_shot'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      resolveTurnTwo({
        ok: true,
        json: async () => ({
          status: 'ACTIVE',
          session: { ...MOCK_SESSION, turnNumber: 2 }
        })
      });
    });
    expect(card.getAttribute('data-collapsed')).toBe('false');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('auto-collapses briefing immediately on first freeform submit and scrolls inner readout container instead of scrollIntoView', async () => {
    const scrollIntoViewMock = vi.fn();
    const scrollToMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    let resolveTurn;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveTurn = resolve;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={{ ...MOCK_SESSION, turnNumber: 0 }} />
      </MemoryRouter>
    );

    const readoutScroll = screen.getByTestId('mother-readout-scroll');
    readoutScroll.scrollTo = scrollToMock;

    const input = container.querySelector('input[placeholder*="Custom action"]');
    fireEvent.change(input, { target: { value: 'Jam the hatch relay with a prybar' } });
    fireEvent.submit(input.closest('form'));

    expect(screen.getByTestId('mission-briefing-card').getAttribute('data-collapsed')).toBe('true');
    expect(screen.getByTestId('mission-briefing-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('mission-briefing-body').hasAttribute('inert')).toBe(true);
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    // Flush async getIdToken() microtask so fetchMock is invoked, then resolve turn
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveTurn({
        ok: true,
        json: async () => ({
          status: 'ACTIVE',
          session: { ...MOCK_SESSION, turnNumber: 1 }
        })
      });
    });
    expect(scrollToMock).toHaveBeenCalled();
  });

  it('resets one-shot auto-collapse when switching to a different ship session', async () => {
    const fetchMock = vi.fn(async (url, opts) => {
      const body = JSON.parse(opts.body);
      if (String(url).endsWith('/turn')) {
        return { ok: true, json: async () => ({ status: 'ACTIVE', session: { ...MOCK_SESSION, turnNumber: 3 } }) };
      }
      if (String(url).endsWith('/preview')) {
        return {
          ok: true,
          json: async () => ({
            shipJoinCode: body.shipJoinCode,
            sessionId: 'tape_mock_02',
            tapeId: 'tape_01_sedna',
            currentAct: 1,
            turnNumber: 4,
            existingSlot: null,
            crew: [
              {
                slotId: 'fenbin',
                species: 'Fenbin',
                role: 'Exo-Scout',
                callsign: 'SCT. FENBIN',
                alienEdgeName: 'Low-G Reflex',
                isAvailable: true,
                isMe: false,
                playerDisplayName: 'OPEN (aiPC)'
              }
            ]
          })
        };
      }
      if (String(url).endsWith('/join')) {
        return {
          ok: true,
          json: async () => ({
            assignedSlot: body.slotId,
            session: { ...MOCK_SESSION, sessionId: 'tape_mock_02', shipJoinCode: body.shipJoinCode, turnNumber: 4 }
          })
        };
      }
      return { ok: false, json: async () => ({ error: 'unexpected' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={MOCK_SESSION} />
      </MemoryRouter>
    );

    // First session collapses after player's first action
    fireEvent.click(screen.getByTestId('tactical-btn-krane_shot'));
    await vi.waitFor(() => {
      expect(screen.getByTestId('mission-briefing-card').getAttribute('data-collapsed')).toBe('true');
    });

    // Wait for busy to clear then board a different mid-game ship
    await vi.waitFor(() => {
      expect(screen.getByTestId('tactical-btn-krane_shot').disabled).toBe(false);
    });
    const joinInput = screen.getByTestId('coop-join-input');
    fireEvent.change(joinInput, { target: { value: 'NOVA' } });
    fireEvent.submit(joinInput.closest('form'));

    await screen.findByTestId('crew-picker-modal');
    fireEvent.click(screen.getByTestId('crew-pick-fenbin'));
    fireEvent.click(screen.getByTestId('crew-picker-confirm-btn'));

    // Late joiner sees briefing expanded again for the new ship (1C)
    await vi.waitFor(() => {
      expect(screen.getByTestId('mission-briefing-card').getAttribute('data-collapsed')).toBe('false');
    });
  });

  it('swaps scene artwork by currentNodeId and toggles opt-in briefing narration audio', () => {
    const playSpy = vi.fn(() => Promise.resolve());
    const pauseSpy = vi.fn();
    const listeners = {};
    class MockAudio {
      constructor(url) {
        this.url = url;
        this.currentTime = 0;
      }
      addEventListener(evt, fn) {
        listeners[evt] = fn;
      }
      play() {
        return playSpy(this.url);
      }
      pause() {
        pauseSpy();
      }
    }
    vi.stubGlobal('Audio', MockAudio);

    const cargoSession = {
      ...MOCK_SESSION,
      currentNodeId: 'act2_racine_cargo_bay',
      currentAct: 2
    };
    render(
      <MemoryRouter>
        <DigitalTapeConsole initialSessionOverride={cargoSession} />
      </MemoryRouter>
    );

    const img = screen.getByTestId('scene-art-banner').querySelector('img');
    expect(img.getAttribute('src')).toBe('/images/tapes/tape-01-act2-racine-cargo-bay.webp');
    expect(screen.getByTestId('scene-art-caption').textContent).toContain('ZERO-G CARGO BAY');

    // Never auto-plays on mount
    expect(playSpy).not.toHaveBeenCalled();

    const briefingBtn = screen.getByTestId('play-briefing-btn');
    fireEvent.click(briefingBtn);
    expect(playSpy).toHaveBeenCalledWith('/audio/tapes/briefing-tape-01.mp3');
    expect(briefingBtn.getAttribute('aria-pressed')).toBe('true');
    expect(briefingBtn.textContent).toContain('Stop Briefing');

    fireEvent.click(briefingBtn);
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    expect(briefingBtn.getAttribute('aria-pressed')).toBe('false');
    expect(briefingBtn.textContent).toContain('Play Briefing');
  });
});
