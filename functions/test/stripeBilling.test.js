const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createStripeBillingHandlers,
  buildBrandingSettings,
  formatStripeErrorResponse,
  resolveCheckoutUiMode,
  resolveTapeSlug
} = require("../src/stripeBilling");

function createMockDb() {
  const store = new Map();
  const makeRef = (col, id) => {
    const key = `${col}/${id}`;
    return {
      async get() {
        const v = store.get(key);
        return { exists: v !== undefined, data: () => (v ? structuredClone(v) : undefined) };
      },
      async set(data, opts) {
        const prev = store.get(key) || {};
        const next = opts?.merge ? { ...prev } : {};
        for (const [k, v] of Object.entries(data)) {
          if (v && v.__inc !== undefined) {
            next[k] = (Number(next[k]) || 0) + v.__inc;
          } else {
            next[k] = v;
          }
        }
        store.set(key, next);
      }
    };
  };
  return {
    store,
    collection: (col) => ({ doc: (id) => makeRef(col, id) })
  };
}

function createMockAdmin(db) {
  return {
    firestore: Object.assign(() => db, {
      FieldValue: { increment: (n) => ({ __inc: n }) }
    }),
    auth: () => ({
      async verifyIdToken(token) {
        if (token === "anon-token") {
          return { uid: "anon-1", firebase: { sign_in_provider: "anonymous" } };
        }
        if (token === "user-token") {
          return { uid: "user-1", email: "pilot@genesisrpg.com", firebase: { sign_in_provider: "google.com" } };
        }
        throw new Error("invalid");
      }
    })
  };
}

function runReq(handler, { method, path, token, body, rawBody, headers = {} }) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      set() {},
      status(c) {
        this.statusCode = c;
        return this;
      },
      json(obj) {
        resolve({ status: this.statusCode, body: obj });
      },
      send(text) {
        resolve({ status: this.statusCode, text });
      }
    };
    handler(
      {
        method,
        path,
        body,
        rawBody,
        headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }
      },
      res
    );
  });
}

test("stripeBilling creates Embedded Checkout (default) with amber Genesis branding, supports hosted_page fallback, verifies webhooks, unlocks Side B, deduplicates events, and tracks revenue", async () => {
  const db = createMockDb();
  const admin = createMockAdmin(db);

  // Seed a session paused at PAYWALL_SIDE_A
  db.store.set("tapeSessions/sess-abc", {
    sessionId: "sess-abc",
    tapeId: "tape_01_sedna",
    memberUids: ["user-1"],
    isUnlockedSideB: false,
    status: "PAYWALL_SIDE_A",
    turnNumber: 4,
    activeTurnSlot: "krane",
    recentHistory: []
  });

  let capturedCheckoutParams = null;
  let capturedPortalParams = null;
  const mockStripe = {
    checkout: {
      sessions: {
        async create(params) {
          capturedCheckoutParams = params;
          if (params.ui_mode === "embedded_page") {
            return {
              id: "cs_emb_123",
              client_secret: "cs_emb_123_secret_abc",
              url: null
            };
          }
          return { id: "cs_live_123", url: "https://checkout.stripe.com/c/pay/cs_live_123" };
        }
      }
    },
    billingPortal: {
      sessions: {
        async create(params) {
          capturedPortalParams = params;
          return { url: "https://billing.stripe.com/session/bps_123" };
        }
      }
    },
    webhooks: {
      constructEvent(raw, sig) {
        if (sig !== "valid-sig") throw new Error("Bad signature");
        return JSON.parse(raw);
      }
    }
  };

  const { handleRequest } = createStripeBillingHandlers({
    admin,
    stripeFactory: () => mockStripe,
    env: {
      STRIPE_SECRET_KEY: "sk_live_mock",
      STRIPE_PUBLISHABLE_KEY: "pk_live_mock",
      STRIPE_WEBHOOK_SECRET: "whsec_mock",
      STRIPE_PRICE_TAPE_01: "price_tape01"
    },
    nowFn: () => new Date("2026-12-21T19:00:00.000Z")
  });

  // 0. Branding helper matches approved amber Genesis palette and omits icon on embedded_page
  assert.deepEqual(buildBrandingSettings(), {
    background_color: "#0a0d14",
    button_color: "#f59e0b",
    border_style: "rounded",
    font_family: "chakra_petch",
    display_name: "Genesis RPG — theEngine",
    icon: {
      type: "url",
      url: "https://genesisrpg.com/images/favicon/android-chrome-512x512.png"
    }
  });
  assert.deepEqual(buildBrandingSettings("hosted_page"), buildBrandingSettings());
  assert.deepEqual(buildBrandingSettings("embedded_page"), {
    background_color: "#0a0d14",
    button_color: "#f59e0b",
    border_style: "rounded",
    font_family: "chakra_petch",
    display_name: "Genesis RPG — theEngine"
  });
  assert.equal("icon" in buildBrandingSettings("embedded_page"), false);
  assert.equal("logo" in buildBrandingSettings("embedded_page"), false);
  assert.equal(resolveCheckoutUiMode({}), "embedded_page");
  assert.equal(resolveCheckoutUiMode({ STRIPE_CHECKOUT_UI_MODE: "hosted_page" }), "hosted_page");

  // 1. Anonymous user rejected from checkout
  const anonRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "anon-token",
    body: { plan: "tape_01", sessionId: "sess-abc" }
  });
  assert.equal(anonRes.status, 403);

  // 2. Registered user creates Embedded Stripe Checkout session (default)
  const checkoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-abc", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(checkoutRes.status, 200);
  assert.equal(checkoutRes.body.mode, "embedded_page");
  assert.equal(checkoutRes.body.clientSecret, "cs_emb_123_secret_abc");
  assert.equal(checkoutRes.body.publishableKey, "pk_live_mock");
  assert.equal(checkoutRes.body.checkoutSessionId, "cs_emb_123");
  assert.equal(checkoutRes.body.url, undefined);
  assert.equal(capturedCheckoutParams.ui_mode, "embedded_page");
  assert.equal(capturedCheckoutParams.redirect_on_completion, "if_required");
  assert.equal(capturedCheckoutParams.automatic_tax.enabled, true);
  assert.equal(capturedCheckoutParams.allow_promotion_codes, true);
  assert.equal(capturedCheckoutParams.line_items[0].price, "price_tape01");
  assert.equal(capturedCheckoutParams.branding_settings.background_color, "#0a0d14");
  assert.equal(capturedCheckoutParams.branding_settings.button_color, "#f59e0b");
  assert.equal(capturedCheckoutParams.branding_settings.border_style, "rounded");
  assert.equal(capturedCheckoutParams.branding_settings.font_family, "chakra_petch");
  assert.equal(capturedCheckoutParams.branding_settings.display_name, "Genesis RPG — theEngine");
  assert.equal(capturedCheckoutParams.branding_settings.icon, undefined);
  assert.equal(capturedCheckoutParams.branding_settings.logo, undefined);
  assert.equal(capturedCheckoutParams.success_url, undefined);
  assert.equal(capturedCheckoutParams.cancel_url, undefined);
  assert.equal(
    capturedCheckoutParams.return_url,
    "https://genesisrpg.com/tapes/tape-01?session=sess-abc&checkout=success&checkout_session_id={CHECKOUT_SESSION_ID}"
  );

  // 2b. Custom tapeSlug parameterizes return_url and blocks unsafe slugs; /tapes/plans uses plans return_url
  const customCheckoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-rose", tapeSlug: "tape-02", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(customCheckoutRes.status, 200);
  assert.equal(
    capturedCheckoutParams.return_url,
    "https://genesisrpg.com/tapes/tape-02?session=sess-rose&checkout=success&checkout_session_id={CHECKOUT_SESSION_ID}"
  );

  const plansCheckoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "uplink_monthly", tapeSlug: "tape-01", isPlansRoute: true, returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(plansCheckoutRes.status, 200);
  assert.equal(
    capturedCheckoutParams.return_url,
    "https://genesisrpg.com/tapes/plans?checkout=success&checkout_session_id={CHECKOUT_SESSION_ID}"
  );

  assert.equal(resolveTapeSlug("../evil", "tape_01_sedna"), "tape-01");
  assert.equal(resolveTapeSlug("plans", "tape_01_sedna"), "tape-01");
  assert.equal(resolveTapeSlug("unlock", "tape_02_rose"), "tape-02");
  assert.equal(resolveTapeSlug("tape-custom-99", ""), "tape-custom-99");

  // 2c. Explicit STRIPE_CHECKOUT_UI_MODE=hosted_page fallback still returns branded redirect URL
  const hostedHandler = createStripeBillingHandlers({
    admin,
    stripeFactory: () => mockStripe,
    env: {
      STRIPE_SECRET_KEY: "sk_live_mock",
      STRIPE_PUBLISHABLE_KEY: "pk_live_mock",
      STRIPE_CHECKOUT_UI_MODE: "hosted_page",
      STRIPE_WEBHOOK_SECRET: "whsec_mock",
      STRIPE_PRICE_TAPE_01: "price_tape01"
    },
    nowFn: () => new Date("2026-12-21T19:00:00.000Z")
  }).handleRequest;
  const hostedRes = await runReq(hostedHandler, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-abc", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(hostedRes.status, 200);
  assert.equal(hostedRes.body.mode, "hosted_page");
  assert.equal(hostedRes.body.url, "https://checkout.stripe.com/c/pay/cs_live_123");
  assert.equal(capturedCheckoutParams.ui_mode, "hosted_page");
  assert.equal(capturedCheckoutParams.branding_settings.button_color, "#f59e0b");
  assert.deepEqual(capturedCheckoutParams.branding_settings.icon, {
    type: "url",
    url: "https://genesisrpg.com/images/favicon/android-chrome-512x512.png"
  });
  assert.equal(
    capturedCheckoutParams.success_url,
    "https://genesisrpg.com/tapes/tape-01?session=sess-abc&checkout=success"
  );
  assert.equal(
    capturedCheckoutParams.cancel_url,
    "https://genesisrpg.com/tapes/tape-01/unlock?session=sess-abc&checkout=cancelled"
  );

  // 2d. Missing STRIPE_PUBLISHABLE_KEY safely falls back to branded hosted_page
  const missingPkHandler = createStripeBillingHandlers({
    admin,
    stripeFactory: () => mockStripe,
    env: {
      STRIPE_SECRET_KEY: "sk_live_mock",
      STRIPE_WEBHOOK_SECRET: "whsec_mock",
      STRIPE_PRICE_TAPE_01: "price_tape01"
    },
    nowFn: () => new Date("2026-12-21T19:00:00.000Z")
  }).handleRequest;
  const missingPkRes = await runReq(missingPkHandler, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-abc", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(missingPkRes.status, 200);
  assert.equal(missingPkRes.body.mode, "hosted_page");
  assert.equal(missingPkRes.body.url, "https://checkout.stripe.com/c/pay/cs_live_123");
  assert.deepEqual(capturedCheckoutParams.branding_settings.icon, {
    type: "url",
    url: "https://genesisrpg.com/images/favicon/android-chrome-512x512.png"
  });

  // 3. Invalid webhook signature rejected with 400
  const badWebhook = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/webhook",
    rawBody: "{}",
    headers: { "stripe-signature": "bad-sig" }
  });
  assert.equal(badWebhook.status, 400);

  // 4. Valid checkout.session.completed webhook unlocks entitlement, flips session to Act II, and records revenue
  const eventPayload = JSON.stringify({
    id: "evt_live_001",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_live_123",
        mode: "payment",
        customer: "cus_live_99",
        amount_total: 599,
        total_details: { amount_tax: 29 },
        metadata: { uid: "user-1", sessionId: "sess-abc", tapeId: "tape_01_sedna", plan: "tape_01" }
      }
    }
  });

  const whRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/webhook",
    rawBody: eventPayload,
    headers: { "stripe-signature": "valid-sig" }
  });
  assert.equal(whRes.status, 200);

  const ent = db.store.get("tapeEntitlements/user-1");
  assert.equal(ent.active, true);
  assert.equal(ent.stripeCustomerId, "cus_live_99");

  const sess = db.store.get("tapeSessions/sess-abc");
  assert.equal(sess.isUnlockedSideB, true);
  assert.equal(sess.status, "ACTIVE");
  assert.equal(sess.currentNodeId, "act2_racine_cargo_bay");

  const rev = db.store.get("adminMetrics/tapeRevenue_2026-12-21");
  assert.equal(rev.grossUsd, 5.99);
  assert.equal(rev.ordersCount, 1);

  // 5. Replayed webhook is deduplicated (revenue NOT double-counted)
  const dupRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/webhook",
    rawBody: eventPayload,
    headers: { "stripe-signature": "valid-sig" }
  });
  assert.equal(dupRes.body.duplicate, true);
  assert.equal(db.store.get("adminMetrics/tapeRevenue_2026-12-21").ordersCount, 1);

  // 6. Billing portal works for customer
  const portalRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/portal",
    token: "user-token",
    body: { returnOrigin: "https://genesisrpg.com", tapeSlug: "tape-02" }
  });
  assert.equal(portalRes.status, 200);
  assert.equal(portalRes.body.url, "https://billing.stripe.com/session/bps_123");
  assert.equal(capturedPortalParams.return_url, "https://genesisrpg.com/tapes/tape-02");

  // 7. checkoutStarts funnel counter incremented for each checkout session created (3 calls above)
  const funnelDay = db.store.get("adminMetrics/tapeFunnel_2026-12-21");
  assert.ok(funnelDay.checkoutStarts >= 3);

  // 8. Tape 02 single-tape checkout & webhook unlock writes tape_02_rose into unlockedTapes
  db.store.set("tapeSessions/sess-rose-paywall", {
    sessionId: "sess-rose-paywall",
    tapeId: "tape_02_rose",
    memberUids: ["user-1"],
    isUnlockedSideB: false,
    status: "PAYWALL_SIDE_A",
    turnNumber: 2,
    activeTurnSlot: "broker",
    recentHistory: []
  });

  const t2CheckoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_02", sessionId: "sess-rose-paywall", tapeSlug: "tape-02", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(t2CheckoutRes.status, 200);
  assert.equal(capturedCheckoutParams.metadata.plan, "tape_02");
  assert.equal(capturedCheckoutParams.metadata.tapeId, "tape_02_rose");

  const t2EventPayload = JSON.stringify({
    id: "evt_live_t2_001",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_t2_123",
        mode: "payment",
        customer: "cus_live_99",
        amount_total: 599,
        total_details: { amount_tax: 0 },
        metadata: { uid: "user-1", sessionId: "sess-rose-paywall", tapeId: "tape_02_rose", plan: "tape_02" }
      }
    }
  });
  const t2WhRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/webhook",
    rawBody: t2EventPayload,
    headers: { "stripe-signature": "valid-sig" }
  });
  assert.equal(t2WhRes.status, 200);
  assert.ok(db.store.get("tapeEntitlements/user-1").unlockedTapes.includes("tape_02_rose"));
  const roseSess = db.store.get("tapeSessions/sess-rose-paywall");
  assert.equal(roseSess.isUnlockedSideB, true);
  assert.equal(roseSess.status, "ACTIVE");
  assert.equal(roseSess.currentNodeId, "act2_arboretum_vault");
});

test("stripeBilling logs structured Stripe error details and sanitizes player-facing checkout/portal errors", async () => {
  const db = createMockDb();
  const admin = createMockAdmin(db);

  assert.deepEqual(
    formatStripeErrorResponse({
      type: "StripeInvalidRequestError",
      statusCode: 400,
      requestId: "req_abc123",
      message: "You cannot set `icon` when `ui_mode` is `embedded_page`."
    }),
    {
      status: 400,
      error: "We couldn't start checkout right now. Please try again in a moment. (Ref: req_abc123)"
    }
  );
  assert.deepEqual(
    formatStripeErrorResponse({
      type: "StripeInvalidRequestError",
      requestId: "req_no_status",
      message: "bad param"
    }),
    {
      status: 400,
      error: "We couldn't start checkout right now. Please try again in a moment. (Ref: req_no_status)"
    }
  );
  assert.deepEqual(formatStripeErrorResponse(new Error("Internal secret detail")), {
    status: 500,
    error: "We hit a temporary error trying to start checkout. Please try again in a moment."
  });

  const loggedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...args) => loggedErrors.push(args);
  try {
    const failingStripe = {
      checkout: {
        sessions: {
          async create() {
            const err = new Error("You cannot set `icon` when `ui_mode` is `embedded_page`.");
            err.type = "StripeInvalidRequestError";
            err.code = "parameter_invalid_empty";
            err.statusCode = 400;
            err.requestId = "req_test_400";
            throw err;
          }
        }
      },
      billingPortal: {
        sessions: {
          async create() {
            throw new Error("Upstream connection reset");
          }
        }
      }
    };

    const { handleRequest } = createStripeBillingHandlers({
      admin,
      stripeFactory: () => failingStripe,
      env: {
        STRIPE_SECRET_KEY: "sk_test_mock",
        STRIPE_PUBLISHABLE_KEY: "pk_test_mock"
      }
    });

    const checkoutErrRes = await runReq(handleRequest, {
      method: "POST",
      path: "/api/stripe/checkout",
      token: "user-token",
      body: { plan: "tape_02", returnOrigin: "https://genesisrpg.com" }
    });
    assert.equal(checkoutErrRes.status, 400);
    assert.equal(
      checkoutErrRes.body.error,
      "We couldn't start checkout right now. Please try again in a moment. (Ref: req_test_400)"
    );
    assert.equal(checkoutErrRes.body.error.includes("`icon`"), false);
    assert.equal(checkoutErrRes.body.error.includes("embedded_page"), false);
    assert.deepEqual(loggedErrors[0], [
      "Stripe billing error:",
      {
        path: "/api/stripe/checkout",
        type: "StripeInvalidRequestError",
        code: "parameter_invalid_empty",
        statusCode: 400,
        requestId: "req_test_400",
        message: "You cannot set `icon` when `ui_mode` is `embedded_page`."
      }
    ]);

    db.store.set("tapeEntitlements/user-1", { stripeCustomerId: "cus_test_1" });
    const portalErrRes = await runReq(handleRequest, {
      method: "POST",
      path: "/api/stripe/portal",
      token: "user-token",
      body: { returnOrigin: "https://genesisrpg.com", tapeSlug: "tape-02" }
    });
    assert.equal(portalErrRes.status, 500);
    assert.equal(
      portalErrRes.body.error,
      "We hit a temporary error trying to open the billing portal. Please try again in a moment."
    );
    assert.equal(portalErrRes.body.error.includes("Upstream connection reset"), false);
  } finally {
    console.error = originalConsoleError;
  }
});
