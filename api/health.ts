import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getRuntimeConfig } from '../src/engine/runtime.config.ts';

export interface ModelHealthEntry {
  model: string;
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export type ModelPingFn = (model: string, apiKey: string, timeoutMs: number) => Promise<void>;

async function defaultPingModel(model: string, apiKey: string, timeoutMs: number): Promise<void> {
  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Health check ping timed out')), timeoutMs);
  try {
    const isGemini3 = model.startsWith('gemini-3');
    const resp = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
      config: {
        thinkingConfig: isGemini3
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
}): Promise<{
  status: number;
  payload: {
    ok: boolean;
    keyPresent: boolean;
    sdkVersion: string;
    activePack: string;
    modelChain: string[];
    primaryOk: boolean;
    models: ModelHealthEntry[];
    note?: string;
  };
}> {
  const config = getRuntimeConfig();
  const rawKey = (opts?.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  const keyPresent =
    Boolean(rawKey) && rawKey !== 'YOUR_GEMINI_API_KEY' && rawKey !== 'MY_GEMINI_API_KEY';

  const sdkVersion = '3.7.0';
  if (!keyPresent) {
    return {
      status: 200,
      payload: {
        ok: false,
        keyPresent: false,
        sdkVersion,
        activePack: config.activePackId,
        modelChain: config.modelChain,
        primaryOk: false,
        models: config.modelChain.map((model) => ({
          model,
          ok: false,
          latencyMs: 0,
          error: 'GEMINI_API_KEY not configured',
        })),
        note: 'API key absent — running in deterministic offline rules preview mode.',
      },
    };
  }

  const ping = opts?.pingFn ?? defaultPingModel;
  const timeoutMs = opts?.timeoutMs ?? 8000;

  const models: ModelHealthEntry[] = [];
  for (const model of config.modelChain) {
    const start = Date.now();
    try {
      await ping(model, rawKey, timeoutMs);
      models.push({
        model,
        ok: true,
        latencyMs: Math.max(1, Date.now() - start),
      });
    } catch (err) {
      models.push({
        model,
        ok: false,
        latencyMs: Math.max(1, Date.now() - start),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const primaryOk = Boolean(models[0]?.ok);
  const anyOk = models.some((m) => m.ok);

  return {
    status: 200,
    payload: {
      ok: anyOk,
      keyPresent: true,
      sdkVersion,
      activePack: config.activePackId,
      modelChain: config.modelChain,
      primaryOk,
      models,
    },
  };
}

export default async function handler(
  req: { method?: string },
  res: { status: (code: number) => { json: (data: unknown) => void } },
) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  const result = await handleHealthRequest();
  res.status(result.status).json(result.payload);
}
