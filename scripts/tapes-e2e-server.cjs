#!/usr/bin/env node
/**
 * Isolated Local & CI E2E Server for Digital Tapes (/tapes/tape-01) — Issues #200 & #201.
 *
 * - Serves the built static portal + /machina/ + /tapes/* SPA fallback from public/
 * - Mounts the REAL production `createTapeOrchestratorHandlers` (functions/src/tapeOrchestrator.js)
 *   and deterministic `theEngine` 1:100sd / 1:10sd bundle against an in-memory Firestore
 * - Pushes live `tapeSessions/{id}` updates over SSE (`/api/tape/stream/:sessionId`) so
 *   multi-context Playwright co-op tests verify true real-time synchronization
 * - Tracks every `/api/tape/*` invocation & anonymous token creation at `GET /__e2e__/metrics`
 * - Zero production Firebase calls, zero Gemini API billing
 */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { createTapeOrchestratorHandlers } = require("../functions/src/tapeOrchestrator");

const ROOT = path.resolve(__dirname, "../public");
const PORT = Number(process.env.TAPES_E2E_PORT || 4179);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2"
};

let store = {};
let metrics = {
  totalApiCalls: 0,
  byEndpoint: {},
  uniqueAnonymousUids: new Set()
};
const sseClientsBySession = new Map();

function resetState() {
  store = {
    tapeSessions: {},
    tapeJoinCodes: {},
    tapeEntitlements: {},
    tapes_catalog: {},
    adminMetrics: {},
    users: {}
  };
  metrics = {
    totalApiCalls: 0,
    byEndpoint: {},
    uniqueAnonymousUids: new Set()
  };
  for (const clients of sseClientsBySession.values()) {
    for (const res of clients) {
      try {
        res.end();
      } catch {
        // ignore
      }
    }
  }
  sseClientsBySession.clear();
}

resetState();

function broadcastSession(sessionId, data) {
  const clients = sseClientsBySession.get(sessionId);
  if (!clients || clients.size === 0) return;
  const frame = `data: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}

const mockAdmin = {
  auth: () => ({
    verifyIdToken: async (token) => {
      const clean = String(token || "").trim();
      if (!clean) return null;
      // Tokens formatted as "e2e-anon-<uid>" represent isolated anonymous players
      const uid = clean.replace(/^e2e-anon-/, "") || clean;
      metrics.uniqueAnonymousUids.add(uid);
      return {
        uid,
        name: uid.toUpperCase(),
        firebase: { sign_in_provider: "anonymous" }
      };
    }
  }),
  firestore: Object.assign(
    () => ({
      collection: (col) => ({
        doc: (id) => ({
          get: async () => ({
            exists: Boolean(store[col]?.[id]),
            id,
            data: () => (store[col]?.[id] ? structuredClone(store[col][id]) : undefined)
          }),
          set: async (data, opts) => {
            store[col] = store[col] || {};
            const next = opts?.merge ? { ...(store[col][id] || {}), ...data } : { ...data };
            store[col][id] = structuredClone(next);
            if (col === "tapeSessions") {
              broadcastSession(id, store[col][id]);
            }
          }
        }),
        limit: () => ({
          get: async () => {
            const entries = Object.entries(store[col] || {});
            return {
              forEach: (fn) => entries.forEach(([id, d]) => fn({ id, data: () => structuredClone(d) }))
            };
          }
        })
      })
    }),
    {
      FieldValue: {
        increment: (n) => n,
        serverTimestamp: () => new Date().toISOString()
      }
    }
  )
};

// Deterministic zero-cost MOTHER mock for E2E
async function mockCallMother({ userPrompt }) {
  const isParse = String(userPrompt || "").includes("Parse this player's 1988 sci-fi stunt");
  if (isParse) {
    return {
      parsed: {
        label: "Custom E2E tactical maneuver",
        actorSlot: "krane",
        skillKey: "nerve",
        situationalMod: 0,
        requiredLimbs: ["rArm"],
        enemyTargetId: null,
        flagOnSuccess: null
      },
      usage: { promptTokenCount: 120, cachedContentTokenCount: 0, candidatesTokenCount: 40 }
    };
  }
  return {
    parsed: {
      narration:
        "MOTHER relays clack across the amber CRT as theEngine resolves the percentile roll. Cold sodium-amber strobes flicker along the hull bulkhead while oxygen telemetry ticks down steadily.",
      ambientCue: "DRONE",
      suggestedActions: null
    },
    usage: { promptTokenCount: 250, cachedContentTokenCount: 100, candidatesTokenCount: 65 }
  };
}

const { handleRequest } = createTapeOrchestratorHandlers({
  admin: mockAdmin,
  callMotherFn: mockCallMother
});

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  // E2E Control & Hygiene Endpoints
  if (pathname === "/__e2e__/reset" && req.method === "POST") {
    resetState();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (pathname === "/__e2e__/metrics" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        totalApiCalls: metrics.totalApiCalls,
        byEndpoint: metrics.byEndpoint,
        uniqueAnonymousAuthCount: metrics.uniqueAnonymousUids.size,
        activeSessionsCount: Object.keys(store.tapeSessions || {}).length
      })
    );
    return;
  }

  // Real-Time SSE Stream for Co-op Sync
  const sseMatch = pathname.match(/^\/api\/tape\/stream\/([^/]+)$/);
  if (sseMatch && req.method === "GET") {
    const sessionId = decodeURIComponent(sseMatch[1]);
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    if (!sseClientsBySession.has(sessionId)) {
      sseClientsBySession.set(sessionId, new Set());
    }
    sseClientsBySession.get(sessionId).add(res);
    if (store.tapeSessions?.[sessionId]) {
      res.write(`data: ${JSON.stringify(store.tapeSessions[sessionId])}\n\n`);
    }
    req.on("close", () => {
      sseClientsBySession.get(sessionId)?.delete(res);
    });
    return;
  }

  // Real Tape Orchestrator API
  if (pathname.startsWith("/api/tape/") || pathname.startsWith("/share/tape")) {
    metrics.totalApiCalls += 1;
    metrics.byEndpoint[pathname] = (metrics.byEndpoint[pathname] || 0) + 1;

    const body = req.method === "POST" ? await readJsonBody(req) : {};
    const expressLikeReq = {
      method: req.method,
      path: pathname,
      url: req.url,
      headers: req.headers,
      body
    };
    const headersOut = {};
    let statusCode = 200;
    const expressLikeRes = {
      set: (k, v) => {
        headersOut[k] = v;
      },
      status: (code) => {
        statusCode = code;
        return expressLikeRes;
      },
      json: (obj) => {
        res.writeHead(statusCode, { "Content-Type": "application/json", ...headersOut });
        res.end(JSON.stringify(obj));
      },
      send: (payload) => {
        res.writeHead(statusCode, headersOut);
        res.end(payload);
      }
    };
    await handleRequest(expressLikeReq, expressLikeRes);
    return;
  }

  // Static Portal & SPA Fallback (matching firebase.json)
  let filePath = path.join(ROOT, pathname);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
    filePath = `${filePath}.html`;
  } else if (!fs.existsSync(filePath) && (pathname.startsWith("/machina") || pathname.startsWith("/tapes"))) {
    filePath = path.join(ROOT, "machina", "index.html");
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Tapes E2E Server listening on http://127.0.0.1:${PORT}`);
});
