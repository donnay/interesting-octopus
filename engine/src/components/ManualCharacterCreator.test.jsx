import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockSaveCharacter = vi.fn();
const mockGetCharacterById = vi.fn();
const mockTrackEvent = vi.fn();
const MOCK_USER = {
  uid: 'test-user-1',
  email: 'pilot@genesisrpg.com',
  displayName: 'Test Pilot',
  isAnonymous: false
};
let mockCurrentUser = MOCK_USER;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockCurrentUser })
}));

vi.mock('../services/characterService', () => ({
  saveCharacter: (...args) => mockSaveCharacter(...args),
  getCharacterById: (...args) => mockGetCharacterById(...args)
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

import ManualCharacterCreator from './ManualCharacterCreator';

describe('ManualCharacterCreator', () => {
  beforeEach(() => {
    localStorage.clear();
    mockCurrentUser = MOCK_USER;
    mockTrackEvent.mockReset();
    mockSaveCharacter.mockReset();
    mockSaveCharacter.mockResolvedValue('manual-char-123');
    mockGetCharacterById.mockReset();
  });

  it('starts with blank manual fields and does not overwrite derived stats while typing', () => {
    render(
      <MemoryRouter>
        <ManualCharacterCreator />
      </MemoryRouter>
    );

    const psInput = screen.getByLabelText('PS');
    const aimInput = screen.getByLabelText('Aim (AM)');
    expect(psInput.value).toBe('');
    expect(aimInput.value).toBe('');

    fireEvent.change(psInput, { target: { value: '72' } });
    fireEvent.change(screen.getByLabelText('AG'), { target: { value: '68' } });
    fireEvent.change(screen.getByLabelText('CO'), { target: { value: '64' } });

    // Purely manual mode: Aim/Brawl/Move remain untouched until user asks to calculate
    expect(aimInput.value).toBe('');
    expect(screen.getByLabelText('Move (MV)').value).toBe('');
  });

  it('calculates derived stats on demand and keeps every field editable before saving', async () => {
    const onSaveSuccess = vi.fn();
    render(
      <MemoryRouter>
        <ManualCharacterCreator onSaveSuccess={onSaveSuccess} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Character Name/i), { target: { value: 'Kaelen Voss' } });
    fireEvent.change(screen.getByLabelText('PS'), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText('AG'), { target: { value: '70' } });
    fireEvent.change(screen.getByLabelText('CO'), { target: { value: '65' } });
    fireEvent.change(screen.getByLabelText('PR'), { target: { value: '55' } });
    fireEvent.change(screen.getByLabelText('WS'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('IT'), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText('MC'), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText('IN'), { target: { value: '55' } });

    fireEvent.click(screen.getByRole('button', { name: /Calculate Derived Stats/i }));

    // Aim = round((70 + 80 + 60) / 3) = 70; Move = round((60 + 70 + 65) / 3) = 65
    expect(screen.getByLabelText('Aim (AM)').value).toBe('70');
    expect(screen.getByLabelText('Move (MV)').value).toBe('65');

    // User can still manually override a calculated derived stat and add gear notes
    fireEvent.change(screen.getByLabelText('Aim (AM)'), { target: { value: '75' } });
    fireEvent.change(screen.getByLabelText(/Weapons & Armour/i), {
      target: { value: 'Mazer Pistol, Flak Vest' }
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Character to Cloud/i }));

    await waitFor(() => {
      expect(mockSaveCharacter).toHaveBeenCalledTimes(1);
    });

    const [uid, payload] = mockSaveCharacter.mock.calls[0];
    expect(uid).toBe('test-user-1');
    expect(payload.name).toBe('Kaelen Voss');
    expect(payload.attributes.ps).toBe(60);
    expect(payload.secondaryStats.aim).toBe(75);
    expect(payload.secondaryStats.move).toBe(65);
    expect(payload.weaponsNotes).toBe('Mazer Pistol, Flak Vest');
    expect(payload.sheetSkills.length).toBeGreaterThan(50);
    expect(onSaveSuccess).toHaveBeenCalledTimes(1);
  });

  it('restores an unsaved draft from localStorage and clears it on reset', () => {
    localStorage.setItem(
      'genesis_manual_character_draft_v1',
      JSON.stringify({
        name: 'Draft Captain',
        attrInputs: { ps: '66', ag: '', co: '', pr: '', ws: '', it: '', mc: '', in: '', appearance: '' }
      })
    );

    render(
      <MemoryRouter>
        <ManualCharacterCreator />
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/Character Name/i).value).toBe('Draft Captain');
    expect(screen.getByLabelText('PS').value).toBe('66');
    expect(screen.getByText(/Unsaved draft restored/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Draft/i }));
    expect(screen.getByLabelText(/Character Name/i).value).toBe('');
    expect(localStorage.getItem('genesis_manual_character_draft_v1')).toBeNull();
  });

  it('loads and updates an existing character in-place when ?edit=<id> is provided', async () => {
    mockGetCharacterById.mockResolvedValue({
      id: 'char-edit-42',
      name: 'Commander Nyx',
      sex: 'Female',
      raceKey: 'human',
      attributes: { ps: 58, ag: 72, co: 61, pr: 64, ws: 55, it: 78, mc: 68, in: 60 },
      secondaryStats: { aim: 73, brawl: 64, move: 64 },
      vitals: { age: 31, height: 1.72, mass: 68, credits: 3200, occupationName: 'Scout' },
      weaponsNotes: 'Laser Carbine'
    });

    render(
      <MemoryRouter initialEntries={['/manual?edit=char-edit-42']}>
        <ManualCharacterCreator />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Character Name/i).value).toBe('Commander Nyx');
    });

    fireEvent.change(screen.getByLabelText(/Character Name/i), {
      target: { value: 'Commander Nyx Prime' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Character to Cloud/i }));

    await waitFor(() => {
      expect(mockSaveCharacter).toHaveBeenCalledTimes(1);
    });
    const [uid, payload, charId] = mockSaveCharacter.mock.calls[0];
    expect(uid).toBe('test-user-1');
    expect(charId).toBe('char-edit-42');
    expect(payload.name).toBe('Commander Nyx Prime');
  });

  it('tracks character_save_auth_prompt and prompts Sign In when an unauthenticated visitor tries to save', () => {
    mockCurrentUser = null;
    const onOpenAuth = vi.fn();

    render(
      <MemoryRouter>
        <ManualCharacterCreator onOpenAuth={onOpenAuth} />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Character Name/i), { target: { value: 'Drifter Nine' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Character to Cloud/i }));

    expect(mockSaveCharacter).not.toHaveBeenCalled();
    expect(mockTrackEvent).toHaveBeenCalledWith(
      'character_save_auth_prompt',
      expect.objectContaining({ engine_module: 'manual_creator' })
    );
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeTruthy();
  });
});
