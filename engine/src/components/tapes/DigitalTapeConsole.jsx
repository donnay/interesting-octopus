import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import { useSearchParams, useParams, useNavigate, useLocation } from 'react-router-dom';
import { signInAnonymously } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Disc,
  Volume2,
  VolumeX,
  Sun,
  Monitor,
  Users,
  Copy,
  Check,
  Send,
  KeyRound,
  FileText,
  ArrowLeft,
  Radio,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Share2,
  Dices,
  CreditCard,
  Settings,
  Terminal,
  HeartPulse,
  HelpCircle,
  X,
  Play,
  Square
} from 'lucide-react';
import { auth, db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { trackEvent } from '../../utils/analytics';
import MathAuditPanel, { MathAuditTriggerPill } from '../MathAuditPanel';
import CrewHudPanel from './CrewHudPanel';
import DotMatrixObituaryModal from './DotMatrixObituaryModal';
import TapeFeedbackWidget from './TapeFeedbackWidget';
import CrewPickerModal from './CrewPickerModal';
import { useTapeAudio } from './useTapeAudio';
import { resolveTapeMeta, resolveSceneImage } from './tapeMetadata';

function computeLocalEffectivePct(crew, intent) {
  const actor = crew?.[intent?.actorSlot];
  if (!actor) return 50;
  const base = Number(actor.skills?.[intent.skillKey]) || 50;
  let penalty = 0;
  if (actor.limbs?.torso === 'GRAZED') penalty -= 10;
  else if (actor.limbs?.torso === 'CRIPPLED') penalty -= 30;
  for (const limb of intent.requiredLimbs || []) {
    if (limb === 'torso') continue;
    const st = actor.limbs?.[limb];
    if (st === 'GRAZED') {
      if (actor.slotId === 'eebek' && (limb === 'rArm' || limb === 'lArm') && actor.armInjuryIgnored) {
        continue;
      }
      penalty -= 20;
    } else if (st === 'CRIPPLED') {
      penalty -= 40;
    }
  }
  const mod = Number(intent.situationalMod) || 0;
  return {
    effective: Math.max(5, Math.min(95, base + Math.max(-60, penalty) + mod)),
    limbPenalty: Math.max(-60, penalty)
  };
}

export default function DigitalTapeConsole({
  onOpenGeminiKey,
  initialSessionOverride = null,
  apiBaseUrl = '/api/tape'
}) {
  const { tapeSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [session, setSession] = useState(initialSessionOverride);
  const audio = useTapeAudio(session?.currentAct || 1);
  const [selectedSlot, setSelectedSlot] = useState('krane');
  const [zineMode, setZineMode] = useState(false);
  const [stuntText, setStuntText] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState(searchParams.get('join') || '');
  const [joinInputWarning, setJoinInputWarning] = useState('');
  const [busy, setBusy] = useState(false);
  const [rollingActionLabel, setRollingActionLabel] = useState('');
  const [rollingDigits, setRollingDigits] = useState([0, 0]);
  const [initializing, setInitializing] = useState(!initialSessionOverride);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showBriefing, setShowBriefing] = useState(true);
  const [briefingAutoPulse, setBriefingAutoPulse] = useState(false);
  const [showQuickHelp, setShowQuickHelp] = useState(false);
  const [openMathAudits, setOpenMathAudits] = useState({});
  const [showObituary, setShowObituary] = useState(false);
  const [joinPreview, setJoinPreview] = useState(null);
  const [joinPreviewMethod, setJoinPreviewMethod] = useState('manual_code');
  const [joinPickerError, setJoinPickerError] = useState('');
  const [joiningCrew, setJoiningCrew] = useState(false);
  const [mobileTab, setMobileTab] = useState('deck'); // 'deck' | 'crew' | 'coop' | 'log' | 'settings'
  const [showDeckMenu, setShowDeckMenu] = useState(false);
  const [showSfxHint, setShowSfxHint] = useState(() => {
    try {
      return localStorage.getItem('genesis_tape_sfx_hint_dismissed_v1') !== '1';
    } catch {
      return true;
    }
  });
  const dismissSfxHint = useCallback(() => {
    setShowSfxHint(false);
    try {
      localStorage.setItem('genesis_tape_sfx_hint_dismissed_v1', '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (audio.enabled && showSfxHint) {
      dismissSfxHint();
    }
  }, [audio.enabled, showSfxHint, dismissSfxHint]);
  const [checkoutBanner, setCheckoutBanner] = useState(() => {
    const status = searchParams.get('checkout');
    if (status === 'success') return 'Payment confirmed — flipping cassette to Side B!';
    if (status === 'cancelled') return 'Checkout cancelled — your Act I progress is still saved.';
    if (searchParams.get('unlocked') === '1') return 'Side B unlocked — resuming your mission!';
    return '';
  });
  const [byokKey, setByokKey] = useState(() => {
    try {
      return localStorage.getItem('genesis_gemini_api_key') || '';
    } catch {
      return '';
    }
  });

  const feedScrollRef = useRef(null);
  const hasAutoCollapsedRef = useRef(false);
  const lastSessionIdRef = useRef(initialSessionOverride?.sessionId || null);
  const briefingContentRef = useRef(null);
  const briefingPulseTimerRef = useRef(null);
  const briefingHeaderId = useId();
  const briefingPanelId = useId();
  const deckMenuRef = useRef(null);
  const deckMenuPanelRef = useRef(null);
  const activeTapeId = tapeSlug || 'tape_01_sedna';
  const tapeMeta = resolveTapeMeta(tapeSlug, session);
  const activeSceneImage = resolveSceneImage(tapeMeta, session?.currentNodeId);

  const getBearerToken = useCallback(async () => {
    if (typeof window !== 'undefined' && window.__GENESIS_TAPE_E2E__?.token) {
      return window.__GENESIS_TAPE_E2E__.token;
    }
    let currentUser = auth?.currentUser || user;
    if (!currentUser && auth) {
      const cred = await signInAnonymously(auth);
      currentUser = cred.user;
    }
    if (!currentUser) {
      throw new Error('Unable to establish player session.');
    }
    return currentUser.getIdToken();
  }, [user]);

  const callTapeApi = useCallback(
    async (endpoint, payload) => {
      const token = await getBearerToken();
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      };
      if (byokKey && byokKey.trim().length > 10) {
        headers['X-Genesis-Gemini-Key'] = byokKey.trim();
      }
      const res = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [apiBaseUrl, byokKey, getBearerToken]
  );

  // Sync BYOK key if updated in modal
  useEffect(() => {
    const syncKey = () => {
      try {
        setByokKey(localStorage.getItem('genesis_gemini_api_key') || '');
      } catch {
        // Ignore storage errors
      }
    };
    window.addEventListener('storage', syncKey);
    window.addEventListener('focus', syncKey);
    return () => {
      window.removeEventListener('storage', syncKey);
      window.removeEventListener('focus', syncKey);
    };
  }, []);

  // Bootstrap session (either join via ?join=CODE or start fresh Tape 01)
  useEffect(() => {
    if (initialSessionOverride || authLoading) return;
    let cancelled = false;

    async function bootstrap() {
      setInitializing(true);
      setError('');
      try {
        const resumeSessionId = (searchParams.get('session') || '').trim();
        const joinParam = (searchParams.get('join') || '').trim().toUpperCase();
        if (resumeSessionId && db) {
          // Returning from Stripe Checkout or /unlock page: attach directly to the saved tapeSession
          const snap = await new Promise((resolve) => {
            const unsub = onSnapshot(
              doc(db, 'tapeSessions', resumeSessionId),
              (s) => {
                unsub();
                resolve(s);
              },
              () => {
                unsub();
                resolve(null);
              }
            );
          });
          if (!cancelled && snap?.exists()) {
            setSession(snap.data());
            setInitializing(false);
            return;
          }
        }
        if (
          resumeSessionId &&
          location.state?.session &&
          location.state.session.sessionId === resumeSessionId
        ) {
          if (!cancelled) {
            setSession(location.state.session);
            setInitializing(false);
            return;
          }
        }
        let savedShipCode = '';
        if (!joinParam) {
          try {
            const raw = sessionStorage.getItem('genesis_active_tape_ship');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed && parsed.tapeId === activeTapeId && typeof parsed.shipJoinCode === 'string' && parsed.shipJoinCode.length === 4) {
              savedShipCode = parsed.shipJoinCode.toUpperCase();
            }
          } catch {
            // Ignore storage errors
          }
        }
        const effectiveJoin = joinParam.length === 4 ? joinParam : savedShipCode;
        if (effectiveJoin.length === 4) {
          try {
            const preview = await callTapeApi('/preview', { shipJoinCode: effectiveJoin });
            if (!cancelled && preview) {
              if (preview.existingSlot) {
                const data = await callTapeApi('/join', { shipJoinCode: effectiveJoin, slotId: preview.existingSlot });
                if (!cancelled && data.session) {
                  setSession(data.session);
                  if (data.assignedSlot) setSelectedSlot(data.assignedSlot);
                }
              } else if (joinParam.length === 4) {
                setJoinPreview(preview);
                setJoinPreviewMethod('url_link');
                setJoinPickerError('');
              } else {
                const data = await callTapeApi('/session', { tapeId: activeTapeId, hostSlot: 'krane' });
                if (!cancelled && data.session) {
                  setSession(data.session);
                  setSelectedSlot(data.session.activeTurnSlot || Object.keys(data.session.crew || {})[0] || 'krane');
                }
              }
            }
          } catch (joinErr) {
            if (joinParam.length === 4) {
              throw joinErr;
            }
            const data = await callTapeApi('/session', { tapeId: activeTapeId, hostSlot: 'krane' });
            if (!cancelled && data.session) {
              setSession(data.session);
              setSelectedSlot(data.session.activeTurnSlot || Object.keys(data.session.crew || {})[0] || 'krane');
            }
          }
        } else {
          const data = await callTapeApi('/session', { tapeId: activeTapeId, hostSlot: 'krane' });
          if (!cancelled && data.session) {
            setSession(data.session);
            setSelectedSlot(data.session.activeTurnSlot || Object.keys(data.session.crew || {})[0] || 'krane');
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Unable to boot MOTHER OS tape deck.');
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, activeTapeId]);

  // Persist active ship code per tab so mid-session reloads reconnect cleanly without duplicating slots
  useEffect(() => {
    if (!session?.shipJoinCode) return;
    try {
      sessionStorage.setItem(
        'genesis_active_tape_ship',
        JSON.stringify({ tapeId: activeTapeId, shipJoinCode: session.shipJoinCode })
      );
    } catch {
      // Ignore storage errors
    }
  }, [session?.shipJoinCode, activeTapeId]);

  // Real-time Co-op sync (Firestore onSnapshot in production; SSE stream in isolated Playwright E2E)
  useEffect(() => {
    if (!session?.sessionId || initialSessionOverride) return undefined;
    const applyLiveSession = (live) => {
      setSession(live);
      if (['VICTORY', 'SURVIVED', 'LOST'].includes(live.status)) {
        setShowObituary(true);
      }
    };

    if (typeof window !== 'undefined' && window.__GENESIS_TAPE_E2E__?.sseStream) {
      const es = new EventSource(`${apiBaseUrl}/stream/${encodeURIComponent(session.sessionId)}`);
      es.onmessage = (evt) => {
        try {
          const live = JSON.parse(evt.data);
          if (live && live.sessionId === session.sessionId) {
            applyLiveSession(live);
          }
        } catch {
          // Ignore malformed SSE frames
        }
      };
      return () => es.close();
    }

    if (!db) return undefined;
    const unsub = onSnapshot(
      doc(db, 'tapeSessions', session.sessionId),
      (snap) => {
        if (snap.exists()) {
          applyLiveSession(snap.data());
        }
      },
      () => {
        // Ignore transient permission errors during anonymous->google auth upgrade
      }
    );
    return () => unsub();
  }, [session?.sessionId, initialSessionOverride, searchParams, apiBaseUrl]);

  // Dismiss grouped Deck Settings menu on Escape or outside click
  useEffect(() => {
    if (!showDeckMenu) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowDeckMenu(false);
    };
    const handlePointerDown = (e) => {
      const inTrigger = deckMenuRef.current && deckMenuRef.current.contains(e.target);
      const inPanel = deckMenuPanelRef.current && deckMenuPanelRef.current.contains(e.target);
      if (!inTrigger && !inPanel) {
        setShowDeckMenu(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [showDeckMenu]);

  // Animate spinning 1:100sd LED dice digits while a turn is resolving
  useEffect(() => {
    if (!busy) return undefined;
    const id = setInterval(() => {
      setRollingDigits([Math.floor(Math.random() * 10), Math.floor(Math.random() * 10)]);
    }, 65);
    return () => clearInterval(id);
  }, [busy]);

  // Reset one-shot auto-collapse when switching to a different ship/session
  useEffect(() => {
    const nextSessionId = session?.sessionId || null;
    if (lastSessionIdRef.current && nextSessionId && lastSessionIdRef.current !== nextSessionId) {
      hasAutoCollapsedRef.current = false;
      setShowBriefing(true);
      setBriefingAutoPulse(false);
      audio.stopBriefing?.();
      if (briefingPulseTimerRef.current) {
        clearTimeout(briefingPulseTimerRef.current);
        briefingPulseTimerRef.current = null;
      }
    }
    if (nextSessionId) {
      lastSessionIdRef.current = nextSessionId;
    }
  }, [session?.sessionId]);

  // Synchronize inert attribute on collapsed briefing so hidden links/buttons cannot trap focus
  useEffect(() => {
    const el = briefingContentRef.current;
    if (!el) return;
    if (showBriefing) {
      el.removeAttribute('inert');
    } else {
      el.setAttribute('inert', '');
    }
  }, [showBriefing, initializing]);

  // Clear pending header pulse timer on unmount
  useEffect(() => {
    return () => {
      if (briefingPulseTimerRef.current) {
        clearTimeout(briefingPulseTimerRef.current);
      }
    };
  }, []);

  // Scroll only the inner MOTHER OS readout container so mobile viewport stays stable during briefing collapse
  useEffect(() => {
    const container = feedScrollRef.current;
    if (!container || (!busy && (session?.recentHistory?.length || 0) === 0)) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: prefersReducedMotion ? 'auto' : 'smooth'
      });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, [session?.recentHistory?.length, session?.turnNumber, busy]);

  const collapseBriefingOnFirstAction = () => {
    if (hasAutoCollapsedRef.current) return;
    hasAutoCollapsedRef.current = true;
    if (showBriefing) {
      setShowBriefing(false);
      setBriefingAutoPulse(true);
      if (briefingPulseTimerRef.current) {
        clearTimeout(briefingPulseTimerRef.current);
      }
      briefingPulseTimerRef.current = setTimeout(() => {
        setBriefingAutoPulse(false);
        briefingPulseTimerRef.current = null;
      }, 900);
    }
  };

  const handleToggleBriefing = () => {
    if (briefingPulseTimerRef.current) {
      clearTimeout(briefingPulseTimerRef.current);
      briefingPulseTimerRef.current = null;
    }
    setBriefingAutoPulse(false);
    setShowBriefing((prev) => !prev);
  };

  const fireTurn1EventIfNeeded = (actionSource) => {
    if (!session || (session.turnCount || 0) > 0) return;
    trackEvent('tape_turn_1', {
      engine_module: 'tapes',
      tape_id: session.tapeId || tapeMeta.tapeId,
      action_source: actionSource,
      is_coop: (session.memberUids?.length || 1) > 1
    });
  };

  const handlePlayBriefingClick = () => {
    if (audio.briefingState !== 'playing') {
      trackEvent('tape_audio_play', {
        engine_module: 'tapes',
        tape_id: session?.tapeId || tapeMeta.tapeId,
        mode: tapeMeta.briefingAudioUrl ? 'elevenlabs' : 'synth'
      });
    }
    audio.playBriefing(tapeMeta.briefingAudioUrl, tapeMeta.openingNarrationText);
  };

  const handleActionButton = async (intent, actionSource = 'command_deck') => {
    if (!session || busy) return;
    fireTurn1EventIfNeeded(actionSource);
    collapseBriefingOnFirstAction();
    setBusy(true);
    setRollingActionLabel(intent?.label || 'Executing tactical action...');
    setError('');
    audio.playCue('ROLL');
    try {
      const data = await callTapeApi('/turn', {
        sessionId: session.sessionId,
        input: { type: 'BUTTON', intent }
      });
      if (data.session) setSession(data.session);
      const latestTurn = data.session?.recentHistory?.[data.session.recentHistory.length - 1];
      if (data.status === 'TRIGGER_CASSETTE_FLIP_PAYWALL') {
        audio.playCue('FLIP');
      } else if (data.status === 'LOST' || (data.session?.oxygenRemaining ?? 24) <= 6) {
        audio.playCue('KLAXON');
        if (['VICTORY', 'SURVIVED', 'LOST'].includes(data.status)) setShowObituary(true);
      } else if (latestTurn?.outcome === 'CRIT_TRIUMPH') {
        audio.playCue('CRIT');
      } else if (data.ambientCue) {
        audio.playCue(data.ambientCue);
      }
      if (['VICTORY', 'SURVIVED', 'LOST'].includes(data.status)) {
        setShowObituary(true);
      }
    } catch (err) {
      setError(err?.message || 'Turn execution failed.');
    } finally {
      setBusy(false);
      setRollingActionLabel('');
    }
  };

  const handleFreeformSubmit = async (e) => {
    e.preventDefault();
    const trimmed = stuntText.trim();
    if (!session || !trimmed || busy) return;
    fireTurn1EventIfNeeded('custom_stunt');
    collapseBriefingOnFirstAction();
    setBusy(true);
    setRollingActionLabel(trimmed);
    setError('');
    setStuntText('');
    audio.playCue('ROLL');
    try {
      const data = await callTapeApi('/turn', {
        sessionId: session.sessionId,
        input: { type: 'FREEFORM', text: trimmed, actorSlot: selectedSlot }
      });
      if (data.session) setSession(data.session);
      const latestTurn = data.session?.recentHistory?.[data.session.recentHistory.length - 1];
      if (data.status === 'TRIGGER_CASSETTE_FLIP_PAYWALL') {
        audio.playCue('FLIP');
      } else if (data.status === 'LOST' || (data.session?.oxygenRemaining ?? 24) <= 6) {
        audio.playCue('KLAXON');
        if (['VICTORY', 'SURVIVED', 'LOST'].includes(data.status)) setShowObituary(true);
      } else if (latestTurn?.outcome === 'CRIT_TRIUMPH') {
        audio.playCue('CRIT');
      } else if (data.ambientCue) {
        audio.playCue(data.ambientCue);
      }
      if (['VICTORY', 'SURVIVED', 'LOST'].includes(data.status)) {
        setShowObituary(true);
      }
    } catch (err) {
      setError(err?.message || 'Freeform stunt execution failed.');
    } finally {
      setBusy(false);
      setRollingActionLabel('');
    }
  };

  const handleJoinCodeChange = (rawVal) => {
    const trimmed = String(rawVal || '').trim();
    if (/^https?:\/\//i.test(trimmed) || /[/.:?]/.test(trimmed)) {
      setJoinInputWarning('URLs are not accepted — type only the 4-letter ship code (e.g. ICRS).');
      return;
    }
    setJoinInputWarning('');
    const cleaned = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    setJoinCodeInput(cleaned);
  };

  const handleJoinCodeSubmit = async (e) => {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length !== 4 || busy) return;
    setBusy(true);
    setError('');
    setJoinInputWarning('');
    setJoinPickerError('');
    try {
      const preview = await callTapeApi('/preview', { shipJoinCode: code });
      if (preview) {
        setJoinPreview(preview);
        setJoinPreviewMethod('manual_code');
      }
    } catch (err) {
      setError(err?.message || `Unable to locate ship ${code}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCrewPick = async (slotId, customDisplayName) => {
    if (!joinPreview?.shipJoinCode || joiningCrew) return;
    const code = joinPreview.shipJoinCode;
    setJoiningCrew(true);
    setJoinPickerError('');
    try {
      const data = await callTapeApi('/join', {
        shipJoinCode: code,
        slotId,
        displayName: customDisplayName || user?.displayName || undefined
      });
      if (data.session) {
        setSession(data.session);
        if (data.assignedSlot) setSelectedSlot(data.assignedSlot);
        setJoinPreview(null);
        setMobileTab('deck');
        setSearchParams({ join: code });
        trackEvent('tape_coop_join', {
          engine_module: 'tapes',
          tape_id: data.session.tapeId || activeTapeId,
          method: joinPreviewMethod,
          assigned_slot: data.assignedSlot || 'observer'
        });
      }
    } catch (err) {
      setJoinPickerError(err?.message || `Unable to board ship ${code} as ${slotId}.`);
      // Refresh roster preview in case another player just claimed that slot
      try {
        const refreshed = await callTapeApi('/preview', { shipJoinCode: code });
        if (refreshed) setJoinPreview(refreshed);
      } catch {
        // Keep current preview
      }
    } finally {
      setJoiningCrew(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!session?.shipJoinCode) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(session.shipJoinCode);
        setCopiedCode(true);
        trackEvent('tape_coop_share', {
          engine_module: 'tapes',
          tape_id: session.tapeId || activeTapeId,
          method: 'copy_code'
        });
        setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleShareInviteLink = async () => {
    if (!session?.shipJoinCode) return;
    const url = `${window.location.origin}/tapes/${tapeMeta.slug}?join=${session.shipJoinCode}`;
    try {
      if (navigator?.share) {
        await navigator.share({
          title: `Genesis RPG ${tapeMeta.shortLabel} — Board Ship ${session.shipJoinCode}`,
          text: `Join my 1988 hard sci-fi Co-op crew on ${tapeMeta.shortLabel}: ${tapeMeta.title} (Ship Code: ${session.shipJoinCode}):`,
          url
        });
        trackEvent('tape_coop_share', {
          engine_module: 'tapes',
          tape_id: session.tapeId || activeTapeId,
          method: 'native_share_link'
        });
        return;
      }
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        trackEvent('tape_coop_share', {
          engine_module: 'tapes',
          tape_id: session.tapeId || activeTapeId,
          method: 'copy_link'
        });
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {
      // Ignore cancelled share sheet or clipboard errors
    }
  };

  const navigateToUnlock = useCallback(
    (source = 'command_deck') => {
      const params = new URLSearchParams();
      if (session?.sessionId) params.set('session', session.sessionId);
      if (source) params.set('source', source);
      const query = params.toString();
      navigate(`/tapes/${tapeMeta.slug}/unlock${query ? `?${query}` : ''}`, {
        state: { session }
      });
    },
    [navigate, session, tapeMeta.slug]
  );

  const handleOpenBillingPortal = async () => {
    setError('');
    try {
      const token = await getBearerToken();
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          returnOrigin: window.location.origin,
          tapeSlug: tapeMeta.slug
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No billing profile found yet.');
      }
      window.location.assign(data.url);
    } catch (err) {
      setError(err?.message || 'Unable to open Stripe Billing Portal.');
    }
  };

  const isAnonymous = !user || user.isAnonymous;
  const o2Pct = session ? Math.round((session.oxygenRemaining / Math.max(1, session.maxOxygenTicks)) * 100) : 100;
  const hasCrewTrauma = Object.values(session?.crew || {}).some((member) =>
    Object.values(member?.limbs || {}).some((st) => st === 'GRAZED' || st === 'CRIPPLED')
  );
  const shellClass = zineMode
    ? 'bg-stone-200 text-stone-900'
    : 'bg-[#070b14] text-amber-100';

  const renderDeckSettingsItems = (onItemDone) => (
    <div className="space-y-1">
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setZineMode((z) => !z);
          onItemDone?.();
        }}
        data-testid="theme-toggle-btn"
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
          zineMode
            ? 'hover:bg-stone-200 text-stone-900'
            : 'hover:bg-slate-800 text-amber-100'
        }`}
      >
        <span className="flex items-center gap-2">
          {zineMode ? <Monitor className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
          {zineMode ? 'CRT AMBER' : 'ZINE INK'}
        </span>
        <span className={`text-[10px] ${zineMode ? 'text-stone-500' : 'text-slate-400'}`}>DISPLAY</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          audio.toggleAudio();
        }}
        data-testid="sfx-toggle-btn"
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
          zineMode
            ? 'hover:bg-stone-200 text-stone-900'
            : 'hover:bg-slate-800 text-amber-100'
        }`}
      >
        <span className="flex items-center gap-2">
          {audio.enabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
          Audio SFX
        </span>
        <span className={`text-[10px] font-bold ${audio.enabled ? 'text-emerald-400' : 'text-slate-400'}`}>
          {audio.enabled ? 'ON' : 'OFF'}
        </span>
      </button>

      {onOpenGeminiKey && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setShowDeckMenu(false);
            onOpenGeminiKey();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
            zineMode
              ? 'hover:bg-stone-200 text-stone-900'
              : 'hover:bg-slate-800 text-amber-100'
          }`}
          title="Optional BYOK Gemini API key for unlimited playtesting"
        >
          <span className="flex items-center gap-2">
            <KeyRound className={`w-3.5 h-3.5 ${byokKey ? 'text-purple-400' : 'text-slate-400'}`} aria-hidden="true" />
            Gemini API Key
          </span>
          <span className={`text-[10px] font-bold ${byokKey ? 'text-purple-400' : 'text-slate-400'}`}>
            {byokKey ? 'BYOK ON' : 'BYOK'}
          </span>
        </button>
      )}

      {!isAnonymous && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setShowDeckMenu(false);
            handleOpenBillingPortal();
          }}
          data-testid="billing-portal-btn"
          title="Manage Stripe subscription or invoices"
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
            zineMode
              ? 'hover:bg-stone-200 text-stone-900'
              : 'hover:bg-slate-800 text-amber-100'
          }`}
        >
          <span className="flex items-center gap-2">
            <CreditCard className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            Billing &amp; Plan
          </span>
          <span className={`text-[10px] ${zineMode ? 'text-stone-500' : 'text-slate-400'}`}>STRIPE</span>
        </button>
      )}
    </div>
  );

  return (
    <div className={`min-h-screen flex flex-col font-mono ${shellClass}`} data-testid="digital-tape-console">
      {/* 1. TOP CASSETTE DECK BAR */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2 flex items-center justify-between gap-2 ${
          zineMode
            ? 'bg-stone-100 border-stone-400 text-stone-900'
            : 'bg-slate-950/95 border-amber-500/30 text-amber-200 backdrop-blur'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <a
            href="/tapes"
            aria-label="Back to Digital Tapes"
            data-testid="back-to-tapes-link"
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-1 rounded border shrink-0 ${
              zineMode
                ? 'border-stone-400 text-stone-800 hover:bg-stone-200'
                : 'border-slate-700 text-slate-300 hover:text-amber-200 hover:border-amber-500/40'
            }`}
          >
            <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>TAPES</span>
          </a>

          <div className="flex items-center gap-1.5 min-w-0">
            <Disc className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0 hidden xs:block sm:block" aria-hidden="true" />
            <span className="font-bold text-[11px] sm:text-xs tracking-wider truncate">
              <span className="sm:hidden">
                {tapeMeta.code} • {(session?.currentAct || 1) >= 2 ? `B${session.currentAct}` : 'A1'}
              </span>
              <span className="hidden sm:inline">
                {tapeMeta.code} [{(session?.currentAct || 1) >= 2 ? `SIDE B • ACT ${session.currentAct}` : 'SIDE A • ACT 1'}]
              </span>
            </span>
          </div>

          {session && (
            <div
              data-testid="o2-meter"
              className="flex items-center gap-1.5 text-[10px] ml-auto lg:ml-2 shrink-0"
              title={`Ship Oxygen Remaining: ${session.oxygenRemaining} of ${session.maxOxygenTicks} ticks`}
            >
              <span className={`font-bold ${o2Pct <= 25 ? 'text-red-400' : 'text-cyan-400'}`}>
                O<sub>2</sub>: {session.oxygenRemaining}/{session.maxOxygenTicks}
              </span>
              <div className="w-10 sm:w-20 h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div
                  className={`h-full transition-all ${o2Pct <= 25 ? 'bg-red-500' : o2Pct <= 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ width: `${o2Pct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Desktop Grouped Controls (mobile uses the fixed bottom action bar) */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {session?.shipJoinCode && (
            <div
              className={`inline-flex items-center rounded border overflow-hidden ${
                zineMode ? 'bg-white border-stone-400' : 'bg-cyan-950/40 border-cyan-500/40'
              }`}
            >
              <button
                type="button"
                onClick={handleCopyInvite}
                title="Copy 4-letter Co-op ship code"
                data-testid="ship-join-code"
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  zineMode
                    ? 'text-stone-900 hover:bg-stone-200'
                    : 'text-cyan-300 hover:bg-cyan-900/50'
                }`}
              >
                <Users className="w-3 h-3" aria-hidden="true" />
                CO-OP: {session.shipJoinCode}
                {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
              <span className={`w-px h-4 ${zineMode ? 'bg-stone-300' : 'bg-cyan-500/30'}`} aria-hidden="true" />
              <button
                type="button"
                onClick={handleShareInviteLink}
                title="Share or copy direct Co-op invite link"
                data-testid="coop-share-link-btn"
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  zineMode
                    ? 'text-stone-800 hover:bg-stone-200'
                    : 'text-cyan-200 hover:bg-cyan-900/50'
                }`}
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
                <span>{copiedLink ? 'COPIED' : 'SHARE'}</span>
              </button>
            </div>
          )}

          {session && (
            <button
              type="button"
              onClick={() => setShowObituary(true)}
              data-testid="open-obituary-btn"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                zineMode
                  ? 'bg-amber-200 border-stone-500 text-stone-900'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <FileText className="w-3 h-3" aria-hidden="true" />
              LOG / SHARE
            </button>
          )}

          <div className="relative flex items-center gap-1.5" ref={deckMenuRef}>
            {session && showSfxHint && !audio.enabled && (
              <div
                role="status"
                data-testid="sfx-settings-hint"
                className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded border text-[10px] font-bold tracking-wide shadow-lg ${
                  zineMode
                    ? 'bg-amber-200 border-stone-500 text-stone-950'
                    : 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    dismissSfxHint();
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setMobileTab('settings');
                    } else {
                      setShowDeckMenu(true);
                    }
                  }}
                  className="cursor-pointer hover:underline whitespace-nowrap"
                >
                  Enable SFX in Settings for full effect &gt;&gt;
                </button>
                <button
                  type="button"
                  onClick={dismissSfxHint}
                  aria-label="Dismiss SFX hint"
                  className="p-0.5 rounded hover:bg-amber-500/25 cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (showSfxHint) dismissSfxHint();
                if (mobileTab === 'settings') setMobileTab('deck');
                setShowDeckMenu((open) => !open);
              }}
              aria-expanded={showDeckMenu}
              aria-haspopup="menu"
              data-testid="deck-menu-btn"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                showDeckMenu
                  ? zineMode
                    ? 'bg-stone-900 text-stone-100 border-stone-900'
                    : 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : zineMode
                    ? 'bg-white border-stone-400 text-stone-800 hover:bg-stone-200'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-500/40'
              }`}
            >
              <Settings className="w-3 h-3" aria-hidden="true" />
              <span>SETTINGS</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN TWO-COLUMN CRT CONSOLE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4 pb-24 lg:pb-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT (62% / 7 cols): TELEMETRY & MOTHER STORY FEED + COMMAND DECK */}
        <section
          className={`${mobileTab === 'deck' ? 'flex' : 'hidden'} lg:flex lg:col-span-7 xl:col-span-8 flex-col gap-3 min-h-[70vh]`}
        >
          {initializing ? (
            <div className="flex-1 rounded-xl border border-amber-500/30 bg-slate-950/80 p-8 flex flex-col items-center justify-center gap-3 text-center">
              <Radio className="w-8 h-8 text-amber-400 animate-pulse" />
              <div className="text-xs font-bold tracking-widest text-amber-300">
                BOOTING {tapeMeta.directorName} OS v3.88 // INSERTING {tapeMeta.code}...
              </div>
              <p className="text-[11px] text-slate-400">
                Calibrating deterministic 1:100sd &amp; 1:10sd relays via theEngine...
              </p>
            </div>
          ) : (
            <>
              {/* Collapsible Mission Briefing & How-to-Play Context Card */}
              <div
                className={`rounded-xl border overflow-hidden transition-colors duration-300 motion-reduce:transition-none ${
                  zineMode
                    ? 'bg-amber-50 border-stone-400 text-stone-900'
                    : 'bg-slate-950/90 border-cyan-500/35 text-slate-200'
                } ${briefingAutoPulse ? 'briefing-collapse-pulse' : ''}`}
                data-testid="mission-briefing-card"
                data-collapsed={showBriefing ? 'false' : 'true'}
                data-auto-pulse={briefingAutoPulse ? 'true' : 'false'}
              >
                <button
                  id={briefingHeaderId}
                  type="button"
                  onClick={handleToggleBriefing}
                  aria-expanded={showBriefing}
                  aria-controls={briefingPanelId}
                  data-testid="mission-briefing-toggle"
                  className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left text-[11px] font-bold tracking-wide cursor-pointer transition-colors duration-300 motion-reduce:transition-none ${
                    briefingAutoPulse
                      ? zineMode
                        ? 'bg-amber-200/80 text-stone-950'
                        : 'bg-amber-500/20 text-amber-200'
                      : zineMode
                        ? 'bg-stone-200/80 text-stone-900'
                        : 'bg-cyan-950/35 text-cyan-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Mission Briefing: {tapeMeta.title}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {!showBriefing && (
                      <span
                        data-testid="briefing-collapsed-hint"
                        className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                          briefingAutoPulse
                            ? zineMode
                              ? 'border-amber-600 bg-amber-100 text-stone-900'
                              : 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                            : zineMode
                              ? 'border-stone-400 bg-white/70 text-stone-700'
                              : 'border-cyan-500/35 bg-cyan-950/60 text-cyan-200'
                        }`}
                      >
                        Show
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
                        showBriefing ? 'rotate-180' : 'rotate-0'
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                <div
                  id={briefingPanelId}
                  ref={briefingContentRef}
                  aria-hidden={!showBriefing}
                  data-testid="mission-briefing-body"
                  data-collapsed={showBriefing ? 'false' : 'true'}
                  className="briefing-collapse-body"
                >
                  <div className="briefing-collapse-inner">
                    <div className="p-3.5 space-y-2.5 text-xs leading-relaxed">
                    {tapeMeta.briefingKey === 'tape-01' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          YEAR 2436 // FOUR LIGHT-WEEKS PAST{' '}
                          <a
                            href="/centia/star-systems/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-dotted hover:text-cyan-300"
                          >
                            BETA AQUILA
                          </a>
                          :
                        </strong>{' '}
                        You command a 4-specialist{' '}
                        <a
                          href="/centia/politics/#poly-solar-foundation"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-dotted text-cyan-400 hover:text-cyan-300"
                        >
                          Poly Solar Foundation
                        </a>{' '}
                        crew aboard the{' '}
                        <a
                          href="/centia/technology/starships/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-dotted text-cyan-400 hover:text-cyan-300"
                        >
                          Eclipse-class cruiser
                        </a>{' '}
                        <a
                          href="/regulum/adventures/sednarendezvous/#e_s_icarus"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-dotted text-amber-300 hover:text-amber-200 italic"
                        >
                          E.S. Icarus
                        </a>{' '}
                        (
                        <a href="/centia/races/krane/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Krane</a>{' '}
                        Breacher,{' '}
                        <a href="/centia/races/eebek/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Eebek</a>{' '}
                        4-Armed Engineer,{' '}
                        <a href="/centia/races/fenbin/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Fenbin</a>{' '}
                        Exo-Scout, and{' '}
                        <a href="/centia/races/human/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Human</a>{' '}
                        Pilot/Medic). Milmoth Sector Command just transmitted a Flash Override: survey ship{' '}
                        <em>E.S. Racine</em> and escort <em>L.C.M.S. Condor</em> are 14 days overdue. Find out
                        what happened—and bring your crew home alive.
                      </p>
                    ) : tapeMeta.briefingKey === 'tape-02' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          ORBITAL HEIST //{' '}
                          <a href="/regulum/adventures/andromedianrose/" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted hover:text-cyan-300">
                            M.V. GOLDEN BOREALIS
                          </a>
                          :
                        </strong>{' '}
                        Aboard the spinning luxury star-liner above a violet ringed gas giant, your 4-specialist heist crew (
                        <a href="/centia/races/fenbin/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Fenbin</a>{' '}
                        Xeno-Botanist,{' '}
                        <a href="/centia/races/lowkaa/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Low Kaa</a>{' '}
                        Trade Broker,{' '}
                        <a href="/centia/races/vjespere/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Vjesperé</a>{' '} and{' '}
                        <a href="/centia/races/faborian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Faborian</a>{' '}
                        Bodyguard) holds a 40,000-Dit Milmoth Syndicate contract. Swap Lot #01—the carnivorous{' '}
                        <em>Andromedian Rose</em>—in the Zero-G Arboretum Vault before the midnight gavel without cracking its glass seal.
                      </p>
                    ) : tapeMeta.briefingKey === 'tape-03' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          SUB-ZERO EXTRACTION //{' '}
                          <a href="/regulum/adventures/zines/cold-signal-at-danderon-5/" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted hover:text-cyan-300">
                            OUTPOST DANDERON 5
                          </a>
                          :
                        </strong>{' '}
                        Dropped into a <code>-40°C</code> sulfur-snow gale along the Kossenajar Crevasse, your 4-specialist rescue squad (
                        <a href="/centia/races/krane/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Krane</a>{' '}
                        Heavy Anchor,{' '}
                        <a href="/centia/races/vjespere/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Vjesperé</a>{' '}
                        Cryo-Medic,{' '}
                        <a href="/centia/races/mahendoshi/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Mahendoshi</a>{' '}
                        Tunnel Specialist, and{' '}
                        <a href="/centia/races/tanaian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Tanaian</a>{' '}
                        Archive Observer) must recover the Gulrus Crater seismic telemetry core before Faborian claim-jumpers and a bypassed geothermal regulator flood the cavern.
                      </p>
                    ) : tapeMeta.briefingKey === 'tape-04' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          ZERO-G BELT RUSH //{' '}
                          <a href="/regulum/adventures/zines/claim-jump-at-milmoth/" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted hover:text-cyan-300">
                            M.V. KIRKWOOD &amp; ASTEROID &ldquo;9-MIL&rdquo;
                          </a>
                          :
                        </strong>{' '}
                        In the Milmoth accretion disk, your 4-specialist mining crew (
                        <a href="/centia/races/aracnian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Aracnian</a>{' '}
                        Outrigger Boss,{' '}
                        <a href="/centia/races/faborian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Faborian</a>{' '}
                        Claim Guard,{' '}
                        <a href="/centia/races/sooacoli/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Sooaacoli</a>{' '}
                        Plasma Cutter, and{' '}
                        <a href="/centia/races/human/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Human</a>{' '}
                        Drive Tech) has 90 minutes to harvest 0.5% Courant ore before the claim line, fend off a rival syndicate cutter, and stop a drive-core implosion.
                      </p>
                    ) : tapeMeta.briefingKey === 'tape-05' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          PRE-DAWN NOIR STING //{' '}
                          <a href="/regulum/adventures/zines/red-moons-of-carakuss/" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted hover:text-cyan-300">
                            CARAKUSS (C25-1)
                          </a>
                          :
                        </strong>{' '}
                        Under three luminous red moons and an <code>8°C</code> pre-dawn chill, your 4-operative CCOP/CSEPS sting team (
                        <a href="/centia/races/eebek/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Eebek</a>{' '}
                        ULF Profiler,{' '}
                        <a href="/centia/races/lowkaa/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Low Kaa</a>{' '}
                        Informant,{' '}
                        <a href="/centia/races/fenbin/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Fenbin</a>{' '}
                        Wiretapper, and{' '}
                        <a href="/centia/races/aracnian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Aracnian</a>{' '}
                        UV Tracker) has 90 minutes to bust a Chock Pirate &ldquo;Slash&rdquo; ring and stop an armed courier skiff on Pad 9.
                      </p>
                    ) : tapeMeta.briefingKey === 'tape-07' ? (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          COASTAL OUTPOST SIEGE //{' '}
                          <a href="/regulum/adventures/zines/siege-at-berland-sea/" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted hover:text-cyan-300">
                            TALEMEED &amp; BERLAND SEA
                          </a>
                          :
                        </strong>{' '}
                        At Hour 672 on the emptied 334-person coastal outpost, your 4-specialist frontier garrison (
                        <a href="/centia/races/human/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Human</a>{' '}
                        Garrison Guard,{' '}
                        <a href="/centia/races/vjespere/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Vjesperé</a>{' '}
                        Hydro-Scout,{' '}
                        <a href="/centia/races/aracnian/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Aracnian</a>{' '}
                        Tracker, and{' '}
                        <a href="/centia/races/krane/" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-dotted text-cyan-400 hover:text-cyan-300">Krane</a>{' '}
                        Droid Mechanic) must hold the seawall against 4.5-meter Throw predators and rescue 14 civilians aboard the disabled ferry <em>Berland Queen</em>.
                      </p>
                    ) : (
                      <p>
                        <strong className={zineMode ? 'text-stone-950' : 'text-amber-300'}>
                          {tapeMeta.headerLine}
                        </strong>{' '}
                        {session?.log?.[0]?.narration ||
                          `Command your 4-specialist Poly Solar Foundation crew on ${tapeMeta.title}. Watch your O₂ survival clock and use each species' canonical biology and skills to survive.`}
                      </p>
                    )}
                    <div
                      className={`rounded-lg border overflow-hidden ${
                        zineMode ? 'border-stone-300 bg-stone-100/70' : 'border-slate-800 bg-slate-900/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setShowQuickHelp((prev) => !prev)}
                        aria-expanded={showQuickHelp}
                        data-testid="quick-help-toggle"
                        className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          zineMode
                            ? 'text-stone-700 hover:bg-stone-200/70'
                            : 'text-amber-300/90 hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          HOW TO PLAY — QUICK RULES (1–3)
                        </span>
                        {showQuickHelp ? (
                          <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>

                      {showQuickHelp && (
                        <div
                          className="p-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]"
                          data-testid="quick-help-content"
                        >
                          <div
                            className={`p-2 rounded border ${
                              zineMode ? 'bg-white border-stone-300' : 'bg-slate-900/80 border-slate-800'
                            }`}
                          >
                            <div className="font-bold text-amber-400">1. ZERO-FUDGE 1:100sd</div>
                            <p className="mt-0.5 opacity-90">
                              Click a tactical action below or type any custom 1988 stunt. Roll ≤ skill % to
                              succeed; doubles under skill = Critical Triumph.
                            </p>
                          </div>
                          <div
                            className={`p-2 rounded border ${
                              zineMode ? 'bg-white border-stone-300' : 'bg-slate-900/80 border-slate-800'
                            }`}
                          >
                            <div className="font-bold text-cyan-400">2. LIMB TRAUMA &amp; O<sub>2</sub></div>
                            <p className="mt-0.5 opacity-90">
                              No hit-point pools: failures trigger 1:10sd body-segment hits (-20% Grazed,
                              2nd hit = Crippled) and burn your ship&apos;s O<sub>2</sub> clock.
                            </p>
                          </div>
                          <div
                            className={`p-2 rounded border ${
                              zineMode ? 'bg-white border-stone-300' : 'bg-slate-900/80 border-slate-800'
                            }`}
                          >
                            <div className="font-bold text-emerald-400">3. SOLO OR 4-PLAYER CO-OP</div>
                            <p className="mt-0.5 opacity-90">
                              Play solo commanding all 4 specialists, or share your 4-letter{' '}
                              <strong>CO-OP</strong> code so up to 3 friends can board live.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Story & Deterministic Roll Feed — Primary CRT Readout Monitor */}
              <div
                data-testid="mother-readout-screen"
                className={`relative flex-1 flex flex-col rounded-xl border-2 overflow-hidden ${
                  zineMode
                    ? 'bg-white border-stone-700 shadow-md'
                    : 'bg-[#03060c] border-amber-400/60 shadow-[0_0_28px_rgba(251,191,36,0.14),inset_0_0_36px_rgba(0,0,0,0.75)]'
                }`}
              >
                {/* Monitor Bezel Header */}
                <div
                  className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-widest shrink-0 ${
                    zineMode
                      ? 'bg-stone-800 text-amber-200 border-stone-700'
                      : 'bg-amber-500/10 text-amber-300 border-amber-400/35'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        busy
                          ? 'bg-amber-400 animate-ping'
                          : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">MOTHER OS v3.88 // LIVE READOUT</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[9px] shrink-0 ${
                      zineMode
                        ? 'bg-stone-900 border-stone-600 text-amber-300'
                        : 'bg-slate-950/80 border-amber-400/40 text-amber-200'
                    }`}
                  >
                    TURN {session?.turnNumber || 0} • {busy ? 'RECEIVING' : 'LIVE'}
                  </span>
                </div>

                {/* Subtle CRT Scanlines Overlay (CRT Amber mode only) */}
                {!zineMode && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.04]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(0deg, transparent 0px, transparent 2px, rgba(251, 191, 36, 0.85) 3px)'
                    }}
                  />
                )}

                {/* Active Scene Artwork + Opt-In Briefing Narration Bar */}
                {activeSceneImage && (
                  <div
                    data-testid="scene-art-banner"
                    className={`relative w-full h-36 sm:h-48 lg:h-52 overflow-hidden border-b shrink-0 ${
                      zineMode ? 'border-stone-400 bg-stone-200' : 'border-amber-400/30 bg-slate-950'
                    }`}
                  >
                    <img
                      key={activeSceneImage.url}
                      src={activeSceneImage.url}
                      alt={activeSceneImage.alt}
                      className={`w-full h-full object-cover transition-opacity duration-500 ${
                        zineMode ? 'grayscale contrast-125 opacity-90' : 'opacity-90'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 ${
                        zineMode
                          ? 'bg-gradient-to-t from-stone-900/80 via-stone-900/20 to-transparent'
                          : 'bg-gradient-to-t from-[#03060c] via-[#03060c]/25 to-transparent'
                      }`}
                    />
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2">
                      <span
                        data-testid="scene-art-caption"
                        className="text-[10px] font-bold uppercase tracking-widest text-amber-200 drop-shadow truncate"
                      >
                        {activeSceneImage.caption}
                      </span>
                      {(tapeMeta.briefingAudioUrl || tapeMeta.openingNarrationText) && (
                        <button
                          type="button"
                          onClick={handlePlayBriefingClick}
                          aria-pressed={audio.briefingState === 'playing'}
                          data-testid="play-briefing-btn"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-colors ${
                            audio.briefingState === 'playing'
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-950/85 hover:bg-amber-500/25 text-amber-200 border-amber-400/50 backdrop-blur'
                          }`}
                        >
                          {audio.briefingState === 'playing' ? (
                            <>
                              <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                              <span>Stop Briefing</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                              <span>Play Briefing</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div
                  ref={feedScrollRef}
                  data-testid="mother-readout-scroll"
                  className="relative flex-1 p-3.5 sm:p-4 overflow-y-auto space-y-3.5 max-h-[60vh]"
                >
                  {(session?.recentHistory || []).map((entry, idx, arr) => {
                    const isLatest = idx === arr.length - 1;
                    const entryKey = `${entry.turn}-${idx}`;
                    const isAuditOpen = Boolean(openMathAudits[entryKey]);
                    return (
                      <article
                        key={entryKey}
                        className={`rounded-lg border p-3 space-y-2 ${
                          isLatest ? 'border-l-4 border-l-amber-400' : ''
                        } ${
                          entry.outcome === 'FAIL'
                            ? zineMode
                              ? 'bg-red-50 border-red-300'
                              : 'bg-red-950/25 border-red-500/35'
                            : entry.outcome === 'CRIT_TRIUMPH'
                              ? zineMode
                                ? 'bg-emerald-50 border-emerald-400'
                                : 'bg-emerald-950/30 border-emerald-500/45'
                              : zineMode
                                ? 'bg-stone-50 border-stone-300'
                                : isLatest
                                  ? 'bg-slate-900/90 border-amber-500/30'
                                  : 'bg-slate-900/55 border-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[10px]">
                          <span className="font-bold text-amber-400">
                            TURN {entry.turn} • {entry.actorLabel} — {entry.actionLabel}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                entry.outcome === 'FAIL'
                                  ? 'bg-red-500/20 text-red-300'
                                  : entry.outcome === 'PASS' || entry.outcome === 'CRIT_TRIUMPH'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {entry.telemetrySummary}
                            </span>
                            {entry.mathAudit && (
                              <MathAuditTriggerPill
                                open={isAuditOpen}
                                onClick={() =>
                                  setOpenMathAudits((prev) => ({
                                    ...prev,
                                    [entryKey]: !prev[entryKey]
                                  }))
                                }
                              />
                            )}
                          </div>
                        </div>

                        {entry.mathAudit && (
                          <MathAuditPanel mathAudit={entry.mathAudit} open={isAuditOpen} bodyOnly compact />
                        )}

                        <p className={`text-xs sm:text-sm leading-relaxed whitespace-pre-line ${zineMode ? 'text-stone-900' : 'text-amber-50'}`}>
                          {entry.motherNarration}
                        </p>
                      </article>
                    );
                  })}

                {busy && (
                  <div
                    className={`rounded-lg border p-3.5 space-y-2.5 animate-pulse ${
                      zineMode
                        ? 'bg-amber-50 border-stone-500 text-stone-900'
                        : 'bg-amber-500/10 border-amber-400/50 text-amber-200'
                    }`}
                    role="status"
                    aria-live="polite"
                    data-testid="dice-rolling-indicator"
                  >
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                        <Dices className="w-4 h-4 text-amber-400 animate-spin" aria-hidden="true" />
                        <span>
                          ROLLING 1:100sd VIA <span className="normal-case">theEngine</span> • MOTHER TRANSMITTING...
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded border text-sm font-black ${
                            zineMode
                              ? 'bg-stone-900 text-amber-300 border-stone-700'
                              : 'bg-slate-950 text-amber-300 border-amber-400/60 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                          }`}
                        >
                          {rollingDigits[0]}
                        </span>
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded border text-sm font-black ${
                            zineMode
                              ? 'bg-stone-900 text-cyan-300 border-stone-700'
                              : 'bg-slate-950 text-cyan-300 border-cyan-400/60 shadow-[0_0_8px_rgba(34,211,238,0.35)]'
                          }`}
                        >
                          {rollingDigits[1]}
                        </span>
                      </div>
                    </div>
                    {rollingActionLabel && (
                      <div className={`text-[11px] truncate ${zineMode ? 'text-stone-700' : 'text-amber-100/80'}`}>
                        &gt; {rollingActionLabel}
                      </div>
                    )}
                  </div>
                )}
                </div>
              </div>

              {checkoutBanner && (
                <div className="p-2.5 rounded-lg border border-emerald-500/50 bg-emerald-950/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
                  <span>{checkoutBanner}</span>
                  <button
                    type="button"
                    onClick={() => setCheckoutBanner('')}
                    className="text-emerald-400 hover:text-white text-[10px] cursor-pointer"
                  >
                    DISMISS
                  </button>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-lg border border-red-500/50 bg-red-950/40 text-xs text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Command Deck: 3 Tactical Buttons + Freeform Stunt Input */}
              <div
                className={`rounded-xl border p-3.5 space-y-3 ${
                  zineMode ? 'bg-stone-100 border-stone-400' : 'bg-slate-950 border-amber-500/30'
                }`}
              >
                {session?.status === 'PAYWALL_SIDE_A' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => navigateToUnlock('command_deck')}
                      data-testid="flip-cassette-unlock-btn"
                      className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-widest cursor-pointer"
                    >
                      ▶ FLIP CASSETTE TO SIDE B — VIEW PLANS &amp; UNLOCK
                    </button>
                    <TapeFeedbackWidget
                      tapeId={session.tapeId || tapeMeta.tapeId}
                      sessionId={session.sessionId || ''}
                      placement="side_a_console"
                      zineMode={zineMode}
                      compact
                      showZineLink
                      apiBaseUrl={apiBaseUrl}
                    />
                  </div>
                ) : ['VICTORY', 'SURVIVED', 'LOST'].includes(session?.status) ? (
                  <button
                    type="button"
                    onClick={() => setShowObituary(true)}
                    className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-widest cursor-pointer"
                  >
                    OPEN 1988 DOT-MATRIX MISSION LOG &amp; SOCIAL SHARE CARD
                  </button>
                ) : (
                  <>
                    <p
                      className={`text-[11px] font-semibold ${
                        zineMode ? 'text-stone-700' : 'text-amber-200/80'
                      }`}
                    >
                      Select one of the simple actions below, or type a Custom Action
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(session?.suggestedActions || []).map((action) => {
                        const { effective, limbPenalty } = computeLocalEffectivePct(session?.crew, action);
                        return (
                          <button
                            key={action.id || action.label}
                            type="button"
                            disabled={busy}
                            onClick={() => handleActionButton(action)}
                            data-testid={`tactical-btn-${action.id}`}
                            className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer disabled:opacity-50 ${
                              zineMode
                                ? 'bg-white border-stone-400 hover:bg-stone-900 hover:text-white'
                                : 'bg-slate-900/90 border-amber-500/35 hover:border-amber-400 hover:bg-amber-500/10 text-amber-100'
                            }`}
                          >
                            <div className="text-[11px] font-bold leading-snug">{action.label}</div>
                            <div className="mt-1.5 flex items-center justify-between text-[10px]">
                              <span className="uppercase text-cyan-400">{action.skillKey}</span>
                              <span className={`font-bold ${limbPenalty < 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {effective}%{limbPenalty < 0 ? ` (${limbPenalty}%)` : ''}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={handleFreeformSubmit} className="flex items-center gap-2">
                      <div className="relative flex-1 flex items-center">
                        <span
                          aria-hidden="true"
                          data-testid="custom-action-prompt-cursor"
                          className={`pointer-events-none absolute left-3 text-sm font-black select-none ${
                            !stuntText && !busy ? 'crt-prompt-blink' : ''
                          } ${zineMode ? 'text-stone-900' : 'text-amber-400'}`}
                        >
                          &gt;
                        </span>
                        <input
                          type="text"
                          value={stuntText}
                          onChange={(e) => setStuntText(e.target.value)}
                          disabled={busy}
                          placeholder={`Custom action as ${selectedSlot.toUpperCase()} ...`}
                          className={`w-full pl-7 pr-3 py-2 rounded-lg border text-xs focus:outline-none ${
                            zineMode
                              ? 'bg-white border-stone-400 text-stone-900 placeholder:text-stone-500'
                              : 'bg-slate-900 border-slate-700 text-amber-100 placeholder:text-slate-500 focus:border-amber-400'
                          }`}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy || !stuntText.trim()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        {busy ? 'ROLLING...' : 'EXECUTE'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </>
          )}
        </section>

        {/* RIGHT (38% / 5 cols): CREW HUD, 6-ZONE WIREFRAME, & CO-OP JOIN */}
        <aside
          className={`${mobileTab === 'crew' || mobileTab === 'coop' ? 'block' : 'hidden'} lg:block lg:col-span-5 xl:col-span-4 space-y-3`}
        >
          <div className={mobileTab === 'crew' ? 'block' : 'hidden lg:block'}>
            <CrewHudPanel
              crew={session?.crew}
              selectedSlot={selectedSlot}
              onSelectSlot={setSelectedSlot}
              currentUid={user?.uid || auth?.currentUser?.uid}
              zineMode={zineMode}
            />
          </div>

          {/* Drop-In Co-op Panel (Share Code/Link on Mobile + Join Friend's Ship) */}
          <div className={`${mobileTab === 'coop' ? 'block' : 'hidden lg:block'} space-y-3`}>
            {session?.shipJoinCode && (
              <div
                className={`lg:hidden rounded-xl border p-3.5 space-y-2.5 ${
                  zineMode ? 'bg-stone-100 border-stone-400' : 'bg-slate-950/90 border-cyan-500/35'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Invite Friends to Your Ship
                </div>
                <p className={`text-[11px] ${zineMode ? 'text-stone-600' : 'text-slate-400'}`}>
                  Up to 3 friends can drop in live to command your remaining specialists.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      zineMode
                        ? 'bg-white border-stone-400 text-stone-900'
                        : 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    CODE: {session.shipJoinCode}
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleShareInviteLink}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      zineMode
                        ? 'bg-stone-900 border-stone-900 text-stone-100'
                        : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    }`}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'LINK COPIED' : 'SHARE LINK'}</span>
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={handleJoinCodeSubmit}
              className={`rounded-xl border p-3 space-y-2 ${
                zineMode ? 'bg-stone-100 border-stone-400' : 'bg-slate-950/90 border-slate-800'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Drop-In Co-op (Join Friend&apos;s Ship)
              </div>
              <p className={`text-[10px] ${zineMode ? 'text-stone-600' : 'text-slate-400'}`}>
                Type the 4-letter ship code (e.g. ICRS). Do not paste a URL.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => handleJoinCodeChange(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData?.getData('text') || '';
                    if (/^https?:\/\//i.test(pasted.trim()) || /[/.:?]/.test(pasted.trim())) {
                      e.preventDefault();
                      setJoinInputWarning('URLs are not accepted — type only the 4-letter ship code (e.g. ICRS).');
                    }
                  }}
                  placeholder="4-LETTER CODE"
                  aria-label="4-letter Co-op ship code"
                  data-testid="coop-join-input"
                  className={`w-36 px-2.5 py-1.5 rounded border text-xs uppercase tracking-widest ${
                    zineMode ? 'bg-white border-stone-400 text-stone-900' : 'bg-slate-900 border-slate-700 text-amber-200'
                  }`}
                />
                <button
                  type="submit"
                  disabled={busy || joinCodeInput.trim().length !== 4}
                  className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] cursor-pointer disabled:opacity-40"
                >
                  BOARD SHIP
                </button>
              </div>
              {joinInputWarning && (
                <p className="text-[10px] text-amber-400" role="alert" data-testid="coop-join-warning">
                  {joinInputWarning}
                </p>
              )}
            </form>
          </div>
        </aside>

        {/* MOBILE FULL-SCREEN MISSION LOG & SHARE TAB */}
        {mobileTab === 'log' && session && (
          <section className="lg:hidden">
            <DotMatrixObituaryModal open inline session={session} zineMode={zineMode} />
          </section>
        )}

        {/* MOBILE FULL-SCREEN SETTINGS TAB */}
        {mobileTab === 'settings' && (
          <section className="lg:hidden space-y-3" data-testid="mobile-settings-view">
            <div
              className={`rounded-xl border overflow-hidden ${
                zineMode
                  ? 'bg-stone-100 border-stone-400 text-stone-900'
                  : 'bg-slate-950 border-amber-500/40 text-amber-100'
              }`}
            >
              <div
                className={`px-4 py-3 border-b flex items-center gap-2 ${
                  zineMode
                    ? 'bg-stone-200 border-stone-400 text-stone-900'
                    : 'bg-slate-900 border-slate-800 text-amber-300'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h2 className="text-xs font-bold uppercase tracking-widest">Deck Settings</h2>
              </div>
              <div className="p-2" role="menu" aria-label="Mobile deck settings">
                {renderDeckSettingsItems()}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* DESKTOP DECK SETTINGS DROPDOWN */}
      {showDeckMenu && (
        <div
          ref={deckMenuPanelRef}
          role="menu"
          aria-label="Deck settings"
          data-testid="deck-menu-panel"
          className={`hidden lg:block fixed top-12 right-3 w-60 rounded-xl border p-2 shadow-2xl z-50 ${
            zineMode
              ? 'bg-stone-100 border-stone-400 text-stone-900'
              : 'bg-slate-950 border-amber-500/40 text-amber-100'
          }`}
        >
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/60 mb-1">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${zineMode ? 'text-stone-600' : 'text-amber-300'}`}>
              Deck Settings
            </span>
            <button
              type="button"
              onClick={() => setShowDeckMenu(false)}
              aria-label="Close deck settings"
              className="p-1 rounded hover:bg-slate-800/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {renderDeckSettingsItems()}
        </div>
      )}

      {/* MOBILE TURN-1 ABOVE-THE-FOLD QUICK ACTION BAR (disappears after Turn 1) */}
      {session &&
        mobileTab === 'deck' &&
        (session.turnCount || 0) === 0 &&
        !['PAYWALL_SIDE_A', 'VICTORY', 'SURVIVED', 'LOST'].includes(session.status) &&
        (session.suggestedActions || []).length > 0 && (
          <div
            data-testid="mobile-turn1-quick-bar"
            className={`lg:hidden fixed left-0 right-0 bottom-[52px] z-30 border-t px-3 py-2 shadow-2xl ${
              zineMode
                ? 'bg-amber-100/95 border-stone-500 text-stone-950 backdrop-blur'
                : 'bg-slate-950/95 border-amber-400/60 text-amber-100 backdrop-blur'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400 motion-safe:animate-pulse" aria-hidden="true" />
                Take Your First Action &rarr;
              </span>
              {(tapeMeta.briefingAudioUrl || tapeMeta.openingNarrationText) && (
                <button
                  type="button"
                  onClick={handlePlayBriefingClick}
                  data-testid="turn1-bar-audio-btn"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase cursor-pointer ${
                    audio.briefingState === 'playing'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : zineMode
                        ? 'bg-white border-stone-400 text-stone-800'
                        : 'bg-slate-900 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {audio.briefingState === 'playing' ? (
                    <>
                      <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                      <span>Stop Audio</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                      <span>Briefing Audio</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {(session.suggestedActions || []).slice(0, 3).map((action) => (
                <button
                  key={`q1-${action.id || action.label}`}
                  type="button"
                  disabled={busy}
                  onClick={() => handleActionButton(action, 'quick_bar')}
                  data-testid={`quick-turn1-btn-${action.id}`}
                  className={`shrink-0 max-w-[210px] px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-bold truncate cursor-pointer disabled:opacity-50 ${
                    zineMode
                      ? 'bg-white border-stone-500 text-stone-950 active:bg-amber-200'
                      : 'bg-amber-500/15 border-amber-400/55 text-amber-100 active:bg-amber-500/30'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}

      {/* MOBILE BOTTOM ACTION BAR */}
      <nav
        data-testid="tape-mobile-nav"
        aria-label="Mobile tape deck navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md print:hidden ${
          zineMode
            ? 'bg-stone-100/95 border-stone-400 text-stone-700'
            : 'bg-[#0a0e1a]/95 border-slate-800 text-slate-400'
        }`}
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => {
              setMobileTab('deck');
              setShowDeckMenu(false);
            }}
            aria-current={mobileTab === 'deck' && !showDeckMenu ? 'page' : undefined}
            data-testid="mobile-nav-deck"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors ${
              mobileTab === 'deck' && !showDeckMenu
                ? zineMode
                  ? 'text-stone-950 font-bold'
                  : 'text-amber-400'
                : zineMode
                  ? 'text-stone-600 hover:text-stone-900'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-5 h-5" aria-hidden="true" />
            <span>Deck</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('crew');
              setShowDeckMenu(false);
            }}
            aria-current={mobileTab === 'crew' && !showDeckMenu ? 'page' : undefined}
            data-testid="mobile-nav-crew"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors ${
              mobileTab === 'crew' && !showDeckMenu
                ? zineMode
                  ? 'text-stone-950 font-bold'
                  : 'text-cyan-400'
                : zineMode
                  ? 'text-stone-600 hover:text-stone-900'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="relative">
              <HeartPulse className="w-5 h-5" aria-hidden="true" />
              {hasCrewTrauma && (
                <span
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-[#0a0e1a]"
                  aria-label="Crew has active limb trauma"
                />
              )}
            </span>
            <span>Crew</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('coop');
              setShowDeckMenu(false);
            }}
            aria-current={mobileTab === 'coop' && !showDeckMenu ? 'page' : undefined}
            data-testid="mobile-nav-coop"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors ${
              mobileTab === 'coop' && !showDeckMenu
                ? zineMode
                  ? 'text-stone-950 font-bold'
                  : 'text-cyan-400'
                : zineMode
                  ? 'text-stone-600 hover:text-stone-900'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-5 h-5" aria-hidden="true" />
            <span>Co-op</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('log');
              setShowDeckMenu(false);
            }}
            aria-current={mobileTab === 'log' && !showDeckMenu ? 'page' : undefined}
            disabled={!session}
            data-testid="mobile-nav-log"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors disabled:opacity-40 ${
              mobileTab === 'log' && !showDeckMenu
                ? zineMode
                  ? 'text-stone-950 font-bold'
                  : 'text-amber-400'
                : zineMode
                  ? 'text-stone-600 hover:text-stone-900'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-5 h-5" aria-hidden="true" />
            <span>Log</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('settings');
              setShowDeckMenu(false);
            }}
            aria-current={mobileTab === 'settings' ? 'page' : undefined}
            data-testid="mobile-nav-settings"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide bg-transparent border-0 cursor-pointer transition-colors ${
              mobileTab === 'settings'
                ? zineMode
                  ? 'text-stone-950 font-bold'
                  : 'text-amber-400'
                : zineMode
                  ? 'text-stone-600 hover:text-stone-900'
                  : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </nav>

      <DotMatrixObituaryModal
        open={showObituary}
        session={session}
        onClose={() => setShowObituary(false)}
      />

      <CrewPickerModal
        open={Boolean(joinPreview)}
        preview={joinPreview}
        defaultDisplayName={user?.displayName || ''}
        joining={joiningCrew}
        error={joinPickerError}
        zineMode={zineMode}
        onConfirm={handleConfirmCrewPick}
        onClose={
          session
            ? () => {
                setJoinPreview(null);
                setJoinPickerError('');
              }
            : async () => {
                setJoinPreview(null);
                setJoinPickerError('');
                setSearchParams({});
                try {
                  const data = await callTapeApi('/session', { tapeId: activeTapeId, hostSlot: 'krane' });
                  if (data.session) {
                    setSession(data.session);
                    setSelectedSlot(data.session.activeTurnSlot || Object.keys(data.session.crew || {})[0] || 'krane');
                  }
                } catch (err) {
                  setError(err?.message || 'Unable to boot MOTHER OS tape deck.');
                }
              }
        }
      />
    </div>
  );
}
