import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getUserTeams, getPublicTeams } from '../services/teamService';
import { getCharacters, getPublicCharacterById, getCharacterById } from '../services/characterService';
import { hydrateCharacter, STARTING_AGE_TABLE_13 } from '../data/chargenRules';
import { AIPC_DOCTRINES, AIPC_DOCTRINE_MAP } from '../data/aipcDoctrines';
import { trackEvent } from '../utils/analytics';
import { useMergedCatalog } from '../services/catalogOverlayService';
import {
  ACTIVE_ADVENTURE_CONTEXT_KEY,
  ADVENTURE_HANDOFF_STORAGE_KEY,
  ADVENTURES_CATALOG,
  STARTER_TEAMS,
  buildAdventureEncounterPayload,
  inferDefaultLoadout,
  loadActiveAdventureContext,
  saveActiveAdventureContext
} from '../data/adventuresCatalog';
import {
  ALERTNESS_STATES,
  ARMORS,
  TERRAIN_CLASSES,
  WEAPONS,
  normalizeSpeciesName
} from '../../../mcp-combat/src/engine/index.ts';
import {
  Compass,
  Users,
  BookOpen,
  MapPin,
  Swords,
  ChevronRight,
  ChevronLeft,
  Shield,
  Eye,
  Copy,
  Check,
  Search,
  Sparkles,
  ExternalLink,
  AlertCircle,
  Lock,
  Activity,
  Bot
} from 'lucide-react';

export default function AdventureSetup({ onSelectCharacter, onOpenAuth }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const initialContextRef = useRef(null);
  if (initialContextRef.current === null) {
    initialContextRef.current = loadActiveAdventureContext() || {};
  }
  const savedCtx = initialContextRef.current;

  // Unique IDs for accessible labels & descriptions
  const searchInputId = useId();
  const teamErrorId = useId();

  // Refs for step-transition focus management
  const stepHeadingRef = useRef(null);
  const hasInteractedRef = useRef(false);

  // Stepper state: 1 = Team, 2 = Adventure, 3 = Scene & Launch
  const [step, setStep] = useState(1);

  // Step 1: Team + Characters State
  const [userTeams, setUserTeams] = useState([]);
  const [publicTeams, setPublicTeams] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [teamQuery, setTeamQuery] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(() => savedCtx.team || STARTER_TEAMS[0]);

  const [resolvedCharacters, setResolvedCharacters] = useState([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [includedCharIds, setIncludedCharIds] = useState([]);
  const [loadouts, setLoadouts] = useState(() => savedCtx.loadouts || {});
  const [stepError, setStepError] = useState('');

  // Step 2: Adventure + Scenario State
  const [adventureFormatFilter, setAdventureFormatFilter] = useState('all');
  const [communityAdventures, setCommunityAdventures] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ db }, { collection, query, where, getDocs, limit }] = await Promise.all([
          import('../firebase'),
          import('firebase/firestore')
        ]);
        if (!db) return;
        const q = query(
          collection(db, 'community_adventures'),
          where('visibility', '==', 'published'),
          limit(30)
        );
        const snap = await getDocs(q);
        if (active) {
          setCommunityAdventures(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }
      } catch {
        // Non-fatal if offline or rules not yet propagated
      }
    })();
    return () => { active = false; };
  }, []);
  const [selectedAdventureId, setSelectedAdventureId] = useState(
    () => savedCtx.adventureId || ADVENTURES_CATALOG[0].id
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState(() => savedCtx.scenarioId || '');

  // Step 3: Scene + Procedure Launch State
  const [selectedSceneId, setSelectedSceneId] = useState(
    () => savedCtx.sceneId || ADVENTURES_CATALOG[0].scenes[0].id
  );
  const [procedure, setProcedure] = useState(
    () => savedCtx.procedure || ADVENTURES_CATALOG[0].scenes[0].recommendedProcedure
  );
  const [copiedId, setCopiedId] = useState(null);

  // Document title per Accessibility coding guidelines
  useEffect(() => {
    document.title = 'Adventure Setup — Genesis RPG Engine';
  }, []);

  // Move keyboard & AT focus onto active step heading when advancing/going back
  useEffect(() => {
    if (hasInteractedRef.current && stepHeadingRef.current) {
      stepHeadingRef.current.focus();
    }
  }, [step]);

  // Load user teams + public teams
  useEffect(() => {
    let active = true;
    setLoadingTeams(true);

    const loadAll = async () => {
      try {
        const [myT, pubT] = await Promise.all([
          user ? getUserTeams(user.uid) : Promise.resolve([]),
          getPublicTeams(40)
        ]);
        if (!active) return;
        setUserTeams(myT || []);
        setPublicTeams(pubT || []);

        // Default to user's first team with members if available and no active saved team
        const firstUserWithMembers = (myT || []).find((t) => (t.members || []).length > 0);
        if (firstUserWithMembers && !savedCtx.team?.id) {
          setSelectedTeam(firstUserWithMembers);
        }
      } catch (err) {
        console.warn('Error loading teams for Adventure Setup:', err);
      } finally {
        if (active) setLoadingTeams(false);
      }
    };

    loadAll();
    return () => {
      active = false;
    };
  }, [user]);

  // Hydrate full character documents whenever selectedTeam changes
  useEffect(() => {
    let cancelled = false;
    if (!selectedTeam) {
      setResolvedCharacters([]);
      setIncludedCharIds([]);
      return;
    }

    const resolveRoster = async () => {
      setLoadingRoster(true);
      setStepError('');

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

            const baseRaceKey = (
              (fullDoc?.raceKey || member.raceKey || 'human')
            ).toLowerCase();
            const fallbackAge =
              STARTING_AGE_TABLE_13[baseRaceKey]?.typical ??
              STARTING_AGE_TABLE_13.human.typical;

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
                  imageUrl: member.imageUrl || '',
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
        const restoredIds =
          selectedTeam?.id === savedCtx.team?.id && Array.isArray(savedCtx.includedCharIds)
            ? savedCtx.includedCharIds.filter((id) => hydratedList.some((c) => c.id === id))
            : [];
        setIncludedCharIds(
          restoredIds.length > 0 ? restoredIds : hydratedList.map((c) => c.id)
        );

        const initialLoadouts = {};
        hydratedList.forEach((c) => {
          initialLoadouts[c.id] = {
            ...inferDefaultLoadout(c),
            ...(selectedTeam?.id === savedCtx.team?.id && savedCtx.loadouts?.[c.id]
              ? savedCtx.loadouts[c.id]
              : {})
          };
        });
        setLoadouts(initialLoadouts);
      } catch (err) {
        console.error('Failed to resolve team roster:', err);
      } finally {
        if (!cancelled) setLoadingRoster(false);
      }
    };

    resolveRoster();
    return () => {
      cancelled = true;
    };
  }, [selectedTeam, user]);

  const { items: liveAdventures } = useMergedCatalog('adventures');
  const { items: liveDoctrines } = useMergedCatalog('doctrines');
  const effectiveAdventures = liveAdventures.length > 0 ? liveAdventures : ADVENTURES_CATALOG;
  const effectiveDoctrines = liveDoctrines.length > 0 ? liveDoctrines : AIPC_DOCTRINES;

  // Derived Adventure, Scenario, and Scene objects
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
    return scenes.find((sc) => sc.id === selectedSceneId) || scenes[0];
  }, [currentAdventure, selectedSceneId]);

  // Keep scenario/scene defaults synced when Adventure changes
  const handleSelectAdventure = (adventureId) => {
    setSelectedAdventureId(adventureId);
    const adv = effectiveAdventures.find((a) => a.id === adventureId);
    if (!adv) return;
    const defaultScenario = adv.scenarios ? adv.scenarios[1] || adv.scenarios[0] : null;
    setSelectedScenarioId(defaultScenario ? defaultScenario.id : '');
    const firstScene = adv.scenes[0];
    setSelectedSceneId(firstScene.id);
    setProcedure(defaultScenario?.recommendedProcedure ?? firstScene.recommendedProcedure ?? 2);
  };

  const handleSelectScenario = (scenarioId) => {
    setSelectedScenarioId(scenarioId);
    const scen = currentAdventure?.scenarios?.find((s) => s.id === scenarioId);
    if (scen?.recommendedProcedure) {
      setProcedure(scen.recommendedProcedure);
    }
  };

  const handleSelectScene = (sceneId) => {
    setSelectedSceneId(sceneId);
    const sc = currentAdventure?.scenes?.find((s) => s.id === sceneId);
    if (sc && !currentScenario) {
      setProcedure(sc.recommendedProcedure);
    }
  };

  // Deduplicated team catalog filtered by search query
  const filteredTeams = useMemo(() => {
    const combined = [];
    const seen = new Set();

    const pushTeam = (t, sourceBadge) => {
      if (!t || seen.has(t.id)) return;
      seen.add(t.id);
      combined.push({ ...t, _sourceBadge: sourceBadge });
    };

    userTeams.forEach((t) => pushTeam(t, 'My Squad'));
    publicTeams.forEach((t) => pushTeam(t, 'Universe Squad'));
    STARTER_TEAMS.forEach((t) => pushTeam(t, 'Canonical Squad'));

    const q = teamQuery.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (t) =>
        (t.name || '').toLowerCase().includes(q) ||
        (t.purpose || '').toLowerCase().includes(q) ||
        (t.members || []).some((m) => (m.name || '').toLowerCase().includes(q))
    );
  }, [userTeams, publicTeams, teamQuery]);

  const deployedCharacters = useMemo(
    () =>
      resolvedCharacters
        .filter((c) => includedCharIds.includes(c.id))
        .map((c) => {
          const lo = loadouts[c.id];
          return lo
            ? {
                ...c,
                controlMode: lo.controlMode ?? c.controlMode ?? 'pc',
                aiDoctrine: lo.aiDoctrine ?? c.aiDoctrine ?? 'balanced'
              }
            : c;
        }),
    [resolvedCharacters, includedCharIds, loadouts]
  );

  const launchPayload = useMemo(() => {
    if (!currentAdventure || !currentScene || deployedCharacters.length === 0) return null;
    return buildAdventureEncounterPayload({
      team: selectedTeam,
      characters: deployedCharacters,
      loadouts,
      adventure: currentAdventure,
      scenario: currentScenario,
      scene: currentScene,
      procedure
    });
  }, [
    selectedTeam,
    deployedCharacters,
    loadouts,
    currentAdventure,
    currentScenario,
    currentScene,
    procedure
  ]);

  const goToStep = (targetStep) => {
    if (targetStep > 1 && deployedCharacters.length === 0) {
      setStepError('Select a team with at least one deployed operative before choosing an adventure.');
      return;
    }
    setStepError('');
    hasInteractedRef.current = true;
    setStep(targetStep);
  };

  const toggleIncludeChar = (charId) => {
    setStepError('');
    setIncludedCharIds((prev) =>
      prev.includes(charId) ? prev.filter((id) => id !== charId) : [...prev, charId]
    );
  };

  const updateCharLoadout = (charId, field, value) => {
    setLoadouts((prev) => ({
      ...prev,
      [charId]: {
        ...(prev[charId] || {}),
        [field]: value
      }
    }));
  };

  const handleLaunchCombat = () => {
    if (!launchPayload) {
      setStepError('Select at least one character to deploy into this scene.');
      return;
    }
    try {
      sessionStorage.setItem(ADVENTURE_HANDOFF_STORAGE_KEY, JSON.stringify(launchPayload));
    } catch (err) {
      console.warn('Could not persist adventure handoff in sessionStorage:', err);
    }
    saveActiveAdventureContext({
      team: selectedTeam,
      characters: deployedCharacters,
      includedCharIds,
      loadouts,
      adventureId: currentAdventure?.id || '',
      scenarioId: currentScenario?.id || '',
      sceneId: currentScene?.id || '',
      procedure
    });
    trackEvent('adventure_launch', {
      engine_module: 'adventure',
      adventure_id: currentAdventure?.id || 'custom',
      scene_id: currentScene?.id || 'default',
      procedure_level: procedure,
      destination: 'combat',
      party_size: deployedCharacters.length
    });
    navigate('/combat?from=adventure');
  };

  const handleLaunchCharacterLife = () => {
    if (deployedCharacters.length === 0) {
      setStepError('Select at least one character before opening Character Life.');
      return;
    }
    saveActiveAdventureContext({
      team: selectedTeam,
      characters: deployedCharacters,
      includedCharIds,
      loadouts,
      adventureId: currentAdventure?.id || '',
      scenarioId: currentScenario?.id || '',
      sceneId: currentScene?.id || '',
      procedure
    });
    trackEvent('adventure_launch', {
      engine_module: 'adventure',
      adventure_id: currentAdventure?.id || 'custom',
      scene_id: currentScene?.id || 'default',
      procedure_level: procedure,
      destination: 'life',
      party_size: deployedCharacters.length
    });
    navigate('/life?from=adventure');
  };

  // Auto-sync live selections so navigating directly to Character Life retains Team / Adventure / Scene
  useEffect(() => {
    if (loadingRoster || deployedCharacters.length === 0) return;
    saveActiveAdventureContext({
      team: selectedTeam,
      characters: deployedCharacters,
      includedCharIds,
      loadouts,
      adventureId: currentAdventure?.id || '',
      scenarioId: currentScenario?.id || '',
      sceneId: currentScene?.id || '',
      procedure
    });
  }, [
    loadingRoster,
    selectedTeam,
    deployedCharacters,
    includedCharIds,
    loadouts,
    currentAdventure,
    currentScenario,
    currentScene,
    procedure
  ]);

  const copyMcpJson = () => {
    if (!launchPayload || !navigator?.clipboard) return;
    navigator.clipboard.writeText(JSON.stringify(launchPayload.mcpCreateArgs, null, 2));
    setCopiedId('mcp');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const copyReadAloud = () => {
    if (!currentScene || !navigator?.clipboard) return;
    navigator.clipboard.writeText(currentScene.readAloud);
    setCopiedId('story');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const terrainObj =
    TERRAIN_CLASSES.find((t) => t.cls === currentScene?.terrainClass) || TERRAIN_CLASSES[0];

  const PROGRESS_STEPS = [
    { num: 1, title: 'Step 1: Select Squad', detail: selectedTeam?.name || 'Choose squad' },
    { num: 2, title: 'Step 2: Select Adventure', detail: currentAdventure?.title || 'Choose module' },
    { num: 3, title: 'Step 3: Select Scene', detail: currentScene?.title || 'Configure & Launch' }
  ];

  return (
    <div className="space-y-6 text-slate-100">
      {/* Page Hero Banner */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-cyan-400">
              <Compass className="w-4 h-4" />
              <span>CAUDEX MACHINA // MISSION BRIEFING</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-['Orbitron'] tracking-wide text-white">
              Adventure Setup &amp; Scene Briefing
            </h1>
            <p className="text-sm text-slate-300 max-w-3xl">
              Prepare your tabletop session in three steps: assemble your Operative Squad with full
              Genesis stats, choose a canonical Genesis Adventure module, and pick the opening Scene
              to launch straight into the Caudex Machina Combat Wizard or copy for an AI Game Master.
            </p>
          </div>

          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-semibold flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Sign In to Load Your Saved Squads</span>
            </button>
          )}
        </div>

        {/* Multi-Step Accessible Progress Nav */}
        <nav aria-label="Adventure setup progress" className="mt-6">
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PROGRESS_STEPS.map((ps) => {
              const isCurrent = step === ps.num;
              const isDone = step > ps.num;
              return (
                <li
                  key={ps.num}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`rounded-xl border transition-all ${
                    isCurrent
                      ? 'border-cyan-400 bg-cyan-500/15 shadow-sm'
                      : isDone
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => goToStep(ps.num)}
                    className="w-full text-left p-3 min-h-[52px] flex items-center justify-between gap-2 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-mono font-bold uppercase ${
                          isCurrent
                            ? 'text-cyan-300'
                            : isDone
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {ps.title}
                      </div>
                      <div className="text-sm font-semibold text-white break-words leading-snug mt-0.5">
                        {ps.detail}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>

      {/* Live Validation Error Alert */}
      {stepError && (
        <div
          id={teamErrorId}
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5"
        >
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          <span>{stepError}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 1: SELECT A TEAM (WITH CHARACTERS)                           */}
      {/* ================================================================= */}
      {step === 1 && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Team Picker */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-xl font-bold text-white flex items-center gap-2 outline-none"
                >
                  <Users className="w-5 h-5 text-cyan-400" />
                  <span>1. Select a Squad</span>
                </h2>
                {loadingTeams && (
                  <span className="text-xs font-mono text-cyan-400">Syncing teams...</span>
                )}
              </div>

              <search>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={searchInputId}
                    className="text-xs font-mono uppercase tracking-wider text-slate-300"
                  >
                    Filter teams or operative names
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={searchInputId}
                      name="teamQuery"
                      type="search"
                      value={teamQuery}
                      onChange={(e) => setTeamQuery(e.target.value)}
                      placeholder="e.g. Icarus, Carakuss, Nixole..."
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full min-h-[48px] pl-9 pr-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-100 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
                    />
                  </div>
                </div>
              </search>

              {filteredTeams.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-slate-400">
                  No teams match &ldquo;{teamQuery}&rdquo;. Clear the search to see Canonical Squads
                  and Universe Squads.
                </div>
              ) : (
                <ul role="list" className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {filteredTeams.map((team) => {
                    const isSelected = selectedTeam?.id === team.id;
                    const count = (team.members || []).length;
                    return (
                      <li key={team.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setStepError('');
                            setSelectedTeam(team);
                          }}
                          aria-pressed={isSelected}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all min-h-[52px] ${
                            isSelected
                              ? 'border-cyan-400 bg-cyan-500/15 ring-1 ring-cyan-400/50'
                              : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-sm text-white">{team.name}</span>
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase shrink-0 ${
                                team._sourceBadge === 'My Squad'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : team._sourceBadge === 'Universe Squad'
                                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                  : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              }`}
                            >
                              {team._sourceBadge}
                            </span>
                          </div>
                          {team.purpose && (
                            <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                              {team.purpose}
                            </p>
                          )}
                          <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-400">
                            <span>
                              {count} Operative{count === 1 ? '' : 's'}
                            </span>
                            {team.formationDate && <span>Est. {team.formationDate}</span>}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right Column: Selected Team Characters & Tactical Loadouts */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-xs font-mono uppercase text-cyan-400">
                      SELECTED SQUAD ROSTER
                    </span>
                    <h3 className="text-lg font-bold text-white">
                      {selectedTeam?.name || 'No Squad Selected'}
                    </h3>
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300">
                    {deployedCharacters.length} of {resolvedCharacters.length} Deploying
                  </span>
                </div>

                {loadingRoster ? (
                  <div className="py-12 text-center text-sm font-mono text-cyan-300">
                    Hydrating operative character sheets &amp; Table #1.5 Damage Records...
                  </div>
                ) : resolvedCharacters.length === 0 ? (
                  <div className="p-6 rounded-xl border border-amber-500/30 bg-amber-500/10 text-sm text-amber-200">
                    This team currently has no assigned character members. Add operatives in{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/teams')}
                      className="underline font-bold text-amber-300"
                    >
                      Squads
                    </button>{' '}
                    or select one of the Canonical Squads on the left.
                  </div>
                ) : (
                  <ul role="list" className="space-y-3">
                    {resolvedCharacters.map((char) => {
                      const deployChecked = includedCharIds.includes(char.id);
                      const charLoadout = loadouts[char.id] || inferDefaultLoadout(char);
                      const isCharAiPc = (charLoadout.controlMode ?? char.controlMode) === 'aiPC';
                      const activeDoctrine = charLoadout.aiDoctrine || char.aiDoctrine || 'balanced';
                      const speciesLabel = normalizeSpeciesName(char.raceKey || char.race || 'Human');
                      const checkId = `deploy-${char.id}`;
                      const wepId = `weapon-${char.id}`;
                      const armId = `armor-${char.id}`;
                      const alertId = `alertness-${char.id}`;
                      const docId = `doctrine-${char.id}`;

                      return (
                        <li
                          key={char.id}
                          className={`rounded-xl border p-4 transition-all ${
                            deployChecked
                              ? isCharAiPc
                                ? 'border-fuchsia-500/45 bg-slate-950/85'
                                : 'border-cyan-500/40 bg-slate-950/80'
                              : 'border-slate-800 bg-slate-950/40 opacity-65'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-base font-bold text-white">{char.name}</span>
                                <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                                  {speciesLabel}
                                </span>
                                {isCharAiPc ? (
                                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-fuchsia-950/90 text-fuchsia-300 border border-fuchsia-500/50 inline-flex items-center gap-1">
                                    <Bot className="w-3 h-3 text-fuchsia-400" aria-hidden="true" />
                                    <span>aiPC • {AIPC_DOCTRINE_MAP[activeDoctrine]?.shortLabel || 'Balanced'}</span>
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-950/70 text-cyan-300 border border-cyan-500/30">
                                    PC
                                  </span>
                                )}
                                <span className="text-xs text-slate-400">
                                  {char.occupationName || char.vitals?.occupationName || 'Operative'}
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono text-slate-300">
                                <span>PS {char.attributes?.ps ?? 50}</span>
                                <span>• AG {char.attributes?.ag ?? 50}</span>
                                <span>• CO {char.attributes?.co ?? 50}</span>
                                <span>• PR {char.attributes?.pr ?? 50}</span>
                                <span className="text-cyan-400">
                                  • AIM {char.secondaryStats?.aim ?? 50}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                              {!char.isRecruitedAiPc && (
                                <button
                                  type="button"
                                  aria-pressed={isCharAiPc}
                                  onClick={() =>
                                    updateCharLoadout(
                                      char.id,
                                      'controlMode',
                                      isCharAiPc ? 'pc' : 'aiPC'
                                    )
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 min-h-[38px] cursor-pointer transition ${
                                    isCharAiPc
                                      ? 'border-fuchsia-500/60 bg-fuchsia-950/60 text-fuchsia-200 hover:bg-fuchsia-900/60'
                                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-fuchsia-500/40 hover:text-fuchsia-300'
                                  }`}
                                >
                                  <Bot className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                                  <span>{isCharAiPc ? 'aiPC Mode' : 'Set aiPC'}</span>
                                  <span className="sr-only"> for {char.name}</span>
                                </button>
                              )}
                              {onSelectCharacter && (
                                <button
                                  type="button"
                                  onClick={() => onSelectCharacter(char)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs font-semibold text-slate-200 flex items-center gap-1.5 min-h-[38px]"
                                >
                                  <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>Inspect Sheet</span>
                                </button>
                              )}
                              <div className="flex items-center gap-2">
                                <input
                                  id={checkId}
                                  type="checkbox"
                                  checked={deployChecked}
                                  onChange={() => toggleIncludeChar(char.id)}
                                  className="w-5 h-5 accent-cyan-400 rounded cursor-pointer"
                                />
                                <label
                                  htmlFor={checkId}
                                  className="text-xs font-semibold text-emerald-300 cursor-pointer select-none"
                                >
                                  Deploy
                                </label>
                              </div>
                            </div>
                          </div>

                          {/* Per-Operative Tactical Gear & aiPC Doctrine Controls */}
                          {deployChecked && (
                            <div
                              className={`mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-1 ${
                                isCharAiPc ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3'
                              } gap-2.5`}
                            >
                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={wepId}
                                  className="text-[11px] font-mono uppercase text-slate-400"
                                >
                                  Weapon
                                </label>
                                <select
                                  id={wepId}
                                  value={charLoadout.weaponId}
                                  onChange={(e) =>
                                    updateCharLoadout(char.id, 'weaponId', e.target.value)
                                  }
                                  className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                                >
                                  {Object.values(WEAPONS).map((w) => (
                                    <option key={w.id} value={w.id}>
                                      {w.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={armId}
                                  className="text-[11px] font-mono uppercase text-slate-400"
                                >
                                  Armor
                                </label>
                                <select
                                  id={armId}
                                  value={charLoadout.armorId}
                                  onChange={(e) =>
                                    updateCharLoadout(char.id, 'armorId', e.target.value)
                                  }
                                  className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                                >
                                  {Object.values(ARMORS).map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={alertId}
                                  className="text-[11px] font-mono uppercase text-slate-400"
                                >
                                  Starting Alertness
                                </label>
                                <select
                                  id={alertId}
                                  value={charLoadout.alertness}
                                  onChange={(e) =>
                                    updateCharLoadout(char.id, 'alertness', e.target.value)
                                  }
                                  className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100"
                                >
                                  {Object.entries(ALERTNESS_STATES).map(([key, st]) => (
                                    <option key={key} value={key}>
                                      {st.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {isCharAiPc && (
                                <div className="flex flex-col gap-1">
                                  <label
                                    htmlFor={docId}
                                    className="text-[11px] font-mono uppercase text-fuchsia-300"
                                  >
                                    aiPC Doctrine
                                  </label>
                                  <select
                                    id={docId}
                                    value={activeDoctrine}
                                    onChange={(e) =>
                                      updateCharLoadout(char.id, 'aiDoctrine', e.target.value)
                                    }
                                    className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-fuchsia-500/45 bg-slate-900 text-sm text-fuchsia-100"
                                  >
                                    {effectiveDoctrines.map((doc) => (
                                      <option key={doc.id} value={doc.id}>
                                        {doc.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  Squad operatives carry their exact Table #1.5 segment DP into combat.
                </span>
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="px-5 py-3 min-h-[48px] rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/20"
                >
                  <span>Continue to Step 2: Select Adventure</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 2: SELECT AN ADVENTURE (& SCENARIO)                          */}
      {/* ================================================================= */}
      {step === 2 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-xs uppercase text-cyan-400">
                STEP 2 OF 3 // MODULE SELECTION
              </span>
              <h2
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-xl sm:text-2xl font-bold text-white mt-0.5 flex items-center gap-2 outline-none"
              >
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>2. Select an Adventure</span>
              </h2>
            </div>
            <span className="text-xs font-mono px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300">
              Squad: {selectedTeam?.name} ({deployedCharacters.length} Ops)
            </span>
          </div>

          <fieldset className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <legend className="text-sm font-semibold text-slate-200">
                Choose a Genesis RPG Adventure Module, Zine, or Solo / Co-op Tape
              </legend>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter adventures by format">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'standard', label: 'Standard Modules' },
                  { id: 'mini_zine', label: 'Zines' },
                  { id: 'digital_tape', label: 'Solo / Co-op Tapes' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAdventureFormatFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition ${
                      adventureFormatFilter === tab.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {effectiveAdventures
                .filter((adv) => {
                  const vis = adv.visibility || 'published';
                  if (vis !== 'published' && !user?.email?.toLowerCase().endsWith('@theengine.com') && user?.email?.toLowerCase() !== 'kevindclarke@gmail.com') {
                    return false;
                  }
                  const fmt = adv.format || 'standard';
                  return adventureFormatFilter === 'all' || fmt === adventureFormatFilter;
                })
                .map((adv) => {
                const radioId = `adv-${adv.id}`;
                const checked = selectedAdventureId === adv.id;
                const fmt = adv.format || 'standard';
                const formatBadge =
                  fmt === 'digital_tape'
                    ? { label: 'SOLO / CO-OP TAPE', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' }
                    : fmt === 'mini_zine'
                    ? { label: 'ZINE', cls: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' }
                    : { label: 'CANON MODULE', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' };
                return (
                  <div
                    key={adv.id}
                    className={`rounded-2xl border overflow-hidden transition-all flex flex-col ${
                      checked
                        ? 'border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/50'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="relative">
                      <img
                        src={adv.image}
                        alt={adv.imageAlt}
                        className="w-full h-40 object-cover border-b border-slate-800"
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded border text-[10px] font-mono font-bold tracking-wider backdrop-blur-sm ${formatBadge.cls}`}
                      >
                        {formatBadge.label}
                      </span>
                      {adv.visibility && adv.visibility !== 'published' && (
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded border border-rose-500/50 bg-rose-950/85 text-rose-200 text-[10px] font-mono font-bold uppercase">
                          {adv.visibility}
                        </span>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            id={radioId}
                            type="radio"
                            name="adventureId"
                            value={adv.id}
                            checked={checked}
                            onChange={() => handleSelectAdventure(adv.id)}
                            className="mt-1 w-5 h-5 accent-cyan-400 shrink-0 cursor-pointer"
                          />
                          <label htmlFor={radioId} className="cursor-pointer">
                            <span className="block font-bold text-base text-white">
                              {adv.title}
                            </span>
                            <span className="block text-xs text-cyan-300 font-mono mt-0.5">
                              {adv.subtitle}
                            </span>
                          </label>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{adv.summary}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                        <span>{(adv.scenes || []).length} Scenes</span>
                        {fmt === 'digital_tape' ? (
                          <a
                            href={`/tapes/${adv.tapeSlug || adv.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition"
                          >
                            <span>Play Tape &rarr;</span>
                          </a>
                        ) : (
                          <span>{adv.difficulty}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {/* Dedicated Community Shelf + GM Adventure Studio CTA (#202) */}
          <section
            data-testid="adventure-community-shelf"
            className="rounded-2xl border border-cyan-500/30 bg-slate-950/75 p-4 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400">
                  Community Shelf • Player-Authored Modules &amp; Tapes
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Staff-reviewed adventures created by Genesis GMs. Build your own with BYOK AI drafting in the GM Studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/adventure/studio')}
                data-testid="open-adventure-studio-btn"
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-mono font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Open GM Adventure Studio &rarr;
              </button>
            </div>
            {communityAdventures.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {communityAdventures.map((cAdv) => (
                  <div
                    key={cAdv.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                        <span className="text-cyan-300 uppercase">{cAdv.format || 'standard'}</span>
                        <span className="text-amber-300">By {cAdv.ownerName || 'Community GM'}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1">{cAdv.title}</h4>
                      {cAdv.summary && <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">{cAdv.summary}</p>}
                    </div>
                    {cAdv.format === 'digital_tape' && cAdv.tapeSlug && (
                      <button
                        type="button"
                        onClick={() => navigate(`/tapes/${cAdv.tapeSlug}`)}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono font-bold cursor-pointer"
                      >
                        Launch Community Tape &rarr;
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Conditional Scenario Selector for Sedna Rendezvous */}
          {currentAdventure?.scenarios && (
            <fieldset className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
              <legend className="px-2 text-sm font-bold text-amber-300">
                Select Sedna Rendezvous Scenario Difficulty
              </legend>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {currentAdventure.scenarios.map((sc) => {
                  const scRadioId = `scen-${sc.id}`;
                  const checked = currentScenario?.id === sc.id;
                  return (
                    <div
                      key={sc.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        checked
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          id={scRadioId}
                          type="radio"
                          name="scenarioId"
                          value={sc.id}
                          checked={checked}
                          onChange={() => handleSelectScenario(sc.id)}
                          className="mt-0.5 w-4 h-4 accent-amber-400 shrink-0 cursor-pointer"
                        />
                        <label htmlFor={scRadioId} className="cursor-pointer space-y-1">
                          <span className="block text-sm font-bold text-white">{sc.label}</span>
                          <span className="block text-xs text-slate-300">{sc.summary}</span>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="px-4 py-2.5 min-h-[48px] rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-200 text-sm font-semibold flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to Step 1: Squad</span>
            </button>
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="px-5 py-3 min-h-[48px] rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/20"
            >
              <span>Continue to Step 3: Select Scene</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 3: SELECT A SCENE & LAUNCH                                   */}
      {/* ================================================================= */}
      {step === 3 && currentAdventure && currentScene && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Scene Radio Cards */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
              <div>
                <span className="font-mono text-xs uppercase text-cyan-400">
                  STEP 3 OF 3 // {currentAdventure.title.toUpperCase()}
                </span>
                <h2
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-xl font-bold text-white mt-0.5 flex items-center gap-2 outline-none"
                >
                  <MapPin className="w-5 h-5 text-emerald-400" />
                  <span>3. Select a Scene</span>
                </h2>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                  Available Scenes in {currentAdventure.title}
                </legend>
                {currentAdventure.scenes.map((sc) => {
                  const scId = `scene-${sc.id}`;
                  const checked = currentScene.id === sc.id;
                  return (
                    <div
                      key={sc.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        checked
                          ? 'border-cyan-400 bg-cyan-500/15 ring-1 ring-cyan-400/50'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          id={scId}
                          type="radio"
                          name="sceneId"
                          value={sc.id}
                          checked={checked}
                          onChange={() => handleSelectScene(sc.id)}
                          className="mt-1 w-4 h-4 accent-cyan-400 shrink-0 cursor-pointer"
                        />
                        <label htmlFor={scId} className="flex-1 cursor-pointer">
                          <span className="block font-bold text-sm text-white">{sc.title}</span>
                          <span className="block text-xs text-slate-400 mt-0.5">{sc.location}</span>
                          <span className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono text-cyan-300">
                            <span>Range {sc.rangeM}m</span>
                            <span>• Class {sc.terrainClass}</span>
                            <span>
                              • {sc.inMediaRes ? 'In Media Res (Skip Step 1)' : 'Ambush (Step 1)'}
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </fieldset>

              {/* Combat Complexity Tier Selector */}
              <fieldset className="pt-3 border-t border-slate-800 space-y-2">
                <legend className="text-xs font-mono uppercase text-slate-300">
                  Starting Combat Procedure Tier
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 1, label: 'Proc 1', sub: 'Space Opera' },
                    { id: 2, label: 'Proc 2', sub: 'Tactical' },
                    { id: 3, label: 'Proc 3', sub: 'Hardcore' }
                  ].map((tier) => {
                    const tierInputId = `proc-${tier.id}`;
                    return (
                      <div
                        key={tier.id}
                        className={`p-2 rounded-lg border text-xs ${
                          procedure === tier.id
                            ? 'border-cyan-400 bg-cyan-500/20 text-white'
                            : 'border-slate-800 bg-slate-950/70 text-slate-300'
                        }`}
                      >
                        <input
                          id={tierInputId}
                          type="radio"
                          name="procedureTier"
                          value={tier.id}
                          checked={procedure === tier.id}
                          onChange={() => setProcedure(tier.id)}
                          className="mr-1.5 accent-cyan-400"
                        />
                        <label htmlFor={tierInputId} className="cursor-pointer font-semibold">
                          {tier.label}{' '}
                          <span className="block text-[10px] font-normal text-slate-400">
                            {tier.sub}
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            {/* Right Column: Scene Briefing, Schematics, Roster & Launch */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs uppercase text-amber-400">
                    SCENE TACTICAL BRIEFING
                  </span>
                  <h3 className="text-xl font-bold text-white">{currentScene.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{currentScene.ambient}</p>
                </div>
                <a
                  href={currentAdventure.moduleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs font-semibold text-cyan-300 flex items-center gap-1.5"
                >
                  <span>Open Full Module Text</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <figure className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                <img
                  src={currentScene.schematicImage}
                  alt={currentScene.schematicCaption}
                  className="w-full max-h-64 object-contain bg-slate-950"
                />
                <figcaption className="px-3 py-2 text-xs text-slate-400 border-t border-slate-800">
                  {currentScene.schematicCaption}
                </figcaption>
              </figure>

              {/* Read-Aloud Narration Box */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-amber-300">
                    GM Read-Aloud Scene Intro
                  </span>
                  <button
                    type="button"
                    onClick={copyReadAloud}
                    className="px-2.5 py-1 rounded-lg border border-amber-500/40 text-xs text-amber-200 hover:bg-amber-500/20 flex items-center gap-1"
                  >
                    {copiedId === 'story' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Read-Aloud
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-slate-100 leading-relaxed italic">
                  &ldquo;{currentScene.readAloud}&rdquo;
                </p>
                <p className="text-xs text-cyan-300">
                  <strong>GM Coach:</strong> {currentScene.coachTip}
                </p>
              </div>

              {/* Telemetry & Opposing Matchup */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2">
                  <div className="text-xs font-mono font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    <span>Deploying Squad ({deployedCharacters.length})</span>
                  </div>
                  <ul role="list" className="space-y-1.5 text-xs">
                    {deployedCharacters.map((c) => {
                      const lo = loadouts[c.id] || inferDefaultLoadout(c);
                      return (
                        <li
                          key={c.id}
                          className="flex items-center justify-between gap-2 text-slate-200"
                        >
                          <span className="font-semibold truncate">{c.name}</span>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {WEAPONS[lo.weaponId]?.name}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2">
                  <div className="text-xs font-mono font-bold uppercase text-rose-400 flex items-center gap-1.5">
                    <Swords className="w-4 h-4" />
                    <span>Scene Opposition ({currentScene.hostiles.length})</span>
                  </div>
                  <ul role="list" className="space-y-1.5 text-xs">
                    {currentScene.hostiles.map((h) => (
                      <li
                        key={h.id}
                        className="flex items-center justify-between gap-2 text-slate-200"
                      >
                        <span className="font-semibold truncate">
                          {h.name}{' '}
                          <span className="text-slate-400 font-normal">({h.race})</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {WEAPONS[h.weaponId]?.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300">
                <span>Range: {currentScene.rangeM}m</span>
                <span>• {terrainObj.name}</span>
                <span>
                  • Entry: {currentScene.inMediaRes ? 'Step 2 Initiative' : 'Step 1 Surprise'}
                </span>
              </div>

              {/* Action Bar */}
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="px-4 py-2.5 min-h-[48px] rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-200 text-sm font-semibold flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back to Step 2</span>
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={copyMcpJson}
                    className="px-4 py-2.5 min-h-[48px] rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
                  >
                    {copiedId === 'mcp' ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" /> Copied MCP JSON
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> Copy MCP Encounter JSON
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleLaunchCharacterLife}
                    className="px-4 py-2.5 min-h-[48px] rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-bold text-sm flex items-center gap-2"
                  >
                    <Activity className="w-4 h-4 text-amber-300" />
                    <span>Open in Character Life</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleLaunchCombat}
                    className="px-5 py-3 min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Launch Scene in Combat Wizard</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
