import React from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import DiceRoller from './DiceRoller';
import FloatingDiceTray from './FloatingDiceTray';
import { openFloatingDiceTray, recordDiceRoll } from '../services/rollLogService';

describe('DiceRoller & FloatingDiceTray Components', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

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

    const logSection = screen.getByText(/ROLL TELEMETRY LOG/i).closest('div').parentElement;
    expect(logSection).toBeInTheDocument();
    expect(within(logSection).getByText(/1:100sd/)).toBeInTheDocument();
  });

  it('supports custom dice count, sides, roller identity, and Target % pass/fail scoring', () => {
    render(<DiceRoller />);
    const inputs = screen.getAllByRole('spinbutton');
    const countInput = inputs[0];
    const sidesInput = inputs[1];
    const targetInput = inputs[2];

    const rollerInput = screen.getByLabelText(/Rolling As/i);
    const labelInput = screen.getByLabelText(/Check Label/i);
    const rollButton = screen.getByRole('button', { name: /EXECUTE ROLL/i });

    fireEvent.change(rollerInput, { target: { value: 'Lt. Vaughn' } });
    fireEvent.change(labelInput, { target: { value: 'Security Override' } });
    fireEvent.change(countInput, { target: { value: '4' } });
    fireEvent.change(sidesInput, { target: { value: '10' } });
    fireEvent.change(targetInput, { target: { value: '100' } });
    fireEvent.click(rollButton);

    const logSection = screen.getByText(/ROLL TELEMETRY LOG/i).closest('div').parentElement;
    expect(within(logSection).getAllByText(/4:10sd/).length).toBeGreaterThan(0);
    expect(within(logSection).getAllByText(/Lt\. Vaughn/).length).toBeGreaterThan(0);
    expect(within(logSection).getByText(/Security Override/)).toBeInTheDocument();
    expect(within(logSection).getByText(/PASS/)).toBeInTheDocument();
  });

  it('filters unified telemetry log by roller and source', () => {
    recordDiceRoll({
      id: 'r1',
      characterName: 'Vaughn',
      source: 'combat',
      notation: '1:100sd',
      rolls: [19],
      sum: 19,
      label: 'Autolaser Shot',
      target: 64
    });
    recordDiceRoll({
      id: 'r2',
      characterName: 'Nixole',
      source: 'life',
      notation: '1:100sd',
      rolls: [77],
      sum: 77,
      label: 'Xenobiology Check',
      target: 55
    });

    render(<DiceRoller />);
    const rollerSelect = screen.getByLabelText(/Filter by Roller/i);
    fireEvent.change(rollerSelect, { target: { value: 'Nixole' } });

    const logSection = screen.getByText(/ROLL TELEMETRY LOG/i).closest('div').parentElement;
    expect(within(logSection).getByText(/Xenobiology Check/)).toBeInTheDocument();
    expect(within(logSection).queryByText(/Autolaser Shot/)).not.toBeInTheDocument();
  });

  it('opens FloatingDiceTray non-modally, supports keyboard arrow repositioning, minimize pill, and Escape dismiss', () => {
    render(<FloatingDiceTray />);
    const dialog = screen.getByTestId('floating-dice-tray-dialog');
    expect(dialog).not.toHaveAttribute('open');

    act(() => {
      openFloatingDiceTray();
    });
    expect(dialog).toHaveAttribute('open');

    // Keyboard movement on dedicated drag handle button
    const handle = screen.getByRole('button', {
      name: /Dice Roll tray handle\. Use arrow keys to move\./i
    });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });

    // Minimize to corner pill
    const minBtn = screen.getByRole('button', { name: /Minimize Dice Roll tray/i });
    fireEvent.click(minBtn);
    expect(screen.getByTestId('dice-tray-minimized-pill')).toBeInTheDocument();

    // Expand back and dismiss with Escape
    fireEvent.click(screen.getByTitle(/Expand Dice Roll Tray/i));
    expect(dialog).toHaveAttribute('open');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(dialog).not.toHaveAttribute('open');
  });
});
