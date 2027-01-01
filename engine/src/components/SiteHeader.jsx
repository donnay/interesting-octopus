import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  ChevronDown,
  LogOut,
  LogIn,
  Key,
  Users,
  FolderKanban,
  Dices,
  Shield,
  Database,
  FileJson,
  Layers,
  Package,
  Compass,
  Globe,
  BookOpen
} from 'lucide-react';
import navigation from '../../../src/_data/navigation.json';
import { useAuth, isAdminUser } from '../context/AuthContext';
import { openFloatingDiceTray, toggleFloatingDiceTray } from '../services/rollLogService';
import { trackEvent } from '../utils/analytics';

const ADMIN_MENU_LINKS = [
  { tab: 'users', label: 'Overview & Users', icon: Users },
  { tab: 'characters', label: 'Characters CRUD', icon: User },
  { tab: 'teams', label: 'Squads CRUD', icon: Layers },
  { tab: 'equipment', label: 'Equipment Catalog', icon: Package },
  { tab: 'adventures', label: 'Adventures & Sessions', icon: BookOpen },
  { tab: 'stars', label: 'Stars & Dossiers', icon: Globe },
  { tab: 'reference', label: 'Reference Catalogs', icon: Database },
  { tab: 'io', label: 'Data Export / Import (.json)', icon: FileJson }
];

function getUserInitials(user) {
  if (!user) return 'SIGN IN';
  const displayName = typeof user.displayName === 'string' ? user.displayName.trim() : '';
  if (displayName) {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  const email = typeof user.email === 'string' ? user.email.trim() : '';
  if (email) {
    const local = email.split('@')[0] || '';
    const parts = local.split(/[._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    if (local.length >= 2) return local.slice(0, 2).toUpperCase();
    if (local.length === 1) return local.toUpperCase();
  }
  return user.isAnonymous ? 'GU' : 'AG';
}

export default function SiteHeader({
  theme,
  toggleTheme,
  onOpenAuth,
  onOpenGeminiKey,
  activeTab,
  setActiveTab
}) {
  const { user, logout } = useAuth();
  const isAdmin = isAdminUser(user);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSubmenus, setActiveSubmenus] = useState({});
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [showSearchHint, setShowSearchHint] = useState(false);
  const searchHintTimerRef = useRef(null);
  const searchAnalyticsTimerRef = useRef(null);
  const [searchIndex, setSearchIndex] = useState([]);
  const searchWrapperRef = useRef(null);
  const searchInputRef = useRef(null);
  const userMenuRef = useRef(null);
  const adminMenuRef = useRef(null);
  const adminBtnRef = useRef(null);

  const triggerSearchHint = () => {
    setShowSearchHint(true);
    if (searchHintTimerRef.current) clearTimeout(searchHintTimerRef.current);
    searchHintTimerRef.current = setTimeout(() => {
      setShowSearchHint(false);
    }, 4500);
  };

  const dismissSearchHint = () => {
    setShowSearchHint(false);
    if (searchHintTimerRef.current) clearTimeout(searchHintTimerRef.current);
  };

  // Sync mobile menu open class on body for styling backdrop & close on backdrop click
  useEffect(() => {
    const handleBodyClick = (e) => {
      // If mobile menu is open and click is on body backdrop (outside .site-navigation and not on menu-open button)
      const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
      if (
        document.body.classList.contains('menu--opened') &&
        target &&
        !target.closest('.site-navigation') &&
        !target.closest('#menu-open')
      ) {
        setMobileMenuOpen(false);
      }
    };

    if (mobileMenuOpen) {
      document.body.classList.add('menu--opened');
      document.addEventListener('click', handleBodyClick);
    } else {
      document.body.classList.remove('menu--opened');
    }
    return () => {
      document.body.classList.remove('menu--opened');
      document.removeEventListener('click', handleBodyClick);
    };
  }, [mobileMenuOpen]);

  // Load search index from local engine origin or fallback to main portal
  useEffect(() => {
    fetch('/search-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setSearchIndex(data || []))
      .catch(() => {
        fetch('https://genesisrpg.com/search-index.json')
          .then((res) => res.json())
          .then((data) => setSearchIndex(data || []))
          .catch((err) => console.warn('Could not load portal search index:', err));
      });
  }, []);

  // Handle Search Input
  const handleSearchChange = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    dismissSearchHint();
    const trimmed = q.toLowerCase().trim();
    if (trimmed.length < 2) {
      if (searchAnalyticsTimerRef.current) clearTimeout(searchAnalyticsTimerRef.current);
      setSearchResults([]);
      setIsSearchOpen(false);
      return;
    }
    const filtered = searchIndex
      .filter((page) => {
        const title = (page.title || '').toLowerCase();
        const desc = (page.description || '').toLowerCase();
        const content = (page.content || '').toLowerCase();
        return title.includes(trimmed) || desc.includes(trimmed) || content.includes(trimmed);
      })
      .slice(0, 8);
    setSearchResults(filtered);
    setIsSearchOpen(true);

    if (searchAnalyticsTimerRef.current) clearTimeout(searchAnalyticsTimerRef.current);
    searchAnalyticsTimerRef.current = setTimeout(() => {
      trackEvent('search', {
        search_term: trimmed.slice(0, 80),
        results_count: filtered.length,
        surface: 'machina'
      });
    }, 700);
  };

  useEffect(() => () => {
    if (searchAnalyticsTimerRef.current) clearTimeout(searchAnalyticsTimerRef.current);
  }, []);

  // Close search dropdown on click outside & support global keyboard shortcut
  useEffect(() => {
    function handleClickOutside(event) {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(event.target)) {
        setIsSearchOpen(false);
        dismissSearchHint();
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || (document.activeElement && document.activeElement.isContentEditable)) {
        if (event.key === 'Escape') {
          setIsSearchOpen(false);
          dismissSearchHint();
          if (searchInputRef.current) {
            searchInputRef.current.blur();
          }
        }
        return;
      }

      if (event.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }

      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || event.key === '/') {
        event.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
          triggerSearchHint();
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const toggleSubmenu = (menuName, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setActiveSubmenus((prev) => ({
      ...prev,
      [menuName]: !prev[menuName]
    }));
  };

  const handleEngineTabClick = (tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Top Utility Bar for Account Authentication */}
      <div className="site-utility-bar bg-black border-b border-white/10 text-slate-400 py-0 px-4 text-xs outer h-[35px] box-border">
        <div className="inner flex items-center justify-between h-full">
          <div className="flex items-center space-x-2 text-[11px] font-mono text-slate-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
            <span className="hidden sm:inline">Genesis Engine System Network</span>
          </div>

          <div className="utility-actions-group flex items-center gap-2.5">
            {/* Upper-Right Admin Menu (visible only when signed in as Administrator) */}
            {isAdmin && (
              <div
                className="user-menu-wrapper admin-menu-wrapper"
                ref={adminMenuRef}
                onBlur={(e) => {
                  if (adminMenuRef.current && !adminMenuRef.current.contains(e.relatedTarget)) {
                    setAdminMenuOpen(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && adminMenuOpen) {
                    e.stopPropagation();
                    setAdminMenuOpen(false);
                    adminBtnRef.current?.focus();
                  }
                }}
              >
                <button
                  ref={adminBtnRef}
                  id="utility-admin-menu-btn"
                  data-testid="utility-admin-menu-btn"
                  type="button"
                  className="utility-admin-btn cursor-pointer"
                  title="Foundation Administrator Menu"
                  aria-expanded={adminMenuOpen ? 'true' : 'false'}
                  onClick={() => {
                    setUserMenuOpen(false);
                    setAdminMenuOpen((prev) => !prev);
                  }}
                >
                  <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>ADMIN</span>
                  <ChevronDown className="w-3 h-3 text-amber-400 shrink-0" />
                </button>

                {adminMenuOpen && (
                  <div
                    id="utility-admin-menu-dropdown"
                    data-testid="utility-admin-menu-dropdown"
                    className="user-menu-dropdown admin-menu-dropdown"
                    aria-labelledby="utility-admin-menu-btn"
                  >
                    <div className="user-menu-header">
                      <div className="user-menu-name text-amber-300">Foundation Admin</div>
                      <div className="user-menu-email">Data CRUD &amp; JSON I/O</div>
                    </div>
                    {ADMIN_MENU_LINKS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          key={item.tab}
                          href={`/machina/admin?tab=${item.tab}`}
                          className="user-menu-item"
                          onClick={(e) => {
                            if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              setAdminMenuOpen(false);
                              handleEngineTabClick(`admin?tab=${item.tab}`);
                            }
                          }}
                        >
                          <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{item.label}</span>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Floating Dice Tray Toggle in Utility Bar */}
            <button
              id="utility-dice-tray-toggle"
              type="button"
              className="utility-dice-btn"
              aria-label="Toggle Floating Dice Roll Tray (Alt+D)"
              title="Floating Dice Roll Tray (Alt+D)"
              onClick={() => toggleFloatingDiceTray()}
            >
              <Dices className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden xs:inline sm:inline">DICE</span>
            </button>

            {/* Theme Toggle Button in Utility Bar */}
            <button
              id="theme-toggle"
              type="button"
              className="theme-toggle-btn"
              aria-label="Toggle dark and light theme"
              title="Toggle theme"
              onClick={toggleTheme}
            >
              <span className="theme-icon-light" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5"></circle>
                  <line x1="12" y1="1" x2="12" y2="3"></line>
                  <line x1="12" y1="21" x2="12" y2="23"></line>
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                  <line x1="1" y1="12" x2="3" y2="12"></line>
                  <line x1="21" y1="12" x2="23" y2="12"></line>
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                </svg>
              </span>
              <span className="theme-icon-dark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                </svg>
              </span>
              <span className="screen-reader-text">Toggle Theme</span>
            </button>

            <div className="user-menu-wrapper" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="utility-login-btn cursor-pointer"
                title={user ? (user.displayName || user.email || 'User Account Menu') : 'User Account Menu'}
                aria-label={user ? `User Account Menu: ${user.displayName || user.email || 'Agent'}` : 'User Account Menu'}
                aria-expanded={userMenuOpen ? 'true' : 'false'}
                type="button"
              >
                <User className="w-3 h-3 text-cyan-400 shrink-0" />
                <span>{user ? getUserInitials(user) : 'SIGN IN'}</span>
                <ChevronDown className="w-3 h-3 text-cyan-400 shrink-0" />
              </button>

              {userMenuOpen && (
                <div className="user-menu-dropdown">
                  {user ? (
                    <div className="user-menu-header">
                      <div className="user-menu-name">
                        {user.displayName || (user.isAnonymous ? 'Guest Agent' : 'Authenticated Agent')}
                      </div>
                      {user.email && (
                        <div className="user-menu-email">{user.email}</div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="user-menu-item user-menu-signin"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onOpenAuth();
                      }}
                    >
                      <LogIn className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>Sign In / Register</span>
                    </button>
                  )}

                  <a
                    href="/machina/vault"
                    className="user-menu-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setUserMenuOpen(false);
                      handleEngineTabClick('vault');
                    }}
                  >
                    <FolderKanban className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>My Characters</span>
                  </a>

                  <a
                    href="/machina/teams?view=my"
                    className="user-menu-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setUserMenuOpen(false);
                      handleEngineTabClick('teams?view=my');
                    }}
                  >
                    <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>My Squads</span>
                  </a>

                  <a
                    href="/machina/ai-key"
                    className="user-menu-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setUserMenuOpen(false);
                      handleEngineTabClick('ai-key');
                    }}
                  >
                    <Key className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>AI Key Configuration</span>
                  </a>

                  {user && (
                    <>
                      <div className="user-menu-divider"></div>
                      <button
                        type="button"
                        className="user-menu-item user-menu-logout"
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                        }}
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Log Out</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <header id="masthead" className="site-header outer">
        <div className="inner">
          <div className="site-header-inside">
          <div className="site-branding">
            <p className="site-logo">
              <a href="/">
                <img
                  src="/images/Genesislogo1.webp"
                  alt="Genesis logo"
                  width="670"
                  height="170"
                  fetchPriority="high"
                />
              </a>
            </p>
          </div>

          <nav id="main-navigation" className="site-navigation" aria-label="Main Navigation">
            <div className="site-nav-inside">
              <button
                id="menu-close"
                className="menu-toggle"
                onClick={() => setMobileMenuOpen(false)}
                type="button"
              >
                <span className="screen-reader-text">Close Menu</span>
                <span className="icon-close" aria-hidden="true"></span>
              </button>

              <ul className="menu">
                {navigation.header.map((item) => {
                  const hasGroups = Array.isArray(item.groups) && item.groups.length > 0;
                  const hasChildren = hasGroups || (Array.isArray(item.children) && item.children.length > 0);
                  const isMachina = item.id === 'machina';
                  const isExpanded = Boolean(activeSubmenus[item.id]);
                  const itemClasses = [
                    'menu-item',
                    hasChildren ? 'has-children' : '',
                    hasGroups ? 'has-mega-menu' : '',
                    item.mobileOnly ? 'menu-item--mobile-only' : '',
                    item.accent ? 'menu-item--accent' : '',
                    isMachina ? 'current' : '',
                    isExpanded ? 'active' : ''
                  ].filter(Boolean).join(' ');

                  const handleTopClick = (e) => {
                    if (typeof item.spaTab === 'string' && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      handleEngineTabClick(item.spaTab);
                    }
                  };

                  const renderChildLink = (child) => {
                    const isChildCurrent = Array.isArray(child.activeTabs) && child.activeTabs.includes(activeTab);
                    const childClasses = [
                      'menu-item',
                      child.groupStart ? 'menu-group-start' : '',
                      isChildCurrent ? 'current' : ''
                    ].filter(Boolean).join(' ');

                    const handleChildClick = (e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      if (child.openDiceTray) {
                        e.preventDefault();
                        setMobileMenuOpen(false);
                        setActiveSubmenus({});
                        openFloatingDiceTray();
                      } else if (typeof child.spaTab === 'string') {
                        e.preventDefault();
                        handleEngineTabClick(child.spaTab);
                      }
                    };

                    return (
                      <li key={`${item.id}-${child.href}`} className={childClasses}>
                        <a
                          href={child.href}
                          className={child.download ? 'nav-pdf-download-link' : undefined}
                          download={child.download || undefined}
                          aria-current={isChildCurrent ? 'page' : undefined}
                          onClick={(child.openDiceTray || typeof child.spaTab === 'string') ? handleChildClick : undefined}
                        >
                          {child.download ? (
                            <>
                              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                <polyline points="7 10 12 15 17 10"></polyline>
                                <line x1="12" y1="15" x2="12" y2="3"></line>
                              </svg>
                              <span>{child.label}</span>
                            </>
                          ) : (
                            child.label
                          )}
                        </a>
                      </li>
                    );
                  };

                  return (
                    <li key={item.id} className={itemClasses}>
                      <a
                        href={item.href}
                        title={item.title || item.label}
                        onClick={typeof item.spaTab === 'string' ? handleTopClick : undefined}
                      >
                        {item.accent && <span className="nav-play-icon" aria-hidden="true">&#9654;</span>}
                        {item.accent ? ' ' : ''}
                        {item.label}
                        {item.hint && <> <span className="nav-caudex-hint">({item.hint})</span></>}
                      </a>
                      {hasChildren && (
                        <>
                          <button
                            className="submenu-toggle"
                            aria-expanded={isExpanded ? 'true' : 'false'}
                            aria-label={`Toggle ${item.label} submenu`}
                            onClick={(e) => toggleSubmenu(item.id, e)}
                            type="button"
                          >
                            <span className="icon-angle-right" aria-hidden="true"></span>
                            <span className="screen-reader-text">Toggle {item.label} submenu</span>
                          </button>
                          {hasGroups ? (
                            <div className="submenu submenu--mega" role="group" aria-label={`${item.label} tools`}>
                              {item.groups.map((group) => (
                                <div key={group.id} className="mega-menu-col">
                                  <div className="mega-menu-heading">{group.heading}</div>
                                  <ul className="mega-menu-list">
                                    {group.items.map(renderChildLink)}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <ul className="submenu">
                              {item.children.map(renderChildLink)}
                            </ul>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          {/* Search Archives Wrapper */}
          <div className="search-wrapper" ref={searchWrapperRef}>
            <input
              ref={searchInputRef}
              id="search-input"
              placeholder="Search archives... (/ or ⌘K)"
              type="search"
              name="q"
              autoComplete="off"
              aria-label="Search site"
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => {
                if (searchResults.length > 0) {
                  setIsSearchOpen(true);
                } else {
                  triggerSearchHint();
                }
              }}
            />
            {showSearchHint && (
              <div id="search-shortcut-hint" className="search-shortcut-hint is-visible">
                <span>Shortcut: press <kbd>/</kbd> or <kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd> to search anytime</span>
                <button
                  type="button"
                  className="hint-close"
                  aria-label="Dismiss hint"
                  title="Dismiss"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissSearchHint();
                  }}
                >
                  ×
                </button>
              </div>
            )}
            {isSearchOpen && searchResults.length > 0 && (
              <div id="search-results" style={{ display: 'block' }}>
                <div className="search-results-list list-none m-0 p-0">
                  {searchResults.map((item, idx) => {
                    const baseHref = item.url.startsWith('http') ? item.url : `https://genesisrpg.com${item.url}`;
                    let targetHref = baseHref;
                    const trimmedQ = searchQuery.trim();
                    if (trimmedQ.length >= 2) {
                      try {
                        const u = new URL(baseHref);
                        u.searchParams.set('hl', trimmedQ.slice(0, 80));
                        targetHref = u.href;
                      } catch {
                        // Keep baseHref
                      }
                    }
                    return (
                    <a
                      key={idx}
                      href={targetHref}
                      className="search-result-item"
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        trackEvent('select_content', {
                          content_type: 'search_result',
                          item_id: item.url,
                          surface: 'machina'
                        })
                      }
                    >
                      <div className="search-result-title">
                        {item.title}
                      </div>
                      {item.description && (
                        <div className="search-result-snippet">
                          {item.description}
                        </div>
                      )}
                    </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Open Toggle Button */}
          <button
            id="menu-open"
            className="menu-toggle"
            onClick={() => setMobileMenuOpen(true)}
            aria-expanded={mobileMenuOpen ? 'true' : 'false'}
            aria-controls="main-navigation"
            aria-label="Open Menu"
            type="button"
          >
            <span className="screen-reader-text">Open Menu</span>
            <span className="icon-menu" aria-hidden="true"></span>
          </button>
        </div>
      </div>
    </header>
    </>
  );
}
