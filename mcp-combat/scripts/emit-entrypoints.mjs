import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

fs.mkdirSync(distDir, { recursive: true });

fs.writeFileSync(
  path.join(distDir, 'index.js'),
  "export * from './mcp-combat/src/index.js';\n",
  'utf8'
);
fs.writeFileSync(
  path.join(distDir, 'index.d.ts'),
  "export * from './mcp-combat/src/index.js';\n",
  'utf8'
);

fs.writeFileSync(
  path.join(distDir, 'stdio.js'),
  "#!/usr/bin/env node\nimport './mcp-combat/src/stdio.js';\n",
  { encoding: 'utf8', mode: 0o755 }
);
fs.writeFileSync(
  path.join(distDir, 'stdio.d.ts'),
  "export * from './mcp-combat/src/stdio.js';\n",
  'utf8'
);

fs.writeFileSync(
  path.join(distDir, 'http.js'),
  `import { pathToFileURL } from 'node:url';
export * from './mcp-combat/src/http.js';
import { createCombatHttpServer } from './mcp-combat/src/http.js';

const isEntryPoint =
  typeof process !== 'undefined' &&
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  const port = Number(process.env.PORT || 8787);
  const server = createCombatHttpServer();
  server.listen(port, () => {
    console.log(\`Caudex Machina (theEngine) MCP & OpenAPI server listening on http://localhost:\${port}\`);
    console.log(\`  - MCP Streamable HTTP: http://localhost:\${port}/mcp\`);
    console.log(\`  - OpenAPI 3.1 Spec:    http://localhost:\${port}/openapi.json\`);
    console.log(\`  - LLM Discovery:       http://localhost:\${port}/llms.txt\`);
  });
}
`,
  'utf8'
);
fs.writeFileSync(
  path.join(distDir, 'http.d.ts'),
  "export * from './mcp-combat/src/http.js';\n",
  'utf8'
);
