import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import CharacterLife from '../CharacterLife';
import {
  ACTIVE_ADVENTURE_CONTEXT_KEY,
  STARTER_TEAMS
} from '../../data/adventuresCatalog';
import {
  calcEncumbranceEfficiency,
  calcPerceivedColdTempC,
  calcPerceivedHeatTempC,
  getCharacterAgeInfo,
  getCharacterMetrics,
  lookupTable2_10Heat,
  lookupTable2_10PlusCold,
  lookupTable2_7GravityMods
} from '../../data/characterLifeEngine';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null })
}));

vi.mock('../../services/teamService', () => ({
  getUserTeams: vi.fn().mockResolvedValue([]),
  getPublicTeams: vi.fn().mockResolvedValue([])
}));

vi.mock('../../services/characterService', () => ({
  getCharacters: vi.fn().mockResolvedValue([]),
  getPublicCharacterById: vi.fn().mockResolvedValue(null),
  getCharacterById: vi.fn().mockResolvedValue(null)
}));

describe('Canonical Character Life Engine (Caudex Regulum Chapter 2)', () => {
  it('reproduces the canonical Bixx Heat Exposure example (33.5°C -> Table #2.10)', () => {
    const bixx = getCharacterMetrics(
      {
        id: 'bixx',
        name: 'Bixx',
        raceKey: 'human',
        attributes: { ps: 50, ag: 50, co: 50, pr: 50 },
        vitals: { age: 25 }
      },
      { armorId: 'none' }
    );

    const heat = calcPerceivedHeatTempC(
      {
        airTempC: 43,
        humidityPct: 71,
        windKmh: 30,
        shade: 'light',
        cooling: 'alcohol',
        clothingMode: 'light_clothing',
        loadKg: 10,
        underStress: false
      },
      bixx
    );
    expect(heat.perceivedTempC).toBe(33.5);

    const t210 = lookupTable2_10Heat(heat.perceivedTempC);
    expect(t210.bracketC).toBe(35);
    expect(t210.movePenaltyPct).toBe(35);
    expect(t210.perPenaltyPct).toBe(30);
    expect(t210.aimPenaltyPct).toBe(25);
    expect(t210.brawlPenaltyPct).toBe(20);
    expect(t210.h2oMultiplier).toBe(1.5);
  });

  it('computes Table #2.9 Encumbrance Efficiency (100% -> 50% -> 25%) and Table #2.7 Gravity', () => {
    const normal = calcEncumbranceEfficiency({ ps: 50, move: 50, loadKg: 20, durationHours: 2 });
    expect(normal.efficiencyPct).toBe(100);

    const heavyLoad = calcEncumbranceEfficiency({ ps: 50, move: 50, loadKg: 35, durationHours: 2 });
    expect(heavyLoad.efficiencyPct).toBe(50);

    const bothExceeded = calcEncumbranceEfficiency({ ps: 50, move: 50, loadKg: 35, durationHours: 6 });
    expect(bothExceeded.efficiencyPct).toBe(25);

    const grav = lookupTable2_7GravityMods(1.5);
    expect(grav.psMod).toBe(-6);
    expect(grav.coMod).toBe(3);
    expect(grav.agMod).toBe(-9);

    const ageInfo = getCharacterAgeInfo({ raceKey: 'eebek', vitals: { age: 44 } });
    expect(ageInfo.bracket).toBe('Adult');
    expect(ageInfo.lifespan).toBe(145);
  });
});

describe('CharacterLife UI Component (/machina/life)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('loads the Team / Characters / Adventure / Scene selected earlier and resolves One, Some, and All rolls with character-specific narration', () => {
    const squad = STARTER_TEAMS[0]; // Andromedian Rose Escort Squad: Nixole (Low Kaa 21), Alann (Human 23), Dr. Jelan (Eebek 44)
    window.sessionStorage.setItem(
      ACTIVE_ADVENTURE_CONTEXT_KEY,
      JSON.stringify({
        team: squad,
        characters: squad.members,
        adventureId: 'carakuss-frontier',
        scenarioId: '',
        sceneId: 'deep-jungle-pursuit',
        procedure: 3
      })
    );

    render(
      <MemoryRouter initialEntries={['/life']}>
        <Routes>
          <Route path="/life" element={<CharacterLife onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />} />
        </Routes>
      </MemoryRouter>
    );

    // Context loaded cleanly from Adventure Setup
    expect(
      screen.getByRole('heading', { level: 1, name: /Character Life/i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Carakuss Frontier/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Deep Carakuss Canopy Extraction/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nixole').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Alann').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Dr. Jelan').length).toBeGreaterThan(0);

    // 1. Roll All characters on Heat Exposure (scene default for Deep Jungle Pursuit)
    fireEvent.click(screen.getByRole('button', { name: /Roll Life Event/i }));
    expect(screen.getByText(/GM & PLAYER READOUT/i)).toBeInTheDocument();
    expect(screen.getByText(/Session Character Life Log \(3\)/i)).toBeInTheDocument();
    // Narration includes each character's specific race, age, and traits
    expect(screen.getAllByText(/Low Kaa/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Eebek/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/44-year-old/i).length).toBeGreaterThan(0);

    // 2. Switch to "One" mode and choose Encumbered Walk with Manual Dice Roll
    fireEvent.click(screen.getByLabelText(/One/i));
    fireEvent.change(screen.getByLabelText(/Character Life Event Type/i), {
      target: { value: 'encumbered_walk' }
    });
    fireEvent.click(screen.getByLabelText(/Enter Manual Tabletop Rolls/i));

    const manualInput = screen.getByLabelText(/Nixole Roll \(1–100\)/i);
    fireEvent.change(manualInput, { target: { value: '22' } });
    fireEvent.click(screen.getByRole('button', { name: /Roll Life Event/i }));

    expect(screen.getByText(/Roll 1:100sd =/i)).toBeInTheDocument();
    expect(screen.getByText(/Session Character Life Log \(4\)/i)).toBeInTheDocument();

    // 3. Switch to "Some" mode and deselect 1 of 3 characters -> rolls only 2
    fireEvent.click(screen.getByLabelText(/Some/i));
    const alannCheckbox = screen.getByLabelText(/^Alann$/i);
    fireEvent.click(alannCheckbox); // uncheck Alann -> Nixole + Dr. Jelan remain
    const nixoleRoll = screen.getByLabelText(/Nixole Roll \(1–100\)/i);
    const jelanRoll = screen.getByLabelText(/Dr\. Jelan Roll \(1–100\)/i);
    fireEvent.change(nixoleRoll, { target: { value: '18' } });
    fireEvent.change(jelanRoll, { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: /Roll Life Event/i }));

    expect(screen.getByText(/Session Character Life Log \(6\)/i)).toBeInTheDocument();
  });

  it('reproduces Regulum+ Table #2.10+ Cold Exposure parity and marks cold_exposure with the REGULUM+ badge in UI', () => {
    const squad = STARTER_TEAMS[0];
    const sednaOperative = getCharacterMetrics(
      {
        id: 'sedna-human',
        name: 'Scout',
        raceKey: 'human',
        attributes: { ps: 50, ag: 50, co: 50, pr: 50 },
        vitals: { age: 25 }
      },
      { armorId: 'none' }
    );
    const cold = calcPerceivedColdTempC(
      { airTempC: -32, windKmh: 35, clothingMode: 'heavy_cold_clothing', shelter: 'none' },
      sednaOperative
    );
    expect(cold.perceivedTempC).toBe(-33);
    const t210Cold = lookupTable2_10PlusCold(cold.perceivedTempC);
    expect(t210Cold.bracketC).toBe(-35);
    expect(t210Cold.agAimPenaltyPct).toBe(35);
    expect(t210Cold.movePenaltyPct).toBe(30);

    window.sessionStorage.setItem(
      ACTIVE_ADVENTURE_CONTEXT_KEY,
      JSON.stringify({
        team: squad,
        characters: squad.members,
        adventureId: 'carakuss-frontier',
        scenarioId: '',
        sceneId: 'sedna-perimeter',
        procedure: 2
      })
    );

    render(
      <MemoryRouter initialEntries={['/life']}>
        <Routes>
          <Route path="/life" element={<CharacterLife onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/REGULUM\+ · EXPANDED RULE/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Cold Attire \/ Gear/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Roll Life Event/i }));
    expect(screen.getAllByText(/Table #2\.10\+ row/i).length).toBeGreaterThan(0);
  });
});
