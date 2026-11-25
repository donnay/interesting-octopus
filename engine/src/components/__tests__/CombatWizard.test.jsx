import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CombatWizard from '../CombatWizard';

describe('CombatWizard UI (shared mcp-combat engine)', () => {
  it('renders Carakuss Dawn Ambush preset and computes canonical Step 4 math in Proc 3', () => {
    render(<CombatWizard />);

    expect(screen.getAllByText(/Carakuss Dawn Ambush/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Vaughn/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Nixole/).length).toBeGreaterThan(0);

    // Switch to Procedure 3: Hardcore Sim and open Step 4
    fireEvent.click(screen.getByText('Proc 3: Hardcore Sim'));
    fireEvent.click(screen.getByText('4. Percent to Hit'));

    expect(screen.getByText('63%')).toBeInTheDocument();
  });
});
