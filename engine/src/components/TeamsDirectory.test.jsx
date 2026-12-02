import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const mockGetPublicTeams = vi.fn();
const mockGetUserTeams = vi.fn();
const MOCK_USER = {
  uid: 'team-user-1',
  email: 'squad@genesisrpg.com',
  displayName: 'Squad Leader',
  isAnonymous: false
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: MOCK_USER })
}));

vi.mock('../services/teamService', () => ({
  getTeamById: vi.fn(async () => null),
  getUserTeams: (...args) => mockGetUserTeams(...args),
  getPublicTeams: (...args) => mockGetPublicTeams(...args),
  createTeam: vi.fn(),
  updateTeamDetails: vi.fn(),
  updateTeamImage: vi.fn(),
  addCharacterToTeam: vi.fn(),
  updateTeamMemberControl: vi.fn(),
  removeCharacterFromTeam: vi.fn(),
  inviteUserToTeam: vi.fn(),
  cancelInvitation: vi.fn(),
  transferTeamOwnership: vi.fn(),
  deleteTeam: vi.fn(),
  buildTeamGroupPhotoPrompt: vi.fn(() => 'prompt')
}));

vi.mock('../services/characterService', () => ({
  getCharacters: vi.fn(async () => []),
  getUniverseCharacters: vi.fn(async () => []),
  resolveFullCharacterById: vi.fn(async () => null)
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: vi.fn(),
  classifyPortraitError: vi.fn(() => 'api_error')
}));

import TeamsDirectory from './TeamsDirectory';

describe('TeamsDirectory', () => {
  beforeEach(() => {
    mockGetPublicTeams.mockReset();
    mockGetUserTeams.mockReset();
  });

  it('loads and displays public squads in the directory', async () => {
    mockGetPublicTeams.mockResolvedValue([
      {
        id: 'team-alpha',
        name: 'Carakuss Recon Squad',
        purpose: 'Frontier planetary survey and tactical recovery.',
        isPublic: true,
        ownerId: 'team-user-1',
        members: [{ characterId: 'c1', name: 'Nixole', raceKey: 'human' }]
      }
    ]);
    mockGetUserTeams.mockResolvedValue([]);

    render(<TeamsDirectory onSelectCharacter={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Carakuss Recon Squad')).toBeTruthy();
    });
  });
});
