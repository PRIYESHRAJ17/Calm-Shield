import type {
  ConstraintFlags,
  GlobalDeadline,
  PackId,
  RuntimeConfig,
  ThinkingDepth,
} from './types.ts';

export const DEFAULT_MODEL_CHAIN = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
] as const;

export const VALID_PACK_IDS: PackId[] = [
  'generalFraudShield',
  'voiceCloneCall',
  'videoImpersonation',
  'elderCopilot',
  'postScamContainment',
];

function readEnv(key: string): string {
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return process.env[key]!.trim();
  }
  return '';
}

function readBoolEnv(key: string, fallback: boolean): boolean {
  const val = readEnv(key).toLowerCase();
  if (!val) return fallback;
  return val === '1' || val === 'true' || val === 'yes';
}

export function normalizeThinkingLevel(raw: string, fallback: ThinkingDepth = 'LOW'): ThinkingDepth {
  const upper = raw.trim().toUpperCase();
  // Never emit MINIMAL for Gemini 3.x compatibility; clamp MINIMAL -> LOW safely
  if (upper === 'LOW' || upper === 'MINIMAL') return 'LOW';
  if (upper === 'MEDIUM') return 'MEDIUM';
  if (upper === 'HIGH') return 'HIGH';
  return fallback;
}

export function normalizePackId(raw: string | undefined): PackId {
  if (!raw) return 'generalFraudShield';
  const trimmed = raw.trim() as PackId;
  return VALID_PACK_IDS.includes(trimmed) ? trimmed : 'generalFraudShield';
}

export function parseModelChain(raw: string): string[] {
  if (!raw) return [...DEFAULT_MODEL_CHAIN];
  const deprecated = new Set(['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro']);
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((m) => !deprecated.has(m));
  return items.length > 0 ? items : [...DEFAULT_MODEL_CHAIN];
}

export function createGlobalDeadline(deadlineMs = 22000): GlobalDeadline {
  const startedAt = Date.now();
  return {
    startedAt,
    deadlineMs,
    remainingMs: () => Math.max(0, deadlineMs - (Date.now() - startedAt)),
    isExpired: () => Date.now() - startedAt >= deadlineMs,
  };
}

let startupChecked = false;

export function runStartupSelfCheck(): { warnings: string[] } {
  const warnings: string[] = [];
  const rawKey = readEnv('GEMINI_API_KEY');
  if (!rawKey || rawKey === 'your_key_here' || rawKey === 'YOUR_GEMINI_API_KEY') {
    warnings.push('GEMINI_API_KEY missing or placeholder; server will degrade to rules engine.');
  }
  const envPack = readEnv('PACK_ID');
  if (envPack && !VALID_PACK_IDS.includes(envPack as PackId)) {
    warnings.push(`Unknown PACK_ID "${envPack}"; defaulting to generalFraudShield.`);
  }
  const envThinking = readEnv('THINKING_LEVEL').toUpperCase();
  if (envThinking === 'MINIMAL') {
    warnings.push('THINKING_LEVEL=MINIMAL clamped to LOW for Gemini 3.x safety.');
  }
  const config = getRuntimeConfig();
  if (config.maxInlineTotalBytes > config.maxServerBodyBytes) {
    warnings.push('maxInlineTotalBytes exceeds maxServerBodyBytes.');
  }
  if (!startupChecked && warnings.length > 0 && typeof console !== 'undefined') {
    startupChecked = true;
    for (const w of warnings) {
      console.warn(`[CalmShield startup-check] ${w}`);
    }
  }
  return { warnings };
}

export function getRuntimeConfig(overrides?: {
  packId?: PackId;
  forceRules?: boolean;
  psContext?: string;
  constraints?: ConstraintFlags;
}): RuntimeConfig {
  const envChain = readEnv('MODEL_CHAIN');
  const envThinking = readEnv('THINKING_LEVEL');
  const envPack = readEnv('PACK_ID');
  const envPsContext = readEnv('PS_CONTEXT');

  const constraints: ConstraintFlags = {
    mustWorkOffline: readBoolEnv('CONSTRAINT_MUST_WORK_OFFLINE', false),
    noDataStorage: readBoolEnv('CONSTRAINT_NO_DATA_STORAGE', true),
    mustCiteSource: readBoolEnv('CONSTRAINT_MUST_CITE_SOURCE', false),
    ...(overrides?.constraints || {}),
  };

  return {
    activePackId: overrides?.packId ? normalizePackId(overrides.packId) : normalizePackId(envPack),
    modelChain: parseModelChain(envChain),
    fastThinkingLevel: normalizeThinkingLevel(envThinking, 'LOW'),
    // Empirical L2b benchmark: LOW yields p95=6295ms vs MEDIUM p95=12805ms on 3.1-flash-lite
    deepThinkingLevel: normalizeThinkingLevel(envThinking, 'LOW'),
    perCallTimeoutMs: 15000,
    globalDeadlineMs: 25000,
    clientTimeoutMs: 28000,
    // Vercel Hobby serverless request body limit is 4.5 MB (verified Dec 2026).
    // Keep server body <= 4.0 MB and decoded binary <= 2.8 MB (~3.73 MB base64) with safe margin.
    maxServerBodyBytes: 4 * 1024 * 1024,
    maxInlineTotalBytes: Math.floor(2.8 * 1024 * 1024),
    maxInlineVideoBytes: Math.floor(2.5 * 1024 * 1024),
    maxTextChars: 12000,
    liveTranscript: readBoolEnv('FEATURE_LIVE_TRANSCRIPT', true),
    videoAudio: readBoolEnv('FEATURE_VIDEO_AUDIO', true),
    forceRules: overrides?.forceRules ?? readBoolEnv('FORCE_RULES', false),
    strictMode: readBoolEnv('STRICT_MODE', true),
    disableTelemetryLog: readBoolEnv('DISABLE_TELEMETRY_LOG', false),
    psContext: (overrides?.psContext ?? envPsContext).slice(0, 6000),
    constraints,
  };
}
