import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { hydrateCharacter } from '../../data/chargenRules';
import { inferDefaultAiDoctrine, normalizeControlMode } from '../../data/aipcDoctrines';
import { STARTER_TEAMS, buildAdventureEncounterPayload, ADVENTURES_CATALOG } from '../../data/adventuresCatalog';
import UniverseDirectory from '../UniverseDirectory';
import TeamsDirectory from '../TeamsDirectory';
import CombatWizard from '../CombatWizard';
import * as characterService from '../../services/characterService';
import * as teamService from '../../services/teamService';

const MOCK_AUTH_USER = { uid: 'owner-uid-1', email: 'kevin@theengine.com', displayName: 'Kevin', emailVerified: true };

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: MOCK_AUTH_USER
  })
}));

describe('aiPC (AI Game Master Squad Companion) Workflow', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('normalizes controlMode and infers canonical Tactical Doctrines from occupation', () => {
    expect(normalizeControlMode('aiPC')).toBe('aiPC');
    expect(normalizeControlMode('aipc')).toBe('aiPC');
    expect(normalizeControlMode(undefined)).toBe('pc');

    expect(inferDefaultAiDoctrine('Specialist (Medic)')).toBe('medic_support');
    expect(inferDefaultAiDoctrine('Explorer (Scout)')).toBe('cautious_recon');
    expect(inferDefaultAiDoctrine('Mercenary')).toBe('vanguard');
    expect(inferDefaultAiDoctrine('P.S.F. Security Officer')).toBe('bodyguard');

    const hydrated = hydrateCharacter({
      id: 'test-aipc-1',
      name: 'Dr. Jelan',
      sex: 'Other',
      raceKey: 'eebek',
      controlMode: 'aiPC',
      vitals: { occupationName: 'Specialist (Medic)', wealth: 500 },
      attributes: { ps: 68, ag: 38, co: 280, pr: 40, ws: 62, it: 60, mc: 58, in: 60 }
    });

    expect(hydrated.controlMode).toBe('aiPC');
    expect(hydrated.aiDoctrine).toBe('medic_support');
  });

  it('persists aiPC config inside vitals for Firestore rules compatibility and lifts on read', () => {
    const sanitized = characterService.sanitizeCharacterForFirestore({
      name: 'Vanguard Krrk',
      sex: 'Male',
      raceKey: 'krane',
      controlMode: 'aiPC',
      aiDoctrine: 'vanguard',
      aiPersona: 'Hold the front bulkhead at all costs.',
      vitals: { occupationName: 'Mercenary', wealth: 320 },
      attributes: { ps: 85, ag: 60, co: 75, pr: 40, ws: 55, it: 45, mc: 50, in: 55 }
    });

    expect(sanitized.controlMode).toBeUndefined();
    expect(sanitized.aiDoctrine).toBeUndefined();
    expect(sanitized.aiPersona).toBeUndefined();
    expect(sanitized.vitals.controlMode).toBe('aiPC');
    expect(sanitized.vitals.aiDoctrine).toBe('vanguard');
    expect(sanitized.vitals.aiPersona).toBe('Hold the front bulkhead at all costs.');

    const lifted = characterService.mergeWithLocalShopState({ id: 'vanguard-1', ...sanitized });
    expect(lifted.controlMode).toBe('aiPC');
    expect(lifted.aiDoctrine).toBe('vanguard');
    expect(lifted.aiPersona).toBe('Hold the front bulkhead at all costs.');

    const rehydrated = hydrateCharacter({ id: 'vanguard-1', ...sanitized });
    expect(rehydrated.controlMode).toBe('aiPC');
    expect(rehydrated.aiDoctrine).toBe('vanguard');
    expect(rehydrated.aiPersona).toBe('Hold the front bulkhead at all costs.');
  });

  it('configures Canonical Starter Squads as 1 lead PC + companion aiPCs and exports MCP controlMode', () => {
    const roseTeam = STARTER_TEAMS.find((t) => t.id === 'starter-rose-escort');
    expect(roseTeam).toBeDefined();
    expect(roseTeam.members[0].controlMode).toBe('pc');
    expect(roseTeam.members[1].controlMode).toBe('aiPC');
    expect(roseTeam.members[2].controlMode).toBe('aiPC');

    const payload = buildAdventureEncounterPayload({
      team: roseTeam,
      characters: roseTeam.members,
      adventure: ADVENTURES_CATALOG[0],
      scene: ADVENTURES_CATALOG[0].scenes[0],
      procedure: 2
    });

    const partyMcp = payload.mcpCreateArgs.combatants.filter((c) => c.faction === 'party');
    expect(partyMcp.find((c) => c.name === 'Nixole')?.controlMode).toBe('pc');
    expect(partyMcp.find((c) => c.name === 'Alann')?.controlMode).toBe('aiPC');
    expect(partyMcp.find((c) => c.name === 'Dr. Jelan')?.aiDoctrine).toBe('medic_support');
  });

  it('filters Personalities directory by aiPC Companions Only', async () => {
    vi.spyOn(characterService, 'getUniverseCharacters').mockResolvedValue([
      {
        id: 'pc-1',
        name: 'Human Solo Hero',
        raceKey: 'human',
        sex: 'Female',
        controlMode: 'pc',
        vitals: { occupationName: 'Spacer' },
        attributes: { ps: 50, ag: 50, co: 50, pr: 50, ws: 50, it: 50, mc: 50, in: 50 }
      },
      {
        id: 'aipc-1',
        name: 'Shurru Medic Bot-Companion',
        raceKey: 'eebek',
        sex: 'Female',
        controlMode: 'aiPC',
        aiDoctrine: 'medic_support',
        vitals: { occupationName: 'Specialist (Medic)' },
        attributes: { ps: 70, ag: 35, co: 275, pr: 30, ws: 60, it: 70, mc: 70, in: 55 }
      }
    ]);

    render(<UniverseDirectory onSelectCharacter={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Human Solo Hero')).toBeInTheDocument();
      expect(screen.getByText('Shurru Medic Bot-Companion')).toBeInTheDocument();
    });

    const modeSelect = screen.getByLabelText(/Filter by Operative Control Mode/i);
    fireEvent.change(modeSelect, { target: { value: 'aiPC' } });

    expect(screen.getByText('Shurru Medic Bot-Companion')).toBeInTheDocument();
    expect(screen.queryByText('Human Solo Hero')).not.toBeInTheDocument();
  });

  it('renders and executes guided 1-click aiPC Turn in Combat Wizard', async () => {
    const roseTeam = STARTER_TEAMS[0];
    const payload = buildAdventureEncounterPayload({
      team: roseTeam,
      characters: roseTeam.members,
      adventure: ADVENTURES_CATALOG[0],
      scene: ADVENTURES_CATALOG[0].scenes[0],
      procedure: 2
    });
    // Set Alann (aiPC vanguard) as initial active attacker at Step 3
    payload.encounterState.step = 3;
    payload.defaultAttackerId = 'starter-alann';
    window.sessionStorage.setItem('caudex_adventure_handoff', JSON.stringify(payload));

    render(
      <MemoryRouter initialEntries={['/combat?from=adventure']}>
        <CombatWizard />
      </MemoryRouter>
    );

    // Select Step 3 and verify Execute aiPC Turn button appears for Alann
    const step3Btn = screen.getByRole('button', { name: /3\. Action/i });
    fireEvent.click(step3Btn);

    const execBtn = await screen.findByRole('button', { name: /Execute aiPC Turn/i });
    expect(execBtn).toBeInTheDocument();

    fireEvent.click(execBtn);

    // Executing aiPC turn logs an [aiPC] combat entry
    await waitFor(() => {
      expect(screen.getAllByText(/\[aiPC\]/i).length).toBeGreaterThan(0);
    });
  });

  it('assigns both PC and aiPC Vault operatives via Confirm Assignment in ASSIGN OR RECRUIT SQUAD OPERATIVE modal', async () => {
    const mockTeam = {
      id: 'team-pirates-1',
      name: 'Orion Pirates',
      ownerId: 'owner-uid-1',
      ownerEmail: 'kevin@theengine.com',
      isPublic: true,
      members: [],
      memberIds: [],
      userIds: ['owner-uid-1']
    };

    vi.spyOn(teamService, 'getPublicTeams').mockResolvedValue([mockTeam]);
    vi.spyOn(teamService, 'getTeamById').mockResolvedValue(mockTeam);
    vi.spyOn(characterService, 'getUniverseCharacters').mockResolvedValue([]);
    // Include numeric ID character to verify string-coerced <select> option matching
    vi.spyOn(characterService, 'getCharacters').mockResolvedValue([
      {
        id: 1742999111,
        name: 'Numeric ID PC Operative',
        raceKey: 'human',
        sex: 'Male',
        vitals: { occupationName: 'Pirate', controlMode: 'pc' },
        attributes: { ps: 60, ag: 60, co: 60, pr: 50, ws: 50, it: 50, mc: 50, in: 55 }
      },
      {
        id: 'char-aipc-99',
        name: 'Klaar Vanguard Companion',
        raceKey: 'krane',
        sex: 'Male',
        vitals: { occupationName: 'Mercenary', controlMode: 'aiPC', aiDoctrine: 'vanguard' },
        attributes: { ps: 80, ag: 65, co: 75, pr: 45, ws: 55, it: 45, mc: 55, in: 60 }
      }
    ]);

    const addSpy = vi.spyOn(teamService, 'addCharacterToTeam').mockImplementation(async (_tid, _user, char, opts) => [
      ...(mockTeam.members || []),
      {
        characterId: String(char.id),
        userId: 'owner-uid-1',
        name: char.name,
        raceKey: char.raceKey,
        occupationName: char.vitals?.occupationName || 'Operative',
        controlMode: opts.controlMode,
        aiDoctrine: opts.aiDoctrine,
        isRecruitedAiPc: false
      }
    ]);

    render(<TeamsDirectory initialTeamId="team-pirates-1" />);

    const addBtn = await screen.findByRole('button', { name: /Add My Character/i });
    fireEvent.click(addBtn);

    expect(await screen.findByText(/ASSIGN OR RECRUIT SQUAD OPERATIVE/i)).toBeInTheDocument();

    // 1. Select PC character (with numeric id) and Confirm Assignment
    const selectEl = screen.getByLabelText(/Vault Operative/i);
    fireEvent.change(selectEl, { target: { value: '1742999111' } });

    const confirmBtn = screen.getByRole('button', { name: /Confirm Assignment/i });
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledTimes(1);
      expect(addSpy.mock.calls[0][3].controlMode).toBe('pc');
    });

    // 2. Re-open modal, select aiPC character, and Confirm Assignment
    fireEvent.click(await screen.findByRole('button', { name: /Add My Character/i }));
    const selectEl2 = await screen.findByLabelText(/Vault Operative/i);
    fireEvent.change(selectEl2, { target: { value: 'char-aipc-99' } });

    const confirmBtn2 = screen.getByRole('button', { name: /Confirm Assignment/i });
    fireEvent.click(confirmBtn2);

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledTimes(2);
      expect(addSpy.mock.calls[1][3].controlMode).toBe('aiPC');
      expect(addSpy.mock.calls[1][3].aiDoctrine).toBe('vanguard');
    });
  });
});
