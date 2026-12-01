import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockGetCharacters = vi.fn();
const mockDeleteCharacter = vi.fn();
const MOCK_USER = {
  uid: 'vault-user-1',
  email: 'vault@genesisrpg.com',
  displayName: 'Vault Owner',
  isAnonymous: false
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: MOCK_USER })
}));

vi.mock('../services/characterService', () => ({
  getCharacters: (...args) => mockGetCharacters(...args),
  deleteCharacter: (...args) => mockDeleteCharacter(...args),
  publishCharacterToPublic: vi.fn(async (_uid, _c, id) => id),
  unpublishCharacterFromPublic: vi.fn(async () => {})
}));

import CharacterVault from './CharacterVault';

describe('CharacterVault', () => {
  beforeEach(() => {
    mockGetCharacters.mockReset();
    mockDeleteCharacter.mockReset();
  });

  it('renders stored characters and triggers manual create and edit callbacks', async () => {
    mockGetCharacters.mockResolvedValue([
      {
        id: 'char-v1',
        name: 'Lyra Vance',
        raceKey: 'human',
        sex: 'Female',
        vitals: { occupationName: 'Scout' },
        attributes: { ps: 62, ag: 74, co: 60 },
        secondaryStats: { aim: 72 },
        isPublic: false
      }
    ]);

    const onOpenManual = vi.fn();
    const onEditCharacter = vi.fn();

    render(
      <CharacterVault
        onOpenManual={onOpenManual}
        onEditCharacter={onEditCharacter}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Lyra Vance')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /\+ Manual Character/i }));
    expect(onOpenManual).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
    expect(onEditCharacter).toHaveBeenCalledWith(expect.objectContaining({ id: 'char-v1' }));
  });
});
