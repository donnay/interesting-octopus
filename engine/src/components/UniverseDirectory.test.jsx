import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import UniverseDirectory from './UniverseDirectory';
import * as characterService from '../services/characterService';

describe('UniverseDirectory Component', () => {
  const mockUniverseCharacters = [
    {
      id: 'vaughn-marie-pendleton',
      name: 'Vaughn Marie Pendleton',
      aliases: ['Vaughn Pendelton'],
      isCanonical: true,
      race: 'Human',
      raceKey: 'human',
      occupation: 'Mercenary / Frontier Icon',
      storyAppearances: [
        { title: 'The Rising Sun', url: '/universum/risingsun/index.html', section: 'Caudex Universum' }
      ],
      attributes: { ps: 58, ag: 50, co: 60, pr: 53, ws: 64, it: 66, mc: 85, in: 69 }
    },
    {
      id: 'char-2',
      name: 'Kragor Storm',
      isCanonical: false,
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
      expect(screen.getByText(/CANON LORE/i)).toBeInTheDocument();
    });
  });

  it('filters characters based on search input, aliases, and archive origin', async () => {
    render(<UniverseDirectory onSelectCharacter={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Vaughn Marie Pendleton/i)).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search by name, species, occupation/i);
    fireEvent.change(searchInput, { target: { value: 'Kragor' } });

    expect(screen.getByText(/Kragor Storm/i)).toBeInTheDocument();
    expect(screen.queryByText(/Vaughn Marie Pendleton/i)).not.toBeInTheDocument();

    // Alias lookup ("Vaughn Pendelton") matches canonical Vaughn Marie Pendleton
    fireEvent.change(searchInput, { target: { value: 'Pendelton' } });
    expect(screen.getByText(/Vaughn Marie Pendleton/i)).toBeInTheDocument();
    expect(screen.queryByText(/Kragor Storm/i)).not.toBeInTheDocument();

    window.gtag = vi.fn();
    fireEvent.change(searchInput, { target: { value: '' } });
    const originSelect = screen.getByLabelText(/Filter by Archive Origin/i);
    fireEvent.change(originSelect, { target: { value: 'CANONICAL' } });
    expect(screen.getByText(/Vaughn Marie Pendleton/i)).toBeInTheDocument();
    expect(screen.queryByText(/Kragor Storm/i)).not.toBeInTheDocument();
    expect(window.gtag).toHaveBeenCalledWith('event', 'universe_filter', {
      engine_module: 'universe',
      filter_type: 'origin',
      filter_value: 'CANONICAL'
    });
  });
});
