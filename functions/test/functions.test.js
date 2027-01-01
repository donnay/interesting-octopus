const test = require("node:test");
const assert = require("node:assert/strict");

const {
  escapeHtml,
  isStaffEmail,
  assertStaffAuth,
  resolveImageResponse
} = require("../src/shared");
const { createSendContactEmail } = require("../src/contact");
const { createSendTeamInviteEmail } = require("../src/teamInviteEmail");
const { createShareHandlers } = require("../src/shareMeta");
const { createPublicDirectoryFeed } = require("../src/directoryFeed");
const { createAdminHandlers } = require("../src/adminCleanup");
const { extractMcpTelemetryEvent } = require("../ga4MeasurementProtocol");

function createMockFunctions() {
  class HttpsError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }
  const pickHandler = (optsOrFn, maybeFn) => (typeof maybeFn === "function" ? maybeFn : optsOrFn);
  const chain = {
    https: {
      onCall: pickHandler,
      onRequest: pickHandler,
      HttpsError
    },
    scheduler: {
      onSchedule: pickHandler
    },
    pubsub: {
      schedule: () => ({ onRun: (fn) => fn })
    }
  };
  return {
    https: chain.https,
    scheduler: chain.scheduler,
    pubsub: chain.pubsub,
    runWith: () => chain
  };
}

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    redirectUrl: null,
    set(key, val) {
      headers[key] = val;
      return res;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    send(payload) {
      res.body = payload;
      return res;
    },
    json(payload) {
      res.body = payload;
      return res;
    },
    redirect(code, url) {
      res.statusCode = code;
      res.redirectUrl = url;
      return res;
    }
  };
  return res;
}

test("shared helpers escape HTML and enforce verified staff auth", () => {
  assert.equal(escapeHtml(`<script>"a" & 'b'</script>`), "&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;");
  assert.equal(isStaffEmail("admin@theengine.com"), true);
  assert.equal(isStaffEmail("kevindclarke@gmail.com"), true);
  assert.equal(isStaffEmail("player@example.com"), false);

  const mockFn = createMockFunctions();
  assert.throws(
    () => assertStaffAuth({ auth: null }, mockFn),
    (err) => err.code === "unauthenticated"
  );
  assert.throws(
    () =>
      assertStaffAuth(
        { auth: { token: { email: "admin@theengine.com", email_verified: false } } },
        mockFn
      ),
    (err) => err.code === "permission-denied"
  );
  assert.doesNotThrow(() =>
    assertStaffAuth(
      { auth: { token: { email: "admin@theengine.com", email_verified: true } } },
      mockFn
    )
  );
});

test("resolveImageResponse decodes data URLs and redirects relative paths", () => {
  const res1 = createMockRes();
  const handled1 = resolveImageResponse("data:image/png;base64,iVBORw0KGgo=", res1);
  assert.equal(handled1, true);
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.headers["Content-Type"], "image/png");
  assert.ok(Buffer.isBuffer(res1.body));

  const res2 = createMockRes();
  const handled2 = resolveImageResponse("/images/Human_grey.webp", res2);
  assert.equal(handled2, true);
  assert.equal(res2.statusCode, 302);
  assert.equal(res2.redirectUrl, "https://genesisrpg.com/images/Human_grey.webp");
});

test("sendContactEmail validates inputs and dispatches via Mailgun", async () => {
  const mockFn = createMockFunctions();
  let sentPayload = null;
  const mockMailgun = {
    client: () => ({
      messages: {
        create: async (domain, payload) => {
          sentPayload = { domain, payload };
          return { id: "msg-1" };
        }
      }
    })
  };
  const gaEvents = [];
  const fn = createSendContactEmail({
    functions: mockFn,
    mailgun: mockMailgun,
    sendServerGa4Event: async (_req, name, params) => gaEvents.push({ name, params })
  });

  await assert.rejects(
    () => fn._handler({ name: "", email: "", message: "" }, {}),
    (err) => err.code === "invalid-argument"
  );

  process.env.MAILGUN_API_KEY = "test-key";
  process.env.MAILGUN_DOMAIN = "mg.genesisrpg.com";
  process.env.MAILGUN_REGION = "US";

  const result = await fn._handler(
    { name: "Nixole", email: "nixole@example.com", message: "Report from Carakuss." },
    { rawRequest: {} }
  );
  assert.deepEqual(result, { success: true });
  assert.equal(sentPayload.domain, "mg.genesisrpg.com");
  assert.equal(sentPayload.payload["h:Reply-To"], "nixole@example.com");
  assert.equal(gaEvents.length, 1);
  assert.equal(gaEvents[0].name, "contact_form_submit");
});

test("characterShareMeta renders Open Graph metadata with escaped character name", async () => {
  const mockFn = createMockFunctions();
  const mockAdmin = {
    firestore: () => ({
      collection: () => ({
        doc: () => ({
          get: async () => ({
            exists: true,
            id: "char-1",
            data: () => ({
              name: "Voss <Captain>",
              raceName: "Human",
              vitals: { occupationName: "Scout", age: 29 },
              attributes: { ps: 60, ag: 70, co: 65, pr: 55, ws: 50 },
              imageUrl: "/images/Human_grey.webp"
            })
          })
        })
      })
    })
  };

  const { characterShareMeta } = createShareHandlers({
    functions: mockFn,
    admin: mockAdmin,
    findCanonicalPersonality: () => null,
    mergeSingleCanonicalWithOverride: (c) => c,
    isRecordSoftDeleted: () => false,
    classifyClientFamily: () => "browser",
    sendServerGa4Event: async () => {}
  });

  const req = {
    path: "/share/char-1",
    originalUrl: "/share/char-1",
    query: {},
    headers: { "user-agent": "Discordbot" }
  };
  const res = createMockRes();
  await characterShareMeta._handler(req, res);

  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Voss &lt;Captain&gt;/);
  assert.match(res.body, /og:image" content="https:\/\/genesisrpg\.com\/images\/Human_grey\.webp"/);
});

test("publicDirectoryFeed rejects POST and strips inline base64 portraits", async () => {
  const mockFn = createMockFunctions();
  const mockAdmin = {
    firestore: () => ({
      collection: () => ({
        orderBy: () => ({
          limit: () => ({
            get: async () => ({
              docs: [
                {
                  id: "char-b64",
                  data: () => ({
                    name: "B64 Hero",
                    imageUrl: "data:image/webp;base64,UklGRh4AAABXRUJQ",
                    updatedAt: { _seconds: 1700000000 }
                  })
                }
              ]
            })
          })
        })
      })
    })
  };

  const feed = createPublicDirectoryFeed({
    functions: mockFn,
    admin: mockAdmin,
    findCanonicalPersonality: () => null,
    mergeSingleCanonicalWithOverride: (c) => c,
    mergeCanonicalWithPublicCharacters: (docs) => docs,
    isRecordSoftDeleted: () => false
  });

  const postRes = createMockRes();
  await feed._handler({ method: "POST", query: {} }, postRes);
  assert.equal(postRes.statusCode, 405);

  const getRes = createMockRes();
  await feed._handler({ method: "GET", query: { type: "characters" } }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.body.characters[0].imageUrl, "/machina/share-image/char-b64?v=1700000000");
});

test("admin handlers enforce staff clearance before running cleanup", async () => {
  const mockFn = createMockFunctions();
  const { runAnonymousRecordCleanup } = createAdminHandlers({
    functions: mockFn,
    admin: {
      firestore: () => ({}),
      auth: () => ({})
    },
    cleanupAnonymousRecords: async () => ({ softDeleted: 1, purged: 0 }),
    mergeCanonicalWithPublicCharacters: (d) => d
  });

  await assert.rejects(
    () =>
      runAnonymousRecordCleanup._handler(
        {},
        { auth: { token: { email: "user@example.com", email_verified: true } } }
      ),
    (err) => err.code === "permission-denied"
  );
});

test("functions/index.js loads cleanly and exports all 10 expected Cloud Functions", () => {
  const indexExports = require("../index.js");
  const expected = [
    "sendContactEmail",
    "characterShareMeta",
    "characterShareImage",
    "teamShareMeta",
    "teamShareImage",
    "publicDirectoryFeed",
    "getAdminOverview",
    "scheduledAnonymousRecordCleanup",
    "runAnonymousRecordCleanup",
    "genesisMcpDemo"
  ];
  for (const name of expected) {
    assert.equal(typeof indexExports[name], "function", `Expected export ${name} to be a function`);
  }
});

test("extractMcpTelemetryEvent captures tools/list, resources/list, and prompts/list discovery", () => {
  for (const rpcMethod of ["tools/list", "resources/list", "prompts/list"]) {
    const evt = extractMcpTelemetryEvent({
      method: "POST",
      headers: { "user-agent": "claude-code/1.0" },
      body: { jsonrpc: "2.0", id: 1, method: rpcMethod }
    });
    assert.equal(evt.eventName, "mcp_discovery");
    assert.equal(evt.params.mcp_method, rpcMethod);
    assert.equal(evt.params.mcp_client, "claude");
  }
});

test("extractMcpTelemetryEvent filters automated directory probes while keeping real tool calls", () => {
  assert.equal(
    extractMcpTelemetryEvent({
      method: "POST",
      headers: { "user-agent": "Go-http-client/2.0" },
      body: { jsonrpc: "2.0", id: 1, method: "initialize" }
    }),
    null
  );
  assert.equal(
    extractMcpTelemetryEvent({
      method: "POST",
      headers: {},
      body: { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "__verifymcp_auth_probe_123__" } }
    }),
    null
  );
  const genuineCall = extractMcpTelemetryEvent({
    method: "POST",
    headers: { "user-agent": "CustomClient/1.0" },
    body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "carakuss_execute_action" } }
  });
  assert.equal(genuineCall.eventName, "mcp_tool_call");
  assert.equal(genuineCall.params.mcp_tool, "carakuss_execute_action");
});

test("characterShareMeta records record_found true/false on share_link_unfurl", async () => {
  const mockFn = createMockFunctions();
  const gaEvents = [];
  const createShare = (exists) =>
    createShareHandlers({
      functions: mockFn,
      admin: {
        firestore: () => ({
          collection: () => ({
            doc: () => ({
              get: async () => ({
                exists,
                id: "char-x",
                data: () => ({ name: "Test Operative", raceName: "Human" })
              })
            })
          })
        })
      },
      findCanonicalPersonality: () => null,
      mergeSingleCanonicalWithOverride: (c) => c,
      isRecordSoftDeleted: () => false,
      classifyClientFamily: () => "social_crawler",
      sendServerGa4Event: async (_req, name, params) => gaEvents.push({ name, params })
    });

  await createShare(true).characterShareMeta._handler(
    { path: "/share/char-x", originalUrl: "/share/char-x", query: {}, headers: { "user-agent": "Discordbot" } },
    createMockRes()
  );
  await createShare(false).characterShareMeta._handler(
    { path: "/share/missing", originalUrl: "/share/missing", query: {}, headers: { "user-agent": "Discordbot" } },
    createMockRes()
  );

  assert.equal(gaEvents.length, 2);
  assert.equal(gaEvents[0].params.record_found, true);
  assert.equal(gaEvents[1].params.record_found, false);
});

test("publicDirectoryFeed emits directory_feed_fetch on GET and skips POST", async () => {
  const mockFn = createMockFunctions();
  const gaEvents = [];
  const mockAdmin = {
    firestore: () => ({
      collection: () => ({
        orderBy: () => ({
          limit: () => ({
            get: async () => ({ docs: [] })
          })
        })
      })
    })
  };
  const feed = createPublicDirectoryFeed({
    functions: mockFn,
    admin: mockAdmin,
    findCanonicalPersonality: () => null,
    mergeSingleCanonicalWithOverride: (c) => c,
    mergeCanonicalWithPublicCharacters: (docs) => docs,
    isRecordSoftDeleted: () => false,
    classifyClientFamily: () => "browser",
    sendServerGa4Event: async (_req, name, params) => gaEvents.push({ name, params })
  });

  await feed._handler({ method: "POST", query: {}, headers: {} }, createMockRes());
  await feed._handler({ method: "GET", query: { type: "characters" }, headers: {} }, createMockRes());

  assert.equal(gaEvents.length, 1);
  assert.equal(gaEvents[0].name, "directory_feed_fetch");
  assert.equal(gaEvents[0].params.feed_type, "characters");
  assert.equal(gaEvents[0].params.http_status, 200);
});

test("sendContactEmail emits contact_form_error when Mailgun rejects", async () => {
  const mockFn = createMockFunctions();
  const gaEvents = [];
  const fn = createSendContactEmail({
    functions: mockFn,
    mailgun: {
      client: () => ({
        messages: {
          create: async () => {
            const err = new Error("Service Unavailable");
            err.status = 503;
            throw err;
          }
        }
      })
    },
    sendServerGa4Event: async (_req, name, params) => gaEvents.push({ name, params })
  });

  process.env.MAILGUN_API_KEY = "test-key";
  process.env.MAILGUN_DOMAIN = "mg.genesisrpg.com";

  await assert.rejects(
    () => fn._handler({ name: "Nixole", email: "nixole@example.com", message: "Help" }, { rawRequest: {} }),
    (err) => err.code === "internal"
  );
  assert.equal(gaEvents.length, 1);
  assert.equal(gaEvents[0].name, "contact_form_error");
  assert.equal(gaEvents[0].params.http_status, 503);
});

test("sendTeamInviteEmail enforces auth, ownership, pending invite, and sends via Mailgun", async () => {
  const mockFn = createMockFunctions();
  const sentMessages = [];
  const gaEvents = [];

  const mockAdmin = {
    firestore: () => ({
      collection: () => ({
        doc: (id) => ({
          get: async () => ({
            exists: id === "team-1",
            data: () => ({
              name: "E.S. Icarus Boarding Squad",
              ownerId: "owner-uid",
              invitations: [
                {
                  id: "inv_1",
                  targetEmail: "recruit@example.com",
                  invitedBy: "leader@genesisrpg.com",
                  status: "pending"
                }
              ]
            })
          })
        })
      })
    })
  };

  const fn = createSendTeamInviteEmail({
    functions: mockFn,
    admin: mockAdmin,
    mailgun: {
      client: () => ({
        messages: {
          create: async (domain, msg) => {
            sentMessages.push({ domain, msg });
            return { id: "mg-invite-123" };
          }
        }
      })
    },
    sendServerGa4Event: async (_req, name, params) => gaEvents.push({ name, params })
  });

  process.env.MAILGUN_API_KEY = "test-key";
  process.env.MAILGUN_DOMAIN = "mg.genesisrpg.com";

  // 1. Unauthenticated caller rejected
  await assert.rejects(
    () => fn._handler({ teamId: "team-1", targetEmail: "recruit@example.com" }, {}),
    (err) => err.code === "unauthenticated"
  );

  // 2. Anonymous caller rejected
  await assert.rejects(
    () =>
      fn._handler(
        { teamId: "team-1", targetEmail: "recruit@example.com" },
        { auth: { uid: "anon-1", token: { firebase: { sign_in_provider: "anonymous" } } } }
      ),
    (err) => err.code === "permission-denied"
  );

  // 3. Non-owner caller rejected
  await assert.rejects(
    () =>
      fn._handler(
        { teamId: "team-1", targetEmail: "recruit@example.com" },
        { auth: { uid: "other-uid", token: { email: "other@example.com", firebase: { sign_in_provider: "password" } } } }
      ),
    (err) => err.code === "permission-denied"
  );

  // 4. Missing pending invitation rejected
  await assert.rejects(
    () =>
      fn._handler(
        { teamId: "team-1", targetEmail: "uninvited@example.com" },
        { auth: { uid: "owner-uid", token: { email: "leader@genesisrpg.com", firebase: { sign_in_provider: "google.com" } } } }
      ),
    (err) => err.code === "failed-precondition"
  );

  // 5. Valid owner + matching pending invitation sends Mailgun email & logs GA4 event
  const res = await fn._handler(
    { teamId: "team-1", targetEmail: "RECRUIT@example.com" },
    {
      auth: {
        uid: "owner-uid",
        token: {
          name: "Captain Vance",
          email: "leader@genesisrpg.com",
          firebase: { sign_in_provider: "google.com" }
        }
      },
      rawRequest: {}
    }
  );

  assert.deepEqual(res, { success: true, id: "mg-invite-123" });
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].domain, "mg.genesisrpg.com");
  assert.deepEqual(sentMessages[0].msg.to, ["recruit@example.com"]);
  assert.match(sentMessages[0].msg.subject, /E\.S\. Icarus Boarding Squad/);
  assert.match(sentMessages[0].msg.html, /https:\/\/genesisrpg\.com\/machina\/teams/);
  assert.equal(sentMessages[0].msg["h:Reply-To"], "leader@genesisrpg.com");
  assert.equal(gaEvents.length, 1);
  assert.equal(gaEvents[0].name, "squad_invite_email_sent");
});

test("getAdminUsageMetrics enforces staff auth, aggregates Cloud Monitoring metrics, caches 5m, and estimates Blaze cost", async () => {
  const { createAdminUsageHandlers, estimateBlazeCosts } = require("../src/adminUsage");

  let fetchCalls = 0;
  const mockFetch = async (url) => {
    fetchCalls += 1;
    const decoded = decodeURIComponent(url);
    let timeSeries = [];

    if (decoded.includes("run.googleapis.com/request_count")) {
      timeSeries = [
        {
          resource: { labels: { service_name: "genesismcpdemo" } },
          metric: { labels: { response_code_class: "2xx" } },
          points: [{ value: { int64Value: "120" } }, { value: { int64Value: "30" } }]
        },
        {
          resource: { labels: { service_name: "genesismcpdemo" } },
          metric: { labels: { response_code_class: "4xx" } },
          points: [{ value: { int64Value: "10" } }]
        }
      ];
    } else if (decoded.includes("run.googleapis.com/container/billable_instance_time")) {
      timeSeries = [
        {
          resource: { labels: { service_name: "genesismcpdemo" } },
          points: [{ value: { doubleValue: 45.6 } }]
        }
      ];
    } else if (decoded.includes("cloudfunctions.googleapis.com/function/execution_count")) {
      timeSeries = [
        {
          resource: { labels: { function_name: "getAdminOverview" } },
          metric: { labels: { status: "ok" } },
          points: [{ value: { int64Value: "25" } }]
        },
        {
          resource: { labels: { function_name: "sendTeamInviteEmail" } },
          metric: { labels: { status: "error" } },
          points: [{ value: { int64Value: "2" } }]
        }
      ];
    } else if (decoded.includes("firestore.googleapis.com/document/read_count")) {
      timeSeries = [{ points: [{ value: { int64Value: "4200" } }] }];
    } else if (decoded.includes("firestore.googleapis.com/document/write_count")) {
      timeSeries = [{ points: [{ value: { int64Value: "150" } }] }];
    } else if (decoded.includes("firestore.googleapis.com/document/delete_count")) {
      timeSeries = [{ points: [{ value: { int64Value: "12" } }] }];
    } else if (decoded.includes("storage.googleapis.com/storage/total_bytes")) {
      timeSeries = [
        {
          resource: { labels: { bucket_name: "genesisrpg-site.firebasestorage.app" } },
          points: [{ value: { doubleValue: 6343884 } }, { value: { doubleValue: 43747758 } }]
        }
      ];
    }

    return {
      ok: true,
      status: 200,
      json: async () => ({ timeSeries })
    };
  };

  let fakeNowMs = Date.parse("2026-12-08T17:00:00Z");
  const { getAdminUsageMetrics } = createAdminUsageHandlers({
    functions: createMockFunctions(),
    fetchImpl: mockFetch,
    getAccessToken: async () => "fake-token",
    projectId: "genesisrpg-site",
    nowFn: () => new Date(fakeNowMs)
  });

  // 1. Unauthenticated caller rejected
  await assert.rejects(
    () => getAdminUsageMetrics._handler({ window: "mtd" }, {}),
    (err) => err.code === "unauthenticated"
  );

  // 2. Non-staff caller rejected
  await assert.rejects(
    () =>
      getAdminUsageMetrics._handler(
        { window: "mtd" },
        { auth: { uid: "u1", token: { email: "player@example.com" } } }
      ),
    (err) => err.code === "permission-denied"
  );

  // 3. Staff caller gets aggregated metrics
  const staffCtx = {
    auth: { uid: "admin-1", token: { email: "kevindclarke@gmail.com", email_verified: true } }
  };
  const result = await getAdminUsageMetrics._handler({ window: "mtd" }, staffCtx);

  assert.equal(result.cached, false);
  assert.equal(result.window, "mtd");
  assert.equal(result.agent.requests, 160);
  assert.equal(result.agent.clientErrors, 10);
  assert.equal(result.agent.billableSeconds, 46);
  assert.equal(result.functions.totalInvocations, 27);
  assert.equal(result.functions.errorInvocations, 2);
  assert.equal(result.firestore.reads, 4200);
  assert.equal(result.firestore.writes, 150);
  assert.equal(result.firestore.deletes, 12);
  assert.equal(result.storage.totalBytes, 6343884);
  assert.equal(result.cost.totalEstimatedUsd, 0);
  assert.equal(fetchCalls, 7);

  // 4. Second call within 5m hits cache
  const cachedRes = await getAdminUsageMetrics._handler({ window: "mtd" }, staffCtx);
  assert.equal(cachedRes.cached, true);
  assert.equal(fetchCalls, 7);

  // 5. forceRefresh bypasses cache
  const freshRes = await getAdminUsageMetrics._handler({ window: "mtd", forceRefresh: true }, staffCtx);
  assert.equal(freshRes.cached, false);
  assert.equal(fetchCalls, 14);

  // 6. Verify Blaze overage math when exceeding free tier
  const overage = estimateBlazeCosts({
    daysInWindow: 30,
    agentRequests: 2_500_000,
    agentBillableSeconds: 200_000,
    functionInvocations: 500_000,
    firestoreReads: 2_500_000, // 1.5M free (50k * 30), 1M billable => $0.60
    firestoreWrites: 0,
    firestoreDeletes: 0,
    storageBytes: 15 * 1024 * 1024 * 1024 // 10 GiB overage => $0.26
  });
  assert.ok(overage.breakdown.firestoreUsd > 0.59 && overage.breakdown.firestoreUsd < 0.61);
  assert.ok(overage.breakdown.storageUsd > 0.25 && overage.breakdown.storageUsd < 0.27);
  assert.ok(overage.breakdown.agentAndFunctionsUsd > 0.8);
  assert.ok(overage.totalEstimatedUsd > 1.7);
});

test("tapeOrchestrator: Hybrid Firestore custom tapes enforce visibility & BYOK/Uplink cost guard", async () => {
  const { createTapeOrchestratorHandlers } = require("../src/tapeOrchestrator");

  const store = {
    tapes_catalog: {
      "tape-03-europa": {
        id: "tape-03-europa",
        tapeSlug: "tape-03-europa",
        title: "Europa Drift",
        subtitle: "Custom Community Cartridge",
        summary: "Survive an orbital mining rig failure above Europa.",
        visibility: "published",
        ownerUid: "author-1",
        tapeCartridge: {
          tapeId: "tape_03_europa",
          slug: "tape-03-europa",
          code: "TAPE 03",
          title: "EUROPA DRIFT",
          subtitle: "Custom Cartridge",
          initialNodeId: "act1_open",
          maxOxygenTicks: 20,
          maxTurns: 40,
          openingNarration: "Ice dust pelts the hull.",
          cachedSystemLore: "You are MOTHER.",
          crewTemplates: {
            krane: {
              slotId: "krane",
              species: "Krane",
              role: "Breacher",
              callsign: "SEC. KRANE",
              portraitUrl: "/images/Krane_grey.webp",
              alienEdgeName: "Shield",
              alienEdgeSummary: "Blocks one hit.",
              agenda: "Survive",
              skills: { tech: 50, orbital: 50, sensors: 50, stealth: 50, aim: 70, brawl: 70, zerog: 60, piloting: 50, medicine: 50, nerve: 70 },
              inventory: ["Vacc Suit"]
            }
          },
          nodes: {
            act1_open: {
              nodeId: "act1_open",
              act: 1,
              locationLabel: "RIG BRIDGE",
              objectiveBrief: "Restore power.",
              hazards: [],
              enemies: [],
              defaultActions: [
                { id: "a1", label: "Scan", actorSlot: "krane", skillKey: "sensors", situationalMod: 0, requiredLimbs: ["head"], oxygenCost: 1 }
              ],
              exitTriggers: []
            }
          }
        }
      },
      "tape-secret-draft": {
        id: "tape-secret-draft",
        tapeSlug: "tape-secret-draft",
        title: "Secret Draft",
        visibility: "draft",
        ownerUid: "author-1",
        tapeCartridge: { tapeId: "tape_secret_draft", initialNodeId: "n1", nodes: { n1: { nodeId: "n1", act: 1, defaultActions: [], exitTriggers: [] } }, crewTemplates: {} }
      }
    },
    tapeSessions: {},
    tapeJoinCodes: {},
    tapeEntitlements: {},
    adminMetrics: {}
  };

  const mockAdmin = {
    auth: () => ({
      verifyIdToken: async (tok) => {
        if (tok === "anon-token") return { uid: "anon-1", firebase: { sign_in_provider: "anonymous" } };
        if (tok === "staff-token") return { uid: "staff-1", email: "kevin@theengine.com", email_verified: true, firebase: { sign_in_provider: "google.com" } };
        return null;
      }
    }),
    firestore: Object.assign(
      () => ({
        collection: (col) => ({
          doc: (id) => ({
            get: async () => ({
              exists: Boolean(store[col]?.[id]),
              id,
              data: () => store[col]?.[id]
            }),
            set: async (data) => {
              store[col] = store[col] || {};
              store[col][id] = { ...(store[col][id] || {}), ...data };
            }
          }),
          limit: () => ({
            get: async () => {
              const entries = Object.entries(store[col] || {});
              return {
                forEach: (fn) => entries.forEach(([id, d]) => fn({ id, data: () => d }))
              };
            }
          })
        })
      }),
      { FieldValue: { increment: (n) => n, serverTimestamp: () => "TS" } }
    )
  };

  const { handleRequest } = createTapeOrchestratorHandlers({ admin: mockAdmin });
  const call = async (method, path, headers = {}, body = {}) => {
    let statusCode = 200;
    let jsonBody = null;
    const res = {
      set: () => {},
      status: (c) => {
        statusCode = c;
        return res;
      },
      json: (j) => {
        jsonBody = j;
      },
      send: (s) => {
        jsonBody = s;
      }
    };
    await handleRequest({ method, path, headers, body }, res);
    return { statusCode, jsonBody };
  };

  // 1. Public GET /api/tape/catalog returns built-in Tape 01 + published custom tape, hiding drafts
  const catPublic = await call("GET", "/api/tape/catalog");
  assert.equal(catPublic.statusCode, 200);
  assert.equal(catPublic.jsonBody.tapes.some((t) => t.slug === "tape-01"), true);
  assert.equal(catPublic.jsonBody.tapes.some((t) => t.slug === "tape-03-europa"), true);
  assert.equal(catPublic.jsonBody.tapes.some((t) => t.slug === "tape-secret-draft"), false);

  // 2. Anonymous user without BYOK or Uplink gets 402 CUSTOM_TAPE_REQUIRES_BYOK_OR_UPLINK
  const blocked = await call(
    "POST",
    "/api/tape/session",
    { authorization: "Bearer anon-token" },
    { tapeId: "tape-03-europa" }
  );
  assert.equal(blocked.statusCode, 402);
  assert.equal(blocked.jsonBody.code, "CUSTOM_TAPE_REQUIRES_BYOK_OR_UPLINK");

  // 3. Anonymous user WITH BYOK key can launch custom tape cleanly
  const allowedByok = await call(
    "POST",
    "/api/tape/session",
    { authorization: "Bearer anon-token", "x-genesis-gemini-key": "AIzaSyFakeTestKey12345" },
    { tapeId: "tape-03-europa" }
  );
  assert.equal(allowedByok.statusCode, 200);
  assert.equal(allowedByok.jsonBody.session.tapeId, "tape_03_europa");
  assert.equal(allowedByok.jsonBody.session.isCustomTape, true);

  // 4. Non-staff cannot access draft custom tape (403)
  const draftBlocked = await call(
    "POST",
    "/api/tape/session",
    { authorization: "Bearer anon-token", "x-genesis-gemini-key": "AIzaSyFakeTestKey12345" },
    { tapeId: "tape-secret-draft" }
  );
  assert.equal(draftBlocked.statusCode, 403);
});
