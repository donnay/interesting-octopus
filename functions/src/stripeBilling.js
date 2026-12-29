const { getTapeCartridge } = require("../generated/tapeEngineBundle.cjs");

const ALLOWED_RETURN_ORIGINS = [
  /^https:\/\/genesisrpg\.com$/,
  /^https:\/\/genesisrpg-site\.web\.app$/,
  /^https:\/\/genesisrpg-site--[a-z0-9-]+\.web\.app$/,
  /^http:\/\/localhost:\d{2,5}$/
];

const ALLOWED_TAPE_SLUGS = new Set([
  "tape-01",
  "tape-02",
  "tape-03",
  "tape-04",
  "tape-05",
  "tape-07"
]);

const TAPE_ID_TO_SLUG = {
  tape_01_sedna: "tape-01",
  tape_02_rose: "tape-02",
  tape_03_danderon5: "tape-03",
  tape_04_milmoth: "tape-04",
  tape_05_carakuss: "tape-05",
  tape_07_talemeed: "tape-07"
};

const CUSTOM_TAPE_SLUG_RX = /^tape-[a-z0-9][a-z0-9-]{0,50}$/;

const GENESIS_BRANDING = {
  background_color: "#0a0d14",
  button_color: "#f59e0b",
  border_style: "rounded",
  font_family: "chakra_petch",
  display_name: "Genesis RPG — theEngine",
  icon: {
    type: "url",
    url: "https://genesisrpg.com/images/favicon/android-chrome-512x512.png"
  }
};

function buildBrandingSettings(uiMode = "hosted_page") {
  const { icon, logo, ...base } = GENESIS_BRANDING;
  if (uiMode === "embedded_page") {
    return base;
  }
  return {
    ...base,
    ...(icon ? { icon: { ...icon } } : {}),
    ...(logo ? { logo: { ...logo } } : {})
  };
}

function formatStripeErrorResponse(err, { isPortal = false } = {}) {
  const type = typeof err?.type === "string" ? err.type : null;
  const rawStatus = Number(err?.statusCode);
  const has4xxStatus = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 500;
  const isClientError = type === "StripeInvalidRequestError" || has4xxStatus;
  const status = isClientError ? (has4xxStatus ? rawStatus : 400) : 500;
  const refId = typeof err?.requestId === "string" && err.requestId.trim() ? err.requestId.trim() : null;
  const action = isPortal ? "open the billing portal" : "start checkout";
  const baseMessage = isClientError
    ? `We couldn't ${action} right now. Please try again in a moment.`
    : `We hit a temporary error trying to ${action}. Please try again in a moment.`;
  return {
    status,
    error: refId ? `${baseMessage} (Ref: ${refId})` : baseMessage
  };
}

function resolveCheckoutUiMode(env = process.env) {
  const raw = String(env.STRIPE_CHECKOUT_UI_MODE || "").trim().toLowerCase();
  if (raw === "hosted_page" || raw === "hosted") {
    return "hosted_page";
  }
  if (raw === "embedded_page" || raw === "embedded") {
    return "embedded_page";
  }
  return "custom";
}

function resolveTapeSlug(rawSlug, rawTapeId) {
  const candidate = String(rawSlug || "").trim().toLowerCase();
  if (candidate && candidate !== "plans" && candidate !== "unlock") {
    if (ALLOWED_TAPE_SLUGS.has(candidate) || CUSTOM_TAPE_SLUG_RX.test(candidate)) {
      return candidate;
    }
  }
  const mapped = TAPE_ID_TO_SLUG[String(rawTapeId || "").trim()];
  if (mapped) return mapped;
  return "tape-01";
}

function isAllowedReturnOrigin(origin) {
  const clean = String(origin || "").trim().replace(/\/+$/, "");
  return ALLOWED_RETURN_ORIGINS.some((rx) => rx.test(clean));
}

function getRevenueDateKeys(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    monthKey: `tapeRevenue_${yyyy}-${mm}`,
    dayKey: `tapeRevenue_${yyyy}-${mm}-${dd}`
  };
}

function getFunnelDateKeys(now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    monthKey: `tapeFunnel_${yyyy}-${mm}`,
    dayKey: `tapeFunnel_${yyyy}-${mm}-${dd}`
  };
}

function roundUsd(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function resolvePlanConfig(plan, env = process.env) {
  if (plan === "tape_01") {
    return {
      plan: "tape_01",
      mode: "payment",
      tier: "tape_01",
      tapeId: "tape_01_sedna",
      priceId: String(env.STRIPE_PRICE_TAPE_01 || "").trim(),
      fallbackAmountCents: 599,
      productName: "Genesis RPG — Tape 01: Dead Signal at Sedna (Full Unlock)"
    };
  }
  if (plan === "tape_02") {
    return {
      plan: "tape_02",
      mode: "payment",
      tier: "tape_02",
      tapeId: "tape_02_rose",
      priceId: String(env.STRIPE_PRICE_TAPE_02 || "").trim(),
      fallbackAmountCents: 599,
      productName: "Genesis RPG — Tape 02: The Andromedian Rose (Full Unlock)"
    };
  }
  if (plan === "uplink_monthly") {
    return {
      plan: "uplink_monthly",
      mode: "subscription",
      tier: "poly_solar_uplink",
      priceId: String(env.STRIPE_PRICE_UPLINK_MONTHLY || "").trim(),
      fallbackAmountCents: 1199,
      interval: "month",
      productName: "Genesis RPG — Poly Solar Uplink Pass (Monthly)"
    };
  }
  if (plan === "uplink_annual") {
    return {
      plan: "uplink_annual",
      mode: "subscription",
      tier: "poly_solar_uplink",
      priceId: String(env.STRIPE_PRICE_UPLINK_ANNUAL || "").trim(),
      fallbackAmountCents: 9900,
      interval: "year",
      productName: "Genesis RPG — Poly Solar Uplink Pass (Annual)"
    };
  }
  return null;
}

function createDefaultStripeFactory() {
  const Stripe = require("stripe");
  return (secretKey) => new Stripe(secretKey);
}

function createStripeBillingHandlers({
  admin,
  stripeFactory = createDefaultStripeFactory(),
  sendServerGa4Event = async () => {},
  env = process.env,
  nowFn = () => new Date()
}) {
  function getStripeClient() {
    const key = String(env.STRIPE_SECRET_KEY || "").trim();
    if (!key) {
      throw new Error("Stripe secret key (STRIPE_SECRET_KEY) is not configured.");
    }
    return stripeFactory(key);
  }

  async function verifyRegisteredUser(req) {
    const authHeader = String(req.headers?.authorization || "");
    if (!authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      if (!decoded?.uid) return null;
      const isAnonymous = decoded.firebase?.sign_in_provider === "anonymous";
      return { decoded, isAnonymous };
    } catch {
      return null;
    }
  }

  async function recordRevenueMetrics({ db, grossUsd = 0, taxUsd = 0, refundedUsd = 0, ordersDelta = 0, subsDelta = 0 }) {
    const FieldValue = admin.firestore.FieldValue;
    const now = nowFn();
    const { monthKey, dayKey } = getRevenueDateKeys(now);
    const inc = (n) => FieldValue.increment(n);

    const payload = {
      updatedAt: now.toISOString(),
      grossUsd: inc(roundUsd(grossUsd)),
      taxUsd: inc(roundUsd(taxUsd)),
      refundedUsd: inc(roundUsd(refundedUsd)),
      netUsd: inc(roundUsd(grossUsd - taxUsd - refundedUsd)),
      ordersCount: inc(ordersDelta),
      subscribersDelta: inc(subsDelta)
    };

    await Promise.all([
      db.collection("adminMetrics").doc(monthKey).set({ bucket: monthKey, ...payload }, { merge: true }),
      db.collection("adminMetrics").doc(dayKey).set({ bucket: dayKey, ...payload }, { merge: true })
    ]);
  }

  async function recordFunnelMetrics({ db, checkoutStartsDelta = 0 }) {
    if (!checkoutStartsDelta) return;
    const FieldValue = admin.firestore.FieldValue;
    const now = nowFn();
    const { monthKey, dayKey } = getFunnelDateKeys(now);
    const payload = {
      updatedAt: now.toISOString(),
      checkoutStarts: FieldValue.increment(checkoutStartsDelta)
    };
    await Promise.all([
      db.collection("adminMetrics").doc(monthKey).set({ bucket: monthKey, ...payload }, { merge: true }),
      db.collection("adminMetrics").doc(dayKey).set({ bucket: dayKey, ...payload }, { merge: true })
    ]);
  }

  async function unlockSessionForSideB({ db, sessionId, uid, nowIso }) {
    if (!sessionId) return;
    const ref = db.collection("tapeSessions").doc(sessionId);
    const snap = await ref.get();
    if (!snap.exists) return;

    const sess = snap.data();
    const cartridge = getTapeCartridge(sess.tapeId);
    const members = Array.isArray(sess.memberUids)
      ? sess.memberUids.includes(uid)
        ? sess.memberUids
        : [...sess.memberUids, uid]
      : [uid];

    const updated = {
      ...sess,
      memberUids: members,
      isUnlockedSideB: true,
      isAnonymousHost: false,
      expiresAtMs: nowFn().getTime() + 30 * 24 * 60 * 60 * 1000,
      updatedAtIso: nowIso
    };

    if (sess.status === "PAYWALL_SIDE_A") {
      const nextNode = cartridge.nodes[cartridge.sideACliffhangerNode];
      updated.status = "ACTIVE";
      updated.currentNodeId = nextNode.nodeId;
      updated.currentAct = nextNode.act;
      updated.activeEnemies = nextNode.enemies.map((e) => ({ ...e }));
      updated.suggestedActions = nextNode.defaultActions.map((a) => ({ ...a }));
      updated.recentHistory = [
        ...(sess.recentHistory || []).slice(-14),
        {
          turn: sess.turnNumber,
          actorSlot: sess.activeTurnSlot || Object.keys(sess.crew || {})[0] || "krane",
          actorLabel: "MOTHER OS v3.88",
          actionLabel: "CASSETTE FLIPPED -> SIDE B",
          telemetrySummary: `SIDE B UNLOCKED // ${nextNode.locationLabel}`,
          outcome: "SYSTEM",
          motherNarration: `Cassette flipped to Side B. Airlock #1 cycles open into ${nextNode.locationLabel}. ${nextNode.objectiveBrief}`,
          timestampIso: nowIso
        }
      ];
    }

    await ref.set(updated, { merge: true });
  }

  async function handleRequest(req, res) {
    const rawPath = String(req.path || req.url || "/").split("?")[0];
    const db = admin.firestore();

    // 1. POST /api/stripe/webhook — Stripe-signed raw body (no CORS / no Firebase Bearer auth)
    if (req.method === "POST" && rawPath.endsWith("/webhook")) {
      const sig = req.headers?.["stripe-signature"];
      const webhookSecret = String(env.STRIPE_WEBHOOK_SECRET || "").trim();
      if (!sig || !webhookSecret) {
        res.status(400).send("Missing Stripe signature or webhook secret.");
        return;
      }

      let event;
      try {
        const stripe = getStripeClient();
        const rawPayload = req.rawBody || (typeof req.body === "string" ? req.body : JSON.stringify(req.body || {}));
        event = stripe.webhooks.constructEvent(rawPayload, sig, webhookSecret);
      } catch (err) {
        console.error("Stripe webhook signature verification failed:", err?.message || err);
        res.status(400).send(`Webhook Error: ${err?.message || "Invalid signature"}`);
        return;
      }

      // Idempotency guard via stripeEvents/{eventId}
      const eventRef = db.collection("stripeEvents").doc(event.id);
      const existingEvent = await eventRef.get();
      if (existingEvent.exists) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }

      const nowIso = nowFn().toISOString();
      await eventRef.set({
        eventId: event.id,
        type: event.type,
        processedAtIso: nowIso
      });

      try {
        const obj = event.data?.object || {};

        if (event.type === "checkout.session.completed") {
          const meta = obj.metadata || {};
          const uid = String(meta.uid || "").trim();
          const sessionId = String(meta.sessionId || "").trim();
          const tapeId = String(meta.tapeId || "tape_01_sedna").trim();
          const plan = String(meta.plan || "tape_01").trim();
          const isSub = obj.mode === "subscription";
          const grossUsd = (Number(obj.amount_total) || 0) / 100;
          const taxUsd = (Number(obj.total_details?.amount_tax) || 0) / 100;

          if (uid) {
            const entRef = db.collection("tapeEntitlements").doc(uid);
            const entSnap = await entRef.get();
            const prevTapes = Array.isArray(entSnap.data()?.unlockedTapes) ? entSnap.data().unlockedTapes : [];
            const unlockedTapes = prevTapes.includes(tapeId) ? prevTapes : [...prevTapes, tapeId];

            await entRef.set(
              {
                uid,
                tier: isSub ? "poly_solar_uplink" : plan === "tape_02" ? "tape_02" : "tape_01",
                plan,
                active: true,
                allTapesUnlocked: isSub,
                unlockedTapes,
                stripeCustomerId: obj.customer || entSnap.data()?.stripeCustomerId || null,
                stripeSubscriptionId: obj.subscription || entSnap.data()?.stripeSubscriptionId || null,
                lastCheckoutSessionId: obj.id,
                updatedAtIso: nowIso
              },
              { merge: true }
            );

            await unlockSessionForSideB({ db, sessionId, uid, nowIso });
          }

          await recordRevenueMetrics({
            db,
            grossUsd,
            taxUsd,
            ordersDelta: 1,
            subsDelta: isSub ? 1 : 0
          });

          await sendServerGa4Event(req, "purchase", {
            currency: "USD",
            value: roundUsd(grossUsd),
            transaction_id: obj.id,
            plan
          }).catch(() => {});
        } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
          const customerId = obj.customer;
          const isActive = event.type !== "customer.subscription.deleted" && ["active", "trialing"].includes(obj.status);
          const uid = obj.metadata?.uid;
          if (uid) {
            await db.collection("tapeEntitlements").doc(uid).set(
              {
                active: isActive,
                allTapesUnlocked: isActive,
                subscriptionStatus: obj.status || "canceled",
                stripeCustomerId: customerId || null,
                stripeSubscriptionId: obj.id || null,
                updatedAtIso: nowIso
              },
              { merge: true }
            );
          }
          if (event.type === "customer.subscription.deleted") {
            await recordRevenueMetrics({ db, subsDelta: -1 });
          }
        } else if (event.type === "invoice.paid" && obj.billing_reason === "subscription_cycle") {
          // Track recurring renewals (initial checkout is already counted in checkout.session.completed)
          const grossUsd = (Number(obj.amount_paid) || 0) / 100;
          const taxUsd = (Number(obj.tax) || 0) / 100;
          await recordRevenueMetrics({ db, grossUsd, taxUsd, ordersDelta: 1 });
        } else if (event.type === "charge.refunded") {
          const refundedUsd = (Number(obj.amount_refunded) || 0) / 100;
          await recordRevenueMetrics({ db, refundedUsd });
        }

        res.status(200).json({ received: true });
      } catch (err) {
        console.error("Stripe webhook processing error:", err);
        res.status(500).json({ error: err?.message || "Webhook processing failed" });
      }
      return;
    }

    // Authenticated browser endpoints (CORS enabled)
    res.set("Access-Control-Allow-Origin", req.headers?.origin || "https://genesisrpg.com");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    const authInfo = await verifyRegisteredUser(req);
    if (!authInfo) {
      res.status(401).json({ error: "Sign in required." });
      return;
    }
    if (authInfo.isAnonymous) {
      res.status(403).json({
        error: "Please sign in with Google or Email before purchasing so your Tape unlock is saved to your account."
      });
      return;
    }

    const { uid, email } = authInfo.decoded;
    const body = req.body && typeof req.body === "object" ? req.body : {};

    try {
      // 2. POST /api/stripe/checkout — Create Embedded (default) or Hosted Stripe Checkout Session
      if (req.method === "POST" && rawPath.endsWith("/checkout")) {
        const planConfig = resolvePlanConfig(body.plan, env);
        if (!planConfig) {
          res.status(400).json({ error: "Invalid plan. Choose tape_01, tape_02, uplink_monthly, or uplink_annual." });
          return;
        }

        const returnOrigin = isAllowedReturnOrigin(body.returnOrigin)
          ? String(body.returnOrigin).trim().replace(/\/+$/, "")
          : "https://genesisrpg.com";
        const sessionId = String(body.sessionId || "").trim();
        const tapeId =
          planConfig.tapeId && body.plan === "tape_02"
            ? planConfig.tapeId
            : String(body.tapeId || planConfig.tapeId || "tape_01_sedna").trim();
        const tapeSlug = resolveTapeSlug(body.tapeSlug, tapeId);
        const isPlansReturn =
          body.isPlansRoute === true || String(body.returnPath || "").trim().toLowerCase() === "plans";

        let uiMode = resolveCheckoutUiMode(env);
        const publishableKey = String(env.STRIPE_PUBLISHABLE_KEY || "").trim();
        if ((uiMode === "custom" || uiMode === "embedded_page") && !publishableKey) {
          console.warn(
            "STRIPE_PUBLISHABLE_KEY is not configured; falling back to branded hosted_page Stripe Checkout."
          );
          uiMode = "hosted_page";
        }

        const entSnap = await db.collection("tapeEntitlements").doc(uid).get();
        const existingCustomerId = entSnap.exists ? entSnap.data()?.stripeCustomerId : null;

        const stripe = getStripeClient();
        const lineItem = planConfig.priceId
          ? { price: planConfig.priceId, quantity: 1 }
          : {
              price_data: {
                currency: "usd",
                unit_amount: planConfig.fallbackAmountCents,
                product_data: {
                  name: planConfig.productName,
                  tax_code: "txcd_10103001"
                },
                ...(planConfig.interval ? { recurring: { interval: planConfig.interval } } : {})
              },
              quantity: 1
            };

        const sessionQuery = sessionId ? `?session=${encodeURIComponent(sessionId)}&` : "?";
        const returnUrl = isPlansReturn
          ? `${returnOrigin}/tapes/plans?checkout=success&checkout_session_id={CHECKOUT_SESSION_ID}`
          : `${returnOrigin}/tapes/${tapeSlug}${sessionQuery}checkout=success&checkout_session_id={CHECKOUT_SESSION_ID}`;
        const checkoutParams = {
          mode: planConfig.mode,
          ui_mode: uiMode,
          line_items: [lineItem],
          automatic_tax: { enabled: true },
          allow_promotion_codes: true,
          ...(uiMode !== "custom" ? { branding_settings: buildBrandingSettings(uiMode) } : {}),
          ...(uiMode === "custom"
            ? {
                return_url: returnUrl
              }
            : uiMode === "embedded_page"
              ? {
                  redirect_on_completion: "if_required",
                  return_url: returnUrl
                }
              : {
                  success_url: isPlansReturn
                    ? returnUrl
                    : `${returnOrigin}/tapes/${tapeSlug}${sessionQuery}checkout=success`,
                  cancel_url: isPlansReturn
                    ? `${returnOrigin}/tapes/plans?checkout=cancelled`
                    : `${returnOrigin}/tapes/${tapeSlug}/unlock${sessionQuery}checkout=cancelled`
                }),
          metadata: {
            uid,
            sessionId,
            tapeId,
            plan: planConfig.plan
          },
          ...(planConfig.mode === "subscription"
            ? { subscription_data: { metadata: { uid, plan: planConfig.plan } } }
            : {}),
          ...(existingCustomerId
            ? { customer: existingCustomerId, customer_update: { address: "auto" } }
            : email
              ? { customer_email: email }
              : {})
        };

        const checkoutSession = await stripe.checkout.sessions.create(checkoutParams);
        await recordFunnelMetrics({ db, checkoutStartsDelta: 1 }).catch(() => {});
        if (uiMode === "custom" || uiMode === "embedded_page") {
          res.status(200).json({
            clientSecret: checkoutSession.client_secret,
            checkoutSessionId: checkoutSession.id,
            mode: uiMode,
            publishableKey
          });
        } else {
          res.status(200).json({
            url: checkoutSession.url,
            checkoutSessionId: checkoutSession.id,
            mode: "hosted_page"
          });
        }
        return;
      }

      // 3. POST /api/stripe/portal — Launch Stripe Customer Billing Portal
      if (req.method === "POST" && rawPath.endsWith("/portal")) {
        const entSnap = await db.collection("tapeEntitlements").doc(uid).get();
        const customerId = entSnap.exists ? entSnap.data()?.stripeCustomerId : null;
        if (!customerId) {
          res.status(404).json({ error: "No Stripe billing profile found for this account yet." });
          return;
        }
        const returnOrigin = isAllowedReturnOrigin(body.returnOrigin)
          ? String(body.returnOrigin).trim().replace(/\/+$/, "")
          : "https://genesisrpg.com";
        const tapeSlug = resolveTapeSlug(body.tapeSlug, body.tapeId);

        const stripe = getStripeClient();
        const portalSession = await stripe.billingPortal.sessions.create({
          customer: customerId,
          return_url: `${returnOrigin}/tapes/${tapeSlug}`
        });
        res.status(200).json({ url: portalSession.url });
        return;
      }

      res.status(404).json({ error: `Unknown Stripe billing endpoint: ${rawPath}` });
    } catch (err) {
      console.error("Stripe billing error:", {
        path: rawPath,
        type: err?.type || null,
        code: err?.code || null,
        statusCode: err?.statusCode || null,
        requestId: err?.requestId || null,
        message: err?.message || String(err)
      });
      const { status, error } = formatStripeErrorResponse(err, {
        isPortal: rawPath.endsWith("/portal")
      });
      res.status(status).json({ error });
    }
  }

  return { handleRequest };
}

module.exports = {
  createStripeBillingHandlers,
  buildBrandingSettings,
  formatStripeErrorResponse,
  resolveCheckoutUiMode,
  isAllowedReturnOrigin,
  resolvePlanConfig,
  resolveTapeSlug,
  getRevenueDateKeys,
  getFunnelDateKeys
};
