import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import DiceRoller from './DiceRoller';

describe('DiceRoller Component', () => {
  it('renders Game Master Dice Tray header and controls', () => {
    render(<DiceRoller />);
    expect(screen.getByText(/GAME MASTER DICE TRAY/i)).toBeInTheDocument();
    expect(screen.getByText(/Genesis Dice Sub-Routine/i)).toBeInTheDocument();
    expect(screen.getByText(/1:100sd \(Percentile\)/i)).toBeInTheDocument();
  });

  it('triggers a percentile roll when 1:100sd preset button is clicked', () => {
    render(<DiceRoller />);
    const percentileBtn = screen.getByText(/1:100sd \(Percentile\)/i);
    fireEvent.click(percentileBtn);

    // Roll telemetry log section should appear and contain a 1:100sd entry
    const logSection = screen.getByText(/ROLL TELEMETRY LOG/i).closest('div').parentElement;
    expect(logSection).toBeInTheDocument();
    expect(within(logSection).getByText(/1:100sd/)).toBeInTheDocument();
  });

  it('supports custom dice count and sides input', () => {
    render(<DiceRoller />);
    const inputs = screen.getAllByRole('spinbutton');
    const countInput = inputs[0];
    const sidesInput = inputs[1];
    const rollButton = screen.getByRole('button', { name: /EXECUTE ROLL/i });

    fireEvent.change(countInput, { target: { value: '4' } });
    fireEvent.change(sidesInput, { target: { value: '10' } });
    fireEvent.click(rollButton);

    const logSection = screen.getByText(/ROLL TELEMETRY LOG/i).closest('div').parentElement;
    expect(within(logSection).getByText(/4:10sd/)).toBeInTheDocument();
  });
});
