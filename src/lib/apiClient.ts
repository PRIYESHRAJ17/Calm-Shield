import { ACTIVE_PACK_ID, PS_CONTEXT_SLOT, RUNTIME_CONSTRAINTS } from '../config/domain.ts';
import { ingestRequest } from '../engine/ingest.ts';
import { mergeAnalysis } from '../engine/merge.ts';
import { getActivePack } from '../engine/packs/index.ts';
import { presentToUI } from '../engine/present.ts';
import { runRulesEngine } from '../engine/providers/rulesProvider.ts';
import { analyzeSignals } from '../engine/signals.ts';
import type { AnalysisResult, LanguageCode, MediaAttachment } from '../types/analysis.ts';
import { sha256Payload } from './mediaUtils.ts';

export interface PrivacyScopeFlags {
  sessionOnly?: boolean;
  deviceFiles?: boolean;
  externalTraining?: boolean;
  shareAudio?: boolean;
  shareImage?: boolean;
  shareTranscript?: boolean;
}

export interface AnalyzePayload {
  text: string;
  language: LanguageCode;
  attachments: MediaAttachment[];
  privacyScopes?: PrivacyScopeFlags | Record<string, boolean>;
}

export function normalizePrivacyScopes(
  raw?: PrivacyScopeFlags | Record<string, boolean>,
): Required<PrivacyScopeFlags> {
  const r = (raw || {}) as Record<string, boolean | undefined>;
  const sessionOnly = r.sessionOnly ?? r['session-only'] ?? true;
  const deviceFiles = r.deviceFiles ?? r['device-files'] ?? false;
  const externalTraining = r.externalTraining ?? r['external-training'] ?? false;
  return {
    sessionOnly: Boolean(sessionOnly),
    deviceFiles: Boolean(deviceFiles),
    externalTraining: Boolean(externalTraining),
    shareAudio: sessionOnly ? (r.shareAudio ?? true) : false,
    shareImage: sessionOnly ? (r.shareImage ?? true) : false,
    shareTranscript: sessionOnly ? (r.shareTranscript ?? true) : false,
  };
}

function applyPrivacyScopes(
  payload: AnalyzePayload,
  scopes: Required<PrivacyScopeFlags>,
): {
  text: string;
  attachments: MediaAttachment[];
  transcript?: string;
  strippedParts: string[];
} {
  const stripped = new Set<string>();

  if (!scopes.sessionOnly) {
    if (payload.text.trim()) stripped.add('text');
    if (payload.attachments.length > 0) stripped.add('attachments');
    if (payload.attachments.some((a) => Boolean(a.transcript))) stripped.add('transcript');
    return {
      text: '',
      attachments: [],
      transcript: undefined,
      strippedParts: Array.from(stripped),
    };
  }

  const filteredAttachments: MediaAttachment[] = [];
  for (const att of payload.attachments) {
    if (att.kind === 'audio' && !scopes.shareAudio) {
      stripped.add('audio');
      continue;
    }
    if (att.kind === 'image' && !scopes.shareImage) {
      stripped.add('image');
      continue;
    }
    if (att.kind === 'video') {
      const nextAtt: MediaAttachment = { ...att };
      if (!scopes.shareAudio && nextAtt.audioBase64) {
        delete nextAtt.audioBase64;
        delete nextAtt.audioMimeType;
        stripped.add('video-audio');
      }
      if (!scopes.shareImage && nextAtt.videoFrames?.length) {
        delete nextAtt.videoFrames;
        stripped.add('video-frames');
      }
      if (!scopes.shareTranscript && nextAtt.transcript) {
        delete nextAtt.transcript;
        stripped.add('transcript');
      }
      if (!nextAtt.base64Data && !nextAtt.audioBase64 && !nextAtt.videoFrames?.length) {
        stripped.add('video');
        continue;
      }
      filteredAttachments.push(nextAtt);
      continue;
    }

    if (!scopes.shareTranscript && att.transcript) {
      stripped.add('transcript');
      const { transcript: _omitted, ...rest } = att;
      filteredAttachments.push(rest);
      continue;
    }

    filteredAttachments.push(att);
  }

  const transcript = scopes.shareTranscript
    ? filteredAttachments.find((a) => a.transcript)?.transcript
    : undefined;

  return {
    text: payload.text,
    attachments: filteredAttachments,
    transcript,
    strippedParts: Array.from(stripped),
  };
}

function buildPrivacyPausedResult(
  language: LanguageCode,
  payloadSha256: string,
  latencyMs: number,
  scopes: Required<PrivacyScopeFlags>,
  strippedParts: string[],
): AnalysisResult {
  const notice = `Privacy scope enforced: Current Check Input is paused (sessionOnly=false). Stripped ${strippedParts.length ? strippedParts.join(', ') : 'all session inputs'} locally before any network request.`;

  const copy = {
    en: {
      headline: 'Current Check Input is paused',
      plainSummary:
        'Your Privacy control is set to Paused, so your text, voice, images, and transcripts were stripped and never sent or inspected.',
      calmingInstruction:
        'To check this call or message, switch "Current Check Input" back to Session Only in Privacy controls below—or verify independently using a saved family contact.',
      stepTitle: 'Re-enable Session Only in Privacy controls to check',
      stepDetail:
        'Scroll to Privacy controls and turn on Current Check Input when you want Calm Shield to inspect what you paste or upload.',
    },
    hinglish: {
      headline: 'Privacy control se check abhi ruka hai',
      plainSummary:
        'Aapka "Current Check Input" switch Paused par hai, isliye text, audio, photo aur transcript hata diye gaye aur kahin nahi bheje gaye.',
      calmingInstruction:
        'Check chalane ke liye neeche Privacy controls mein "Session Only" dobara chalu karein—ya apne saved family number par call karke verify karein.',
      stepTitle: 'Check ke liye Privacy controls mein Session Only chalu karein',
      stepDetail:
        'Neeche Privacy section mein Current Check Input ko ON karein jab aap apna message ya media check karwana chahein.',
    },
    hi: {
      headline: 'गोपनीयता नियंत्रण से जांच अभी रुकी हुई है',
      plainSummary:
        'आपका "वर्तमान जांच सामग्री" स्विच रुका हुआ है, इसलिए आपका टेक्स्ट, आवाज़, फ़ोटो और ट्रांसक्रिप्ट हटा दिए गए और कहीं नहीं भेजे गए।',
      calmingInstruction:
        'जांच चलाने के लिए नीचे गोपनीयता नियंत्रण में "केवल इस सत्र में" फिर से चालू करें—या अपने सेव किए गए पारिवारिक नंबर पर कॉल करके पुष्टि करें।',
      stepTitle: 'जांच के लिए गोपनीयता नियंत्रण में सत्र जांच चालू करें',
      stepDetail:
        'जब आप अपना संदेश या मीडिया जांचना चाहें तो नीचे गोपनीयता अनुभाग में वर्तमान जांच सामग्री को चालू करें।',
    },
  }[language];

  return {
    id: `res-${Date.now()}`,
    severity: 'caution',
    score: 0,
    headline: copy.headline,
    plainSummary: copy.plainSummary,
    calmingInstruction: copy.calmingInstruction,
    signals: [
      { label: 'Privacy Scope', value: 'Paused (Nothing Sent)', tone: 'caution' },
      { label: 'Engine', value: 'privacy-guard-local', tone: 'neutral' },
      { label: 'Next Step', value: 'Enable Session Only', tone: 'caution' },
    ],
    detectedReasons: [notice],
    recommendedActions: [{ title: copy.stepTitle, detail: copy.stepDetail }],
    cooldownSeconds: 0,
    technicalDetails: {
      modelUsed: 'privacy-scope-guard (local enforcement)',
      latencyMs,
      payloadSha256,
      inputMode: 'Paused by Privacy Scope',
      rawReasoning: `${notice} | privacyScopes=${JSON.stringify(scopes)}`,
    },
    isPreviewMode: true,
    engineMeta: {
      privacyScopes: scopes,
      privacyStripped: strippedParts,
      privacyNotice: notice,
    },
  };
}

function buildLocalRulesResult(
  payload: AnalyzePayload,
  payloadSha256: string,
  latencyMs: number,
  reason: string,
  scopes: Required<PrivacyScopeFlags>,
  strippedParts: string[],
): AnalysisResult {
  const pack = getActivePack(ACTIVE_PACK_ID);
  const requestBody = {
    text: payload.text,
    language: payload.language,
    packId: pack.id,
    privacyScopes: scopes,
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

  const privacyNote =
    strippedParts.length > 0
      ? `Privacy scope stripped: ${strippedParts.join(', ')} before inspection.`
      : '';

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
      detectedReasons: privacyNote
        ? [privacyNote, ingest.userMessage[payload.language]]
        : [ingest.userMessage[payload.language]],
      recommendedActions: [
        { title: 'Share a readable message or media', detail: ingest.userMessage[payload.language] },
      ],
      cooldownSeconds: 0,
      technicalDetails: {
        modelUsed: 'rules-local (client offline fallback)',
        latencyMs,
        payloadSha256,
        inputMode: 'None',
        rawReasoning: `source=rules-local | reason=${reason} | ingestError=${ingest.errorCode}${privacyNote ? ` | ${privacyNote}` : ''}`,
      },
      isPreviewMode: true,
      engineMeta: {
        privacyScopes: scopes,
        ...(strippedParts.length > 0 ? { privacyStripped: strippedParts, privacyNotice: privacyNote } : {}),
      },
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

  const presented: AnalysisResult = presentToUI({
    final,
    evidence: ingest.evidence,
    latencyMs,
    payloadSha256,
  });

  if (privacyNote) {
    presented.technicalDetails.rawReasoning = `${presented.technicalDetails.rawReasoning} | ${privacyNote}`;
    if (presented.detectedReasons.length < 4 && !presented.detectedReasons.includes(privacyNote)) {
      presented.detectedReasons = [...presented.detectedReasons, privacyNote];
    }
  }
  presented.engineMeta = {
    ...(presented.engineMeta || {}),
    privacyScopes: scopes,
    ...(strippedParts.length > 0 ? { privacyStripped: strippedParts, privacyNotice: privacyNote } : {}),
  };

  return presented;
}

export async function runAnalysis(payload: AnalyzePayload): Promise<AnalysisResult> {
  const startedAt = performance.now();
  const scopes = normalizePrivacyScopes(payload.privacyScopes);
  const scoped = applyPrivacyScopes(payload, scopes);

  const hashSeed = [
    scoped.text.trim(),
    ...scoped.attachments.map(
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

  if (!scopes.sessionOnly) {
    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt));
    return buildPrivacyPausedResult(
      payload.language,
      payloadSha256,
      latencyMs,
      scopes,
      scoped.strippedParts,
    );
  }

  const scopedPayload: AnalyzePayload = {
    ...payload,
    text: scoped.text,
    attachments: scoped.attachments,
  };

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 28000);

  // Enforce conservative 2.8 MB decoded (~3.7 MB base64) inline cap client-side so browser stays under Vercel 4.5 MB limit
  let runningB64Chars = scopedPayload.text.length;
  const MAX_INLINE_B64_CHARS = Math.floor(3.7 * 1024 * 1024); // ~2.77 MB raw decoded
  const safeAttachments = scopedPayload.attachments.map((a) => {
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
      transcript: scopes.shareTranscript ? a.transcript : undefined,
    };
  });

  const privacyNote =
    scoped.strippedParts.length > 0
      ? `Privacy scope stripped: ${scoped.strippedParts.join(', ')} before sending.`
      : '';

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: scopedPayload.text,
        language: scopedPayload.language,
        ...(ACTIVE_PACK_ID !== 'generalFraudShield' ? { packId: ACTIVE_PACK_ID } : {}),
        psContext: PS_CONTEXT_SLOT || undefined,
        constraints: RUNTIME_CONSTRAINTS,
        privacyScopes: scopes,
        transcript: scoped.transcript,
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
      return buildLocalRulesResult(
        scopedPayload,
        payloadSha256,
        latencyMs,
        reason,
        scopes,
        scoped.strippedParts,
      );
    }

    const tech = (data.technicalDetails || {}) as Record<string, unknown>;
    const baseReasons: string[] = Array.isArray(data.detectedReasons) ? data.detectedReasons : [];
    const mergedReasons =
      privacyNote && baseReasons.length < 4 && !baseReasons.includes(privacyNote)
        ? [...baseReasons, privacyNote]
        : baseReasons;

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
      detectedReasons: mergedReasons,
      recommendedActions: Array.isArray(data.recommendedActions) ? data.recommendedActions : [],
      cooldownSeconds: typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 60,
      technicalDetails: {
        modelUsed: String(tech.modelUsed || data.modelUsed || 'gemini-3.1-flash-lite'),
        latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : latencyMs,
        payloadSha256,
        inputMode: String(tech.inputMode || 'Text'),
        rawReasoning: `${String(tech.rawReasoning || '')}${privacyNote ? ` | ${privacyNote}` : ''}`,
      },
      isPreviewMode: Boolean(data.isPreviewMode ?? data.previewMode),
      engineMeta: {
        ...(data.engineMeta && typeof data.engineMeta === 'object' ? (data.engineMeta as object) : {}),
        privacyScopes: scopes,
        ...(scoped.strippedParts.length > 0
          ? { privacyStripped: scoped.strippedParts, privacyNotice: privacyNote }
          : {}),
      },
    };
  } catch (err) {
    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt));
    const reason = err instanceof Error ? err.message : 'Network or timeout fallback';
    return buildLocalRulesResult(
      scopedPayload,
      payloadSha256,
      latencyMs,
      reason,
      scopes,
      scoped.strippedParts,
    );
  } finally {
    window.clearTimeout(timeout);
  }
}
