const crypto = require("node:crypto");

const GA4_MEASUREMENT_ID = "G-WQ787F9BJ0";
const GA4_MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";

const AUTOMATED_MCP_PROBE_PATTERN =
  /(glama|verifymcp|mcp-index|mcp-registry|smithery|pulsemcp|mcpso|mcp\.so|bot\b|crawler|spider|scanner|probe|uptime|healthcheck|pingdom|datadog|synthetic|headless|go-http-client|python-requests|python-httpx|aiohttp)/i;

const IGNORED_HANDSHAKE_CLIENTS = new Set(["other", "unknown", "social_crawler"]);

/**
 * Returns true when an incoming `/mcp` request comes from an automated directory
 * indexer, uptime probe, or scanner rather than a genuine interactive MCP client.
 */
function isAutomatedMcpProbe(userAgent = "", clientName = "", toolName = "") {
  if (String(toolName || "").trim().startsWith("__")) {
    return true;
  }
  const combined = `${clientName || ""} ${userAgent || ""}`.trim();
  if (!combined) return false;
  return AUTOMATED_MCP_PROBE_PATTERN.test(combined);
}

/**
 * Classifies an HTTP User-Agent or MCP clientInfo string into a clean, low-cardinality
 * client family for GA4 Custom Dimension `mcp_client`.
 */
function classifyClientFamily(userAgent = "", clientName = "") {
  const combined = `${clientName || ""} ${userAgent || ""}`.toLowerCase();
  if (!combined.trim()) return "unknown";
  if (combined.includes("antigravity") || combined.includes("agy")) return "antigravity";
  if (combined.includes("gemini-cli") || combined.includes("gemini")) return "gemini_cli";
  if (combined.includes("claude-code") || combined.includes("claude")) return "claude";
  if (combined.includes("cursor")) return "cursor";
  if (combined.includes("windsurf") || combined.includes("codeium")) return "windsurf";
  if (combined.includes("mcp-remote")) return "mcp_remote";
  if (combined.includes("inspector")) return "mcp_inspector";
  if (combined.includes("discordbot") || combined.includes("slackbot") || combined.includes("twitterbot") || combined.includes("facebookexternalhit")) {
    return "social_crawler";
  }
  if (combined.includes("curl") || combined.includes("undici") || combined.includes("node")) return "cli_or_sdk";
  if (combined.includes("mozilla/") || combined.includes("chrome/") || combined.includes("safari/")) return "browser";
  return "other";
}

/**
 * Generates a privacy-preserving, deterministic GA4 client_id (`<uint32>.<uint32>`)
 * from a one-way SHA-256 hash of IP + User-Agent + daily salt so raw IPs are never stored or sent.
 */
function deriveAnonymousClientId(req) {
  const xff = req?.headers?.["x-forwarded-for"];
  const ip = (Array.isArray(xff) ? xff[0] : String(xff || req?.ip || "0.0.0.0")).split(",")[0].trim();
  const ua = String(req?.headers?.["user-agent"] || "mcp-client");
  const dayBucket = new Date().toISOString().slice(0, 10);
  const digest = crypto.createHash("sha256").update(`ga4:${dayBucket}:${ip}:${ua}`).digest();
  const partA = digest.readUInt32BE(0) || 100000001;
  const partB = digest.readUInt32BE(4) || 1700000000;
  return `${partA}.${partB}`;
}

function sanitizeMpParams(params = {}) {
  const clean = {
    engagement_time_msec: 100
  };
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "boolean") {
      clean[k] = v ? "true" : "false";
    } else if (typeof v === "number") {
      if (Number.isFinite(v)) clean[k] = Math.round(v * 100) / 100;
    } else {
      clean[k] = String(v).trim().slice(0, 100);
    }
  }
  return clean;
}

/**
 * Extracts MCP telemetry metadata from an incoming `/mcp` HTTP request without mutating it.
 */
function extractMcpTelemetryEvent(req) {
  const rawPath =
    typeof req?.path === "string" && req.path
      ? req.path
      : typeof req?.url === "string"
        ? req.url.split("?")[0]
        : "";
  const normalizedPath = rawPath.replace(/\/+$/, "");
  if (normalizedPath === "/mcp/.well-known/glama.json" || normalizedPath === "/.well-known/glama.json") {
    return null;
  }

  const method = String(req?.method || "GET").toUpperCase();
  const ua = String(req?.headers?.["user-agent"] || "");

  if (method === "GET") {
    const mcpClient = classifyClientFamily(ua);
    if (isAutomatedMcpProbe(ua) || IGNORED_HANDSHAKE_CLIENTS.has(mcpClient)) {
      return null;
    }
    return {
      eventName: "mcp_discovery",
      params: {
        engine_module: "mcp_server",
        mcp_method: "GET /mcp",
        mcp_client: mcpClient
      }
    };
  }

  if (method !== "POST") return null;

  let bodyObj = req?.body;
  if ((!bodyObj || typeof bodyObj !== "object") && Buffer.isBuffer(req?.rawBody)) {
    try {
      bodyObj = JSON.parse(req.rawBody.toString("utf8"));
    } catch {
      bodyObj = null;
    }
  }
  if (!bodyObj || typeof bodyObj !== "object") return null;

  const rpcMethod = String(bodyObj.method || "");
  const rpcParams = bodyObj.params && typeof bodyObj.params === "object" ? bodyObj.params : {};
  const clientInfoName = rpcParams?.clientInfo?.name || "";
  const mcpClient = classifyClientFamily(ua, clientInfoName);

  if (rpcMethod === "tools/call") {
    const toolName = String(rpcParams.name || "unknown");
    if (isAutomatedMcpProbe(ua, clientInfoName, toolName)) {
      return null;
    }
    const toolArgs = rpcParams.arguments && typeof rpcParams.arguments === "object" ? rpcParams.arguments : {};
    return {
      eventName: "mcp_tool_call",
      params: {
        engine_module: "mcp_server",
        mcp_method: "tools/call",
        mcp_tool: toolName,
        mcp_client: mcpClient,
        procedure_level: toolArgs.procedureLevel,
        roll_mode: toolArgs.mode,
        combat_action: toolArgs.actionType
      }
    };
  }

  if (rpcMethod === "resources/read" || rpcMethod === "prompts/get") {
    if (isAutomatedMcpProbe(ua, clientInfoName)) {
      return null;
    }
    return {
      eventName: "mcp_resource_read",
      params: {
        engine_module: "mcp_server",
        mcp_method: rpcMethod,
        mcp_tool: String(rpcParams.uri || rpcParams.name || rpcMethod),
        mcp_client: mcpClient
      }
    };
  }

  if (isAutomatedMcpProbe(ua, clientInfoName) || IGNORED_HANDSHAKE_CLIENTS.has(mcpClient)) {
    return null;
  }

  if (rpcMethod === "initialize") {
    return {
      eventName: "mcp_session_init",
      params: {
        engine_module: "mcp_server",
        mcp_method: "initialize",
        mcp_client: mcpClient
      }
    };
  }

  if (rpcMethod === "tools/list" || rpcMethod === "resources/list" || rpcMethod === "prompts/list") {
    return {
      eventName: "mcp_discovery",
      params: {
        engine_module: "mcp_server",
        mcp_method: rpcMethod,
        mcp_client: mcpClient
      }
    };
  }

  return null;
}

/**
 * Non-blocking GA4 Measurement Protocol sender for Cloud Functions.
 * Skips cleanly in 0ms when GA4_MP_API_SECRET is unconfigured or placeholder.
 */
async function sendServerGa4Event(req, eventName, params = {}, options = {}) {
  const apiSecret = String(options.apiSecret ?? process.env.GA4_MP_API_SECRET ?? "").trim();
  if (!apiSecret || apiSecret === "UNCONFIGURED" || apiSecret === "PLACEHOLDER") {
    return { sent: false, reason: "missing_secret" };
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return { sent: false, reason: "missing_fetch" };
  }

  const payload = {
    client_id: deriveAnonymousClientId(req),
    events: [
      {
        name: eventName,
        params: sanitizeMpParams(params)
      }
    ]
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 1500);
  if (typeof timeout.unref === "function") timeout.unref();

  try {
    const url = `${GA4_MP_ENDPOINT}?measurement_id=${encodeURIComponent(GA4_MEASUREMENT_ID)}&api_secret=${encodeURIComponent(apiSecret)}`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    return { sent: res.ok, status: res.status };
  } catch (err) {
    return { sent: false, reason: err?.name === "AbortError" ? "timeout" : "network_error" };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  GA4_MEASUREMENT_ID,
  classifyClientFamily,
  isAutomatedMcpProbe,
  deriveAnonymousClientId,
  sanitizeMpParams,
  extractMcpTelemetryEvent,
  sendServerGa4Event
};
