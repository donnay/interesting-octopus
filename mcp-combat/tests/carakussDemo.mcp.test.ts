import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, beforeEach } from 'vitest';
import {
  CARAKUSS_DEMO_PROMPT_NAME,
  CARAKUSS_DEMO_RESOURCE_URI,
  createCarakussDemoMcpServer,
  executeCarakussAction,
  executeCarakussResolveSurpriseAndInitiative,
  executeCarakussStartEncounter,
  executeCarakussSwitchProcedure
} from '../src/demo/carakussDemoServer.js';
import {
  handleCarakussMcpHttpRequest,
  resetDemoRateLimiter
} from '../src/demo/httpHandler.js';
import {
  decodeCarakussStateToken,
  encodeCarakussStateToken,
  StateTokenError
} from '../src/demo/stateToken.js';
import { createPresetEncounter } from '../src/engine/presets.js';

describe('Public Carakuss Dawn Demo MCP ("The First Taste Is Free" — #178)', () => {
  const TEST_SECRET = 'unit-test-hmac-secret-carakuss-178';

  beforeEach(() => {
    resetDemoRateLimiter();
  });

  it('reproduces 100% canonical Carakuss Dawn benchmark math (61 Marks -> 78% - 15% = 63% -> roll 35 -> 27 DP -> 123% shoulder -> 308%/246%/185%/123% organ systems -> 97 miss)', () => {
    // 1. Start Encounter in rulebook_benchmark mode
    const started = executeCarakussStartEncounter(
      {
        playerRole: 'nixole',
        procedureLevel: 3,
        mode: 'rulebook_benchmark'
      },
      TEST_SECRET
    );

    expect(started.engine).toBe('theEngine');
    expect(started.toHitPreview.vaughnVsNixole.marksmanship).toBe(61);
    expect(started.toHitPreview.vaughnVsNixole.baseToHitPct).toBe(78);
    expect(started.toHitPreview.vaughnVsNixole.adversityMod).toBe(19);
    expect(started.toHitPreview.vaughnVsNixole.percentAgainst).toBe(15);
    expect(started.toHitPreview.vaughnVsNixole.netToHitPct).toBe(63);

    const nixoleStart = started.combatants.find((c) => c.id === 'nixole')!;
    expect(nixoleStart.weapon.name).toBe('Auto Pistol');
    expect(nixoleStart.weapon.maxAmmo).toBe(40);
    expect(nixoleStart.apRemaining).toBe(63);
    expect(nixoleStart.surpriseThresholdProc2And3).toBe(62);

    const vaughnStart = started.combatants.find((c) => c.id === 'vaughn')!;
    expect(vaughnStart.weapon.name).toBe('Fusion Rifle');
    expect(vaughnStart.apRemaining).toBe(50);
    expect(vaughnStart.surpriseThresholdProc2And3).toBe(67);

    // 2. Resolve Step 1 Surprise & Step 2 Primary Attack
    const init = executeCarakussResolveSurpriseAndInitiative(
      { stateToken: started.stateToken },
      TEST_SECRET
    );

    expect(init.step1Surprise.winnerActor).toBe('vaughn');
    expect(init.step1Surprise.soleAttackerRound1).toBe('vaughn');
    expect(init.step1Surprise.campWakeCheck?.wakingThreshold).toBe(81);
    expect(init.step1Surprise.campWakeCheck?.wokeUp).toBe(true);
    expect(init.step2PrimaryAttack.marginDifferenceNixoleVsVaughn).toBe(27);
    expect(init.step2PrimaryAttack.exceeds30LockoutThreshold).toBe(false);

    // 3. Execute Vaughn's 2-shot Round 1 volley (roll 35 direct shoulder hit + roll 97 miss)
    const volley = executeCarakussAction(
      {
        stateToken: init.stateToken,
        actor: 'vaughn',
        actionType: 'aimed_shot',
        targetLocation: 'right_shoulder',
        shots: 2
      },
      TEST_SECRET
    );

    expect(volley.shots).toHaveLength(2);
    const shot1 = volley.shots![0] as any;
    const shot2 = volley.shots![1] as any;

    expect(shot1.d100Roll).toBe(35);
    expect(shot1.netToHitPct).toBe(63);
    expect(shot1.marginUnder).toBe(28);
    expect(shot1.isHit).toBe(true);
    expect(shot1.isDirectPlacedHit).toBe(true);
    expect(shot1.damage.tissueDamagePoints).toBe(27);
    expect(shot1.damage.segmentMaxDP).toBe(22);
    expect(shot1.damage.tissueDamagePct).toBe(123);
    expect(shot1.damage.organSystemDamage).toEqual({
      tableRow: 'Shoulder / Upper Torso Girdle',
      circulatoryPct: 308,
      respiratoryPct: 246,
      nervousEndocrinePct: 185,
      digestiveExcretoryPct: 123,
      allSystemsLost: true,
      clinicallyDead: true,
      deathInHours: 4
    });

    expect(shot2.d100Roll).toBe(97);
    expect(shot2.isHit).toBe(false);

    // 4. K'tchk (aracnian_ally) attaches the camp ship's Low Kaa-compatible Grim Reaper in Round 2
    const stabilized = executeCarakussAction(
      {
        stateToken: volley.stateToken,
        actor: 'aracnian_ally',
        actionType: 'stabilize_with_grim_reaper'
      },
      TEST_SECRET
    );

    const nixoleAfter = stabilized.combatants.find((c) => c.id === 'nixole')!;
    expect(nixoleAfter.awake).toBe(true);
    expect(nixoleAfter.organSystemTrauma?.clinicallyDead).toBe(false);
    expect(nixoleAfter.organSystemTrauma?.deathInHours).toBeNull();
  });

  it('rejects tampered, malformed, and expired HMAC stateTokens with clean StateTokenError codes', () => {
    const started = executeCarakussStartEncounter({ mode: 'live_dice' }, TEST_SECRET);
    const [payloadB64, sig] = started.stateToken.split('.');

    // Tamper with the base64url payload (attempting to inflate Nixole AP to 999)
    const decodedJson = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    decodedJson.enc.c[1].ap = 999;
    const forgedPayload = Buffer.from(JSON.stringify(decodedJson), 'utf8').toString('base64url');
    const tamperedToken = `${forgedPayload}.${sig}`;

    expect(() => decodeCarakussStateToken(tamperedToken, { secret: TEST_SECRET })).toThrow(
      StateTokenError
    );
    expect(() =>
      executeCarakussResolveSurpriseAndInitiative(
        { stateToken: tamperedToken },
        TEST_SECRET
      )
    ).toThrow(/HMAC-SHA256 signature verification failed/i);

    // Wrong signing secret rejected
    expect(() =>
      decodeCarakussStateToken(started.stateToken, { secret: 'wrong-secret' })
    ).toThrow(/HMAC-SHA256 signature verification failed/i);

    // Expired token rejected
    const expiredToken = encodeCarakussStateToken(
      {
        state: createPresetEncounter('carakuss', 3),
        playerRole: 'nixole',
        mode: 'live_dice'
      },
      { secret: TEST_SECRET, nowSec: 1000, ttlSeconds: 60 }
    );
    expect(() =>
      decodeCarakussStateToken(expiredToken, { secret: TEST_SECRET, nowSec: 2000 })
    ).toThrow(/expired/i);
  });

  it('supports live playthroughs where Nixole survives Round 1, takes cover, switches procedure, and counter-attacks in Round 2', () => {
    const started = executeCarakussStartEncounter(
      { playerRole: 'nixole', procedureLevel: 3, mode: 'live_dice' },
      TEST_SECRET
    );

    // Dial procedure mid-encounter and verify 1/2/3 comparison (61% / 78% / 63%)
    const switched = executeCarakussSwitchProcedure(
      { stateToken: started.stateToken, procedureLevel: 2 },
      TEST_SECRET
    );
    expect(switched.activeProcedureLevel).toBe(2);
    expect(switched.procedureComparisonVaughnVsNixole.map((t) => t.vaughnNetToHitPct)).toEqual([
      61, 78, 63
    ]);

    const backToProc3 = executeCarakussSwitchProcedure(
      { stateToken: switched.stateToken, procedureLevel: 3 },
      TEST_SECRET
    );

    // Vaughn wins Surprise, but misses both shots in Round 1!
    const initR1 = executeCarakussResolveSurpriseAndInitiative(
      {
        stateToken: backToProc3.stateToken,
        manualRolls: {
          vaughnSurprise: 25,
          nixoleSurprise: 50,
          vaughnPrimary: 41,
          nixolePrimary: 68,
          partyWakeRolls: { ktchk: 95 } // K'tchk stays asleep on 95 > 81
        }
      },
      TEST_SECRET
    );
    expect(initR1.step1Surprise.campWakeCheck?.wokeUp).toBe(false);

    const vaughnMiss = executeCarakussAction(
      {
        stateToken: initR1.stateToken,
        actor: 'vaughn',
        actionType: 'fire_weapon',
        shots: 2,
        manualRolls: {
          hitRolls: [88, 92],
          nextRoundPrimaryRolls: { nixole: 28, vaughn: 52 }
        }
      },
      TEST_SECRET
    );
    // Automatically advances into Round 2 because Vaughn fired 2 shots!
    expect(vaughnMiss.round).toBe(2);

    // Nixole is conscious in Round 2: takes 3/4 heavy cover and fires her Auto Pistol back at Vaughn!
    const nixoleCover = executeCarakussAction(
      {
        stateToken: vaughnMiss.stateToken,
        actor: 'nixole',
        actionType: 'take_cover',
        coverLevel: 'three_quarter'
      },
      TEST_SECRET
    );
    const nixoleCounter = executeCarakussAction(
      {
        stateToken: nixoleCover.stateToken,
        actor: 'nixole',
        actionType: 'aimed_shot',
        targetLocation: 'center_mass',
        manualRolls: { hitD100: 18 }
      },
      TEST_SECRET
    );
    expect((nixoleCounter.shots![0] as any).isHit).toBe(true);
    const vaughnAfter = nixoleCounter.combatants.find((c) => c.id === 'vaughn')!;
    expect(vaughnAfter.injuredSegments.length).toBeGreaterThan(0);
  });

  it('exposes all 4 tools, genesis://demo/carakuss-dawn resource, and play_carakuss_dawn prompt over MCP protocol + stateless HTTP with rate limiting & CORS', async () => {
    // 1. InMemory MCP protocol verification
    const mcpServer = createCarakussDemoMcpServer({ secret: TEST_SECRET });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test-mcp-client', version: '1.0.0' });
    await Promise.all([mcpServer.connect(serverTransport), client.connect(clientTransport)]);

    const toolsList = await client.listTools();
    expect(toolsList.tools.map((t) => t.name)).toEqual([
      'carakuss_start_encounter',
      'carakuss_resolve_surprise_and_initiative',
      'carakuss_execute_action',
      'carakuss_switch_procedure'
    ]);

    const resList = await client.listResources();
    expect(resList.resources.map((r) => r.uri)).toContain(CARAKUSS_DEMO_RESOURCE_URI);
    const readRes = await client.readResource({ uri: CARAKUSS_DEMO_RESOURCE_URI });
    expect((readRes.contents[0] as any).text).toContain('https://genesisrpg.com/machina/');

    const promptsList = await client.listPrompts();
    expect(promptsList.prompts.map((p) => p.name)).toContain(CARAKUSS_DEMO_PROMPT_NAME);
    const promptMsg = await client.getPrompt({
      name: CARAKUSS_DEMO_PROMPT_NAME,
      arguments: { playerRole: 'nixole', procedureLevel: '3' }
    });
    expect((promptMsg.messages[0].content as any).text).toContain('theEngine');

    await client.close();
    await mcpServer.close();

    // 2. Stateless Streamable HTTP handler verification (CORS, Browser GET discovery, JSON-RPC POST, and 429 rate limiter)
    const server = http.createServer((req, res) => {
      handleCarakussMcpHttpRequest(req, res, {
        secret: TEST_SECRET,
        maxRequestsPerMinute: 4
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}/mcp`;

    try {
      // OPTIONS CORS preflight
      const optRes = await fetch(baseUrl, { method: 'OPTIONS' });
      expect(optRes.status).toBe(204);
      expect(optRes.headers.get('access-control-expose-headers')).toContain('Mcp-Session-Id');

      // Browser GET discovery card
      const getRes = await fetch(baseUrl, { headers: { Accept: 'text/html' } });
      expect(getRes.status).toBe(200);
      const discovery = (await getRes.json()) as any;
      expect(discovery.service).toBe('theEngine-carakuss-demo');
      expect(discovery.engine).toBe('theEngine');

      // Stateless MCP JSON-RPC tools/call (works on cold instance WITHOUT prior initialize session ID!)
      const rpcRes = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'carakuss_start_encounter',
            arguments: { playerRole: 'nixole', procedureLevel: 3, mode: 'rulebook_benchmark' }
          }
        })
      });
      expect(rpcRes.status).toBe(200);
      const rpcJson = (await rpcRes.json()) as any;
      const toolOutput = JSON.parse(rpcJson.result.content[0].text);
      expect(toolOutput.toHitPreview.vaughnVsNixole.netToHitPct).toBe(63);
      expect(typeof toolOutput.stateToken).toBe('string');

      // Follow-up stateless call verifying HMAC stateToken across a brand-new server instance
      const rpcRes2 = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'carakuss_resolve_surprise_and_initiative',
            arguments: { stateToken: toolOutput.stateToken }
          }
        })
      });
      expect(rpcRes2.status).toBe(200);

      // 5th request in window exceeds maxRequestsPerMinute: 4 -> HTTP 429
      await fetch(baseUrl, { headers: { Accept: 'application/json' } });
      const rlRes = await fetch(baseUrl, { headers: { Accept: 'application/json' } });
      expect(rlRes.status).toBe(429);

      // Glama verification route stays public and is handled before rate limiting or MCP discovery
      const glamaRes = await fetch(`${baseUrl}/.well-known/glama.json`, { redirect: 'manual' });
      expect(glamaRes.status).toBe(200);
      expect(glamaRes.headers.get('content-type')).toContain('application/json');
      expect(await glamaRes.json()).toEqual({
        $schema: 'https://glama.ai/mcp/schemas/connector.json',
        claim: 'glama_claim_29A9basL0jPNf9wE_ZMTOG3bBbFP8keO'
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
