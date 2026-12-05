// Auto-generated bundled Node ESM handler from src/server/. Run `npm run build:api` to refresh.

// src/server/health.ts
import { execSync } from "node:child_process";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/engine/providers/circuitBreaker.ts
var DEFAULT_COOLDOWN_MS = 3e4;
var circuits = /* @__PURE__ */ new Map();
function getEntry(model) {
  let entry = circuits.get(model);
  if (!entry) {
    entry = { consecutiveFailures: 0, openedAt: null, cooldownMs: DEFAULT_COOLDOWN_MS, probeInFlight: false };
    circuits.set(model, entry);
  }
  return entry;
}
function getCircuitSnapshot(models, now = Date.now(), cooldownMsOverride) {
  return models.map((model) => {
    const entry = getEntry(model);
    if (entry.openedAt === null) {
      return {
        model,
        status: "closed",
        consecutiveFailures: entry.consecutiveFailures,
        cooldownRemainingMs: 0
      };
    }
    const effectiveCooldown = cooldownMsOverride ?? entry.cooldownMs;
    const remaining = Math.max(0, effectiveCooldown - (now - entry.openedAt));
    return {
      model,
      status: remaining > 0 ? "open" : "half-open",
      consecutiveFailures: entry.consecutiveFailures,
      openedAt: entry.openedAt,
      cooldownRemainingMs: remaining
    };
  });
}

// src/engine/runtime.config.ts
var DEFAULT_MODEL_CHAIN = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash"
];
var VALID_PACK_IDS = [
  "generalFraudShield",
  "voiceCloneCall",
  "videoImpersonation",
  "elderCopilot",
  "postScamContainment"
];
function readEnv(key) {
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key].trim();
  }
  return "";
}
function readBoolEnv(key, fallback) {
  const val = readEnv(key).toLowerCase();
  if (!val) return fallback;
  return val === "1" || val === "true" || val === "yes";
}
function normalizeThinkingLevel(raw, fallback = "LOW") {
  const upper = raw.trim().toUpperCase();
  if (upper === "LOW" || upper === "MINIMAL") return "LOW";
  if (upper === "MEDIUM") return "MEDIUM";
  if (upper === "HIGH") return "HIGH";
  return fallback;
}
function normalizePackId(raw) {
  if (!raw) return "generalFraudShield";
  const trimmed = raw.trim();
  return VALID_PACK_IDS.includes(trimmed) ? trimmed : "generalFraudShield";
}
function parseModelChain(raw) {
  if (!raw) return [...DEFAULT_MODEL_CHAIN];
  const deprecated = /* @__PURE__ */ new Set(["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"]);
  const items = raw.split(",").map((s) => s.trim()).filter(Boolean).filter((m) => !deprecated.has(m));
  return items.length > 0 ? items : [...DEFAULT_MODEL_CHAIN];
}
function getRuntimeConfig(overrides) {
  const envChain = readEnv("MODEL_CHAIN");
  const envThinking = readEnv("THINKING_LEVEL");
  const envPack = readEnv("PACK_ID");
  const envPsContext = readEnv("PS_CONTEXT");
  const constraints = {
    mustWorkOffline: readBoolEnv("CONSTRAINT_MUST_WORK_OFFLINE", false),
    noDataStorage: readBoolEnv("CONSTRAINT_NO_DATA_STORAGE", true),
    mustCiteSource: readBoolEnv("CONSTRAINT_MUST_CITE_SOURCE", false),
    ...overrides?.constraints || {}
  };
  return {
    activePackId: overrides?.packId ? normalizePackId(overrides.packId) : normalizePackId(envPack),
    modelChain: parseModelChain(envChain),
    fastThinkingLevel: normalizeThinkingLevel(envThinking, "LOW"),
    // Empirical L2b benchmark: LOW yields p95=6295ms vs MEDIUM p95=12805ms on 3.1-flash-lite
    deepThinkingLevel: normalizeThinkingLevel(envThinking, "LOW"),
    perCallTimeoutMs: 15e3,
    globalDeadlineMs: 25e3,
    clientTimeoutMs: 28e3,
    // Vercel Hobby serverless request body limit is 4.5 MB (verified Dec 2026).
    // Keep server body <= 4.0 MB and decoded binary <= 2.8 MB (~3.73 MB base64) with safe margin.
    maxServerBodyBytes: 4 * 1024 * 1024,
    maxInlineTotalBytes: Math.floor(2.8 * 1024 * 1024),
    maxInlineVideoBytes: Math.floor(2.5 * 1024 * 1024),
    maxTextChars: 12e3,
    liveTranscript: readBoolEnv("FEATURE_LIVE_TRANSCRIPT", true),
    videoAudio: readBoolEnv("FEATURE_VIDEO_AUDIO", true),
    forceRules: overrides?.forceRules ?? readBoolEnv("FORCE_RULES", false),
    strictMode: readBoolEnv("STRICT_MODE", true),
    disableTelemetryLog: readBoolEnv("DISABLE_TELEMETRY_LOG", false),
    psContext: (overrides?.psContext ?? envPsContext).slice(0, 6e3),
    constraints
  };
}

// src/server/health.ts
var cachedCommitHash = null;
function getCommitHash() {
  if (cachedCommitHash !== null) return cachedCommitHash;
  const envSha = typeof process !== "undefined" && (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA) || "";
  if (envSha) {
    cachedCommitHash = envSha.slice(0, 7);
    return cachedCommitHash;
  }
  try {
    cachedCommitHash = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
  } catch {
    cachedCommitHash = "unknown";
  }
  return cachedCommitHash || "unknown";
}
var HEALTH_CACHE_TTL_MS = 5e3;
var healthCache = null;
function clearHealthCache() {
  healthCache = null;
}
async function defaultPingModel(model, apiKey, timeoutMs) {
  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Health check ping timed out")), timeoutMs);
  try {
    const isGemini3Or4 = model.startsWith("gemini-3") || model.startsWith("gemini-4");
    const resp = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: "Reply with OK" }] }],
      config: {
        thinkingConfig: isGemini3Or4 ? { thinkingLevel: ThinkingLevel.LOW } : { thinkingBudget: 0 },
        abortSignal: controller.signal
      }
    });
    if (!resp.text || !resp.text.trim()) {
      throw new Error("Empty response text");
    }
  } finally {
    clearTimeout(timer);
  }
}
async function handleHealthRequest(opts) {
  const config = getRuntimeConfig();
  const rawKey = (opts?.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  const keyPresent = Boolean(rawKey) && rawKey !== "YOUR_GEMINI_API_KEY" && rawKey !== "MY_GEMINI_API_KEY" && rawKey !== "your_key_here";
  const sdkVersion = "3.7.0";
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
          error: "GEMINI_API_KEY not configured"
        })),
        circuitBreaker,
        note: "API key absent \u2014 running in deterministic offline rules preview mode."
      }
    };
  }
  const cacheKey = `${rawKey.length}:${config.modelChain.join(",")}`;
  const isCustomTest = Boolean(opts?.pingFn) || opts?.apiKey !== void 0;
  if (!opts?.bypassCache && !isCustomTest && healthCache && healthCache.keyHash === cacheKey && healthCache.pack === config.activePackId && Date.now() - healthCache.at < HEALTH_CACHE_TTL_MS) {
    return {
      status: 200,
      payload: {
        ...healthCache.payload,
        circuitBreaker,
        cached: true
      }
    };
  }
  const ping = opts?.pingFn ?? defaultPingModel;
  const timeoutMs = opts?.timeoutMs ?? 12e3;
  const models = await Promise.all(
    config.modelChain.map(async (model) => {
      const start = Date.now();
      try {
        await ping(model, rawKey, timeoutMs);
        return {
          model,
          ok: true,
          latencyMs: Math.max(1, Date.now() - start)
        };
      } catch (err) {
        return {
          model,
          ok: false,
          latencyMs: Math.max(1, Date.now() - start),
          error: err instanceof Error ? err.message : String(err)
        };
      }
    })
  );
  const primaryOk = Boolean(models[0]?.ok);
  const anyOk = models.some((m) => m.ok);
  const payload = {
    ok: anyOk,
    keyPresent: true,
    sdkVersion,
    commitHash,
    activePack: config.activePackId,
    modelChain: config.modelChain,
    primaryOk,
    models,
    circuitBreaker: getCircuitSnapshot(config.modelChain)
  };
  if (!isCustomTest) {
    healthCache = {
      at: Date.now(),
      keyHash: cacheKey,
      pack: config.activePackId,
      payload
    };
  }
  return {
    status: 200,
    payload
  };
}
async function handleHealthHttp(req) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (req.method === "OPTIONS") {
    return { status: 204, headers };
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return { status: 405, headers, payload: { error: "Method Not Allowed" } };
  }
  const bypassCache = Boolean(req.url && req.url.includes("nocache=1"));
  const result = await handleHealthRequest({ bypassCache });
  return { status: result.status, headers, payload: result.payload };
}
async function handler(req, res) {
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
export {
  clearHealthCache,
  handler as default,
  handleHealthHttp,
  handleHealthRequest
};
