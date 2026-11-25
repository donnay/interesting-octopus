import { z } from 'zod';
import { TOOL_DEFINITIONS } from './tools.js';

function stripRootJsonSchemaMeta(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== 'object') {
    return { type: 'object' };
  }
  const copy = { ...(schema as Record<string, unknown>) };
  delete copy.$schema;
  return copy;
}

export function generateOpenApiSpec(baseUrl = 'http://localhost:8787'): Record<string, unknown> {
  const paths: Record<string, unknown> = {
    '/health': {
      get: {
        operationId: 'healthCheck',
        summary: 'Service health check',
        responses: {
          '200': {
            description: 'Service is healthy'
          }
        }
      }
    },
    '/llms.txt': {
      get: {
        operationId: 'getLlmsDiscoveryIndex',
        summary: 'AI & LLM discovery index in Markdown',
        responses: {
          '200': {
            description: 'Markdown overview of all rules, MCP tools, resources, and REST endpoints',
            content: {
              'text/plain': {
                schema: { type: 'string' }
              }
            }
          }
        }
      }
    },
    '/api/resources': {
      get: {
        operationId: 'listAndReadCanonicalResources',
        summary: 'List and read all machina:// canonical rule and catalog resources',
        responses: {
          '200': {
            description: 'JSON map of canonical Genesis combat resources'
          }
        }
      }
    }
  };

  for (const tool of TOOL_DEFINITIONS) {
    const jsonSchema = stripRootJsonSchemaMeta(
      z.toJSONSchema(tool.zodSchema, { unrepresentable: 'any' })
    );

    paths[`/api/tools/${tool.name}`] = {
      post: {
        operationId: tool.name,
        summary: tool.title,
        description: tool.description,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: jsonSchema
            }
          }
        },
        responses: {
          '200': {
            description: `${tool.title} execution result`,
            content: {
              'application/json': {
                schema: { type: 'object' }
              }
            }
          },
          '400': {
            description: 'Validation or Genesis combat state machine rule violation',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string' }
                  }
                }
              }
            }
          }
        }
      }
    };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Caudex Machina — Genesis RPG Canonical Combat API',
      version: '1.0.0',
      description:
        'Canonical 5-step Genesis RPG combat engine exposed via MCP (stdio + Streamable HTTP) and REST/OpenAPI 3.1. Supports both stateful sessions (encounter_id) and stateless pass-through (encounter_state).'
    },
    servers: [
      {
        url: baseUrl,
        description: 'Caudex Machina Combat Server'
      }
    ],
    paths
  };
}
