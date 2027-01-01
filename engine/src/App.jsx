import React, { Suspense, useState, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppErrorBoundary from './components/AppErrorBoundary';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import MachinaContextBar from './components/MachinaContextBar';
import MachinaMobileNav from './components/MachinaMobileNav';
import MachinaTutorial from './components/MachinaTutorial';
import FloatingDiceTray from './components/FloatingDiceTray';
import {
  TUTORIAL_STOPS,
  loadTutorialState,
  saveTutorialState,
  resetTutorialState,
  resolveTutorialToolId
} from './data/machinaTutorial';
import { setUserProperties, trackEnginePageView, trackEvent } from './utils/analytics';
import { lazyWithRetry } from './utils/errorRecovery';

const AuthModal = lazyWithRetry(() => import('./components/AuthModal'));
const GeminiKeyModal = lazyWithRetry(() => import('./components/GeminiKeyModal'));
const CharacterGenerator = lazyWithRetry(() => import('./components/CharacterGenerator'));
const ManualCharacterCreator = lazyWithRetry(() => import('./components/ManualCharacterCreator'));
const CharacterVault = lazyWithRetry(() => import('./components/CharacterVault'));
const UniverseDirectory = lazyWithRetry(() => import('./components/UniverseDirectory'));
const DiceRoller = lazyWithRetry(() => import('./components/DiceRoller'));
const CharacterSheetView = lazyWithRetry(() => import('./components/CharacterSheetView'));
const GeminiKeyPage = lazyWithRetry(() => import('./components/GeminiKeyPage'));
const TeamsDirectory = lazyWithRetry(() => import('./components/TeamsDirectory'));
const FlightCalculator = lazyWithRetry(() => import('./components/FlightCalculator'));
const CurrencyConverter = lazyWithRetry(() => import('./components/CurrencyConverter'));
const VehicleTravelCalculator = lazyWithRetry(() => import('./components/VehicleTravelCalculator'));
const CombatWizard = lazyWithRetry(() => import('./components/CombatWizard'));
const AdventureSetup = lazyWithRetry(() => import('./components/AdventureSetup'));
const AdventureStudioPage = lazyWithRetry(() => import('./components/adventures/AdventureStudioPage'));
const CharacterLife = lazyWithRetry(() => import('./components/CharacterLife'));
const GenesisShop = lazyWithRetry(() => import('./components/GenesisShop'));
const AdminDashboard = lazyWithRetry(() => import('./components/AdminDashboard'));
const McpConnectionPage = lazyWithRetry(() => import('./components/McpConnectionPage'));
const DigitalTapeConsole = lazyWithRetry(() => import('./components/tapes/DigitalTapeConsole'));
const TapeShelfView = lazyWithRetry(() => import('./components/tapes/TapeShelfView'));
const SideFlipUnlockPage = lazyWithRetry(() => import('./components/tapes/SideFlipUnlockPage'));

function RouteLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center py-20 min-h-[80vh]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="font-mono text-sm text-cyan-300">Loading Caudex Machina Module...</p>
      </div>
    </div>
  );
}

// Standalone Character Sheet Page component driven by route params and query params
function StandaloneCharacterRoute({ onSelectCharacter, onOpenShop }) {
  const { sheetId: paramSheetId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const storageKey = searchParams.get('storageKey');
  const sheetId = paramSheetId || searchParams.get('sheetId');

  const [character, setCharacter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadStandaloneCharacter() {
      if (storageKey) {
        try {
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            const [{ hydrateCharacter }, { updateCharacterShareMeta }] = await Promise.all([
              import('./data/chargenRules'),
              import('./utils/seoMeta')
            ]);
            const parsed = hydrateCharacter(JSON.parse(stored));
            if (!isCancelled) {
              setError(null);
              setCharacter(parsed);
              updateCharacterShareMeta(parsed, window.location.href);
              setLoading(false);
            }
            return;
          }
        } catch (err) {
          console.error('Error reading standalone sheet from localStorage:', err);
        }
      }

      if (sheetId) {
        try {
          const [
            { getCanonicalPersonalityById },
            { hydrateCharacter },
            { updateCharacterShareMeta }
          ] = await Promise.all([
            import('./data/universePersonalities'),
            import('./data/chargenRules'),
            import('./utils/seoMeta')
          ]);
          const canonical = getCanonicalPersonalityById(sheetId);
          if (canonical) {
            const hydratedCanonical = hydrateCharacter(canonical);
            if (!isCancelled) {
              setError(null);
              setCharacter(hydratedCanonical);
              updateCharacterShareMeta(hydratedCanonical, window.location.href);
              setLoading(false);
            }
            if (!authLoading) {
              try {
                const { resolveFullCharacterById } = await import('./services/characterService');
                const resolved = await resolveFullCharacterById(sheetId, { userUid: user?.uid });
                if (!isCancelled && resolved) {
                  const hydratedOverride = hydrateCharacter(resolved);
                  setCharacter(hydratedOverride);
                  updateCharacterShareMeta(hydratedOverride, window.location.href);
                }
              } catch (overrideErr) {
                console.debug('Canonical override check skipped:', overrideErr?.message || overrideErr);
              }
            }
            return;
          }

          if (authLoading) {
            if (!isCancelled) setLoading(true);
            return;
          }
          if (!isCancelled) {
            setLoading(true);
            setError(null);
          }
          const { resolveFullCharacterById } = await import('./services/characterService');
          const resolved = await resolveFullCharacterById(sheetId, { userUid: user?.uid });
          if (isCancelled) return;
          if (resolved) {
            const hydrated = hydrateCharacter(resolved);
            setError(null);
            setCharacter(hydrated);
            updateCharacterShareMeta(hydrated, window.location.href);
          } else {
            setError(
              user
                ? 'Character record not found or is private.'
                : 'Character record not found or requires authentication.'
            );
          }
          setLoading(false);
        } catch (err) {
          if (!isCancelled) {
            console.error('Error fetching character for standalone sheet:', err);
            setError('Unable to load character record.');
            setLoading(false);
          }
        }
      } else {
        setLoading(false);
      }
    }

    loadStandaloneCharacter();

    return () => {
      isCancelled = true;
      import('./utils/seoMeta')
        .then(({ updateCharacterShareMeta }) => updateCharacterShareMeta(null))
        .catch(() => {});
    };
  }, [sheetId, storageKey, user, authLoading]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 min-h-[85vh]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="font-mono text-sm text-cyan-300">Retrieving Genesis Character Sheet...</p>
        </div>
      </div>
    );
  }

  if (error || !character) {
    return (
      <div className="flex-1 flex items-center justify-center py-20 min-h-[85vh]">
        <div className="text-center space-y-4 max-w-md px-4">
          <p className="font-mono text-sm text-rose-400">{error || 'Character record could not be found.'}</p>
          <button
            onClick={() => navigate('/vault')}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-black font-semibold text-xs rounded transition"
          >
            Return to Character Vault
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="w-full mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/universe')}
            className="flex items-center space-x-2 text-xs font-mono text-cyan-400 hover:text-cyan-300 transition cursor-pointer"
          >
            <span>← Browse Universe Personalities</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/vault')}
            className="flex items-center space-x-2 text-xs font-mono text-slate-400 hover:text-cyan-300 transition cursor-pointer"
          >
            <span>My Vault</span>
          </button>
        </div>
        <span className="text-xs font-mono text-slate-500">Standalone Character Record</span>
      </div>
      <CharacterSheetView
        character={character}
        onClose={() => navigate('/vault')}
        onOpenShop={onOpenShop}
        isStandalone={true}
      />
    </div>
  );
}

// Teams Route wrapper to support /teams and /teams/:teamId
function TeamsRouteWrapper({ onSelectCharacter, onOpenAuth }) {
  const { teamId: paramTeamId } = useParams();
  const [searchParams] = useSearchParams();
  const initialTeamId = paramTeamId || searchParams.get('teamId') || null;
  const initialView = searchParams.get('view') || null;

  return (
    <TeamsDirectory
      onSelectCharacter={onSelectCharacter}
      onOpenAuth={onOpenAuth}
      initialTeamId={initialTeamId}
      initialView={initialView}
    />
  );
}

function AppContent() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  const [isSelectedLoading, setIsSelectedLoading] = useState(false);
  const [isGeminiKeyOpen, setIsGeminiKeyOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem('genesis_theme');
      if (stored) return stored;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'theme-dark';
      }
    } catch {}
    return 'theme-dark';
  });

  // Determine current active tab from React Router location
  const currentPath = location.pathname.replace(/^\//, '') || 'generator';
  const activeTab = currentPath.split('/')[0] || 'generator';

  // Just-in-Time Machina Tutorial state (localStorage only)
  const [tutorialState, setTutorialState] = useState(() => loadTutorialState());
  const [tutorialMode, setTutorialMode] = useState(null); // null | 'welcome' | 'jit' | 'tour' | 'hub'
  const [tourIndex, setTourIndex] = useState(0);
  const lastTrackedTutorialKeyRef = useRef('');
  const tutorialToolId = resolveTutorialToolId(location.pathname);

  const isTutorialSuppressed =
    (activeTab === 'dice' && searchParams.get('popup') === '1') ||
    activeTab === 'share' ||
    activeTab === 'character' ||
    activeTab === 'admin';

  useEffect(() => {
    if (isTutorialSuppressed) return;
    if (!tutorialState.hasSeenWelcome) {
      setTutorialMode('welcome');
      return;
    }
    if (tutorialMode === 'tour' || tutorialMode === 'hub') return;
    if (tutorialState.jitEnabled && tutorialToolId && !tutorialState.seenTools.includes(tutorialToolId)) {
      setTutorialMode('jit');
    } else if (tutorialMode === 'jit') {
      setTutorialMode(null);
    }
  }, [
    location.pathname,
    isTutorialSuppressed,
    tutorialState.hasSeenWelcome,
    tutorialState.jitEnabled,
    tutorialState.seenTools,
    tutorialToolId,
    tutorialMode
  ]);

  // GA4 screen/step impression tracking (deduplicated per active tutorial surface)
  useEffect(() => {
    if (!tutorialMode || isTutorialSuppressed) {
      lastTrackedTutorialKeyRef.current = '';
      return;
    }
    const activeStop = tutorialMode === 'tour' ? TUTORIAL_STOPS[tourIndex] : null;
    const key =
      tutorialMode === 'tour'
        ? `tour:${tourIndex}:${activeStop?.id || ''}`
        : `${tutorialMode}:${tutorialToolId || ''}`;
    if (lastTrackedTutorialKeyRef.current === key) return;
    lastTrackedTutorialKeyRef.current = key;

    if (tutorialMode === 'welcome') {
      trackEvent('machina_tutorial_welcome_view', {
        tool_id: tutorialToolId || 'generator'
      });
    } else if (tutorialMode === 'jit' && tutorialToolId) {
      trackEvent('machina_tutorial_step', {
        mode: 'jit',
        tool_id: tutorialToolId,
        step_index: TUTORIAL_STOPS.findIndex((s) => s.id === tutorialToolId) + 1,
        action: 'view'
      });
    } else if (tutorialMode === 'tour' && activeStop) {
      trackEvent('machina_tutorial_step', {
        mode: 'tour',
        tool_id: activeStop.id,
        step_index: tourIndex + 1,
        action: 'view'
      });
    }
  }, [tutorialMode, tourIndex, tutorialToolId, isTutorialSuppressed]);

  const markToolSeen = (toolId, extra = {}) => {
    setTutorialState((prev) => {
      const wasAllSeen = prev.seenTools.length >= TUTORIAL_STOPS.length;
      const seenTools = toolId && !prev.seenTools.includes(toolId)
        ? [...prev.seenTools, toolId]
        : prev.seenTools;
      const next = { ...prev, ...extra, seenTools };
      saveTutorialState(next);
      if (!wasAllSeen && seenTools.length >= TUTORIAL_STOPS.length) {
        trackEvent('tutorial_complete', {
          mode: tutorialMode === 'tour' ? 'tour' : 'jit',
          seen_count: seenTools.length
        });
      }
      return next;
    });
  };

  const handleOpenTutorialHub = (source = 'context_bar') => {
    trackEvent('machina_tutorial_hub_open', {
      source,
      seen_count: tutorialState.seenTools.length
    });
    setTutorialMode('hub');
  };

  const handleEnableJit = () => {
    trackEvent('tutorial_begin', {
      mode: 'jit',
      entry_point: 'welcome_modal',
      tool_id: tutorialToolId || 'generator'
    });
    setTutorialState((prev) => {
      const next = { ...prev, hasSeenWelcome: true, jitEnabled: true };
      saveTutorialState(next);
      return next;
    });
    setTutorialMode(tutorialToolId ? 'jit' : null);
  };

  const handleSkipWelcome = () => {
    trackEvent('machina_tutorial_step', {
      mode: 'welcome',
      tool_id: tutorialToolId || 'generator',
      step_index: 0,
      action: 'skip'
    });
    setTutorialState((prev) => {
      const next = { ...prev, hasSeenWelcome: true, jitEnabled: false };
      saveTutorialState(next);
      return next;
    });
    setTutorialMode(null);
  };

  const handleStartTour = () => {
    const entryPoint = tutorialMode === 'hub' ? 'tour_hub' : 'welcome_modal';
    const first = TUTORIAL_STOPS[0];
    trackEvent('tutorial_begin', {
      mode: 'tour',
      entry_point: entryPoint,
      tool_id: first.id
    });
    markToolSeen(first.id, { hasSeenWelcome: true });
    setTourIndex(0);
    setTutorialMode('tour');
    navigate(first.route);
  };

  const handleTourStep = (nextIdx) => {
    const clamped = Math.max(0, Math.min(nextIdx, TUTORIAL_STOPS.length - 1));
    const stop = TUTORIAL_STOPS[clamped];
    trackEvent('machina_tutorial_step', {
      mode: 'tour',
      tool_id: stop.id,
      step_index: clamped + 1,
      action: clamped >= tourIndex ? 'next' : 'back'
    });
    markToolSeen(stop.id, { hasSeenWelcome: true });
    setTourIndex(clamped);
    navigate(stop.route);
  };

  const handleDismissTutorialCard = () => {
    if (tutorialMode === 'jit' && tutorialToolId) {
      trackEvent('machina_tutorial_step', {
        mode: 'jit',
        tool_id: tutorialToolId,
        step_index: TUTORIAL_STOPS.findIndex((s) => s.id === tutorialToolId) + 1,
        action: 'got_it'
      });
      markToolSeen(tutorialToolId);
    } else if (tutorialMode === 'tour') {
      const stop = TUTORIAL_STOPS[tourIndex];
      if (stop) markToolSeen(stop.id);
      if (tourIndex === TUTORIAL_STOPS.length - 1) {
        trackEvent('tutorial_complete', {
          mode: 'tour',
          seen_count: Math.min(TUTORIAL_STOPS.length, tutorialState.seenTools.length + 1)
        });
      } else {
        trackEvent('machina_tutorial_step', {
          mode: 'tour',
          tool_id: stop?.id || 'unknown',
          step_index: tourIndex + 1,
          action: 'skip'
        });
      }
    }
    setTutorialMode(null);
  };

  const handleJumpToTutorialTool = (stop) => {
    trackEvent('machina_tutorial_step', {
      mode: 'jit',
      tool_id: stop.id,
      step_index: TUTORIAL_STOPS.findIndex((s) => s.id === stop.id) + 1,
      action: 'jump'
    });
    setTutorialState((prev) => {
      const next = { ...prev, hasSeenWelcome: true };
      saveTutorialState(next);
      return next;
    });
    navigate(stop.route);
    setTutorialMode('jit');
  };

  const handleToggleJit = (enabled) => {
    trackEvent('machina_tutorial_jit_toggle', { enabled: Boolean(enabled) });
    setTutorialState((prev) => {
      const next = { ...prev, hasSeenWelcome: true, jitEnabled: enabled };
      saveTutorialState(next);
      return next;
    });
  };

  const handleResetTips = () => {
    trackEvent('machina_tutorial_reset', {
      previous_seen_count: tutorialState.seenTools.length
    });
    const fresh = resetTutorialState();
    setTutorialState(fresh);
    setTutorialMode(tutorialToolId ? 'jit' : null);
  };

  // Sync theme with document class and localStorage
  useEffect(() => {
    const isDark = theme === 'theme-dark';
    if (isDark) {
      document.documentElement.classList.add('theme-dark', 'dark');
      document.documentElement.classList.remove('theme-light', 'light');
      if (document.body) {
        document.body.classList.add('theme-dark', 'dark');
        document.body.classList.remove('theme-light', 'light');
      }
    } else {
      document.documentElement.classList.add('theme-light', 'light');
      document.documentElement.classList.remove('theme-dark', 'dark');
      if (document.body) {
        document.body.classList.add('theme-light', 'light');
        document.body.classList.remove('theme-dark', 'dark');
      }
    }
    try {
      localStorage.setItem('genesis_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'theme-dark' ? 'theme-light' : 'theme-dark';
      const themeMode = next === 'theme-dark' ? 'dark' : 'light';
      trackEvent('theme_toggle', { surface: 'machina', theme_mode: themeMode });
      setUserProperties({ preferred_theme: themeMode });
      return next;
    });
  };

  // Dispatch normalized SPA page_view & document.title update on every route transition
  useEffect(() => {
    trackEnginePageView(location.pathname);
  }, [location.pathname]);

  // Backward compatibility: handle legacy hash links (/#vault, /#universe, /#sheet, etc.)
  useEffect(() => {
    const hash = window.location.hash;
    const storageKey = searchParams.get('storageKey');
    const sheetId = searchParams.get('sheetId');
    const teamParam = searchParams.get('teamId');
    const authParam = searchParams.get('auth');
    const logoutParam = searchParams.get('logout');

    if (logoutParam === '1') {
      logout();
      navigate(location.pathname, { replace: true });
      return;
    }
    if (authParam === '1') {
      setIsAuthOpen(true);
    }

    if (hash === '#sheet' || storageKey || (sheetId && !location.pathname.includes('/character'))) {
      if (sheetId) {
        navigate(`/character/${encodeURIComponent(sheetId)}`, { replace: true });
      } else if (storageKey) {
        navigate(`/character/local?storageKey=${encodeURIComponent(storageKey)}`, { replace: true });
      }
    } else if (teamParam && !location.pathname.startsWith('/teams')) {
      navigate(`/teams/${encodeURIComponent(teamParam)}`, { replace: true });
    } else if (hash === '#generator' || hash === '#chargen') {
      navigate('/generator', { replace: true });
    } else if (hash === '#universe' || hash === '#personalities') {
      navigate('/universe', { replace: true });
    } else if (hash === '#vault') {
      navigate('/vault', { replace: true });
    } else if (hash === '#teams' || hash === '#squads') {
      navigate('/teams', { replace: true });
    } else if (hash === '#adventure' || hash === '#adventure-setup') {
      navigate('/adventure', { replace: true });
    } else if (hash === '#life' || hash === '#character-life') {
      navigate('/life', { replace: true });
    } else if (hash === '#dice' || hash === '#dicetray') {
      navigate('/dice', { replace: true });
    } else if (hash === '#flight' || hash === '#navigation' || hash === '#astrogation') {
      navigate('/flight', { replace: true });
    } else if (hash === '#currency' || hash === '#economics') {
      navigate('/currency', { replace: true });
    } else if (hash === '#travel' || hash === '#vehicles') {
      navigate('/travel', { replace: true });
    } else if (hash === '#combat' || hash === '#wizard') {
      navigate('/combat', { replace: true });
    } else if (hash === '#shop' || hash === '#outfitter' || hash === '#store') {
      navigate('/shop', { replace: true });
    } else if (hash === '#ai-key' || hash === '#key') {
      navigate('/ai-key', { replace: true });
    } else if (hash === '#mcp') {
      navigate('/mcp', { replace: true });
    } else if (hash === '#admin') {
      navigate('/admin', { replace: true });
    }
  }, []);

  // Robust handler to open character modal with full faithful character record
  const handleOpenCharacterModal = async (charOrStub) => {
    if (!charOrStub) return;

    const [{ resolveFullCharacterById, mergeWithLocalShopState }, { hydrateCharacter }] = await Promise.all([
      import('./services/characterService'),
      import('./data/chargenRules')
    ]);

    const initialHydrated = hydrateCharacter(mergeWithLocalShopState(charOrStub));
    trackEvent('character_sheet_view', {
      engine_module: 'sheet',
      species: initialHydrated?.raceKey || 'unknown',
      control_mode: initialHydrated?.controlMode || 'pc'
    });
    const charId = charOrStub.id || charOrStub.characterId;
    if (!charId || String(charId).startsWith('starter-') || charId === 'draft-character') {
      setSelectedCharacter(initialHydrated);
      return;
    }

    setIsSelectedLoading(true);
    setSelectedCharacter(initialHydrated);

    try {
      const targetOwnerUid = charOrStub.ownerUid || charOrStub.userId || charOrStub.authorId || user?.uid;
      const fullDoc = await resolveFullCharacterById(charId, {
        userUid: user?.uid,
        ownerUid: targetOwnerUid,
        fallbackStub: charOrStub
      });

      if (fullDoc) {
        setSelectedCharacter(hydrateCharacter(fullDoc));
      } else {
        setSelectedCharacter(initialHydrated);
      }
    } catch (err) {
      console.error('Error fetching character for modal view:', err);
    } finally {
      setIsSelectedLoading(false);
    }
  };

  const handleOpenShopForCharacter = (charData) => {
    try {
      if (charData) {
        const key = charData.id === 'draft-character' ? 'genesis_shop_draft_character' : 'genesis_shop_target_char';
        sessionStorage.setItem(key, JSON.stringify(charData));
      }
    } catch (err) {
      console.warn('Could not store shop handoff character:', err);
    }
    setSelectedCharacter(null);
    setIsSelectedLoading(false);
    if (charData?.id === 'draft-character') {
      navigate('/shop?source=draft');
    } else if (charData?.id) {
      navigate(`/shop?characterId=${encodeURIComponent(charData.id)}`);
    } else {
      navigate('/shop');
    }
  };

  const handleTabChange = (tab) => {
    navigate(`/${tab}`);
  };

  const isDicePopupWindow =
    activeTab === 'dice' && searchParams.get('popup') === '1';

  if (isDicePopupWindow) {
    return (
      <div className="site min-h-screen bg-[#070a12] text-slate-100 flex flex-col font-['Rajdhani'] p-3 sm:p-4">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-cyan-400 font-['Orbitron'] text-xs font-bold tracking-wider">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span>GENESIS DICE TRAY • POP-OUT</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="text-[11px] font-mono px-2 py-1 rounded border border-slate-700 text-slate-300 hover:border-cyan-400"
          >
            {theme === 'theme-dark' ? 'Light Theme' : 'Dark Theme'}
          </button>
        </div>
        <AppErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <DiceRoller isPopupWindow={true} />
          </Suspense>
        </AppErrorBoundary>
      </div>
    );
  }

  const isTapesRoute = location.pathname.startsWith('/tapes');

  if (isTapesRoute) {
    return (
      <>
        <AppErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route
                path="/tapes"
                element={
                  <TapeShelfView
                    onOpenAuth={() => setIsAuthOpen(true)}
                    onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
                  />
                }
              />
              <Route
                path="/tapes/plans"
                element={<SideFlipUnlockPage isPlansRoute={true} />}
              />
              <Route
                path="/tapes/:tapeSlug/unlock"
                element={<SideFlipUnlockPage />}
              />
              <Route
                path="/tapes/:tapeSlug"
                element={
                  <DigitalTapeConsole
                    onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
                  />
                }
              />
            </Routes>
          </Suspense>
        </AppErrorBoundary>

        {isAuthOpen && (
          <AppErrorBoundary compact={true} onReset={() => setIsAuthOpen(false)}>
            <Suspense fallback={null}>
              <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
            </Suspense>
          </AppErrorBoundary>
        )}

        {isGeminiKeyOpen && (
          <AppErrorBoundary compact={true} onReset={() => setIsGeminiKeyOpen(false)}>
            <Suspense fallback={null}>
              <GeminiKeyModal
                isOpen={isGeminiKeyOpen}
                onClose={() => setIsGeminiKeyOpen(false)}
                onOpenAuth={() => setIsAuthOpen(true)}
              />
            </Suspense>
          </AppErrorBoundary>
        )}
      </>
    );
  }

  return (
    <div className="site min-h-screen overflow-x-hidden bg-[#070a12] text-slate-100 flex flex-col font-['Rajdhani'] selection:bg-cyan-500 selection:text-black">
      {/* Site Header matching genesisrpg.com */}
      <SiteHeader
        theme={theme}
        toggleTheme={toggleTheme}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenGeminiKey={() => navigate('/ai-key')}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
      />

      {/* Main Content Area via React Router Routes */}
      <main className="flex-1 outer py-6 md:py-8 pb-24 md:pb-8">
        <div className="inner">
          <MachinaContextBar
            pathname={location.pathname}
            onOpenTutorial={() => handleOpenTutorialHub('context_bar')}
          />
          <AppErrorBoundary>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
            <Route
              path="/"
              element={
                <CharacterGenerator
                  onSaveSuccess={() => navigate('/vault')}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onOpenShop={handleOpenShopForCharacter}
                  onOpenManual={() => navigate('/manual')}
                />
              }
            />
            <Route
              path="/generator"
              element={
                <CharacterGenerator
                  onSaveSuccess={() => navigate('/vault')}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onOpenShop={handleOpenShopForCharacter}
                  onOpenManual={() => navigate('/manual')}
                />
              }
            />
            <Route
              path="/manual"
              element={
                <ManualCharacterCreator
                  onSaveSuccess={() => navigate('/vault')}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onOpenShop={handleOpenShopForCharacter}
                />
              }
            />
            <Route
              path="/create"
              element={
                <ManualCharacterCreator
                  onSaveSuccess={() => navigate('/vault')}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onOpenShop={handleOpenShopForCharacter}
                />
              }
            />
            <Route
              path="/universe"
              element={<UniverseDirectory onSelectCharacter={handleOpenCharacterModal} />}
            />
            <Route
              path="/personalities"
              element={<UniverseDirectory onSelectCharacter={handleOpenCharacterModal} />}
            />
            <Route
              path="/vault"
              element={
                <CharacterVault
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onOpenManual={() => navigate('/manual')}
                  onEditCharacter={(char) => navigate(`/manual?edit=${encodeURIComponent(char.id)}`)}
                />
              }
            />
            <Route
              path="/teams"
              element={<TeamsRouteWrapper onSelectCharacter={handleOpenCharacterModal} onOpenAuth={() => setIsAuthOpen(true)} />}
            />
            <Route
              path="/squads"
              element={<TeamsRouteWrapper onSelectCharacter={handleOpenCharacterModal} onOpenAuth={() => setIsAuthOpen(true)} />}
            />
            <Route
              path="/teams/:teamId"
              element={<TeamsRouteWrapper onSelectCharacter={handleOpenCharacterModal} onOpenAuth={() => setIsAuthOpen(true)} />}
            />
            <Route
              path="/adventure"
              element={
                <AdventureSetup
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/adventure/studio"
              element={
                <AdventureStudioPage
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/life"
              element={
                <CharacterLife
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/character-life"
              element={
                <CharacterLife
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/dice"
              element={<DiceRoller />}
            />
            <Route
              path="/flight"
              element={<FlightCalculator />}
            />
            <Route
              path="/currency"
              element={<CurrencyConverter />}
            />
            <Route
              path="/travel"
              element={<VehicleTravelCalculator />}
            />
            <Route
              path="/navigation"
              element={<FlightCalculator />}
            />
            <Route
              path="/combat"
              element={<CombatWizard />}
            />
            <Route
              path="/shop"
              element={
                <GenesisShop
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/outfitter"
              element={
                <GenesisShop
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/ai-key"
              element={<GeminiKeyPage onOpenAuth={() => setIsAuthOpen(true)} />}
            />
            <Route
              path="/mcp"
              element={<McpConnectionPage />}
            />
            <Route
              path="/admin"
              element={
                <AdminDashboard
                  onSelectCharacter={handleOpenCharacterModal}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              }
            />
            <Route
              path="/character/:sheetId"
              element={<StandaloneCharacterRoute onSelectCharacter={handleOpenCharacterModal} onOpenShop={handleOpenShopForCharacter} />}
            />
            <Route
              path="/character/local"
              element={<StandaloneCharacterRoute onSelectCharacter={handleOpenCharacterModal} onOpenShop={handleOpenShopForCharacter} />}
            />
            <Route
              path="/share/team/:teamId"
              element={<TeamsRouteWrapper onSelectCharacter={handleOpenCharacterModal} onOpenAuth={() => setIsAuthOpen(true)} />}
            />
            <Route
              path="/share/:sheetId"
              element={<StandaloneCharacterRoute onSelectCharacter={handleOpenCharacterModal} onOpenShop={handleOpenShopForCharacter} />}
            />
            <Route
              path="*"
              element={<CharacterGenerator onSaveSuccess={() => navigate('/vault')} />}
            />
              </Routes>
            </Suspense>
          </AppErrorBoundary>
        </div>
      </main>

      {/* Selected Character Sheet Modal Overlay */}
      {selectedCharacter && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto p-2 sm:p-6 md:p-8 flex justify-center">
          <div className="max-w-6xl w-full my-auto relative">
            {isSelectedLoading && (
              <div className="absolute top-4 right-16 z-50 flex items-center space-x-2 bg-slate-900/90 border border-cyan-500/40 rounded-lg px-3 py-1.5 text-xs font-mono text-cyan-300 backdrop-blur">
                <div className="w-3.5 h-3.5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                <span>Synchronizing Full Record...</span>
              </div>
            )}
            <AppErrorBoundary
              compact={true}
              onReset={() => {
                setSelectedCharacter(null);
                setIsSelectedLoading(false);
              }}
            >
              <Suspense fallback={<RouteLoadingFallback />}>
                <CharacterSheetView
                  character={selectedCharacter}
                  onClose={() => {
                    setSelectedCharacter(null);
                    setIsSelectedLoading(false);
                  }}
                  onOpenShop={handleOpenShopForCharacter}
                  isStandalone={false}
                />
              </Suspense>
            </AppErrorBoundary>
          </div>
        </div>
      )}

      {/* Site Footer matching genesisrpg.com */}
      <SiteFooter onOpenTutorial={() => handleOpenTutorialHub('footer')} />

      {/* Just-in-Time Machina Tutorial (Welcome Modal, Coach Cards, Tutorial Hub) */}
      <MachinaTutorial
        mode={tutorialMode}
        activeToolId={tutorialToolId}
        tourIndex={tourIndex}
        tutorialState={tutorialState}
        onStartTour={handleStartTour}
        onEnableJit={handleEnableJit}
        onSkipWelcome={handleSkipWelcome}
        onDismissCard={handleDismissTutorialCard}
        onTourStep={handleTourStep}
        onOpenHub={() => handleOpenTutorialHub('jit_card')}
        onCloseHub={() => setTutorialMode(null)}
        onJumpToTool={handleJumpToTutorialTool}
        onToggleJit={handleToggleJit}
        onResetTips={handleResetTips}
      />

      {/* Persistent Draggable Floating Dice Tray */}
      <FloatingDiceTray suppressed={isDicePopupWindow} />

      {/* Mobile Bottom Thumb-Zone Navigation Bar (md:hidden) */}
      <MachinaMobileNav activeTab={activeTab} />

      {/* Authentication Modal */}
      {isAuthOpen && (
        <AppErrorBoundary compact={true} onReset={() => setIsAuthOpen(false)}>
          <Suspense fallback={null}>
            <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
          </Suspense>
        </AppErrorBoundary>
      )}

      {/* Gemini API Key Configuration Modal */}
      {isGeminiKeyOpen && (
        <AppErrorBoundary compact={true} onReset={() => setIsGeminiKeyOpen(false)}>
          <Suspense fallback={null}>
            <GeminiKeyModal
              isOpen={isGeminiKeyOpen}
              onClose={() => setIsGeminiKeyOpen(false)}
              onOpenAuth={() => setIsAuthOpen(true)}
            />
          </Suspense>
        </AppErrorBoundary>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
