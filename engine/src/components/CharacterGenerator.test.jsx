import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockSaveCharacter = vi.fn();
const mockTrackEvent = vi.fn();
const MOCK_USER = {
  uid: 'gen-user-1',
  email: 'explorer@genesisrpg.com',
  displayName: 'Explorer One',
  isAnonymous: false
};
let mockCurrentUser = MOCK_USER;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockCurrentUser })
}));

vi.mock('../services/characterService', () => ({
  saveCharacter: (...args) => mockSaveCharacter(...args)
}));

vi.mock('../utils/imageOptimizer', () => ({
  optimizeImageForStorage: vi.fn(async (url) => url || '')
}));

vi.mock('../services/portraitStorageService', () => ({
  resolvePortraitForPersistence: vi.fn(async (val) => (typeof val === 'string' ? val : ''))
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: (...args) => mockTrackEvent(...args),
  setUserProperties: vi.fn(),
  classifyPortraitError: vi.fn(() => 'api_error')
}));

import CharacterGenerator from './CharacterGenerator';

describe('CharacterGenerator', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockCurrentUser = MOCK_USER;
    mockTrackEvent.mockReset();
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

  it('tracks character_save_auth_prompt and prompts Sign In when an unauthenticated visitor tries to save', () => {
    mockCurrentUser = null;
    const onOpenAuth = vi.fn();

    render(<CharacterGenerator onOpenAuth={onOpenAuth} />);

    fireEvent.click(screen.getByRole('button', { name: /ROLL NEW CHARACTER/i }));
    const saveButtons = screen.getAllByRole('button', { name: /SAVE TO CLOUD/i });
    fireEvent.click(saveButtons[0]);

    expect(mockSaveCharacter).not.toHaveBeenCalled();
    expect(mockTrackEvent).toHaveBeenCalledWith(
      'character_save_auth_prompt',
      expect.objectContaining({ engine_module: 'generator' })
    );
    expect(screen.getAllByRole('button', { name: /Sign In/i }).length).toBeGreaterThan(0);
  });
});
