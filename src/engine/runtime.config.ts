import type { ConstraintFlags, PackId, RuntimeConfig, ThinkingDepth } from './types.ts';

export const DEFAULT_MODEL_CHAIN = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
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
  // gemini-3.8-flash rejects MINIMAL, so clamp MINIMAL -> LOW safely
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
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    // Never default to deprecated gemini-2.5-flash
    .filter((m) => m !== 'gemini-2.5-flash');
  return items.length > 0 ? items : [...DEFAULT_MODEL_CHAIN];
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
    deepThinkingLevel: normalizeThinkingLevel(envThinking, 'MEDIUM'),
    perCallTimeoutMs: 11000,
    clientTimeoutMs: 25000,
    maxInlineTotalBytes: 12 * 1024 * 1024, // conservative 12 MB cap under Gemini's 20 MB inline limit
    maxInlineVideoBytes: Math.floor(8.5 * 1024 * 1024), // ~11.3 MB base64
    maxTextChars: 12000,
    liveTranscript: readBoolEnv('FEATURE_LIVE_TRANSCRIPT', true),
    videoAudio: readBoolEnv('FEATURE_VIDEO_AUDIO', true),
    forceRules: overrides?.forceRules ?? readBoolEnv('FORCE_RULES', false),
    strictMode: readBoolEnv('STRICT_MODE', true),
    psContext: (overrides?.psContext ?? envPsContext).slice(0, 6000),
    constraints,
  };
}
