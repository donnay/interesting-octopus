import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import * as AuthContextModule from '../context/AuthContext';
import * as adminService from '../services/adminService';

vi.mock('../services/adminService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getAdminSiteOverview: vi.fn(),
    adminSaveCharacterRecord: vi.fn(),
    adminDeleteCharacterRecord: vi.fn(),
    adminSaveTeamRecord: vi.fn(),
    adminDeleteTeamRecord: vi.fn(),
    adminRunAnonymousCleanup: vi.fn(),
    getAdminUsageMetrics: vi.fn().mockResolvedValue(null)
  };
});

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
    document.querySelectorAll('meta[name="robots"]').forEach((el) => el.remove());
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
      user: { uid: 'admin-uid-1', email: 'kevindclarke@gmail.com', displayName: 'Kevin Clarke', emailVerified: true },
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

    // Switch to ALL SQUADS tab
    fireEvent.click(screen.getByRole('button', { name: /ALL SQUADS/i }));
    expect(screen.getByText('Alpha Horizon Squad')).toBeInTheDocument();
  });

  it('triggers on-demand anonymous record cleanup and displays DELETED status badges', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { uid: 'admin-uid-1', email: 'kevindclarke@gmail.com', displayName: 'Kevin Clarke', emailVerified: true },
      loading: false
    });
    const dataWithSoftDeleted = {
      ...mockUsersData,
      characters: [
        ...mockUsersData.characters,
        {
          id: 'anon-char-99',
          name: 'Temp Operative',
          raceKey: 'krane',
          sex: 'Female',
          status: 'Deleted',
          inVault: true,
          inPublic: false,
          ownerUid: 'guest-uid-2',
          updatedAtIso: '2026-11-25T10:00:00.000Z'
        }
      ]
    };
    adminService.getAdminSiteOverview.mockResolvedValue(dataWithSoftDeleted);
    adminService.adminRunAnonymousCleanup.mockResolvedValue({
      softDeletedCount: 2,
      hardDeletedCount: 1
    });

    render(
      <MemoryRouter>
        <AdminDashboard onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /\[ CLEAN ANONYMOUS \]/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /\[ CLEAN ANONYMOUS \]/i }));

    await waitFor(() => {
      expect(adminService.adminRunAnonymousCleanup).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/2 records marked Deleted \(>48h\), 1 record permanently removed \(>7d\)/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /ALL CHARACTERS/i }));
    expect(screen.getByText('Temp Operative')).toBeInTheDocument();
    expect(screen.getByText('DELETED')).toBeInTheDocument();
  });

  it('supports Equipment, Stars, and Adventures CRUD modal editing plus ?tab=io JSON Export/Import dry-run (#149)', async () => {
    window.localStorage.clear();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { uid: 'admin-uid-1', email: 'kevindclarke@gmail.com', displayName: 'Kevin Clarke', emailVerified: true },
      loading: false
    });
    adminService.getAdminSiteOverview.mockResolvedValue(mockUsersData);

    render(
      <MemoryRouter initialEntries={['/admin?tab=stars']}>
        <AdminDashboard onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    // Deep-linked directly to STARS tab
    await waitFor(() => {
      expect(screen.getByText(/Alpha Centauri/i)).toBeInTheDocument();
    });

    // Open Add Star System modal and switch between Guided Form & Advanced Raw JSON
    fireEvent.click(screen.getByRole('button', { name: /Add Star System/i }));
    expect(screen.getByText(/Create Star System Record/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Advanced Raw JSON/i }));
    expect(screen.getByLabelText(/Raw JSON Document Payload/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    // Switch to EQUIPMENT tab
    fireEvent.click(screen.getByRole('button', { name: /EQUIPMENT \(/i }));
    expect(screen.getByText(/Athletic shoes/i)).toBeInTheDocument();

    // Switch to EXPORT / IMPORT tab and verify Dry-Run Diff Preview + Replace confirmation lock
    fireEvent.click(screen.getByRole('button', { name: /^EXPORT \/ IMPORT$/i }));
    expect(screen.getByTestId('admin-io-workbench')).toBeInTheDocument();

    const importTextarea = screen.getByLabelText(/Or Paste `\.json` Payload/i);
    fireEvent.change(importTextarea, {
      target: {
        value: JSON.stringify({
          domain: 'stars',
          items: [{ name: 'Frontier Outpost Star', quadrant: 'D10-1', x: 10, y: 5, z: -3 }]
        })
      }
    });

    const dryRun = await screen.findByTestId('admin-import-dryrun');
    expect(dryRun).toHaveTextContent('VALIDATED');
    expect(dryRun).toHaveTextContent('+1');

    // Selecting 'replace' requires explicit confirmation checkbox before enabling button
    fireEvent.change(screen.getByLabelText(/Conflict Resolution Mode/i), {
      target: { value: 'replace' }
    });
    const execBtn = screen.getByRole('button', { name: /EXECUTE JSON IMPORT/i });
    expect(execBtn).toBeDisabled();
  });

  it('denies ACCESS RESTRICTED to unverified admin email accounts and rejects missing/false emailVerified', () => {
    expect(AuthContextModule.isAdminUser({ uid: 'u1', email: 'spoof@theengine.com', emailVerified: false })).toBe(false);
    expect(AuthContextModule.isAdminUser({ uid: 'u2', email: 'kevindclarke@gmail.com' })).toBe(false);
    expect(AuthContextModule.isAdminUser({ uid: 'u3', email: 'kevin@theengine.com', emailVerified: true })).toBe(true);

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { uid: 'unverified-1', email: 'spoof@theengine.com', displayName: 'Unverified Spoof', emailVerified: false },
      loading: false
    });

    render(
      <MemoryRouter>
        <AdminDashboard onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/ACCESS RESTRICTED/i)).toBeInTheDocument();
    expect(screen.getByText(/spoof@theengine.com/i)).toBeInTheDocument();
  });

  it('injects robots noindex, nofollow meta tag on mount and removes it on unmount', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      loading: false
    });

    const { unmount } = render(
      <MemoryRouter>
        <AdminDashboard onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    const robotsMeta = document.querySelector('meta[name="robots"]');
    expect(robotsMeta).not.toBeNull();
    expect(robotsMeta.getAttribute('content')).toBe('noindex, nofollow');

    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('preserves and restores a pre-existing robots meta tag on unmount', () => {
    const existing = document.createElement('meta');
    existing.setAttribute('name', 'robots');
    existing.setAttribute('content', 'index, follow');
    document.head.appendChild(existing);

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      loading: false
    });

    const { unmount } = render(
      <MemoryRouter>
        <AdminDashboard onOpenAuth={vi.fn()} />
      </MemoryRouter>
    );

    expect(existing.getAttribute('content')).toBe('noindex, nofollow');

    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBe(existing);
    expect(existing.getAttribute('content')).toBe('index, follow');
  });
});
