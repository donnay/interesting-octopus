import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import MachinaContextBar from './components/MachinaContextBar';
import FloatingDiceTray from './components/FloatingDiceTray';
import { setUserProperties, trackEnginePageView, trackEvent } from './utils/analytics';

const AuthModal = lazy(() => import('./components/AuthModal'));
const GeminiKeyModal = lazy(() => import('./components/GeminiKeyModal'));
const CharacterGenerator = lazy(() => import('./components/CharacterGenerator'));
const ManualCharacterCreator = lazy(() => import('./components/ManualCharacterCreator'));
const CharacterVault = lazy(() => import('./components/CharacterVault'));
const UniverseDirectory = lazy(() => import('./components/UniverseDirectory'));
const DiceRoller = lazy(() => import('./components/DiceRoller'));
const CharacterSheetView = lazy(() => import('./components/CharacterSheetView'));
const GeminiKeyPage = lazy(() => import('./components/GeminiKeyPage'));
const TeamsDirectory = lazy(() => import('./components/TeamsDirectory'));
const FlightCalculator = lazy(() => import('./components/FlightCalculator'));
const CombatWizard = lazy(() => import('./components/CombatWizard'));
const AdventureSetup = lazy(() => import('./components/AdventureSetup'));
const CharacterLife = lazy(() => import('./components/CharacterLife'));
const GenesisShop = lazy(() => import('./components/GenesisShop'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const McpConnectionPage = lazy(() => import('./components/McpConnectionPage'));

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
    } catch (e) {}
    return 'theme-dark';
  });

  // Determine current active tab from React Router location
  const currentPath = location.pathname.replace(/^\//, '') || 'generator';
  const activeTab = currentPath.split('/')[0] || 'generator';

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
    } catch (e) {}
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
        navigate(`/character/${sheetId}`, { replace: true });
      } else if (storageKey) {
        navigate(`/character/local?storageKey=${storageKey}`, { replace: true });
      }
    } else if (teamParam && !location.pathname.startsWith('/teams')) {
      navigate(`/teams/${teamParam}`, { replace: true });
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
        <Suspense fallback={<RouteLoadingFallback />}>
          <DiceRoller isPopupWindow={true} />
        </Suspense>
      </div>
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
      <main className="flex-1 outer py-8">
        <div className="inner">
          <MachinaContextBar pathname={location.pathname} />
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
          </div>
        </div>
      )}

      {/* Site Footer matching genesisrpg.com */}
      <SiteFooter />

      {/* Persistent Draggable Floating Dice Tray */}
      <FloatingDiceTray suppressed={isDicePopupWindow} />

      {/* Authentication Modal */}
      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
        </Suspense>
      )}

      {/* Gemini API Key Configuration Modal */}
      {isGeminiKeyOpen && (
        <Suspense fallback={null}>
          <GeminiKeyModal
            isOpen={isGeminiKeyOpen}
            onClose={() => setIsGeminiKeyOpen(false)}
            onOpenAuth={() => setIsAuthOpen(true)}
          />
        </Suspense>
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
