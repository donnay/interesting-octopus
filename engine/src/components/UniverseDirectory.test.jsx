import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import UniverseDirectory from './UniverseDirectory';
import * as characterService from '../services/characterService';

describe('UniverseDirectory Component', () => {
  const mockUniverseCharacters = [
    {
      id: 'char-1',
      name: 'Vaughn Marie Pendleton',
      race: 'Human',
      raceKey: 'human',
      occupation: 'Explorer (Scout)',
      attributes: { ps: 55, ag: 55, co: 55, pr: 55, ws: 55, it: 55, mc: 55, in: 55 }
    },
    {
      id: 'char-2',
      name: 'Kragor Storm',
      race: 'Krane',
      raceKey: 'krane',
      occupation: 'Bounty Hunter / Assassin',
      attributes: { ps: 240, ag: 25, co: 110, pr: 35, ws: 50, it: 50, mc: 50, in: 50 }
    }
  ];

  beforeEach(() => {
    vi.spyOn(characterService, 'getUniverseCharacters').mockResolvedValue(mockUniverseCharacters);
  });

  it('loads and renders characters from the Universe Directory', async () => {
    render(<UniverseDirectory onSelectCharacter={vi.fn()} />);

    expect(screen.getByText(/THE UNIVERSE/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Vaughn Marie Pendleton/i)).toBeInTheDocument();
      expect(screen.getByText(/Kragor Storm/i)).toBeInTheDocument();
    });
  });

  it('filters characters based on search input', async () => {
    render(<UniverseDirectory onSelectCharacter={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Vaughn Marie Pendleton/i)).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search by name, species, occupation/i);
    fireEvent.change(searchInput, { target: { value: 'Kragor' } });

    expect(screen.getByText(/Kragor Storm/i)).toBeInTheDocument();
    expect(screen.queryByText(/Vaughn Marie Pendleton/i)).not.toBeInTheDocument();
  });
});
