import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getCharacters, deleteCharacter, publishCharacterToPublic, unpublishCharacterFromPublic } from '../services/characterService';
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';
import { updateCharacterShareMeta } from '../utils/seoMeta';
import { trackEvent } from '../utils/analytics';
import EquipmentArtLightbox from './shop/EquipmentArtLightbox';
import { resolveEquipmentArtForRecord, PROVENANCE } from '../utils/equipmentArt';
import { Trash2, User, Eye, Shield, Calendar, Award, BookOpen, X, Sparkles, Wand2, FileText, ExternalLink, Share2, Check, Globe, Lock, Edit3 } from 'lucide-react';

export default function CharacterVault({ onSelectCharacter, onOpenAuth, onOpenManual, onEditCharacter }) {
  const { user } = useAuth();
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState({});
  const [publishingId, setPublishingId] = useState(null);
  const [previewGearArt, setPreviewGearArt] = useState(null);

  const openSheetInNewTab = (char, e) => {
    if (e) e.stopPropagation();
    try {
      if (char.id) {
        const url = `${window.location.origin}/share/${char.id}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const charKey = `genesis_sheet_${Date.now()}`;
        localStorage.setItem(charKey, JSON.stringify(char));
        const url = `${window.location.origin}${window.location.pathname}?storageKey=${charKey}#sheet`;
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      console.error('Failed to open character sheet in new tab:', err);
    }
  };

  const togglePublicStatus = async (char, e) => {
    if (e) e.stopPropagation();
    if (!user || !char.id) return;

    const willBePublic = !char.isPublic;
    setPublishingId(char.id);

    try {
      if (willBePublic) {
        await publishCharacterToPublic(user.uid, char, char.id);
        setCharacters(prev => prev.map(c => c.id === char.id ? { ...c, isPublic: true } : c));
      } else {
        await unpublishCharacterFromPublic(user.uid, char.id);
        setCharacters(prev => prev.map(c => c.id === char.id ? { ...c, isPublic: false } : c));
      }
      trackEvent('character_publish_toggle', {
        engine_module: 'vault',
        species: char?.raceKey || 'unknown',
        control_mode: char?.controlMode === 'aiPC' ? 'aiPC' : 'pc',
        is_public: willBePublic
      });
    } catch (err) {
      console.error('Failed to toggle public status:', err);
      alert(`Could not change Universe visibility: ${err.message}`);
    } finally {
      setPublishingId(null);
    }
  };

  const shareCharacter = async (char, e) => {
    if (e) e.stopPropagation();
    setCopyStatus((prev) => ({ ...prev, [char.id]: 'Publishing...' }));
    try {
      let sheetId = char.id;
      let shareUrl;
      if (user) {
        sheetId = await publishCharacterToPublic(user.uid, char, char.id);
        shareUrl = `${window.location.origin}/share/${sheetId}`;
      } else if (sheetId) {
        shareUrl = `${window.location.origin}/share/${sheetId}`;
      } else {
        const charKey = `genesis_sheet_${Date.now()}`;
        localStorage.setItem(charKey, JSON.stringify(char));
        shareUrl = `${window.location.origin}${window.location.pathname}?storageKey=${charKey}#sheet`;
      }
      updateCharacterShareMeta(char, shareUrl);
      trackEvent('character_share', {
        engine_module: 'vault',
        species: char?.raceKey || 'unknown',
        share_method: user || sheetId ? 'cloud_link' : 'local_link'
      });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Copied!' }));
      } else {
        window.prompt('Share URL:', shareUrl);
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Ready!' }));
      }
    } catch (err) {
      console.error('Failed to share character from vault:', err);
      // Fallback
      if (char.id) {
        const fallbackUrl = `${window.location.origin}/share/${char.id}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(fallbackUrl);
        }
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Copied!' }));
      } else {
        setCopyStatus((prev) => ({ ...prev, [char.id]: 'Failed' }));
      }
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

  const fetchVault = async (forceRefresh = false) => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = forceRefresh
        ? await getCharacters(user.uid, { forceRefresh: true })
        : await getCharacters(user.uid);
      setCharacters(data);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVault(false);
  }, [user]);

  const handleDelete = async (charId, e) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to retire this character sheet?')) return;
    const targetChar = characters.find(c => c.id === charId);
    try {
      await deleteCharacter(user.uid, charId);
      trackEvent('character_delete', {
        engine_module: 'vault',
        species: targetChar?.raceKey || 'unknown',
        control_mode: targetChar?.controlMode === 'aiPC' ? 'aiPC' : 'pc'
      });
      setCharacters(prev => prev.filter(c => c.id !== charId));
    } catch (err) {
      alert(`Error deleting character: ${err.message}`);
    }
  };

  if (!user) {
    return (
      <div className="p-12 text-center bg-[#0f1422] border border-cyan-500/20 rounded-2xl">
        <Shield className="w-12 h-12 text-cyan-400 mx-auto mb-3" />
        <h3 className="text-xl font-bold font-['Orbitron'] text-white">AUTHENTICATION REQUIRED</h3>
        <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
          Please{' '}
          <button
            type="button"
            onClick={onOpenAuth}
            className="text-cyan-400 hover:text-cyan-300 font-bold underline cursor-pointer"
          >
            Sign In
          </button>{' '}
          to view your saved Genesis characters across devices.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-12 text-center font-mono text-cyan-400 animate-pulse">
        ACCESSING FOUNDATION DATABASE CLOUD ARCHIVES...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-2xl font-bold font-['Orbitron'] text-white">CHARACTER VAULT</h2>
          <p className="text-xs text-slate-400 font-mono">
            {characters.length} CHARACTER SHEET{characters.length === 1 ? '' : 'S'} STORED IN FIRESTORE
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (onOpenManual ? onOpenManual() : (window.location.href = '/machina/manual'))}
            className="px-3.5 py-2 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>+ Manual Character</span>
          </button>
          <button
            onClick={() => fetchVault(true)}
            className="text-xs font-mono text-cyan-400 hover:text-cyan-300 transition cursor-pointer"
          >
            [ REFRESH ARCHIVES ]
          </button>
        </div>
      </div>

      {characters.length === 0 ? (
        <div className="p-12 text-center bg-[#111726]/40 border border-dashed border-slate-800 rounded-2xl">
          <User className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No characters stored yet.</p>
          <p className="text-xs text-slate-500 mt-1">Roll up a character in the generator and click &quot;Save to Cloud&quot;.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {characters.map(char => (
            <div
              key={char.id}
              onClick={(e) => openSheetInNewTab(char, e)}
              className="bg-[#111726] border border-slate-800 hover:border-cyan-500/50 rounded-2xl p-5 cursor-pointer transition transform hover:-translate-y-1 shadow-lg shadow-black/40 group relative"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start space-x-3 min-w-0">
                  {/* Portrait or Race Thumbnail */}
                  <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden shrink-0">
                    <img
                      src={char.imageUrl || RACE_VISUAL_PROFILES[char.raceKey?.toLowerCase()?.replace(/_.*$/, '')]?.image || '/images/Genesislogo1.webp'}
                      alt={char.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.src = '/images/Genesislogo1.webp'; }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <h3 className="font-['Orbitron'] font-bold text-lg text-white group-hover:text-cyan-400 transition truncate">
                        {char.name}
                      </h3>
                      {char.controlMode === 'aiPC' && (
                        <span className="px-1.5 py-0.2 text-[8px] font-mono rounded bg-fuchsia-950/80 text-fuchsia-300 border border-fuchsia-500/50 shrink-0" title="AI Game Master Companion (aiPC)">
                          aiPC
                        </span>
                      )}
                      {char.isPublic && (
                        <span className="px-1.5 py-0.2 text-[8px] font-mono rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 uppercase shrink-0" title="Visible in Genesis Universe">
                          UNIVERSE
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-400 truncate">
                      {char.raceKey?.toUpperCase()} • {char.sex} • {char.vitals?.occupationName || 'Spacer'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={(e) => togglePublicStatus(char, e)}
                    disabled={publishingId === char.id}
                    className={`p-1.5 rounded-lg border text-[10px] font-mono flex items-center space-x-1 transition cursor-pointer ${
                      char.isPublic
                        ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-400 hover:bg-emerald-900/60'
                        : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50'
                    }`}
                    title={char.isPublic ? "Public in Genesis Universe (click to make Private)" : "Private (click to publish to Genesis Universe)"}
                  >
                    {char.isPublic ? (
                      <>
                        <Globe className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="hidden sm:inline">Public</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="hidden sm:inline">Private</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={(e) => handleDelete(char.id, e)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition shrink-0"
                    title="Delete Character"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Stat badges */}
              <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-center font-mono text-xs">
                <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                  <span className="text-[10px] text-slate-500 block">PS</span>
                  <span className="font-bold text-white">{char.attributes?.ps}</span>
                </div>
                <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                  <span className="text-[10px] text-slate-500 block">AG</span>
                  <span className="font-bold text-white">{char.attributes?.ag}</span>
                </div>
                <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                  <span className="text-[10px] text-slate-500 block">CO</span>
                  <span className="font-bold text-white">{char.attributes?.co}</span>
                </div>
                <div className="p-1.5 bg-[#0a0d14] rounded-lg">
                  <span className="text-[10px] text-slate-500 block">AIM</span>
                  <span className="font-bold text-cyan-400">{char.secondaryStats?.aim}</span>
                </div>
              </div>

              {Array.isArray(char.vitals?.inventory) && char.vitals.inventory.length > 0 && (() => {
                const illustrated = char.vitals.inventory
                  .map((it) => ({ item: it, art: resolveEquipmentArtForRecord(it) }))
                  .filter((entry) => entry.art);
                if (illustrated.length === 0) return null;
                return (
                  <div className="print:hidden mt-3 pt-2.5 border-t border-slate-800/70 flex items-center gap-1.5">
                    {illustrated.slice(0, 4).map(({ item, art }) => {
                      const isCanon = art.primary.provenance === PROVENANCE.CANON;
                      return (
                        <button
                          key={`${item.id}-${item.name}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewGearArt({ item, art });
                          }}
                          aria-label={`Inspect ${item.name} illustration (${art.primary.label})`}
                          title={`${item.name} (${art.primary.label})`}
                          className={`w-7 h-7 rounded overflow-hidden border bg-slate-950 cursor-pointer shrink-0 ${
                            isCanon
                              ? 'border-amber-400/70 hover:border-amber-300'
                              : 'border-cyan-500/40 hover:border-cyan-300'
                          }`}
                        >
                          <img
                            src={art.primary.src}
                            alt={art.primary.alt}
                            width={28}
                            height={28}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                    {illustrated.length > 4 && (
                      <span className="text-[10px] font-mono text-slate-400 ml-0.5">
                        +{illustrated.length - 4} gear
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="mt-4 flex items-center justify-between text-[11px] font-mono text-slate-500">
                <button
                  type="button"
                  onClick={(e) => shareCharacter(char, e)}
                  className="text-slate-400 hover:text-cyan-300 font-semibold flex items-center space-x-1 cursor-pointer transition"
                  title="Copy shareable URL for this character"
                >
                  {copyStatus[char.id] === 'Copied!' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                  <span>{copyStatus[char.id] || 'Share Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onEditCharacter) {
                      onEditCharacter(char);
                    } else {
                      window.location.href = `/machina/manual?edit=${encodeURIComponent(char.id)}`;
                    }
                  }}
                  className="text-slate-300 hover:text-amber-300 font-semibold flex items-center space-x-1 cursor-pointer transition"
                  title="Edit character attributes, skills, and gear in Manual Creator"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => openSheetInNewTab(char, e)}
                  className="text-cyan-400 hover:text-cyan-300 hover:underline font-semibold flex items-center space-x-1 cursor-pointer"
                  title="Open full Character Sheet in a new browser window"
                >
                  <span>View Sheet</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {previewGearArt && (
        <EquipmentArtLightbox
          item={previewGearArt.item}
          art={previewGearArt.art}
          onClose={() => setPreviewGearArt(null)}
        />
      )}
    </div>
  );
}

