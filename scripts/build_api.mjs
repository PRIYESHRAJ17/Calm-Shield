import * as esbuild from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Bundle TypeScript serverless handlers under src/server/ into self-contained
 * Node ESM modules under api/*.mjs for Vercel runtime compatibility.
 */
async function buildApiHandlers() {
  const apiDir = path.resolve('api');
  await fs.mkdir(apiDir, { recursive: true });

  const handlers = [
    { entry: 'src/server/analyze.ts', outfile: 'api/analyze.mjs' },
    { entry: 'src/server/health.ts', outfile: 'api/health.mjs' },
  ];

  for (const h of handlers) {
    await esbuild.build({
      entryPoints: [h.entry],
      outfile: h.outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      packages: 'external',
      banner: {
        js: '// Auto-generated bundled Node ESM handler from src/server/. Run `npm run build:api` to refresh.',
      },
    });
  }
}

await buildApiHandlers();
