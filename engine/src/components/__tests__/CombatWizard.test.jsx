import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CombatWizard from '../CombatWizard';
import { ADVENTURE_HANDOFF_STORAGE_KEY } from '../../data/adventuresCatalog';
import { createCustomEncounter } from '../../../../mcp-combat/src/engine/index.ts';

describe('CombatWizard UI (shared mcp-combat engine)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/machina/combat');
  });

  it('renders Carakuss Dawn Ambush preset, backstory link, and computes canonical Step 4 math in Proc 3', () => {
    render(<CombatWizard />);

    expect(screen.getAllByText(/Carakuss Dawn Ambush/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Read Backstory: The Rising Sun/i })).toHaveAttribute(
      'href',
      '/universum/risingsun/index.html'
    );
    expect(screen.getAllByText(/Vaughn/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Nixole/).length).toBeGreaterThan(0);

    // Switch to Procedure 3: Hardcore Sim and open Step 4
    fireEvent.click(screen.getByText('Proc 3: Hardcore Sim'));
    fireEvent.click(screen.getByText('4. Percent to Hit'));

    expect(screen.getByText('63%')).toBeInTheDocument();
  });

  it('prioritizes ?preset=carakuss URL parameter over cached Adventure sessionStorage handoff', () => {
    const customEnc = createCustomEncounter({
      title: 'The Andromedian Rose — Scene 3: The Bar',
      rangeM: 4.5,
      terrainClass: 2,
      inMediaRes: true,
      procedure: 2,
      combatants: [
        { id: 'kira', name: 'Commander Kira', faction: 'party', race: 'Human', weaponId: 'fusionRifle' },
        { id: 'brawler', name: 'Dockside Brawler', faction: 'hostile', race: 'Faborian', weaponId: 'laserSword' }
      ]
    });

    window.sessionStorage.setItem(
      ADVENTURE_HANDOFF_STORAGE_KEY,
      JSON.stringify({
        active: true,
        sceneTitle: 'Scene 3: The Bar — 100,000 Dit Bounty Brawl',
        encounterState: customEnc,
        defaultAttackerId: 'kira',
        defaultTargetId: 'brawler'
      })
    );
    window.history.replaceState({}, '', '/machina/combat?preset=carakuss&procedure=3');

    render(<CombatWizard />);

    expect(screen.getAllByText(/Carakuss Dawn Ambush/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Commander Kira/)).not.toBeInTheDocument();
  });

  it('loads custom Team + Scene handoff from Adventure Setup sessionStorage', () => {
    const customEnc = createCustomEncounter({
      title: 'The Andromedian Rose — Scene 3: The Bar',
      rangeM: 4.5,
      terrainClass: 2,
      inMediaRes: true,
      procedure: 2,
      combatants: [
        { id: 'kira', name: 'Commander Kira', faction: 'party', race: 'Human', weaponId: 'fusionRifle' },
        { id: 'brawler', name: 'Dockside Brawler', faction: 'hostile', race: 'Faborian', weaponId: 'laserSword' }
      ]
    });

    window.sessionStorage.setItem(
      ADVENTURE_HANDOFF_STORAGE_KEY,
      JSON.stringify({
        active: true,
        sceneTitle: 'Scene 3: The Bar — 100,000 Dit Bounty Brawl',
        encounterState: customEnc,
        defaultAttackerId: 'kira',
        defaultTargetId: 'brawler'
      })
    );

    render(<CombatWizard />);

    expect(screen.getAllByText(/The Andromedian Rose — Scene 3: The Bar/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Commander Kira/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Dockside Brawler/).length).toBeGreaterThan(0);
  });
});
