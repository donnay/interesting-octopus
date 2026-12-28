import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import GenesisShop from '../GenesisShop';
import {
  SHOPPING_ITEMS,
  SHOPPING_TABLES,
  AVAILABILITY_CODES,
  TRAVEL_CLASS_MULTIPLIERS,
  calcSupplyDemandMultiplier,
  calcTransitEstimate,
  convertDitsToCurrency,
  isItemAvailableInMarket,
  summarizeInventory,
  syncInventoryToNotes
} from '../../data/shoppingCatalog';
import { inferDefaultLoadout, STARTER_TEAMS } from '../../data/adventuresCatalog';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null })
}));

vi.mock('../../services/characterService', () => ({
  getCharacters: vi.fn().mockResolvedValue([]),
  updateCharacterShopping: vi.fn().mockResolvedValue(true)
}));

describe('Canonical Genesis Shopping Catalog & Economics Data', () => {
  it('extracts 500+ items across Tables #10.1–#10.23 and resolves comma continuations', () => {
    expect(SHOPPING_ITEMS.length).toBeGreaterThan(500);
    expect(SHOPPING_TABLES.length).toBeGreaterThanOrEqual(23);
    expect(AVAILABILITY_CODES.map((c) => c.code)).toEqual(['A', 'B', 'C', 'D', 'E', 'R', 'X']);
    expect(TRAVEL_CLASS_MULTIPLIERS.length).toBe(5);

    const names = new Set(SHOPPING_ITEMS.map((i) => i.name));
    expect(names.has('AMC, medium')).toBe(true);
    expect(names.has('Batt Recharge Services, B')).toBe(true);
    expect(names.has('Orbital Ferry, on-world')).toBe(true);
  });

  it('computes canonical currency conversions, supply/demand Eq. 2a/2b, and transit estimates', () => {
    expect(convertDitsToCurrency(9, 'BOLB')).toBeCloseTo(1, 5);
    expect(convertDitsToCurrency(40, 'FLC')).toBeCloseTo(1, 5);
    expect(convertDitsToCurrency(1, 'RUPEE')).toBeCloseTo(3, 5);

    // Eq. (2a): A.S. <= N.D. -> 1 + ((100 - 60) / 100) * 0.5 = 1.2
    expect(
      calcSupplyDemandMultiplier({
        mode: 'canonical_formula',
        netDemand: 100,
        actualSupply: 60,
        priceWindow: 0.5
      })
    ).toBeCloseTo(1.2, 3);

    // Eq. (2b): A.S. > N.D. -> 1 - ((200 - 100) / 200) * 0.4 = 0.8
    expect(
      calcSupplyDemandMultiplier({
        mode: 'canonical_formula',
        netDemand: 100,
        actualSupply: 200,
        priceWindow: 0.4
      })
    ).toBeCloseTo(0.8, 3);

    // Interstellar major route: 0.15 * 100kg * 4pc * 2x (High Class) = 120 Dits
    const transit = calcTransitEstimate({
      transitType: 'intergalactic_major',
      totalMassKg: 100,
      distance: 4,
      travelClass: 'high-class'
    });
    expect(transit.costDits).toBe(120);
  });

  it('enforces Table #10.25 Availability Code market gating', () => {
    expect(isItemAvailableInMarket('A', 'A')).toBe(true);
    expect(isItemAvailableInMarket('D', 'B')).toBe(false);
    expect(isItemAvailableInMarket('R', 'E', { includeRare: false })).toBe(false);
    expect(isItemAvailableInMarket('R', 'E', { includeRare: true })).toBe(true);
    expect(isItemAvailableInMarket('X', 'E', { includeBlackMarket: false })).toBe(false);
    expect(isItemAvailableInMarket('X', 'E', { includeBlackMarket: true })).toBe(true);
  });

  it('summarizes inventory mass and syncs manifest notes cleanly without overwriting prose', () => {
    const sampleInv = [
      {
        id: '10-10-autolaser',
        tableId: '10.10',
        name: 'Autolaser',
        mode: 'buy',
        unitCostDits: 200,
        massKg: 1.5,
        isPersonalGear: true,
        combatWeaponId: 'autolaser',
        quantity: 1
      },
      {
        id: '10-16-apc',
        tableId: '10.16',
        name: 'APC',
        mode: 'buy',
        unitCostDits: 4600,
        massKg: 0,
        isPersonalGear: false,
        quantity: 1
      }
    ];
    const summary = summarizeInventory(sampleInv);
    expect(summary.totalItems).toBe(2);
    expect(summary.carriedMassKg).toBe(1.5);
    expect(summary.weaponItems).toHaveLength(1);
    expect(summary.vehicleItems).toHaveLength(1);

    const synced = syncInventoryToNotes({ equipmentNotes: 'Custom compass' }, sampleInv);
    expect(synced.equipmentNotes).toContain('Custom compass');
    expect(synced.weaponsNotes).toContain('Autolaser ×1');
    expect(synced.vehiclesNotes).toContain('APC ×1');
  });
});

describe('GenesisShop UI Component (/machina/shop)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('searches, sorts, filters by market tier, purchases gear, updates Dit-Disk & loadout, and sells back', async () => {
    render(
      <MemoryRouter initialEntries={['/shop']}>
        <Routes>
          <Route path="/shop" element={<GenesisShop onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /FOUNDATION OUTFITTER & EXCHANGE/i })
    ).toBeInTheDocument();

    // Starter operative Nixole starts with 820 Đ
    expect(screen.getAllByText(/820 Đ/).length).toBeGreaterThan(0);

    // Search for Autolaser
    const searchInput = screen.getByLabelText(/Search Equipment, Weapons, Vehicles & Services/i);
    fireEvent.change(searchInput, { target: { value: 'Autolaser' } });

    const addAutolaserBtn = screen.getByRole('button', { name: /^Add Autolaser to cart$/i });
    fireEvent.click(addAutolaserBtn);

    // Sort Cost header toggles aria-sort
    const costHeaderBtn = screen.getByRole('button', { name: /^Cost$/i });
    const costTh = costHeaderBtn.closest('th');
    expect(costTh).not.toHaveAttribute('aria-sort');
    fireEvent.click(costHeaderBtn);
    expect(costTh).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(costHeaderBtn);
    expect(costTh).toHaveAttribute('aria-sort', 'descending');

    // Verify Cart count & Authorize Requisition
    expect(screen.getByText(/REQUISITION CART \(1\)/i)).toBeInTheDocument();
    const checkoutBtn = screen.getByRole('button', { name: /AUTHORIZE REQUISITION/i });
    fireEvent.click(checkoutBtn);

    // Locker should now contain 1 item and wealth should be reduced below 820 Đ
    expect(await screen.findByText(/OPERATIVE LOCKER \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Requisition authorized for Nixole/i)).toBeInTheDocument();

    // Verify inferDefaultLoadout picks up purchased weapon from starter ledger
    const savedLedger = JSON.parse(
      window.localStorage.getItem(`genesis_shop_ledger_${STARTER_TEAMS[0].members[0].id}`)
    );
    expect(savedLedger.vitals.wealth).toBeLessThan(820);
    expect(savedLedger.vitals.inventory).toHaveLength(1);
    const loadout = inferDefaultLoadout({ ...STARTER_TEAMS[0].members[0], vitals: savedLedger.vitals });
    expect(loadout.weaponId).toBe('autolaser');

    // Return / Sell item back (100% refund by default -> restores 820 Đ)
    const sellBtn = screen.getByRole('button', { name: /^Sell$/i });
    fireEvent.click(sellBtn);
    expect(await screen.findByText(/OPERATIVE LOCKER \(0\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/820 Đ/).length).toBeGreaterThan(0);
  });

  it('renders Canon-first equipment illustration thumbnail and toggles between 1988 Canon and Year 2239 Plate', () => {
    render(
      <MemoryRouter initialEntries={['/shop']}>
        <Routes>
          <Route path="/shop" element={<GenesisShop onSelectCharacter={vi.fn()} onOpenAuth={vi.fn()} />} />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText(/Search Equipment, Weapons, Vehicles & Services/i);
    fireEvent.change(searchInput, { target: { value: 'Fusion / Plaser' } });

    const thumbBtn = screen.getByRole('button', { name: /Inspect Fusion \/ Plaser illustration/i });
    expect(thumbBtn).toBeInTheDocument();

    fireEvent.click(thumbBtn);
    const dialog = screen.getByRole('dialog', { name: /Fusion \/ Plaser illustration/i });
    expect(dialog).toBeInTheDocument();

    // Defaults to 1988 Canon, toggles to Year 2239 Plate
    const plateTab = screen.getByRole('tab', { name: /Year 2239 Plate/i });
    fireEvent.click(plateTab);
    expect(plateTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Close illustration preview/i }));
    expect(screen.queryByRole('dialog', { name: /Fusion \/ Plaser illustration/i })).not.toBeInTheDocument();
  });
});
