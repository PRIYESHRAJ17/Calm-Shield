import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import dotenv from 'dotenv';
import { handleAnalyzeRequest } from './api/analyze.ts';
import { handleHealthRequest } from './api/health.ts';

dotenv.config();

const MAX_DEV_BODY_BYTES = 18 * 1024 * 1024;

function localApiPlugin(): Plugin {
  return {
    name: 'local-gemini-api-middleware',
    configureServer(server) {
      server.middlewares.use('/api/health', async (req: IncomingMessage, res: ServerResponse, next) => {
        if (req.method !== 'GET' && req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
          return;
        }
        try {
          const result = await handleHealthRequest();
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result.payload));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : 'Health check failed',
            }),
          );
        }
      });

      server.middlewares.use('/api/analyze', (req: IncomingMessage, res: ServerResponse, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
          return;
        }

        const chunks: Buffer[] = [];
        let total = 0;
        let aborted = false;

        req.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_DEV_BODY_BYTES && !aborted) {
            aborted = true;
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: 'File or message is too large to check at once. Please try a shorter clip under 12 MB.',
              }),
            );
            return;
          }
          if (!aborted) chunks.push(chunk);
        });

        req.on('end', async () => {
          if (aborted) return;
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const parsed = raw ? JSON.parse(raw) : {};
            const result = await handleAnalyzeRequest(parsed);
            res.statusCode = result.status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(result.payload));
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Invalid JSON request',
              }),
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
});
