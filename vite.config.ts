import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import dotenv from 'dotenv';
import { handleAnalyzeHttp } from './src/server/analyze.ts';
import { handleHealthHttp } from './src/server/health.ts';
import { getRuntimeConfig } from './src/engine/runtime.config.ts';

dotenv.config();

function writeHttpResponse(
  res: ServerResponse,
  out: { status: number; headers: Record<string, string>; payload?: unknown },
) {
  res.statusCode = out.status;
  for (const [k, v] of Object.entries(out.headers)) {
    res.setHeader(k, v);
  }
  if (out.status === 204) {
    res.end();
    return;
  }
  res.end(JSON.stringify(out.payload ?? {}));
}

function localApiPlugin(): Plugin {
  return {
    name: 'local-gemini-api-middleware',
    configureServer(server) {
      server.middlewares.use('/api/health', async (req: IncomingMessage, res: ServerResponse) => {
        try {
          const out = await handleHealthHttp({ method: req.method, url: req.url });
          writeHttpResponse(res, out);
        } catch {
          writeHttpResponse(res, {
            status: 500,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            payload: { ok: false, error: 'Health check unavailable' },
          });
        }
      });

      server.middlewares.use('/api/analyze', (req: IncomingMessage, res: ServerResponse) => {
        if (req.method !== 'POST') {
          handleAnalyzeHttp({ method: req.method })
            .then((out) => writeHttpResponse(res, out))
            .catch(() => {
              writeHttpResponse(res, {
                status: 500,
                headers: { 'Content-Type': 'application/json; charset=utf-8' },
                payload: { error: 'Unable to check right now.', errorCode: 'INTERNAL_SAFE_ERROR' },
              });
            });
          return;
        }

        const maxBodyBytes = getRuntimeConfig().maxServerBodyBytes;
        const chunks: Buffer[] = [];
        let total = 0;
        let aborted = false;

        req.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > maxBodyBytes && !aborted) {
            aborted = true;
            handleAnalyzeHttp({ method: 'POST', rawByteLength: total })
              .then((out) => writeHttpResponse(res, out))
              .catch(() => {
                res.statusCode = 413;
                res.end(JSON.stringify({ error: 'Payload too large', errorCode: 'PAYLOAD_TOO_LARGE' }));
              });
            return;
          }
          if (!aborted) chunks.push(chunk);
        });

        req.on('end', async () => {
          if (aborted) return;
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const out = await handleAnalyzeHttp({
              method: req.method,
              body: raw,
              rawByteLength: total,
            });
            writeHttpResponse(res, out);
          } catch {
            writeHttpResponse(res, {
              status: 500,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
              payload: {
                error: 'Unable to check right now. Please pause, do not rush, and verify using a trusted family member or official number.',
                errorCode: 'INTERNAL_SAFE_ERROR',
              },
            });
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (normalized.includes('/node_modules/framer-motion/')) {
            return 'motion-vendor';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
