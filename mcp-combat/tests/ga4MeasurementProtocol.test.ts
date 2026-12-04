import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  GA4_MEASUREMENT_ID,
  classifyClientFamily,
  deriveAnonymousClientId,
  extractMcpTelemetryEvent,
  sendServerGa4Event
} = require('../../functions/ga4MeasurementProtocol.js');

describe('Server-Side GA4 Measurement Protocol Helper (functions/ga4MeasurementProtocol.js)', () => {
  it('classifies MCP and crawler clients into low-cardinality families', () => {
    expect(GA4_MEASUREMENT_ID).toBe('G-WQ787F9BJ0');
    expect(classifyClientFamily('Google-Antigravity/2.0')).toBe('antigravity');
    expect(classifyClientFamily('node', 'gemini-cli-mcp-client')).toBe('gemini_cli');
    expect(classifyClientFamily('claude-code/1.0')).toBe('claude');
    expect(classifyClientFamily('Cursor/0.49')).toBe('cursor');
    expect(classifyClientFamily('Mozilla/5.0 Discordbot/2.0')).toBe('social_crawler');
    expect(classifyClientFamily('curl/8.7.1')).toBe('cli_or_sdk');
  });

  it('derives a deterministic zero-PII numeric client_id (<uint32>.<uint32>)', () => {
    const req = {
      headers: {
        'x-forwarded-for': '203.0.113.42, 10.0.0.1',
        'user-agent': 'Google-Antigravity/2.0'
      }
    };
    const cid1 = deriveAnonymousClientId(req);
    const cid2 = deriveAnonymousClientId(req);
    expect(cid1).toBe(cid2);
    expect(cid1).toMatch(/^\d+\.\d+$/);
    expect(cid1).not.toContain('203.0.113.42');
  });

  it('extracts mcp_discovery and mcp_tool_call telemetry cleanly from HTTP requests', () => {
    const getEvent = extractMcpTelemetryEvent({
      method: 'GET',
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/135.0' }
    });
    expect(getEvent).toEqual({
      eventName: 'mcp_discovery',
      params: {
        engine_module: 'mcp_server',
        mcp_method: 'GET /mcp',
        mcp_client: 'browser'
      }
    });

    const toolCallEvent = extractMcpTelemetryEvent({
      method: 'POST',
      headers: { 'user-agent': 'Google-Antigravity/2.0' },
      body: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'carakuss_start_encounter',
          arguments: {
            playerRole: 'nixole',
            procedureLevel: 3,
            mode: 'live_dice'
          }
        }
      }
    });
    expect(toolCallEvent).toEqual({
      eventName: 'mcp_tool_call',
      params: {
        engine_module: 'mcp_server',
        mcp_method: 'tools/call',
        mcp_tool: 'carakuss_start_encounter',
        mcp_client: 'antigravity',
        procedure_level: 3,
        roll_mode: 'live_dice',
        combat_action: undefined
      }
    });
  });

  it('filters automated MCP directory probes and unrecognized handshake polling while preserving real tool calls', () => {
    // Directory synthetic tool probes (__mcp_index_nonexistent__, __verifymcp_auth_probe_*)
    expect(
      extractMcpTelemetryEvent({
        method: 'POST',
        headers: { 'user-agent': 'GlamaBot/1.0' },
        body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: '__mcp_index_nonexistent__' } }
      })
    ).toBeNull();
    expect(
      extractMcpTelemetryEvent({
        method: 'POST',
        headers: {},
        body: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: '__verifymcp_auth_probe_5098fdedbb631bd2__' } }
      })
    ).toBeNull();

    // Unrecognized / generic scraper handshake polling (GET /mcp, initialize, tools/list)
    expect(extractMcpTelemetryEvent({ method: 'GET', headers: { 'user-agent': 'Go-http-client/2.0' } })).toBeNull();
    expect(
      extractMcpTelemetryEvent({
        method: 'POST',
        headers: { 'user-agent': 'python-httpx/0.27.0' },
        body: { jsonrpc: '2.0', id: 3, method: 'initialize', params: { clientInfo: { name: 'glama-indexer' } } }
      })
    ).toBeNull();
    expect(
      extractMcpTelemetryEvent({
        method: 'POST',
        headers: { 'user-agent': '' },
        body: { jsonrpc: '2.0', id: 4, method: 'tools/list' }
      })
    ).toBeNull();

    // Genuine gameplay tools/call from an unlisted client is still recorded
    const realExternalCall = extractMcpTelemetryEvent({
      method: 'POST',
      headers: { 'user-agent': 'CustomAgent/1.0' },
      body: {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'carakuss_execute_action', arguments: { actionType: 'aimed_shot' } }
      }
    });
    expect(realExternalCall).toEqual({
      eventName: 'mcp_tool_call',
      params: {
        engine_module: 'mcp_server',
        mcp_method: 'tools/call',
        mcp_tool: 'carakuss_execute_action',
        mcp_client: 'other',
        procedure_level: undefined,
        roll_mode: undefined,
        combat_action: 'aimed_shot'
      }
    });

    // Recognized client initialize still tracked
    expect(
      extractMcpTelemetryEvent({
        method: 'POST',
        headers: { 'user-agent': 'Google-Antigravity/2.0' },
        body: { jsonrpc: '2.0', id: 6, method: 'initialize' }
      })
    ).toEqual({
      eventName: 'mcp_session_init',
      params: {
        engine_module: 'mcp_server',
        mcp_method: 'initialize',
        mcp_client: 'antigravity'
      }
    });
  });

  it('skips cleanly when GA4_MP_API_SECRET is UNCONFIGURED and posts valid payload when configured', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const req = { headers: { 'user-agent': 'Cursor/1.0' }, ip: '198.51.100.7' };

    const skipped = await sendServerGa4Event(
      req,
      'mcp_tool_call',
      { mcp_tool: 'carakuss_start_encounter' },
      { apiSecret: 'UNCONFIGURED', fetchImpl: mockFetch }
    );
    expect(skipped).toEqual({ sent: false, reason: 'missing_secret' });
    expect(mockFetch).not.toHaveBeenCalled();

    const sent = await sendServerGa4Event(
      req,
      'mcp_tool_call',
      { engine_module: 'mcp_server', mcp_tool: 'carakuss_start_encounter', procedure_level: 3 },
      { apiSecret: 'test_mp_secret_123', fetchImpl: mockFetch }
    );
    expect(sent).toEqual({ sent: true, status: 204 });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(calledUrl).toContain('measurement_id=G-WQ787F9BJ0');
    expect(calledUrl).toContain('api_secret=test_mp_secret_123');
    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.client_id).toMatch(/^\d+\.\d+$/);
    expect(parsedBody.events[0]).toEqual({
      name: 'mcp_tool_call',
      params: {
        engagement_time_msec: 100,
        engine_module: 'mcp_server',
        mcp_tool: 'carakuss_start_encounter',
        procedure_level: 3
      }
    });
  });
});
