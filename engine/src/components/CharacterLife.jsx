import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getUserTeams, getPublicTeams } from '../services/teamService';
import { getCharacters, getPublicCharacterById, getCharacterById } from '../services/characterService';
import { hydrateCharacter, STARTING_AGE_TABLE_13 } from '../data/chargenRules';
import { AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { trackEvent } from '../utils/analytics';
import { recordDiceRoll } from '../services/rollLogService';
import { useMergedCatalog } from '../services/catalogOverlayService';
import {
  ADVENTURE_HANDOFF_STORAGE_KEY,
  ADVENTURES_CATALOG,
  STARTER_TEAMS,
  buildAdventureEncounterPayload,
  inferDefaultLoadout,
  loadActiveAdventureContext,
  saveActiveAdventureContext
} from '../data/adventuresCatalog';
import {
  LIFE_EVENT_CATALOG,
  SCENE_LIFE_DEFAULTS,
  buildCombinedReadAloudScript,
  getCharacterAgeInfo,
  getCharacterMetrics,
  resolveLifeEventForCharacter
} from '../data/characterLifeEngine';
import {
  generateCharacterLifeNarration,
  hasStoredGeminiApiKey
} from '../services/geminiService';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  Compass,
  Copy,
  Dices,
  Eye,
  Flame,
  HeartPulse,
  MapPin,
  RotateCcw,
  Shield,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';

function buildDefaultEventParams(sceneId) {
  const preset = SCENE_LIFE_DEFAULTS[sceneId] || {};
  return {
    loadKg: preset.loadKg ?? 20,
    durationHours: preset.durationHours ?? 3,
    pace: 'march',
    airTempC: preset.airTempC ?? 32,
    humidityPct: preset.humidityPct ?? 65,
    windKmh: preset.windKmh ?? 10,
    shade: 'none',
    cooling: 'none',
    clothingMode: 'suit_auto',
    underStress: false,
    saltTablet: false,
    shelter: 'none',
    localGravityG: preset.localGravityG ?? 1.0,
    atmosphere: preset.atmosphere || 'standard',
    radiationIntensity: preset.radiationIntensity ?? 0.5,
    recentDp: 15,
    shockRating: 10,
    careTier: 'first_aid',
    focusArea: 'survival',
    adversity: 6,
    difficultyFactor: 2,
    yearsElapsed: 5
  };
}

export default function CharacterLife({ onSelectCharacter, onOpenAuth }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Read initial context synchronously so Adventure Setup -> Character Life handoff works immediately
  const initialCtxRef = useRef(null);
  if (initialCtxRef.current === null) {
    initialCtxRef.current = loadActiveAdventureContext() || {};
  }
  const savedCtx = initialCtxRef.current;

  const initialAdventureId = savedCtx.adventureId || ADVENTURES_CATALOG[0].id;
  const initialAdvObj =
    ADVENTURES_CATALOG.find((a) => a.id === initialAdventureId) || ADVENTURES_CATALOG[0];
  const initialSceneId = savedCtx.sceneId || initialAdvObj.scenes[0].id;
  const initialSceneDefaults = SCENE_LIFE_DEFAULTS[initialSceneId] || {};

  // Accessible form & element IDs
  const formHeadingId = useId();
  const teamSelectId = useId();
  const adventureSelectId = useId();
  const sceneSelectId = useId();
  const eventSelectId = useId();

  // Mission Context state
  const [userTeams, setUserTeams] = useState([]);
  const [publicTeams, setPublicTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(() => savedCtx.team || STARTER_TEAMS[0]);
  const [resolvedCharacters, setResolvedCharacters] = useState(() =>
    Array.isArray(savedCtx.characters) && savedCtx.characters.length > 0
      ? savedCtx.characters.map((c) => hydrateCharacter(c))
      : []
  );
  const [loadouts, setLoadouts] = useState(() => savedCtx.loadouts || {});
  const [ageOverrides, setAgeOverrides] = useState({});
  const [loadingRoster, setLoadingRoster] = useState(false);

  const [selectedAdventureId, setSelectedAdventureId] = useState(initialAdvObj.id);
  const [selectedScenarioId, setSelectedScenarioId] = useState(savedCtx.scenarioId || '');
  const [selectedSceneId, setSelectedSceneId] = useState(initialSceneId);
  const [hasLoadedInitialFromContext, setHasLoadedInitialFromContext] = useState(
    Boolean(Array.isArray(savedCtx.characters) && savedCtx.characters.length > 0)
  );

  // Target selection ("one", "some", "all")
  const [targetScope, setTargetScope] = useState('all');
  const [singleCharId, setSingleCharId] = useState(
    () => savedCtx.characters?.[0]?.characterId || savedCtx.characters?.[0]?.id || ''
  );
  const [someCharIds, setSomeCharIds] = useState(() =>
    Array.isArray(savedCtx.characters)
      ? savedCtx.characters.map((c) => c.characterId || c.id)
      : []
  );

  // Event & parameters
  const [eventId, setEventId] = useState(
    () => initialSceneDefaults.recommendedEventId || 'encumbered_walk'
  );
  const [eventParams, setEventParams] = useState(() => buildDefaultEventParams(initialSceneId));

  // Roll mode ("auto" vs "manual") & deferred validation state
  const [rollMode, setRollMode] = useState('auto');
  const [manualRolls, setManualRolls] = useState({});
  const [manualRollErrors, setManualRollErrors] = useState({});
  const [selectionError, setSelectionError] = useState('');

  // Readout, speech synthesis, copy status & Gemini AI narration
  const [currentResults, setCurrentResults] = useState([]);
  const [sessionLog, setSessionLog] = useState([]);
  const [liveStatusMessage, setLiveStatusMessage] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copyStatusText, setCopyStatusText] = useState('');
  const [copyStateAttr, setCopyStateAttr] = useState('');
  const lastCopyMsgRef = useRef('');
  const copyTimerRef = useRef(null);
  const [aiNarration, setAiNarration] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [hasGeminiKey] = useState(() => {
    try {
      return hasStoredGeminiApiKey();
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.title = 'Character Life & Hazard Resolution — Genesis RPG Engine';
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Load saved & public teams for quick-switching
  useEffect(() => {
    let active = true;
    const loadTeams = async () => {
      try {
        const [myT, pubT] = await Promise.all([
          user ? getUserTeams(user.uid) : Promise.resolve([]),
          getPublicTeams(40)
        ]);
        if (!active) return;
        setUserTeams(myT || []);
        setPublicTeams(pubT || []);
      } catch (err) {
        console.warn('Could not fetch additional teams in Character Life:', err);
      }
    };
    loadTeams();
    return () => {
      active = false;
    };
  }, [user]);

  // Hydrate squad roster when selectedTeam changes (if not already populated from active context)
  useEffect(() => {
    let cancelled = false;
    if (!selectedTeam) return;

    // If we already have exact characters from savedCtx for this team on first render, keep them unless user switches team
    if (
      hasLoadedInitialFromContext &&
      savedCtx.team?.id === selectedTeam.id &&
      resolvedCharacters.length > 0
    ) {
      return;
    }

    const resolveRoster = async () => {
      setLoadingRoster(true);
      try {
        const rawMembers = Array.isArray(selectedTeam.members) ? selectedTeam.members : [];
        let userVaultChars = [];
        if (user && !selectedTeam.isStarter) {
          try {
            userVaultChars = await getCharacters(user.uid);
          } catch {
            userVaultChars = [];
          }
        }

        const hydratedList = await Promise.all(
          rawMembers.map(async (member) => {
            const cid = member.characterId || member.id;
            let fullDoc = null;
            if (member.attributes) {
              fullDoc = member;
            } else if (cid) {
              fullDoc =
                userVaultChars.find((c) => c.id === cid) ||
                (await getPublicCharacterById(cid).catch(() => null)) ||
                (member.userId
                  ? await getCharacterById(member.userId, cid).catch(() => null)
                  : null) ||
                (user ? await getCharacterById(user.uid, cid).catch(() => null) : null);
            }

            const baseRaceKey = (fullDoc?.raceKey || member.raceKey || 'human').toLowerCase();
            const fallbackAge =
              STARTING_AGE_TABLE_13[baseRaceKey]?.typical ?? STARTING_AGE_TABLE_13.human.typical;

            const merged = fullDoc
              ? {
                  ...fullDoc,
                  id: fullDoc.id || cid,
                  characterId: cid,
                  imageUrl: fullDoc.imageUrl || fullDoc.aiPortrait || member.imageUrl || '',
                  controlMode: member.controlMode ?? fullDoc.controlMode ?? 'pc',
                  aiDoctrine: member.aiDoctrine ?? fullDoc.aiDoctrine,
                  aiPersona: member.aiPersona ?? fullDoc.aiPersona ?? '',
                  isRecruitedAiPc: Boolean(member.isRecruitedAiPc),
                  occupationName:
                    fullDoc.vitals?.occupationName ||
                    fullDoc.occupationName ||
                    member.occupationName ||
                    'Operative',
                  vitals: {
                    ...(member.vitals || {}),
                    ...(fullDoc.vitals || {}),
                    age: fullDoc.vitals?.age ?? member.vitals?.age ?? fallbackAge
                  }
                }
              : {
                  id: cid,
                  characterId: cid,
                  name: member.name || 'Unnamed Operative',
                  raceKey: member.raceKey || 'human',
                  sex: member.sex || 'Male',
                  controlMode: member.controlMode ?? 'pc',
                  aiDoctrine: member.aiDoctrine,
                  aiPersona: member.aiPersona ?? '',
                  isRecruitedAiPc: Boolean(member.isRecruitedAiPc),
                  occupationName: member.occupationName || 'Operative',
                  vitals: {
                    ...(member.vitals || {}),
                    age: member.vitals?.age ?? fallbackAge
                  }
                };
            return hydrateCharacter(merged);
          })
        );

        if (cancelled) return;
        setResolvedCharacters(hydratedList);
        const ids = hydratedList.map((c) => c.characterId || c.id);
        setSingleCharId(ids[0] || '');
        setSomeCharIds(ids);

        const nextLoadouts = {};
        hydratedList.forEach((c) => {
          const cid = c.characterId || c.id;
          nextLoadouts[cid] = inferDefaultLoadout(c);
        });
        setLoadouts(nextLoadouts);
      } catch (err) {
        console.error('Failed to resolve Character Life team roster:', err);
      } finally {
        if (!cancelled) setLoadingRoster(false);
      }
    };

    resolveRoster();
    return () => {
      cancelled = true;
    };
  }, [selectedTeam, user]);

  const availableTeams = useMemo(() => {
    const list = [];
    const seen = new Set();
    const push = (t, label) => {
      if (!t || !t.id || seen.has(t.id)) return;
      seen.add(t.id);
      list.push({ ...t, _sourceLabel: label });
    };
    if (savedCtx.team) push(savedCtx.team, 'Active Session');
    userTeams.forEach((t) => push(t, 'My Team'));
    publicTeams.forEach((t) => push(t, 'Universe Team'));
    STARTER_TEAMS.forEach((t) => push(t, 'Canonical Squad'));
    return list;
  }, [savedCtx.team, userTeams, publicTeams]);

  const { items: liveAdventures } = useMergedCatalog('adventures');
  const { items: liveLifeEvents } = useMergedCatalog('life_events');
  const effectiveAdventures = liveAdventures.length > 0 ? liveAdventures : ADVENTURES_CATALOG;
  const effectiveLifeEvents = liveLifeEvents.length > 0 ? liveLifeEvents : LIFE_EVENT_CATALOG;

  const currentAdventure = useMemo(
    () => effectiveAdventures.find((a) => a.id === selectedAdventureId) || effectiveAdventures[0],
    [effectiveAdventures, selectedAdventureId]
  );

  const currentScenario = useMemo(() => {
    if (!currentAdventure?.scenarios || currentAdventure.scenarios.length === 0) return null;
    return (
      currentAdventure.scenarios.find((s) => s.id === selectedScenarioId) ||
      currentAdventure.scenarios[1] ||
      currentAdventure.scenarios[0]
    );
  }, [currentAdventure, selectedScenarioId]);

  const currentScene = useMemo(() => {
    const scenes = currentAdventure?.scenes || [];
    return scenes.find((s) => s.id === selectedSceneId) || scenes[0];
  }, [currentAdventure, selectedSceneId]);

  // Apply age overrides onto resolvedCharacters cleanly
  const effectiveCharacters = useMemo(
    () =>
      resolvedCharacters.map((c) => {
        const cid = c.characterId || c.id;
        const customAge = ageOverrides[cid];
        if (customAge !== undefined && customAge !== '' && Number.isFinite(Number(customAge))) {
          return {
            ...c,
            vitals: {
              ...(c.vitals || {}),
              age: Number(customAge)
            }
          };
        }
        return c;
      }),
    [resolvedCharacters, ageOverrides]
  );

  const targetedCharacters = useMemo(() => {
    if (targetScope === 'all') return effectiveCharacters;
    if (targetScope === 'one') {
      const match = effectiveCharacters.find((c) => (c.characterId || c.id) === singleCharId);
      return match ? [match] : effectiveCharacters.slice(0, 1);
    }
    return effectiveCharacters.filter((c) => someCharIds.includes(c.characterId || c.id));
  }, [effectiveCharacters, targetScope, singleCharId, someCharIds]);

  const shopGearMassKg = useMemo(() => {
    const masses = targetedCharacters
      .map((c) => {
        const cid = c.characterId || c.id;
        let ledgerMass = null;
        try {
          const raw = cid && window.localStorage?.getItem(`genesis_shop_ledger_${cid}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.vitals?.carriedMassKg != null) {
              ledgerMass = Number(parsed.vitals.carriedMassKg);
            }
          }
        } catch {}
        return Number(c.vitals?.carriedMassKg ?? ledgerMass ?? 0);
      })
      .filter((m) => m > 0);
    if (masses.length === 0) return 0;
    return Math.round(Math.max(...masses) * 100) / 100;
  }, [targetedCharacters]);

  // Keep active context synchronized when user tweaks Team / Adventure / Scene here
  useEffect(() => {
    if (loadingRoster || effectiveCharacters.length === 0) return;
    saveActiveAdventureContext({
      team: selectedTeam,
      characters: effectiveCharacters,
      includedCharIds: effectiveCharacters.map((c) => c.characterId || c.id),
      loadouts,
      adventureId: currentAdventure?.id || '',
      scenarioId: currentScenario?.id || '',
      sceneId: currentScene?.id || '',
      procedure: currentScenario?.recommendedProcedure ?? currentScene?.recommendedProcedure ?? 2
    });
  }, [
    loadingRoster,
    selectedTeam,
    effectiveCharacters,
    loadouts,
    currentAdventure,
    currentScenario,
    currentScene
  ]);

  const handleTeamChange = (teamId) => {
    const nextTeam = availableTeams.find((t) => t.id === teamId);
    if (!nextTeam) return;
    setHasLoadedInitialFromContext(false);
    setSelectedTeam(nextTeam);
    setCurrentResults([]);
    setAiNarration('');
  };

  const handleAdventureChange = (nextAdventureId) => {
    setSelectedAdventureId(nextAdventureId);
    const adv = effectiveAdventures.find((a) => a.id === nextAdventureId);
    if (!adv) return;
    const defScenario = adv.scenarios ? adv.scenarios[1] || adv.scenarios[0] : null;
    setSelectedScenarioId(defScenario ? defScenario.id : '');
    const firstScene = adv.scenes[0];
    setSelectedSceneId(firstScene.id);
    setEventParams(buildDefaultEventParams(firstScene.id));
    if (SCENE_LIFE_DEFAULTS[firstScene.id]?.recommendedEventId) {
      setEventId(SCENE_LIFE_DEFAULTS[firstScene.id].recommendedEventId);
    }
  };

  const handleSceneChange = (nextSceneId) => {
    setSelectedSceneId(nextSceneId);
    setEventParams(buildDefaultEventParams(nextSceneId));
    if (SCENE_LIFE_DEFAULTS[nextSceneId]?.recommendedEventId) {
      setEventId(SCENE_LIFE_DEFAULTS[nextSceneId].recommendedEventId);
    }
  };

  const handleToggleSomeChar = (cid) => {
    setSelectionError('');
    setSomeCharIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const isCharacterAiPc = (char) => {
    if (!char) return false;
    const cid = char.characterId || char.id;
    return (loadouts[cid]?.controlMode ?? char.controlMode) === 'aiPC';
  };

  const validateManualRollValue = (cid, rawValue, allowBlankForAiPc = false) => {
    if (rollMode !== 'manual') return '';
    const trimmed = String(rawValue ?? '').trim();
    if (!trimmed) {
      return allowBlankForAiPc ? '' : 'Enter a roll between 1 and 100.';
    }
    const num = Number(trimmed);
    if (!Number.isInteger(num) || num < 1 || num > 100) {
      return 'Dice roll must be a whole number from 1 to 100.';
    }
    return '';
  };

  const handleManualRollChange = (cid, value, allowBlankForAiPc = false) => {
    setManualRolls((prev) => ({ ...prev, [cid]: value }));
    // Clear existing errors as soon as the user edits toward a valid number (forms matrix)
    if (manualRollErrors[cid]) {
      const check = validateManualRollValue(cid, value, allowBlankForAiPc);
      if (!check) {
        setManualRollErrors((prev) => {
          const copy = { ...prev };
          delete copy[cid];
          return copy;
        });
      }
    }
  };

  const handleManualRollBlur = (cid, allowBlankForAiPc = false) => {
    if (rollMode !== 'manual') return;
    const msg = validateManualRollValue(cid, manualRolls[cid], allowBlankForAiPc);
    setManualRollErrors((prev) => {
      const copy = { ...prev };
      if (msg) copy[cid] = msg;
      else delete copy[cid];
      return copy;
    });
  };

  const handleResolveRoll = (e) => {
    e.preventDefault();
    setSelectionError('');
    setAiNarration('');
    setAiError('');

    if (targetedCharacters.length === 0) {
      setSelectionError('Select at least one character ("One", "Some", or "All") to resolve this event.');
      return;
    }

    if (rollMode === 'manual') {
      const errors = {};
      targetedCharacters.forEach((c) => {
        const cid = c.characterId || c.id;
        const msg = validateManualRollValue(cid, manualRolls[cid], isCharacterAiPc(c));
        if (msg) errors[cid] = msg;
      });
      if (Object.keys(errors).length > 0) {
        setManualRollErrors(errors);
        setSelectionError('Please correct highlighted manual dice roll fields (1 to 100).');
        return;
      }
    }

    const sceneContext = {
      adventureId: currentAdventure?.id,
      adventureTitle: currentAdventure?.title,
      sceneId: currentScene?.id,
      sceneTitle: currentScene?.title,
      sceneAmbient: currentScene?.ambient
    };

    const resolved = targetedCharacters.map((c) => {
      const cid = c.characterId || c.id;
      const rawManual = String(manualRolls[cid] ?? '').trim();
      const rollOverride =
        rollMode === 'manual' && rawManual !== '' ? Number(rawManual) : null;
      const baseResult = resolveLifeEventForCharacter(
        eventId,
        eventParams,
        c,
        loadouts[cid] || {},
        sceneContext,
        rollOverride
      );
      const isAiPc = isCharacterAiPc(c);
      return {
        ...baseResult,
        controlMode: isAiPc ? 'aiPC' : 'pc',
        aiDoctrine: loadouts[cid]?.aiDoctrine || c.aiDoctrine || 'balanced',
        aiPersona: c.aiPersona || ''
      };
    });

    setCurrentResults(resolved);
    setSessionLog((prev) => [...resolved, ...prev].slice(0, 30));
    resolved.forEach((r) => {
      if (typeof r.roll === 'number') {
        recordDiceRoll({
          characterName: r.character?.name || 'Operative',
          source: 'life',
          notation: '1:100sd',
          count: 1,
          sides: 100,
          rolls: [r.roll],
          sum: r.roll,
          label: r.eventTitle || 'Life Check',
          target: r.targetPct,
          passed: Boolean(r.passed),
          margin: typeof r.targetPct === 'number' ? r.targetPct - r.roll : null,
          outcomeLabel: r.outcomeLabel || (r.passed ? 'PASS' : 'FAIL')
        });
      }
    });
    trackEvent('life_check_resolve', {
      engine_module: 'life',
      life_event_id: eventId,
      adventure_id: currentAdventure?.id || 'standalone',
      roll_mode: rollMode,
      party_size: resolved.length
    });

    const summary = resolved
      .map((r) => `${r.character.name}: ${r.outcomeLabel} (rolled ${r.roll} vs ${r.targetPct}%)`)
      .join('; ');
    setLiveStatusMessage(`Resolved ${resolved[0]?.eventTitle}: ${summary}`);
  };

  const currentEventMeta = useMemo(
    () => effectiveLifeEvents.find((ev) => ev.id === eventId) || effectiveLifeEvents[0],
    [effectiveLifeEvents, eventId]
  );

  const combinedScript = useMemo(
    () =>
      buildCombinedReadAloudScript(
        currentResults,
        currentAdventure,
        currentScene,
        currentEventMeta.shortLabel
      ),
    [currentResults, currentAdventure, currentScene, currentEventMeta]
  );

  const handleSpeakToggle = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!combinedScript || typeof window.SpeechSynthesisUtterance !== 'function') return;

    window.speechSynthesis.cancel();
    const textToSpeak = aiNarration ? `${combinedScript}\n\n${aiNarration}` : combinedScript;
    const utterance = new window.SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const reportCopyOutcome = (ok) => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastCopyMsgRef.current) {
      msg += '\u00A0';
    }
    lastCopyMsgRef.current = msg;
    setCopyStateAttr(ok ? 'copied' : 'failed');
    setCopyStatusText('');
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 0);
    raf(() => setCopyStatusText(msg));

    copyTimerRef.current = setTimeout(() => {
      setCopyStateAttr('');
      setCopyStatusText('');
    }, 2000);
  };

  const handleCopyReadout = async () => {
    if (!combinedScript) return;
    const fullText = aiNarration ? `${combinedScript}\n\nAI Narration:\n${aiNarration}` : combinedScript;
    try {
      await navigator.clipboard.writeText(fullText);
      reportCopyOutcome(true);
    } catch {
      reportCopyOutcome(false);
    }
  };

  const handleGenerateAiNarration = async () => {
    if (currentResults.length === 0) return;
    setAiLoading(true);
    setAiError('');
    try {
      const narration = await generateCharacterLifeNarration({
        eventTitle: currentEventMeta.title,
        adventureTitle: currentAdventure?.title,
        sceneTitle: currentScene?.title,
        sceneAmbient: currentScene?.ambient,
        results: currentResults
      });
      setAiNarration(narration);
    } catch (err) {
      setAiError(err.message || 'Could not generate AI narration.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleLaunchCombatFromLife = () => {
    if (!currentAdventure || !currentScene || effectiveCharacters.length === 0) return;
    const payload = buildAdventureEncounterPayload({
      team: selectedTeam,
      characters: effectiveCharacters,
      loadouts,
      adventure: currentAdventure,
      scenario: currentScenario,
      scene: currentScene,
      procedure: currentScenario?.recommendedProcedure ?? currentScene.recommendedProcedure ?? 2
    });
    try {
      sessionStorage.setItem(ADVENTURE_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.warn('Could not persist combat handoff from Character Life:', err);
    }
    navigate('/combat?from=adventure');
  };

  const updateParam = (key, val) => {
    setEventParams((prev) => ({ ...prev, [key]: val }));
  };

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';

  return (
    <div className="space-y-6 text-slate-100">
      {/* Screen Reader Status Live Region */}
      <div role="status" className="sr-only">
        {liveStatusMessage}
      </div>

      {/* Hero Header & Active Adventure Setup Context Banner */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6 shadow-lg space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber-400">
              <Activity className="w-4 h-4" />
              <span>CAUDEX MACHINA // CHAPTER 2 FIELD SURVIVAL</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-['Orbitron'] tracking-wide text-white">
              Character Life &amp; Environmental Trials
            </h1>
            <p className="text-sm text-slate-300 max-w-3xl">
              Resolve canonical Genesis <em>Character Life</em> checks—encumbered marches,
              heat &amp; cold exposure, alien gravity, wounds, and racial aging—for{' '}
              <strong>One</strong>, <strong>Some</strong>, or <strong>All</strong> operatives using
              your active Team, Adventure, and Scene.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/adventure')}
              className="px-3.5 py-2 min-h-[44px] rounded-xl border border-slate-700 hover:border-cyan-400 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>Edit in Adventure Setup</span>
            </button>
            <button
              type="button"
              onClick={handleLaunchCombatFromLife}
              className="px-3.5 py-2 min-h-[44px] rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-200 flex items-center gap-1.5"
            >
              <Swords className="w-4 h-4 text-emerald-300" />
              <span>Launch Scene in Combat Wizard</span>
            </button>
          </div>
        </div>

        {/* Synchronized Team / Adventure / Scene Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-800">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={teamSelectId}
              className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Active Operative Team</span>
            </label>
            <select
              id={teamSelectId}
              name="teamId"
              value={selectedTeam?.id || ''}
              onChange={(e) => handleTeamChange(e.target.value)}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-100"
            >
              {availableTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t._sourceLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={adventureSelectId}
              className="text-xs font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Active Adventure</span>
            </label>
            <select
              id={adventureSelectId}
              name="adventureId"
              value={selectedAdventureId}
              onChange={(e) => handleAdventureChange(e.target.value)}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-100"
            >
              {effectiveAdventures.map((adv) => (
                <option key={adv.id} value={adv.id}>
                  {adv.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={sceneSelectId}
              className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Active Scene Backdrop</span>
            </label>
            <select
              id={sceneSelectId}
              name="sceneId"
              value={selectedSceneId}
              onChange={(e) => handleSceneChange(e.target.value)}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-100"
            >
              {(currentAdventure?.scenes || []).map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {currentScene && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <div>
              <span className="font-mono uppercase text-emerald-400 font-bold mr-2">Scene Conditions:</span>
              <span>{currentScene.ambient}</span>
            </div>
            <span className="font-mono text-slate-400">{currentScene.location}</span>
          </div>
        )}
      </section>

      {/* Main Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Character Selection (One / Some / All) */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-400" />
              <span>1. Select Experiencing Character(s)</span>
            </h2>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-cyan-300">
              {targetedCharacters.length} Selected
            </span>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5">
              Target Scope (One, Some, or All)
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'one', label: 'One', sub: 'Single OP' },
                { id: 'some', label: 'Some', sub: 'Choose Subset' },
                { id: 'all', label: 'All', sub: 'Full Squad' }
              ].map((opt) => {
                const scopeId = `scope-${opt.id}`;
                const active = targetScope === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`p-2.5 rounded-xl border text-xs transition-all ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/70 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        id={scopeId}
                        type="radio"
                        name="targetScope"
                        value={opt.id}
                        checked={active}
                        onChange={() => {
                          setSelectionError('');
                          setTargetScope(opt.id);
                        }}
                        className="w-4 h-4 accent-cyan-400 cursor-pointer"
                      />
                      <label htmlFor={scopeId} className="cursor-pointer font-bold block">
                        {opt.label}
                        <span className="block text-[10px] font-normal text-slate-400">
                          {opt.sub}
                        </span>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {loadingRoster ? (
            <div className="py-10 text-center text-sm font-mono text-cyan-300">
              Loading operative dossiers &amp; physiology...
            </div>
          ) : effectiveCharacters.length === 0 ? (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-sm text-amber-200">
              No operatives found on this squad. Switch teams above or assemble a roster in{' '}
              <button
                type="button"
                onClick={() => navigate('/adventure')}
                className="underline font-bold"
              >
                Adventure Setup
              </button>
              .
            </div>
          ) : (
            <div className="space-y-2.5">
              {effectiveCharacters.map((char) => {
                const cid = char.characterId || char.id;
                const metrics = getCharacterMetrics(char, loadouts[cid] || {});
                const isSelected =
                  targetScope === 'all' ||
                  (targetScope === 'one'
                    ? singleCharId === cid
                    : someCharIds.includes(cid));
                const controlId = `target-char-${cid}`;
                const ageInputId = `char-age-${cid}`;

                return (
                  <div
                    key={cid}
                    className={`rounded-xl border p-3.5 transition-all space-y-2.5 ${
                      isSelected
                        ? 'border-cyan-500/50 bg-slate-950/90'
                        : 'border-slate-800 bg-slate-950/40 opacity-65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {targetScope === 'one' && (
                          <input
                            id={controlId}
                            type="radio"
                            name="singleCharacterId"
                            value={cid}
                            checked={singleCharId === cid}
                            onChange={() => {
                              setSelectionError('');
                              setSingleCharId(cid);
                            }}
                            className="mt-1 w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
                          />
                        )}
                        {targetScope === 'some' && (
                          <input
                            id={controlId}
                            type="checkbox"
                            checked={someCharIds.includes(cid)}
                            onChange={() => handleToggleSomeChar(cid)}
                            className="mt-1 w-4 h-4 accent-cyan-400 rounded cursor-pointer shrink-0"
                          />
                        )}
                        {targetScope === 'all' && (
                          <span
                            aria-hidden="true"
                            className="mt-1 w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"
                          />
                        )}

                        <div className="min-w-0">
                          {targetScope === 'all' ? (
                            <div className="font-bold text-sm text-white truncate">
                              {metrics.name}
                            </div>
                          ) : (
                            <label
                              htmlFor={controlId}
                              className="font-bold text-sm text-white cursor-pointer block truncate"
                            >
                              {metrics.name}
                            </label>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                              {metrics.speciesLabel}
                            </span>
                            {isCharacterAiPc(char) && (
                              <span
                                className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-fuchsia-950/90 text-fuchsia-300 border border-fuchsia-500/50 inline-flex items-center gap-1"
                                title={`AI GM Companion (${AIPC_DOCTRINE_MAP[loadouts[cid]?.aiDoctrine || char.aiDoctrine]?.shortLabel || 'Balanced'})`}
                              >
                                <Bot className="w-3 h-3 text-fuchsia-400" aria-hidden="true" />
                                <span>aiPC</span>
                              </span>
                            )}
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              Age {metrics.age} • {metrics.bracket}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 mt-1">{metrics.occupation}</div>
                        </div>
                      </div>

                      {onSelectCharacter && (
                        <button
                          type="button"
                          onClick={() => onSelectCharacter(char)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-[11px] font-semibold text-slate-200 flex items-center gap-1 shrink-0 min-h-[36px]"
                        >
                          <Eye className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Sheet</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-300">
                      <span>
                        PS {metrics.stats.PS} • AG {metrics.stats.AG} • CO {metrics.stats.CO} • MOVE{' '}
                        {metrics.stats.MOVE}
                      </span>
                      <span className="text-slate-400">{metrics.armorName}</span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <label
                        htmlFor={ageInputId}
                        className="text-[11px] font-mono uppercase text-slate-400 shrink-0"
                      >
                        Age (yrs):
                      </label>
                      <input
                        id={ageInputId}
                        name={`age-${cid}`}
                        type="text"
                        inputMode="numeric"
                        value={ageOverrides[cid] ?? String(metrics.age)}
                        onChange={(e) =>
                          setAgeOverrides((prev) => ({ ...prev, [cid]: e.target.value }))
                        }
                        className="w-20 min-h-[36px] px-2 py-1 rounded-lg border border-slate-700 bg-slate-900 text-sm font-mono text-slate-100"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!user && onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-300"
            >
              Sign In to Load Saved Vault Teams
            </button>
          )}
        </section>

        {/* Right Column: Life Event Form & Results Console */}
        <div className="lg:col-span-7 space-y-6">
          <form
            aria-labelledby={formHeadingId}
            onSubmit={handleResolveRoll}
            noValidate
            className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={formHeadingId} className="text-lg font-bold text-white flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <span>2. Configure Life Event &amp; Roll</span>
              </h2>
              <button
                type="button"
                onClick={() => setEventParams(buildDefaultEventParams(selectedSceneId))}
                className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs text-slate-300 flex items-center gap-1.5 min-h-[36px]"
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                <span>Reset to Scene Defaults</span>
              </button>
            </div>

            {selectionError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{selectionError}</span>
              </div>
            )}

            {/* Event Selector (>5 canonical choices -> accessible <select>) */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={eventSelectId}
                className="text-xs font-mono uppercase tracking-wider text-amber-300"
              >
                Character Life Event Type
              </label>
              <select
                id={eventSelectId}
                name="eventId"
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-100 font-semibold"
              >
                {effectiveLifeEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-400">
                <span className="font-mono text-cyan-300">{currentEventMeta.citation}:</span>{' '}
                {currentEventMeta.description}
              </p>
            </div>

            {/* Event-Specific Canonical Parameter Inputs */}
            {eventId === 'encumbered_walk' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="param-load-kg" className="text-xs font-mono text-slate-300">
                      Pack &amp; Gear Load (kg)
                    </label>
                    <div className="flex items-center gap-1.5">
                      {shopGearMassKg > 0 && (
                        <button
                          type="button"
                          onClick={() => updateParam('loadKg', shopGearMassKg)}
                          className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[10px] font-mono text-amber-300 cursor-pointer"
                        >
                          Use Shop Gear ({shopGearMassKg} kg)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('/shop')}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono text-cyan-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                        <span>Shop</span>
                      </button>
                    </div>
                  </div>
                  <input
                    id="param-load-kg"
                    name="loadKg"
                    type="number"
                    min="0"
                    max="2000"
                    value={eventParams.loadKg}
                    onChange={(e) => updateParam('loadKg', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-duration-hrs" className="text-xs font-mono text-slate-300">
                    March Duration (hours)
                  </label>
                  <input
                    id="param-duration-hrs"
                    name="durationHours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="240"
                    value={eventParams.durationHours}
                    onChange={(e) => updateParam('durationHours', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-pace" className="text-xs font-mono text-slate-300">
                    March Pace
                  </label>
                  <select
                    id="param-pace"
                    name="pace"
                    value={eventParams.pace}
                    onChange={(e) => updateParam('pace', e.target.value)}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  >
                    <option value="cautious">Cautious Walk (+10% CO)</option>
                    <option value="march">Steady Forced Walk (Standard)</option>
                    <option value="forced_sprint">Forced Hustle (-15% CO)</option>
                  </select>
                </div>
              </div>
            )}

            {eventId === 'heat_exposure' && (
              <div className="space-y-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="param-heat-temp" className="text-xs font-mono text-slate-300">
                      Air Temperature (°C)
                    </label>
                    <input
                      id="param-heat-temp"
                      name="airTempC"
                      type="number"
                      value={eventParams.airTempC}
                      onChange={(e) => updateParam('airTempC', Number(e.target.value))}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="param-humidity" className="text-xs font-mono text-slate-300">
                      Humidity (%)
                    </label>
                    <input
                      id="param-humidity"
                      name="humidityPct"
                      type="number"
                      min="0"
                      max="100"
                      value={eventParams.humidityPct}
                      onChange={(e) => updateParam('humidityPct', Number(e.target.value))}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="param-wind" className="text-xs font-mono text-slate-300">
                      Wind Speed (km/h)
                    </label>
                    <input
                      id="param-wind"
                      name="windKmh"
                      type="number"
                      min="0"
                      value={eventParams.windKmh}
                      onChange={(e) => updateParam('windKmh', Number(e.target.value))}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="param-attire" className="text-xs font-mono text-slate-300">
                      Attire / Suit Override
                    </label>
                    <select
                      id="param-attire"
                      name="clothingMode"
                      value={eventParams.clothingMode}
                      onChange={(e) => updateParam('clothingMode', e.target.value)}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                    >
                      <option value="suit_auto">Use Character Equipped Armor</option>
                      <option value="light_clothing">Light Clothing (-5°C)</option>
                      <option value="moderate_clothing">Moderate Clothing (+2.5°C)</option>
                      <option value="heavy_clothing">Heavy Clothing (+10°C)</option>
                      <option value="chilSuit">CHIL Suit (-25°C)</option>
                      <option value="vacSuit">VAC Suit (-50°C)</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="param-shade" className="text-xs font-mono text-slate-300">
                      Shade Cover
                    </label>
                    <select
                      id="param-shade"
                      name="shade"
                      value={eventParams.shade}
                      onChange={(e) => updateParam('shade', e.target.value)}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                    >
                      <option value="none">Direct Exposure (0°C)</option>
                      <option value="light">Light Shade (-5°C)</option>
                      <option value="deep">Deep Shade (-10°C)</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="param-heat-load" className="text-xs font-mono text-slate-300">
                        Carried Mass (kg)
                      </label>
                      {shopGearMassKg > 0 && (
                        <button
                          type="button"
                          onClick={() => updateParam('loadKg', shopGearMassKg)}
                          className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[10px] font-mono text-amber-300 cursor-pointer"
                        >
                          Use {shopGearMassKg} kg
                        </button>
                      )}
                    </div>
                    <input
                      id="param-heat-load"
                      name="loadKg"
                      type="number"
                      min="0"
                      value={eventParams.loadKg}
                      onChange={(e) => updateParam('loadKg', Number(e.target.value))}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      id="param-salt"
                      type="checkbox"
                      checked={eventParams.saltTablet}
                      onChange={(e) => updateParam('saltTablet', e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                    <label htmlFor="param-salt" className="text-xs text-slate-200 cursor-pointer">
                      Standard Salt Tablets (+15 CO; non-exoskeleton only)
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="param-stress"
                      type="checkbox"
                      checked={eventParams.underStress}
                      onChange={(e) => updateParam('underStress', e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                    <label htmlFor="param-stress" className="text-xs text-slate-200 cursor-pointer">
                      Combat / Extreme Exertion (+10°C)
                    </label>
                  </div>
                </div>
              </div>
            )}

            {eventId === 'cold_exposure' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-cold-temp" className="text-xs font-mono text-slate-300">
                    Ambient Temp (°C)
                  </label>
                  <input
                    id="param-cold-temp"
                    name="airTempC"
                    type="number"
                    value={eventParams.airTempC}
                    onChange={(e) => updateParam('airTempC', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-cold-wind" className="text-xs font-mono text-slate-300">
                    Wind Speed (km/h)
                  </label>
                  <input
                    id="param-cold-wind"
                    name="windKmh"
                    type="number"
                    min="0"
                    value={eventParams.windKmh}
                    onChange={(e) => updateParam('windKmh', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-cold-shelter" className="text-xs font-mono text-slate-300">
                    Shelter State
                  </label>
                  <select
                    id="param-cold-shelter"
                    name="shelter"
                    value={eventParams.shelter}
                    onChange={(e) => updateParam('shelter', e.target.value)}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                  >
                    <option value="none">Exposed Open Terrain</option>
                    <option value="heated">Field Heater / Emergency Shelter (+30)</option>
                  </select>
                </div>
              </div>
            )}

            {eventId === 'gravity_atmosphere' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-gravity" className="text-xs font-mono text-slate-300">
                    Local Gravity (G)
                  </label>
                  <input
                    id="param-gravity"
                    name="localGravityG"
                    type="number"
                    step="0.1"
                    min="0"
                    max="4"
                    value={eventParams.localGravityG}
                    onChange={(e) => updateParam('localGravityG', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-atmo" className="text-xs font-mono text-slate-300">
                    Atmosphere Mixture
                  </label>
                  <select
                    id="param-atmo"
                    name="atmosphere"
                    value={eventParams.atmosphere}
                    onChange={(e) => updateParam('atmosphere', e.target.value)}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                  >
                    <option value="standard">Standard O₂/N₂</option>
                    <option value="thin_exhaust">Thin / Industrial Exhaust</option>
                    <option value="nitrogen_heavy">Nitrogen-Rich (Eebek Native)</option>
                    <option value="spore_dense">Spore / Toxic Mist</option>
                    <option value="vacuum_breach">Vacuum Breach</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-rad" className="text-xs font-mono text-slate-300">
                    Radiation Intensity
                  </label>
                  <input
                    id="param-rad"
                    name="radiationIntensity"
                    type="number"
                    step="0.2"
                    min="0"
                    max="5"
                    value={eventParams.radiationIntensity}
                    onChange={(e) => updateParam('radiationIntensity', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
              </div>
            )}

            {eventId === 'wounds_shock_recovery' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-dp" className="text-xs font-mono text-slate-300">
                    Recent Trauma (DP)
                  </label>
                  <input
                    id="param-dp"
                    name="recentDp"
                    type="number"
                    min="1"
                    max="300"
                    value={eventParams.recentDp}
                    onChange={(e) => updateParam('recentDp', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-shock" className="text-xs font-mono text-slate-300">
                    Shock / Infection Rating
                  </label>
                  <input
                    id="param-shock"
                    name="shockRating"
                    type="number"
                    min="0"
                    max="200"
                    value={eventParams.shockRating}
                    onChange={(e) => updateParam('shockRating', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-care" className="text-xs font-mono text-slate-300">
                    Medical Care Tier
                  </label>
                  <select
                    id="param-care"
                    name="careTier"
                    value={eventParams.careTier}
                    onChange={(e) => updateParam('careTier', e.target.value)}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                  >
                    <option value="untreated">Untreated (2%/day rest)</option>
                    <option value="first_aid">Field First-Aid / Medkit</option>
                    <option value="minor_surgery">Minor Surgery</option>
                    <option value="major_surgery">Major Surgery</option>
                    <option value="genetic_surgery">Genetic Surgery</option>
                  </select>
                </div>
              </div>
            )}

            {eventId === 'skill_trial' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-focus" className="text-xs font-mono text-slate-300">
                    Skill / Attribute Focus
                  </label>
                  <select
                    id="param-focus"
                    name="focusArea"
                    value={eventParams.focusArea}
                    onChange={(e) => updateParam('focusArea', e.target.value)}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                  >
                    <option value="survival">Survival Science</option>
                    <option value="perception">Perception (PR)</option>
                    <option value="medical">Medical Science</option>
                    <option value="mental_control">Mental Control (MC)</option>
                    <option value="attribute_average">Overall Attribute Average</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-adv" className="text-xs font-mono text-slate-300">
                    Adversity Modifier
                  </label>
                  <input
                    id="param-adv"
                    name="adversity"
                    type="number"
                    min="1"
                    max="100"
                    value={eventParams.adversity}
                    onChange={(e) => updateParam('adversity', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="param-diff" className="text-xs font-mono text-slate-300">
                    Difficulty Factor (#2.6)
                  </label>
                  <input
                    id="param-diff"
                    name="difficultyFactor"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="10"
                    value={eventParams.difficultyFactor}
                    onChange={(e) => updateParam('difficultyFactor', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
              </div>
            )}

            {eventId === 'aging_milestone' && (
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60">
                <div className="flex flex-col gap-1 max-w-xs">
                  <label htmlFor="param-years" className="text-xs font-mono text-slate-300">
                    Years Elapsed
                  </label>
                  <input
                    id="param-years"
                    name="yearsElapsed"
                    type="number"
                    min="1"
                    max="300"
                    value={eventParams.yearsElapsed}
                    onChange={(e) => updateParam('yearsElapsed', Number(e.target.value))}
                    className="min-h-[48px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-base text-slate-100"
                  />
                </div>
              </div>
            )}

            {/* Dice Roll Mode (Auto 1:100sd vs Manual Tabletop Roll) */}
            <fieldset className="space-y-2.5 pt-2 border-t border-slate-800">
              <legend className="text-xs font-mono uppercase tracking-wider text-slate-300">
                Dice Roll Method (1:100sd)
              </legend>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2">
                  <input
                    id="roll-mode-auto"
                    type="radio"
                    name="rollMode"
                    value="auto"
                    checked={rollMode === 'auto'}
                    onChange={() => {
                      setRollMode('auto');
                      setManualRollErrors({});
                    }}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                  <label htmlFor="roll-mode-auto" className="text-sm text-slate-200 cursor-pointer">
                    Auto-Roll Digital 1:100sd
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="roll-mode-manual"
                    type="radio"
                    name="rollMode"
                    value="manual"
                    checked={rollMode === 'manual'}
                    onChange={() => setRollMode('manual')}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                  <label htmlFor="roll-mode-manual" className="text-sm text-slate-200 cursor-pointer">
                    Enter Manual Tabletop Rolls
                  </label>
                </div>
              </div>

              {rollMode === 'manual' && targetedCharacters.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {targetedCharacters.map((c) => {
                    const cid = c.characterId || c.id;
                    const isAiPc = isCharacterAiPc(c);
                    const err = manualRollErrors[cid];
                    const inputId = `manual-roll-${cid}`;
                    const errId = `manual-roll-err-${cid}`;
                    return (
                      <div key={cid} className="flex flex-col gap-1">
                        <label htmlFor={inputId} className="text-xs font-mono text-slate-300 flex items-center gap-1.5">
                          <span>{c.name} Roll (1–100)</span>
                          {isAiPc ? (
                            <span className="text-[10px] text-fuchsia-300 font-bold">[aiPC Auto]</span>
                          ) : (
                            <span aria-hidden="true">*</span>
                          )}
                        </label>
                        <input
                          id={inputId}
                          name={`manualRoll-${cid}`}
                          type="text"
                          inputMode="numeric"
                          pattern="^(100|[1-9][0-9]?)$"
                          required={!isAiPc}
                          value={manualRolls[cid] || ''}
                          onChange={(e) => handleManualRollChange(cid, e.target.value, isAiPc)}
                          onBlur={() => handleManualRollBlur(cid, isAiPc)}
                          aria-invalid={err ? 'true' : undefined}
                          aria-describedby={err ? errId : undefined}
                          placeholder={isAiPc ? 'Auto-rolled by AI GM (optional override)' : 'e.g. 42'}
                          className={`min-h-[48px] px-3 py-2 rounded-lg border bg-slate-950 text-base text-slate-100 font-mono ${
                            isAiPc ? 'border-fuchsia-500/40' : 'border-slate-700'
                          }`}
                        />
                        {err && (
                          <span id={errId} className="text-xs text-rose-400">
                            {err}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                className="px-6 py-3 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-amber-500/20"
              >
                <Dices className="w-4 h-4" />
                <span>Roll Life Event &amp; Read Out Result</span>
              </button>
            </div>
          </form>

          {/* Read-Out & Narration Console */}
          {currentResults.length > 0 && (
            <section className="rounded-2xl border border-amber-500/40 bg-slate-900/95 p-5 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <span className="text-xs font-mono uppercase text-amber-400 font-bold">
                    GM &amp; PLAYER READOUT
                  </span>
                  <h2 className="text-xl font-bold text-white">{currentEventMeta.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={handleSpeakToggle}
                      aria-pressed={isSpeaking ? 'true' : 'false'}
                      className="px-3.5 py-2 min-h-[44px] rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-4 h-4 text-rose-300" />
                          <span>Stop Reading</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 text-cyan-300" />
                          <span>Read Aloud</span>
                        </>
                      )}
                    </button>
                  )}

                  <span className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyReadout}
                      data-copied={copyStateAttr === 'copied' ? '' : undefined}
                      data-failed={copyStateAttr === 'failed' ? '' : undefined}
                      className="px-3.5 py-2 min-h-[44px] rounded-xl border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      {copyStateAttr === 'copied' ? (
                        <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Copy Readout</span>
                    </button>
                    <span role="status" className="text-xs font-mono text-emerald-300 min-w-[3.5rem]">
                      {copyStatusText}
                    </span>
                  </span>

                  {hasGeminiKey && (
                    <button
                      type="button"
                      onClick={handleGenerateAiNarration}
                      disabled={aiLoading}
                      className="px-3.5 py-2 min-h-[44px] rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{aiLoading ? 'Composing...' : 'AI Storyteller Readout'}</span>
                    </button>
                  )}
                </div>
              </div>

              {aiError && (
                <div role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {aiError}
                </div>
              )}

              {aiNarration && (
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 space-y-1.5">
                  <div className="text-xs font-mono font-bold uppercase text-cyan-300">
                    Gemini Narrative Readout
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed">{aiNarration}</p>
                </div>
              )}

              {/* Per-Character Canonical Results & Tailored Narration */}
              <div className="space-y-3">
                {currentResults.map((res) => {
                  const badgeCls =
                    res.severity === 'emerald'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : res.severity === 'amber'
                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                      : res.severity === 'rose'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                      : 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40';

                  return (
                    <article
                      key={res.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-white">
                            {res.character.name}{' '}
                            <span className="text-xs font-mono font-normal text-cyan-300">
                              ({res.character.speciesLabel} • Age {res.character.age}{' '}
                              {res.character.bracket} • {res.character.occupation})
                            </span>
                          </h3>
                          <p className="text-xs font-mono text-slate-400 mt-0.5">
                            Roll 1:100sd = <strong className="text-white">{res.roll}</strong> vs
                            Target <strong className="text-cyan-300">{res.targetPct}%</strong>{' '}
                            {res.isManualRoll ? '(Manual)' : '(Digital)'} • Margin{' '}
                            {res.margin >= 0 ? `+${res.margin}` : res.margin}
                          </p>
                        </div>

                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${badgeCls}`}
                        >
                          {res.outcomeLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {res.metrics.map((m) => (
                          <div
                            key={m.label}
                            className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5"
                          >
                            <div className="text-[10px] font-mono uppercase text-slate-400">
                              {m.label}
                            </div>
                            <div className="text-xs font-bold text-slate-100 mt-0.5">
                              {m.value}
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="text-sm text-slate-100 leading-relaxed bg-slate-900/60 border border-slate-800/80 rounded-lg p-3">
                        {res.narrative}
                      </p>

                      <div className="text-[11px] font-mono text-slate-400">
                        {res.formulaBreakdown}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Session Life Log */}
          {sessionLog.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-mono font-bold uppercase text-slate-300">
                  Session Character Life Log ({sessionLog.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setSessionLog([])}
                  className="text-xs font-mono text-slate-400 hover:text-rose-300"
                >
                  Clear Log
                </button>
              </div>
              <ul className="space-y-1.5 max-h-48 overflow-y-auto text-xs font-mono text-slate-300">
                {sessionLog.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded bg-slate-950/70 border border-slate-800/80"
                  >
                    <span>
                      <strong className="text-white">{entry.character.name}</strong> —{' '}
                      {entry.eventTitle} ({entry.roll} vs {entry.targetPct}%)
                    </span>
                    <span className={entry.passed ? 'text-emerald-300' : 'text-amber-300'}>
                      {entry.outcomeLabel}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
