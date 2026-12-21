import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const entryFile = path.resolve(__dirname, '../src/tapes/index.ts');
const outDir = path.resolve(__dirname, '../../functions/generated');
const outFile = path.join(outDir, 'tapeEngineBundle.cjs');

fs.mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [entryFile],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  sourcemap: false,
  minify: false,
  logLevel: 'info'
});

console.log(`Bundled standalone Cloud Function Tape Engine -> ${outFile}`);
