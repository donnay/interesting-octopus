import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

    // Primary MOTHER OS readout screen is visually distinct with header
    const readout = screen.getByTestId('mother-readout-screen');
    expect(readout.textContent).toContain('MOTHER OS v3.88 // LIVE READOUT');

    // Quick Help (1-2-3 rules) is collapsible and collapsed by default
    expect(screen.queryByTestId('quick-help-content')).toBeNull();
    fireEvent.click(screen.getByTestId('mission-briefing-card').querySelector('button'));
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

    fireEvent.click(flipBtn);
    expect(await screen.findByTestId('unlock-route-target')).toHaveTextContent(
      '/tapes/tape-01/unlock?session=tape_mock_01&source=command_deck'
    );
  });
});
