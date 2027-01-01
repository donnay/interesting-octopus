import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Disc,
  Sparkles,
  ArrowLeft,
  CreditCard,
  Tag,
  Lock,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  LogOut,
  RefreshCw
} from 'lucide-react';
import { auth, db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { trackEvent } from '../../utils/analytics';
import AuthForm from '../AuthForm';
import TapeFeedbackWidget from './TapeFeedbackWidget';
import { resolveTapeMeta, TAPE_METADATA_MAP } from './tapeMetadata';
import { lazyWithRetry } from '../../utils/errorRecovery';

const EmbeddedCheckoutPanel = lazyWithRetry(() => import('./EmbeddedCheckoutPanel'));

const PLAN_LABELS = {
  tape_01: 'Single Tape — $5.99 USD one-time',
  tape_02: 'Single Tape 02 — $5.99 USD one-time',
  uplink_monthly: 'Poly Solar Uplink — $11.99/mo USD',
  uplink_annual: 'Poly Solar Uplink Annual — $99/yr USD'
};

const PLAN_PRICES_USD = {
  tape_01: 5.99,
  tape_02: 5.99,
  uplink_monthly: 11.99,
  uplink_annual: 99.0
};

const PENDING_CHECKOUT_STORAGE_KEY = 'genesis_pending_stripe_checkout';

const VALID_FUNNEL_SOURCES = new Set([
  'command_deck',
  'shelf_header',
  'shelf_card',
  'plans',
  'direct'
]);

const UNLOCK_POLL_DELAYS_MS = [0, 1500, 3500, 6000];

export default function SideFlipUnlockPage({
  isPlansRoute = false,
  apiBaseUrl = '/api/tape',
  stripeApiBaseUrl = '/api/stripe'
}) {
  const { tapeSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading, logout } = useAuth();

  const isRegistered = Boolean(user && !user.isAnonymous);
  const sessionId = (searchParams.get('session') || location.state?.session?.sessionId || '').trim();
  const sourceParam = (searchParams.get('source') || (isPlansRoute ? 'plans' : 'direct')).trim();
  const isCheckoutCancelled = searchParams.get('checkout') === 'cancelled';
  const checkoutSessionIdParam = (searchParams.get('checkout_session_id') || '').trim();
  const isCheckoutSuccess = searchParams.get('checkout') === 'success' || Boolean(checkoutSessionIdParam);

  const [session, setSession] = useState(() => location.state?.session || null);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [checkingEntitlement, setCheckingEntitlement] = useState(false);
  const [autoUnlockedInfo, setAutoUnlockedInfo] = useState(null);
  const [unlockingPlan, setUnlockingPlan] = useState('');
  const [activeCheckout, setActiveCheckout] = useState(null);
  const [paymentConfirmed, setPaymentConfirmed] = useState(() => isCheckoutSuccess);
  const [confirmedEntitlement, setConfirmedEntitlement] = useState(null);
  const [confirmWaitExpired, setConfirmWaitExpired] = useState(false);
  const [confirmRetryNonce, setConfirmRetryNonce] = useState(0);
  const [error, setError] = useState('');

  const viewTrackedRef = useRef(false);
  const cancelTrackedRef = useRef(false);
  const checkedEntitlementUidRef = useRef('');
  const step2Ref = useRef(null);
  const redirectingAfterPaymentRef = useRef(false);

  const tapeMeta = resolveTapeMeta(isPlansRoute ? 'tape-01' : tapeSlug, session);
  const teaserMeta = isPlansRoute ? TAPE_METADATA_MAP['tape-02'] : tapeMeta;
  const resolvedTapeId = session?.tapeId || tapeMeta.tapeId || 'tape_01_sedna';
  const isTape02Route = !isPlansRoute && tapeMeta.slug === 'tape-02';
  const singleTapePlan = isTape02Route ? 'tape_02' : 'tape_01';
  const singleTapeLabel = isTape02Route ? 'Tape 02' : 'Tape 01';
  const singleTapeTestId = isTape02Route ? 'checkout-tape-02-btn' : 'checkout-tape-01-btn';
  const normalizedSource = VALID_FUNNEL_SOURCES.has(sourceParam.toLowerCase())
    ? sourceParam.toLowerCase()
    : 'direct';

  const getIdToken = useCallback(async () => {
    if (typeof window !== 'undefined' && window.__GENESIS_TAPE_E2E__?.token) {
      return window.__GENESIS_TAPE_E2E__.token;
    }
    const currentUser = auth?.currentUser || user;
    if (!currentUser || typeof currentUser.getIdToken !== 'function') {
      throw new Error('Please sign in with Google or Email before continuing.');
    }
    return currentUser.getIdToken();
  }, [user]);

  // Hydrate saved session context when navigated directly via ?session=<id>
  useEffect(() => {
    if (!sessionId || session?.sessionId === sessionId || !db) return undefined;
    let cancelled = false;
    const unsub = onSnapshot(
      doc(db, 'tapeSessions', sessionId),
      (snap) => {
        if (!cancelled && snap.exists()) {
          setSession(snap.data());
        }
      },
      () => {
        // Ignore transient permission errors before anonymous->registered session handoff
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [sessionId, session?.sessionId]);

  // Fire zero-PII paywall view event + deduplicated server-side funnel beacon once auth state settles
  useEffect(() => {
    if (authLoading || viewTrackedRef.current) return;
    viewTrackedRef.current = true;
    const authState = !user ? 'guest' : user.isAnonymous ? 'anonymous' : 'signed_in';
    trackEvent('tape_paywall_view', {
      engine_module: 'tapes_unlock',
      tape_id: resolvedTapeId,
      auth_state: authState,
      has_session: Boolean(sessionId),
      source: sourceParam
    });

    const dedupeKey = `genesis_paywall_view_${resolvedTapeId}_${normalizedSource}`;
    let alreadyCounted = false;
    try {
      alreadyCounted = window.sessionStorage.getItem(dedupeKey) === '1';
      if (!alreadyCounted) window.sessionStorage.setItem(dedupeKey, '1');
    } catch {
      // Ignore storage errors
    }
    if (!alreadyCounted && !isCheckoutSuccess && !isCheckoutCancelled) {
      fetch(`${apiBaseUrl}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'paywall_view',
          tapeId: resolvedTapeId,
          source: normalizedSource
        })
      }).catch(() => {});
    }
  }, [authLoading, user, resolvedTapeId, sessionId, sourceParam, normalizedSource, apiBaseUrl, isCheckoutSuccess, isCheckoutCancelled]);

  // Fire zero-PII cancel return event once if Stripe returned checkout=cancelled
  useEffect(() => {
    if (!isCheckoutCancelled || cancelTrackedRef.current) return;
    cancelTrackedRef.current = true;
    trackEvent('tape_checkout_cancel', {
      engine_module: 'tapes_unlock',
      tape_id: resolvedTapeId,
      has_session: Boolean(sessionId)
    });
  }, [isCheckoutCancelled, resolvedTapeId, sessionId]);

  const emitPurchaseEventOnce = useCallback(
    ({ plan, checkoutSessionId, tapeId }) => {
      const normalizedPlan = plan || 'uplink_monthly';
      const txId = checkoutSessionId || `stripe_${normalizedPlan}_${tapeId || resolvedTapeId}`;
      const dedupeKey = `genesis_ga4_purchase_${txId}`;
      try {
        if (window.sessionStorage.getItem(dedupeKey) === '1') return;
        window.sessionStorage.setItem(dedupeKey, '1');
      } catch {
        // Proceed if sessionStorage is unavailable
      }
      const value = PLAN_PRICES_USD[normalizedPlan] ?? 5.99;
      trackEvent('purchase', {
        engine_module: 'tapes_unlock',
        transaction_id: txId,
        value,
        currency: 'USD',
        plan: normalizedPlan,
        tape_id: tapeId || resolvedTapeId,
        items: [
          {
            item_id: normalizedPlan,
            item_name: PLAN_LABELS[normalizedPlan] || normalizedPlan,
            item_category: 'digital_tapes',
            price: value,
            quantity: 1
          }
        ]
      });
    },
    [resolvedTapeId]
  );

  // Fire deduplicated GA4 purchase event when returning from Hosted Stripe Checkout (?checkout=success)
  useEffect(() => {
    if (!isCheckoutSuccess) return;
    let pending = null;
    try {
      const raw = window.sessionStorage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
      if (raw) {
        pending = JSON.parse(raw);
        window.sessionStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    if (pending || checkoutSessionIdParam) {
      emitPurchaseEventOnce({
        plan: pending?.plan || (isTape02Route ? 'tape_02' : 'uplink_monthly'),
        checkoutSessionId: checkoutSessionIdParam || pending?.checkoutSessionId || '',
        tapeId: pending?.tapeId || resolvedTapeId
      });
    }
  }, [isCheckoutSuccess, checkoutSessionIdParam, isTape02Route, resolvedTapeId, emitPurchaseEventOnce]);

  // Return helper for Side A / Tape Console
  const returnToTapeConsole = useCallback(
    (extraParams = {}) => {
      const params = new URLSearchParams();
      if (sessionId) params.set('session', sessionId);
      for (const [k, v] of Object.entries(extraParams)) {
        if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
      }
      const query = params.toString();
      navigate(`/tapes/${tapeMeta.slug}${query ? `?${query}` : ''}`, {
        state: { session, returnedFromUnlock: true }
      });
    },
    [navigate, session, sessionId, tapeMeta.slug]
  );

  // Automatic entitlement / staff bypass check once registered user is signed in with a session
  useEffect(() => {
    if (
      isPlansRoute ||
      !isRegistered ||
      !user?.uid ||
      !sessionId ||
      isCheckoutCancelled ||
      paymentConfirmed ||
      isSwitchingAccount
    ) {
      return undefined;
    }
    if (checkedEntitlementUidRef.current === `${user.uid}:${sessionId}`) {
      return undefined;
    }
    checkedEntitlementUidRef.current = `${user.uid}:${sessionId}`;

    let cancelled = false;
    let redirectTimer = null;

    async function checkExistingAccess() {
      setCheckingEntitlement(true);
      setError('');
      try {
        const token = await getIdToken();
        const res = await fetch(`${apiBaseUrl}/unlock`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ sessionId })
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.unlocked) {
            setAutoUnlockedInfo({ tier: data.tier || 'entitled', session: data.session || session });
            trackEvent('tape_paywall_existing_unlock', {
              engine_module: 'tapes_unlock',
              tape_id: resolvedTapeId,
              tier: data.tier || 'entitled'
            });
            redirectTimer = setTimeout(() => {
              if (!cancelled) {
                navigate(`/tapes/${tapeMeta.slug}?session=${encodeURIComponent(sessionId)}&unlocked=1`, {
                  state: { session: data.session || session, returnedFromUnlock: true }
                });
              }
            }, 1200);
          }
        }
        // 402 simply means no entitlement yet — fall through silently to Step 2 plans
      } catch {
        // Non-fatal: fall through to Step 2 plans so player can proceed to Checkout
      } finally {
        if (!cancelled) setCheckingEntitlement(false);
      }
    }

    checkExistingAccess();
    return () => {
      cancelled = true;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [
    apiBaseUrl,
    getIdToken,
    isCheckoutCancelled,
    isPlansRoute,
    isRegistered,
    isSwitchingAccount,
    navigate,
    paymentConfirmed,
    resolvedTapeId,
    session,
    sessionId,
    tapeMeta.slug,
    user?.uid
  ]);

  // Listen for webhook fulfillment & fall back to POST /api/tape/unlock after Embedded Checkout completes
  useEffect(() => {
    if (!paymentConfirmed) return undefined;
    let cancelled = false;
    const timers = [];

    const navigateToSideB = (nextSession) => {
      if (cancelled || redirectingAfterPaymentRef.current || !sessionId || isPlansRoute) return;
      redirectingAfterPaymentRef.current = true;
      const targetUrl = `/tapes/${tapeMeta.slug}?session=${encodeURIComponent(sessionId)}&unlocked=1`;
      navigate(targetUrl, {
        state: { session: nextSession || session, returnedFromUnlock: true }
      });
    };

    const unsubs = [];
    if (db && sessionId && !isPlansRoute) {
      unsubs.push(
        onSnapshot(
          doc(db, 'tapeSessions', sessionId),
          (snap) => {
            if (cancelled || !snap.exists()) return;
            const data = snap.data();
            setSession(data);
            if (data?.isUnlockedSideB) {
              navigateToSideB(data);
            }
          },
          () => {}
        )
      );
    }

    if (db && user?.uid) {
      unsubs.push(
        onSnapshot(
          doc(db, 'tapeEntitlements', user.uid),
          (snap) => {
            if (cancelled || !snap.exists()) return;
            const data = snap.data();
            if (data?.active) {
              setConfirmedEntitlement(data);
              if (sessionId && !isPlansRoute) {
                if (data.allTapesUnlocked || data.unlockedTapes?.includes(resolvedTapeId)) {
                  // Trigger unlock handoff to flip PAYWALL_SIDE_A session if webhook is still updating session doc
                  getIdToken()
                    .then((token) =>
                      fetch(`${apiBaseUrl}/unlock`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({ sessionId })
                      })
                    )
                    .then(async (res) => {
                      if (!cancelled && res.ok) {
                        const unlockData = await res.json().catch(() => ({}));
                        if (unlockData?.unlocked) {
                          navigateToSideB(unlockData.session || session);
                        }
                      }
                    })
                    .catch(() => {});
                }
              }
            }
          },
          () => {}
        )
      );
    }

    if (sessionId && !isPlansRoute && isRegistered) {
      const attemptUnlock = async (attemptIdx) => {
        if (cancelled || redirectingAfterPaymentRef.current) return;
        try {
          const token = await getIdToken();
          const res = await fetch(`${apiBaseUrl}/unlock`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ sessionId })
          });
          if (cancelled || redirectingAfterPaymentRef.current) return;
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            if (data?.unlocked) {
              navigateToSideB(data.session || session);
              return;
            }
          }
        } catch {
          // Retry on next backoff delay while webhook completes
        }
        if (attemptIdx === UNLOCK_POLL_DELAYS_MS.length - 1 && !cancelled) {
          setConfirmWaitExpired(true);
        }
      };

      UNLOCK_POLL_DELAYS_MS.forEach((delay, idx) => {
        timers.push(setTimeout(() => attemptUnlock(idx), delay));
      });
    }

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
      unsubs.forEach((u) => u());
    };
  }, [
    apiBaseUrl,
    confirmRetryNonce,
    getIdToken,
    isPlansRoute,
    isRegistered,
    navigate,
    paymentConfirmed,
    resolvedTapeId,
    session,
    sessionId,
    tapeMeta.slug,
    user?.uid
  ]);

  const handleAuthSuccess = ({ method, isNewUser }) => {
    setIsSwitchingAccount(false);
    setError('');
    trackEvent('tape_paywall_auth_complete', {
      engine_module: 'tapes_unlock',
      tape_id: resolvedTapeId,
      method,
      is_new_user: Boolean(isNewUser)
    });
  };

  const handleBackClick = () => {
    trackEvent('tape_paywall_back_to_deck', {
      engine_module: 'tapes_unlock',
      tape_id: resolvedTapeId,
      has_session: Boolean(sessionId)
    });
    if (isPlansRoute && !sessionId) {
      navigate('/tapes');
    } else {
      returnToTapeConsole();
    }
  };

  const handleStartCheckout = async (plan) => {
    if (!isRegistered || isSwitchingAccount || unlockingPlan) return;
    setUnlockingPlan(plan);
    setError('');
    trackEvent('tape_checkout_start', {
      engine_module: 'tapes_unlock',
      tape_id: resolvedTapeId,
      plan
    });
    try {
      const token = await getIdToken();
      const res = await fetch(`${stripeApiBaseUrl}/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          plan,
          ...(sessionId ? { sessionId } : {}),
          tapeId: resolvedTapeId,
          tapeSlug: tapeMeta.slug,
          returnOrigin: window.location.origin,
          ...(isPlansRoute ? { isPlansRoute: true } : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.clientSecret && data.publishableKey) {
        setActiveCheckout({
          plan,
          clientSecret: data.clientSecret,
          publishableKey: data.publishableKey,
          mode: data.mode || 'custom',
          checkoutSessionId: data.checkoutSessionId || ''
        });
        setUnlockingPlan('');
        step2Ref.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (res.ok && data.url) {
        try {
          window.sessionStorage.setItem(
            PENDING_CHECKOUT_STORAGE_KEY,
            JSON.stringify({
              plan,
              checkoutSessionId: data.checkoutSessionId || '',
              tapeId: resolvedTapeId
            })
          );
        } catch {
          // Ignore storage errors
        }
        window.location.assign(data.url);
        return;
      }
      throw new Error(data.error || 'Unable to start Stripe Checkout.');
    } catch (err) {
      setError(err?.message || 'Unable to launch Stripe Checkout.');
      setUnlockingPlan('');
    }
  };

  const handleCheckoutComplete = useCallback(() => {
    if (activeCheckout) {
      emitPurchaseEventOnce({
        plan: activeCheckout.plan,
        checkoutSessionId: activeCheckout.checkoutSessionId,
        tapeId: resolvedTapeId
      });
    }
    setActiveCheckout(null);
    setConfirmWaitExpired(false);
    setError('');
    setPaymentConfirmed(true);
  }, [activeCheckout, emitPurchaseEventOnce, resolvedTapeId]);

  const handleChangePlan = useCallback(() => {
    setActiveCheckout(null);
    setError('');
  }, []);

  const plansLocked = !isRegistered || isSwitchingAccount || Boolean(autoUnlockedInfo) || paymentConfirmed;
  const isBusy = Boolean(unlockingPlan) || checkingEntitlement;
  const userSummary = user?.email || user?.displayName || 'Authenticated Account';

  const heroTitle = isPlansRoute
    ? 'Unlock Every Digital Tape & Co-op Hosting'
    : tapeMeta.slug === 'tape-01'
      ? 'Airlock #1 Cycles Open — Enter E.S. Racine'
      : `Flip Cassette to Side B — ${tapeMeta.title}`;

  return (
    <div
      className="min-h-screen bg-[#070b14] text-amber-100 font-mono flex flex-col"
      data-testid="side-flip-unlock-page"
    >
      {/* Top Conversion Header */}
      <header className="sticky top-0 z-20 border-b border-amber-500/30 bg-slate-950/95 backdrop-blur px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackClick}
            data-testid="unlock-back-link"
            className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:text-amber-200 hover:border-amber-500/40 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isPlansRoute && !sessionId ? 'All Tapes' : 'Back to Side A log'}</span>
          </button>
          <div className="flex items-center gap-2 text-amber-300 font-bold text-[11px] sm:text-xs tracking-widest uppercase truncate">
            <Disc className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isPlansRoute
                ? 'POLY SOLAR FOUNDATION // DIGITAL TAPE PLANS'
                : 'END OF SIDE A // FLIP CASSETTE TO SIDE B'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/tapes')}
          className="hidden sm:inline-flex text-[11px] text-cyan-400 hover:text-cyan-300 underline decoration-dotted shrink-0 cursor-pointer"
        >
          All Tapes
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 space-y-6">
        {/* Cancelled Checkout Banner */}
        {isCheckoutCancelled && (
          <div
            role="status"
            data-testid="checkout-cancelled-banner"
            className="rounded-xl border border-amber-500/50 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>
              Checkout cancelled — {sessionId ? 'your Act I progress is still saved.' : 'no charge was made.'} Choose a plan below whenever you&apos;re ready.
            </span>
          </div>
        )}

        {/* Hero / Narrative Framing */}
        <section className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
            {isPlansRoute ? 'Zero-Fudge 1:100sd & 1:10sd by theEngine' : `${tapeMeta.code} // ${tapeMeta.title}`}
          </div>
          <h1 id="side-flip-title" className="text-xl sm:text-2xl font-black text-amber-200 leading-tight">
            {heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isPlansRoute ? (
              <>
                Play all of <strong>Tape 01 (Acts I–III)</strong> free with no login — plus Act I of{' '}
                <strong>Tape 02</strong> free! Sign in below to unlock Tape 02 permanently or subscribe to{' '}
                <strong>Poly Solar Uplink</strong> for every Digital Tape drop.{' '}
                <strong className="text-emerald-300">1 paid host unlocks Side B for all 3 Co-op friends ($1.50/player on single tapes).</strong>
              </>
            ) : tapeMeta.slug === 'tape-01' ? (
              <>
                Good news: <strong>Tape 01 (Acts I–III) is now free to play in full.</strong> If you want to
                continue onto <em>Tape 02: The Andromedian Rose</em> and future drops, choose a plan below.{' '}
                <strong className="text-emerald-300">1 paid host unlocks Side B for all 3 Co-op friends ($1.50/player on single tapes).</strong>
              </>
            ) : (
              <>
                {tapeMeta.headerLine}{' '}
                Continue into <span className="text-cyan-300 font-bold">SIDE B</span> with your saved crew and
                O<sub>2</sub> clock intact.{' '}
                <strong className="text-emerald-300">1 paid host unlocks Side B for all 3 Co-op friends ($1.50/player on single tapes).</strong>
              </>
            )}
          </p>
        </section>

        {/* Side B Visual Teaser Banner */}
        {teaserMeta?.sideBTeaserImage && (
          <figure
            data-testid="side-b-teaser-art"
            className="relative rounded-2xl border border-amber-500/40 bg-slate-950 overflow-hidden shadow-xl"
          >
            <img
              src={teaserMeta.sideBTeaserImage}
              alt={teaserMeta.sideBTeaserCaption || `${teaserMeta.title} Side B preview`}
              className="w-full h-40 sm:h-48 object-cover opacity-90"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070b14] via-[#070b14]/25 to-transparent"
            />
            <figcaption className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200 drop-shadow">
                {teaserMeta.sideBTeaserCaption || 'SIDE B PREVIEW'}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-cyan-500/40 text-[10px] font-bold text-cyan-300">
                $1.50 / player across 4 Co-op friends
              </span>
            </figcaption>
          </figure>
        )}

        {/* STEP 1 — SIGN IN / CREATE ACCOUNT (COLLAPSES ONCE REGISTERED) */}
        <section
          aria-labelledby="unlock-step-1-heading"
          data-testid="unlock-step-1"
          className={`rounded-2xl border overflow-hidden transition-colors ${
            isRegistered && !isSwitchingAccount
              ? 'border-emerald-500/45 bg-emerald-950/20'
              : 'border-amber-500/60 bg-slate-950 shadow-xl'
          }`}
        >
          {isRegistered && !isSwitchingAccount ? (
            <div
              data-testid="step-1-collapsed"
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="text-xs min-w-0" data-clarity-mask="true">
                  <span id="unlock-step-1-heading" className="font-bold text-emerald-300 uppercase tracking-wider mr-2">
                    Step 1 Complete
                  </span>
                  <span className="text-slate-200 truncate">
                    Signed in as <strong>{userSummary}</strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveCheckout(null);
                  setIsSwitchingAccount(true);
                }}
                data-testid="switch-account-btn"
                className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 underline decoration-dotted cursor-pointer shrink-0"
              >
                Switch account
              </button>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div
                    id="unlock-step-1-heading"
                    className="text-[11px] font-bold uppercase tracking-widest text-amber-300"
                  >
                    Step 1 • Sign In or Create Account
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Link your unlock to a Genesis account so you can replay anytime across devices.{' '}
                    {sessionId && (
                      <span className="text-emerald-300">
                        Your Act I progress stays attached automatically.
                      </span>
                    )}{' '}
                    Co-op guest? Only 1 host needs to sign in and unlock Side B.
                  </p>
                </div>
                {isRegistered && isSwitchingAccount && (
                  <button
                    type="button"
                    onClick={() => setIsSwitchingAccount(false)}
                    className="text-[11px] text-slate-400 hover:text-amber-200 shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <AuthForm
                variant="inline"
                defaultMode="signin"
                onSuccess={handleAuthSuccess}
                showGuestNote={false}
              />

              {isRegistered && isSwitchingAccount && (
                <div className="pt-2 border-t border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setActiveCheckout(null);
                      setIsSwitchingAccount(false);
                      checkedEntitlementUidRef.current = '';
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-300 hover:text-red-200 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    Sign out current account
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Entitlement Checking / Auto-Unlock Confirmation */}
        {checkingEntitlement && (
          <div
            role="status"
            data-testid="checking-entitlement-banner"
            className="rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-4 py-3 text-xs text-cyan-200 flex items-center gap-2.5"
          >
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Checking existing Tape unlocks &amp; Engine Staff clearance...</span>
          </div>
        )}

        {autoUnlockedInfo && (
          <div
            role="status"
            data-testid="existing-access-unlocked-banner"
            className="rounded-2xl border-2 border-emerald-500/60 bg-emerald-950/30 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Access confirmed — unlocking Side B!</span>
            </div>
            <p className="text-xs text-emerald-100/90 leading-relaxed">
              Your account already includes Side B access ({autoUnlockedInfo.tier}). Returning you directly
              into your crew without charging again.
            </p>
            <button
              type="button"
              onClick={() => returnToTapeConsole({ unlocked: 1 })}
              data-testid="resume-side-b-btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Resume Side B Now
            </button>
          </div>
        )}

        {/* Payment Confirmed / Webhook Finalization Banner */}
        {paymentConfirmed && (
          <div
            role="status"
            data-testid="payment-confirmed-banner"
            className="rounded-2xl border-2 border-emerald-500/60 bg-emerald-950/30 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
              {isPlansRoute || !sessionId ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
              )}
              <span>
                {isPlansRoute || !sessionId
                  ? 'Payment confirmed — your Digital Tape access is active!'
                  : 'Payment confirmed — flipping cassette to Side B...'}
              </span>
            </div>
            <p className="text-xs text-emerald-100/90 leading-relaxed">
              {isPlansRoute || !sessionId ? (
                confirmedEntitlement?.allTapesUnlocked ? (
                  'Your Poly Solar Uplink Pass is live across every Digital Tape and Co-op room.'
                ) : (
                  'Your unlock is linked to your Genesis account. Launch any unlocked Digital Tape from the shelf below.'
                )
              ) : confirmWaitExpired ? (
                'Stripe is still finalizing your receipt. Click below to re-check and enter Side B right away.'
              ) : (
                'Syncing your receipt with MOTHER OS and unlocking Side B with your crew and O₂ clock intact.'
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {isPlansRoute || !sessionId ? (
                <button
                  type="button"
                  onClick={() => navigate('/tapes')}
                  data-testid="browse-tapes-after-payment-btn"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Open Digital Tapes
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => returnToTapeConsole({ unlocked: 1 })}
                    data-testid="enter-side-b-btn"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Enter Side B
                  </button>
                  {confirmWaitExpired && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmWaitExpired(false);
                        setConfirmRetryNonce((n) => n + 1);
                      }}
                      data-testid="retry-unlock-sync-btn"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-500/50 text-emerald-200 hover:bg-emerald-900/40 font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      Re-check unlock
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* STEP 2 — PAYMENT PLANS / EMBEDDED STRIPE CHECKOUT */}
        <section
          ref={step2Ref}
          aria-labelledby="unlock-step-2-heading"
          data-testid="unlock-step-2"
          className="space-y-3 scroll-mt-20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="unlock-step-2-heading"
              className={`text-[11px] font-bold uppercase tracking-widest ${
                plansLocked ? 'text-slate-400' : 'text-amber-300'
              }`}
            >
              {activeCheckout
                ? 'Step 2 • Complete Payment'
                : 'Step 2 • Choose Your Unlock Plan'}
            </h2>
            {plansLocked && !autoUnlockedInfo && !paymentConfirmed && (
              <span
                data-testid="plans-locked-banner"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-700 bg-slate-900/90 text-[10px] font-bold text-slate-300"
              >
                <Lock className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                Sign in or create an account above to unlock payment options
              </span>
            )}
          </div>

          {activeCheckout && !paymentConfirmed && isRegistered && !isSwitchingAccount ? (
            <Suspense
              fallback={
                <div
                  role="status"
                  data-testid="embedded-checkout-loading"
                  className="rounded-2xl border border-amber-500/40 bg-[#0a0d14] px-4 py-10 text-center text-xs text-amber-200 flex items-center justify-center gap-2.5"
                >
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Loading secure Stripe checkout...</span>
                </div>
              }
            >
              <EmbeddedCheckoutPanel
                publishableKey={activeCheckout.publishableKey}
                clientSecret={activeCheckout.clientSecret}
                mode={activeCheckout.mode}
                planLabel={PLAN_LABELS[activeCheckout.plan] || ''}
                onComplete={handleCheckoutComplete}
                onChangePlan={handleChangePlan}
              />
            </Suspense>
          ) : (
            <div
              data-testid="plans-grid"
              aria-disabled={plansLocked}
              className={`grid grid-cols-1 sm:grid-cols-3 gap-3.5 transition-opacity ${
                plansLocked ? 'opacity-50' : 'opacity-100'
              }`}
            >
              {/* Plan 1: Single Tape */}
              <div className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                plansLocked ? 'border-slate-800 bg-slate-900/40' : 'border-slate-700 bg-slate-900/80'
              }`}>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                    Single Tape
                  </div>
                  <div className="text-2xl font-bold text-white">
                    $5.99 <span className="text-[10px] font-normal text-slate-400">USD one-time</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Permanent unlock for {singleTapeLabel} (Acts I–III) + unlimited replays &amp; Co-op hosting ($1.50/player across 4 friends).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={plansLocked || isBusy}
                  onClick={() => handleStartCheckout(singleTapePlan)}
                  data-testid={singleTapeTestId}
                  className="w-full py-2.5 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                >
                  {plansLocked && !autoUnlockedInfo && !paymentConfirmed && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  {unlockingPlan === singleTapePlan ? 'Loading checkout...' : `Unlock ${singleTapeLabel}`}
                </button>
              </div>

              {/* Plan 2: Poly Solar Uplink Monthly */}
              <div className={`rounded-xl border-2 p-4 flex flex-col justify-between gap-4 ${
                plansLocked ? 'border-slate-700 bg-slate-900/50' : 'border-amber-500/75 bg-amber-950/20'
              }`}>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      Uplink Pass
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[9px]">
                      POPULAR
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white">
                    $11.99 <span className="text-[10px] font-normal text-amber-200/80">/ mo USD</span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug">
                    Unlocks all Digital Tapes (Tape 01 + Tape 02 &amp; future drops) + unlimited Co-op hosting. Cancel anytime.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={plansLocked || isBusy}
                  onClick={() => handleStartCheckout('uplink_monthly')}
                  data-testid="checkout-uplink-monthly-btn"
                  className="w-full py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                >
                  {plansLocked && !autoUnlockedInfo && !paymentConfirmed && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  {unlockingPlan === 'uplink_monthly' ? 'Loading checkout...' : 'Start Monthly Uplink'}
                </button>
              </div>

              {/* Plan 3: Poly Solar Uplink Annual */}
              <div className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                plansLocked ? 'border-slate-800 bg-slate-900/40' : 'border-emerald-500/50 bg-emerald-950/20'
              }`}>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                    <span>Uplink Annual</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[9px]">
                      SAVE 31%
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white">
                    $99 <span className="text-[10px] font-normal text-emerald-200/80">/ yr USD</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Full year of Poly Solar Uplink access to every Digital Tape and Veteran Crunch updates.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={plansLocked || isBusy}
                  onClick={() => handleStartCheckout('uplink_annual')}
                  data-testid="checkout-uplink-annual-btn"
                  className="w-full py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] uppercase tracking-wider cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                >
                  {plansLocked && !autoUnlockedInfo && !paymentConfirmed && <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  {unlockingPlan === 'uplink_annual' ? 'Loading checkout...' : 'Start Annual Uplink'}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-2">
            <Tag className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              Have a promo or founder code? Enter it directly inside the secure Stripe checkout {activeCheckout ? 'above' : 'below'}.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              data-testid="unlock-error-banner"
              className="p-3 rounded-lg border border-red-500/50 bg-red-950/40 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1">
              <CreditCard className="w-3 h-3" aria-hidden="true" />
              Automatic tax calculated at checkout
            </span>
            <span>
              {isPlansRoute
                ? '1 paid host unlocks Co-op for up to 3 friends'
                : 'Returns you directly into Side B with your crew intact'}
            </span>
          </div>
        </section>

        {/* Quiet 1-Tap Exit Feedback Prompt */}
        {!paymentConfirmed && !autoUnlockedInfo && (
          <TapeFeedbackWidget
            tapeId={resolvedTapeId}
            sessionId={sessionId}
            placement="unlock_page"
            compact
            showZineLink
            apiBaseUrl={apiBaseUrl}
          />
        )}
      </main>
    </div>
  );
}
