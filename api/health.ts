import { execSync } from 'node:child_process';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  getCircuitSnapshot,
  type ModelCircuitSnapshot,
} from '../src/engine/providers/circuitBreaker.ts';
import { getRuntimeConfig } from '../src/engine/runtime.config.ts';

export interface ModelHealthEntry {
  model: string;
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface HealthPayload {
  ok: boolean;
  keyPresent: boolean;
  sdkVersion: string;
  commitHash: string;
  activePack: string;
  modelChain: string[];
  primaryOk: boolean;
  models: ModelHealthEntry[];
  circuitBreaker: ModelCircuitSnapshot[];
  cached?: boolean;
  note?: string;
}

export type ModelPingFn = (model: string, apiKey: string, timeoutMs: number) => Promise<void>;

let cachedCommitHash: string | null = null;
function getCommitHash(): string {
  if (cachedCommitHash !== null) return cachedCommitHash;
  const envSha =
    (typeof process !== 'undefined' &&
      (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA)) ||
    '';
  if (envSha) {
    cachedCommitHash = envSha.slice(0, 7);
    return cachedCommitHash;
  }
  try {
    cachedCommitHash = execSync('git rev-parse --short HEAD', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    cachedCommitHash = 'unknown';
  }
  return cachedCommitHash || 'unknown';
}

const HEALTH_CACHE_TTL_MS = 5000;
let healthCache: { at: number; keyHash: string; pack: string; payload: HealthPayload } | null = null;

export function clearHealthCache(): void {
  healthCache = null;
}

async function defaultPingModel(model: string, apiKey: string, timeoutMs: number): Promise<void> {
  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Health check ping timed out')), timeoutMs);
  try {
    const isGemini3Or4 = model.startsWith('gemini-3') || model.startsWith('gemini-4');
    const resp = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
      config: {
        thinkingConfig: isGemini3Or4
          ? { thinkingLevel: ThinkingLevel.LOW }
          : { thinkingBudget: 0 },
        abortSignal: controller.signal,
      },
    });
    if (!resp.text || !resp.text.trim()) {
      throw new Error('Empty response text');
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function handleHealthRequest(opts?: {
  pingFn?: ModelPingFn;
  apiKey?: string;
  timeoutMs?: number;
  bypassCache?: boolean;
}): Promise<{
  status: number;
  payload: HealthPayload;
}> {
  const config = getRuntimeConfig();
  const rawKey = (opts?.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  const keyPresent =
    Boolean(rawKey) &&
    rawKey !== 'YOUR_GEMINI_API_KEY' &&
    rawKey !== 'MY_GEMINI_API_KEY' &&
    rawKey !== 'your_key_here';

  const sdkVersion = '3.7.0';
  const commitHash = getCommitHash();
  const circuitBreaker = getCircuitSnapshot(config.modelChain);

  if (!keyPresent) {
    return {
      status: 200,
      payload: {
        ok: false,
        keyPresent: false,
        sdkVersion,
        commitHash,
        activePack: config.activePackId,
        modelChain: config.modelChain,
        primaryOk: false,
        models: config.modelChain.map((model) => ({
          model,
          ok: false,
          latencyMs: 0,
          error: 'GEMINI_API_KEY not configured',
        })),
        circuitBreaker,
        note: 'API key absent — running in deterministic offline rules preview mode.',
      },
    };
  }

  const cacheKey = `${rawKey.length}:${config.modelChain.join(',')}`;
  const isCustomTest = Boolean(opts?.pingFn) || opts?.apiKey !== undefined;
  if (
    !opts?.bypassCache &&
    !isCustomTest &&
    healthCache &&
    healthCache.keyHash === cacheKey &&
    healthCache.pack === config.activePackId &&
    Date.now() - healthCache.at < HEALTH_CACHE_TTL_MS
  ) {
    return {
      status: 200,
      payload: {
        ...healthCache.payload,
        circuitBreaker,
        cached: true,
      },
    };
  }

  const ping = opts?.pingFn ?? defaultPingModel;
  const timeoutMs = opts?.timeoutMs ?? 12000;

  const models: ModelHealthEntry[] = await Promise.all(
    config.modelChain.map(async (model) => {
      const start = Date.now();
      try {
        await ping(model, rawKey, timeoutMs);
        return {
          model,
          ok: true,
          latencyMs: Math.max(1, Date.now() - start),
        };
      } catch (err) {
        return {
          model,
          ok: false,
          latencyMs: Math.max(1, Date.now() - start),
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  const primaryOk = Boolean(models[0]?.ok);
  const anyOk = models.some((m) => m.ok);
  const payload: HealthPayload = {
    ok: anyOk,
    keyPresent: true,
    sdkVersion,
    commitHash,
    activePack: config.activePackId,
    modelChain: config.modelChain,
    primaryOk,
    models,
    circuitBreaker: getCircuitSnapshot(config.modelChain),
  };

  if (!isCustomTest) {
    healthCache = {
      at: Date.now(),
      keyHash: cacheKey,
      pack: config.activePackId,
      payload,
    };
  }

  return {
    status: 200,
    payload,
  };
}

export async function handleHealthHttp(req: {
  method?: string;
  url?: string;
}): Promise<{
  status: number;
  headers: Record<string, string>;
  payload?: unknown;
}> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (req.method === 'OPTIONS') {
    return { status: 204, headers };
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return { status: 405, headers, payload: { error: 'Method Not Allowed' } };
  }
  const bypassCache = Boolean(req.url && req.url.includes('nocache=1'));
  const result = await handleHealthRequest({ bypassCache });
  return { status: result.status, headers, payload: result.payload };
}

export default async function handler(
  req: { method?: string; url?: string },
  res: {
    status: (code: number) => { json: (data: unknown) => void; end?: () => void };
    setHeader?: (name: string, value: string) => void;
  },
) {
  const out = await handleHealthHttp(req);
  if (res.setHeader) {
    for (const [k, v] of Object.entries(out.headers)) {
      res.setHeader(k, v);
    }
  }
  if (out.status === 204) {
    const s = res.status(204);
    if (s.end) s.end();
    else s.json({});
    return;
  }
  res.status(out.status).json(out.payload);
}
