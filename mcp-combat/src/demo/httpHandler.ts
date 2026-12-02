import type { IncomingMessage, ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {
  CARAKUSS_DEMO_PROMPT_NAME,
  CARAKUSS_DEMO_RESOURCE_URI,
  CARAKUSS_DEMO_SERVICE_NAME,
  CARAKUSS_DEMO_VERSION,
  createCarakussDemoMcpServer
} from './carakussDemoServer.js';

export const MAX_MCP_BODY_BYTES = 32 * 1024; // 32 KB bill-shock guardrail
export const RATE_LIMIT_MAX_PER_WINDOW = 30; // 30 requests / minute / IP
export const RATE_LIMIT_WINDOW_MS = 60 * 1000;

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const ipBuckets = new Map<string, RateBucket>();

export function resetDemoRateLimiter(): void {
  ipBuckets.clear();
}

function extractClientIp(req: IncomingMessage & { ip?: string }): string {
  const xff = req.headers['x-forwarded-for'];
  const rawXff = Array.isArray(xff) ? xff[0] : xff;
  if (typeof rawXff === 'string' && rawXff.trim()) {
    return rawXff.split(',')[0].trim();
  }
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(
  ip: string,
  maxRequests = RATE_LIMIT_MAX_PER_WINDOW,
  windowMs = RATE_LIMIT_WINDOW_MS
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  if (ipBuckets.size > 2000) {
    for (const [k, v] of ipBuckets.entries()) {
      if (now >= v.resetAtMs) ipBuckets.delete(k);
    }
  }

  const existing = ipBuckets.get(ip);
  if (!existing || now >= existing.resetAtMs) {
    ipBuckets.set(ip, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: 0
  };
}

export function applyMcpCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, Mcp-Session-Id, mcp-session-id, Mcp-Protocol-Version, mcp-protocol-version, Last-Event-Id, last-event-id'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJsonResponse(res: ServerResponse, statusCode: number, body: unknown): void {
  const serialized = JSON.stringify(body, null, 2);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(serialized));
  res.end(serialized);
}

class PayloadTooLargeError extends Error {
  constructor() {
    super(`Request body exceeds ${MAX_MCP_BODY_BYTES} bytes limit.`);
  }
}

async function readBoundedJsonBody(
  req: IncomingMessage & { rawBody?: Buffer; body?: unknown }
): Promise<unknown> {
  const contentLengthHeader = req.headers['content-length'];
  if (contentLengthHeader) {
    const declared = Number(Array.isArray(contentLengthHeader) ? contentLengthHeader[0] : contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_MCP_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
  }

  // Firebase Functions v2 / Express pre-reads request stream into req.rawBody & req.body
  if (Buffer.isBuffer(req.rawBody)) {
    if (req.rawBody.byteLength > MAX_MCP_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    const rawStr = req.rawBody.toString('utf8').trim();
    if (!rawStr) return {};
    return JSON.parse(rawStr);
  }

  if (req.body !== undefined && req.body !== null && typeof req.body === 'object') {
    const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (approxBytes > MAX_MCP_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_MCP_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export const GLAMA_CONNECTOR_VERIFICATION = {
  $schema: 'https://glama.ai/mcp/schemas/connector.json',
  claim: 'glama_claim_29A9basL0jPNf9wE_ZMTOG3bBbFP8keO'
} as const;

export function buildDiscoveryCardPayload() {
  return {
    service: CARAKUSS_DEMO_SERVICE_NAME,
    engine: 'theEngine',
    version: CARAKUSS_DEMO_VERSION,
    title: 'Genesis RPG — Free Taste of Combat (Carakuss Dawn Ambush MCP)',
    protocol: 'MCP Streamable HTTP (stateless JSON-RPC 2.0)',
    endpoint: 'https://genesisrpg.com/mcp',
    authentication: 'none (public zero-auth demo with HMAC-SHA256 signed stateToken)',
    tools: [
      'carakuss_start_encounter',
      'carakuss_resolve_surprise_and_initiative',
      'carakuss_execute_action',
      'carakuss_switch_procedure'
    ],
    resources: [CARAKUSS_DEMO_RESOURCE_URI],
    prompts: [CARAKUSS_DEMO_PROMPT_NAME],
    quickstartConfig: {
      mcpServers: {
        'theEngine-carakuss-demo': {
          url: 'https://genesisrpg.com/mcp'
        }
      }
    },
    geminiCliQuickstart: {
      cliCommand: 'gemini mcp add --scope user --transport http theEngine-carakuss https://genesisrpg.com/mcp',
      settingsJson: {
        mcpServers: {
          'theEngine-carakuss-demo': {
            httpUrl: 'https://genesisrpg.com/mcp'
          }
        }
      }
    },
    links: {
      connectionGuide: 'https://genesisrpg.com/regulum/about/mcp/',
      machinaGuide: 'https://genesisrpg.com/machina/mcp',
      webSuite: 'https://genesisrpg.com/machina/',
      combatWizard: 'https://genesisrpg.com/machina/combat?preset=carakuss',
      backstory: 'https://genesisrpg.com/universum/risingsun/'
    }
  };
}

export interface HandleCarakussMcpOptions {
  secret?: string;
  maxRequestsPerMinute?: number;
}

export async function handleCarakussMcpHttpRequest(
  req: IncomingMessage & { rawBody?: Buffer; body?: unknown; ip?: string; path?: string },
  res: ServerResponse,
  options: HandleCarakussMcpOptions = {}
): Promise<void> {
  applyMcpCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const rawPath =
    typeof req.path === 'string' && req.path
      ? req.path
      : typeof req.url === 'string'
        ? req.url.split('?')[0]
        : '';
  const normalizedPath = rawPath.replace(/\/+$/, '');
  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    (normalizedPath === '/mcp/.well-known/glama.json' || normalizedPath === '/.well-known/glama.json')
  ) {
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.method === 'HEAD') {
      const serialized = JSON.stringify(GLAMA_CONNECTOR_VERIFICATION, null, 2);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Length', Buffer.byteLength(serialized));
      res.end();
      return;
    }
    sendJsonResponse(res, 200, GLAMA_CONNECTOR_VERIFICATION);
    return;
  }

  const ip = extractClientIp(req);
  const rl = checkRateLimit(ip, options.maxRequestsPerMinute ?? RATE_LIMIT_MAX_PER_WINDOW);
  res.setHeader('X-RateLimit-Limit', String(options.maxRequestsPerMinute ?? RATE_LIMIT_MAX_PER_WINDOW));
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining));

  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    sendJsonResponse(res, 429, {
      jsonrpc: '2.0',
      error: {
        code: -32005,
        message: `Rate limit exceeded: max ${options.maxRequestsPerMinute ?? RATE_LIMIT_MAX_PER_WINDOW} requests per minute per IP. Retry after ${rl.retryAfterSeconds}s.`
      },
      id: null
    });
    return;
  }

  if (req.method === 'DELETE') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === 'GET') {
    const accept = String(req.headers.accept || '').toLowerCase();
    const hasSession = Boolean(req.headers['mcp-session-id']);
    // Friendly JSON discovery card for browsers, crawlers, and curl health checks
    if (!hasSession && (!accept.includes('text/event-stream') || accept.includes('text/html') || accept.includes('application/json') || accept === '*/*' || accept === '')) {
      sendJsonResponse(res, 200, buildDiscoveryCardPayload());
      return;
    }
    // Stateless Streamable HTTP servers return 405 Method Not Allowed on standalone SSE stream probes so MCP clients use stateless POST cleanly
    res.statusCode = 405;
    res.setHeader('Allow', 'POST, OPTIONS, DELETE');
    sendJsonResponse(res, 405, {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method Not Allowed: theEngine-carakuss-demo runs in stateless JSON-response mode over POST /mcp.'
      },
      id: null
    });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET, DELETE, OPTIONS');
    sendJsonResponse(res, 405, {
      jsonrpc: '2.0',
      error: { code: -32000, message: `Unsupported HTTP method "${req.method}".` },
      id: null
    });
    return;
  }

  // MCP StreamableHTTPServerTransport requires Accept to include both application/json and text/event-stream;
  // normalize permissive client Accept headers so curl/ChatGPT/lightweight HTTP MCP clients never trip a 406!
  const currentAccept = String(req.headers.accept || '');
  if (!currentAccept.includes('application/json') || !currentAccept.includes('text/event-stream')) {
    req.headers.accept = 'application/json, text/event-stream';
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readBoundedJsonBody(req);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJsonResponse(res, 413, {
        jsonrpc: '2.0',
        error: { code: -32700, message: err.message },
        id: null
      });
      return;
    }
    sendJsonResponse(res, 400, {
      jsonrpc: '2.0',
      error: { code: -32700, message: 'Parse error: request body must be valid JSON.' },
      id: null
    });
    return;
  }

  const mcpServer = createCarakussDemoMcpServer({ secret: options.secret });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    mcpServer.close().catch(() => {});
  });

  try {
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, parsedBody);
  } catch (err) {
    if (!res.headersSent) {
      const message = err instanceof Error ? err.message : String(err);
      sendJsonResponse(res, 500, {
        jsonrpc: '2.0',
        error: { code: -32603, message: `Internal MCP error: ${message}` },
        id: null
      });
    }
  }
}
