import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import * as AuthContextModule from '../context/AuthContext';
import * as adminService from '../services/adminService';

vi.mock('../services/adminService', () => ({
  getAdminSiteOverview: vi.fn(),
  adminDeleteCharacterRecord: vi.fn(),
  adminDeleteTeamRecord: vi.fn()
}));

const mockUsersData = {
  users: [
    {
      uid: 'admin-uid-1',
      email: 'kevindclarke@gmail.com',
      displayName: 'Kevin Clarke',
      photoURL: null,
      isAnonymous: false,
      isGuest: false,
      isAdmin: true,
      emailVerified: true,
      providerIds: ['google.com'],
      createdAt: '2026-11-01T10:00:00.000Z',
      lastActiveAt: '2026-11-24T12:00:00.000Z',
      vaultCount: 1,
      publicCount: 1,
      totalRecords: 2,
      characters: [
        {
          id: 'char-101',
          name: 'Commander Vance',
          raceKey: 'human',
          sex: 'Male',
          vitals: { occupationName: 'Explorer' },
          attributes: { ps: 65, ag: 70, co: 68 },
          secondaryStats: { aim: 68 },
          inVault: true,
          inPublic: true,
          ownerUid: 'admin-uid-1',
          updatedAtIso: '2026-11-24T11:30:00.000Z'
        }
      ],
      ownedTeams: [
        {
          id: 'team-201',
          name: 'Alpha Horizon Squad',
          purpose: 'Deep space reconnaissance',
          ownerId: 'admin-uid-1',
          ownerEmail: 'kevindclarke@gmail.com',
          isPublic: true,
          members: [{ characterId: 'char-101', name: 'Commander Vance' }],
          formationDate: '2026-11-20'
        }
      ],
      memberTeams: []
    },
    {
      uid: 'guest-uid-2',
      email: null,
      displayName: null,
      photoURL: null,
      isAnonymous: true,
      isGuest: true,
      isAdmin: false,
      emailVerified: false,
      providerIds: [],
      createdAt: '2026-11-22T08:00:00.000Z',
      lastActiveAt: '2026-11-22T08:15:00.000Z',
      vaultCount: 0,
      publicCount: 0,
      totalRecords: 0,
      characters: [],
      ownedTeams: [],
      memberTeams: []
    }
  ],
  characters: [
    {
      id: 'char-101',
      name: 'Commander Vance',
      raceKey: 'human',
      sex: 'Male',
      vitals: { occupationName: 'Explorer' },
      attributes: { ps: 65, ag: 70, co: 68 },
      secondaryStats: { aim: 68 },
      inVault: true,
      inPublic: true,
      ownerUid: 'admin-uid-1',
      ownerEmail: 'kevindclarke@gmail.com',
      ownerDisplayName: 'Kevin Clarke',
      updatedAtIso: '2026-11-24T11:30:00.000Z'
    }
  ],
  teams: [
    {
      id: 'team-201',
      name: 'Alpha Horizon Squad',
      purpose: 'Deep space reconnaissance',
      ownerId: 'admin-uid-1',
      ownerEmail: 'kevindclarke@gmail.com',
      isPublic: true,
      members: [{ characterId: 'char-101', name: 'Commander Vance' }],
      formationDate: '2026-11-20'
    }
  ],
  sourcesUsed: ['Firestore Users Collection', 'Firestore Vault Subcollections'],
  stats: {
    totalUsers: 2,
    registeredUsers: 1,
    guestUsers: 1,
    usersWithRecords: 1,
    totalCharacters: 1,
    totalVaultCharacters: 1,
    totalPublicCharacters: 1,
    totalTeams: 1,
    publicTeams: 1
  }
};

describe('AdminDashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prompts unauthenticated visitors to sign in', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      loading: false
    });

    const onOpenAuth = vi.fn();
    render(
      <MemoryRouter>
        <AdminDashboard onOpenAuth={onOpenAuth} />
      </MemoryRouter>
    );

    expect(screen.getByText(/ADMINISTRATION CONSOLE/i)).toBeInTheDocument();
    const signInBtn = screen.getByRole('button', { name: /SIGN IN WITH ADMIN ACCOUNT/i });
    fireEvent.click(signInBtn);
    expect(onOpenAuth).toHaveBeenCalledTimes(1);
  });

  it('blocks non-admin authenticated users with Access Restricted notice', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { uid: 'player-1', email: 'player@example.com' },
      loading: false
    });

    render(
      <MemoryRouter>
        <AdminDashboard onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/ACCESS RESTRICTED/i)).toBeInTheDocument();
    expect(screen.getByText(/player@example.com/i)).toBeInTheDocument();
  });

  it('renders users, user info, and created character & team records for authorized admin', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { uid: 'admin-uid-1', email: 'kevindclarke@gmail.com', displayName: 'Kevin Clarke' },
      loading: false
    });
    adminService.getAdminSiteOverview.mockResolvedValue(mockUsersData);

    const onSelectCharacter = vi.fn();
    render(
      <MemoryRouter>
        <AdminDashboard onSelectCharacter={onSelectCharacter} onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Kevin Clarke').length).toBeGreaterThan(0);
    });

    // Verify user metadata & records are visible
    expect(screen.getAllByText(/kevindclarke@gmail.com/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Commander Vance')).toBeInTheDocument();
    expect(screen.getByText('Alpha Horizon Squad')).toBeInTheDocument();

    // Switch to ALL CHARACTERS tab
    fireEvent.click(screen.getByRole('button', { name: /ALL CHARACTERS/i }));
    expect(screen.getByText('Commander Vance')).toBeInTheDocument();

    // Switch to ALL TEAMS tab
    fireEvent.click(screen.getByRole('button', { name: /ALL TEAMS/i }));
    expect(screen.getByText('Alpha Horizon Squad')).toBeInTheDocument();
  });
});
