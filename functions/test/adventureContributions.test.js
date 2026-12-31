const test = require("node:test");
const assert = require("node:assert/strict");
const { createAdventureContributionHandlers, validateContributionPayload } = require("../src/adventureContributions");

function createMockFunctions() {
  class HttpsError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }
  return {
    runWith: () => ({
      https: {
        onCall: (fn) => fn
      }
    }),
    https: { HttpsError, onCall: (fn) => fn }
  };
}

function createMockAdmin(initialLimits = {}) {
  const store = new Map(Object.entries(initialLimits));
  return {
    firestore: () => ({
      collection: () => ({
        doc: (id) => ({
          get: async () => ({
            exists: store.has(id),
            data: () => store.get(id)
          }),
          set: async (val) => {
            store.set(id, val);
          }
        })
      })
    }),
    _store: store
  };
}

test("validateContributionPayload rejects missing scenes or tapeCartridge", () => {
  assert.ok(validateContributionPayload({ title: "Bad", format: "standard", scenes: [] }).length > 0);
  assert.ok(validateContributionPayload({ title: "Bad Tape", format: "digital_tape" }).length > 0);
  assert.deepEqual(
    validateContributionPayload({
      title: "Valid Module",
      format: "standard",
      scenes: [{ id: "s1", title: "Docking Bay" }]
    }),
    []
  );
});

test("submitAdventureMergeRequest rejects anonymous users and missing token", async () => {
  const prevToken = process.env.GITLAB_CONTRIBUTION_TOKEN;
  delete process.env.GITLAB_CONTRIBUTION_TOKEN;
  const { _handler } = createAdventureContributionHandlers({
    functions: createMockFunctions(),
    admin: createMockAdmin()
  });

  await assert.rejects(
    () =>
      _handler(
        { record: { title: "Test", format: "standard", scenes: [{ id: "s1" }] } },
        { auth: { uid: "anon-1", token: { firebase: { sign_in_provider: "anonymous" } } } }
      ),
    (err) => err.code === "permission-denied"
  );

  await assert.rejects(
    () =>
      _handler(
        { record: { title: "Test", format: "standard", scenes: [{ id: "s1" }] } },
        { auth: { uid: "user-1", token: { email: "gm@example.com", firebase: { sign_in_provider: "google.com" } } } }
      ),
    (err) => err.code === "failed-precondition"
  );

  if (prevToken !== undefined) process.env.GITLAB_CONTRIBUTION_TOKEN = prevToken;
});

test("submitAdventureMergeRequest creates branch, commits JSON+MD, opens MR, and enforces 3/24h rate limit", async () => {
  const prevToken = process.env.GITLAB_CONTRIBUTION_TOKEN;
  process.env.GITLAB_CONTRIBUTION_TOKEN = "glpat-test-secret";
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ iid: 200, web_url: "https://gitlab.com/theengine-public/interesting-octopus/-/merge_requests/200" })
    };
  };
  const admin = createMockAdmin();
  const { _handler } = createAdventureContributionHandlers({
    functions: createMockFunctions(),
    admin,
    fetchImpl,
    nowFn: () => 1_700_000_000_000
  });

  const ctx = {
    auth: {
      uid: "gm-42",
      token: { name: "Captain Nova", email: "nova@example.com", firebase: { sign_in_provider: "google.com" } }
    }
  };
  const res = await _handler(
    {
      record: {
        title: "Outpost Zero",
        format: "mini_zine",
        summary: "A cold frontier distress call.",
        scenes: [{ id: "s1", title: "Airlock Breach", location: "Pad 4", readAloud: "Sirens wail." }]
      }
    },
    ctx
  );

  assert.equal(res.ok, true);
  assert.equal(res.iid, 200);
  assert.match(res.branchName, /^contrib\/adventure-outpost-zero-[a-f0-9]{6}$/);
  assert.equal(calls.length, 3);
  assert.equal(calls[1].body.actions.length, 2); // JSON + MD for mini_zine
  assert.equal(calls[2].body.labels, "community-adventure");

  // Fill remaining 2 slots and confirm 4th hits resource-exhausted
  await _handler({ record: { title: "Run 2", format: "standard", scenes: [{ id: "s1" }] } }, ctx);
  await _handler({ record: { title: "Run 3", format: "standard", scenes: [{ id: "s1" }] } }, ctx);
  await assert.rejects(
    () => _handler({ record: { title: "Run 4", format: "standard", scenes: [{ id: "s1" }] } }, ctx),
    (err) => err.code === "resource-exhausted"
  );

  if (prevToken === undefined) delete process.env.GITLAB_CONTRIBUTION_TOKEN;
  else process.env.GITLAB_CONTRIBUTION_TOKEN = prevToken;
});
