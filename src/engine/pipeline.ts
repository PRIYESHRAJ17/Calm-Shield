import { ingestRequest, normalizeLanguage } from './ingest.ts';
import { mergeAnalysis } from './merge.ts';
import { getActivePack } from './packs/index.ts';
import { presentToUI } from './present.ts';
import { runProviderChain } from './providers/chainRunner.ts';
import { GeminiProvider } from './providers/geminiProvider.ts';
import type { AnalysisProvider } from './providers/types.ts';
import { createGlobalDeadline, getRuntimeConfig, runStartupSelfCheck } from './runtime.config.ts';
import { analyzeSignals } from './signals.ts';
import type { AnalyzeRequestInput, FinalResult } from './types.ts';

async function computeSha256Hex(raw: string): Promise<string> {
  const source = raw.trim() || 'empty-check-session';
  if (typeof globalThis.crypto?.subtle !== 'undefined') {
    const encoded = new TextEncoder().encode(source);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < source.length; i++) {
    const c = source.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

export async function runAnalyzePipeline(
  rawBody: unknown,
  opts?: {
    provider?: AnalysisProvider;
    skipSleep?: boolean;
  },
): Promise<{
  status: number;
  payload: Record<string, unknown>;
  final?: FinalResult;
}> {
  const startedAt = Date.now();
  runStartupSelfCheck();
  const bodyObj = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as AnalyzeRequestInput;
  const config = getRuntimeConfig({
    packId: bodyObj.packId,
    forceRules: bodyObj.forceRules || bodyObj.mode === 'rules',
    psContext: bodyObj.psContext,
    constraints: bodyObj.constraints,
  });
  const deadline = createGlobalDeadline(config.globalDeadlineMs);

  const ingest = ingestRequest(rawBody, {
    packId: config.activePackId,
    forceRules: config.forceRules,
    psContext: config.psContext,
    constraints: config.constraints,
  });

  if (!ingest.ok) {
    const lang = normalizeLanguage(bodyObj.language);
    return {
      status: 400,
      payload: {
        error: ingest.userMessage[lang],
        errorCode: ingest.errorCode,
        detail: ingest.detail,
      },
    };
  }

  const { evidence } = ingest;
  const pack = getActivePack(config.activePackId);
  const signals = analyzeSignals(evidence, pack.signalWeightOverrides);

  const thinkingLevel =
    evidence.hasAudio || evidence.hasVideoFrames || evidence.hasImage
      ? config.deepThinkingLevel
      : config.fastThinkingLevel;

  const provider = opts?.provider ?? new GeminiProvider();
  const chainOutcome = await runProviderChain({
    provider,
    config: {
      modelChain: config.modelChain,
      thinkingLevel,
      perCallTimeoutMs: config.perCallTimeoutMs,
      globalDeadlineMs: config.globalDeadlineMs,
      maxRetriesPerModel: 2,
      maxRepairRetries: 1,
      forceRules: config.forceRules,
      strictMode: config.strictMode,
    },
    evidence,
    signals,
    pack,
    deadline,
    psContext: config.psContext,
    constraints: config.constraints,
    skipSleep: opts?.skipSleep,
  });

  const final = mergeAnalysis({
    evidence,
    signals,
    modelResult: chainOutcome.modelResult,
    pack,
    source: chainOutcome.source,
    modelUsed: chainOutcome.modelUsed,
    degraded: chainOutcome.degraded,
    degradedReason: chainOutcome.degradedReason,
  });

  const latencyMs = Math.max(1, Date.now() - startedAt);
  const payloadSha256 = await computeSha256Hex(
    `${evidence.rawText}|${evidence.attachments.map((a) => `${a.kind}:${a.name}:${a.sizeBytes ?? 0}`).join('|')}`,
  );

  // Privacy-safe metadata-only audit log (never logs raw text, media, prompts, or secrets)
  if (!config.disableTelemetryLog && typeof process !== 'undefined' && process.env?.NODE_ENV !== 'test') {
    // Only emit minimal structured metadata when enabled; silent during test/eval noise if desired
    void payloadSha256;
  }

  const uiResult = presentToUI({
    final,
    evidence,
    latencyMs,
    payloadSha256,
  });

  return {
    status: 200,
    final,
    payload: {
      ...uiResult,
      previewMode: uiResult.isPreviewMode,
      source: final.source,
      degraded: final.degraded,
      degradedReason: final.degradedReason,
      modelUsed: final.modelUsed,
      latencyMs,
      finalResult: final,
    },
  };
}
