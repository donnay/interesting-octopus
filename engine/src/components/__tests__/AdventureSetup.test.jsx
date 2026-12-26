import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AdventureSetup from '../AdventureSetup';
import {
  ACTIVE_ADVENTURE_CONTEXT_KEY,
  ADVENTURE_HANDOFF_STORAGE_KEY
} from '../../data/adventuresCatalog';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null })
}));

vi.mock('../../services/teamService', () => ({
  getUserTeams: vi.fn().mockResolvedValue([]),
  getPublicTeams: vi.fn().mockResolvedValue([
    {
      id: 'pub-alpha-team',
      name: 'Foundation Strike Team',
      purpose: 'Public squad testing full Universe team hydration.',
      isPublic: true,
      formationDate: '2221-01-10',
      members: [
        {
          characterId: 'char-hero-1',
          name: 'Commander Kira',
          raceKey: 'human',
          sex: 'Female',
          occupationName: 'Mercenary'
        }
      ]
    }
  ])
}));

vi.mock('../../services/characterService', () => ({
  getCharacters: vi.fn().mockResolvedValue([]),
  getPublicCharacterById: vi.fn().mockResolvedValue({
    id: 'char-hero-1',
    name: 'Commander Kira',
    raceKey: 'human',
    sex: 'Female',
    attributes: { ps: 62, ag: 65, co: 60, pr: 58, ws: 60, it: 64, mc: 62, in: 60 },
    secondaryStats: { aim: 72, brawl: 61, move: 62 },
    weaponsNotes: 'Fusion Rifle'
  }),
  getCharacterById: vi.fn().mockResolvedValue(null)
}));

describe('AdventureSetup Component (Team -> Adventure -> Scene)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('walks through Team Selection -> Adventure Selection -> Scene Selection & Combat Wizard launch', async () => {
    const onSelectCharacter = vi.fn();

    render(
      <MemoryRouter initialEntries={['/adventure']}>
        <Routes>
          <Route
            path="/adventure"
            element={<AdventureSetup onSelectCharacter={onSelectCharacter} onOpenAuth={vi.fn()} />}
          />
          <Route path="/combat" element={<div data-testid="combat-route">Combat Wizard Active</div>} />
          <Route path="/life" element={<div data-testid="life-route">Character Life Active</div>} />
        </Routes>
      </MemoryRouter>
    );

    // Step 1: Select Squad
    expect(screen.getByRole('heading', { level: 1, name: /Adventure Setup/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /1\. Select a Squad/i })).toBeInTheDocument();

    const customTeamBtn = await screen.findByText('Foundation Strike Team');
    fireEvent.click(customTeamBtn);

    await waitFor(() => {
      expect(screen.getByText('Commander Kira')).toBeInTheDocument();
    });

    // Next -> Step 2: Select Adventure
    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 2: Select Adventure/i }));
    expect(screen.getByRole('heading', { level: 2, name: /2\. Select an Adventure/i })).toBeInTheDocument();

    // Selecting Sedna Rendezvous exposes the 3 canonical Scenarios
    fireEvent.click(screen.getByLabelText(/Sedna Rendezvous/i));
    expect(screen.getByText(/Scenario 1: Report & Run/i)).toBeInTheDocument();
    expect(screen.getByText(/Scenario 3: Search & Rescue/i)).toBeInTheDocument();

    // Switch back to Andromedian Rose
    fireEvent.click(screen.getByLabelText(/^The Andromedian Rose/i));

    // Next -> Step 3: Select Scene
    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 3: Select Scene/i }));
    expect(screen.getByRole('heading', { level: 2, name: /3\. Select a Scene/i })).toBeInTheDocument();

    // Pick The Bar scene
    fireEvent.click(screen.getByLabelText(/Scene 3: The Bar/i));
    expect(screen.getByText(/Bounty Patron/i)).toBeInTheDocument();

    // Launch into Combat Wizard
    fireEvent.click(screen.getByRole('button', { name: /Launch Scene in Combat Wizard/i }));

    expect(screen.getByTestId('combat-route')).toBeInTheDocument();

    const stored = JSON.parse(window.sessionStorage.getItem(ADVENTURE_HANDOFF_STORAGE_KEY));
    expect(stored.teamName).toBe('Foundation Strike Team');
    expect(stored.sceneId).toBe('minarus-bar');
    expect(stored.encounterState.combatants.some((c) => c.name === 'Commander Kira')).toBe(true);
    expect(stored.encounterState.combatants.some((c) => c.faction === 'hostile')).toBe(true);

    const activeCtx = JSON.parse(window.sessionStorage.getItem(ACTIVE_ADVENTURE_CONTEXT_KEY));
    expect(activeCtx.team.name).toBe('Foundation Strike Team');
    expect(activeCtx.sceneId).toBe('minarus-bar');
  });

  it('launches selected Team / Adventure / Scene directly into Character Life', async () => {
    render(
      <MemoryRouter initialEntries={['/adventure']}>
        <Routes>
          <Route
            path="/adventure"
            element={<AdventureSetup onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />}
          />
          <Route path="/life" element={<div data-testid="life-route">Character Life Active</div>} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('Foundation Strike Team');
    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 2: Select Adventure/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 3: Select Scene/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open in Character Life/i }));

    expect(screen.getByTestId('life-route')).toBeInTheDocument();
  });
});
