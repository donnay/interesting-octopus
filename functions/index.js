const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const firebaseAdmin = require("firebase-admin");

const functions = {
  https: { onRequest, onCall, HttpsError },
  scheduler: { onSchedule }
};
const { getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const formData = require("form-data");
const Mailgun = require("mailgun.js");

const { cleanupAnonymousRecords, isRecordSoftDeleted } = require("./cleanupAnonymous");
const {
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  mergeCanonicalWithPublicCharacters
} = require("./canonicalPersonalities");
const {
  classifyClientFamily,
  extractMcpTelemetryEvent,
  sendServerGa4Event
} = require("./ga4MeasurementProtocol");

const { createSendContactEmail } = require("./src/contact");
const { createSendTeamInviteEmail } = require("./src/teamInviteEmail");
const { createShareHandlers } = require("./src/shareMeta");
const { createPublicDirectoryFeed } = require("./src/directoryFeed");
const { createAdminHandlers } = require("./src/adminCleanup");
const { createAdminUsageHandlers } = require("./src/adminUsage");
const { createTapeOrchestratorHandlers } = require("./src/tapeOrchestrator");
const { createStripeBillingHandlers } = require("./src/stripeBilling");
const { createAdventureContributionHandlers } = require("./src/adventureContributions");

if (!getApps().length) {
  firebaseAdmin.initializeApp();
}

// firebase-admin v14 removed the namespaced `admin.firestore()` / `admin.auth()` API.
// Provide a compatible facade so injected handlers keep working with the modular SDK.
const admin = {
  firestore: Object.assign(() => getFirestore(), { FieldValue, Timestamp }),
  auth: () => getAuth()
};

const mailgun = new Mailgun(formData);

exports.sendContactEmail = createSendContactEmail({
  functions,
  mailgun,
  sendServerGa4Event
});

exports.sendTeamInviteEmail = createSendTeamInviteEmail({
  functions,
  admin,
  mailgun,
  sendServerGa4Event
});

const shareHandlers = createShareHandlers({
  functions,
  admin,
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  isRecordSoftDeleted,
  classifyClientFamily,
  sendServerGa4Event
});

exports.characterShareMeta = shareHandlers.characterShareMeta;
exports.characterShareImage = shareHandlers.characterShareImage;
exports.teamShareMeta = shareHandlers.teamShareMeta;
exports.teamShareImage = shareHandlers.teamShareImage;

const adventureContributionHandlers = createAdventureContributionHandlers({
  functions,
  admin
});
exports.submitAdventureMergeRequest = adventureContributionHandlers.submitAdventureMergeRequest;

exports.publicDirectoryFeed = createPublicDirectoryFeed({
  functions,
  admin,
  findCanonicalPersonality,
  mergeSingleCanonicalWithOverride,
  mergeCanonicalWithPublicCharacters,
  isRecordSoftDeleted,
  classifyClientFamily,
  sendServerGa4Event
});

const adminHandlers = createAdminHandlers({
  functions,
  admin,
  cleanupAnonymousRecords,
  mergeCanonicalWithPublicCharacters
});

exports.getAdminOverview = adminHandlers.getAdminOverview;
exports.scheduledAnonymousRecordCleanup = adminHandlers.scheduledAnonymousRecordCleanup;
exports.runAnonymousRecordCleanup = adminHandlers.runAnonymousRecordCleanup;

const adminUsageHandlers = createAdminUsageHandlers({
  functions,
  admin
});

exports.getAdminUsageMetrics = adminUsageHandlers.getAdminUsageMetrics;

const tapeOrchestratorHandlers = createTapeOrchestratorHandlers({
  admin,
  sendServerGa4Event
});

/**
 * Digital Tapes AI Solo/Co-op Orchestrator (`/api/tape/**`, `/share/tape/**`, `/share/tape-image/**`).
 * Runs deterministic Cassette-Lite theEngine math in-process + Gemini 3 Flash MOTHER narration
 * + near real-time cost rollups in `adminMetrics/tapeUsage_*`.
 */
exports.tapeOrchestrator = onRequest(
  {
    memory: "512MiB",
    timeoutSeconds: 45,
    maxInstances: 10,
    concurrency: 20,
    cors: false,
    secrets: ["GA4_MP_API_SECRET"]
  },
  async (req, res) => {
    await tapeOrchestratorHandlers.handleRequest(req, res);
  }
);

const stripeBillingHandlers = createStripeBillingHandlers({
  admin,
  sendServerGa4Event
});

/**
 * Stripe Live Billing & Webhooks (`/api/stripe/checkout`, `/api/stripe/portal`, `/api/stripe/webhook`).
 * Defaults to Embedded Checkout (`STRIPE_CHECKOUT_UI_MODE=embedded_page`) using non-secret
 * `STRIPE_PUBLISHABLE_KEY` env var (falling back to branded `hosted_page` when unset).
 * Verifies Stripe webhook signatures on rawBody, unlocks `tapeEntitlements/{uid}` + `tapeSessions/{sessionId}`,
 * and updates near real-time revenue rollups in `adminMetrics/tapeRevenue_*`.
 */
exports.stripeBilling = onRequest(
  {
    memory: "512MiB",
    timeoutSeconds: 30,
    maxInstances: 6,
    concurrency: 30,
    cors: false,
    secrets: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "GA4_MP_API_SECRET"]
  },
  async (req, res) => {
    await stripeBillingHandlers.handleRequest(req, res);
  }
);

/**
 * Public Stateless "Free Taste of Combat" MCP Endpoint (`https://genesisrpg.com/mcp`).
 * Zero LLM calls and zero Firestore reads/writes: executes canonical Carakuss Dawn
 * 5-step combat in pure deterministic TypeScript/JS using HMAC-SHA256 signed `stateToken`s.
 */
exports.genesisMcpDemo = onRequest(
  {
    memory: "256MiB",
    timeoutSeconds: 15,
    maxInstances: 2,
    concurrency: 80,
    cors: false,
    secrets: ["MCP_STATE_SECRET", "GA4_MP_API_SECRET"]
  },
  async (req, res) => {
    const mcpTelemetry = extractMcpTelemetryEvent(req);
    const { handleCarakussMcpHttpRequest } = require("./generated/carakussDemoHandler.cjs");
    const startedAt = Date.now();
    await handleCarakussMcpHttpRequest(req, res);
    if (mcpTelemetry) {
      const httpStatus = Number(res?.statusCode) || 200;
      await sendServerGa4Event(
        req,
        mcpTelemetry.eventName,
        {
          ...mcpTelemetry.params,
          http_status: httpStatus,
          is_error: httpStatus >= 400,
          duration_ms: Math.max(0, Date.now() - startedAt)
        },
        { timeoutMs: 800 }
      );
    }
  }
);
