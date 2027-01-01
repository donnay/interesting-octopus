import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VehicleTravelCalculator, {
  calculateTravelTime,
  convertDistanceToKm,
  formatDuration
} from './VehicleTravelCalculator';

describe('VehicleTravelCalculator', () => {
  it('computes accurate travel time and Batt swaps for canonical vehicles', () => {
    const res = calculateTravelTime({ distanceKm: 660, speedKmh: 660, batteryHours: 48 });
    expect(res.totalHours).toBeCloseTo(1, 5);
    expect(formatDuration(res)).toBe('1h');
    expect(res.battsRequired).toBe(1);
    expect(res.battSwaps).toBe(0);

    const longTrip = calculateTravelTime({ distanceKm: 2000, speedKmh: 80, batteryHours: 18 });
    expect(longTrip.totalHours).toBeCloseTo(25, 5);
    expect(formatDuration(longTrip)).toBe('1d 1h');
    expect(longTrip.battsRequired).toBe(2);
    expect(longTrip.battSwaps).toBe(1);
  });

  it('converts miles and nautical miles to km accurately', () => {
    expect(convertDistanceToKm(100, 'km')).toBe(100);
    expect(convertDistanceToKm(100, 'mi')).toBeCloseTo(160.9344, 3);
    expect(convertDistanceToKm(100, 'nm')).toBeCloseTo(185.2, 3);
  });

  it('switches vehicles, speed modes, and distance interactively', () => {
    render(
      <MemoryRouter>
        <VehicleTravelCalculator />
      </MemoryRouter>
    );

    // Default Hover Bike (660 km/h avg) over 500 km -> 45m 27s
    expect(screen.getByTestId('travel-time-output').textContent).toBe('45m 27s');

    // Switch to STAN Truck (200 km/h avg / 250 km/h max)
    fireEvent.change(screen.getByLabelText(/Select Vehicle/i), { target: { value: 'stan-truck' } });
    expect(screen.getByTestId('travel-time-output').textContent).toBe('2h 30m');

    // Switch to Max Speed (250 km/h) -> 2h
    fireEvent.click(screen.getByTestId('speed-mode-max'));
    expect(screen.getByTestId('travel-time-output').textContent).toBe('2h');

    // Change distance to 1000 km -> 4h
    fireEvent.change(screen.getByLabelText(/Trip Distance/i), { target: { value: '1000' } });
    expect(screen.getByTestId('travel-time-output').textContent).toBe('4h');
  });
});
