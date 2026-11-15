import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { RACE_VISUAL_PROFILES } from '../data/raceVisuals';
import { hydrateCharacter } from '../data/chargenRules';
import { updateCharacterNotes, updateCharacterSkills, updateCharacterImage, updateCharacterNarrative, publishCharacterToPublic, unpublishCharacterFromPublic } from '../services/characterService';
import { optimizeImageForStorage } from '../utils/imageOptimizer';
import { updateCharacterShareMeta } from '../utils/seoMeta';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  X,
  Sparkles,
  BookOpen,
  ExternalLink,
  Printer,
  Shield,
  FileText,
  HeartPulse,
  Dices,
  Save,
  Check,
  Maximize2,
  Package,
  Crosshair,
  Truck,
  MessageSquare,
  AlertCircle,
  Upload,
  Camera,
  Share2,
  Copy,
  Edit3,
  Globe,
  Lock
} from 'lucide-react';

export default function CharacterSheetView({ character: initialChar, onClose, isStandalone = true }) {
  const { user } = useAuth();
  const [character, setCharacter] = useState(() => hydrateCharacter(initialChar));
  const [activeSkillCategory, setActiveSkillCategory] = useState('ALL');

  // Synchronize dynamic social and search engine metadata with character details
  React.useEffect(() => {
    if (character) {
      updateCharacterShareMeta(character);
    }
    return () => {
      // Clean up when unmounting if this was a standalone view or sheet
      if (isStandalone) {
        updateCharacterShareMeta(null);
      }
    };
  }, [character, isStandalone]);

  // Full-size image popup state
  const [isFullImageOpen, setIsFullImageOpen] = useState(false);

  // Editable Player Notes State (Equipment, Weapons, Vehicles, Comments)
  const [equipmentNotes, setEquipmentNotes] = useState(
    character?.equipmentNotes || character?.notes?.equipment || ''
  );
  const [weaponsNotes, setWeaponsNotes] = useState(
    character?.weaponsNotes || character?.notes?.weapons || ''
  );
  const [vehiclesNotes, setVehiclesNotes] = useState(
    character?.vehiclesNotes || character?.notes?.vehicles || ''
  );
  const [commentsNotes, setCommentsNotes] = useState(
    character?.commentsNotes || character?.generalNotes || character?.notes?.comments || ''
  );

  // Editable Character Dossier & Backstory Narrative State (with Markdown formatting)
  const [narrativeText, setNarrativeText] = useState(character?.narrative || '');
  const [isEditingNarrative, setIsEditingNarrative] = useState(false);
  const [isSavingNarrative, setIsSavingNarrative] = useState(false);
  const [narrativeSaveStatus, setNarrativeSaveStatus] = useState('');
  const [narrativeTab, setNarrativeTab] = useState('write'); // 'write' or 'preview'

  // Active notes tab
  const [activeNotesTab, setActiveNotesTab] = useState('equipment');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [notesSaveStatus, setNotesSaveStatus] = useState('');

  // Editable Sheet Skills (specifically for Languages #9-#13 and Additional Skills #61-#69)
  const [sheetSkills, setSheetSkills] = useState(() => hydrateCharacter(initialChar)?.sheetSkills || []);
  const [isSavingSkills, setIsSavingSkills] = useState(false);
  const [skillsSaveStatus, setSkillsSaveStatus] = useState('');
  const [isSkillsDirty, setIsSkillsDirty] = useState(false);

  // Custom Image Upload State
  const fileInputRef = useRef(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadStatus, setImageUploadStatus] = useState('');

  // Share URL state
  const [isSharing, setIsSharing] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [publicStatusMsg, setPublicStatusMsg] = useState('');

  if (!character) return null;

  // Authorization checks:
  // - Private vault characters: editable only if user is the owner (character.authorId === user.uid or user is logged in for their private sheet)
  // - Universal / Public characters: editable only if logged in with an email ending in @theengine.com AND is the owner/creator
  const isEngineStaff = Boolean(
    user && user.email && user.email.toLowerCase().endsWith('@theengine.com')
  );
  const isOwner = Boolean(
    user && (!character.authorId || character.authorId === user.uid)
  );
  // If character is marked isPublic (Universal character), requires Engine Staff (@theengine.com) AND Owner
  // If character is private, requires Owner
  const canEdit = character.isPublic ? (isEngineStaff && isOwner) : isOwner;

  const normalizedRace = (character.raceKey || 'human').toLowerCase().replace(/_.*$/, '');
  const raceProfile = RACE_VISUAL_PROFILES[normalizedRace] || RACE_VISUAL_PROFILES.human;
  const characterImageUrl = character.imageUrl || character.aiPortrait || raceProfile?.image || '/images/Genesislogo1.webp';

  // Caudex Centia Documentation URLs
  const raceCaudexUrl = `https://genesisrpg.com/docs/races/${normalizedRace}/index.html`;

  const getOccupationCaudexUrl = (occId, occName) => {
    const raw = `${occId || ''} ${occName || ''}`.toLowerCase();
    let hash = '';
    if (raw.includes('bounty') || raw.includes('assassin') || raw.includes('mercenary') || raw.includes('militia')) {
      hash = '#bounty-hunters';
    } else if (raw.includes('chaendler') || raw.includes('trader')) {
      hash = '#chaendlers';
    } else if (raw.includes('explorer') || raw.includes('scout') || raw.includes('prospector') || raw.includes('spacer')) {
      hash = '#explorers';
    } else if (raw.includes('investigator') || raw.includes('spy') || raw.includes('journo')) {
      hash = '#investigators';
    } else if (raw.includes('pirate') || raw.includes('smuggler')) {
      hash = '#pirates';
    } else if (raw.includes('specialist') || raw.includes('tech') || raw.includes('medic')) {
      hash = '#specialists';
    }
    return `https://genesisrpg.com/docs/characters/occupations/index.html${hash}`;
  };

  const occCaudexUrl = getOccupationCaudexUrl(character.vitals?.occupationId, character.vitals?.occupationName);

  const handleOpenInNewTab = () => {
    try {
      if (character.id) {
        const url = `${window.location.origin}/share/${character.id}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const charKey = `genesis_sheet_${Date.now()}`;
        localStorage.setItem(charKey, JSON.stringify(character));
        const url = `${window.location.origin}${window.location.pathname}?storageKey=${charKey}#sheet`;
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      console.error('Failed to open character sheet in new tab:', err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleTogglePublic = async () => {
    if (!user || !character.id) {
      setPublicStatusMsg('Must be signed in to change public status.');
      setTimeout(() => setPublicStatusMsg(''), 3000);
      return;
    }

    const willBePublic = !character.isPublic;
    setIsTogglingPublic(true);
    setPublicStatusMsg(willBePublic ? 'Publishing to Universe...' : 'Removing from Universe...');

    try {
      if (willBePublic) {
        await publishCharacterToPublic(user.uid, hydrateCharacter(character), character.id);
        setCharacter(prev => ({ ...prev, isPublic: true }));
        setPublicStatusMsg('Published to Genesis Universe!');
      } else {
        await unpublishCharacterFromPublic(user.uid, character.id);
        setCharacter(prev => ({ ...prev, isPublic: false }));
        setPublicStatusMsg('Character is now Private.');
      }
    } catch (err) {
      console.error('Failed to toggle public status on sheet:', err);
      setPublicStatusMsg(`Error: ${err.message}`);
    } finally {
      setIsTogglingPublic(false);
      setTimeout(() => setPublicStatusMsg(''), 4000);
    }
  };

  const handleShare = async () => {
    setIsSharing(true);
    setShareStatus('Publishing shareable record...');

    try {
      let sheetId = character.id;
      let shareUrl;

      // If user is authenticated, publish/sync to public_characters collection
      if (user) {
        sheetId = await publishCharacterToPublic(user.uid, hydrateCharacter(character), character.id);
        shareUrl = `${window.location.origin}/share/${sheetId}`;
      } else if (sheetId) {
        // If unauthenticated but character already has an ID, use the canonical /share/:id route
        shareUrl = `${window.location.origin}/share/${sheetId}`;
      } else {
        const charKey = `genesis_sheet_${Date.now()}`;
        localStorage.setItem(charKey, JSON.stringify(hydrateCharacter(character)));
        shareUrl = `${window.location.origin}${window.location.pathname}?storageKey=${charKey}#sheet`;
      }

      // Update meta tags for rich social previews
      updateCharacterShareMeta(character, shareUrl);

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareStatus('Share link copied to clipboard!');
      } else {
        // Fallback for non-secure contexts or older browsers
        window.prompt('Copy this shareable Character URL:', shareUrl);
        setShareStatus('Share link generated!');
      }
    } catch (err) {
      console.error('Failed to create share link:', err);
      // Fallback: If cloud error, use /share/:id if sheetId exists, else localStorage
      try {
        let fallbackUrl;
        if (character.id) {
          fallbackUrl = `${window.location.origin}/share/${character.id}`;
        } else {
          const charKey = `genesis_sheet_${Date.now()}`;
          localStorage.setItem(charKey, JSON.stringify(character));
          fallbackUrl = `${window.location.origin}${window.location.pathname}?storageKey=${charKey}#sheet`;
        }
        updateCharacterShareMeta(character, fallbackUrl);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(fallbackUrl);
        }
        setShareStatus('Share link copied to clipboard!');
      } catch (e) {
        setShareStatus('Could not generate share link.');
      }
    } finally {
      setIsSharing(false);
      setTimeout(() => setShareStatus(''), 4000);
    }
  };

  const handleSaveNarrative = async () => {
    setIsSavingNarrative(true);
    setNarrativeSaveStatus('Saving backstory...');

    const trimmed = narrativeText.slice(0, 5000);
    const updatedChar = {
      ...character,
      narrative: trimmed
    };
    setCharacter(updatedChar);

    // Update localStorage copy
    const charKey = `genesis_sheet_${character.id || 'current'}`;
    try {
      localStorage.setItem(charKey, JSON.stringify(updatedChar));
    } catch (e) {
      console.warn('Could not update localStorage copy with narrative:', e);
    }

    if (user && character.id) {
      try {
        await updateCharacterNarrative(user.uid, character.id, trimmed);
        setNarrativeSaveStatus('Backstory dossier saved!');
        setIsEditingNarrative(false);
      } catch (err) {
        console.error('Failed to save narrative to Firestore:', err);
        setNarrativeSaveStatus(`Saved locally (Cloud: ${err.message})`);
      }
    } else {
      setNarrativeSaveStatus('Saved to local session (sign in to sync to Cloud).');
      setIsEditingNarrative(false);
    }

    setIsSavingNarrative(false);
    setTimeout(() => setNarrativeSaveStatus(''), 4000);
  };

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    setNotesSaveStatus('');

    const notesPayload = {
      equipmentNotes: equipmentNotes.slice(0, 5000),
      weaponsNotes: weaponsNotes.slice(0, 5000),
      vehiclesNotes: vehiclesNotes.slice(0, 5000),
      commentsNotes: commentsNotes.slice(0, 5000),
      generalNotes: commentsNotes.slice(0, 5000),
      notes: {
        equipment: equipmentNotes.slice(0, 5000),
        weapons: weaponsNotes.slice(0, 5000),
        vehicles: vehiclesNotes.slice(0, 5000),
        comments: commentsNotes.slice(0, 5000),
      }
    };

    // Also update local character state & local storage cache
    const updatedChar = {
      ...character,
      ...notesPayload,
      sheetSkills
    };
    setCharacter(updatedChar);

    const charKey = `genesis_sheet_${character.id}`;
    try {
      localStorage.setItem(charKey, JSON.stringify(updatedChar));
    } catch (e) {
      console.warn('Could not update localStorage copy:', e);
    }

    if (user && character.id) {
      try {
        await updateCharacterNotes(user.uid, character.id, notesPayload);
        if (isSkillsDirty) {
          await updateCharacterSkills(user.uid, character.id, sheetSkills);
          setIsSkillsDirty(false);
        }
        setNotesSaveStatus('Saved to Foundation Database cloud!');
      } catch (err) {
        console.error('Failed to save notes to Firestore:', err);
        setNotesSaveStatus(`Saved locally (Cloud sync: ${err.message})`);
      }
    } else {
      setNotesSaveStatus('Saved to local session (sign in to persist to Cloud Foundation Database).');
    }

    setIsSavingNotes(false);
    setTimeout(() => setNotesSaveStatus(''), 4000);
  };

  // Additional Skills (#61 - #69) Handlers
  const handleSkillNameChange = (skillId, newName) => {
    setSheetSkills(prev => {
      const next = prev.map(sk => {
        if (sk.id === skillId) {
          return { ...sk, name: newName.slice(0, 50) };
        }
        return sk;
      });
      return next;
    });
    setIsSkillsDirty(true);
  };

  const handleSkillRatingChange = (skillId, newRatingStr) => {
    let val = parseInt(newRatingStr, 10);
    if (isNaN(val)) val = 0;
    if (val < 0) val = 0;
    if (val > 100) val = 100;

    setSheetSkills(prev => {
      const next = prev.map(sk => {
        if (sk.id === skillId) {
          return { ...sk, aptitude: val };
        }
        return sk;
      });
      return next;
    });
    setIsSkillsDirty(true);
  };

  const handleSaveSkills = async () => {
    setIsSavingSkills(true);
    setSkillsSaveStatus('');

    const updatedChar = {
      ...character,
      sheetSkills
    };
    setCharacter(updatedChar);

    const charKey = `genesis_sheet_${character.id}`;
    try {
      localStorage.setItem(charKey, JSON.stringify(updatedChar));
    } catch (e) {
      console.warn('Could not update localStorage copy:', e);
    }

    if (user && character.id) {
      try {
        await updateCharacterSkills(user.uid, character.id, sheetSkills);
        setIsSkillsDirty(false);
        setSkillsSaveStatus('Skills saved to Foundation Database cloud!');
      } catch (err) {
        console.error('Failed to save skills to Firestore:', err);
        setSkillsSaveStatus(`Saved locally (Cloud sync: ${err.message})`);
      }
    } else {
      setIsSkillsDirty(false);
      setSkillsSaveStatus('Saved to local session (sign in to persist to Cloud Foundation Database).');
    }

    setIsSavingSkills(false);
    setTimeout(() => setSkillsSaveStatus(''), 4000);
  };

  // Handle User Custom Image Upload
  const handleImageFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file type
    if (!file.type.startsWith('image/')) {
      setImageUploadStatus('Please select a valid image file (PNG, JPEG, WebP).');
      return;
    }

    setIsUploadingImage(true);
    setImageUploadStatus('Optimizing image...');

    try {
      // Read file as data URL
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Compress via off-screen canvas to safe JPEG format under Firestore's 1MB limit
      const optimizedImageUrl = await optimizeImageForStorage(rawDataUrl, 1024, 0.84);

      // Update state
      const updatedChar = {
        ...character,
        imageUrl: optimizedImageUrl,
        aiPortrait: optimizedImageUrl
      };
      setCharacter(updatedChar);

      // Cache locally
      const charKey = `genesis_sheet_${character.id}`;
      try {
        localStorage.setItem(charKey, JSON.stringify(updatedChar));
      } catch (e) {
        console.warn('Could not update localStorage with image:', e);
      }

      // Sync to Firestore if signed in
      if (user && character.id) {
        try {
          await updateCharacterImage(user.uid, character.id, optimizedImageUrl);
          setImageUploadStatus('Custom image saved to Foundation Database cloud!');
        } catch (err) {
          console.error('Failed to sync image to Cloud:', err);
          setImageUploadStatus(`Saved locally (Cloud: ${err.message})`);
        }
      } else {
        setImageUploadStatus('Custom image saved to current sheet!');
      }
    } catch (err) {
      console.error('Image upload failed:', err);
      setImageUploadStatus(`Upload failed: ${err.message}`);
    } finally {
      setIsUploadingImage(false);
      setTimeout(() => setImageUploadStatus(''), 5000);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 text-slate-100 font-['Rajdhani'] animate-fadeIn pb-16">
      {/* Top Banner / Actions Bar */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 shadow-2xl relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Genesis Tabletop RPG Official Character Record</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black font-['Orbitron'] text-white tracking-wide">
              {character.name}
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1">
              Species: <a
                href={raceCaudexUrl}
                target="_blank"
                rel="noreferrer"
                className="text-cyan-300 font-bold hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-300 transition inline-flex items-center space-x-0.5"
                title={`Read about ${character.raceKey} in Caudex Centia`}
              >
                <span>{character.raceKey?.toUpperCase()}</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a> •
              Sex: <span className="text-white font-medium">{character.sex}</span> •
              Occupation: <a
                href={occCaudexUrl}
                target="_blank"
                rel="noreferrer"
                className="text-white font-medium hover:text-amber-300 underline decoration-amber-500/50 hover:decoration-amber-300 transition inline-flex items-center space-x-0.5"
                title={`Read about ${character.vitals?.occupationName || 'Spacer'} in Caudex Centia`}
              >
                <span>{character.vitals?.occupationName || 'Spacer'}</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a> •
              Age: <span className="text-white font-medium">{character.vitals?.age} yrs</span> •
              Height: <span className="text-white font-medium">{character.vitals?.height} m</span> •
              Mass: <span className="text-white font-medium">{character.vitals?.mass} kg</span> •
              Wealth: <span className="text-amber-400 font-bold">{character.vitals?.wealth?.toLocaleString() ?? 0} Đ</span>
            </p>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {user && character.id && (
              <button
                type="button"
                onClick={handleTogglePublic}
                disabled={isTogglingPublic}
                className={`px-3 py-2 border rounded-xl text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer shadow-sm ${
                  character.isPublic
                    ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 hover:bg-emerald-900/60'
                    : 'bg-[#121828] border-slate-700 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40'
                }`}
                title={character.isPublic ? "Public in Genesis Universe (click to make Private)" : "Private (click to publish to Genesis Universe)"}
              >
                {character.isPublic ? (
                  <Globe className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-400" />
                )}
                <span>{publicStatusMsg || (character.isPublic ? 'Public in Universe' : 'Make Public')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              className="px-3.5 py-2 bg-gradient-to-r from-cyan-950 to-[#121828] hover:from-cyan-900 hover:to-slate-800 border border-cyan-500/50 hover:border-cyan-400 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer shadow-lg shadow-cyan-950/40"
              title="Share or Copy Public URL for this Character"
            >
              {shareStatus.includes('copied') ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Share2 className="w-4 h-4 text-cyan-400" />
              )}
              <span>{shareStatus || (isSharing ? 'Sharing...' : 'Share Record')}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 bg-[#121828] hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer"
              title="Print Official Character Sheet"
            >
              <Printer className="w-4 h-4 text-cyan-400" />
              <span>Print Sheet</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-mono transition cursor-pointer"
              >
                Close View
              </button>
            )}
          </div>
        </div>

        {/* Character Identity & Large Visual Portrait Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 items-start">
          {/* Larger Character Image with Click-to-Enlarge */}
          <div className="lg:col-span-4 flex flex-col items-center">
            <div
              onClick={() => setIsFullImageOpen(true)}
              className="group relative w-full max-w-[320px] aspect-square rounded-2xl overflow-hidden border-2 border-cyan-500/50 bg-black cursor-pointer shadow-2xl shadow-cyan-950/60 transition-transform duration-300 hover:scale-[1.02] hover:border-cyan-400"
              title="Click to view full-size character portrait"
            >
              <img
                src={characterImageUrl}
                alt={`${character.name} Portrait`}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                onError={(e) => { e.currentTarget.src = '/images/Genesislogo1.webp'; }}
              />

              {/* Hover Overlay with Enlarge Icon */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-cyan-300 font-mono text-xs">
                <Maximize2 className="w-8 h-8 mb-1 drop-shadow-md" />
                <span className="font-bold tracking-wider">CLICK TO ENLARGE</span>
              </div>

              {/* Badge */}
              <div className="absolute bottom-0 inset-x-0 p-2.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center justify-between font-mono text-[10px]">
                <span className="text-cyan-300 font-bold uppercase truncate">
                  {character.imageUrl || character.aiPortrait ? '🍌 Nano Banana Portrait' : 'Canonical Race Archetype'}
                </span>
                <span className="text-slate-400 shrink-0 flex items-center space-x-1">
                  <Maximize2 className="w-3 h-3" />
                  <span>Full Size</span>
                </span>
              </div>
            </div>

            <p className="text-[11px] font-mono text-slate-500 mt-2 text-center">
              Click character image to open full-size high-resolution viewer
            </p>

            {/* Custom Image Upload Button & Hidden Input (Enabled only if user has edit permission) */}
            {canEdit && (
              <div className="w-full max-w-[320px] mt-3 space-y-1.5 print:hidden">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageFileSelect}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="w-full px-4 py-2.5 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 rounded-xl text-xs font-mono font-bold uppercase transition flex items-center justify-center space-x-2 cursor-pointer shadow-md disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 text-cyan-400" />
                  <span>{isUploadingImage ? 'Processing Image...' : 'Upload Custom Image'}</span>
                </button>

                {imageUploadStatus && (
                  <div className="text-[11px] font-mono text-center text-amber-300 animate-fadeIn bg-slate-950/80 p-1.5 rounded-lg border border-slate-800">
                    {imageUploadStatus}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Narrative & Species Archetype Notes */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-[#111726]/80 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-800 text-xs font-mono">
                <span className="text-cyan-400 font-bold uppercase flex items-center space-x-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Character Dossier & Backstory Narrative</span>
                </span>
                
                <div className="flex items-center space-x-2">
                  {narrativeSaveStatus && (
                    <span className="text-[11px] font-mono text-emerald-400 animate-fadeIn flex items-center space-x-1">
                      <Check className="w-3 h-3" />
                      <span>{narrativeSaveStatus}</span>
                    </span>
                  )}

                  {canEdit && !isEditingNarrative ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNarrativeText(character.narrative || '');
                        setIsEditingNarrative(true);
                        setNarrativeTab('write');
                      }}
                      className="px-2.5 py-1 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded-lg text-xs font-mono flex items-center space-x-1 transition cursor-pointer"
                      title="Edit Dossier & Backstory (Markdown supported)"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Edit Backstory</span>
                    </button>
                  ) : canEdit && isEditingNarrative ? (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={handleSaveNarrative}
                        disabled={isSavingNarrative}
                        className="px-2.5 py-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-black font-bold rounded-lg text-xs font-mono flex items-center space-x-1 transition cursor-pointer shadow-sm"
                        title="Save Backstory changes"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSavingNarrative ? 'Saving...' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNarrativeText(character.narrative || '');
                          setIsEditingNarrative(false);
                        }}
                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-white rounded-lg text-xs font-mono transition cursor-pointer"
                        title="Cancel editing"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Editing Mode */}
              {isEditingNarrative ? (
                <div className="space-y-2.5 animate-fadeIn">
                  {/* Write vs Preview Toggle Bar */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                    <div className="flex items-center space-x-1 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => setNarrativeTab('write')}
                        className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                          narrativeTab === 'write'
                            ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Write (Markdown)
                      </button>
                      <button
                        type="button"
                        onClick={() => setNarrativeTab('preview')}
                        className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                          narrativeTab === 'preview'
                            ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Live Preview
                      </button>
                    </div>

                    <span className="text-[10px] font-mono text-slate-500">
                      {narrativeText.length}/5000 chars • Supports **bold**, *italic*, # Headings, lists, quotes
                    </span>
                  </div>

                  {narrativeTab === 'write' ? (
                    <textarea
                      value={narrativeText}
                      onChange={(e) => setNarrativeText(e.target.value.slice(0, 5000))}
                      rows={8}
                      placeholder="# Origin & Demeanor&#10;Write character backstory, military service, syndicate connections, or personality quirks here using standard Markdown...&#10;&#10;**Key Relationships:**&#10;- Smuggler contact in Epsilon Sector&#10;- Former mercenary squadmate"
                      className="w-full bg-[#0a0e1a] border border-cyan-500/30 focus:border-cyan-400 rounded-xl p-3 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-400 leading-relaxed resize-y"
                    />
                  ) : (
                    <div className="min-h-[190px] bg-[#0a0e1a]/80 border border-slate-800 rounded-xl p-4">
                      {narrativeText.trim().length > 0 ? (
                        <MarkdownRenderer content={narrativeText} />
                      ) : (
                        <p className="text-slate-600 italic font-mono text-xs">
                          Nothing to preview. Switch to &quot;Write&quot; to draft your character backstory.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Display Mode with Markdown Rendering */
                <div>
                  {character.narrative && character.narrative.trim().length > 0 ? (
                    <MarkdownRenderer content={character.narrative} />
                  ) : (
                    <div className="py-2 text-slate-500 font-sans text-sm italic flex items-center justify-between">
                      <span>No player narrative notes recorded. Click &quot;Edit Backstory&quot; to add background notes, origin lore, and Markdown formatting.</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Canonical Race Reference Profile */}
            <div className="bg-[#111726]/80 border border-slate-800 rounded-xl p-4 space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-800">
                <a
                  href={raceCaudexUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:text-cyan-300 font-bold uppercase flex items-center space-x-1 transition group"
                  title="View full species lore in Caudex Centia"
                >
                  <span>Canonical Physiology: {raceProfile?.name || character.raceKey}</span>
                  <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </a>
                <span className="text-slate-500 text-[10px]">Caudex Centia Sourcebook</span>
              </div>
              <p className="text-slate-400 font-sans text-xs leading-normal">
                {raceProfile?.visualDescription || "Official anatomical description and species notes."}
              </p>
            </div>

            {/* Appearance & Influence Adjustments */}
            {character.appearance && (
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 bg-[#111726]/80 border border-slate-800 rounded-xl flex justify-between items-center">
                  <span className="text-slate-400">Appearance Roll:</span>
                  <span className="text-white font-bold">{character.appearance} / 100</span>
                </div>
                {character.appearanceInfo && (
                  <div className="p-3 bg-[#111726]/80 border border-slate-800 rounded-xl flex justify-between items-center">
                    <span className="text-slate-400">Appraisal & Mod:</span>
                    <span className="text-cyan-400 font-bold">
                      {character.appearanceInfo.desc} ({character.appearanceInfo.mod >= 0 ? `+${character.appearanceInfo.mod}` : character.appearanceInfo.mod})
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grid: Primary Attributes & Combat Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Primary Attributes (Tables #1-2 & #1-4) */}
        <div className="lg:col-span-8 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="font-['Orbitron'] text-sm tracking-wide text-white font-bold flex flex-wrap items-center gap-1.5">
              <span>PRIMARY ATTRIBUTES</span>
              <span className="text-slate-400 font-mono text-xs font-normal">
                (
                <a
                  href="https://genesisrpg.com/docs/characters/char-gen-tables/index.html#2_attributes"
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center"
                  title="View Table #1-2 (Attributes) in Caudex Regulum"
                >
                  Table #1-2
                  <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
                </a>
                {' & '}
                <a
                  href="https://genesisrpg.com/docs/characters/char-gen-tables/index.html#4_influence_adjustment"
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center"
                  title="View Table #1-4 (Influence Adjustment) in Caudex Regulum"
                >
                  Table #1-4
                  <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
                </a>
                )
              </span>
            </span>
            <span className="text-xs font-mono text-cyan-400">Base + Variance</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center font-mono">
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">PS (Strength)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.ps}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">AG (Agility)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.ag}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">CO (Constitution)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.co}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">PR (Perception)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.pr}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">WS (Willpower)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.ws}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">IT (Intellect)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.it}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block">MC (Mental Ctrl)</span>
              <span className="text-2xl font-black text-white">{character.attributes?.mc}</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl border-cyan-500/40">
              <span className="text-xs text-slate-400 block">IN (Influence)</span>
              <span className="text-2xl font-black text-cyan-400">{character.attributes?.in}</span>
            </div>
          </div>
        </div>

        {/* Secondary Combat Attributes */}
        <div className="lg:col-span-4 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="font-['Orbitron'] text-sm tracking-wide text-white font-bold">
              COMBAT SPECS
            </span>
            <span className="text-xs font-mono text-cyan-400">Secondary</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="p-3 bg-[#111726] border border-cyan-500/30 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase">AIM</span>
              <span className="text-2xl font-black font-['Orbitron'] text-cyan-400">
                {character.secondaryStats?.aim}
              </span>
              <span className="text-[9px] text-slate-500 block">AM</span>
            </div>
            <div className="p-3 bg-[#111726] border border-amber-500/30 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase">BRAWL</span>
              <span className="text-2xl font-black font-['Orbitron'] text-amber-400">
                {character.secondaryStats?.brawl}
              </span>
              <span className="text-[9px] text-slate-500 block">BR</span>
            </div>
            <div className="p-3 bg-[#111726] border border-emerald-500/30 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase">MOVE</span>
              <span className="text-2xl font-black font-['Orbitron'] text-emerald-400">
                {character.secondaryStats?.move}
              </span>
              <span className="text-[9px] text-slate-500 block">MV</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Damage Points & Background Skills Allocations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Table #1-5: Damage Points per Segment */}
        <div className="lg:col-span-6 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-2 text-rose-400 font-mono text-xs uppercase tracking-wider">
              <HeartPulse className="w-4 h-4" />
              <span className="font-bold">Damage Record</span>
              <a
                href="https://genesisrpg.com/docs/characters/char-gen-tables/index.html#5_damage_points"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center space-x-0.5 ml-1"
                title="View Table #1-5 (Damage Points) in Caudex Regulum"
              >
                <span>(Table #1-5)</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a>
            </div>
            <span className="text-xs font-mono text-slate-400">Max Points per Segment</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
            {character.damagePoints && Object.entries(character.damagePoints).map(([key, item]) => {
              if (item.max === 0) return null;
              return (
                <div key={key} className="p-2.5 bg-[#111726] border border-slate-800 rounded-xl flex items-center justify-between">
                  <span className="text-slate-300 truncate pr-1">{item.name}</span>
                  <span className="text-cyan-400 font-bold shrink-0">{item.max} pts</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Table #1-6: Background Skill Points Allocation */}
        <div className="lg:col-span-6 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
              <BookOpen className="w-4 h-4" />
              <span className="font-bold">Background Skills</span>
              <a
                href="https://genesisrpg.com/docs/characters/char-gen-tables/index.html#6_background_skills"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center space-x-0.5 ml-1"
                title="View Table #1-6 (Background Skills) in Caudex Regulum"
              >
                <span>(Table #1-6)</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a>
            </div>
            <span className="text-xs font-mono text-slate-400">Racial Allocation</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Combat:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.com ?? 0} pts</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Language:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.lang ?? 0} pts</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Non-Technical:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.nontech ?? 0} pts</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Science:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.sci ?? 0} pts</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Social Science:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.socio ?? 0} pts</span>
            </div>
            <div className="p-3 bg-[#111726] border border-slate-800 rounded-xl flex justify-between items-center">
              <span className="text-slate-400">Technical:</span>
              <span className="text-base font-bold text-white">{character.bgSkills?.tech ?? 0} pts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Editable Player Notes: Equipment, Weapons, Vehicles, Comments */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-widest block">
              CUSTOM PLAYER ARCHIVE & GEAR MANIFEST
            </span>
            <h3 className="text-xl font-bold font-['Orbitron'] text-white">
              EQUIPMENT, WEAPONS, VEHICLES & COMMENTS
            </h3>
          </div>

          <div className="flex items-center space-x-2">
            {notesSaveStatus && (
              <span className="text-xs font-mono text-emerald-400 animate-fadeIn flex items-center space-x-1">
                <Check className="w-3.5 h-3.5" />
                <span>{notesSaveStatus}</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={isSavingNotes}
              className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black font-mono text-xs uppercase rounded-xl transition flex items-center space-x-1.5 shadow-md shadow-cyan-500/20 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingNotes ? 'Saving Notes...' : 'Save Notes'}</span>
            </button>
          </div>
        </div>

        {/* Notes Tabs */}
        <div className="flex flex-wrap gap-2 pt-1 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveNotesTab('equipment')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2 transition ${activeNotesTab === 'equipment'
                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 shadow-sm'
                : 'bg-[#111726] text-slate-400 hover:text-white border border-slate-800'
              }`}
          >
            <Package className="w-3.5 h-3.5 text-cyan-400" />
            <span>Equipment & Inventory</span>
            {equipmentNotes && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveNotesTab('weapons')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2 transition ${activeNotesTab === 'weapons'
                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 shadow-sm'
                : 'bg-[#111726] text-slate-400 hover:text-white border border-slate-800'
              }`}
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            <span>Weapons & Armaments</span>
            {weaponsNotes && <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveNotesTab('vehicles')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2 transition ${activeNotesTab === 'vehicles'
                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 shadow-sm'
                : 'bg-[#111726] text-slate-400 hover:text-white border border-slate-800'
              }`}
          >
            <Truck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Vehicles & Starships</span>
            {vehiclesNotes && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveNotesTab('comments')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2 transition ${activeNotesTab === 'comments'
                ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 shadow-sm'
                : 'bg-[#111726] text-slate-400 hover:text-white border border-slate-800'
              }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-violet-400" />
            <span>Comments & Campaign Notes</span>
            {commentsNotes && <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>}
          </button>
        </div>

        {/* Notes Editor Area */}
        <div className="pt-2">
          {activeNotesTab === 'equipment' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                <span>Personal gear, utility belts, communicators, scanner modules, credits, rations:</span>
                <span className="text-[10px] text-slate-500">{equipmentNotes.length}/5000</span>
              </div>
              <textarea
                value={equipmentNotes}
                onChange={(e) => setEquipmentNotes(e.target.value)}
                placeholder="List your standard equipment, encrypted comm-pads, breathers, medical stims, survival gear..."
                rows={6}
                maxLength={5000}
                className="w-full p-3.5 bg-[#0a0d14] border border-slate-800 focus:border-cyan-400 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none font-sans leading-relaxed resize-y"
              />
            </div>
          )}

          {activeNotesTab === 'weapons' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                <span>Sidearms, energy rifles, archaic blades, ammo clips, range & damage specifications:</span>
                <span className="text-[10px] text-slate-500">{weaponsNotes.length}/5000</span>
              </div>
              <textarea
                value={weaponsNotes}
                onChange={(e) => setWeaponsNotes(e.target.value)}
                placeholder="List weapons, ammo counts, calibrations (e.g. 'Plasma Carbine - Mk IV, 4 charge packs, Range 40m, Damage 4d10...')"
                rows={6}
                maxLength={5000}
                className="w-full p-3.5 bg-[#0a0d14] border border-slate-800 focus:border-amber-400 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none font-sans leading-relaxed resize-y"
              />
            </div>
          )}

          {activeNotesTab === 'vehicles' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                <span>Planetary skimmers, starfighters, cargo freighters, drive specs & modifications:</span>
                <span className="text-[10px] text-slate-500">{vehiclesNotes.length}/5000</span>
              </div>
              <textarea
                value={vehiclesNotes}
                onChange={(e) => setVehiclesNotes(e.target.value)}
                placeholder="List vehicles, planetary shuttles, hull integrity, warp drive specs, cargo hold contents..."
                rows={6}
                maxLength={5000}
                className="w-full p-3.5 bg-[#0a0d14] border border-slate-800 focus:border-emerald-400 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none font-sans leading-relaxed resize-y"
              />
            </div>
          )}

          {activeNotesTab === 'comments' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                <span>Campaign session logs, NPC contacts, faction standing, bounty notices, GM notes:</span>
                <span className="text-[10px] text-slate-500">{commentsNotes.length}/5000</span>
              </div>
              <textarea
                value={commentsNotes}
                onChange={(e) => setCommentsNotes(e.target.value)}
                placeholder="Add GM notes, faction contacts, syndicate bounties, rumors overheard in port taverns..."
                rows={6}
                maxLength={5000}
                className="w-full p-3.5 bg-[#0a0d14] border border-slate-800 focus:border-violet-400 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none font-sans leading-relaxed resize-y"
              />
            </div>
          )}
        </div>
      </div>

      {/* Encultured Skills (Table #1-7) */}
      {character.enculturedSkills && character.enculturedSkills.length > 0 && (
        <div className="bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-sm font-mono font-bold tracking-wider uppercase text-cyan-400 flex items-center space-x-1.5">
              <Sparkles className="w-4 h-4" />
              <span>Encultured Skills</span>
              <a
                href="https://genesisrpg.com/docs/characters/char-gen-tables/index.html#7_encultured_skills"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center space-x-0.5 ml-1 normal-case tracking-normal"
                title="View Table #1-7 (Encultured Skills) in Caudex Regulum"
              >
                <span>(Table #1-7 — Starting Cultural Aptitudes)</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a>
            </h4>
            <span className="text-xs font-mono text-slate-400">
              {character.enculturedSkills.length} Cultural Skills Active
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 font-mono">
            {character.enculturedSkills.map((sk, idx) => (
              <div
                key={`${sk.name}-${idx}`}
                className="p-3 bg-[#111726] border border-cyan-500/30 rounded-xl flex items-center justify-between text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-bold text-white truncate">{sk.name}</div>
                  <div className="text-[10px] text-slate-500">{sk.category} {sk.subSpecialtyOf ? `• ${sk.subSpecialtyOf}` : ''}</div>
                </div>
                <span className="text-lg font-black text-cyan-400 shrink-0">
                  {sk.aptitude}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full 69 Sheet Skills Roster */}
      {sheetSkills && sheetSkills.length > 0 && (
        <div className="bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-widest block">
                SKILL TAXONOMY
              </span>
              <h4 className="text-lg font-bold font-['Orbitron'] text-white flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                <span>Full 69-Skill Grid & Baseline Ratings</span>
              </h4>
            </div>

            <div className="flex items-center space-x-2">
              {skillsSaveStatus && (
                <span className="text-xs font-mono text-emerald-400 animate-fadeIn flex items-center space-x-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>{skillsSaveStatus}</span>
                </span>
              )}
              {isSkillsDirty && (
                <button
                  type="button"
                  onClick={handleSaveSkills}
                  disabled={isSavingSkills}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black font-mono text-xs uppercase rounded-xl transition flex items-center space-x-1.5 shadow-md shadow-cyan-500/20 disabled:opacity-50 cursor-pointer animate-pulse"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSkills ? 'Saving Skills...' : 'Save Skills'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-800/80">
            <div className="flex flex-wrap gap-1.5 text-xs font-mono">
              {['ALL', 'COMBAT', 'LANGUAGE', 'NON-TECH', 'SCIENCE', 'SOCIO-SCI', 'TECH', 'ADDITIONAL'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveSkillCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] transition ${activeSkillCategory === cat
                      ? 'bg-cyan-500 text-black font-bold shadow-md shadow-cyan-500/20'
                      : 'bg-[#111726] text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-mono text-slate-400 flex items-center space-x-1.5">
              <Edit3 className="w-3 h-3 text-cyan-400" />
              <span>Languages (#9–13) & Additional Skills (#61–69) are custom editable</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
            {sheetSkills
              .filter(sk => activeSkillCategory === 'ALL' || sk.area === activeSkillCategory || sk.category === activeSkillCategory)
              .map(sk => {
                const isAdditionalEditable = (sk.id >= 61 && sk.id <= 69) || (sk.id >= 9 && sk.id <= 13);

                if (isAdditionalEditable) {
                  return (
                    <div
                      key={sk.id}
                      className="p-2.5 rounded-xl border border-cyan-500/40 bg-cyan-950/20 text-xs font-mono flex items-center justify-between gap-2 transition hover:border-cyan-400 focus-within:border-cyan-400 focus-within:bg-cyan-950/30"
                    >
                      <div className="flex items-center space-x-1.5 min-w-0 flex-1">
                        <span className="text-[10px] text-cyan-400 font-bold shrink-0">#{sk.id}</span>
                        <input
                          type="text"
                          value={sk.name || ''}
                          placeholder={sk.id >= 9 && sk.id <= 13 ? `Language ${sk.id - 7}` : `Custom Skill #${sk.id}`}
                          onChange={(e) => handleSkillNameChange(sk.id, e.target.value)}
                          className="w-full bg-[#0a0e1a] border border-cyan-500/30 rounded px-2 py-1 text-xs text-cyan-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div className="flex items-center space-x-1 shrink-0">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={sk.aptitude ?? 0}
                          onChange={(e) => handleSkillRatingChange(sk.id, e.target.value)}
                          className="w-14 bg-[#0a0e1a] border border-cyan-500/30 rounded px-1.5 py-1 text-xs text-right font-bold text-cyan-300 focus:outline-none focus:border-cyan-400"
                        />
                        <span className="text-cyan-400 font-bold text-xs">%</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={sk.id}
                    className={`p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between transition ${sk.isEncultured
                        ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200 shadow-sm shadow-cyan-950/60'
                        : 'bg-[#111726] border-slate-800 text-slate-300'
                      }`}
                  >
                    <div className="min-w-0 pr-2 truncate">
                      <span className="text-[10px] text-slate-500 mr-1.5">#{sk.id}</span>
                      <span className={sk.isEncultured ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                        {sk.name}
                      </span>
                      {sk.isEncultured && (
                        <span className="ml-1 text-[8px] px-1 py-0.2 bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 rounded uppercase">
                          Encultured
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-sm font-black ${sk.isEncultured ? 'text-cyan-400' : 'text-slate-400'}`}>
                        {sk.aptitude}%
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Full-Size Character Image Modal Popup (positioned at the top of the screen) */}
      {isFullImageOpen && (
        <div
          onClick={() => setIsFullImageOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-4 sm:pt-6 bg-black/90 backdrop-blur-md animate-fadeIn cursor-pointer overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[94vh] flex flex-col items-center bg-[#070a12] border-2 border-cyan-500/60 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-2xl overflow-hidden mt-1 sm:mt-2"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setIsFullImageOpen(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 bg-black/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-full transition z-10 border border-slate-700 cursor-pointer"
              title="Close Full Image"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            {/* High-Resolution Portrait */}
            <div className="relative rounded-xl sm:rounded-2xl overflow-hidden max-h-[78vh] flex items-center justify-center bg-black w-full">
              <img
                src={characterImageUrl}
                alt={`${character.name} Full Portrait`}
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-xl sm:rounded-2xl shadow-2xl"
                onError={(e) => { e.currentTarget.src = '/images/Genesislogo1.webp'; }}
              />
            </div>

            {/* Bottom Caption & Upload Shortcut */}
            <div className="w-full pt-3 px-1 sm:px-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-xs text-slate-400">
              <div>
                <span className="text-white font-bold text-sm block font-['Orbitron']">{character.name}</span>
                <span>{character.raceKey?.toUpperCase()} • {character.sex} • {character.vitals?.occupationName || 'Spacer'}</span>
              </div>
              <div className="flex items-center space-x-3 self-end sm:self-center">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFullImageOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="px-2.5 py-1 bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 rounded-lg text-[11px] flex items-center space-x-1 cursor-pointer transition"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Replace Image</span>
                  </button>
                )}
                <span className="text-cyan-400 text-right">
                  {character.imageUrl || character.aiPortrait ? '🍌 Character Portrait' : 'Canonical Genesis Race Archetype'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
