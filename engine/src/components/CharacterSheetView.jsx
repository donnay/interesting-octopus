import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { RACE_VISUAL_PROFILES, buildCharacterPortraitPrompt, generateAiPortraitUrl } from '../data/raceVisuals';
import { hydrateCharacter, rollDie, rollDice } from '../data/chargenRules';
import { AIPC_DOCTRINES, AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { resolveCharacterBranchPatch } from '../data/psfBranches';
import { resolveCharacterOccupationLogo } from '../data/occupationLogos';
import { updateCharacterNotes, updateCharacterSkills, updateCharacterImage, updateCharacterDamage, updateCharacterNarrative, updateCharacterAiConfig, publishCharacterToPublic, unpublishCharacterFromPublic } from '../services/characterService';
import { generateGeminiNanoBananaPortrait, getStoredGeminiApiKey, setStoredGeminiApiKey } from '../services/geminiService';
import { optimizeImageForStorage } from '../utils/imageOptimizer';
import { updateCharacterShareMeta } from '../utils/seoMeta';
import { trackEvent } from '../utils/analytics';
import { recordDiceRoll } from '../services/rollLogService';
import { MarkdownRenderer } from './MarkdownRenderer';
import GeminiKeyModal from './GeminiKeyModal';
import { getTeamsForCharacter, getUserTeams, addCharacterToTeam, removeCharacterFromTeam } from '../services/teamService';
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
  Lock,
  RefreshCw,
  Key,
  Plus,
  Minus,
  RotateCcw,
  Zap,
  Users,
  ShoppingBag,
  Bot
} from 'lucide-react';

export default function CharacterSheetView({ character: initialChar, onClose, onOpenShop, isStandalone = true }) {
  const { user } = useAuth();
  const [character, setCharacter] = useState(() => hydrateCharacter(initialChar));
  const [activeSkillCategory, setActiveSkillCategory] = useState('ALL');

  // Synchronize internal state whenever initialChar changes or is updated from parent
  useEffect(() => {
    if (initialChar) {
      const hydrated = hydrateCharacter(initialChar);
      setCharacter(hydrated);
      setEquipmentNotes(hydrated?.equipmentNotes || hydrated?.notes?.equipment || '');
      setWeaponsNotes(hydrated?.weaponsNotes || hydrated?.notes?.weapons || '');
      setVehiclesNotes(hydrated?.vehiclesNotes || hydrated?.notes?.vehicles || '');
      setCommentsNotes(hydrated?.commentsNotes || hydrated?.generalNotes || hydrated?.notes?.comments || '');
      setNarrativeText(hydrated?.narrative || '');
      setControlMode(hydrated?.controlMode === 'aiPC' ? 'aiPC' : 'pc');
      setAiDoctrine(hydrated?.aiDoctrine || 'balanced');
      setAiPersona(hydrated?.aiPersona || '');
      setSheetSkills(hydrated?.sheetSkills || []);
      setDamagePoints(hydrated?.damagePoints || {});
    }
  }, [initialChar]);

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

  // AI Game Master Companion (aiPC) Configuration State
  const [controlMode, setControlMode] = useState(character?.controlMode === 'aiPC' ? 'aiPC' : 'pc');
  const [aiDoctrine, setAiDoctrine] = useState(character?.aiDoctrine || 'balanced');
  const [aiPersona, setAiPersona] = useState(character?.aiPersona || '');
  const [isSavingAiConfig, setIsSavingAiConfig] = useState(false);
  const [aiConfigSaveStatus, setAiConfigSaveStatus] = useState('');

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

  // AI Portrait Regeneration State (Nano Banana / Gemini)
  const [isRegeneratingPortrait, setIsRegeneratingPortrait] = useState(false);
  const [portraitRegenStatus, setPortraitRegenStatus] = useState('');
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);

  // Anatomical Visual Health & Damage Tracking State
  const [damagePoints, setDamagePoints] = useState(() => {
    const hydrated = hydrateCharacter(initialChar);
    return hydrated?.damagePoints || {};
  });
  const [isSavingDamage, setIsSavingDamage] = useState(false);
  const [damageSaveStatus, setDamageSaveStatus] = useState('');
  const [isDamageDirty, setIsDamageDirty] = useState(false);
  const [isAnatomicalModalOpen, setIsAnatomicalModalOpen] = useState(false);

  // Floating Dice Roller Palette State
  const [isDicePaletteOpen, setIsDicePaletteOpen] = useState(false);
  const [activeRollTarget, setActiveRollTarget] = useState(null); // { name: 'PS', value: 75, type: 'Attribute' }
  const [diceRollResult, setDiceRollResult] = useState(null); // { roll, target, success, margin, statName, diceType, timestamp }
  const [rollHistory, setRollHistory] = useState([]);

  // Share URL state
  const [isSharing, setIsSharing] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [publicStatusMsg, setPublicStatusMsg] = useState('');

  // Tactical Squads / Teams affiliations state
  const [affiliatedTeams, setAffiliatedTeams] = useState([]);
  const [availableUserTeams, setAvailableUserTeams] = useState([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);
  const [teamActionStatus, setTeamActionStatus] = useState('');
  const [selectedTeamToJoin, setSelectedTeamToJoin] = useState('');

  // Fetch team affiliations for this character
  useEffect(() => {
    let isMounted = true;
    async function loadTeams() {
      if (!character?.id) {
        setAffiliatedTeams([]);
        return;
      }
      setIsLoadingTeams(true);
      try {
        const teams = await getTeamsForCharacter(character.id);
        if (isMounted) {
          setAffiliatedTeams(teams);
        }
        if (user?.uid) {
          const uTeams = await getUserTeams(user.uid);
          if (isMounted) {
            setAvailableUserTeams(uTeams);
          }
        }
      } catch (err) {
        console.error('Failed to load squads for character:', err);
      } finally {
        if (isMounted) setIsLoadingTeams(false);
      }
    }
    loadTeams();
    return () => { isMounted = false; };
  }, [character?.id, user?.uid]);

  const handleAssignToTeam = async (teamId) => {
    if (!teamId || !user || !character) return;
    try {
      setTeamActionStatus('Assigning to squad...');
      await addCharacterToTeam(teamId, user, character);
      const updated = await getTeamsForCharacter(character.id);
      setAffiliatedTeams(updated);
      setSelectedTeamToJoin('');
      setTeamActionStatus('Assigned to squad!');
      setTimeout(() => setTeamActionStatus(''), 3000);
    } catch (err) {
      console.error('Failed to join team:', err);
      setTeamActionStatus(`Error: ${err.message}`);
      setTimeout(() => setTeamActionStatus(''), 4000);
    }
  };

  const handleLeaveTeam = async (teamId) => {
    if (!teamId || !character?.id) return;
    if (!window.confirm('Remove this character from this tactical squad?')) return;
    try {
      setTeamActionStatus('Detaching from squad...');
      await removeCharacterFromTeam(teamId, character.id);
      const updated = await getTeamsForCharacter(character.id);
      setAffiliatedTeams(updated);
      setTeamActionStatus('Detached from squad.');
      setTimeout(() => setTeamActionStatus(''), 3000);
    } catch (err) {
      console.error('Failed to leave team:', err);
      setTeamActionStatus(`Error: ${err.message}`);
      setTimeout(() => setTeamActionStatus(''), 4000);
    }
  };

  if (!character) return null;

  // Authorization checks:
  // - Character Owners: can edit, re-gen portrait, track damage, and update notes/narrative
  // - Super Users (@theengine.com or kevindclarke@gmail.com): have full administrative edit rights over all characters
  const isEngineStaff = Boolean(
    user && user.email && (
      user.email.toLowerCase().endsWith('@theengine.com') ||
      user.email.toLowerCase() === 'kevindclarke@gmail.com'
    )
  );
  const isOwner = Boolean(
    user && (!character.authorId || character.authorId === user.uid)
  );
  // Owners can edit their own characters; @theengine.com staff has superuser admin rights
  const canEdit = isEngineStaff || isOwner;

  const normalizedRace = (character.raceKey || 'human').toLowerCase().replace(/_.*$/, '');
  const raceProfile = RACE_VISUAL_PROFILES[normalizedRace] || RACE_VISUAL_PROFILES.human;
  const characterImageUrl = character.imageUrl || character.aiPortrait || raceProfile?.image || '/images/Genesislogo1.webp';
  const branchPatch = resolveCharacterBranchPatch(character);
  const occupationLogo = !branchPatch ? resolveCharacterOccupationLogo(character) : null;

  // Caudex Centia Documentation URLs
  const raceCaudexUrl = `https://genesisrpg.com/centia/races/${normalizedRace}/index.html`;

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
    return `https://genesisrpg.com/regulum/characters/occupations/index.html${hash}`;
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
    trackEvent('character_share', {
      engine_module: 'sheet',
      species: character?.raceKey || 'unknown',
      share_method: 'print'
    });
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
      trackEvent('character_share', {
        engine_module: 'sheet',
        species: character?.raceKey || 'unknown',
        share_method: user || sheetId ? 'cloud_link' : 'local_link'
      });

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

  const handleSaveAiConfig = async (overrideMode = controlMode, overrideDoctrine = aiDoctrine, overridePersona = aiPersona) => {
    setIsSavingAiConfig(true);
    setAiConfigSaveStatus('');

    const cleanMode = overrideMode === 'aiPC' ? 'aiPC' : 'pc';
    const cleanDoctrine = overrideDoctrine || 'balanced';
    const cleanPersona = overridePersona || '';
    const updatedChar = {
      ...character,
      controlMode: cleanMode,
      aiDoctrine: cleanDoctrine,
      aiPersona: cleanPersona,
      vitals: {
        ...(character.vitals || {}),
        controlMode: cleanMode,
        aiDoctrine: cleanDoctrine,
        aiPersona: cleanPersona
      }
    };
    setCharacter(updatedChar);

    if (character.id) {
      try {
        localStorage.setItem(`genesis_sheet_${character.id}`, JSON.stringify(updatedChar));
      } catch {}
    }

    if (user && character.id && canEdit) {
      try {
        await updateCharacterAiConfig(user.uid, character.id, {
          controlMode: cleanMode,
          aiDoctrine: overrideDoctrine || 'balanced',
          aiPersona: overridePersona || ''
        });
        setAiConfigSaveStatus(
          cleanMode === 'aiPC'
            ? 'Designated as aiPC Companion & synced to Cloud!'
            : 'Set to Player Character (PC) & synced to Cloud!'
        );
      } catch (err) {
        console.error('Failed to save aiPC config:', err);
        setAiConfigSaveStatus(`Saved locally (Cloud sync: ${err.message})`);
      }
    } else {
      setAiConfigSaveStatus('Saved to active session.');
    }

    setIsSavingAiConfig(false);
    setTimeout(() => setAiConfigSaveStatus(''), 4000);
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

  // Handler: Re-generate AI Profile Portrait using Nano Banana / Gemini
  const handleRegeneratePortrait = async () => {
    setIsRegeneratingPortrait(true);
    setPortraitRegenStatus('Synthesizing portrait with Gemini Nano Banana...');

    const activeApiKey = getStoredGeminiApiKey();
    const prompt = buildCharacterPortraitPrompt(character);

    try {
      let finalDataUrl = null;
      let generatedSeed = character.portraitSeed || null;

      if (activeApiKey) {
        // Direct call with user's configured Google AI Studio API key (preserve seed or generate new)
        const result = await generateGeminiNanoBananaPortrait(prompt, activeApiKey);
        finalDataUrl = typeof result === 'object' && result.imageUrl ? result.imageUrl : result;
        if (typeof result === 'object' && result.seed != null) {
          generatedSeed = result.seed;
        }
      } else {
        // Fallback to high-quality procedural seed url
        const seedUrl = generateAiPortraitUrl(character.raceKey, character.sex, character.vitals?.occupationName);
        finalDataUrl = seedUrl;
      }

      if (!finalDataUrl) {
        throw new Error('Image generator returned empty result.');
      }

      // Optimize image format and dimensions for responsive UI & database persistence
      let optimizedImageUrl = finalDataUrl;
      if (finalDataUrl.startsWith('data:image')) {
        setPortraitRegenStatus('Optimizing portrait data...');
        optimizedImageUrl = await optimizeImageForStorage(finalDataUrl, 1024, 0.85);
      }

      const updatedChar = {
        ...character,
        imageUrl: optimizedImageUrl,
        aiPortrait: optimizedImageUrl,
        ...(generatedSeed != null ? { portraitSeed: generatedSeed } : {})
      };
      setCharacter(updatedChar);

      // Save locally
      const charKey = `genesis_sheet_${character.id}`;
      try {
        localStorage.setItem(charKey, JSON.stringify(updatedChar));
      } catch (e) {
        console.warn('Could not update localStorage with new portrait:', e);
      }

      // Sync to Cloud if signed in
      if (user && character.id) {
        try {
          await updateCharacterImage(user.uid, character.id, optimizedImageUrl, generatedSeed);
          setPortraitRegenStatus('🍌 Nano Banana portrait synced to Cloud!');
        } catch (cloudErr) {
          console.error('Failed to sync portrait to cloud:', cloudErr);
          setPortraitRegenStatus('Saved locally (Cloud sync failed).');
        }
      } else {
        setPortraitRegenStatus('🍌 Nano Banana portrait updated!');
      }
    } catch (err) {
      console.error('Portrait regeneration failed:', err);
      if (err.message && (err.message.includes('402') || err.message.includes('Prepayment') || err.message.includes('credits') || err.message.includes('API key'))) {
        setPortraitRegenStatus(`API Key notice: ${err.message}`);
        setIsKeyModalOpen(true);
      } else {
        setPortraitRegenStatus(`Generation notice: ${err.message || 'Error occurred'}`);
      }
    } finally {
      setIsRegeneratingPortrait(false);
      setTimeout(() => setPortraitRegenStatus(''), 6000);
    }
  };

  // Handler: Health & Damage Points Adjustment
  const handleAdjustSegmentDamage = (segmentKey, delta) => {
    setDamagePoints(prev => {
      const seg = prev[segmentKey];
      if (!seg) return prev;
      const currentVal = seg.current !== undefined ? seg.current : seg.max;
      const nextVal = Math.max(0, Math.min(seg.max, currentVal + delta));
      return {
        ...prev,
        [segmentKey]: {
          ...seg,
          current: nextVal
        }
      };
    });
    setIsDamageDirty(true);
  };

  const handleResetSegmentDamage = (segmentKey) => {
    setDamagePoints(prev => {
      const seg = prev[segmentKey];
      if (!seg) return prev;
      return {
        ...prev,
        [segmentKey]: {
          ...seg,
          current: seg.max
        }
      };
    });
    setIsDamageDirty(true);
  };

  const handleResetAllDamage = () => {
    setDamagePoints(prev => {
      const reset = {};
      Object.entries(prev).forEach(([key, seg]) => {
        reset[key] = {
          ...seg,
          current: seg.max
        };
      });
      return reset;
    });
    setIsDamageDirty(true);
  };

  const handleSaveDamage = async () => {
    setIsSavingDamage(true);
    setDamageSaveStatus('');

    const updatedChar = {
      ...character,
      damagePoints
    };
    setCharacter(updatedChar);

    const charKey = `genesis_sheet_${character.id}`;
    try {
      localStorage.setItem(charKey, JSON.stringify(updatedChar));
    } catch (e) {
      console.warn('Could not update localStorage damage copy:', e);
    }

    if (user && character.id) {
      try {
        await updateCharacterDamage(user.uid, character.id, damagePoints);
        setIsDamageDirty(false);
        setDamageSaveStatus('Health record saved to Foundation Database cloud!');
      } catch (err) {
        console.error('Failed to save damage to Firestore:', err);
        setDamageSaveStatus(`Saved locally (Cloud: ${err.message})`);
      }
    } else {
      setIsDamageDirty(false);
      setDamageSaveStatus('Health record saved locally.');
    }

    setIsSavingDamage(false);
    setTimeout(() => setDamageSaveStatus(''), 4000);
  };

  // Handler: Dice Rolling Engine against character sheet stats
  const handleRollDice = (diceType = '1:100sd', targetOverride = null) => {
    let rollValue = 0;
    let rollDetail = '';
    let individualRolls = [];
    let diceCount = 1;
    let diceSides = 100;

    if (diceType === '1:100sd') {
      rollValue = rollDie(100);
      individualRolls = [rollValue];
      diceCount = 1;
      diceSides = 100;
      rollDetail = `d100 = ${rollValue}`;
    } else if (diceType === '1:10sd') {
      rollValue = rollDie(10);
      individualRolls = [rollValue];
      diceCount = 1;
      diceSides = 10;
      rollDetail = `d10 = ${rollValue}`;
    } else if (diceType === '3:10sd') {
      const d1 = rollDie(10);
      const d2 = rollDie(10);
      const d3 = rollDie(10);
      individualRolls = [d1, d2, d3];
      diceCount = 3;
      diceSides = 10;
      rollValue = d1 + d2 + d3;
      rollDetail = `3d10 (${d1}+${d2}+${d3}) = ${rollValue}`;
    } else if (diceType === '5:10sd') {
      const dice = [rollDie(10), rollDie(10), rollDie(10), rollDie(10), rollDie(10)];
      individualRolls = dice;
      diceCount = 5;
      diceSides = 10;
      rollValue = dice.reduce((a, b) => a + b, 0);
      rollDetail = `5d10 (${dice.join('+')}) = ${rollValue}`;
    }

    const target = targetOverride || activeRollTarget;
    let isSuccess = null;
    let margin = 0;
    let isCritical = false;

    if (target && target.value !== undefined && diceType === '1:100sd') {
      // In Genesis RPG percentile tests: roll <= target is SUCCESS
      isSuccess = rollValue <= target.value;
      margin = target.value - rollValue; // positive = succeeded by X, negative = failed by X
      if (rollValue <= 5) isCritical = 'Critical Success';
      else if (rollValue >= 96) isCritical = 'Critical Failure';
    }

    const result = {
      roll: rollValue,
      rollDetail,
      diceType,
      target: target ? target.value : null,
      statName: target ? target.name : null,
      statType: target ? target.type : null,
      isSuccess,
      margin,
      isCritical,
      timestamp: new Date().toLocaleTimeString()
    };

    recordDiceRoll({
      characterName: character?.name || 'Operative',
      source: 'sheet',
      notation: diceType,
      count: diceCount,
      sides: diceSides,
      rolls: individualRolls,
      sum: rollValue,
      label: target?.name ? `${target.name}${target.type ? ` (${target.type})` : ''}` : 'Sheet Roll',
      target: target && target.value !== undefined && diceType === '1:100sd' ? target.value : null,
      passed: isSuccess,
      margin: isSuccess !== null ? margin : null,
      critical: isCritical || null
    });

    setDiceRollResult(result);
    setRollHistory(prev => [result, ...prev.slice(0, 19)]);
    setIsDicePaletteOpen(true);
  };

  const handleStatClickToRoll = (statName, statValue, statType = 'Attribute') => {
    const targetObj = { name: statName, value: statValue, type: statType };
    setActiveRollTarget(targetObj);
    handleRollDice('1:100sd', targetObj);
  };

  return (
    <div className="w-full space-y-6 text-slate-100 font-['Rajdhani'] animate-fadeIn pb-16">
      {/* Top Banner / Actions Bar */}
      <div className="bg-[#0b0f19] border border-cyan-500/40 rounded-2xl p-6 shadow-2xl relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Genesis Tabletop RPG Official Character Record</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl sm:text-4xl font-black font-['Orbitron'] text-white tracking-wide">
                {character.name}
              </h1>
              {character.controlMode === 'aiPC' && (
                <span
                  className="px-2.5 py-1 rounded-lg bg-fuchsia-950/80 border border-fuchsia-500/50 text-fuchsia-300 font-mono text-xs font-bold flex items-center gap-1.5"
                  title={`AI Game Master Companion • Doctrine: ${AIPC_DOCTRINE_MAP[character.aiDoctrine]?.label || 'Balanced'}`}
                >
                  <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                  <span>aiPC • {AIPC_DOCTRINE_MAP[character.aiDoctrine]?.shortLabel || 'Balanced'}</span>
                </span>
              )}
            </div>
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
              onClick={() => {
                if (onOpenShop) {
                  onOpenShop(character);
                } else {
                  try {
                    sessionStorage.setItem('genesis_shop_target_char', JSON.stringify(character));
                  } catch {}
                  window.location.href = `/machina/shop?characterId=${encodeURIComponent(character.id || '')}`;
                }
              }}
              className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer"
              title="Open Foundation Outfitter & Exchange with this Character"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>Outfit in Shop</span>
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

            <a
              href="/#teams"
              onClick={() => {
                if (onClose) onClose();
              }}
              className="px-3.5 py-2 bg-[#121828] hover:bg-cyan-950/40 border border-cyan-800/50 hover:border-cyan-500/50 text-cyan-300 rounded-xl text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer"
              title="Character Teams & Squads Registry"
            >
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Teams</span>
            </a>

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
                fetchPriority={isStandalone ? 'high' : undefined}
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
                  {character.isCanonical
                    ? '📜 Canonical Caudex Portrait'
                    : character.imageUrl || character.aiPortrait
                      ? '🍌 Nano Banana Portrait'
                      : 'Canonical Race Archetype'}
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

            {/* Custom Image Upload & Nano Banana Re-gen Buttons (Enabled only if user has edit permission) */}
            {canEdit && (
              <div className="w-full max-w-[320px] mt-3 space-y-2 print:hidden">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageFileSelect}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />
                
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImage || isRegeneratingPortrait}
                    className="px-3 py-2 bg-[#121828] hover:bg-cyan-950/60 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 rounded-xl text-[11px] font-mono font-bold uppercase transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-md disabled:opacity-50"
                    title="Upload your own character portrait image"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isUploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRegeneratePortrait}
                    disabled={isUploadingImage || isRegeneratingPortrait}
                    className="px-3 py-2 bg-gradient-to-r from-amber-950/80 to-[#121828] hover:from-amber-900/80 hover:to-slate-800 border border-amber-500/40 hover:border-amber-400 text-amber-300 rounded-xl text-[11px] font-mono font-bold uppercase transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-md disabled:opacity-50"
                    title="Regenerate character portrait using Google Gemini Nano Banana model"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isRegeneratingPortrait ? 'animate-spin' : ''}`} />
                    <span>{isRegeneratingPortrait ? 'Synthesizing...' : 'Re-Gen Portrait 🍌'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between px-1 text-[10px] font-mono text-slate-400">
                  <span className="flex items-center space-x-1">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    <span>Google AI Studio synthesis</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsKeyModalOpen(true)}
                    className="text-amber-400 hover:text-amber-300 underline flex items-center space-x-1 cursor-pointer"
                    title="Configure personal Google Gemini API Key"
                  >
                    <Key className="w-2.5 h-2.5" />
                    <span>API Key</span>
                  </button>
                </div>

                {portraitRegenStatus && (
                  <div className="text-[11px] font-mono text-center text-amber-300 animate-fadeIn bg-slate-950/90 p-2 rounded-lg border border-amber-500/40">
                    {portraitRegenStatus}
                  </div>
                )}

                {imageUploadStatus && (
                  <div className="text-[11px] font-mono text-center text-cyan-300 animate-fadeIn bg-slate-950/90 p-1.5 rounded-lg border border-slate-800">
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

            {/* Canonical Story & Caudex Appearances Cross-Links */}
            {branchPatch && (
              <div className="bg-[#111726]/80 border border-cyan-500/35 rounded-xl p-3.5 flex items-center justify-between gap-3 font-mono text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={branchPatch.svgUrl}
                    alt={`${branchPatch.name} official emblem`}
                    loading="lazy"
                    width="52"
                    height="52"
                    className="w-13 h-13 shrink-0 object-contain drop-shadow-md"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] text-amber-300 uppercase tracking-wider">
                      Official PSF Branch Insignia • {branchPatch.founded}
                    </div>
                    <div className="font-bold text-white truncate">
                      {branchPatch.code} — {branchPatch.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-sans truncate">
                      {branchPatch.subtitle}
                    </div>
                  </div>
                </div>
                <a
                  href={branchPatch.loreUrl}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 text-[11px] shrink-0 flex items-center gap-1 transition"
                >
                  <span>Heraldry</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            )}
            {occupationLogo && (
              <div className="bg-[#111726]/80 border border-amber-500/35 rounded-xl p-3.5 flex items-center justify-between gap-3 font-mono text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={occupationLogo.svgUrl}
                    alt={`${occupationLogo.name} official emblem`}
                    loading="lazy"
                    width="52"
                    height="52"
                    className="w-13 h-13 shrink-0 object-contain drop-shadow-md"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] text-amber-300 uppercase tracking-wider">
                      Occupation / Guild Heraldry
                    </div>
                    <div className="font-bold text-white truncate">
                      {occupationLogo.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-sans truncate">
                      {occupationLogo.subtitle}
                    </div>
                  </div>
                </div>
                <a
                  href={occupationLogo.loreUrl}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-950/70 border border-amber-500/40 text-amber-300 text-[11px] shrink-0 flex items-center gap-1 transition"
                >
                  <span>Lore</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            )}
            {Array.isArray(character.storyAppearances) && character.storyAppearances.length > 0 && (
              <div className="bg-[#111726]/80 border border-amber-500/35 rounded-xl p-4 space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-amber-300 font-bold uppercase flex items-center space-x-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    <span>Canonical Story &amp; Caudex Appearances</span>
                  </span>
                  {character.canonicalGroup && (
                    <span className="text-[10px] text-amber-400/80">{character.canonicalGroup}</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {character.storyAppearances.map((st, idx) => (
                    <a
                      key={`${st.url}-${idx}`}
                      href={st.url}
                      className="p-2.5 rounded-lg bg-slate-900/90 hover:bg-cyan-950/50 border border-slate-800 hover:border-cyan-500/50 transition flex items-start justify-between gap-2 group"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-cyan-300 group-hover:text-cyan-200 truncate">
                          {st.title}
                        </div>
                        {st.section && (
                          <div className="text-[10px] text-amber-300/80 uppercase">{st.section}</div>
                        )}
                        {st.role && (
                          <div className="text-[11px] text-slate-400 font-sans leading-snug mt-0.5">
                            {st.role}
                          </div>
                        )}
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}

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

            {/* AI Game Master Companion (aiPC) Designation & Tactical Doctrine Card */}
            <div className="bg-[#111726]/80 border border-fuchsia-500/30 rounded-xl p-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-fuchsia-300 font-bold uppercase flex items-center space-x-1.5">
                  <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                  <span>Operative Control &amp; aiPC Companion Profile</span>
                </span>
                {aiConfigSaveStatus && (
                  <span role="status" aria-live="polite" className="text-[11px] text-emerald-300">
                    {aiConfigSaveStatus}
                  </span>
                )}
              </div>

              {canEdit ? (
                <div className="space-y-3">
                  <fieldset className="space-y-2">
                    <legend className="text-[11px] text-slate-400">
                      Default squad control mode (marking a Public character as <strong className="text-fuchsia-300">aiPC</strong> lets other Squads recruit them as an AI-piloted companion):
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-900/90 border border-slate-700">
                        <input
                          type="radio"
                          id={`sheet-mode-pc-${character.id || 'local'}`}
                          name={`sheet-control-mode-${character.id || 'local'}`}
                          value="pc"
                          checked={controlMode === 'pc'}
                          onChange={() => {
                            setControlMode('pc');
                            handleSaveAiConfig('pc', aiDoctrine, aiPersona);
                          }}
                          className="accent-cyan-400"
                        />
                        <label htmlFor={`sheet-mode-pc-${character.id || 'local'}`} className="text-slate-200 cursor-pointer">
                          Player Character (PC)
                        </label>
                      </div>
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-900/90 border border-fuchsia-500/40">
                        <input
                          type="radio"
                          id={`sheet-mode-aipc-${character.id || 'local'}`}
                          name={`sheet-control-mode-${character.id || 'local'}`}
                          value="aiPC"
                          checked={controlMode === 'aiPC'}
                          onChange={() => {
                            setControlMode('aiPC');
                            handleSaveAiConfig('aiPC', aiDoctrine, aiPersona);
                          }}
                          className="accent-fuchsia-400"
                        />
                        <label htmlFor={`sheet-mode-aipc-${character.id || 'local'}`} className="text-fuchsia-300 font-bold cursor-pointer">
                          AI GM Squad Companion (aiPC)
                        </label>
                      </div>
                    </div>
                  </fieldset>

                  {controlMode === 'aiPC' && (
                    <div className="space-y-2.5 pt-1">
                      <div>
                        <label htmlFor={`sheet-ai-doctrine-${character.id || 'local'}`} className="block text-[11px] text-fuchsia-300 uppercase mb-1">
                          Tactical Doctrine
                        </label>
                        <select
                          id={`sheet-ai-doctrine-${character.id || 'local'}`}
                          name="aiDoctrine"
                          value={aiDoctrine}
                          onChange={(e) => setAiDoctrine(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-950 border border-fuchsia-500/40 focus:border-fuchsia-400 rounded-lg text-xs font-mono text-white focus:outline-none"
                        >
                          {AIPC_DOCTRINES.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.label} — {doc.summary}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`sheet-ai-persona-${character.id || 'local'}`} className="block text-[11px] text-slate-400 uppercase mb-1">
                          AI Persona &amp; Roleplay Directive (Optional)
                        </label>
                        <textarea
                          id={`sheet-ai-persona-${character.id || 'local'}`}
                          name="aiPersona"
                          rows={2}
                          maxLength={1000}
                          value={aiPersona}
                          onChange={(e) => setAiPersona(e.target.value)}
                          placeholder="Speech style, squad loyalties, combat quirks for the AI Game Master..."
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-fuchsia-400 rounded-lg text-xs text-slate-200 focus:outline-none font-sans"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isSavingAiConfig}
                          onClick={() => handleSaveAiConfig(controlMode, aiDoctrine, aiPersona)}
                          className="px-3 py-1.5 bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white font-bold rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isSavingAiConfig ? 'Saving...' : 'Save aiPC Profile'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5 text-slate-300">
                  <div>
                    Designation:{' '}
                    <strong className={character.controlMode === 'aiPC' ? 'text-fuchsia-300' : 'text-cyan-300'}>
                      {character.controlMode === 'aiPC'
                        ? `AI GM Companion (aiPC — ${AIPC_DOCTRINE_MAP[character.aiDoctrine]?.label || 'Balanced'})`
                        : 'Human Player Character (PC)'}
                    </strong>
                  </div>
                  {character.controlMode === 'aiPC' && character.aiPersona && (
                    <p className="text-slate-400 italic font-sans text-xs">
                      &ldquo;{character.aiPersona}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Tactical Squad Affiliation Card */}
            <div className="bg-[#111726]/80 border border-cyan-500/20 rounded-xl p-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-cyan-400 font-bold uppercase flex items-center space-x-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Tactical Squad Affiliation</span>
                </span>
                {teamActionStatus && (
                  <span className="text-[11px] text-amber-300 animate-fadeIn">
                    {teamActionStatus}
                  </span>
                )}
              </div>

              {isLoadingTeams ? (
                <div className="text-slate-500 italic py-2">Scanning squad roster registries...</div>
              ) : affiliatedTeams.length > 0 ? (
                <div className="space-y-2">
                  {affiliatedTeams.map(team => (
                    <div
                      key={team.id}
                      className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        {team.imageUrl ? (
                          <img
                            src={team.imageUrl}
                            alt={team.name}
                            className="w-10 h-10 rounded-lg object-cover border border-cyan-500/40 shrink-0"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center shrink-0">
                            <Users className="w-5 h-5 text-cyan-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <a
                            href={`/?teamId=${team.id}#teams`}
                            className="font-bold text-white hover:text-cyan-300 transition truncate block"
                            title="View Squad in Team Directory"
                          >
                            {team.name}
                          </a>
                          <p className="text-[11px] text-slate-400 truncate">
                            {team.purpose || `${(team.members || []).length} Operatives registered`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <a
                          href={`/?teamId=${team.id}#teams`}
                          className="px-2.5 py-1 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 rounded-md text-[11px] font-bold transition flex items-center space-x-1"
                        >
                          <span>Squad Dossier</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleLeaveTeam(team.id)}
                            className="px-2 py-1 bg-red-950/40 hover:bg-red-900/60 border border-red-500/40 text-red-300 rounded-md text-[11px] transition cursor-pointer"
                            title="Detach operative from this squad"
                          >
                            Detach
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500 italic py-1">
                  Operative is unassigned to any tactical squad.
                </div>
              )}

              {/* 1-Click Assignment to another team owned/member by user */}
              {canEdit && user && (
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                  {(() => {
                    const unjoinedTeams = availableUserTeams.filter(
                      t => !affiliatedTeams.some(at => at.id === t.id)
                    );
                    if (unjoinedTeams.length === 0) {
                      return (
                        <a
                          href="#teams"
                          className="text-[11px] text-cyan-400 hover:text-cyan-300 underline flex items-center space-x-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Form a new Squad in Team Registry</span>
                        </a>
                      );
                    }
                    return (
                      <div className="flex items-center space-x-2 w-full sm:w-auto">
                        <select
                          value={selectedTeamToJoin}
                          onChange={(e) => setSelectedTeamToJoin(e.target.value)}
                          className="px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-200 rounded-lg text-xs font-mono focus:border-cyan-400 focus:outline-none"
                        >
                          <option value="">Select squad to assign...</option>
                          {unjoinedTeams.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAssignToTeam(selectedTeamToJoin)}
                          disabled={!selectedTeamToJoin}
                          className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-black font-bold rounded-lg text-xs font-mono transition cursor-pointer flex items-center space-x-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Assign</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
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
                  href="https://genesisrpg.com/regulum/characters/char-gen-tables/index.html#2_attributes"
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
                  href="https://genesisrpg.com/regulum/characters/char-gen-tables/index.html#4_influence_adjustment"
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
            <button
              type="button"
              onClick={() => handleStatClickToRoll('PS (Strength)', character.attributes?.ps, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against PS (Strength)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">PS (Strength)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.ps}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('AG (Agility)', character.attributes?.ag, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against AG (Agility)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">AG (Agility)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.ag}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('CO (Constitution)', character.attributes?.co, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against CO (Constitution)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">CO (Constitution)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.co}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('PR (Perception)', character.attributes?.pr, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against PR (Perception)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">PR (Perception)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.pr}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('WS (Willpower)', character.attributes?.ws, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against WS (Willpower)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">WS (Willpower)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.ws}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('IT (Intellect)', character.attributes?.it, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against IT (Intellect)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">IT (Intellect)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.it}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('MC (Mental Ctrl)', character.attributes?.mc, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against MC (Mental Ctrl)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">MC (Mental Ctrl)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-white group-hover:text-cyan-200 block text-center mt-1">{character.attributes?.mc}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatClickToRoll('IN (Influence)', character.attributes?.in, 'Primary Attribute')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-cyan-500/40 hover:border-cyan-400 rounded-xl transition cursor-pointer text-left group"
              title="Click to Roll d100 against IN (Influence)"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 group-hover:text-cyan-300">IN (Influence)</span>
                <Dices className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-60 group-hover:opacity-100 transition" />
              </div>
              <span className="text-2xl font-black text-cyan-400 group-hover:text-cyan-300 block text-center mt-1">{character.attributes?.in}</span>
              <span className="text-[9px] text-slate-500 block text-center group-hover:text-cyan-400/80">Click to Roll</span>
            </button>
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
            <button
              type="button"
              onClick={() => handleStatClickToRoll('AIM', character.secondaryStats?.aim, 'Combat Spec')}
              className="p-3 bg-[#111726] hover:bg-cyan-950/40 border border-cyan-500/30 hover:border-cyan-400 rounded-xl transition cursor-pointer text-center group"
              title="Click to Roll d100 against AIM"
            >
              <span className="text-[10px] text-slate-400 group-hover:text-cyan-300 block uppercase">AIM</span>
              <span className="text-2xl font-black font-['Orbitron'] text-cyan-400 group-hover:text-cyan-300">
                {character.secondaryStats?.aim}
              </span>
              <span className="text-[9px] text-slate-500 block group-hover:text-cyan-400/80">Roll AM</span>
            </button>
            <button
              type="button"
              onClick={() => handleStatClickToRoll('BRAWL', character.secondaryStats?.brawl, 'Combat Spec')}
              className="p-3 bg-[#111726] hover:bg-amber-950/40 border border-amber-500/30 hover:border-amber-400 rounded-xl transition cursor-pointer text-center group"
              title="Click to Roll d100 against BRAWL"
            >
              <span className="text-[10px] text-slate-400 group-hover:text-amber-300 block uppercase">BRAWL</span>
              <span className="text-2xl font-black font-['Orbitron'] text-amber-400 group-hover:text-amber-300">
                {character.secondaryStats?.brawl}
              </span>
              <span className="text-[9px] text-slate-500 block group-hover:text-amber-400/80">Roll BR</span>
            </button>
            <button
              type="button"
              onClick={() => handleStatClickToRoll('MOVE', character.secondaryStats?.move, 'Combat Spec')}
              className="p-3 bg-[#111726] hover:bg-emerald-950/40 border border-emerald-500/30 hover:border-emerald-400 rounded-xl transition cursor-pointer text-center group"
              title="Click to Roll d100 against MOVE"
            >
              <span className="text-[10px] text-slate-400 group-hover:text-emerald-300 block uppercase">MOVE</span>
              <span className="text-2xl font-black font-['Orbitron'] text-emerald-400 group-hover:text-emerald-300">
                {character.secondaryStats?.move}
              </span>
              <span className="text-[9px] text-slate-500 block group-hover:text-emerald-400/80">Roll MV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Damage Points & Background Skills Allocations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Table #1-5: Visual Damage Points & Anatomical Health Record */}
        <div className="lg:col-span-12 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
            <div className="flex items-center space-x-2 text-rose-400 font-mono text-xs uppercase tracking-wider">
              <HeartPulse className="w-5 h-5 text-rose-400" />
              <span className="font-bold text-sm text-white font-['Orbitron']">Anatomical Health & Damage Record</span>
              <a
                href="https://genesisrpg.com/regulum/characters/char-gen-tables/index.html#5_damage_points"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:text-cyan-200 underline decoration-cyan-500/50 hover:decoration-cyan-200 transition inline-flex items-center space-x-0.5 ml-1"
                title="View Table #1-5 (Damage Points) in Caudex Regulum"
              >
                <span>(Table #1-5)</span>
                <ExternalLink className="w-2.5 h-2.5 inline-block opacity-70 ml-0.5" />
              </a>
            </div>

            <div className="flex items-center space-x-2">
              {damageSaveStatus && (
                <span className="text-[11px] font-mono text-emerald-400 animate-fadeIn flex items-center space-x-1">
                  <Check className="w-3 h-3" />
                  <span>{damageSaveStatus}</span>
                </span>
              )}

              {canEdit && (
                <div className="flex items-center space-x-1.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={handleResetAllDamage}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white rounded-lg transition flex items-center space-x-1 cursor-pointer"
                    title="Reset all damage segments back to max health"
                  >
                    <RotateCcw className="w-3 h-3 text-slate-400" />
                    <span>Heal All</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveDamage}
                    disabled={isSavingDamage || !isDamageDirty}
                    className={`px-3 py-1 rounded-lg transition flex items-center space-x-1 cursor-pointer font-bold ${
                      isDamageDirty
                        ? 'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-black shadow-md shadow-rose-950/40'
                        : 'bg-[#121828] border border-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                    title="Save current health status to Character Record"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingDamage ? 'Saving...' : 'Save Health'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Visual Health Grid: Canonical Anatomical Diagram + Interactive Segment Gauges */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Canonical Race Anatomical Diagram */}
            <div className="md:col-span-4 flex flex-col items-center">
              <div
                onClick={() => setIsAnatomicalModalOpen(true)}
                className="group relative w-full aspect-[4/5] max-w-[280px] rounded-2xl overflow-hidden border-2 border-rose-500/40 bg-black cursor-pointer shadow-xl shadow-rose-950/40 transition-transform duration-300 hover:scale-[1.02] hover:border-rose-400 flex items-center justify-center p-2"
                title="Click to view high-resolution species anatomical layout"
              >
                <img
                  src={raceProfile?.anatomicalImage || '/images/Genesislogo1.webp'}
                  alt={`${character.raceKey} Anatomical Diagram`}
                  className="w-full h-full object-contain filter contrast-110 group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => { e.currentTarget.src = characterImageUrl; }}
                />

                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-rose-300 font-mono text-xs">
                  <Maximize2 className="w-8 h-8 mb-1 drop-shadow-md" />
                  <span className="font-bold tracking-wider">VIEW ANATOMY</span>
                </div>

                <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/95 via-black/70 to-transparent flex items-center justify-between font-mono text-[10px]">
                  <span className="text-rose-300 font-bold uppercase truncate">
                    {character.raceKey?.toUpperCase()} ANATOMY
                  </span>
                  <span className="text-slate-400 shrink-0 flex items-center space-x-1">
                    <Maximize2 className="w-3 h-3" />
                    <span>Enlarge</span>
                  </span>
                </div>
              </div>

              <span className="text-[11px] font-mono text-slate-500 mt-2 text-center">
                Canonical biological internal segment layout
              </span>
            </div>

            {/* Segment Damage Gauges & Live Tabletop HP Trackers */}
            <div className="md:col-span-8 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                {damagePoints && Object.entries(damagePoints).map(([key, item]) => {
                  if (item.max === 0) return null;
                  const currentHp = item.current !== undefined ? item.current : item.max;
                  const pct = Math.max(0, Math.min(100, Math.round((currentHp / item.max) * 100)));

                  // Health color tier
                  let barColor = 'bg-emerald-500';
                  let textColor = 'text-emerald-400';
                  let borderColor = 'border-slate-800';

                  if (pct <= 0) {
                    barColor = 'bg-slate-700';
                    textColor = 'text-slate-500';
                    borderColor = 'border-rose-900/60 bg-rose-950/20';
                  } else if (pct < 30) {
                    barColor = 'bg-rose-500';
                    textColor = 'text-rose-400';
                    borderColor = 'border-rose-500/40 bg-rose-950/10';
                  } else if (pct < 60) {
                    barColor = 'bg-amber-500';
                    textColor = 'text-amber-400';
                    borderColor = 'border-amber-500/30';
                  }

                  return (
                    <div
                      key={key}
                      className={`p-3 bg-[#111726] border ${borderColor} rounded-xl space-y-2 transition shadow-sm`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-white font-bold tracking-wide truncate">{item.name}</span>
                        <div className="flex items-center space-x-1 font-bold">
                          <span className={textColor}>{currentHp}</span>
                          <span className="text-slate-500">/</span>
                          <span className="text-slate-400">{item.max} pts</span>
                        </div>
                      </div>

                      {/* Visual Health Gauge Bar */}
                      <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Interactive Damage Controls */}
                      {canEdit && (
                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
                          <div className="flex items-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleAdjustSegmentDamage(key, -1)}
                              disabled={currentHp <= 0}
                              className="px-2 py-0.5 bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/50 text-rose-300 rounded transition cursor-pointer disabled:opacity-30"
                              title="Take 1 point of damage"
                            >
                              -1 dmg
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustSegmentDamage(key, -5)}
                              disabled={currentHp <= 0}
                              className="px-1.5 py-0.5 bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/50 text-rose-300 rounded transition cursor-pointer disabled:opacity-30"
                              title="Take 5 points of damage"
                            >
                              -5
                            </button>
                          </div>

                          <div className="flex items-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleAdjustSegmentDamage(key, +1)}
                              disabled={currentHp >= item.max}
                              className="px-2 py-0.5 bg-slate-900 hover:bg-emerald-950/70 border border-slate-700 hover:border-emerald-500/50 text-emerald-300 rounded transition cursor-pointer disabled:opacity-30"
                              title="Heal 1 point"
                            >
                              +1 heal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetSegmentDamage(key)}
                              disabled={currentHp >= item.max}
                              className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-white rounded transition cursor-pointer disabled:opacity-30"
                              title="Reset segment to max health"
                            >
                              Max
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-3 bg-[#0a0e1a]/80 border border-slate-800 rounded-xl flex items-center justify-between text-xs font-mono text-slate-400">
                <span className="flex items-center space-x-1.5">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  <span>Combat Shock Threshold: Body segments reaching 0 HP cause segment incapacitation or trauma checks.</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Table #1-6: Background Skill Points Allocation */}
        <div className="lg:col-span-12 bg-[#0b0f19] border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-2 text-cyan-400 font-mono text-xs uppercase tracking-wider">
              <BookOpen className="w-4 h-4" />
              <span className="font-bold">Background Skills Allocation</span>
              <a
                href="https://genesisrpg.com/regulum/characters/char-gen-tables/index.html#6_background_skills"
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
              onClick={() => {
                if (onOpenShop) {
                  onOpenShop(character);
                } else {
                  try {
                    sessionStorage.setItem('genesis_shop_target_char', JSON.stringify(character));
                  } catch {}
                  window.location.href = `/machina/shop?characterId=${encodeURIComponent(character.id || '')}`;
                }
              }}
              className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold uppercase rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Shop Gear</span>
            </button>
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

        {/* Outfitter Requisition Summary Banner (when items purchased in Shop) */}
        {Array.isArray(character.vitals?.inventory) && character.vitals.inventory.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <span className="text-amber-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Outfitter Locker ({character.vitals.inventory.reduce((acc, it) => acc + (it.quantity || 1), 0)} items)</span>
              </span>
              <span className="text-cyan-300">
                Carried Gear Mass: <strong>{character.vitals.carriedMassKg ?? 0} kg</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {character.vitals.inventory.map((it) => (
                <span
                  key={`${it.id}-${it.mode || 'buy'}`}
                  className="px-2 py-0.5 rounded bg-[#0a0d14] border border-slate-700 font-mono text-[11px] text-slate-200"
                >
                  {it.name} ×{it.quantity || 1}
                </span>
              ))}
            </div>
          </div>
        )}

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
                href="https://genesisrpg.com/regulum/characters/char-gen-tables/index.html#7_encultured_skills"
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
                    onClick={() => handleStatClickToRoll(sk.name, sk.aptitude ?? 0, 'Skill')}
                    className={`p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between transition cursor-pointer hover:border-cyan-400 group ${sk.isEncultured
                        ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200 shadow-sm shadow-cyan-950/60 hover:bg-cyan-950/50'
                        : 'bg-[#111726] border-slate-800 text-slate-300 hover:bg-[#161f33]'
                      }`}
                    title={`Click to roll d100 against ${sk.name} (${sk.aptitude}%)`}
                  >
                    <div className="min-w-0 pr-2 truncate">
                      <span className="text-[10px] text-slate-500 mr-1.5">#{sk.id}</span>
                      <span className={sk.isEncultured ? 'text-cyan-300 font-bold group-hover:text-cyan-200' : 'text-slate-300 group-hover:text-white'}>
                        {sk.name}
                      </span>
                      {sk.isEncultured && (
                        <span className="ml-1 text-[8px] px-1 py-0.2 bg-cyan-900/60 text-cyan-300 border border-cyan-700/60 rounded uppercase">
                          Encultured
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0 flex items-center space-x-1.5">
                      <span className={`text-sm font-black ${sk.isEncultured ? 'text-cyan-400' : 'text-slate-400 group-hover:text-cyan-300'}`}>
                        {sk.aptitude}%
                      </span>
                      <Dices className="w-3 h-3 text-slate-600 group-hover:text-cyan-400 opacity-0 group-hover:opacity-100 transition" />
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
      {/* High-Resolution Canonical Race Anatomical Layout Modal Popup */}
      {isAnatomicalModalOpen && (
        <div
          onClick={() => setIsAnatomicalModalOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-4 sm:pt-6 bg-black/90 backdrop-blur-md animate-fadeIn cursor-pointer overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[94vh] flex flex-col items-center bg-[#070a12] border-2 border-rose-500/60 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-2xl overflow-hidden mt-1 sm:mt-2"
          >
            <button
              type="button"
              onClick={() => setIsAnatomicalModalOpen(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 bg-black/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-full transition z-10 border border-slate-700 cursor-pointer"
              title="Close Anatomy Viewer"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <div className="relative rounded-xl sm:rounded-2xl overflow-hidden max-h-[78vh] flex items-center justify-center bg-black w-full p-2">
              <img
                src={raceProfile?.anatomicalImage || '/images/Genesislogo1.webp'}
                alt={`${character.raceKey} Anatomical Diagram`}
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-xl shadow-2xl"
                onError={(e) => { e.currentTarget.src = characterImageUrl; }}
              />
            </div>

            <div className="w-full pt-3 px-2 flex items-center justify-between font-mono text-xs text-slate-400">
              <div>
                <span className="text-white font-bold text-sm block font-['Orbitron']">
                  {character.raceKey?.toUpperCase()} — Biological Segment Anatomy
                </span>
                <span>Canonical internal physiological breakdown for {raceProfile?.name || character.raceKey}</span>
              </div>
              <a
                href={raceCaudexUrl}
                target="_blank"
                rel="noreferrer"
                className="text-rose-400 hover:text-rose-300 underline flex items-center space-x-1"
              >
                <span>Read Caudex Centia Lore</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Floating Dice Roller Launcher Button (Bottom Right) */}
      <div className="fixed bottom-5 right-5 z-40 print:hidden animate-bounce-subtle">
        <button
          type="button"
          onClick={() => setIsDicePaletteOpen(prev => !prev)}
          className="px-4 py-3 bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-black font-black font-['Orbitron'] rounded-2xl shadow-2xl shadow-cyan-500/40 border border-cyan-300/60 flex items-center space-x-2.5 transition transform hover:scale-105 active:scale-95 cursor-pointer"
          title="Toggle Sci-Fi Floating Dice Roller"
        >
          <Dices className="w-5 h-5 text-black" />
          <span className="tracking-wider text-xs uppercase font-extrabold">Roll Dice</span>
          {diceRollResult && (
            <span className="px-2 py-0.5 bg-black/80 text-cyan-300 text-[10px] font-mono rounded-lg border border-cyan-500/40">
              {diceRollResult.roll}
            </span>
          )}
        </button>
      </div>

      {/* Floating Dice Roller Palette Slide-Over Overlay (Mounted at document.body via Portal to guarantee viewport positioning) */}
      {isDicePaletteOpen && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setIsDicePaletteOpen(false)}
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:hidden cursor-pointer overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm sm:max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto bg-[#0a0f1d] border-2 border-cyan-500/60 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-cyan-950/80 space-y-3 sm:space-y-4 cursor-default animate-fadeIn my-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-cyan-950/80 border border-cyan-500/50 rounded-lg text-cyan-400">
                  <Dices className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-['Orbitron'] font-black text-sm text-white tracking-wider">
                    GENESIS TTRPG ROLLER
                  </h4>
                  <p className="text-[10px] font-mono text-slate-400">
                    Targeted Percentile & Variance Roll Engine
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDicePaletteOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
                title="Close Roller"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Target Banner */}
            <div className="p-3 bg-[#111827] border border-slate-800 rounded-2xl flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Current Target Stat:</span>
                <span className="text-white font-bold text-sm">
                  {activeRollTarget ? `${activeRollTarget.name} (${activeRollTarget.value}%)` : 'None (Open d100 Roll)'}
                </span>
              </div>
              {activeRollTarget && (
                <button
                  type="button"
                  onClick={() => setActiveRollTarget(null)}
                  className="text-[10px] text-slate-400 hover:text-rose-400 underline cursor-pointer"
                >
                  Clear Target
                </button>
              )}
            </div>

            {/* Quick Roll Triggers */}
            <div className="space-y-1.5 font-mono text-xs">
              <span className="text-[10px] uppercase text-cyan-400 font-bold tracking-wider block">
                Quick Dice Checks:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRollDice('1:100sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-cyan-500/40 hover:border-cyan-400 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-cyan-300 font-bold block text-xs group-hover:text-cyan-200">1:100sd Percentile</span>
                  <span className="text-[10px] text-slate-400">Standard Test (d100)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('1:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">1:10sd (d10)</span>
                  <span className="text-[10px] text-slate-400">Single Ten-Sided Die</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('3:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">3:10sd (3d10)</span>
                  <span className="text-[10px] text-slate-400">Physical Variance</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRollDice('5:10sd')}
                  className="p-2.5 bg-[#121a2e] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition cursor-pointer group"
                >
                  <span className="text-white font-bold block text-xs group-hover:text-cyan-200">5:10sd (5d10)</span>
                  <span className="text-[10px] text-slate-400">Mental Variance</span>
                </button>
              </div>
            </div>

            {/* Primary Result Display Screen */}
            {diceRollResult && (
              <div className="p-4 bg-[#050811] border-2 border-cyan-500/60 rounded-2xl space-y-2 text-center font-mono shadow-inner">
                <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80 pb-1.5">
                  <span className="text-cyan-400 font-bold">{diceRollResult.diceType}</span>
                  <span>{diceRollResult.timestamp}</span>
                </div>

                <div className="py-2">
                  <span className="text-4xl sm:text-5xl font-black font-['Orbitron'] text-white tracking-wider block">
                    {diceRollResult.roll}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-1">
                    {diceRollResult.rollDetail}
                  </span>
                </div>

                {/* Success / Failure Assessment against Target */}
                {diceRollResult.target !== null && diceRollResult.target !== undefined && (
                  <div className={`p-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                    diceRollResult.isSuccess
                      ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                      : 'bg-rose-950/60 border-rose-500/60 text-rose-300'
                  }`}>
                    <span>
                      {diceRollResult.isCritical
                        ? diceRollResult.isCritical
                        : diceRollResult.isSuccess ? 'SUCCESS' : 'FAILURE'}
                    </span>
                    <span className="text-[11px] font-normal normal-case">
                      {diceRollResult.isSuccess
                        ? `Made by +${diceRollResult.margin}`
                        : `Missed by ${diceRollResult.margin}`} (vs {diceRollResult.target}%)
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Quick Click-to-Roll Attributes Selector Bar */}
            <div className="space-y-1.5 font-mono text-[11px]">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider block">
                Quick Attribute Tests (1:100sd):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { name: 'PS', val: character.attributes?.ps },
                  { name: 'AG', val: character.attributes?.ag },
                  { name: 'CO', val: character.attributes?.co },
                  { name: 'PR', val: character.attributes?.pr },
                  { name: 'WS', val: character.attributes?.ws },
                  { name: 'IT', val: character.attributes?.it },
                  { name: 'MC', val: character.attributes?.mc },
                  { name: 'IN', val: character.attributes?.in },
                  { name: 'AIM', val: character.secondaryStats?.aim },
                  { name: 'BRAWL', val: character.secondaryStats?.brawl },
                  { name: 'MOVE', val: character.secondaryStats?.move }
                ].map(item => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleStatClickToRoll(item.name, item.val, 'Quick Attribute')}
                    className="px-2 py-1 bg-[#111827] hover:bg-cyan-950/80 border border-slate-800 hover:border-cyan-500/50 rounded-lg text-slate-300 hover:text-cyan-300 transition cursor-pointer"
                  >
                    <span className="font-bold">{item.name}</span> <span className="text-cyan-400">{item.val}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Roll History Tray */}
            {rollHistory.length > 1 && (
              <div className="space-y-1 pt-1 border-t border-slate-800/80 font-mono text-[10px] text-slate-400 max-h-24 overflow-y-auto">
                <span className="text-[9px] uppercase text-slate-500 font-bold block">Previous Rolls:</span>
                {rollHistory.slice(1, 6).map((h, i) => (
                  <div key={i} className="flex items-center justify-between py-0.5 border-b border-slate-900">
                    <span>{h.diceType} {h.statName ? `(${h.statName})` : ''}: <strong className="text-white">{h.roll}</strong></span>
                    <span className={h.isSuccess ? 'text-emerald-400' : h.isSuccess === false ? 'text-rose-400' : 'text-slate-500'}>
                      {h.isSuccess ? 'SUCCESS' : h.isSuccess === false ? 'FAIL' : h.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Google Gemini API Key Modal for Nano Banana Portrait Synthesis */}
      <GeminiKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
        onKeyChange={(key) => {
          if (key) {
            setPortraitRegenStatus('Gemini API key configured! Ready to generate portraits.');
            setTimeout(() => setPortraitRegenStatus(''), 4000);
          }
        }}
      />
    </div>
  );
}
