import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockSaveCharacter = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      uid: 'test-user-1',
      email: 'pilot@genesisrpg.com',
      displayName: 'Test Pilot',
      isAnonymous: false
    }
  })
}));

vi.mock('../services/characterService', () => ({
  saveCharacter: (...args) => mockSaveCharacter(...args)
}));

vi.mock('../utils/imageOptimizer', () => ({
  optimizeImageForStorage: vi.fn(async (url) => url || '')
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: vi.fn()
}));

import ManualCharacterCreator from './ManualCharacterCreator';

describe('ManualCharacterCreator', () => {
  beforeEach(() => {
    mockSaveCharacter.mockReset();
    mockSaveCharacter.mockResolvedValue('manual-char-123');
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
});
