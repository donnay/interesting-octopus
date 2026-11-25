#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createCaudexMachinaMcpServer } from './server/mcpServer.js';
import { EncounterStore } from './state/store.js';

async function main(): Promise<void> {
  const store = new EncounterStore();
  const server = createCaudexMachinaMcpServer(store);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Fatal Caudex Machina MCP stdio error:', err);
  process.exit(1);
});
