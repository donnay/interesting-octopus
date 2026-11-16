import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import CharacterGenerator from './components/CharacterGenerator';
import CharacterVault from './components/CharacterVault';
import UniverseDirectory from './components/UniverseDirectory';
import DiceRoller from './components/DiceRoller';
import AuthModal from './components/AuthModal';
import CharacterSheetView from './components/CharacterSheetView';
import GeminiKeyModal from './components/GeminiKeyModal';
import TeamsDirectory from './components/TeamsDirectory';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import { getCharacterById, getPublicCharacterById } from './services/characterService';
import { hydrateCharacter } from './data/chargenRules';
import { updateCharacterShareMeta } from './utils/seoMeta';
import { Dices, Layers, Key, Globe, Users } from 'lucide-react';

function AppContent() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('generator');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  const [isSelectedLoading, setIsSelectedLoading] = useState(false);
  const [standaloneSheet, setStandaloneSheet] = useState(null);
  const [isStandaloneLoading, setIsStandaloneLoading] = useState(false);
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
    setTheme((prev) => (prev === 'theme-dark' ? 'theme-light' : 'theme-dark'));
  };

  // Robust handler to open character modal with full faithful character record
  const handleOpenCharacterModal = async (charOrStub) => {
    if (!charOrStub) return;

    // If already fully hydrated with attributes, display immediately
    if (charOrStub.attributes && Object.keys(charOrStub.attributes).length > 0) {
      setSelectedCharacter(hydrateCharacter(charOrStub));
      return;
    }

    const charId = charOrStub.id || charOrStub.characterId;
    if (!charId) {
      setSelectedCharacter(hydrateCharacter(charOrStub));
      return;
    }

    setIsSelectedLoading(true);
    // Put a placeholder with basic known data so the modal opens with context
    setSelectedCharacter(hydrateCharacter(charOrStub));

    try {
      // 1. Try public_characters first
      let fullDoc = await getPublicCharacterById(charId);

      // 2. If not public and user is author, fetch from user vault
      if (!fullDoc && user && (charOrStub.userId === user.uid || !charOrStub.userId)) {
        fullDoc = await getCharacterById(user.uid, charId);
      }

      if (fullDoc) {
        setSelectedCharacter(hydrateCharacter(fullDoc));
      } else {
        // Fallback: keep existing hydrated stub
        setSelectedCharacter(hydrateCharacter(charOrStub));
      }
    } catch (err) {
      console.error('Error fetching character for modal view:', err);
    } finally {
      setIsSelectedLoading(false);
    }
  };

  // Check for standalone sheet view parameters in URL (e.g. ?sheetId=...&storageKey=...#sheet)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const pathname = window.location.pathname;
    const storageKey = urlParams.get('storageKey');
    let sheetId = urlParams.get('sheetId');
    const teamParam = urlParams.get('teamId');

    // Check for tab route / parameters from URL hash or query params
    const tabParam = urlParams.get('tab');
    if (tabParam === 'generator' || hash === '#generator' || hash === '#chargen') {
      setActiveTab('generator');
    } else if (tabParam === 'universe' || hash === '#universe') {
      setActiveTab('universe');
    } else if (tabParam === 'vault' || hash === '#vault') {
      setActiveTab('vault');
    } else if (teamParam || tabParam === 'teams' || hash === '#teams' || pathname.startsWith('/teams')) {
      setActiveTab('teams');
    } else if (tabParam === 'dice' || hash === '#dice' || hash === '#dicetray') {
      setActiveTab('dice');
    }

    // Also parse /share/:sheetId if reached via direct link or pushState
    if (!sheetId && pathname.startsWith('/share/')) {
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && parts[0] === 'share') {
        sheetId = parts[1];
      }
    }

    if (hash === '#sheet' || storageKey || sheetId || pathname.startsWith('/share/')) {
      if (storageKey) {
        try {
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            const parsedChar = hydrateCharacter(JSON.parse(stored));
            setStandaloneSheet(parsedChar);
            updateCharacterShareMeta(parsedChar, window.location.href);
            return;
          }
        } catch (err) {
          console.error('Error reading standalone sheet from localStorage:', err);
        }
      }

      // If not in localStorage but sheetId exists:
      // 1. Try public_characters first (accessible to everyone without requiring auth)
      // 2. If not found or if user is signed in, try fetching from user's private vault
      if (sheetId) {
        setIsStandaloneLoading(true);

        getPublicCharacterById(sheetId)
          .then((pubChar) => {
            if (pubChar) {
              const hydrated = hydrateCharacter(pubChar);
              setStandaloneSheet(hydrated);
              updateCharacterShareMeta(hydrated, window.location.href);
              return;
            }
            if (user) {
              return getCharacterById(user.uid, sheetId).then((userChar) => {
                if (userChar) {
                  const hydrated = hydrateCharacter(userChar);
                  setStandaloneSheet(hydrated);
                  updateCharacterShareMeta(hydrated, window.location.href);
                }
              });
            }
          })
          .catch((err) => console.error('Error fetching character for standalone sheet:', err))
          .finally(() => setIsStandaloneLoading(false));
      }
    } else {
      updateCharacterShareMeta(null);
    }
  }, [user]);

  // If viewing in standalone sheet mode, render full page character sheet
  if (standaloneSheet) {
    return (
      <div className="min-h-screen bg-[#070a12] text-slate-100 flex flex-col font-['Rajdhani'] selection:bg-cyan-500 selection:text-black p-4 sm:p-6 md:p-8">
        <div className="max-w-5xl mx-auto w-full mb-4 flex items-center justify-between">
          <a
            href="/"
            className="flex items-center space-x-2 text-xs font-mono text-cyan-400 hover:text-cyan-300 transition"
          >
            <span>← Return to Genesis Engine</span>
          </a>
          <span className="text-xs font-mono text-slate-500">Standalone Character Record</span>
        </div>
        <CharacterSheetView
          character={standaloneSheet}
          onClose={() => {
            setStandaloneSheet(null);
            updateCharacterShareMeta(null);
            // Clean URL query params if returning
            window.history.pushState({}, '', window.location.pathname);
          }}
          isStandalone={true}
        />
      </div>
    );
  }

  if (isStandaloneLoading) {
    return (
      <div className="min-h-screen bg-[#070a12] text-slate-100 flex items-center justify-center font-['Rajdhani']">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="font-mono text-sm text-cyan-300">Retrieving Genesis Character Sheet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070a12] text-slate-100 flex flex-col font-['Rajdhani'] selection:bg-cyan-500 selection:text-black">
      {/* Site Header matching genesisrpg.com */}
      <SiteHeader
        theme={theme}
        toggleTheme={toggleTheme}
        onOpenAuth={() => setIsAuthOpen(true)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Secondary Sub-Header Bar: Engine Tool Switcher & Status */}
      <div className="border-b border-cyan-950/80 bg-[#0a0e1a]/95 backdrop-blur-md sticky top-0 z-30 transition-all outer">
        <div className="inner py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center space-x-2 shrink-0">
            <span className="font-['Orbitron'] font-black tracking-wider text-cyan-400 text-xs sm:text-sm leading-none">
              CAUDEX MACHINA
            </span>
            <span className="px-1.5 py-0.5 text-[8px] sm:text-[9px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 rounded leading-tight">
              ENGINE v1.0
            </span>
            <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider hidden sm:inline">
              • Terminal
            </span>
          </div>

          {/* Engine Navigation Tabs */}
          <nav className="flex items-center space-x-1 sm:space-x-1.5 overflow-x-auto py-0.5">
            <button
              onClick={() => setActiveTab('generator')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'generator'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Dices className="w-3.5 h-3.5 text-cyan-400" />
              <span>CHAR-GEN</span>
            </button>

            <button
              onClick={() => setActiveTab('universe')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'universe'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>UNIVERSE</span>
            </button>

            <button
              onClick={() => setActiveTab('vault')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'vault'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>VAULT</span>
            </button>

            <button
              onClick={() => setActiveTab('teams')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'teams'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span>TEAMS</span>
            </button>

            <button
              onClick={() => setActiveTab('dice')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'dice'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Dices className="w-3.5 h-3.5 text-cyan-400" />
              <span>DICE TRAY</span>
            </button>
          </nav>

          {/* Quick Key Config action */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsGeminiKeyOpen(true)}
              className="px-2.5 py-1 text-[11px] font-mono text-amber-300 hover:text-amber-200 border border-amber-500/40 hover:border-amber-400 rounded-lg flex items-center space-x-1 bg-amber-950/20 transition cursor-pointer"
              title="Configure Gemini API Key for Nano Banana character and team portraits"
            >
              <Key className="w-3 h-3 text-amber-400" />
              <span className="hidden sm:inline">AI KEY</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 outer py-8">
        <div className="inner">
          {activeTab === 'generator' && (
            <CharacterGenerator onSaveSuccess={() => setActiveTab('vault')} />
          )}

          {activeTab === 'universe' && (
            <UniverseDirectory
              onSelectCharacter={handleOpenCharacterModal}
            />
          )}

          {activeTab === 'vault' && (
            <CharacterVault
              onSelectCharacter={handleOpenCharacterModal}
            />
          )}

          {activeTab === 'teams' && (
            <TeamsDirectory
              onSelectCharacter={handleOpenCharacterModal}
            />
          )}

          {activeTab === 'dice' && (
            <DiceRoller />
          )}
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
            <CharacterSheetView
              character={selectedCharacter}
              onClose={() => {
                setSelectedCharacter(null);
                setIsSelectedLoading(false);
              }}
              isStandalone={false}
            />
          </div>
        </div>
      )}

      {/* Site Footer matching genesisrpg.com */}
      <SiteFooter />

      {/* Authentication Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      {/* Gemini Nano Banana API Key Configuration Modal */}
      <GeminiKeyModal isOpen={isGeminiKeyOpen} onClose={() => setIsGeminiKeyOpen(false)} />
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

