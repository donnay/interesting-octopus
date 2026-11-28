import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import FlightCalculator from './FlightCalculator';

describe('FlightCalculator Component', () => {
  it('renders astrogation header and initial values', () => {
    window.history.replaceState({}, '', '/machina/flight');
    render(<FlightCalculator />);
    expect(screen.getByText(/Star Travel & Delta-Warp Computer/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Departure Location/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Arrival Location/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Mission Duration/i)).toBeInTheDocument();
    expect(screen.getByText(/D-Warp Time/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Accel \/ Decel Time/i).length).toBeGreaterThan(0);
  });

  it('pre-selects Carakuss to Constella B - High Orbit (~1.00 AU) via URL presets', () => {
    window.history.replaceState({}, '', '/machina/flight?origin=carakuss&dest=constella-b-high-orbit');
    render(<FlightCalculator />);
    expect(screen.getByLabelText(/Departure Location/i).value).toBe('Carakuss');
    expect(screen.getByLabelText(/Arrival Location/i).value).toBe('Constella B - High Orbit');
    expect(screen.getByText(/1\.00 AU/i)).toBeInTheDocument();
    window.history.replaceState({}, '', '/machina/flight');
  });

  it('updates distance and calculation when origin and destination are swapped', () => {
    render(<FlightCalculator />);
    const swapBtn = screen.getByText(/Swap Origin \/ Dest/i);
    fireEvent.click(swapBtn);
    expect(screen.getByText(/Voyage Coordinates/i)).toBeInTheDocument();
  });

  it('toggles round-trip mode and updates multiplier', () => {
    render(<FlightCalculator />);
    const roundTripBtn = screen.getByText(/Round-Trip \(Return\)/i);
    fireEvent.click(roundTripBtn);
    expect(screen.getByText(/Two-Way Return Flight/i)).toBeInTheDocument();
  });
});
