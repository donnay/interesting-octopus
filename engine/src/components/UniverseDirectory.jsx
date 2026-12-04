import React, { useState, useEffect } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { getUniverseCharacters } from '../services/characterService';
import { hydrateCharacter } from '../data/chargenRules';
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';
import { AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { resolveCharacterBranchPatch } from '../data/psfBranches';
import { updateCharacterShareMeta } from '../utils/seoMeta';
import { trackEvent } from '../utils/analytics';
import {
  Globe,
  Search,
  User,
  Filter,
  RefreshCw,
  ExternalLink,
  Share2,
  Check,
  BookOpen,
  Bot
} from 'lucide-react';

export default function UniverseDirectory({ onSelectCharacter }) {
  const inRouter = useInRouterContext();
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRace, setSelectedRace] = useState('ALL');
  const [controlFilter, setControlFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [copyStatus, setCopyStatus] = useState({});

  const fetchUniverse = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = forceRefresh
        ? await getUniverseCharacters(80, { forceRefresh: true })
        : await getUniverseCharacters(80);
      const hydrated = data.map((c) => hydrateCharacter(c));
      setCharacters(hydrated);
    } catch (err) {
      console.error('Failed to load Genesis Universe directory:', err);
      setError('Could not retrieve public characters from the Genesis Universe.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUniverse(false);
  }, []);

  const copyShareUrl = async (char, e) => {
    if (e) e.stopPropagation();
    const shareUrl = `${window.location.origin}/share/${char.id}`;
    updateCharacterShareMeta(char, shareUrl);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Copied!' }));
      } else {
        window.prompt('Shareable URL:', shareUrl);
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Ready!' }));
      }
      trackEvent('character_share', {
        engine_module: 'universe',
        species: char?.raceKey || 'unknown',
        share_method: 'cloud_link',
        is_canonical: Boolean(char?.isCanonical)
      });
    } catch (err) {
      console.error('Copy share URL failed:', err);
      setCopyStatus((prev) => ({ ...prev, [char.id]: 'Failed' }));
    } finally {
      setTimeout(() => {
        setCopyStatus((prev) => {
          const next = { ...prev };
          delete next[char.id];
          return next;
        });
      }, 3000);
    }
  };

  // Distinct species/races for filtering
  const distinctRaces = [
    'ALL',
    ...Array.from(new Set(characters.map((c) => c.raceKey?.toLowerCase()).filter(Boolean)))
  ];

  const filteredCharacters = characters.filter((char) => {
    const q = searchQuery.trim().toLowerCase();
    const aliasMatch =
      Array.isArray(char.aliases) &&
      char.aliases.some((alias) => String(alias).toLowerCase().includes(q));
    const storyMatch =
      Array.isArray(char.storyAppearances) &&
      char.storyAppearances.some(
        (st) =>
          String(st?.title || '').toLowerCase().includes(q) ||
          String(st?.section || '').toLowerCase().includes(q)
      );
    const matchQuery =
      !q ||
      char.name?.toLowerCase().includes(q) ||
      char.raceKey?.toLowerCase().includes(q) ||
      char.vitals?.occupationName?.toLowerCase().includes(q) ||
      char.vitals?.affiliation?.toLowerCase().includes(q) ||
      char.canonicalGroup?.toLowerCase().includes(q) ||
      char.narrative?.toLowerCase().includes(q) ||
      char.aiPersona?.toLowerCase().includes(q) ||
      aliasMatch ||
      storyMatch;

    const matchRace =
      selectedRace === 'ALL' ||
      char.raceKey?.toLowerCase() === selectedRace.toLowerCase();

    const charMode = char.controlMode === 'aiPC' ? 'aiPC' : 'pc';
    const matchControl = controlFilter === 'ALL' || charMode === controlFilter;

    const matchOrigin =
      originFilter === 'ALL' ||
      (originFilter === 'CANONICAL' && Boolean(char.isCanonical)) ||
      (originFilter === 'COMMUNITY' && !char.isCanonical);

    return matchQuery && matchRace && matchControl && matchOrigin;
  });

  useEffect(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (trimmed.length < 2) return undefined;
    const timer = setTimeout(() => {
      trackEvent('search', {
        surface: 'universe',
        engine_module: 'universe',
        search_term: trimmed.slice(0, 80),
        results_count: filteredCharacters.length
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [searchQuery, filteredCharacters.length]);

  const stripMarkdownSnippet = (raw) => {
    if (!raw) return '';
    return String(raw)
      .replace(/^#+\s+.*$/gm, '')
      .replace(/^>\s?/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1.5">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Genesis Universe • Public Character Archive</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black font-['Orbitron'] text-white tracking-wide">
              THE UNIVERSE
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1 max-w-2xl">
              Canonical personalities from <em>Caudex Universum</em>, <em>Centia</em> &amp; <em>Regulum</em> alongside public operative sheets created across known space.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchUniverse(true)}
            disabled={loading}
            className="px-3.5 py-2 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-2 transition cursor-pointer self-start md:self-auto shrink-0"
            title="Refresh Universe Catalog"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            <span>[ REFRESH UNIVERSE ]</span>
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div
          role="search"
          aria-label="Filter public characters"
          className="mt-6 pt-5 border-t border-slate-800/80 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3"
        >
          <div className="relative flex-1 min-w-[220px]">
            <label htmlFor="universe-search-input" className="sr-only">
              Search Personalities
            </label>
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="universe-search-input"
              name="q"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, species, occupation, guild, or story..."
              className="w-full bg-[#070a12] border border-slate-800 focus:border-cyan-500/60 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none font-mono"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500 hidden sm:block" aria-hidden="true" />
            <label htmlFor="universe-origin-filter" className="sr-only">
              Filter by Archive Origin
            </label>
            <select
              id="universe-origin-filter"
              name="originFilter"
              value={originFilter}
              onChange={(e) => {
                const nextVal = e.target.value;
                setOriginFilter(nextVal);
                trackEvent('universe_filter', {
                  engine_module: 'universe',
                  filter_type: 'origin',
                  filter_value: nextVal
                });
              }}
              className="bg-[#070a12] border border-amber-500/40 focus:border-amber-400 rounded-xl px-3 py-2 text-xs font-mono text-amber-300 focus:outline-none"
            >
              <option value="ALL">ALL ARCHIVES</option>
              <option value="CANONICAL">CANONICAL LORE</option>
              <option value="COMMUNITY">COMMUNITY OPERATIVES</option>
            </select>

            <label htmlFor="universe-control-filter" className="sr-only">
              Filter by Operative Control Mode
            </label>
            <select
              id="universe-control-filter"
              name="controlFilter"
              value={controlFilter}
              onChange={(e) => {
                const nextVal = e.target.value;
                setControlFilter(nextVal);
                trackEvent('universe_filter', {
                  engine_module: 'universe',
                  filter_type: 'control_mode',
                  filter_value: nextVal
                });
              }}
              className="bg-[#070a12] border border-fuchsia-500/40 focus:border-fuchsia-400 rounded-xl px-3 py-2 text-xs font-mono text-fuchsia-300 focus:outline-none"
            >
              <option value="ALL">ALL OPERATIVES (PC + aiPC)</option>
              <option value="aiPC">aiPC COMPANIONS ONLY</option>
              <option value="pc">PLAYER CHARACTERS (PC)</option>
            </select>

            <label htmlFor="universe-species-filter" className="sr-only">
              Filter by Species
            </label>
            <select
              id="universe-species-filter"
              name="speciesFilter"
              value={selectedRace}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSelectedRace(nextVal);
                trackEvent('universe_filter', {
                  engine_module: 'universe',
                  filter_type: 'species',
                  filter_value: nextVal
                });
              }}
              className="bg-[#070a12] border border-slate-800 focus:border-cyan-500/60 rounded-xl px-3 py-2 text-xs font-mono text-cyan-300 focus:outline-none"
            >
              {distinctRaces.map((r) => (
                <option key={r} value={r}>
                  {r === 'ALL' ? 'ALL SPECIES' : r.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Status Indicators */}
      {loading && (
        <div className="p-12 text-center font-mono text-cyan-400 animate-pulse bg-[#0f1422] border border-cyan-500/20 rounded-2xl">
          QUERYING CAUDEX CENTIA UNIVERSE ARCHIVE...
        </div>
      )}

      {error && (
        <div className="p-6 text-center font-mono text-rose-400 bg-rose-950/20 border border-rose-800/50 rounded-2xl text-xs">
          {error}
        </div>
      )}

      {/* Character Grid */}
      {!loading && filteredCharacters.length === 0 ? (
        <div className="p-12 text-center bg-[#111726]/40 border border-dashed border-slate-800 rounded-2xl">
          <User className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No public characters match your criteria.</p>
          <p className="text-xs text-slate-500 mt-1">
            Toggle any character in your Vault to &quot;Public&quot; to publish them to the Genesis Universe.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCharacters.map((char) => {
            const normalizedRace = (char.raceKey || 'human').toLowerCase().replace(/_.*$/, '');
            const fallbackImage =
              RACE_VISUAL_PROFILES[normalizedRace]?.image || '/images/Genesislogo1.webp';
            const portrait = char.imageUrl || char.aiPortrait || fallbackImage;
            const sheetHref = char.id ? `/character/${encodeURIComponent(char.id)}` : null;
            const shareHref = char.id ? `/share/${encodeURIComponent(char.id)}` : '#';
            const cleanSnippet = stripMarkdownSnippet(char.narrative);
            const primaryStory = Array.isArray(char.storyAppearances)
              ? char.storyAppearances[0]
              : null;
            const branchPatch = resolveCharacterBranchPatch(char);

            return (
              <article
                key={char.id}
                className="bg-[#111726] border border-slate-800 rounded-2xl p-5 transition transform shadow-lg shadow-black/40 group relative flex flex-col justify-between has-[a.card-link:hover]:border-cyan-500/60 has-[a.card-link:hover]:-translate-y-1 has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-cyan-400"
              >
                <div>
                  <header className="flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3 min-w-0">
                      <img
                        src={portrait}
                        alt={char.name}
                        loading="lazy"
                        className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 aspect-square object-cover shrink-0"
                        onError={(e) => {
                          e.currentTarget.src = '/images/Genesislogo1.webp';
                        }}
                      />
                      <div className="min-w-0">
                        <h3 className="font-['Orbitron'] font-bold text-lg text-white group-hover:text-cyan-400 transition break-words leading-snug">
                          {sheetHref && inRouter ? (
                            <Link
                              to={sheetHref}
                              className="card-link focus-visible:outline-none after:content-[''] after:absolute after:inset-0"
                            >
                              {char.name}
                            </Link>
                          ) : (
                            <a
                              href={shareHref}
                              onClick={(e) => {
                                if (onSelectCharacter) {
                                  e.preventDefault();
                                  onSelectCharacter(char);
                                }
                              }}
                              className="card-link focus-visible:outline-none after:content-[''] after:absolute after:inset-0"
                            >
                              {char.name}
                            </a>
                          )}
                        </h3>
                        <p className="text-xs font-mono text-slate-400 break-words leading-snug">
                          {char.raceKey?.toUpperCase()} • {char.sex} •{' '}
                          {char.vitals?.occupationName || char.occupation || 'Spacer'}
                        </p>
                        {char.vitals?.affiliation && (
                          <p className="text-[10px] font-mono text-amber-300/90 break-words leading-snug mt-0.5">
                            {char.vitals.affiliation}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {branchPatch && (
                        <img
                          src={branchPatch.svgUrl}
                          alt={`${branchPatch.code} branch emblem`}
                          title={`${branchPatch.name} (${branchPatch.code})`}
                          loading="lazy"
                          width="28"
                          height="28"
                          className="w-7 h-7 object-contain drop-shadow"
                        />
                      )}
                      {char.isCanonical ? (
                        <span className="px-2 py-0.5 text-[9px] font-mono rounded bg-amber-950/80 text-amber-300 border border-amber-500/50 uppercase">
                          CANON LORE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[9px] font-mono rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 uppercase">
                          PUBLIC
                        </span>
                      )}
                      {char.controlMode === 'aiPC' && (
                        <span
                          className="px-2 py-0.5 text-[9px] font-mono rounded bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-500/50 flex items-center gap-1"
                          title={`Recruitable AI GM Companion (${AIPC_DOCTRINE_MAP[char.aiDoctrine]?.shortLabel || 'Balanced'
                            })`}
                        >
                          <Bot className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>
                            aiPC • {AIPC_DOCTRINE_MAP[char.aiDoctrine]?.shortLabel || 'Balanced'}
                          </span>
                        </span>
                      )}
                    </div>
                  </header>

                  {/* Combat Specs / Primary Stats Snippet */}
                  <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-center font-mono text-xs">
                    <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                      <span className="text-[10px] text-slate-500 block">AIM</span>
                      <span className="font-bold text-cyan-400">
                        {char.secondaryStats?.aim ?? '-'}
                      </span>
                    </div>
                    <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                      <span className="text-[10px] text-slate-500 block">BRAWL</span>
                      <span className="font-bold text-cyan-400">
                        {char.secondaryStats?.brawl ?? '-'}
                      </span>
                    </div>
                    <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                      <span className="text-[10px] text-slate-500 block">MOVE</span>
                      <span className="font-bold text-cyan-400">
                        {char.secondaryStats?.move ?? '-'}
                      </span>
                    </div>
                    <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                      <span className="text-[10px] text-slate-500 block">WEALTH</span>
                      <span className="font-bold text-amber-400 break-words block">
                        {char.vitals?.wealth ? `${char.vitals.wealth}Đ` : '0Đ'}
                      </span>
                    </div>
                  </div>

                  {/* Narrative snippet if available */}
                  {cleanSnippet && (
                    <p className="mt-3 text-[11px] font-mono text-slate-400 line-clamp-2 italic">
                      &ldquo;{cleanSnippet}&rdquo;
                    </p>
                  )}

                  {primaryStory?.url && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <a
                        href={primaryStory.url}
                        onClick={() =>
                          trackEvent('select_content', {
                            content_type: 'story_appearance',
                            item_id: primaryStory.url,
                            engine_module: 'universe',
                            surface: 'machina'
                          })
                        }
                        className="relative z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/90 hover:bg-cyan-950/70 border border-slate-700/80 hover:border-cyan-500/50 text-[10px] font-mono text-cyan-300 transition"
                        title={`Read canonical source: ${primaryStory.title}`}
                      >
                        <BookOpen className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        <span className="break-words whitespace-normal leading-tight">{primaryStory.title}</span>
                      </a>
                      {char.storyAppearances.length > 1 && (
                        <span className="text-[10px] font-mono text-slate-500">
                          +{char.storyAppearances.length - 1} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Action Links */}
                <footer className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <button
                    type="button"
                    onClick={(e) => copyShareUrl(char, e)}
                    className="relative z-10 text-slate-400 hover:text-cyan-300 font-semibold flex items-center space-x-1 cursor-pointer transition"
                    title="Copy direct shareable link for this character sheet"
                  >
                    {copyStatus[char.id] === 'Copied!' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>{copyStatus[char.id] || 'Share Link'}</span>
                  </button>

                  <a
                    href={shareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open Sheet for ${char.name} in new tab`}
                    className="relative z-10 text-cyan-400 hover:text-cyan-300 hover:underline font-semibold flex items-center space-x-1"
                  >
                    <span>Open Sheet</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
