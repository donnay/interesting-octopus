const { assertStaffAuth, unpackCallableRequest } = require("./shared");

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const VALID_WINDOWS = new Set(["24h", "7d", "mtd"]);

// Firebase Blaze published free-tier allowances & overage rates (USD)
const BLAZE_PRICING = {
  firestoreReadsFreePerDay: 50_000,
  firestoreWritesFreePerDay: 20_000,
  firestoreDeletesFreePerDay: 20_000,
  firestoreReadPer100kUsd: 0.06,
  firestoreWritePer100kUsd: 0.18,
  firestoreDeletePer100kUsd: 0.02,
  invocationsFreePerMonth: 2_000_000,
  invocationsPerMillionUsd: 0.4,
  runVcpuSecFreePerMonth: 180_000,
  runVcpuSecUsd: 0.000024,
  runGibSecFreePerMonth: 360_000,
  runGibSecUsd: 0.0000025,
  storageFreeBytes: 5 * 1024 * 1024 * 1024, // 5 GiB
  storagePerGbMonthUsd: 0.026
};

function resolveWindowBounds(windowKey, nowDate = new Date()) {
  const safeWindow = VALID_WINDOWS.has(windowKey) ? windowKey : "mtd";
  const end = new Date(nowDate.getTime());
  let start;
  let alignmentPeriod;
  let daysInWindow;

  if (safeWindow === "24h") {
    start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    alignmentPeriod = "3600s";
    daysInWindow = 1;
  } else if (safeWindow === "7d") {
    start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    alignmentPeriod = "86400s";
    daysInWindow = 7;
  } else {
    start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1, 0, 0, 0));
    alignmentPeriod = "86400s";
    daysInWindow = Math.max(1, (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  }

  return {
    window: safeWindow,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    alignmentPeriod,
    daysInWindow: Number(daysInWindow.toFixed(2))
  };
}

function readPointValue(point) {
  const val = point?.value;
  if (!val) return 0;
  if (val.int64Value !== undefined) return Number(val.int64Value) || 0;
  if (val.doubleValue !== undefined) return Number(val.doubleValue) || 0;
  return 0;
}

function sumTimeSeriesPoints(series) {
  return (series?.points || []).reduce((acc, pt) => acc + readPointValue(pt), 0);
}

function latestTimeSeriesPoint(series) {
  const points = series?.points || [];
  if (points.length === 0) return 0;
  // Cloud Monitoring returns points in reverse chronological order (newest first)
  return readPointValue(points[0]);
}

function roundUsd(n) {
  return Math.round(Math.max(0, Number(n) || 0) * 10000) / 10000;
}

function pctOfQuota(used, quota) {
  if (!quota || quota <= 0) return 0;
  return Math.round((used / quota) * 1000) / 10;
}

function computeFunnelRates({
  sessionsCreated = 0,
  sideACliffhangers = 0,
  paywallViews = 0,
  checkoutStarts = 0,
  ordersCount = 0
} = {}) {
  const pct = (num, den) => {
    const n = Number(num) || 0;
    const d = Number(den) || 0;
    if (d <= 0) return 0;
    return Math.round((n / d) * 1000) / 10;
  };
  return {
    sessionToSideAPct: pct(sideACliffhangers, sessionsCreated),
    sideAToPaywallPct: pct(paywallViews, sideACliffhangers),
    paywallToCheckoutPct: pct(checkoutStarts, paywallViews),
    checkoutToPaidPct: pct(ordersCount, checkoutStarts),
    overallSessionToPaidPct: pct(ordersCount, sessionsCreated)
  };
}

function estimateBlazeCosts({
  daysInWindow,
  agentRequests,
  agentBillableSeconds,
  functionInvocations,
  firestoreReads,
  firestoreWrites,
  firestoreDeletes,
  storageBytes
}) {
  const monthFraction = Math.min(1, Math.max(1 / 30, daysInWindow / 30));
  const fsDays = Math.max(1, Math.ceil(daysInWindow));

  const fsReadsQuota = BLAZE_PRICING.firestoreReadsFreePerDay * fsDays;
  const fsWritesQuota = BLAZE_PRICING.firestoreWritesFreePerDay * fsDays;
  const fsDeletesQuota = BLAZE_PRICING.firestoreDeletesFreePerDay * fsDays;

  const fsReadsUsd =
    (Math.max(0, firestoreReads - fsReadsQuota) / 100_000) * BLAZE_PRICING.firestoreReadPer100kUsd;
  const fsWritesUsd =
    (Math.max(0, firestoreWrites - fsWritesQuota) / 100_000) * BLAZE_PRICING.firestoreWritePer100kUsd;
  const fsDeletesUsd =
    (Math.max(0, firestoreDeletes - fsDeletesQuota) / 100_000) *
    BLAZE_PRICING.firestoreDeletePer100kUsd;
  const firestoreUsd = roundUsd(fsReadsUsd + fsWritesUsd + fsDeletesUsd);

  const totalInvocations = agentRequests + functionInvocations;
  const invQuota = Math.round(BLAZE_PRICING.invocationsFreePerMonth * monthFraction);
  const invocationsUsd =
    (Math.max(0, totalInvocations - invQuota) / 1_000_000) * BLAZE_PRICING.invocationsPerMillionUsd;

  // genesisMcpDemo runs with 256MiB (0.25 GiB) and 1 vCPU allocation
  const vcpuQuota = Math.round(BLAZE_PRICING.runVcpuSecFreePerMonth * monthFraction);
  const gibQuota = Math.round(BLAZE_PRICING.runGibSecFreePerMonth * monthFraction);
  const agentGibSec = agentBillableSeconds * 0.25;
  const runComputeUsd =
    Math.max(0, agentBillableSeconds - vcpuQuota) * BLAZE_PRICING.runVcpuSecUsd +
    Math.max(0, agentGibSec - gibQuota) * BLAZE_PRICING.runGibSecUsd;
  const agentAndFunctionsUsd = roundUsd(invocationsUsd + runComputeUsd);

  const storageOverageBytes = Math.max(0, storageBytes - BLAZE_PRICING.storageFreeBytes);
  const storageOverageGb = storageOverageBytes / (1024 * 1024 * 1024);
  const storageUsd = roundUsd(storageOverageGb * BLAZE_PRICING.storagePerGbMonthUsd * monthFraction);

  const totalEstimatedUsd = roundUsd(firestoreUsd + agentAndFunctionsUsd + storageUsd);

  return {
    totalEstimatedUsd,
    breakdown: {
      agentAndFunctionsUsd,
      firestoreUsd,
      storageUsd
    },
    quotas: {
      invocations: {
        used: totalInvocations,
        freeTier: invQuota,
        pct: pctOfQuota(totalInvocations, invQuota)
      },
      agentComputeSec: {
        used: Math.round(agentBillableSeconds),
        freeTier: vcpuQuota,
        pct: pctOfQuota(agentBillableSeconds, vcpuQuota)
      },
      firestoreReads: {
        used: firestoreReads,
        freeTier: fsReadsQuota,
        pct: pctOfQuota(firestoreReads, fsReadsQuota)
      },
      firestoreWrites: {
        used: firestoreWrites,
        freeTier: fsWritesQuota,
        pct: pctOfQuota(firestoreWrites, fsWritesQuota)
      },
      firestoreDeletes: {
        used: firestoreDeletes,
        freeTier: fsDeletesQuota,
        pct: pctOfQuota(firestoreDeletes, fsDeletesQuota)
      },
      storageBytes: {
        used: storageBytes,
        freeTier: BLAZE_PRICING.storageFreeBytes,
        pct: pctOfQuota(storageBytes, BLAZE_PRICING.storageFreeBytes)
      }
    }
  };
}

function createDefaultTokenProvider() {
  let cachedAuth = null;
  return async () => {
    if (!cachedAuth) {
      const { GoogleAuth } = require("google-auth-library");
      cachedAuth = new GoogleAuth({
        scopes: ["https://www.googleapis.com/auth/monitoring.read"]
      });
    }
    const token = await cachedAuth.getAccessToken();
    if (!token) {
      throw new Error("Unable to obtain Google Cloud Monitoring access token.");
    }
    return token;
  };
}

function createAdminUsageHandlers({
  functions,
  admin = null,
  fetchImpl = global.fetch,
  getAccessToken = createDefaultTokenProvider(),
  projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "genesisrpg-site",
  nowFn = () => new Date()
}) {
  const responseCache = new Map();

  async function readDigitalTapesAiMetrics(nowDate) {
    const emptyBucket = {
      totalTurns: 0,
      hostedTurns: 0,
      byokTurns: 0,
      sessionsCreated: 0,
      sideBUnlocks: 0,
      promptTokens: 0,
      cachedTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      updatedAt: null
    };
    if (!admin || typeof admin.firestore !== "function") {
      return { today: emptyBucket, mtd: emptyBucket };
    }
    try {
      const yyyy = nowDate.getUTCFullYear();
      const mm = String(nowDate.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(nowDate.getUTCDate()).padStart(2, "0");
      const db = admin.firestore();
      const [
        daySnap,
        monthSnap,
        revDaySnap,
        revMonthSnap,
        funnelDaySnap,
        funnelMonthSnap,
        fbDaySnap,
        fbMonthSnap
      ] = await Promise.all([
        db.collection("adminMetrics").doc(`tapeUsage_${yyyy}-${mm}-${dd}`).get(),
        db.collection("adminMetrics").doc(`tapeUsage_${yyyy}-${mm}`).get(),
        db.collection("adminMetrics").doc(`tapeRevenue_${yyyy}-${mm}-${dd}`).get(),
        db.collection("adminMetrics").doc(`tapeRevenue_${yyyy}-${mm}`).get(),
        db.collection("adminMetrics").doc(`tapeFunnel_${yyyy}-${mm}-${dd}`).get(),
        db.collection("adminMetrics").doc(`tapeFunnel_${yyyy}-${mm}`).get(),
        db.collection("adminMetrics").doc(`tapeFeedback_${yyyy}-${mm}-${dd}`).get(),
        db.collection("adminMetrics").doc(`tapeFeedback_${yyyy}-${mm}`).get()
      ]);
      let recentFeedback = [];
      try {
        const fbCol = db.collection("tapeFeedback");
        if (fbCol && typeof fbCol.orderBy === "function") {
          const fbSnap = await fbCol.orderBy("createdAtIso", "desc").limit(10).get();
          fbSnap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            recentFeedback.push({
              id: docSnap.id,
              tapeId: d.tapeId || "tape_01_sedna",
              placement: d.placement || "act3_obituary",
              rating: d.rating || "okay",
              reasonTag: d.reasonTag || null,
              comment: d.comment || null,
              createdAtIso: d.createdAtIso || null
            });
          });
        }
      } catch {
        recentFeedback = [];
      }
      const mapDoc = (snap) => {
        if (!snap?.exists) return emptyBucket;
        const d = snap.data() || {};
        return {
          totalTurns: Number(d.totalTurns) || 0,
          hostedTurns: Number(d.hostedTurns) || 0,
          byokTurns: Number(d.byokTurns) || 0,
          sessionsCreated: Number(d.sessionsCreated) || 0,
          sideBUnlocks: Number(d.sideBUnlocks) || 0,
          promptTokens: Number(d.promptTokens) || 0,
          cachedTokens: Number(d.cachedTokens) || 0,
          outputTokens: Number(d.outputTokens) || 0,
          estimatedCostUsd: roundUsd(d.estimatedCostUsd),
          updatedAt: d.updatedAt || null
        };
      };
      const emptyRev = { grossUsd: 0, taxUsd: 0, refundedUsd: 0, netUsd: 0, ordersCount: 0, subscribersDelta: 0 };
      const mapRev = (snap) => {
        if (!snap?.exists) return emptyRev;
        const d = snap.data() || {};
        return {
          grossUsd: roundUsd(d.grossUsd),
          taxUsd: roundUsd(d.taxUsd),
          refundedUsd: roundUsd(d.refundedUsd),
          netUsd: roundUsd(d.netUsd),
          ordersCount: Number(d.ordersCount) || 0,
          subscribersDelta: Number(d.subscribersDelta) || 0
        };
      };
      const emptyFunnel = {
        sideACliffhangers: 0,
        paywallViews: 0,
        checkoutStarts: 0,
        sources: { command_deck: 0, shelf_header: 0, shelf_card: 0, plans: 0, direct: 0 }
      };
      const mapFunnel = (snap) => {
        if (!snap?.exists) return emptyFunnel;
        const d = snap.data() || {};
        return {
          sideACliffhangers: Number(d.sideACliffhangers) || 0,
          paywallViews: Number(d.paywallViews) || 0,
          checkoutStarts: Number(d.checkoutStarts) || 0,
          sources: {
            command_deck: Number(d.source_command_deck) || 0,
            shelf_header: Number(d.source_shelf_header) || 0,
            shelf_card: Number(d.source_shelf_card) || 0,
            plans: Number(d.source_plans) || 0,
            direct: Number(d.source_direct) || 0
          }
        };
      };
      const emptyFb = { totalCount: 0, lovedCount: 0, okayCount: 0, roughCount: 0 };
      const mapFb = (snap) => {
        if (!snap?.exists) return emptyFb;
        const d = snap.data() || {};
        return {
          totalCount: Number(d.totalCount) || 0,
          lovedCount: Number(d.lovedCount) || 0,
          okayCount: Number(d.okayCount) || 0,
          roughCount: Number(d.roughCount) || 0
        };
      };
      return {
        today: mapDoc(daySnap),
        mtd: mapDoc(monthSnap),
        revenueToday: mapRev(revDaySnap),
        revenueMtd: mapRev(revMonthSnap),
        funnelToday: mapFunnel(funnelDaySnap),
        funnelMtd: mapFunnel(funnelMonthSnap),
        feedbackToday: mapFb(fbDaySnap),
        feedbackMtd: mapFb(fbMonthSnap),
        recentFeedback
      };
    } catch (err) {
      console.warn("Unable to read digitalTapesAi metrics:", err?.message || err);
      return { today: emptyBucket, mtd: emptyBucket };
    }
  }

  async function queryTimeSeries(token, { metricType, startTime, endTime, alignmentPeriod, aligner }) {
    const params = new URLSearchParams({
      filter: `metric.type="${metricType}"`,
      "interval.startTime": startTime,
      "interval.endTime": endTime,
      "aggregation.alignmentPeriod": alignmentPeriod,
      "aggregation.perSeriesAligner": aligner
    });
    const url = `https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(
      projectId
    )}/timeSeries?${params.toString()}`;

    const res = await fetchImpl(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      }
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(
        `Cloud Monitoring query failed for ${metricType} (HTTP ${res.status}): ${bodyText.slice(0, 240)}`
      );
    }

    const payload = await res.json();
    return Array.isArray(payload?.timeSeries) ? payload.timeSeries : [];
  }

  const getAdminUsageMetricsHandler = async (requestOrData, legacyContext) => {
    const { data, context } = unpackCallableRequest(requestOrData, legacyContext);
    assertStaffAuth(
      context,
      functions,
      "Authentication required to access Firebase usage and cost metrics."
    );

    const requestedWindow = typeof data?.window === "string" ? data.window.toLowerCase() : "mtd";
    const forceRefresh = Boolean(data?.forceRefresh);
    const bounds = resolveWindowBounds(requestedWindow, nowFn());

    const cachedEntry = responseCache.get(bounds.window);
    const nowMs = nowFn().getTime();
    if (!forceRefresh && cachedEntry && nowMs - cachedEntry.cachedAtMs < CACHE_TTL_MS) {
      return { ...cachedEntry.payload, cached: true };
    }

    try {
      const token = await getAccessToken();

      // Storage total_bytes is a daily gauge; look back 48h to always capture the latest sample
      const storageStart = new Date(nowMs - 48 * 60 * 60 * 1000).toISOString();

      const [
        runReqSeries,
        runBillableSeries,
        cfExecSeries,
        fsReadSeries,
        fsWriteSeries,
        fsDeleteSeries,
        storageSeries
      ] = await Promise.all([
        queryTimeSeries(token, {
          metricType: "run.googleapis.com/request_count",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "run.googleapis.com/container/billable_instance_time",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "cloudfunctions.googleapis.com/function/execution_count",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "firestore.googleapis.com/document/read_count",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "firestore.googleapis.com/document/write_count",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "firestore.googleapis.com/document/delete_count",
          startTime: bounds.startTime,
          endTime: bounds.endTime,
          alignmentPeriod: bounds.alignmentPeriod,
          aligner: "ALIGN_SUM"
        }),
        queryTimeSeries(token, {
          metricType: "storage.googleapis.com/storage/total_bytes",
          startTime: storageStart,
          endTime: bounds.endTime,
          alignmentPeriod: "86400s",
          aligner: "ALIGN_MEAN"
        })
      ]);

      // 1. Agent / MCP Cloud Run service (genesismcpdemo)
      let agentTotalRequests = 0;
      let agentOkRequests = 0;
      let agentClientErrors = 0;
      let agentServerErrors = 0;
      const runByService = new Map();

      for (const ts of runReqSeries) {
        const svc = ts?.resource?.labels?.service_name || "unknown";
        const codeClass = ts?.metric?.labels?.response_code_class || "";
        const count = Math.round(sumTimeSeriesPoints(ts));
        if (count <= 0) continue;

        const entry = runByService.get(svc) || { name: svc, requests: 0, errors: 0 };
        entry.requests += count;
        if (codeClass === "4xx" || codeClass === "5xx") {
          entry.errors += count;
        }
        runByService.set(svc, entry);

        if (svc === "genesismcpdemo") {
          agentTotalRequests += count;
          if (codeClass === "4xx") agentClientErrors += count;
          else if (codeClass === "5xx") agentServerErrors += count;
          else agentOkRequests += count;
        }
      }

      let agentBillableSeconds = 0;
      for (const ts of runBillableSeries) {
        const svc = ts?.resource?.labels?.service_name || "unknown";
        if (svc === "genesismcpdemo") {
          agentBillableSeconds += sumTimeSeriesPoints(ts);
        }
      }

      const agentErrors = agentClientErrors + agentServerErrors;
      const agentErrorRatePct =
        agentTotalRequests > 0 ? Math.round((agentErrors / agentTotalRequests) * 1000) / 10 : 0;

      // 2. Cloud Functions executions
      let functionTotalInvocations = 0;
      let functionErrorInvocations = 0;
      const fnMap = new Map();

      for (const ts of cfExecSeries) {
        const fnName = ts?.resource?.labels?.function_name || "unknown";
        const status = ts?.metric?.labels?.status || "ok";
        const count = Math.round(sumTimeSeriesPoints(ts));
        if (count <= 0) continue;

        functionTotalInvocations += count;
        const entry = fnMap.get(fnName) || { name: fnName, invocations: 0, errors: 0 };
        entry.invocations += count;
        if (status !== "ok") {
          functionErrorInvocations += count;
          entry.errors += count;
        }
        fnMap.set(fnName, entry);
      }

      const byFunction = Array.from(fnMap.values()).sort((a, b) => b.invocations - a.invocations);

      // 3. Firestore reads / writes / deletes
      const firestoreReads = Math.round(
        fsReadSeries.reduce((acc, ts) => acc + sumTimeSeriesPoints(ts), 0)
      );
      const firestoreWrites = Math.round(
        fsWriteSeries.reduce((acc, ts) => acc + sumTimeSeriesPoints(ts), 0)
      );
      const firestoreDeletes = Math.round(
        fsDeleteSeries.reduce((acc, ts) => acc + sumTimeSeriesPoints(ts), 0)
      );

      // 4. Cloud Storage bytes per bucket
      const bucketMap = new Map();
      for (const ts of storageSeries) {
        const bucketName = ts?.resource?.labels?.bucket_name || "unknown";
        const bytes = Math.round(latestTimeSeriesPoint(ts));
        const prev = bucketMap.get(bucketName) || 0;
        if (bytes > prev) {
          bucketMap.set(bucketName, bytes);
        }
      }
      const buckets = Array.from(bucketMap.entries())
        .map(([name, bytes]) => ({ name, bytes }))
        .sort((a, b) => b.bytes - a.bytes);
      const storageTotalBytes = buckets.reduce((acc, b) => acc + b.bytes, 0);

      // 5. Blaze cost estimate & quota percentages + near real-time Digital Tapes AI spend
      const digitalTapesAi = await readDigitalTapesAiMetrics(nowFn());
      const activeTapeAiUsd =
        bounds.window === "24h"
          ? digitalTapesAi.today.estimatedCostUsd
          : digitalTapesAi.mtd.estimatedCostUsd;

      const baseCost = estimateBlazeCosts({
        daysInWindow: bounds.daysInWindow,
        agentRequests: agentTotalRequests,
        agentBillableSeconds,
        functionInvocations: functionTotalInvocations,
        firestoreReads,
        firestoreWrites,
        firestoreDeletes,
        storageBytes: storageTotalBytes
      });
      const cost = {
        ...baseCost,
        digitalTapesAiUsd: roundUsd(activeTapeAiUsd),
        totalEstimatedUsd: roundUsd(baseCost.totalEstimatedUsd + activeTapeAiUsd)
      };

      const payload = {
        projectId,
        window: bounds.window,
        startTime: bounds.startTime,
        endTime: bounds.endTime,
        daysInWindow: bounds.daysInWindow,
        generatedAt: nowFn().toISOString(),
        cached: false,
        pricingBasis: "estimated_blaze",
        billingConsoleUrl: `https://console.cloud.google.com/billing/linkedaccount?project=${encodeURIComponent(
          projectId
        )}`,
        agent: {
          serviceName: "genesismcpdemo",
          requests: agentTotalRequests,
          okRequests: agentOkRequests,
          clientErrors: agentClientErrors,
          serverErrors: agentServerErrors,
          errorRatePct: agentErrorRatePct,
          billableSeconds: Math.round(agentBillableSeconds)
        },
        functions: {
          totalInvocations: functionTotalInvocations,
          errorInvocations: functionErrorInvocations,
          byFunction
        },
        firestore: {
          reads: firestoreReads,
          writes: firestoreWrites,
          deletes: firestoreDeletes
        },
        storage: {
          totalBytes: storageTotalBytes,
          buckets
        },
        digitalTapesAi,
        cost
      };

      responseCache.set(bounds.window, { cachedAtMs: nowMs, payload });
      return payload;
    } catch (err) {
      console.error("Error in getAdminUsageMetrics:", err);
      throw new functions.https.HttpsError(
        "internal",
        `Failed to retrieve usage metrics: ${err.message}`
      );
    }
  };

  const getAdminUsageMetrics = functions.https.onCall(
    { maxInstances: 3, timeoutSeconds: 30, memory: "256MiB" },
    getAdminUsageMetricsHandler
  );
  getAdminUsageMetrics._handler = getAdminUsageMetricsHandler;

  return {
    getAdminUsageMetrics
  };
}

module.exports = {
  createAdminUsageHandlers,
  resolveWindowBounds,
  estimateBlazeCosts,
  computeFunnelRates
};
