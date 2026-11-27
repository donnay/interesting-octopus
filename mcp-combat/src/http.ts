import crypto from 'node:crypto';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { createCaudexMachinaMcpServer } from './server/mcpServer.js';
import { buildLlmsDiscoveryText } from './server/llmsTxt.js';
import { generateOpenApiSpec } from './server/openapi.js';
import { STATIC_RESOURCES } from './server/resources.js';
import { TOOL_DEFINITIONS } from './server/tools.js';
import { EncounterStore } from './state/store.js';

export interface CombatHttpServerOptions {
  store?: EncounterStore;
  baseUrl?: string;
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function applyCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, mcp-session-id, mcp-protocol-version, last-event-id'
  );
  res.setHeader('Access-Control-Expose-Headers', 'mcp-session-id');
}

export function createCombatHttpServer(options: CombatHttpServerOptions = {}): http.Server {
  const store = options.store ?? new EncounterStore();
  const transports = new Map<string, StreamableHTTPServerTransport>();

  return http.createServer(async (req, res) => {
    applyCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const hostHeader = req.headers.host || 'localhost:8787';
    const requestBaseUrl = options.baseUrl ?? `http://${hostHeader}`;
    const url = new URL(req.url ?? '/', requestBaseUrl);
    const pathname = url.pathname;

    try {
      if (pathname === '/health' && req.method === 'GET') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'caudex-machina-combat',
          version: '1.0.0',
          activeEncounters: store.listIds().length
        });
        return;
      }

      if (pathname === '/llms.txt' && req.method === 'GET') {
        const text = buildLlmsDiscoveryText(requestBaseUrl);
        res.writeHead(200, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Length': Buffer.byteLength(text)
        });
        res.end(text);
        return;
      }

      if (pathname === '/openapi.json' && req.method === 'GET') {
        sendJson(res, 200, generateOpenApiSpec(requestBaseUrl));
        return;
      }

      if (pathname === '/api/resources' && req.method === 'GET') {
        const resources = STATIC_RESOURCES.map((r) => ({
          uri: r.uri,
          name: r.name,
          title: r.title,
          description: r.description,
          mimeType: r.mimeType,
          content: r.mimeType === 'application/json' ? JSON.parse(r.getText()) : r.getText()
        }));
        sendJson(res, 200, { resources });
        return;
      }

      if (pathname.startsWith('/api/tools/') && req.method === 'POST') {
        const toolName = pathname.slice('/api/tools/'.length);
        const tool = TOOL_DEFINITIONS.find((t) => t.name === toolName);
        if (!tool) {
          sendJson(res, 404, { error: `Unknown tool "${toolName}".` });
          return;
        }

        const rawBody = await readJsonBody(req);
        const parsed = tool.zodSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid request payload',
            issues: parsed.error.issues
          });
          return;
        }

        try {
          const authHeader = req.headers.authorization;
          const idToken =
            typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
              ? authHeader.slice(7).trim()
              : undefined;
          const result = await tool.execute(parsed.data, store, { idToken });
          sendJson(res, 200, result);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          sendJson(res, 400, { error: message });
        }
        return;
      }

      if (pathname === '/mcp') {
        const sessionIdHeader = req.headers['mcp-session-id'];
        const sessionId = Array.isArray(sessionIdHeader) ? sessionIdHeader[0] : sessionIdHeader;

        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          let transport = sessionId ? transports.get(sessionId) : undefined;

          if (!transport && !sessionId && isInitializeRequest(body)) {
            transport = new StreamableHTTPServerTransport({
              sessionIdGenerator: () => crypto.randomUUID(),
              onsessioninitialized: (sid) => {
                if (transport) transports.set(sid, transport);
              }
            });
            transport.onclose = () => {
              if (transport?.sessionId) {
                transports.delete(transport.sessionId);
              }
            };
            const mcpServer = createCaudexMachinaMcpServer(store);
            await mcpServer.connect(transport);
          }

          if (!transport) {
            sendJson(res, 400, {
              jsonrpc: '2.0',
              error: {
                code: -32000,
                message: 'Bad Request: No valid MCP session ID provided or request is not initialize.'
              },
              id: null
            });
            return;
          }

          await transport.handleRequest(req, res, body);
          return;
        }

        if (req.method === 'GET' || req.method === 'DELETE') {
          const transport = sessionId ? transports.get(sessionId) : undefined;
          if (!transport) {
            sendJson(res, 400, { error: 'Invalid or missing mcp-session-id header.' });
            return;
          }
          await transport.handleRequest(req, res);
          return;
        }
      }

      sendJson(res, 404, { error: `Route "${pathname}" not found.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: message });
      }
    }
  });
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  const port = Number(process.env.PORT || 8787);
  const server = createCombatHttpServer();
  server.listen(port, () => {
    console.log(`Caudex Machina MCP & OpenAPI server listening on http://localhost:${port}`);
    console.log(`  - MCP Streamable HTTP: http://localhost:${port}/mcp`);
    console.log(`  - OpenAPI 3.1 Spec:    http://localhost:${port}/openapi.json`);
    console.log(`  - LLM Discovery:       http://localhost:${port}/llms.txt`);
  });
}
