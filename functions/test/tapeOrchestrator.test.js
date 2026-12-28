const test = require("node:test");
const assert = require("node:assert/strict");
const { createTapeOrchestratorHandlers } = require("../src/tapeOrchestrator");

function createMockFirestore() {
  const store = new Map();
  const makeDocRef = (col, id) => {
    const key = `${col}/${id}`;
    return {
      async get() {
        const val = store.get(key);
        return { exists: val !== undefined, data: () => (val ? structuredClone(val) : undefined) };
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
    collection: (col) => ({
      doc: (id) => makeDocRef(col, id)
    })
  };
}

function createMockAdmin(db, uid = "anon-user-1") {
  return {
    firestore: Object.assign(() => db, {
      FieldValue: {
        increment: (n) => ({ __inc: n })
      }
    }),
    auth: () => ({
      async verifyIdToken(token) {
        if (token === "valid-anon") {
          return { uid, firebase: { sign_in_provider: "anonymous" } };
        }
        if (token === "valid-user") {
          return { uid: "reg-user-2", name: "Kevin", firebase: { sign_in_provider: "google.com" } };
        }
        throw new Error("invalid");
      }
    })
  };
}

function runReq(handler, { method, path, token, body, headers = {} }) {
  return new Promise((resolve) => {
    const resHeaders = {};
    const res = {
      statusCode: 200,
      set(k, v) {
        resHeaders[k.toLowerCase()] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(obj) {
        resolve({ status: this.statusCode, headers: resHeaders, body: obj });
      },
      send(text) {
        resolve({ status: this.statusCode, headers: resHeaders, text });
      }
    };
    const req = {
      method,
      path,
      body,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers
      }
    };
    handler(req, res);
  });
}

test("tapeOrchestrator creates session, joins Co-op by 4-letter code, executes turn, tracks real-time AI cost, and renders share SVG", async () => {
  const db = createMockFirestore();
  const admin = createMockAdmin(db);
  const modelCalls = [];
  const { handleRequest } = createTapeOrchestratorHandlers({
    admin,
    nowFn: () => new Date("2026-12-21T18:00:00.000Z"),
    callMotherFn: async ({ model, userPrompt }) => {
      modelCalls.push({ model, isParse: String(userPrompt || "").includes("Parse this player's") });
      if (String(userPrompt || "").includes("Parse this player's")) {
        return {
          parsed: {
            label: "Vent coolant conduit",
            actorSlot: "krane",
            skillKey: "nerve",
            situationalMod: 0,
            requiredLimbs: ["rArm"]
          },
          usage: {
            promptTokenCount: 1000,
            cachedContentTokenCount: 0,
            candidatesTokenCount: 100
          }
        };
      }
      return {
        parsed: {
          narration: "Cold relays snap shut across the bridge as the SOS carrier wave stabilizes.",
          ambientCue: "DRONE",
          suggestedActions: []
        },
        usage: {
          promptTokenCount: 2500,
          cachedContentTokenCount: 1500,
          candidatesTokenCount: 200
        }
      };
    }
  });

  // 1. Create session as anonymous user — Tape 01 is full free funnel (isUnlockedSideB: true)
  const created = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/session",
    token: "valid-anon",
    body: { tapeId: "tape_01_sedna", hostSlot: "krane" }
  });
  assert.equal(created.status, 200);
  const session = created.body.session;
  assert.equal(session.shipJoinCode.length, 4);
  assert.equal(session.crew.krane.species, "Krane");
  assert.equal(session.isUnlockedSideB, true);

  // 2. Join as second player (registered user) via 4-letter ship code
  const joined = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/join",
    token: "valid-user",
    body: { shipJoinCode: session.shipJoinCode, slotId: "fenbin" }
  });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.assignedSlot, "fenbin");
  assert.ok(joined.body.session.memberUids.includes("reg-user-2"));

  // 3. Execute deterministic BUTTON turn
  const turnRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/turn",
    token: "valid-anon",
    body: {
      sessionId: session.sessionId,
      input: {
        type: "BUTTON",
        intent: session.suggestedActions[0]
      }
    }
  });
  assert.equal(turnRes.status, 200);
  assert.equal(turnRes.body.resolution.mathAudit.engine, "theEngine");
  // Narration uses gemini-3-flash-preview: uncached 1000 @ $0.50/1M ($0.0005) + cached 1500 @ $0.05/1M ($0.000075) + output 200 @ $3.00/1M ($0.0006) = $0.001175
  assert.equal(turnRes.body.estimatedTurnCostUsd, 0.001175);
  assert.deepEqual(modelCalls[0], { model: "gemini-3-flash-preview", isParse: false });

  // 3b. Execute FREEFORM stunt turn and verify parser routes to gemini-3.5-flash-lite
  const freeformRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/turn",
    token: "valid-anon",
    body: {
      sessionId: session.sessionId,
      input: {
        type: "FREEFORM",
        text: "Vent coolant conduit across the bulkhead",
        actorSlot: "krane"
      }
    }
  });
  assert.equal(freeformRes.status, 200);
  assert.deepEqual(modelCalls[1], { model: "gemini-3.5-flash-lite", isParse: true });
  assert.deepEqual(modelCalls[2], { model: "gemini-3-flash-preview", isParse: false });
  // Parse cost (gemini-3.5-flash-lite): 1000 @ $0.30/1M ($0.0003) + 100 @ $2.50/1M ($0.00025) = $0.00055
  // Total = $0.00055 + $0.001175 = $0.001725
  assert.equal(freeformRes.body.estimatedTurnCostUsd, 0.001725);

  // Verify near real-time cost rollup was written to adminMetrics
  const dayMetric = db.store.get("adminMetrics/tapeUsage_2026-12-21");
  assert.equal(dayMetric.hostedTurns, 2);
  assert.equal(dayMetric.promptTokens, 6000);
  assert.ok(dayMetric.estimatedCostUsd > 0);

  // 4. Unlock Side B fails for anonymous (403) and unentitled user (402), succeeds once entitled
  const anonUnlock = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/unlock",
    token: "valid-anon",
    body: { sessionId: session.sessionId }
  });
  assert.equal(anonUnlock.status, 403);

  const unpaidUnlock = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/unlock",
    token: "valid-user",
    body: { sessionId: session.sessionId }
  });
  assert.equal(unpaidUnlock.status, 402);

  db.store.set("tapeEntitlements/reg-user-2", {
    uid: "reg-user-2",
    tier: "tape_01",
    active: true,
    unlockedTapes: ["tape_01_sedna"]
  });
  const regUnlock = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/unlock",
    token: "valid-user",
    body: { sessionId: session.sessionId }
  });
  assert.equal(regUnlock.status, 200);
  assert.equal(regUnlock.body.unlocked, true);

  // 5. Public social share SVG card renders cleanly
  const svgRes = await runReq(handleRequest, {
    method: "GET",
    path: `/api/tape/share-image/${session.sessionId}`
  });
  assert.equal(svgRes.status, 200);
  assert.ok(svgRes.text.includes("DEAD SIGNAL AT SEDNA"));
  assert.ok(svgRes.text.includes("SEC. KRANE"));
});

test("tapeOrchestrator handles zero-PII feedback, rate limiting, funnel beacons, and official Tape 02 Side B paywall", async () => {
  const db = createMockFirestore();
  const admin = createMockAdmin(db);
  const { handleRequest } = createTapeOrchestratorHandlers({
    admin,
    nowFn: () => new Date("2026-12-28T20:00:00.000Z"),
    callMotherFn: async () => ({
      parsed: {
        narration: "CONCIERGE chimes over the gala floor as champagne glasses tremor.",
        ambientCue: "DRONE",
        suggestedActions: []
      },
      usage: { promptTokenCount: 500, cachedContentTokenCount: 200, candidatesTokenCount: 80 }
    })
  });

  // 1. Official catalog exposes both tape-01 (free full tape) and tape-02 (Side B gated) with bespoke WebP hero art
  const catRes = await runReq(handleRequest, { method: "GET", path: "/api/tape/catalog" });
  assert.equal(catRes.status, 200);
  const tape01Entry = catRes.body.tapes.find((t) => t.slug === "tape-01");
  assert.equal(tape01Entry.isFreeFullTape, true);
  assert.equal(tape01Entry.image, "/images/tapes/tape-01-act1-bridge-sos.webp");
  const tape02Entry = catRes.body.tapes.find((t) => t.slug === "tape-02");
  assert.ok(tape02Entry);
  assert.equal(tape02Entry.isOfficialBuiltIn, true);
  assert.equal(tape02Entry.isFreeFullTape, false);
  assert.equal(tape02Entry.image, "/images/tapes/tape-02-act1-promenade-gala.webp");
  assert.equal(tape02Entry.visibility, "published");

  // 2. Tape 02 session boots with dynamic heist crew slots and enforces Side B paywall (NOT custom bypass)
  const created = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/session",
    token: "valid-anon",
    body: { tapeId: "tape-02" }
  });
  assert.equal(created.status, 200);
  const session = created.body.session;
  assert.equal(session.tapeId, "tape_02_rose");
  assert.equal(session.isCustomTape, false);
  assert.equal(session.isUnlockedSideB, false);
  assert.ok(session.crew.botanist);
  assert.ok(session.crew.broker);

  // Preview & join work with Tape 02 custom crew slots
  const previewRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/preview",
    token: "valid-user",
    body: { shipJoinCode: session.shipJoinCode }
  });
  assert.equal(previewRes.status, 200);
  assert.equal(previewRes.body.crew.length, 4);

  const joinRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/join",
    token: "valid-user",
    body: { shipJoinCode: session.shipJoinCode, slotId: "broker" }
  });
  assert.equal(joinRes.status, 200);
  assert.equal(joinRes.body.assignedSlot, "broker");

  // Tape 01 entitlement must NOT unlock Tape 02
  db.store.set("tapeEntitlements/reg-user-2", {
    uid: "reg-user-2",
    tier: "tape_01",
    active: true,
    unlockedTapes: ["tape_01_sedna"]
  });
  const wrongTapeUnlock = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/unlock",
    token: "valid-user",
    body: { sessionId: session.sessionId }
  });
  assert.equal(wrongTapeUnlock.status, 402);

  // Tape 02 entitlement unlocks Tape 02 Side B cleanly
  db.store.set("tapeEntitlements/reg-user-2", {
    uid: "reg-user-2",
    tier: "tape_02",
    active: true,
    unlockedTapes: ["tape_02_rose"]
  });
  const rightTapeUnlock = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/unlock",
    token: "valid-user",
    body: { sessionId: session.sessionId }
  });
  assert.equal(rightTapeUnlock.status, 200);
  assert.equal(rightTapeUnlock.body.unlocked, true);

  // 3. Unauthenticated funnel beacon increments paywallViews and source bucket
  const evRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/event",
    body: { event: "paywall_view", source: "shelf_header", tapeId: "tape_02_rose" }
  });
  assert.equal(evRes.status, 200);
  const badEvRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/event",
    body: { event: "invalid_event" }
  });
  assert.equal(badEvRes.status, 400);

  const funnelDoc = db.store.get("adminMetrics/tapeFunnel_2026-12-28");
  assert.equal(funnelDoc.paywallViews, 1);
  assert.equal(funnelDoc.source_shelf_header, 1);

  // 4. Unauthenticated feedback endpoint validates enums, caps comment to 500 chars, stores zero PII, and rate limits at 5/hr
  const badFb = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/feedback",
    body: { rating: "amazing", placement: "unlock_page" }
  });
  assert.equal(badFb.status, 400);

  const longComment = "A".repeat(600);
  const fbRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/feedback",
    body: {
      tapeId: "tape_02_rose",
      sessionId: session.sessionId,
      placement: "unlock_page",
      rating: "okay",
      reasonTag: "price",
      comment: longComment
    }
  });
  assert.equal(fbRes.status, 201);
  const savedFb = db.store.get(`tapeFeedback/${fbRes.body.feedbackId}`);
  assert.equal(savedFb.comment.length, 500);
  assert.equal(savedFb.rating, "okay");
  assert.equal(savedFb.reasonTag, "price");
  assert.equal(savedFb.uidHash, null);

  const fbRollup = db.store.get("adminMetrics/tapeFeedback_2026-12-28");
  assert.equal(fbRollup.totalCount, 1);
  assert.equal(fbRollup.okayCount, 1);
  assert.equal(fbRollup.reason_price, 1);

  // Hit rate limit (5 per hour per actor key)
  for (let i = 0; i < 4; i += 1) {
    const okRes = await runReq(handleRequest, {
      method: "POST",
      path: "/api/tape/feedback",
      body: {
        tapeId: "tape_02_rose",
        sessionId: session.sessionId,
        placement: "side_a_console",
        rating: "loved"
      }
    });
    assert.equal(okRes.status, 201);
  }
  const limitedRes = await runReq(handleRequest, {
    method: "POST",
    path: "/api/tape/feedback",
    body: {
      tapeId: "tape_02_rose",
      sessionId: session.sessionId,
      placement: "side_a_console",
      rating: "loved"
    }
  });
  assert.equal(limitedRes.status, 429);
});
