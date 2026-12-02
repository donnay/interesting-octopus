import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const MOCK_USER = {
  uid: 'sheet-owner-1',
  email: 'owner@genesisrpg.com',
  displayName: 'Sheet Owner',
  isAnonymous: false
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: MOCK_USER })
}));

vi.mock('../services/characterService', () => ({
  publishCharacterToPublic: vi.fn(async () => 'sheet-1'),
  unpublishCharacterFromPublic: vi.fn(async () => {}),
  updateCharacterDamage: vi.fn(async () => {}),
  updateCharacterImage: vi.fn(async () => {}),
  updateCharacterNarrative: vi.fn(async () => {}),
  updateCharacterNotes: vi.fn(async () => {}),
  updateCharacterSkills: vi.fn(async () => {}),
  updateCharacterAiConfig: vi.fn(async () => {})
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: vi.fn(),
  classifyPortraitError: vi.fn(() => 'api_error')
}));

import CharacterSheetView from './CharacterSheetView';
import { trackEvent } from '../utils/analytics';

describe('CharacterSheetView', () => {
  it('renders character identity, attributes, and vitals cleanly', () => {
    const sampleChar = {
      id: 'sheet-1',
      authorId: 'sheet-owner-1',
      name: 'Captain Tarek',
      sex: 'Male',
      raceKey: 'human',
      raceName: 'Human',
      attributes: { ps: 64, ag: 71, co: 66, pr: 62, ws: 58, it: 74, mc: 63, in: 59 },
      secondaryStats: { aim: 69, brawl: 66, move: 67 },
      vitals: { age: 30, height: 1.81, mass: 82, credits: 1950, occupationName: 'Bounty Hunter' },
      damagePoints: {
        head: { name: 'Head', base: 10, current: 10, max: 10 },
        chest: { name: 'Chest', base: 20, current: 20, max: 20 }
      },
      sheetSkills: [],
      narrative: 'Veteran outer-rim tracker.'
    };

    render(
      <MemoryRouter>
        <CharacterSheetView character={sampleChar} onClose={vi.fn()} isStandalone={true} />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/Captain Tarek/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bounty Hunter/i).length).toBeGreaterThan(0);
  });

  it('copies a Reddit Markdown statblock with /share/<id> link and tracks character_share', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    const sampleChar = {
      id: 'sheet-1',
      authorId: 'sheet-owner-1',
      name: 'Captain Tarek',
      sex: 'Male',
      raceKey: 'human',
      raceName: 'Human',
      attributes: { ps: 64, ag: 71, co: 66, pr: 62, ws: 58, it: 74, mc: 63, in: 59 },
      secondaryStats: { aim: 69, brawl: 66, move: 67 },
      vitals: { age: 30, height: 1.81, mass: 82, credits: 1950, occupationName: 'Bounty Hunter' },
      damagePoints: { head: { name: 'Head', base: 10, current: 10, max: 10 } },
      sheetSkills: []
    };

    render(
      <MemoryRouter>
        <CharacterSheetView character={sampleChar} onClose={vi.fn()} isStandalone={true} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Copy Reddit MD/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copied = writeText.mock.calls[0][0];
    expect(copied).toContain('Captain Tarek');
    expect(copied).toContain('/share/sheet-1');
    expect(trackEvent).toHaveBeenCalledWith('character_share', {
      engine_module: 'sheet',
      species: 'human',
      share_method: 'reddit_markdown'
    });
  });
});
