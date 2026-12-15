import React from 'react';
import { describe, expect, it, beforeEach, vi } from 'vitest';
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

  it('copies Reddit Markdown combat recap and tracks combat_log_share', () => {
    window.gtag = vi.fn();
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    render(<CombatWizard />);
    fireEvent.click(screen.getByRole('button', { name: /Reddit MD/i }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const md = writeText.mock.calls[0][0];
    expect(md).toContain('Genesis RPG Combat Recap');
    expect(md).toContain('/machina/combat?preset=carakuss');
    expect(window.gtag).toHaveBeenCalledWith('event', 'combat_log_share', {
      engine_module: 'combat',
      preset: 'carakuss',
      procedure_level: 2,
      rounds_played: 1,
      share_method: 'reddit_markdown'
    });
  });

  it('renders Step 4 MISS outcome and Step 4 Attack MathAudit safely when hitOutcome.weapon is undefined', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.98); // forces rollD100() = 99 (guaranteed MISS)
    try {
      render(<CombatWizard />);

      fireEvent.click(screen.getByText('Proc 3: Hardcore Sim'));
      fireEvent.click(screen.getByText('4. Percent to Hit'));

      const rollBtn = screen.getByRole('button', { name: /Fire \/ Execute Attack/i });
      fireEvent.click(rollBtn);

      expect(screen.getByText('MISSED')).toBeInTheDocument();

      const auditToggle = screen.getByRole('button', { name: /Step 4 Attack MathAudit/i });
      fireEvent.click(auditToggle);

      expect(screen.getByText(/To-Hit \(Fusion Rifle\)/i)).toBeInTheDocument();
      expect(screen.getByText(/1:100sd = 99 vs 63% => MISS/i)).toBeInTheDocument();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('resolves Step 4 HIT -> Step 5 Tissue Damage and renders Step 5 Damage MathAudit', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1); // forces rollD100() = 11 (guaranteed Placed Shot HIT vs 63%)
    try {
      render(<CombatWizard />);

      fireEvent.click(screen.getByText('Proc 3: Hardcore Sim'));
      fireEvent.click(screen.getByText('4. Percent to Hit'));

      fireEvent.click(screen.getByRole('button', { name: /Fire \/ Execute Attack/i }));

      // Proceed to Step 5 and apply tissue damage
      fireEvent.click(screen.getByRole('button', { name: /Step 5: Roll Damage/i }));
      fireEvent.click(screen.getByRole('button', { name: /Apply Tissue Damage/i }));

      const dmgAuditToggle = screen.getByRole('button', { name: /Step 5 Damage MathAudit/i });
      fireEvent.click(dmgAuditToggle);

      expect(screen.getByText(/Table #3\.3 \(Tissue Damage\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Net DP = max\(0,/i)).toBeInTheDocument();
    } finally {
      randomSpy.mockRestore();
    }
  });
});
