import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CurrencyConverter, {
  convertCurrencyAmount,
  computePlanetaryTradePrice,
  formatMetricDits
} from './CurrencyConverter';

describe('CurrencyConverter', () => {
  it('converts canonical Alliance Dits, Bolbs, Free League Coins, and Rupees accurately', () => {
    const fromBolb = convertCurrencyAmount(1, 'bolb');
    expect(fromBolb.totalDits).toBe(9);
    expect(fromBolb.converted.rupee).toBeCloseTo(27, 4);
    expect(fromBolb.converted.league).toBeCloseTo(0.225, 4);

    const fromLeague = convertCurrencyAmount(1, 'league');
    expect(fromLeague.totalDits).toBe(40);
    expect(fromLeague.converted.rupee).toBeCloseTo(120, 4);
    expect(fromLeague.converted.bolb).toBeCloseTo(4.4444, 3);
  });

  it('computes Equations 2a (shortage) and 2b (surplus) deterministically', () => {
    const shortage = computePlanetaryTradePrice({
      basePrice: 500,
      totalDemand: 100,
      residualSupply: 0,
      actualSupply: 60,
      priceWindow: 0.5
    });
    expect(shortage.equation).toBe('2a');
    expect(shortage.unitPrice).toBeCloseTo(600, 4);

    const surplus = computePlanetaryTradePrice({
      basePrice: 500,
      totalDemand: 100,
      residualSupply: 0,
      actualSupply: 200,
      priceWindow: 0.5
    });
    expect(surplus.equation).toBe('2b');
    expect(surplus.unitPrice).toBeCloseTo(375, 4);
  });

  it('formats metric Dit prefixes and renders interactive UI controls', () => {
    expect(formatMetricDits(7376400)).toBe('7.3764 megadits (MĐ)');
    expect(formatMetricDits(2500)).toBe('2.5 kilodits (kĐ)');

    render(
      <MemoryRouter>
        <CurrencyConverter />
      </MemoryRouter>
    );

    expect(screen.getByTestId('currency-value-dit').textContent).toBe('100');
    expect(screen.getByTestId('currency-value-rupee').textContent).toBe('300');

    fireEvent.click(screen.getByRole('button', { name: /10 Bolbs/i }));
    expect(screen.getByTestId('currency-value-dit').textContent).toBe('90');
    expect(screen.getByTestId('currency-value-rupee').textContent).toBe('270');

    fireEvent.click(screen.getByRole('button', { name: /Preferred arm/i }));
    expect(screen.getByTestId('slash-total-dits').textContent).toBe('5,000 Đ');
  });
});
