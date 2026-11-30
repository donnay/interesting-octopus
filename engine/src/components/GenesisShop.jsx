import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCharacters, updateCharacterShopping } from '../services/characterService';
import { hydrateCharacter } from '../data/chargenRules';
import { AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { trackEvent } from '../utils/analytics';
import { useMergedCatalog, registerCanonicalShoppingItems } from '../services/catalogOverlayService';
import {
  ACTIVE_ADVENTURE_CONTEXT_KEY,
  STARTER_TEAMS,
  loadActiveAdventureContext,
  saveActiveAdventureContext
} from '../data/adventuresCatalog';
import { WEAPONS, ARMORS } from '../../../mcp-combat/src/engine/index.ts';
import {
  AVAILABILITY_CODES,
  CONVERSION_MATRIX,
  CURRENCIES,
  MARKET_TIERS,
  SHOPPING_CATEGORY_GROUPS,
  SHOPPING_ITEMS,
  SHOPPING_TABLES,
  TRADE_PRICE_PRESETS,
  TRANSIT_ROUTES,
  TRAVEL_CLASS_MULTIPLIERS,
  calcSupplyDemandMultiplier,
  calcTransitEstimate,
  formatDits,
  formatInCurrency,
  isItemAvailableInMarket,
  summarizeInventory,
  syncInventoryToNotes
} from '../data/shoppingCatalog';

registerCanonicalShoppingItems(SHOPPING_ITEMS);
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Backpack,
  Bot,
  Calculator,
  Check,
  Coins,
  Compass,
  CreditCard,
  Eye,
  Minus,
  Package,
  Plus,
  Rocket,
  Scale,
  Search,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Store,
  Swords,
  Trash2,
  Wand2,
  X
} from 'lucide-react';

export const SHOP_DRAFT_CHAR_KEY = 'genesis_shop_draft_character';
export const SHOP_TARGET_CHAR_KEY = 'genesis_shop_target_char';
const SHOP_LEDGER_PREFIX = 'genesis_shop_ledger_';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function readJsonStorage(storage, key) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJsonStorage(storage, key, val) {
  try {
    storage?.setItem(key, JSON.stringify(val));
  } catch (err) {
    console.warn(`Could not persist ${key}:`, err);
  }
}

function mergeWithLocalLedger(char) {
  if (!char?.id || typeof window === 'undefined') return char;
  const ledger = readJsonStorage(window.localStorage, `${SHOP_LEDGER_PREFIX}${char.id}`);
  if (!ledger) return char;
  // Prefer cloud copy if cloud already has inventory and local ledger is older
  const cloudUpdated = char.updatedAt?.toMillis
    ? char.updatedAt.toMillis()
    : char.updatedAt?.seconds
      ? char.updatedAt.seconds * 1000
      : 0;
  if (cloudUpdated && ledger.updatedAt && cloudUpdated > ledger.updatedAt) {
    return char;
  }
  return {
    ...char,
    vitals: {
      ...(char.vitals || {}),
      ...(ledger.vitals || {})
    },
    equipmentNotes: ledger.equipmentNotes ?? char.equipmentNotes,
    weaponsNotes: ledger.weaponsNotes ?? char.weaponsNotes,
    vehiclesNotes: ledger.vehiclesNotes ?? char.vehiclesNotes,
    notes: ledger.notes ?? char.notes
  };
}

function resolveInitialRoster(vaultChars = [], requestedCharId = '', source = '') {
  const map = new Map();
  const addChar = (raw, sourceTag) => {
    if (!raw) return;
    const hydrated = hydrateCharacter(raw);
    const id = hydrated.id || hydrated.characterId;
    if (!id) return;
    const merged = sourceTag === 'draft' ? hydrated : mergeWithLocalLedger(hydrated);
    const existing = map.get(id);
    if (!existing || sourceTag === 'vault' || sourceTag === 'target' || sourceTag === 'draft') {
      map.set(id, {
        ...merged,
        id,
        _shopSource: sourceTag
      });
    }
  };

  if (typeof window !== 'undefined') {
    const draft = readJsonStorage(window.sessionStorage, SHOP_DRAFT_CHAR_KEY);
    if (draft) addChar({ ...draft, id: draft.id || 'draft-character' }, 'draft');

    const target = readJsonStorage(window.sessionStorage, SHOP_TARGET_CHAR_KEY);
    if (target) addChar(target, target._shopSource || 'target');

    const ctx = loadActiveAdventureContext();
    if (Array.isArray(ctx?.characters)) {
      ctx.characters.forEach((c) => {
        const isOwnedVault = Boolean(c.authorId || c.userId) && !c.isRecruitedAiPc;
        addChar(c, isOwnedVault ? 'vault' : (c.isRecruitedAiPc ? 'recruited' : 'starter'));
      });
    }
  }

  vaultChars.forEach((c) => addChar(c, 'vault'));

  STARTER_TEAMS.forEach((team) => {
    (team.members || []).forEach((m) => addChar(m, 'starter'));
  });

  const list = Array.from(map.values());
  let initialId = list[0]?.id || '';
  if (source === 'draft' && map.has('draft-character')) {
    initialId = 'draft-character';
  } else if (requestedCharId && map.has(requestedCharId)) {
    initialId = requestedCharId;
  } else if (typeof window !== 'undefined') {
    const target = readJsonStorage(window.sessionStorage, SHOP_TARGET_CHAR_KEY);
    if (target?.id && map.has(target.id)) {
      initialId = target.id;
    }
  }
  return { list, initialId };
}

export default function GenesisShop({ onSelectCharacter, onOpenAuth }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedCharId = searchParams.get('characterId') || '';
  const sourceParam = searchParams.get('source') || '';

  const pageHeadingId = useId();
  const opSelectId = useId();
  const searchInputId = useId();
  const categorySelectId = useId();
  const tableSelectId = useId();
  const marketSelectId = useId();
  const currencySelectId = useId();
  const catalogCaptionId = useId();
  const econDialogTitleId = useId();

  const econDialogRef = useRef(null);

  // Operatives / Dit-Disk State
  const [vaultChars, setVaultChars] = useState([]);
  const [operatives, setOperatives] = useState(() => resolveInitialRoster([], requestedCharId, sourceParam).list);
  const [selectedCharId, setSelectedCharId] = useState(() => resolveInitialRoster([], requestedCharId, sourceParam).initialId);
  const [loadingVault, setLoadingVault] = useState(false);

  // Storefront Filter & Sort State
  const [query, setQuery] = useState('');
  const [categoryGroup, setCategoryGroup] = useState('all');
  const [tableFilter, setTableFilter] = useState('all');
  const [marketTier, setMarketTier] = useState('ALL');
  const [includeRare, setIncludeRare] = useState(false);
  const [includeBlackMarket, setIncludeBlackMarket] = useState(false);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const [showUnlisted, setShowUnlisted] = useState(true);
  const [displayCurrency, setDisplayCurrency] = useState('DIT');
  const [sortConfig, setSortConfig] = useState({ col: 'name', dir: 'ascending' });
  const [visibleLimit, setVisibleLimit] = useState(75);

  // Trade / Economics Modal State
  const [tradeMode, setTradeMode] = useState('equilibrium');
  const [netDemand, setNetDemand] = useState(100);
  const [actualSupply, setActualSupply] = useState(100);
  const [priceWindow, setPriceWindow] = useState(0.25);

  // Space Transit Calculator State
  const [transitRouteId, setTransitRouteId] = useState('intergalactic_major');
  const [transitDistance, setTransitDistance] = useState(4);
  const [transitGravityG, setTransitGravityG] = useState(1.0);
  const [transitClassId, setTransitClassId] = useState('standard');

  // Cart & Checkout State
  const [cart, setCart] = useState([]);
  const [rowModeById, setRowModeById] = useState({});
  const [customCostById, setCustomCostById] = useState({});
  const [allowOverdraft, setAllowOverdraft] = useState(false);
  const [resaleRate, setResaleRate] = useState(1.0);
  const [customCreditDelta, setCustomCreditDelta] = useState('250');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutFeedback, setCheckoutFeedback] = useState(null);
  const [liveStatus, setLiveStatus] = useState('');

  useEffect(() => {
    document.title = 'Outfitter & Shopping — Genesis RPG Engine';
  }, []);

  // Load Vault characters when user is signed in
  useEffect(() => {
    let active = true;
    if (!user) {
      setVaultChars([]);
      const { list, initialId } = resolveInitialRoster([], requestedCharId, sourceParam);
      setOperatives(list);
      setSelectedCharId((prev) => (list.some((c) => c.id === prev) ? prev : initialId));
      return;
    }

    setLoadingVault(true);
    getCharacters(user.uid)
      .then((chars) => {
        if (!active) return;
        const safeChars = chars || [];
        setVaultChars(safeChars);
        const { list, initialId } = resolveInitialRoster(safeChars, requestedCharId, sourceParam);
        setOperatives(list);
        setSelectedCharId((prev) => {
          if (sourceParam === 'draft' && list.some((c) => c.id === 'draft-character')) return 'draft-character';
          if (requestedCharId && list.some((c) => c.id === requestedCharId)) return requestedCharId;
          if (prev && list.some((c) => c.id === prev)) return prev;
          return initialId;
        });
      })
      .catch((err) => console.warn('Could not load Vault characters for Outfitter:', err))
      .finally(() => {
        if (active) setLoadingVault(false);
      });

    return () => {
      active = false;
    };
  }, [user, requestedCharId, sourceParam]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialogEl = econDialogRef.current;
    if (!dialogEl || ('closedBy' in HTMLDialogElement.prototype)) return undefined;

    const handleBackdropClick = (event) => {
      if (event.target !== dialogEl) return;
      const rect = dialogEl.getBoundingClientRect();
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!insideContent) {
        dialogEl.close();
      }
    };

    dialogEl.addEventListener('click', handleBackdropClick);
    return () => dialogEl.removeEventListener('click', handleBackdropClick);
  }, []);

  const activeChar = useMemo(
    () => operatives.find((c) => c.id === selectedCharId) || operatives[0] || null,
    [operatives, selectedCharId]
  );

  const activeBalanceDits = Number(activeChar?.vitals?.wealth ?? 0);
  const activeInventory = useMemo(
    () => (Array.isArray(activeChar?.vitals?.inventory) ? activeChar.vitals.inventory : []),
    [activeChar]
  );
  const inventorySummary = useMemo(() => summarizeInventory(activeInventory), [activeInventory]);

  const activePs = Number(activeChar?.attributes?.ps ?? 50);
  const ratedLoadKg = Math.round(activePs * 0.5 * 10) / 10;
  const bodyMassKg = Number(activeChar?.vitals?.mass ?? 75);

  const priceMultiplier = useMemo(
    () =>
      calcSupplyDemandMultiplier({
        mode: tradeMode,
        netDemand,
        actualSupply,
        priceWindow
      }),
    [tradeMode, netDemand, actualSupply, priceWindow]
  );

  const transitEstimate = useMemo(
    () =>
      calcTransitEstimate({
        transitType: transitRouteId,
        totalMassKg: bodyMassKg + inventorySummary.carriedMassKg,
        distance: transitDistance,
        gravityG: transitGravityG,
        travelClass: transitClassId
      }),
    [transitRouteId, bodyMassKg, inventorySummary.carriedMassKg, transitDistance, transitGravityG, transitClassId]
  );

  const availableTablesForGroup = useMemo(() => {
    if (categoryGroup === 'all') return SHOPPING_TABLES;
    return SHOPPING_TABLES.filter((t) => t.categoryGroup === categoryGroup);
  }, [categoryGroup]);

  const getItemUnitCost = (item) => {
    const mode =
      rowModeById[item.id] ||
      (item.buyCostDits == null && item.rentCostDits != null ? 'rent' : 'buy');

    let base = mode === 'rent' ? item.rentCostDits : item.buyCostDits;
    if (base == null && customCostById[item.id] != null && customCostById[item.id] !== '') {
      base = Math.max(0, Number(customCostById[item.id]) || 0);
    }
    if (base == null) return { mode, unitCost: null };
    return {
      mode,
      unitCost: Math.round(base * priceMultiplier * 100) / 100
    };
  };

  const { items: liveShoppingItems } = useMergedCatalog('equipment');

  const filteredAndSortedItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = liveShoppingItems.filter((item) => {
      if (categoryGroup !== 'all' && item.categoryGroup !== categoryGroup) return false;
      if (tableFilter !== 'all' && item.tableId !== tableFilter) return false;
      if (!isItemAvailableInMarket(item.availability, marketTier, { includeRare, includeBlackMarket })) {
        return false;
      }
      const { unitCost } = getItemUnitCost(item);
      if (!showUnlisted && unitCost == null) return false;
      if (affordableOnly && (unitCost == null || unitCost > activeBalanceDits)) return false;
      if (q) {
        const hay = `${item.name} ${item.subcategory} ${item.details} ${item.tableTitle} ${item.availability}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const factor = sortConfig.dir === 'ascending' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortConfig.col === 'name') {
        return factor * collator.compare(a.name, b.name);
      }
      if (sortConfig.col === 'tableId') {
        return factor * collator.compare(a.tableId, b.tableId);
      }
      if (sortConfig.col === 'massKg') {
        return factor * ((a.massKg || 0) - (b.massKg || 0));
      }
      if (sortConfig.col === 'availability') {
        return factor * collator.compare(a.availability || 'Z', b.availability || 'Z');
      }
      if (sortConfig.col === 'cost') {
        const ca = getItemUnitCost(a).unitCost ?? Number.MAX_SAFE_INTEGER;
        const cb = getItemUnitCost(b).unitCost ?? Number.MAX_SAFE_INTEGER;
        return factor * (ca - cb);
      }
      return 0;
    });
  }, [
    query,
    categoryGroup,
    tableFilter,
    marketTier,
    includeRare,
    includeBlackMarket,
    affordableOnly,
    showUnlisted,
    activeBalanceDits,
    sortConfig,
    priceMultiplier,
    rowModeById,
    customCostById
  ]);

  const visibleItems = useMemo(
    () => filteredAndSortedItems.slice(0, visibleLimit),
    [filteredAndSortedItems, visibleLimit]
  );

  const handleSort = (col, label) => {
    const nextDir =
      sortConfig.col === col && sortConfig.dir === 'ascending' ? 'descending' : 'ascending';
    setSortConfig({ col, dir: nextDir });
    setLiveStatus(`Sorted by ${label}, ${nextDir}, ${filteredAndSortedItems.length} items`);
  };

  const cartSummary = useMemo(() => {
    let subtotalDits = 0;
    let addedMassKg = 0;
    let totalCount = 0;
    for (const entry of cart) {
      const qty = Math.max(1, Number(entry.quantity) || 1);
      totalCount += qty;
      subtotalDits += (Number(entry.unitCostDits) || 0) * qty;
      if (entry.isPersonalGear !== false && Number(entry.massKg) > 0) {
        addedMassKg += Number(entry.massKg) * qty;
      }
    }
    return {
      totalCount,
      subtotalDits: Math.round(subtotalDits * 100) / 100,
      addedMassKg: Math.round(addedMassKg * 100) / 100
    };
  }, [cart]);

  const remainingAfterCheckout = Math.round((activeBalanceDits - cartSummary.subtotalDits) * 100) / 100;
  const isOverBudget = remainingAfterCheckout < 0;

  const addToCart = (item, explicitMode = null, explicitCost = null) => {
    const computed = getItemUnitCost(item);
    const mode = explicitMode || computed.mode;
    const unitCost = explicitCost != null ? explicitCost : computed.unitCost;

    if (unitCost == null) {
      setCheckoutFeedback({
        type: 'warning',
        text: `Enter a GM quote in Dits for "${item.name}" before adding it to your requisition cart.`
      });
      return;
    }

    const cartKey = `${item.id}::${mode}::${unitCost}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.cartKey === cartKey);
      if (idx > -1) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          cartKey,
          id: item.id,
          tableId: item.tableId,
          name: item.name,
          subcategory: item.subcategory,
          mode,
          unitCostDits: unitCost,
          massKg: Number(item.massKg) || 0,
          isPersonalGear: item.isPersonalGear !== false,
          availability: item.availability,
          combatWeaponId: item.combatWeaponId || null,
          combatArmorId: item.combatArmorId || null,
          quantity: 1
        }
      ];
    });
    setCheckoutFeedback(null);
    setLiveStatus(`Added ${item.name} (${formatDits(unitCost)}) to requisition cart.`);
  };

  const addTransitTicketToCart = () => {
    const ticketItem = {
      id: `transit-${transitEstimate.route.id}-${transitEstimate.travelClass.id}-${Date.now()}`,
      tableId: '10.23',
      name: `${transitEstimate.route.label} (${transitEstimate.travelClass.label}, ${transitEstimate.totalMassKg} kg)`,
      subcategory: 'Public Space Transport',
      massKg: 0,
      isPersonalGear: false,
      availability: 'C',
      combatWeaponId: null,
      combatArmorId: null
    };
    addToCart(ticketItem, 'buy', transitEstimate.costDits);
    econDialogRef.current?.close();
  };

  const updateCartQty = (cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const persistCharacterUpdate = async (updatedChar, feedbackMsg) => {
    // 1. Update local React roster state
    setOperatives((prev) => prev.map((c) => (c.id === updatedChar.id ? updatedChar : c)));

    // 2. Persist local ledger & sheet caches
    if (typeof window !== 'undefined') {
      const ledgerRecord = {
        updatedAt: Date.now(),
        vitals: updatedChar.vitals,
        equipmentNotes: updatedChar.equipmentNotes,
        weaponsNotes: updatedChar.weaponsNotes,
        vehiclesNotes: updatedChar.vehiclesNotes,
        notes: updatedChar.notes
      };
      writeJsonStorage(window.localStorage, `${SHOP_LEDGER_PREFIX}${updatedChar.id}`, ledgerRecord);
      writeJsonStorage(window.localStorage, `genesis_sheet_${updatedChar.id}`, updatedChar);

      if (updatedChar._shopSource === 'draft' || updatedChar.id === 'draft-character') {
        writeJsonStorage(window.sessionStorage, SHOP_DRAFT_CHAR_KEY, updatedChar);
      }
      if (readJsonStorage(window.sessionStorage, SHOP_TARGET_CHAR_KEY)?.id === updatedChar.id) {
        writeJsonStorage(window.sessionStorage, SHOP_TARGET_CHAR_KEY, updatedChar);
      }

      const activeCtx = loadActiveAdventureContext();
      if (activeCtx && Array.isArray(activeCtx.characters)) {
        const hasChar = activeCtx.characters.some((c) => (c.characterId || c.id) === updatedChar.id);
        if (hasChar) {
          saveActiveAdventureContext({
            ...activeCtx,
            characters: activeCtx.characters.map((c) =>
              (c.characterId || c.id) === updatedChar.id ? updatedChar : c
            )
          });
        }
      }
    }

    // 3. Persist to Cloud Firestore ONLY if owned Vault character (recruited external aiPCs stay session-scoped)
    const isVaultOwned =
      Boolean(user) &&
      updatedChar._shopSource === 'vault' &&
      !updatedChar.isRecruitedAiPc &&
      (!updatedChar.authorId || updatedChar.authorId === user.uid) &&
      !String(updatedChar.id).startsWith('starter-') &&
      updatedChar.id !== 'draft-character';

    if (isVaultOwned) {
      await updateCharacterShopping(user.uid, updatedChar.id, {
        vitals: updatedChar.vitals,
        equipmentNotes: updatedChar.equipmentNotes,
        weaponsNotes: updatedChar.weaponsNotes,
        vehiclesNotes: updatedChar.vehiclesNotes,
        notes: updatedChar.notes
      });
      setCheckoutFeedback({
        type: 'success',
        text: `${feedbackMsg} Synced to Cloud Foundation Database.`
      });
    } else {
      setCheckoutFeedback({
        type: 'success',
        text: `${feedbackMsg} Saved to active session & local ledger.`
      });
    }
  };

  const handleCheckout = async () => {
    if (!activeChar || cart.length === 0) return;
    if (isOverBudget && !allowOverdraft) {
      setCheckoutFeedback({
        type: 'error',
        text: `Insufficient Dit-Disk balance (${formatDits(activeBalanceDits)} available vs ${formatDits(cartSummary.subtotalDits)} required). Remove items, adjust Dits, or enable GM Overdraft Override.`
      });
      return;
    }

    setIsCheckingOut(true);
    try {
      const nextInventory = [...activeInventory];
      let nextWeaponId = activeChar.vitals?.equippedWeaponId || null;
      let nextArmorId = activeChar.vitals?.equippedArmorId || null;

      for (const item of cart) {
        const existingIdx = nextInventory.findIndex(
          (inv) => inv.id === item.id && inv.mode === item.mode
        );
        if (existingIdx > -1) {
          nextInventory[existingIdx] = {
            ...nextInventory[existingIdx],
            quantity: (nextInventory[existingIdx].quantity || 1) + item.quantity
          };
        } else {
          nextInventory.push({
            id: item.id,
            tableId: item.tableId,
            name: item.name,
            subcategory: item.subcategory,
            mode: item.mode,
            unitCostDits: item.unitCostDits,
            massKg: item.massKg,
            isPersonalGear: item.isPersonalGear,
            availability: item.availability,
            combatWeaponId: item.combatWeaponId,
            combatArmorId: item.combatArmorId,
            quantity: item.quantity,
            purchasedAt: new Date().toISOString()
          });
        }
        if (!nextWeaponId && item.combatWeaponId) nextWeaponId = item.combatWeaponId;
        if (!nextArmorId && item.combatArmorId) nextArmorId = item.combatArmorId;
      }

      const nextSummary = summarizeInventory(nextInventory);
      const nextWealth = allowOverdraft
        ? Math.round((activeBalanceDits - cartSummary.subtotalDits) * 100) / 100
        : Math.max(0, Math.round((activeBalanceDits - cartSummary.subtotalDits) * 100) / 100);

      const syncedNotes = syncInventoryToNotes(activeChar, nextInventory);
      const updatedChar = hydrateCharacter({
        ...activeChar,
        vitals: {
          ...(activeChar.vitals || {}),
          wealth: nextWealth,
          inventory: nextInventory,
          carriedMassKg: nextSummary.carriedMassKg,
          ...(nextWeaponId ? { equippedWeaponId: nextWeaponId } : {}),
          ...(nextArmorId ? { equippedArmorId: nextArmorId } : {})
        },
        ...syncedNotes
      });

      await persistCharacterUpdate(
        updatedChar,
        `Requisition authorized for ${activeChar.name}: ${cartSummary.totalCount} item(s) (${formatDits(cartSummary.subtotalDits)}).`
      );
      trackEvent('shop_checkout', {
        engine_module: 'shop',
        items_count: cartSummary.totalCount,
        dits_spent: cartSummary.subtotalDits,
        species: activeChar.raceKey || 'unknown'
      });
      setCart([]);
      setLiveStatus(`Checkout complete for ${activeChar.name}. New balance ${formatDits(nextWealth)}.`);
    } catch (err) {
      console.error('Checkout failed:', err);
      setCheckoutFeedback({
        type: 'error',
        text: `Could not sync purchase: ${err.message}`
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleAdjustDits = async (delta) => {
    if (!activeChar || !Number.isFinite(delta) || delta === 0) return;
    const nextWealth = Math.max(0, Math.round((activeBalanceDits + delta) * 100) / 100);
    const updatedChar = hydrateCharacter({
      ...activeChar,
      vitals: {
        ...(activeChar.vitals || {}),
        wealth: nextWealth
      }
    });
    try {
      await persistCharacterUpdate(
        updatedChar,
        `${delta > 0 ? 'Credited' : 'Debited'} ${formatDits(Math.abs(delta))} on ${activeChar.name}'s dit-disk.`
      );
    } catch (err) {
      setCheckoutFeedback({ type: 'error', text: `Balance update failed: ${err.message}` });
    }
  };

  // 1-Click Auto-Outfit for aiPC Companions based on Tactical Doctrine & Dit-Disk Balance
  const handleAutoOutfitAiPc = async () => {
    if (!activeChar) return;
    const doctrine = activeChar.aiDoctrine || 'balanced';
    const isPacifistSpecies = String(activeChar.raceKey || '').toLowerCase().includes('vjesper');
    let remainingBudget = activeBalanceDits;

    if (remainingBudget <= 0 && !allowOverdraft) {
      setCheckoutFeedback({
        type: 'error',
        text: `${activeChar.name} has 0 Đ on their dit-disk. Credit Dits (+100 Đ) or enable GM Overdraft Override to auto-outfit.`
      });
      return;
    }

    const existingIds = new Set(activeInventory.map((i) => i.id));
    const hasArmor = activeInventory.some((i) => Boolean(i.combatArmorId));
    const hasWeapon = activeInventory.some((i) => Boolean(i.combatWeaponId));

    const armorPrefsByDoctrine = {
      medic_support: ['vacSuit', 'armoredVest'],
      cautious_recon: ['vacSuit', 'armoredVest'],
      vanguard: ['armoredVest', 'prismSuit', 'vacSuit'],
      bodyguard: ['armoredVest', 'prismSuit', 'vacSuit'],
      balanced: ['vacSuit', 'armoredVest']
    };
    const weaponPrefsByDoctrine = {
      medic_support: ['screamer', 'autolaser', 'wristLaser'],
      cautious_recon: ['policeLaser', 'stingRay', 'autolaser'],
      vanguard: ['stormHvlcmg', 'policeLaser', 'fusionRifle', 'autolaser'],
      bodyguard: ['policeLaser', 'autolaser', 'stingRay'],
      balanced: ['autolaser', 'policeLaser', 'stingRay']
    };
    const utilityKeywordsByDoctrine = {
      medic_support: ['medikit', 'first aid', 'grim reaper', 'medical', 'surgical', 'communicator'],
      cautious_recon: ['scanner', 'binocular', 'communicator', 'medikit', 'ration'],
      vanguard: ['medikit', 'communicator', 'ration'],
      bodyguard: ['medikit', 'communicator', 'shield', 'ration'],
      balanced: ['medikit', 'communicator', 'scanner', 'ration']
    };

    const pickAffordable = (predicate) => {
      const candidates = liveShoppingItems.filter(
        (it) =>
          !existingIds.has(it.id) &&
          it.buyCostDits != null &&
          it.buyCostDits > 0 &&
          predicate(it)
      ).sort((a, b) => a.buyCostDits - b.buyCostDits);

      for (const cand of candidates) {
        const cost = Math.round(cand.buyCostDits * priceMultiplier * 100) / 100;
        if (allowOverdraft || cost <= remainingBudget) {
          return { item: cand, cost };
        }
      }
      return null;
    };

    const pickedEntries = [];
    let currentCarryKg = inventorySummary.carriedMassKg;

    // 1. Armor
    if (!hasArmor) {
      const armorPrefs = armorPrefsByDoctrine[doctrine] || armorPrefsByDoctrine.balanced;
      for (const armId of armorPrefs) {
        const match = pickAffordable((it) => it.combatArmorId === armId);
        if (match) {
          pickedEntries.push(match);
          existingIds.add(match.item.id);
          remainingBudget = Math.round((remainingBudget - match.cost) * 100) / 100;
          if (match.item.isPersonalGear && match.item.massKg) currentCarryKg += match.item.massKg;
          break;
        }
      }
    }

    // 2. Primary Weapon
    if (!hasWeapon) {
      const weaponPrefs = isPacifistSpecies
        ? ['screamer', 'stingRay']
        : (weaponPrefsByDoctrine[doctrine] || weaponPrefsByDoctrine.balanced);
      for (const wepId of weaponPrefs) {
        const match = pickAffordable((it) => it.combatWeaponId === wepId);
        if (match) {
          pickedEntries.push(match);
          existingIds.add(match.item.id);
          remainingBudget = Math.round((remainingBudget - match.cost) * 100) / 100;
          if (match.item.isPersonalGear && match.item.massKg) currentCarryKg += match.item.massKg;
          break;
        }
      }
    }

    // 3. Doctrine Utility Gear (up to 2 items within budget & rated load)
    const utilKeywords = utilityKeywordsByDoctrine[doctrine] || utilityKeywordsByDoctrine.balanced;
    let utilCount = 0;
    for (const kw of utilKeywords) {
      if (utilCount >= 2) break;
      const match = pickAffordable(
        (it) =>
          !it.combatArmorId &&
          !it.combatWeaponId &&
          it.isPersonalGear &&
          (currentCarryKg + (it.massKg || 0) <= ratedLoadKg || ratedLoadKg <= 0) &&
          `${it.name} ${it.subcategory} ${it.details}`.toLowerCase().includes(kw)
      );
      if (match) {
        pickedEntries.push(match);
        existingIds.add(match.item.id);
        remainingBudget = Math.round((remainingBudget - match.cost) * 100) / 100;
        if (match.item.massKg) currentCarryKg += match.item.massKg;
        utilCount += 1;
      }
    }

    if (pickedEntries.length === 0) {
      setCheckoutFeedback({
        type: 'info',
        text: `${activeChar.name} is already outfitted for ${AIPC_DOCTRINE_MAP[doctrine]?.shortLabel || 'Balanced'} duty (or remaining Dit balance is too low for additional kit).`
      });
      return;
    }

    const nextInventory = [...activeInventory];
    let nextWeaponId = activeChar.vitals?.equippedWeaponId || null;
    let nextArmorId = activeChar.vitals?.equippedArmorId || null;
    let totalSpent = 0;

    for (const { item, cost } of pickedEntries) {
      totalSpent = Math.round((totalSpent + cost) * 100) / 100;
      nextInventory.push({
        id: item.id,
        tableId: item.tableId,
        name: item.name,
        subcategory: item.subcategory,
        mode: 'buy',
        unitCostDits: cost,
        massKg: item.massKg,
        isPersonalGear: item.isPersonalGear,
        availability: item.availability,
        combatWeaponId: item.combatWeaponId,
        combatArmorId: item.combatArmorId,
        quantity: 1,
        purchasedAt: new Date().toISOString()
      });
      if (!nextWeaponId && item.combatWeaponId) nextWeaponId = item.combatWeaponId;
      if (!nextArmorId && item.combatArmorId) nextArmorId = item.combatArmorId;
    }

    const nextSummary = summarizeInventory(nextInventory);
    const nextWealth = allowOverdraft
      ? Math.round((activeBalanceDits - totalSpent) * 100) / 100
      : Math.max(0, Math.round((activeBalanceDits - totalSpent) * 100) / 100);
    const syncedNotes = syncInventoryToNotes(activeChar, nextInventory);

    const updatedChar = hydrateCharacter({
      ...activeChar,
      vitals: {
        ...(activeChar.vitals || {}),
        wealth: nextWealth,
        inventory: nextInventory,
        carriedMassKg: nextSummary.carriedMassKg,
        ...(nextWeaponId ? { equippedWeaponId: nextWeaponId } : {}),
        ...(nextArmorId ? { equippedArmorId: nextArmorId } : {})
      },
      ...syncedNotes
    });

    try {
      await persistCharacterUpdate(
        updatedChar,
        `Auto-outfitted aiPC ${activeChar.name} (${AIPC_DOCTRINE_MAP[doctrine]?.shortLabel || 'Balanced'}): ${pickedEntries.map((p) => p.item.name).join(', ')} (${formatDits(totalSpent)}).`
      );
      trackEvent('aipc_auto_outfit', {
        engine_module: 'shop',
        ai_doctrine: doctrine,
        items_count: pickedEntries.length,
        dits_spent: totalSpent
      });
      setLiveStatus(`Auto-outfitted aiPC ${activeChar.name} with ${pickedEntries.length} items.`);
    } catch (err) {
      setCheckoutFeedback({ type: 'error', text: `Auto-outfit failed: ${err.message}` });
    }
  };

  const handleEquipInventoryItem = async (invItem) => {
    if (!activeChar) return;
    const nextVitals = { ...(activeChar.vitals || {}) };
    if (invItem.combatWeaponId) {
      nextVitals.equippedWeaponId =
        nextVitals.equippedWeaponId === invItem.combatWeaponId ? null : invItem.combatWeaponId;
    }
    if (invItem.combatArmorId) {
      nextVitals.equippedArmorId =
        nextVitals.equippedArmorId === invItem.combatArmorId ? null : invItem.combatArmorId;
    }
    const updatedChar = hydrateCharacter({ ...activeChar, vitals: nextVitals });
    try {
      await persistCharacterUpdate(updatedChar, `Updated combat loadout for ${activeChar.name}.`);
    } catch (err) {
      setCheckoutFeedback({ type: 'error', text: `Equip update failed: ${err.message}` });
    }
  };

  const handleSellInventoryItem = async (invItem) => {
    if (!activeChar) return;
    const refund = Math.round((Number(invItem.unitCostDits) || 0) * resaleRate * 100) / 100;
    const nextInventory = activeInventory
      .map((entry) =>
        entry.id === invItem.id && entry.mode === invItem.mode
          ? { ...entry, quantity: (entry.quantity || 1) - 1 }
          : entry
      )
      .filter((entry) => entry.quantity > 0);

    const nextSummary = summarizeInventory(nextInventory);
    const nextWealth = Math.round((activeBalanceDits + refund) * 100) / 100;
    const syncedNotes = syncInventoryToNotes(activeChar, nextInventory);

    const nextVitals = {
      ...(activeChar.vitals || {}),
      wealth: nextWealth,
      inventory: nextInventory,
      carriedMassKg: nextSummary.carriedMassKg
    };
    if (
      invItem.combatWeaponId &&
      nextVitals.equippedWeaponId === invItem.combatWeaponId &&
      !nextInventory.some((i) => i.combatWeaponId === invItem.combatWeaponId)
    ) {
      delete nextVitals.equippedWeaponId;
    }
    if (
      invItem.combatArmorId &&
      nextVitals.equippedArmorId === invItem.combatArmorId &&
      !nextInventory.some((i) => i.combatArmorId === invItem.combatArmorId)
    ) {
      delete nextVitals.equippedArmorId;
    }

    const updatedChar = hydrateCharacter({
      ...activeChar,
      vitals: nextVitals,
      ...syncedNotes
    });

    try {
      await persistCharacterUpdate(
        updatedChar,
        `Returned/sold 1× ${invItem.name} (+${formatDits(refund)}).`
      );
    } catch (err) {
      setCheckoutFeedback({ type: 'error', text: `Return failed: ${err.message}` });
    }
  };

  const renderSortIcon = (col) => {
    if (sortConfig.col !== col) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />;
    }
    return sortConfig.dir === 'ascending' ? (
      <ArrowUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <div className="w-full space-y-6 animate-fadeIn">
      {/* Screen Reader Polite Live Region for Sort & Cart Announcements */}
      <div className="screen-reader-text" role="status" aria-live="polite">
        {liveStatus}
      </div>

      {/* Hero Header & Operative Dit-Disk Wallet */}
      <section
        aria-labelledby={pageHeadingId}
        className="bg-[#0f1422] border border-cyan-500/30 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
              <Store className="w-4 h-4" aria-hidden="true" />
              <span>Alliance Financial Trust • Caudex Centia Tables #10.1–#10.25</span>
            </div>
            <h1
              id={pageHeadingId}
              className="text-2xl sm:text-3xl font-black font-['Orbitron'] tracking-wider text-white"
            >
              FOUNDATION OUTFITTER &amp; EXCHANGE
            </h1>
            <p className="text-sm text-slate-400">
              Acquire canonical gear, armaments, pharmaceuticals, vehicles, and starport transit using your operative&apos;s Dit-Disk balance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {sourceParam === 'draft' && (
              <button
                type="button"
                onClick={() => navigate('/generator')}
                className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-mono font-semibold flex items-center space-x-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Character Generator</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => econDialogRef.current?.showModal()}
              className="px-4 py-2.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-mono font-bold flex items-center space-x-2 transition cursor-pointer"
            >
              <Calculator className="w-4 h-4" aria-hidden="true" />
              <span>Trade Pricing &amp; Transit Calculator</span>
            </button>

            {!user && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3.5 py-2.5 bg-cyan-950/70 hover:bg-cyan-900/80 text-cyan-200 border border-cyan-500/40 rounded-xl text-xs font-mono font-semibold cursor-pointer transition"
              >
                Sign In to Sync Vault
              </button>
            )}
          </div>
        </div>

        {/* Active Operative Dit-Disk Bar */}
        {activeChar && (
          <div className="pt-4 grid grid-cols-1 xl:grid-cols-12 gap-4 items-end">
            <div className="xl:col-span-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={opSelectId} className="text-xs font-mono uppercase tracking-wider text-slate-400">
                  Active Operative Dit-Disk {loadingVault ? '(Syncing Vault...)' : ''}
                </label>
                {activeChar.controlMode === 'aiPC' && (
                  <span className="px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-500/50 text-fuchsia-300 font-mono text-[10px] font-bold inline-flex items-center gap-1">
                    <Bot className="w-3 h-3 text-fuchsia-400" aria-hidden="true" />
                    <span>aiPC • {AIPC_DOCTRINE_MAP[activeChar.aiDoctrine]?.shortLabel || 'Balanced'}</span>
                  </span>
                )}
              </div>
              <select
                id={opSelectId}
                name="operativeId"
                value={activeChar.id}
                onChange={(e) => setSelectedCharId(e.target.value)}
                className="min-h-[44px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-white font-semibold"
              >
                {operatives.map((op) => {
                  const tag =
                    op._shopSource === 'draft'
                      ? 'Generator Draft'
                      : op._shopSource === 'vault'
                        ? 'My Vault'
                        : op._shopSource === 'recruited'
                          ? 'Recruited aiPC'
                          : 'Starter Squad';
                  const aiTag = op.controlMode === 'aiPC' ? ' • [aiPC]' : '';
                  return (
                    <option key={op.id} value={op.id}>
                      {op.name} — {op.vitals?.occupationName || op.occupationName || 'Operative'} ({tag}{aiTag})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="xl:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
              <div className="p-2.5 bg-[#0a0d14] border border-amber-500/30 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Dit-Disk Balance</span>
                <span className="text-lg font-black text-amber-400">{formatDits(activeBalanceDits)}</span>
                <span className="text-[10px] text-slate-400 block truncate">
                  ≈ {formatInCurrency(activeBalanceDits, 'BOLB')} • {formatInCurrency(activeBalanceDits, 'RUPEE')}
                </span>
              </div>

              <div className="p-2.5 bg-[#0a0d14] border border-slate-800 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Carried Gear Mass</span>
                <span className={`text-lg font-black ${inventorySummary.carriedMassKg > ratedLoadKg ? 'text-rose-400' : 'text-cyan-300'}`}>
                  {inventorySummary.carriedMassKg} kg
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Rated Load: {ratedLoadKg} kg (PS {activePs})
                </span>
              </div>

              <div className="col-span-2 sm:col-span-1 p-2.5 bg-[#0a0d14] border border-slate-800 rounded-xl">
                <span className="text-slate-400 block text-[10px] uppercase">Active Combat Loadout</span>
                <span className="text-[11px] text-emerald-300 font-bold block truncate">
                  {WEAPONS[activeChar.vitals?.equippedWeaponId]?.name || 'Default Sidearm'}
                </span>
                <span className="text-[11px] text-cyan-300 block truncate">
                  {ARMORS[activeChar.vitals?.equippedArmorId]?.name || 'Standard Attire'}
                </span>
              </div>
            </div>

            <div className="xl:col-span-3 flex flex-wrap items-center gap-2 justify-start xl:justify-end">
              {activeChar.controlMode === 'aiPC' && (
                <button
                  type="button"
                  onClick={handleAutoOutfitAiPc}
                  className="px-3 py-2 bg-fuchsia-600/90 hover:bg-fuchsia-500 text-white border border-fuchsia-400/50 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition"
                  title="Automatically purchase & equip affordable canonical armor, weapon, and utility kit matching this aiPC's Tactical Doctrine"
                >
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto-Outfit aiPC Loadout</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleAdjustDits(100)}
                className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-xs font-mono cursor-pointer"
                title="Add 100 Dits"
              >
                +100 Đ
              </button>
              <button
                type="button"
                onClick={() => handleAdjustDits(Number(customCreditDelta) || 250)}
                className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-xs font-mono cursor-pointer"
                title="Credit mission payout"
              >
                +{Number(customCreditDelta) || 250} Đ
              </button>
              <input
                type="number"
                aria-label="Custom Dit credit amount"
                value={customCreditDelta}
                onChange={(e) => setCustomCreditDelta(e.target.value)}
                className="w-20 min-h-[34px] px-2 py-1 bg-[#0a0d14] border border-slate-700 rounded-lg text-xs font-mono text-white"
              />
              {onSelectCharacter && activeChar._shopSource !== 'draft' && (
                <button
                  type="button"
                  onClick={() => onSelectCharacter(activeChar)}
                  className="px-3 py-2 bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-300 border border-cyan-500/40 rounded-lg text-xs font-mono flex items-center space-x-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspect Sheet</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Search & Market Filters */}
      <search aria-label="Catalog search and market filters">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="bg-[#111726] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
            <div className="xl:col-span-4 flex flex-col gap-1">
              <label htmlFor={searchInputId} className="text-xs font-mono text-slate-300">
                Search Equipment, Weapons, Vehicles &amp; Services
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={searchInputId}
                  name="q"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleLimit(75);
                  }}
                  placeholder="e.g. Autolaser, VAC Suit, Medkit, Batt, Hyperion..."
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-white"
                />
              </div>
            </div>

            <div className="xl:col-span-3 flex flex-col gap-1">
              <label htmlFor={categorySelectId} className="text-xs font-mono text-slate-300">
                Category Group
              </label>
              <select
                id={categorySelectId}
                name="category"
                value={categoryGroup}
                onChange={(e) => {
                  setCategoryGroup(e.target.value);
                  setTableFilter('all');
                  setVisibleLimit(75);
                }}
                className="min-h-[44px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-white"
              >
                {SHOPPING_CATEGORY_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="xl:col-span-2 flex flex-col gap-1">
              <label htmlFor={tableSelectId} className="text-xs font-mono text-slate-300">
                Table (#10.1–#10.23)
              </label>
              <select
                id={tableSelectId}
                name="tableId"
                value={tableFilter}
                onChange={(e) => {
                  setTableFilter(e.target.value);
                  setVisibleLimit(75);
                }}
                className="min-h-[44px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-white"
              >
                <option value="all">All Tables ({availableTablesForGroup.length})</option>
                {availableTablesForGroup.map((t) => (
                  <option key={t.tableId} value={t.tableId}>
                    #{t.tableId} {t.shortTitle} ({t.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="xl:col-span-2 flex flex-col gap-1">
              <label htmlFor={marketSelectId} className="text-xs font-mono text-slate-300">
                World Market Tier (Table #10.25)
              </label>
              <select
                id={marketSelectId}
                name="marketTier"
                value={marketTier}
                onChange={(e) => {
                  setMarketTier(e.target.value);
                  setVisibleLimit(75);
                }}
                className="min-h-[44px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-white"
              >
                {MARKET_TIERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="xl:col-span-1 flex flex-col gap-1">
              <label htmlFor={currencySelectId} className="text-xs font-mono text-slate-300">
                Currency
              </label>
              <select
                id={currencySelectId}
                name="currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value)}
                className="min-h-[44px] px-2.5 py-2 bg-[#0a0d14] border border-slate-700 rounded-xl text-sm text-amber-300 font-mono"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.symbol}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 border-t border-slate-800/80">
            <legend className="text-[11px] font-mono uppercase tracking-wider text-slate-400 px-1">
              Market &amp; Budget Filters
            </legend>
            <div className="flex items-center gap-2">
              <input
                id="filter-rare"
                type="checkbox"
                checked={includeRare}
                onChange={(e) => setIncludeRare(e.target.checked)}
                className="w-4 h-4 accent-cyan-400"
              />
              <label htmlFor="filter-rare" className="text-xs text-slate-300 cursor-pointer">
                Include Rare / Special Order (R)
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="filter-black-market"
                type="checkbox"
                checked={includeBlackMarket}
                onChange={(e) => setIncludeBlackMarket(e.target.checked)}
                className="w-4 h-4 accent-rose-400"
              />
              <label htmlFor="filter-black-market" className="text-xs text-slate-300 cursor-pointer">
                Include Black Market / Restricted (X)
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="filter-affordable"
                type="checkbox"
                checked={affordableOnly}
                onChange={(e) => setAffordableOnly(e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
              <label htmlFor="filter-affordable" className="text-xs text-slate-300 cursor-pointer">
                Affordable Within Balance ({formatDits(activeBalanceDits)})
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="filter-unlisted"
                type="checkbox"
                checked={showUnlisted}
                onChange={(e) => setShowUnlisted(e.target.checked)}
                className="w-4 h-4 accent-cyan-400"
              />
              <label htmlFor="filter-unlisted" className="text-xs text-slate-300 cursor-pointer">
                Show GM-Quote / Unlisted (—)
              </label>
            </div>
          </fieldset>
        </form>
      </search>

      {/* Main Split: Catalog Table (8 cols) + Cart & Locker (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog Table Panel */}
        <section className="lg:col-span-8 bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-cyan-400 uppercase tracking-wider font-bold">
              Showing {visibleItems.length} of {filteredAndSortedItems.length} Canonical Items
            </span>
            <span className="text-slate-400">
              Pricing Multiplier: <strong className="text-amber-300">{priceMultiplier.toFixed(2)}×</strong>
              {displayCurrency !== 'DIT' && ` • Display: ${CURRENCIES[displayCurrency]?.name}`}
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={catalogCaptionId}
            className="shop-table-wrapper rounded-xl border border-slate-800 bg-[#0a0d14]"
          >
            <table className="shop-table text-left text-xs">
              <caption id={catalogCaptionId} className="screen-reader-text">
                Genesis Equipment and Services Catalog ({filteredAndSortedItems.length} matching items)
              </caption>
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-300">
                  <th
                    scope="col"
                    aria-sort={sortConfig.col === 'name' ? sortConfig.dir : undefined}
                  >
                    <button type="button" onClick={() => handleSort('name', 'Item')}>
                      <span>Item</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.col === 'tableId' ? sortConfig.dir : undefined}
                  >
                    <button type="button" onClick={() => handleSort('tableId', 'Table')}>
                      <span>Table</span>
                      {renderSortIcon('tableId')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.col === 'massKg' ? sortConfig.dir : undefined}
                  >
                    <button type="button" onClick={() => handleSort('massKg', 'Mass')}>
                      <span>Mass</span>
                      {renderSortIcon('massKg')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.col === 'availability' ? sortConfig.dir : undefined}
                  >
                    <button type="button" onClick={() => handleSort('availability', 'Found')}>
                      <span>Found</span>
                      {renderSortIcon('availability')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.col === 'cost' ? sortConfig.dir : undefined}
                  >
                    <button type="button" onClick={() => handleSort('cost', 'Cost')}>
                      <span>Cost</span>
                      {renderSortIcon('cost')}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-mono">
                      No canonical items match your current search and market filters.
                    </td>
                  </tr>
                ) : (
                  visibleItems.map((item) => {
                    const { mode, unitCost } = getItemUnitCost(item);
                    const hasBothBuyAndRent = item.buyCostDits != null && item.rentCostDits != null;
                    const isUnlisted = item.buyCostDits == null && item.rentCostDits == null;

                    return (
                      <tr key={item.id} className="hover:bg-slate-900/60 transition-colors">
                        <th scope="row" className="px-3 py-3 font-normal align-top">
                          <div className="font-semibold text-sm text-white">
                            {item.name}
                          </div>
                          {(item.subcategory || item.combatWeaponId || item.combatArmorId) && (
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {item.subcategory && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                                  {item.subcategory}
                                </span>
                              )}
                              {item.combatWeaponId && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/30 text-amber-300 font-mono text-[10px]">
                                  Combat: {WEAPONS[item.combatWeaponId]?.name}
                                </span>
                              )}
                              {item.combatArmorId && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 font-mono text-[10px]">
                                  Armour: {ARMORS[item.combatArmorId]?.name}
                                </span>
                              )}
                            </div>
                          )}
                          {item.details && (
                            <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                              {item.details}
                            </p>
                          )}
                        </th>
                        <td data-label="Table" className="px-3 py-3 font-mono text-slate-400 align-top whitespace-nowrap">
                          #{item.tableId}
                        </td>
                        <td data-label="Mass" className="px-3 py-3 font-mono text-slate-300 align-top whitespace-nowrap">
                          {item.massKg > 0 ? `${item.massKg} kg` : item.massDisplay}
                        </td>
                        <td data-label="Found" className="px-3 py-3 font-mono align-top whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-bold text-[11px] ${
                              item.availability === 'X'
                                ? 'bg-rose-950/70 text-rose-300 border border-rose-500/40'
                                : item.availability === 'R'
                                  ? 'bg-amber-950/70 text-amber-300 border border-amber-500/40'
                                  : 'bg-slate-800 text-cyan-300'
                            }`}
                          >
                            {item.availability}
                          </span>
                        </td>
                        <td data-label="Cost" className="px-3 py-3 font-mono align-top whitespace-nowrap">
                          {hasBothBuyAndRent && (
                            <div className="mb-1">
                              <select
                                aria-label={`Transaction type for ${item.name}`}
                                value={mode}
                                onChange={(e) =>
                                  setRowModeById((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                                className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-[11px] text-slate-200"
                              >
                                <option value="buy">Buy</option>
                                <option value="rent">Rent</option>
                              </select>
                            </div>
                          )}
                          {isUnlisted ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                aria-label={`Custom GM quote in Dits for ${item.name}`}
                                placeholder="GM Đ"
                                value={customCostById[item.id] ?? ''}
                                onChange={(e) =>
                                  setCustomCostById((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value
                                  }))
                                }
                                className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-amber-300"
                              />
                            </div>
                          ) : (
                            <div>
                              <span className="text-amber-300 font-bold block">
                                {formatDits(unitCost)}
                              </span>
                              {displayCurrency !== 'DIT' && (
                                <span className="text-[10px] text-slate-400 block">
                                  {formatInCurrency(unitCost, displayCurrency)}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td data-label="Action" className="px-3 py-3 text-right align-top whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            aria-label={`Add ${item.name} to cart`}
                            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold rounded-lg text-xs font-mono transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredAndSortedItems.length > visibleLimit && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 100)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-xl text-xs font-mono cursor-pointer"
              >
                Show 100 More ({filteredAndSortedItems.length - visibleLimit} remaining)
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredAndSortedItems.length)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-mono cursor-pointer"
              >
                Show All ({filteredAndSortedItems.length})
              </button>
            </div>
          )}
        </section>

        {/* Right Sidebar: Requisition Cart & Operative Locker */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Requisition Cart */}
          <section className="bg-[#0f1422] border border-amber-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ShoppingCart className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-base font-bold font-['Orbitron'] text-white">
                  REQUISITION CART ({cartSummary.totalCount})
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-mono text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="text-xs font-mono text-slate-400 py-4 text-center">
                Select items from the catalog or use the Space Transit Calculator to build an equipment requisition.
              </p>
            ) : (
              <ul className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {cart.map((entry) => (
                  <li
                    key={entry.cartKey}
                    className="p-2.5 rounded-xl bg-[#0a0d14] border border-slate-800 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {entry.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {entry.mode === 'rent' ? 'Rental • ' : ''}
                        {formatDits(entry.unitCostDits)} ea
                        {entry.isPersonalGear && entry.massKg > 0 ? ` • ${(entry.massKg * entry.quantity).toFixed(2).replace(/\.00$/, '')} kg` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.cartKey, -1)}
                        aria-label={`Decrease quantity of ${entry.name}`}
                        className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span className="font-mono font-bold text-cyan-300 w-5 text-center">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.cartKey, 1)}
                        aria-label={`Increase quantity of ${entry.name}`}
                        className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.cartKey, -entry.quantity)}
                        aria-label={`Remove ${entry.name} from cart`}
                        className="w-7 h-7 rounded bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-slate-800 pt-3 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Added Personal Mass:</span>
                <span className="text-cyan-300 font-bold">+{cartSummary.addedMassKg} kg</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Requisition Total:</span>
                <span className="text-amber-300 font-bold">
                  {formatDits(cartSummary.subtotalDits)}
                  {displayCurrency !== 'DIT' && ` (${formatInCurrency(cartSummary.subtotalDits, displayCurrency)})`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Projected Remaining:</span>
                <span className={`font-bold ${isOverBudget ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {formatDits(remainingAfterCheckout)}
                </span>
              </div>
            </div>

            {isOverBudget && (
              <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs space-y-2">
                <p className="text-rose-300 font-mono">
                  Cart exceeds dit-disk funds by {formatDits(Math.abs(remainingAfterCheckout))}.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    id="cart-overdraft"
                    type="checkbox"
                    checked={allowOverdraft}
                    onChange={(e) => setAllowOverdraft(e.target.checked)}
                    className="w-4 h-4 accent-amber-400"
                  />
                  <label htmlFor="cart-overdraft" className="text-slate-200 cursor-pointer">
                    GM Credit / Overdraft Override
                  </label>
                </div>
              </div>
            )}

            {checkoutFeedback && (
              <div
                role={checkoutFeedback.type === 'error' ? 'alert' : 'status'}
                className={`p-3 rounded-xl text-xs font-mono border flex items-start gap-2 ${
                  checkoutFeedback.type === 'error'
                    ? 'bg-rose-950/50 border-rose-500/50 text-rose-200'
                    : checkoutFeedback.type === 'warning'
                      ? 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                      : 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                }`}
              >
                {checkoutFeedback.type === 'success' ? (
                  <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{checkoutFeedback.text}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={cart.length === 0 || isCheckingOut || !activeChar}
              className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 disabled:opacity-50 text-slate-950 font-black font-mono text-xs uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>
                {isCheckingOut
                  ? 'AUTHORIZING...'
                  : `AUTHORIZE REQUISITION (${formatDits(cartSummary.subtotalDits)})`}
              </span>
            </button>
          </section>

          {/* Operative Locker / Owned Gear */}
          <section className="bg-[#0f1422] border border-cyan-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Backpack className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <h2 className="text-base font-bold font-['Orbitron'] text-white">
                  OPERATIVE LOCKER ({inventorySummary.totalItems})
                </h2>
              </div>
              <select
                aria-label="Return or resale rate"
                value={resaleRate}
                onChange={(e) => setResaleRate(Number(e.target.value))}
                className="px-2 py-1 bg-[#0a0d14] border border-slate-700 rounded-lg text-[11px] font-mono text-slate-300"
              >
                <option value={1.0}>100% Refund</option>
                <option value={0.5}>50% Resale</option>
              </select>
            </div>

            {activeInventory.length === 0 ? (
              <p className="text-xs font-mono text-slate-400 py-3">
                No outfitter items requisitioned for {activeChar?.name || 'this operative'} yet.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {activeInventory.map((inv) => {
                  const isEquipped =
                    (inv.combatWeaponId && activeChar?.vitals?.equippedWeaponId === inv.combatWeaponId) ||
                    (inv.combatArmorId && activeChar?.vitals?.equippedArmorId === inv.combatArmorId);

                  return (
                    <li
                      key={`${inv.id}::${inv.mode}`}
                      className="p-2.5 rounded-xl bg-[#0a0d14] border border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-white block truncate">
                            {inv.name} ×{inv.quantity || 1}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {inv.massKg > 0 && inv.isPersonalGear ? `${(inv.massKg * (inv.quantity || 1)).toFixed(2).replace(/\.00$/, '')} kg • ` : ''}
                            {formatDits(inv.unitCostDits)} ea
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(inv.combatWeaponId || inv.combatArmorId) && (
                            <button
                              type="button"
                              onClick={() => handleEquipInventoryItem(inv)}
                              className={`px-2 py-1 rounded text-[11px] font-mono font-bold cursor-pointer ${
                                isEquipped
                                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                                  : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700'
                              }`}
                            >
                              {isEquipped ? 'Equipped' : 'Equip'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSellInventoryItem(inv)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-950/70 text-amber-300 hover:text-rose-300 border border-slate-700 text-[11px] font-mono cursor-pointer"
                            title={`Return/Sell 1 for ${formatDits((inv.unitCostDits || 0) * resaleRate)}`}
                          >
                            Sell
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="border-t border-slate-800 pt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => navigate('/adventure')}
                className="px-2 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-[11px] font-mono flex items-center justify-center gap-1 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Adventure</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/life')}
                className="px-2 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg text-[11px] font-mono flex items-center justify-center gap-1 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Life ({inventorySummary.carriedMassKg}kg)</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/combat')}
                className="px-2 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-[11px] font-mono flex items-center justify-center gap-1 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Combat</span>
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Native <dialog> Modal: Currency Conversions, Planetary Supply/Demand & Transit Estimator */}
      <dialog
        ref={econDialogRef}
        className="shop-dialog"
        aria-labelledby={econDialogTitleId}
        {...({ closedby: 'any' })}
      >
        <div className="p-5 sm:p-6 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 block">
                Caudex Centia • Economics, Trade &amp; Starport Transit
              </span>
              <h1 id={econDialogTitleId} className="text-xl font-black font-['Orbitron'] text-white">
                TRADE PRICING, CURRENCY &amp; SPACE TRANSIT CALCULATOR
              </h1>
            </div>
            <button
              type="button"
              onClick={() => econDialogRef.current?.close()}
              aria-label="Close Trade Pricing & Transit Calculator"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 1. Canonical Currency Conversions */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-2">
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>Alliance Currency Conversions (Bolb, Dit, Free League Coin, Rupee)</span>
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-300 font-mono">
                    <th scope="col" className="px-3 py-2">From \ To</th>
                    <th scope="col" className="px-3 py-2">Bolb</th>
                    <th scope="col" className="px-3 py-2">Dit (Đ)</th>
                    <th scope="col" className="px-3 py-2">Free League Coin</th>
                    <th scope="col" className="px-3 py-2">Rupee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-mono">
                  {CONVERSION_MATRIX.map((row) => (
                    <tr key={row.from}>
                      <th scope="row" className="px-3 py-2 text-white font-semibold">{row.from}</th>
                      <td className="px-3 py-2">{row.bolb}</td>
                      <td className="px-3 py-2 text-amber-300">{row.dit}</td>
                      <td className="px-3 py-2">{row.flc}</td>
                      <td className="px-3 py-2">{row.rupee}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Supply & Demand Price Window Calculator */}
          <section className="space-y-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Scale className="w-4 h-4" aria-hidden="true" />
              <span>Planetary Supply &amp; Demand Price Modifier ({priceMultiplier.toFixed(2)}× Active)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label htmlFor="econ-trade-mode" className="font-mono text-slate-300">
                  Market Pricing Mode
                </label>
                <select
                  id="econ-trade-mode"
                  value={tradeMode}
                  onChange={(e) => setTradeMode(e.target.value)}
                  className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                >
                  {TRADE_PRICE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              {tradeMode === 'canonical_formula' && (
                <>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="econ-nd" className="font-mono text-slate-300">
                      Net Demand (N.D. = T.D. ± R.S.)
                    </label>
                    <input
                      id="econ-nd"
                      type="number"
                      min="1"
                      value={netDemand}
                      onChange={(e) => setNetDemand(Number(e.target.value))}
                      className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="econ-as" className="font-mono text-slate-300">
                      Actual Supply (A.S.)
                    </label>
                    <input
                      id="econ-as"
                      type="number"
                      min="0"
                      value={actualSupply}
                      onChange={(e) => setActualSupply(Number(e.target.value))}
                      className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1 sm:col-span-2">
                    <label htmlFor="econ-pw" className="font-mono text-slate-300">
                      Planetary Price Window (P.W., e.g. 0.25 = ±25%)
                    </label>
                    <input
                      id="econ-pw"
                      type="number"
                      step="0.05"
                      min="0"
                      max="2"
                      value={priceWindow}
                      onChange={(e) => setPriceWindow(Number(e.target.value))}
                      className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 3. Space Transport & Orbital Ferry Calculator (#10.23 & #10.24) */}
          <section className="space-y-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-2">
              <Rocket className="w-4 h-4" aria-hidden="true" />
              <span>Space Transport Passage Calculator (Tables #10.23 &amp; #10.24)</span>
            </h2>
            <p className="text-xs text-slate-400">
              Operative mass: <strong className="text-white">{bodyMassKg} kg</strong> body +{' '}
              <strong className="text-cyan-300">{inventorySummary.carriedMassKg} kg</strong> gear ={' '}
              <strong className="text-amber-300">{transitEstimate.totalMassKg} kg</strong> total passage mass.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label htmlFor="transit-route" className="font-mono text-slate-300">
                  Route / Service Type
                </label>
                <select
                  id="transit-route"
                  value={transitRouteId}
                  onChange={(e) => setTransitRouteId(e.target.value)}
                  className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                >
                  {TRANSIT_ROUTES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({r.rate} Đ/kg)
                    </option>
                  ))}
                </select>
              </div>
              {transitEstimate.route.usesGravitySquared ? (
                <div className="flex flex-col gap-1">
                  <label htmlFor="transit-g" className="font-mono text-slate-300">
                    Planetary Gravity (G)
                  </label>
                  <input
                    id="transit-g"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={transitGravityG}
                    onChange={(e) => setTransitGravityG(Number(e.target.value))}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <label htmlFor="transit-dist" className="font-mono text-slate-300">
                    {transitEstimate.route.unitLabel}
                  </label>
                  <input
                    id="transit-dist"
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={transitDistance}
                    onChange={(e) => setTransitDistance(Number(e.target.value))}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  />
                </div>
              )}

              {transitEstimate.route.usesClass && (
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label htmlFor="transit-class" className="font-mono text-slate-300">
                    Travel Class Multiplier (Table #10.24)
                  </label>
                  <select
                    id="transit-class"
                    value={transitClassId}
                    onChange={(e) => setTransitClassId(e.target.value)}
                    className="min-h-[40px] px-3 py-2 bg-[#0a0d14] border border-slate-700 rounded-lg text-white"
                  >
                    {TRAVEL_CLASS_MULTIPLIERS.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.label} ({tc.display})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-end sm:col-span-1">
                <button
                  type="button"
                  onClick={addTransitTicketToCart}
                  className="w-full min-h-[40px] px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold font-mono rounded-lg cursor-pointer"
                >
                  Add Ticket ({formatDits(transitEstimate.costDits)})
                </button>
              </div>
            </div>
          </section>

          {/* 4. Availability Code Reference */}
          <details className="rounded-xl border border-slate-800 p-3 text-xs">
            <summary className="font-mono font-bold text-cyan-300 cursor-pointer">
              Table #10.25 — Availability Code Reference (A–X)
            </summary>
            <dl className="mt-3 space-y-2 text-slate-300">
              {AVAILABILITY_CODES.map((ac) => (
                <div key={ac.code} className="flex gap-2">
                  <dt className="font-mono font-bold text-amber-300 shrink-0 w-6">{ac.code}</dt>
                  <dd>{ac.description}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </dialog>
    </div>
  );
}
