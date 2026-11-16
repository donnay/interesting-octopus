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
import { getCharacterById, getPublicCharacterById } from './services/characterService';
import { hydrateCharacter } from './data/chargenRules';
import { updateCharacterShareMeta } from './utils/seoMeta';
import { Shield, User, Dices, BookOpen, Layers, ExternalLink, Menu, X, Key, Globe, Sun, Moon, Users } from 'lucide-react';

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
      {/* Top Header / Navigation */}
      <header className="border-b border-cyan-950/80 bg-[#0a0e1a]/95 backdrop-blur-md sticky top-0 z-40 transition-all">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center shrink-0">
            <a href="/" className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 group py-1">
              <img 
                src="/images/Genesislogo1.webp" 
                alt="Genesis RPG Logo" 
                className="h-6 sm:h-9 w-auto max-w-[95px] sm:max-w-[140px] object-contain drop-shadow-[0_0_8px_rgba(6,182,212,0.3)] transition transform group-hover:scale-105"
              />
              <div className="flex items-center space-x-1 sm:space-x-1.5 mt-0.5 sm:mt-0">
                <span className="font-['Orbitron'] font-black tracking-wider text-cyan-400 text-[10px] sm:text-base leading-none">
                  ENGINE
                </span>
                <span className="px-1 py-0.2 text-[7px] sm:text-[9px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 rounded leading-tight">
                  v1.0
                </span>
                <span className="text-[8px] sm:text-[9px] font-mono text-slate-400 uppercase tracking-wider hidden sm:inline ml-1">
                  • Terminal
                </span>
              </div>
            </a>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center space-x-1.5 lg:space-x-2">
            <button
              onClick={() => setActiveTab('generator')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'generator'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Dices className="w-4 h-4 text-cyan-400" />
              <span>CHAR-GEN</span>
            </button>

            <button
              onClick={() => setActiveTab('universe')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'universe'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>UNIVERSE</span>
            </button>

            <button
              onClick={() => setActiveTab('vault')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'vault'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>VAULT</span>
            </button>

            <button
              onClick={() => setActiveTab('teams')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'teams'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Users className="w-4 h-4 text-cyan-400" />
              <span>TEAMS</span>
            </button>

            <button
              onClick={() => setActiveTab('dice')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center space-x-2 cursor-pointer ${
                activeTab === 'dice'
                  ? 'bg-cyan-950/70 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              <Dices className="w-4 h-4 text-cyan-400" />
              <span>DICE TRAY</span>
            </button>
          </nav>

          {/* User Auth Action, Theme Toggle, Main Site Link & Mobile Menu Toggle */}
          <div className="flex items-center space-x-2 sm:space-x-2.5">
            {/* Desktop Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl bg-[#121828] hover:bg-cyan-950/50 border border-cyan-500/40 text-cyan-300 hover:text-white transition cursor-pointer flex items-center justify-center"
              aria-label={theme === 'theme-dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'theme-dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'theme-dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-cyan-500" />
              )}
            </button>

            <a
              href="https://genesisrpg.com"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-slate-400 hover:text-cyan-400 hidden lg:flex items-center space-x-1 transition"
              title="Return to Genesis Tabletop RPG Portal"
            >
              <span>genesisrpg.com</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              onClick={() => setIsAuthOpen(true)}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#121828] hover:bg-cyan-950/50 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-1.5 sm:space-x-2 transition cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-cyan-400" />
              <span className="max-w-[100px] truncate text-[11px] sm:text-xs">
                {user ? (user.displayName || user.email?.split('@')[0] || (user.isAnonymous ? 'Guest' : 'Agent')) : 'SIGN IN'}
              </span>
            </button>

            {/* Mobile Hamburger Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl bg-slate-900/80 border border-cyan-500/30 text-cyan-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-cyan-900/40 bg-[#0a0e1a]/98 px-4 py-4 space-y-2.5 animate-fadeIn shadow-2xl">
            <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Engine Navigation</span>
              <span className="text-slate-500">genesisrpg-engine</span>
            </div>

            <button
              onClick={() => {
                setActiveTab('generator');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between cursor-pointer ${
                activeTab === 'generator'
                  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/60 shadow-md shadow-cyan-950'
                  : 'bg-[#0f1422] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Dices className="w-4 h-4 text-cyan-400" />
                <span>Character Generator</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">CHAR-GEN</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('universe');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between cursor-pointer ${
                activeTab === 'universe'
                  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/60 shadow-md shadow-cyan-950'
                  : 'bg-[#0f1422] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Globe className="w-4 h-4 text-cyan-400" />
                <span>Genesis Universe</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">PUBLIC ARCHIVE</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('vault');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between cursor-pointer ${
                activeTab === 'vault'
                  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/60 shadow-md shadow-cyan-950'
                  : 'bg-[#0f1422] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Character Vault</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">SHEETS & VAULT</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('teams');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between cursor-pointer ${
                activeTab === 'teams'
                  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/60 shadow-md shadow-cyan-950'
                  : 'bg-[#0f1422] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>Character Teams</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">SQUADS</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('dice');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between cursor-pointer ${
                activeTab === 'dice'
                  ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/60 shadow-md shadow-cyan-950'
                  : 'bg-[#0f1422] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Dices className="w-4 h-4 text-cyan-400" />
                <span>Dice Roller Tray</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">DICE TRAY</span>
            </button>

            {/* Theme Toggle in Mobile Menu */}
            <button
              onClick={() => {
                toggleTheme();
              }}
              className="w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between bg-[#0f1422] text-slate-200 hover:text-white border border-slate-800 cursor-pointer shadow-sm"
            >
              <div className="flex items-center space-x-3">
                {theme === 'theme-dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-cyan-500" />
                )}
                <span>Theme Mode</span>
              </div>
              <span className="text-[10px] font-mono text-cyan-400 uppercase">
                {theme === 'theme-dark' ? 'DARK (TAP FOR LIGHT)' : 'LIGHT (TAP FOR DARK)'}
              </span>
            </button>

            {/* API Key Config in Mobile Menu */}
            <button
              onClick={() => {
                setIsGeminiKeyOpen(true);
                setMobileMenuOpen(false);
              }}
              className="w-full px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-between bg-[#0f1422] text-amber-300 hover:text-amber-200 border border-amber-500/40 hover:border-amber-400 cursor-pointer shadow-sm shadow-amber-950/30"
            >
              <div className="flex items-center space-x-3">
                <Key className="w-4 h-4 text-amber-400" />
                <span>Gemini API Key Config</span>
              </div>
              <span className="text-[10px] font-mono text-amber-400 uppercase">NANO BANANA</span>
            </button>

            {/* Quick Links Section for Mobile */}
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono text-slate-400">
              <a
                href="https://genesisrpg.com"
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 text-cyan-400 hover:text-cyan-300 py-1"
              >
                <span>Genesis RPG Main Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-[10px] text-slate-600">v1.0 Sub-Domain</span>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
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

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-[#070a12] py-6 text-center text-xs font-mono text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>Genesis RPG Game-Play Engine • Sub-Domain engine.genesisrpg.com</span>
          <div className="space-x-4">
            <a href="https://genesisrpg.com/docs/characters/character-generation/" className="hover:text-cyan-400 transition">
              Official Rules
            </a>
            <a href="https://genesisrpg.com/docs/characters/char-gen-tables/" className="hover:text-cyan-400 transition">
              Tables
            </a>
            <a href="https://genesisrpg.com" className="hover:text-cyan-400 transition">
              Portal
            </a>
          </div>
        </div>
      </footer>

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

