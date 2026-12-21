import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

    // 6-zone wireframe present
    expect(screen.getByTestId('limb-wireframe-svg')).toBeTruthy();

    // Theme toggle works
    const themeBtn = screen.getByTestId('theme-toggle-btn');
    fireEvent.click(themeBtn);
    expect(themeBtn.textContent).toContain('CRT AMBER');

    // Co-op join input rejects URLs and accepts clean 4-letter codes
    const joinInput = screen.getByTestId('coop-join-input');
    fireEvent.change(joinInput, { target: { value: 'https://genesisrpg.com/tapes/tape-01?join=ICRS' } });
    expect(joinInput.value).toBe('');
    expect(screen.getByTestId('coop-join-warning').textContent).toContain('URLs are not accepted');
    fireEvent.change(joinInput, { target: { value: 'icrs' } });
    expect(joinInput.value).toBe('ICRS');

    // Open Dot-Matrix Obituary & Social Share modal
    fireEvent.click(screen.getByTestId('open-obituary-btn'));
    const modal = screen.getByTestId('obituary-modal');
    expect(modal.textContent).toContain('Download PNG');
    expect(modal.textContent).toContain('Post to X');
    expect(modal.textContent).toContain('Bluesky');
    expect(modal.textContent).toContain('Reddit');
  });
});
