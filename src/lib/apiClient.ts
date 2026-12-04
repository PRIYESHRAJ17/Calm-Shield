import { ACTIVE_PACK_ID, PS_CONTEXT_SLOT, RUNTIME_CONSTRAINTS } from '../config/domain.ts';
import { ingestRequest } from '../engine/ingest.ts';
import { mergeAnalysis } from '../engine/merge.ts';
import { getActivePack } from '../engine/packs/index.ts';
import { presentToUI } from '../engine/present.ts';
import { runRulesEngine } from '../engine/providers/rulesProvider.ts';
import { analyzeSignals } from '../engine/signals.ts';
import type { AnalysisResult, LanguageCode, MediaAttachment } from '../types/analysis.ts';
import { sha256Payload } from './mediaUtils.ts';

export interface AnalyzePayload {
  text: string;
  language: LanguageCode;
  attachments: MediaAttachment[];
}

function buildLocalRulesResult(
  payload: AnalyzePayload,
  payloadSha256: string,
  latencyMs: number,
  reason: string,
): AnalysisResult {
  const pack = getActivePack(ACTIVE_PACK_ID);
  const requestBody = {
    text: payload.text,
    language: payload.language,
    packId: pack.id,
    transcript: payload.attachments.find((a) => a.transcript)?.transcript,
    attachments: payload.attachments.map((a) => ({
      kind: a.kind,
      name: a.name,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      base64Data: a.base64Data,
      videoFrames: a.videoFrames,
      audioBase64: a.audioBase64,
      audioMimeType: a.audioMimeType,
      textSnippet: a.textSnippet,
      durationSec: a.durationSec,
      transcript: a.transcript,
    })),
  };

  const ingest = ingestRequest(requestBody, {
    packId: pack.id,
    psContext: PS_CONTEXT_SLOT,
    constraints: RUNTIME_CONSTRAINTS,
  });

  if (!ingest.ok) {
    return {
      id: `res-${Date.now()}`,
      severity: 'caution',
      score: 40,
      headline: ingest.userMessage[payload.language],
      plainSummary: ingest.userMessage[payload.language],
      calmingInstruction: ingest.userMessage[payload.language],
      signals: [
        { label: 'Input Status', value: 'Needs readable input', tone: 'caution' },
        { label: 'Engine', value: 'rules-local', tone: 'neutral' },
        { label: 'Next Step', value: 'Paste or upload', tone: 'caution' },
      ],
      detectedReasons: [ingest.userMessage[payload.language]],
      recommendedActions: [
        { title: 'Share a readable message or media', detail: ingest.userMessage[payload.language] },
      ],
      cooldownSeconds: 0,
      technicalDetails: {
        modelUsed: 'rules-local (client offline fallback)',
        latencyMs,
        payloadSha256,
        inputMode: 'None',
        rawReasoning: `source=rules-local | reason=${reason} | ingestError=${ingest.errorCode}`,
      },
      isPreviewMode: true,
    };
  }

  const signals = analyzeSignals(ingest.evidence, pack.signalWeightOverrides);
  const modelResult = runRulesEngine({
    evidence: ingest.evidence,
    signals,
    pack,
  });
  const final = mergeAnalysis({
    evidence: ingest.evidence,
    signals,
    modelResult,
    pack,
    source: 'rules-local',
    modelUsed: 'rules-local (offline deterministic engine)',
    degraded: true,
    degradedReason: reason,
  });

  return presentToUI({
    final,
    evidence: ingest.evidence,
    latencyMs,
    payloadSha256,
  });
}

export async function runAnalysis(payload: AnalyzePayload): Promise<AnalysisResult> {
  const startedAt = performance.now();
  const hashSeed = [
    payload.text.trim(),
    ...payload.attachments.map(
      (a) =>
        `${a.kind}:${a.name}:${a.sizeBytes}:${
          a.base64Data?.slice(0, 64) ||
          a.audioBase64?.slice(0, 64) ||
          a.videoFrames?.[0]?.slice(0, 64) ||
          ''
        }`,
    ),
  ]
    .filter(Boolean)
    .join('|');

  const payloadSha256 = await sha256Payload(hashSeed);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25000);

  // Enforce conservative 2.8 MB decoded (~3.7 MB base64) inline cap client-side so browser stays under Vercel 4.5 MB limit
  let runningB64Chars = payload.text.length;
  const MAX_INLINE_B64_CHARS = Math.floor(3.7 * 1024 * 1024); // ~2.77 MB raw decoded
  const safeAttachments = payload.attachments.map((a) => {
    const b64Len = a.base64Data?.length || 0;
    const audioB64Len = a.audioBase64?.length || 0;
    const framesLen = (a.videoFrames || []).reduce((s, f) => s + f.length, 0);

    const keepBase64 = b64Len > 0 && runningB64Chars + b64Len <= MAX_INLINE_B64_CHARS;
    if (keepBase64) runningB64Chars += b64Len;

    const keepAudioB64 = !keepBase64 && audioB64Len > 0 && runningB64Chars + audioB64Len <= MAX_INLINE_B64_CHARS;
    if (keepAudioB64) runningB64Chars += audioB64Len;

    const keepFrames = framesLen > 0 && runningB64Chars + framesLen <= MAX_INLINE_B64_CHARS;
    if (keepFrames) runningB64Chars += framesLen;

    return {
      kind: a.kind,
      name: a.name,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      base64Data: keepBase64 ? a.base64Data : undefined,
      videoFrames: keepFrames ? a.videoFrames : undefined,
      audioBase64: keepAudioB64 ? a.audioBase64 : undefined,
      audioMimeType: keepAudioB64 ? a.audioMimeType : undefined,
      textSnippet: a.textSnippet,
      durationSec: a.durationSec,
      transcript: a.transcript,
    };
  });

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: payload.text,
        language: payload.language,
        ...(ACTIVE_PACK_ID !== 'generalFraudShield' ? { packId: ACTIVE_PACK_ID } : {}),
        psContext: PS_CONTEXT_SLOT || undefined,
        constraints: RUNTIME_CONSTRAINTS,
        transcript: payload.attachments.find((a) => a.transcript)?.transcript,
        attachments: safeAttachments,
      }),
    });

    const data = await resp.json().catch(() => null);
    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt));

    if (!resp.ok || !data || typeof data !== 'object' || !('severity' in data)) {
      const reason =
        resp.status === 413
          ? 'Media exceeded the 4 MB upload limit; running local calm rules fallback.'
          : (data && typeof data.error === 'string' && data.error) ||
            `Server returned HTTP ${resp.status}`;
      return buildLocalRulesResult(payload, payloadSha256, latencyMs, reason);
    }

    const tech = (data.technicalDetails || {}) as Record<string, unknown>;
    return {
      id: typeof data.id === 'string' ? data.id : `res-${Date.now()}`,
      severity:
        data.severity === 'high' || data.severity === 'caution' || data.severity === 'safe'
          ? data.severity
          : 'caution',
      score: typeof data.score === 'number' ? data.score : 50,
      headline: String(data.headline || 'Pause and verify carefully'),
      plainSummary: String(data.plainSummary || ''),
      calmingInstruction: String(data.calmingInstruction || ''),
      signals: Array.isArray(data.signals) ? data.signals.slice(0, 3) : [],
      detectedReasons: Array.isArray(data.detectedReasons) ? data.detectedReasons : [],
      recommendedActions: Array.isArray(data.recommendedActions) ? data.recommendedActions : [],
      cooldownSeconds: typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 60,
      technicalDetails: {
        modelUsed: String(tech.modelUsed || data.modelUsed || 'gemini-3.8-flash'),
        latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : latencyMs,
        payloadSha256,
        inputMode: String(tech.inputMode || 'Text'),
        rawReasoning: String(tech.rawReasoning || ''),
      },
      isPreviewMode: Boolean(data.isPreviewMode ?? data.previewMode),
      engineMeta:
        data.engineMeta && typeof data.engineMeta === 'object'
          ? (data.engineMeta as object)
          : undefined,
    };
  } catch (err) {
    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt));
    const reason = err instanceof Error ? err.message : 'Network or timeout fallback';
    return buildLocalRulesResult(payload, payloadSha256, latencyMs, reason);
  } finally {
    window.clearTimeout(timeout);
  }
}
