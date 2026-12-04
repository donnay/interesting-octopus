import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockSaveCharacter = vi.fn();
const MOCK_USER = {
  uid: 'gen-user-1',
  email: 'explorer@genesisrpg.com',
  displayName: 'Explorer One',
  isAnonymous: false
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: MOCK_USER })
}));

vi.mock('../services/characterService', () => ({
  saveCharacter: (...args) => mockSaveCharacter(...args)
}));

vi.mock('../utils/imageOptimizer', () => ({
  optimizeImageForStorage: vi.fn(async (url) => url || '')
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: vi.fn(),
  setUserProperties: vi.fn(),
  classifyPortraitError: vi.fn(() => 'api_error')
}));

import CharacterGenerator from './CharacterGenerator';

describe('CharacterGenerator', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockSaveCharacter.mockReset();
    mockSaveCharacter.mockResolvedValue('gen-char-1');
  });

  it('rolls a full character and saves it to the Cloud Foundation Database', async () => {
    const onSaveSuccess = vi.fn();
    const onOpenManual = vi.fn();

    render(
      <CharacterGenerator
        onSaveSuccess={onSaveSuccess}
        onOpenManual={onOpenManual}
      />
    );

    expect(screen.getByText(/CHARACTER GENERATOR/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /MANUAL ENTRY/i }));
    expect(onOpenManual).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /ROLL NEW CHARACTER/i }));

    const saveButtons = screen.getAllByRole('button', { name: /SAVE TO CLOUD/i });
    expect(saveButtons[0].disabled).toBe(false);

    fireEvent.click(saveButtons[0]);

    await waitFor(() => {
      expect(mockSaveCharacter).toHaveBeenCalledTimes(1);
    });
    const [uid, payload] = mockSaveCharacter.mock.calls[0];
    expect(uid).toBe('gen-user-1');
    expect(payload.attributes).toBeTruthy();
    expect(payload.secondaryStats).toBeTruthy();
    expect(onSaveSuccess).toHaveBeenCalledTimes(1);
  });
});
