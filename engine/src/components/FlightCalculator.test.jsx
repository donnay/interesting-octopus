import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import FlightCalculator from './FlightCalculator';

describe('FlightCalculator Component', () => {
  it('renders rebalanced Sol -> Alpha Centauri baseline (~8.66 hrs, nominal core, 55-star catalog)', () => {
    window.history.replaceState({}, '', '/machina/flight');
    render(<FlightCalculator />);
    expect(screen.getByText(/Star Travel & Delta-Warp Computer/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Departure Location/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Arrival Location/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Mission Duration/i)).toBeInTheDocument();
    expect(screen.getByText(/D-Warp Time/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Accel \/ Decel Time/i).length).toBeGreaterThan(0);
    // Rebalanced duration: ~8.66 hours (not 222 days!) and NO supercritical crunch alert on standard drive
    expect(screen.getByText(/8\.66 Total Hours/i)).toBeInTheDocument();
    expect(screen.queryByText(/Supercritical Core Warning/i)).not.toBeInTheDocument();
  });

  it('pre-selects Carakuss to Constella B - High Orbit (~1.00 AU) via URL presets', () => {
    window.history.replaceState({}, '', '/machina/flight?origin=carakuss&dest=constella-b-high-orbit');
    render(<FlightCalculator />);
    expect(screen.getByLabelText(/Departure Location/i).value).toBe('Carakuss');
    expect(screen.getByLabelText(/Arrival Location/i).value).toBe('Constella B - High Orbit');
    expect(screen.getAllByText(/1\.00 AU/i).length).toBeGreaterThan(0);
    window.history.replaceState({}, '', '/machina/flight');
  });

  it('supports filtering the 55-system Star Catalog and rolling a Table #2.1 Astrogation check', () => {
    window.history.replaceState({}, '', '/machina/flight');
    render(<FlightCalculator />);

    const searchInput = screen.getByLabelText(/Search Star, Planet, Species, or Sector Code/i);
    fireEvent.change(searchInput, { target: { value: 'Awmonee' } });
    const catalogRegion = screen.getByRole('region', { name: /Searchable 55-System Star Catalog/i });
    expect(within(catalogRegion).getByText(/Tau Ceti \(Rilla And Candidate\)/i)).toBeInTheDocument();
    expect(within(catalogRegion).getAllByRole('row')).toHaveLength(2); // header + 1 matched row

    const rollBtn = screen.getByRole('button', { name: /Roll 1:100sd Plot/i });
    fireEvent.click(rollBtn);
    expect(screen.getByText(/Rolled 1:100sd =/i)).toBeInTheDocument();
  });

  it('updates distance and calculation when origin and destination are swapped or round-trip toggled', () => {
    render(<FlightCalculator />);
    const swapBtn = screen.getByText(/Swap Origin \/ Dest/i);
    fireEvent.click(swapBtn);
    expect(screen.getByText(/Voyage Coordinates/i)).toBeInTheDocument();

    const roundTripBtn = screen.getByText(/Round-Trip \(Return\)/i);
    fireEvent.click(roundTripBtn);
    expect(screen.getByText(/Two-Way Return Flight/i)).toBeInTheDocument();
  });
});
