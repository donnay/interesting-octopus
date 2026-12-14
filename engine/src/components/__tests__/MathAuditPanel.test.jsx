import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import MathAuditPanel from '../MathAuditPanel';

const SAMPLE_AUDIT = {
  engine: 'theEngine',
  ruleset: 'Caudex Regulum',
  rollSource: 'random',
  rollsUsed: [
    { label: 'To-Hit Roll (Fusion Rifle)', sides: 100, value: 35, source: 'random' },
    { label: 'Random Hit Location (1:100sd)', sides: 100, value: 18, source: 'random' }
  ],
  tablesConsulted: ['Table #3.1 (Base To-Hit)', 'Table #3.3 (Weapon Damage)'],
  modifiers: [
    { label: 'Marksmanship', value: 78 },
    { label: 'Table #3.2 Percent Against', value: '-15%', source: 'Table #3.2' }
  ],
  formulas: ['Net To-Hit = 78% - 15% = 63%', 'To-Hit Check: 1:100sd = 35 vs 63% => HIT (margin 28)'],
  effectiveTarget: 63
};

describe('MathAuditPanel', () => {
  it('renders collapsed by default and expands to display rolls, tables, modifiers, and formulas', () => {
    render(<MathAuditPanel mathAudit={SAMPLE_AUDIT} />);

    const toggle = screen.getByRole('button', { name: /MathAudit/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Deterministic Equations')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Dice Rolls (2)')).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();
    expect(screen.getByText('Table #3.1 (Base To-Hit)')).toBeInTheDocument();
    expect(screen.getByText(/Net To-Hit = 78% - 15% = 63%/)).toBeInTheDocument();
    expect(screen.getByText(/Target: 63/)).toBeInTheDocument();
  });

  it('returns null when mathAudit is missing', () => {
    const { container } = render(<MathAuditPanel mathAudit={null} />);
    expect(container.firstChild).toBeNull();
  });
});
