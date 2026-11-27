import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { EncounterStore } from '../state/store.js';
import { registerPrompts } from './prompts.js';
import { registerResources } from './resources.js';
import { TOOL_DEFINITIONS } from './tools.js';

export function createCaudexMachinaMcpServer(store = new EncounterStore()): McpServer {
  const server = new McpServer(
    {
      name: 'caudex-machina-combat',
      version: '1.0.0'
    },
    {
      capabilities: {
        prompts: {},
        resources: {},
        tools: {}
      }
    }
  );

  registerPrompts(server);
  registerResources(server);

  for (const tool of TOOL_DEFINITIONS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.zodSchema,
        annotations: tool.annotations
      },
      async (args) => {
        try {
          const result = await tool.execute(args, store, {});
          return {
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify(result, null, 2)
              }
            ],
            structuredContent: result
          };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify({ error: message }, null, 2)
              }
            ]
          };
        }
      }
    );
  }

  return server;
}
