const test = require("node:test");
const assert = require("node:assert/strict");
const { createStripeBillingHandlers, resolveTapeSlug } = require("../src/stripeBilling");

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

test("stripeBilling creates Checkout with automatic_tax + promo codes, verifies webhooks, unlocks Side B, deduplicates events, and tracks revenue", async () => {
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
      STRIPE_WEBHOOK_SECRET: "whsec_mock",
      STRIPE_PRICE_TAPE_01: "price_tape01"
    },
    nowFn: () => new Date("2026-12-21T19:00:00.000Z")
  });

  // 1. Anonymous user rejected from checkout
  const anonRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "anon-token",
    body: { plan: "tape_01", sessionId: "sess-abc" }
  });
  assert.equal(anonRes.status, 403);

  // 2. Registered user creates Stripe Checkout session
  const checkoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-abc", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(checkoutRes.status, 200);
  assert.equal(checkoutRes.body.url, "https://checkout.stripe.com/c/pay/cs_live_123");
  assert.equal(capturedCheckoutParams.automatic_tax.enabled, true);
  assert.equal(capturedCheckoutParams.allow_promotion_codes, true);
  assert.equal(capturedCheckoutParams.line_items[0].price, "price_tape01");
  assert.equal(
    capturedCheckoutParams.success_url,
    "https://genesisrpg.com/tapes/tape-01?session=sess-abc&checkout=success"
  );
  assert.equal(
    capturedCheckoutParams.cancel_url,
    "https://genesisrpg.com/tapes/tape-01/unlock?session=sess-abc&checkout=cancelled"
  );

  // 2b. Custom tapeSlug parameterizes success/cancel URLs and blocks unsafe slugs
  const customCheckoutRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/stripe/checkout",
    token: "user-token",
    body: { plan: "tape_01", sessionId: "sess-rose", tapeSlug: "tape-02", returnOrigin: "https://genesisrpg.com" }
  });
  assert.equal(customCheckoutRes.status, 200);
  assert.equal(
    capturedCheckoutParams.success_url,
    "https://genesisrpg.com/tapes/tape-02?session=sess-rose&checkout=success"
  );
  assert.equal(
    capturedCheckoutParams.cancel_url,
    "https://genesisrpg.com/tapes/tape-02/unlock?session=sess-rose&checkout=cancelled"
  );
  assert.equal(resolveTapeSlug("../evil", "tape_01_sedna"), "tape-01");
  assert.equal(resolveTapeSlug("plans", "tape_01_sedna"), "tape-01");
  assert.equal(resolveTapeSlug("unlock", "tape_02_rose"), "tape-02");
  assert.equal(resolveTapeSlug("tape-custom-99", ""), "tape-custom-99");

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
});
