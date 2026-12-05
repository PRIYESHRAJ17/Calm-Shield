import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

interface MockResponseState {
  statusCode: number;
  headers: Record<string, string>;
  payload: unknown;
  ended: boolean;
}

function createMockRes() {
  const state: MockResponseState = {
    statusCode: 0,
    headers: {},
    payload: undefined,
    ended: false,
  };
  const res = {
    setHeader(name: string, value: string) {
      state.headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      state.statusCode = code;
      return {
        json(data: unknown) {
          state.payload = data;
          state.ended = true;
        },
        end() {
          state.ended = true;
        },
      };
    },
  };
  return { res, state };
}

function assertNoLeaks(payload: unknown, forbiddenNeedle?: string) {
  const serialized = JSON.stringify(payload ?? {});
  assert.equal(serialized.includes('AIzaSy'), false, 'Response must never contain Gemini API key prefix');
  assert.equal(/\bat\s+[A-Za-z0-9_$.]+\s+\(/.test(serialized), false, 'Response must never leak stack traces');
  if (forbiddenNeedle) {
    assert.equal(serialized.includes(forbiddenNeedle), false, 'Response must never leak configured key');
  }
}

function assertSecurityHeaders(headers: Record<string, string>) {
  assert.equal(headers['cache-control'], 'no-store', 'Expected Cache-Control: no-store');
  assert.equal(headers['x-content-type-options'], 'nosniff', 'Expected X-Content-Type-Options: nosniff');
  assert.equal(headers['access-control-allow-origin'], '*', 'Expected Access-Control-Allow-Origin: *');
}

async function bundleHandler(entryRelPath: string, outFile: string): Promise<string> {
  const result = await esbuild.build({
    entryPoints: [entryRelPath],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: outFile,
  });
  assert.equal(result.errors.length, 0, `${entryRelPath} esbuild errors`);
  assert.equal(result.warnings.length, 0, `${entryRelPath} esbuild warnings`);
  return outFile;
}

async function main() {
  const tmpDir = path.resolve('tests/.tmp/vercel-handlers');
  await fs.mkdir(tmpDir, { recursive: true });

  const prevKey = process.env.GEMINI_API_KEY;
  const fakeKey = 'AIzaSyFakeVerifyKeyDoNotLeak99999';

  try {
    const healthBundlePath = await bundleHandler('src/server/health.ts', path.join(tmpDir, 'health.mjs'));
    const analyzeBundlePath = await bundleHandler('src/server/analyze.ts', path.join(tmpDir, 'analyze.mjs'));

    const healthMod = await import(pathToFileURL(healthBundlePath).href);
    const analyzeMod = await import(pathToFileURL(analyzeBundlePath).href);

    assert.equal(typeof healthMod.default, 'function', 'src/server/health.ts must export default handler');
    assert.equal(typeof analyzeMod.default, 'function', 'src/server/analyze.ts must export default handler');

    // 1. GET /api/health (offline deterministic check without live Gemini call)
    process.env.GEMINI_API_KEY = '';
    {
      const { res, state } = createMockRes();
      await healthMod.default({ method: 'GET', url: '/api/health' }, res);
      assert.equal(state.statusCode, 200);
      assertSecurityHeaders(state.headers);
      assert.ok(state.headers['content-type']?.includes('application/json'));
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.keyPresent, false);
      assert.ok(Array.isArray(body.modelChain));
      assertNoLeaks(body, fakeKey);
    }

    // 2. OPTIONS /api/health
    {
      const { res, state } = createMockRes();
      await healthMod.default({ method: 'OPTIONS', url: '/api/health' }, res);
      assert.equal(state.statusCode, 204);
      assertSecurityHeaders(state.headers);
      assert.equal(state.ended, true);
    }

    // Set fake key for analyze tests (forceRules: true avoids live network calls)
    process.env.GEMINI_API_KEY = fakeKey;

    // 3. POST /api/analyze (valid request)
    {
      const { res, state } = createMockRes();
      await analyzeMod.default(
        {
          method: 'POST',
          body: {
            text: 'URGENT: Your bank KYC is suspended. Share OTP 491820 now to keep your account active.',
            language: 'en',
            forceRules: true,
          },
        },
        res,
      );
      assert.equal(state.statusCode, 200);
      assertSecurityHeaders(state.headers);
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.severity, 'high');
      assert.equal(typeof body.headline, 'string');
      assert.ok(Array.isArray(body.signals));
      assert.ok(Array.isArray(body.recommendedActions));
      assertNoLeaks(body, fakeKey);
    }

    // 4. OPTIONS /api/analyze
    {
      const { res, state } = createMockRes();
      await analyzeMod.default({ method: 'OPTIONS' }, res);
      assert.equal(state.statusCode, 204);
      assertSecurityHeaders(state.headers);
      assert.equal(state.ended, true);
    }

    // 5. GET /api/analyze -> 405
    {
      const { res, state } = createMockRes();
      await analyzeMod.default({ method: 'GET' }, res);
      assert.equal(state.statusCode, 405);
      assertSecurityHeaders(state.headers);
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.errorCode, 'METHOD_NOT_ALLOWED');
      assertNoLeaks(body, fakeKey);
    }

    // 6a. POST /api/analyze >4 MB raw string -> 413
    {
      const { res, state } = createMockRes();
      const oversizedRaw = JSON.stringify({
        text: 'x'.repeat(4 * 1024 * 1024 + 1024),
        language: 'en',
      });
      await analyzeMod.default({ method: 'POST', body: oversizedRaw }, res);
      assert.equal(state.statusCode, 413);
      assertSecurityHeaders(state.headers);
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.errorCode, 'PAYLOAD_TOO_LARGE');
      assertNoLeaks(body, fakeKey);
    }

    // 6b. POST /api/analyze >4 MB parsed object (Vercel JSON parser path) -> 413
    {
      const { res, state } = createMockRes();
      await analyzeMod.default(
        {
          method: 'POST',
          body: {
            text: 'y'.repeat(4 * 1024 * 1024 + 1024),
            language: 'en',
          },
        },
        res,
      );
      assert.equal(state.statusCode, 413);
      assertSecurityHeaders(state.headers);
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.errorCode, 'PAYLOAD_TOO_LARGE');
      assertNoLeaks(body, fakeKey);
    }

    // 7. POST /api/analyze malformed JSON -> 400
    {
      const { res, state } = createMockRes();
      await analyzeMod.default({ method: 'POST', body: '{invalid-json' }, res);
      assert.equal(state.statusCode, 400);
      assertSecurityHeaders(state.headers);
      const body = state.payload as Record<string, unknown>;
      assert.equal(body.errorCode, 'INVALID_JSON');
      assertNoLeaks(body, fakeKey);
    }

    console.log('verify_handlers: ALL 8 HANDLER CHECKS PASSED (esbuild ESM bundle + mock req/res)');
  } finally {
    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
