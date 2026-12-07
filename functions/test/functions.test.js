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
  const chain = {
    https: {
      onCall: (fn) => fn,
      onRequest: (fn) => fn,
      HttpsError
    },
    pubsub: {
      schedule: () => ({ onRun: (fn) => fn })
    }
  };
  return {
    https: chain.https,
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
