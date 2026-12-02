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

  it('tracks GA4 publish toggle and delete events from the Vault', async () => {
    window.gtag = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockDeleteCharacter.mockResolvedValue();
    mockGetCharacters.mockResolvedValue([
      {
        id: 'char-v2',
        name: 'Talia Reed',
        raceKey: 'lowkaa',
        sex: 'Female',
        controlMode: 'aiPC',
        vitals: { occupationName: 'Medic' },
        attributes: { ps: 52, ag: 64, co: 61 },
        secondaryStats: { aim: 60 },
        isPublic: false
      }
    ]);

    render(<CharacterVault />);

    await waitFor(() => {
      expect(screen.getByText('Talia Reed')).toBeTruthy();
    });

    fireEvent.click(screen.getByTitle(/publish to Genesis Universe/i));
    await waitFor(() => {
      expect(window.gtag).toHaveBeenCalledWith('event', 'character_publish_toggle', {
        engine_module: 'vault',
        species: 'lowkaa',
        control_mode: 'aiPC',
        is_public: 'true'
      });
    });

    fireEvent.click(screen.getByTitle('Delete Character'));
    await waitFor(() => {
      expect(window.gtag).toHaveBeenCalledWith('event', 'character_delete', {
        engine_module: 'vault',
        species: 'lowkaa',
        control_mode: 'aiPC'
      });
    });
  });
});
