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
  const { handleRequest } = createTapeOrchestratorHandlers({
    admin,
    nowFn: () => new Date("2026-12-21T18:00:00.000Z"),
    callMotherFn: async () => ({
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
    })
  });

  // 1. Create session as anonymous user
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
  assert.ok(turnRes.body.estimatedTurnCostUsd > 0);

  // Verify near real-time cost rollup was written to adminMetrics
  const dayMetric = db.store.get("adminMetrics/tapeUsage_2026-12-21");
  assert.equal(dayMetric.hostedTurns, 1);
  assert.equal(dayMetric.promptTokens, 2500);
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
