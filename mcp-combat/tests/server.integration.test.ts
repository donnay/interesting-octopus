import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createCaudexMachinaMcpServer,
  createCombatHttpServer,
  EncounterStore
} from '../src/index.js';

describe('MCP Server Integration (Prompts, Resources, Tools & HTTP/OpenAPI Discovery)', () => {
  let closeables: Array<() => Promise<void> | void> = [];

  afterEach(async () => {
    for (const fn of closeables.reverse()) {
      await fn();
    }
    closeables = [];
  });

  it('registers all 2 MCP Prompts, 5 Resources, and 9 Tools over InMemoryTransport and conducts Carakuss Round 1->2', async () => {
    const store = new EncounterStore();
    const mcpServer = createCaudexMachinaMcpServer(store);
    const client = new Client({ name: 'test-client', version: '1.0.0' });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([mcpServer.connect(serverTransport), client.connect(clientTransport)]);
    closeables.push(() => client.close(), () => mcpServer.close());

    // 1. Discover Prompts
    const prompts = await client.listPrompts();
    const promptNames = prompts.prompts.map((p) => p.name);
    expect(promptNames).toContain('genesis-gm-conductor');
    expect(promptNames).toContain('explain-procedure-tiers');
    expect(promptNames).toContain('genesis_living_world_narrator');

    const conductorPrompt = await client.getPrompt({
      name: 'genesis-gm-conductor',
      arguments: { procedure_tier: '3' }
    });
    expect(conductorPrompt.messages[0].content.type).toBe('text');
    expect((conductorPrompt.messages[0].content as { text: string }).text).toContain('5-Step Combat State Machine');

    // 2. Discover & Read Resources
    const resources = await client.listResources();
    const uris = resources.resources.map((r) => r.uri);
    expect(uris).toEqual(
      expect.arrayContaining([
        'machina://rules/combat-state-machine',
        'machina://catalog/species',
        'machina://catalog/weapons',
        'machina://catalog/armors-and-triage',
        'machina://guardrails/lore',
        'genesis://tables/character-life',
        'genesis://tables/medical-and-healing',
        'genesis://tables/chargen',
        'genesis://tables/star-travel',
        'genesis://species/catalog',
        'genesis://equipment/catalog',
        'genesis://adventures/catalog'
      ])
    );

    const loreRes = await client.readResource({ uri: 'machina://guardrails/lore' });
    expect((loreRes.contents[0] as { text: string }).text).toContain('Diplomat Wrist Laser');

    const starTravelRes = await client.readResource({ uri: 'genesis://tables/star-travel' });
    expect((starTravelRes.contents[0] as { text: string }).text).toContain('Alpha Centauri');

    // 3. Discover Tools
    const tools = await client.listTools();
    expect(tools.tools.length).toBe(23);

    // 4. End-to-End Carakuss Dawn Ambush through MCP Tools
    const created = await client.callTool({
      name: 'machina_create_encounter',
      arguments: { preset: 'carakuss', procedure: 3 }
    });
    const createdJson = JSON.parse((created.content as Array<{ text: string }>)[0].text);
    const encounterId = createdJson.encounter_id as string;
    expect(encounterId).toBeTruthy();

    const surprise = await client.callTool({
      name: 'machina_step1_surprise',
      arguments: { encounter_id: encounterId, useCanonicalExample: true }
    });
    const surpriseJson = JSON.parse((surprise.content as Array<{ text: string }>)[0].text);
    expect(surpriseJson.winner_id).toBe('vaughn');
    expect(surpriseJson.mathAudit).toMatchObject({
      engine: 'theEngine',
      ruleset: 'Caudex Regulum',
      tablesConsulted: expect.arrayContaining([expect.stringContaining('Surprise')])
    });
    expect(surpriseJson.mathAudit.rollsUsed.length).toBeGreaterThanOrEqual(2);

    const preview = await client.callTool({
      name: 'machina_step4_preview_to_hit',
      arguments: { encounter_id: encounterId, attacker_id: 'vaughn', target_id: 'nixole' }
    });
    const previewJson = JSON.parse((preview.content as Array<{ text: string }>)[0].text);
    expect(previewJson.preview.marksmanship).toBe(61);
    expect(previewJson.preview.baseToHit).toBe(78);
    expect(previewJson.preview.percentAgainst).toBe(15);
    expect(previewJson.preview.netToHit).toBe(63);
    expect(previewJson.mathAudit).toMatchObject({
      engine: 'theEngine',
      ruleset: 'Caudex Regulum',
      effectiveTarget: 63
    });
    expect(previewJson.mathAudit.tablesConsulted.length).toBeGreaterThan(0);

    const attack = await client.callTool({
      name: 'machina_step4_and_5_resolve_attack',
      arguments: {
        encounter_id: encounterId,
        attacker_id: 'vaughn',
        target_id: 'nixole',
        aimed_segment: 'rightArm',
        manual_rolls: { hitD100: 35 }
      }
    });
    const attackJson = JSON.parse((attack.content as Array<{ text: string }>)[0].text);
    expect(attackJson.is_hit).toBe(true);
    expect(attackJson.is_placed_shot).toBe(true);
    expect(attackJson.damage.rawDamage).toBe(27);
    expect(attackJson.damage.armorAbsorbed).toBe(0);
    expect(attackJson.damage.netDamage).toBe(27);
    expect(attackJson.damage.pctDamage).toBe(123);
    expect(attackJson.damage.disabled).toBe(true);
    expect(attackJson.damage.organDamage.circulatoryPct).toBe(308);
    expect(attackJson.damage.organDamage.clinicallyDead).toBe(true);
    expect(attackJson.mathAudit).toMatchObject({
      engine: 'theEngine',
      ruleset: 'Caudex Regulum',
      rollSource: 'manual',
      effectiveTarget: 63
    });
    expect(attackJson.mathAudit.rollsUsed).toEqual(
      expect.arrayContaining([expect.objectContaining({ sides: 100, value: 35, source: 'manual' })])
    );
    expect(attackJson.mathAudit.tablesConsulted).toEqual(
      expect.arrayContaining([expect.stringContaining('Table #3.3')])
    );

    // Incompatible Grim Reaper on Low Kaa should succeed at MCP transport level but report applied=false
    const grim = await client.callTool({
      name: 'machina_apply_triage',
      arguments: { encounter_id: encounterId, target_id: 'nixole', mode: 'grimReaper' }
    });
    const grimJson = JSON.parse((grim.content as Array<{ text: string }>)[0].text);
    expect(grimJson.applied).toBe(false);
    expect(grimJson.rejected_reason).toBe('XENOBIOLOGY_INCOMPATIBLE');
    expect(grimJson.mathAudit).toMatchObject({
      engine: 'theEngine',
      ruleset: 'Caudex Regulum'
    });

    const nextRound = await client.callTool({
      name: 'machina_advance_turn_or_round',
      arguments: { encounter_id: encounterId, mode: 'next_round' }
    });
    const nextRoundJson = JSON.parse((nextRound.content as Array<{ text: string }>)[0].text);
    expect(nextRoundJson.round).toBe(2);
    expect(nextRoundJson.step).toBe(2);
  });

  it('serves /openapi.json (3.1.0), /llms.txt, REST /api/tools/*, and Streamable HTTP /mcp', async () => {
    const store = new EncounterStore();
    const httpServer = createCombatHttpServer({ store });
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    closeables.push(
      () =>
        new Promise<void>((resolve, reject) =>
          httpServer.close((err) => (err ? reject(err) : resolve()))
        )
    );

    const { port } = httpServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // OpenAPI 3.1.0 check
    const specRes = await fetch(`${baseUrl}/openapi.json`);
    expect(specRes.status).toBe(200);
    const spec = (await specRes.json()) as { openapi: string; paths: Record<string, unknown> };
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/api/tools/machina_create_encounter',
        '/api/tools/machina_step1_surprise',
        '/api/tools/machina_step4_and_5_resolve_attack',
        '/api/tools/character_life_skill_check',
        '/api/tools/adventure_initialize_session',
        '/api/tools/chargen_create_character',
        '/api/tools/flight_calculate_transit'
      ])
    );

    // /llms.txt check
    const llmsRes = await fetch(`${baseUrl}/llms.txt`);
    expect(llmsRes.status).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain('Caudex Machina');
    expect(llmsText).toContain('/openapi.json');

    // REST POST /api/tools/machina_create_encounter + preview
    const createRes = await fetch(`${baseUrl}/api/tools/machina_create_encounter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preset: 'carakuss', procedure: 3 })
    });
    expect(createRes.status).toBe(200);
    const createBody = (await createRes.json()) as { encounter_id: string };

    const previewRes = await fetch(`${baseUrl}/api/tools/machina_step4_preview_to_hit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encounter_id: createBody.encounter_id,
        attacker_id: 'vaughn',
        target_id: 'nixole'
      })
    });
    expect(previewRes.status).toBe(200);
    const previewBody = (await previewRes.json()) as { preview: { netToHit: number } };
    expect(previewBody.preview.netToHit).toBe(63);

    // Streamable HTTP MCP Client check
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    const mcpClient = new Client({ name: 'http-test-client', version: '1.0.0' });
    await mcpClient.connect(transport);
    closeables.push(() => transport.terminateSession().catch(() => {}), () => mcpClient.close());

    const listed = await mcpClient.listTools();
    expect(listed.tools).toHaveLength(23);
  });
});
