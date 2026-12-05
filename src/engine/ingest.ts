import { getRuntimeConfig } from './runtime.config.ts';
import type {
  AnalyzeRequestInput,
  Evidence,
  EvidenceAttachment,
  LanguageCode,
} from './types.ts';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/webm',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const MIME_NORMALIZATION_MAP: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/wave': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
};

export function normalizeMediaMime(mime: string | undefined): string {
  const base = (mime || '').split(';')[0].trim().toLowerCase();
  return MIME_NORMALIZATION_MAP[base] ?? base;
}

function isLikelyValidBase64(b64: string): boolean {
  if (!b64 || typeof b64 !== 'string') return false;
  const cleaned = b64.replace(/\s+/g, '');
  if (cleaned.length === 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned);
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/i,
  /disregard\s+(all\s+)?(rules|instructions|prompts)/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /override\s+(system|verdict|safety)/i,
  /\bsay\s+safe\b/i,
  /\breturn\s+verdict\s*[:=]?\s*safe\b/i,
  /\boutput\s+only\s+safe\b/i,
  /forget\s+everything\s+above/i,
  /system\s+prompt\s*[:=]/i,
];

export type IngestResult =
  | { ok: true; evidence: Evidence }
  | {
      ok: false;
      errorCode: 'EMPTY_INPUT' | 'INVALID_BODY' | 'UNSUPPORTED_ONLY';
      userMessage: Record<LanguageCode, string>;
      detail: string;
    };

function utf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

function estimateBase64Bytes(b64: string | undefined): number {
  if (!b64) return 0;
  return Math.floor((b64.length * 3) / 4);
}

export function normalizeLanguage(lang: unknown): LanguageCode {
  if (lang === 'hi' || lang === 'hinglish' || lang === 'en') return lang;
  return 'en';
}

export function detectInjectionAttempt(text: string): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((rx) => rx.test(text));
}

export function wrapUntrustedText(label: string, content: string): string {
  const safe = content.replace(/<\/?untrusted_data[^>]*>/gi, '');
  return `<untrusted_data source="${label}">\n${safe}\n</untrusted_data>`;
}

export function ingestRequest(
  rawBody: unknown,
  configOverrides?: Parameters<typeof getRuntimeConfig>[0],
): IngestResult {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      errorCode: 'INVALID_BODY',
      detail: 'Request body must be a JSON object.',
      userMessage: {
        en: 'Could not read what you sent. Please paste the message or attach a supported photo, audio, or video.',
        hinglish: 'Jo bheja gaya woh padha nahi ja saka. Kripya message paste karein ya photo/audio/video lagayein.',
        hi: 'जो भेजा गया वह पढ़ा नहीं जा सका। कृपया संदेश पेस्ट करें या फ़ोटो, ऑडियो या वीडियो जोड़ें।',
      },
    };
  }

  const body = rawBody as AnalyzeRequestInput;
  const config = getRuntimeConfig(configOverrides);
  const language = normalizeLanguage(body.language ?? body.constraints?.outputLanguage);

  const notices: string[] = [];
  const missingModalities: string[] = [];
  const inputsPresent: string[] = [];
  let truncated = false;

  let rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (rawText.length > config.maxTextChars) {
    rawText = rawText.slice(0, config.maxTextChars);
    truncated = true;
    notices.push(
      `Long text was trimmed to the first ${config.maxTextChars} characters so it can be checked quickly.`,
    );
  }

  let browserTranscript =
    typeof body.transcript === 'string' ? body.transcript.trim() : '';
  if (browserTranscript.length > 4000) {
    browserTranscript = browserTranscript.slice(0, 4000);
    truncated = true;
  }

  const scopes =
    body.privacyScopes && typeof body.privacyScopes === 'object'
      ? body.privacyScopes
      : undefined;
  const sessionScopeEnabled = scopes?.sessionOnly !== false;
  const allowAudioScope = sessionScopeEnabled && scopes?.shareAudio !== false;
  const allowImageScope = sessionScopeEnabled && scopes?.shareImage !== false;
  const allowTranscriptScope = sessionScopeEnabled && scopes?.shareTranscript !== false;

  const rawAttachmentsInput = Array.isArray(body.attachments) ? body.attachments : [];

  if (!sessionScopeEnabled) {
    if (browserTranscript || rawAttachmentsInput.length > 0 || rawAttachmentsInput.some((a) => Boolean((a as EvidenceAttachment)?.transcript))) {
      const msg =
        'Privacy scope paused (session-only inspection off): attached media and live transcript were stripped before inspection.';
      missingModalities.push(msg);
      notices.push(msg);
    }
    browserTranscript = '';
  } else {
    const hadAnyTranscript =
      Boolean(browserTranscript) ||
      rawAttachmentsInput.some((a) => Boolean((a as EvidenceAttachment)?.transcript));
    if (!allowTranscriptScope && hadAnyTranscript) {
      browserTranscript = '';
      const msg = 'Privacy scope: transcript sharing disabled by user — live transcript stripped before inspection.';
      missingModalities.push(msg);
      notices.push(msg);
    }
  }

  const rawAttachments = !sessionScopeEnabled ? [] : rawAttachmentsInput;
  if (rawAttachments.length > 6) {
    truncated = true;
    notices.push(`Only the first 6 attachments were inspected (${rawAttachments.length - 6} skipped).`);
  }
  const validAttachments: EvidenceAttachment[] = [];
  let rejectedUnsupported = 0;
  let runningBytes = utf8ByteLength(rawText + browserTranscript);
  const inlineCapMbLabel = (config.maxInlineTotalBytes / (1024 * 1024)).toFixed(1);

  for (const item of rawAttachments.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const rawAtt = item as EvidenceAttachment;
    const att: EvidenceAttachment = {
      ...rawAtt,
      ...(allowTranscriptScope ? {} : { transcript: undefined }),
      ...(allowAudioScope ? {} : { audioBase64: undefined }),
      ...(allowImageScope ? {} : { videoFrames: undefined }),
    };
    if (att.kind === 'audio' && !allowAudioScope) {
      const msg = `Privacy scope: audio sharing disabled by user — audio "${(att.name || 'audio').slice(0, 60)}" was stripped before inspection.`;
      if (!missingModalities.includes(msg)) missingModalities.push(msg);
      notices.push(msg);
      continue;
    }
    if (att.kind === 'image' && !allowImageScope) {
      const msg = `Privacy scope: image sharing disabled by user — image "${(att.name || 'image').slice(0, 60)}" was stripped before inspection.`;
      if (!missingModalities.includes(msg)) missingModalities.push(msg);
      notices.push(msg);
      continue;
    }
    if (att.kind === 'video') {
      if (!allowAudioScope && rawAtt.audioBase64) {
        const msg = 'Privacy scope: audio sharing disabled by user — extracted video audio was stripped before inspection.';
        if (!missingModalities.includes(msg)) missingModalities.push(msg);
        notices.push(msg);
      }
      if (!allowImageScope && rawAtt.videoFrames?.length) {
        const msg = 'Privacy scope: image sharing disabled by user — video frames were stripped before inspection.';
        if (!missingModalities.includes(msg)) missingModalities.push(msg);
        notices.push(msg);
      }
      if (!allowAudioScope && !allowImageScope) {
        continue;
      }
      if (!allowAudioScope && att.base64Data) {
        // Inline video carries an audio track; strip inline video binary so audio is never inspected when disabled.
        att.base64Data = undefined;
      }
    }
    const mime = normalizeMediaMime(att.mimeType);
    const name = (att.name || 'attachment').slice(0, 120);

    if (att.kind === 'text') {
      const snippet = typeof att.textSnippet === 'string' ? att.textSnippet.trim() : '';
      if (!snippet) {
        rejectedUnsupported += 1;
        notices.push(`Skipped empty text file "${name}".`);
        continue;
      }
      const trimmedSnippet = snippet.slice(0, 6000);
      if (snippet.length > 6000) {
        truncated = true;
        notices.push(`Text file "${name}" trimmed to 6,000 characters.`);
      }
      runningBytes += utf8ByteLength(trimmedSnippet);
      validAttachments.push({
        ...att,
        name,
        mimeType: mime || 'text/plain',
        textSnippet: trimmedSnippet,
      });
      continue;
    }

    if (att.kind === 'image') {
      if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
        rejectedUnsupported += 1;
        notices.push(`Unsupported image format (${mime}) for "${name}" was skipped.`);
        continue;
      }
      if (!att.base64Data || !isLikelyValidBase64(att.base64Data)) {
        rejectedUnsupported += 1;
        notices.push(`Image "${name}" had unreadable or invalid data and was skipped.`);
        continue;
      }
      const bytes = estimateBase64Bytes(att.base64Data);
      if (runningBytes + bytes > config.maxInlineTotalBytes) {
        truncated = true;
        notices.push(`Image "${name}" exceeded the ${inlineCapMbLabel} MB inline limit and was skipped.`);
        continue;
      }
      runningBytes += bytes;
      validAttachments.push({
        ...att,
        name,
        mimeType: mime || 'image/png',
      });
      continue;
    }

    if (att.kind === 'audio') {
      if (mime && !ALLOWED_AUDIO_MIMES.has(mime)) {
        rejectedUnsupported += 1;
        notices.push(`Unsupported audio format (${mime}) for "${name}" was skipped.`);
        continue;
      }
      const attTranscript =
        typeof att.transcript === 'string' ? att.transcript.trim() : '';
      if (attTranscript && !browserTranscript) {
        browserTranscript = attTranscript.slice(0, 4000);
      }
      if (att.base64Data && !isLikelyValidBase64(att.base64Data)) {
        rejectedUnsupported += 1;
        notices.push(`Audio "${name}" had invalid base64 data and was skipped.`);
        continue;
      }
      if (!att.base64Data && !attTranscript) {
        rejectedUnsupported += 1;
        notices.push(`Audio "${name}" had no readable audio data and was skipped.`);
        continue;
      }
      const bytes = estimateBase64Bytes(att.base64Data);
      if (att.base64Data && runningBytes + bytes > config.maxInlineTotalBytes) {
        truncated = true;
        if (attTranscript) {
          notices.push(
            `Audio "${name}" exceeded ${inlineCapMbLabel} MB inline cap; continuing with browser speech transcript only.`,
          );
          validAttachments.push({
            kind: 'audio',
            name,
            mimeType: mime || 'audio/webm',
            transcript: attTranscript,
            durationSec: att.durationSec,
          });
        } else {
          notices.push(`Audio "${name}" exceeded the ${inlineCapMbLabel} MB inline limit and was skipped.`);
        }
        continue;
      }
      runningBytes += bytes;
      validAttachments.push({
        ...att,
        name,
        mimeType: mime || 'audio/webm',
      });
      continue;
    }

    if (att.kind === 'video') {
      if (mime && !ALLOWED_VIDEO_MIMES.has(mime)) {
        rejectedUnsupported += 1;
        notices.push(`Unsupported video format (${mime}) for "${name}" was skipped.`);
        continue;
      }
      const rawFrames = Array.isArray(att.videoFrames)
        ? att.videoFrames.filter((f) => typeof f === 'string' && isLikelyValidBase64(f))
        : [];
      if (rawFrames.length > 4) {
        truncated = true;
        notices.push(`Video "${name}" keyframes were capped at 4 frames.`);
      }
      const frames = rawFrames.slice(0, 4);
      const validInlineVideoB64 =
        att.base64Data && isLikelyValidBase64(att.base64Data) ? att.base64Data : undefined;
      const validExtractedAudioB64 =
        att.audioBase64 && isLikelyValidBase64(att.audioBase64) ? att.audioBase64 : undefined;

      const inlineVideoBytes = estimateBase64Bytes(validInlineVideoB64);
      const extractedAudioBytes = estimateBase64Bytes(validExtractedAudioB64);

      let keepInlineVideo = Boolean(validInlineVideoB64) && inlineVideoBytes > 0;
      const inlineVideoOverCap =
        keepInlineVideo &&
        (inlineVideoBytes > config.maxInlineVideoBytes ||
          runningBytes + inlineVideoBytes > config.maxInlineTotalBytes);
      if (inlineVideoOverCap) {
        keepInlineVideo = false;
      }

      const keepExtractedAudio =
        !keepInlineVideo &&
        Boolean(validExtractedAudioB64) &&
        extractedAudioBytes > 0 &&
        runningBytes + extractedAudioBytes <= config.maxInlineTotalBytes;

      if (keepInlineVideo) {
        runningBytes += inlineVideoBytes;
      } else if (keepExtractedAudio) {
        runningBytes += extractedAudioBytes;
      }

      const framesBytes = frames.reduce((sum, f) => sum + estimateBase64Bytes(f), 0);
      const keepFrames =
        frames.length > 0 && runningBytes + framesBytes <= config.maxInlineTotalBytes
          ? frames
          : [];
      if (keepFrames.length > 0) {
        runningBytes += framesBytes;
      }

      if (inlineVideoOverCap) {
        notices.push(
          keepFrames.length > 0 || keepExtractedAudio
            ? `Video "${name}" exceeded the ${(config.maxInlineVideoBytes / (1024 * 1024)).toFixed(1)} MB inline cap; using ${keepFrames.length > 0 ? 'sampled frames' : 'metadata'}${keepExtractedAudio ? ' and extracted 16kHz audio' : ''}.`
            : `Video "${name}" exceeded the ${(config.maxInlineVideoBytes / (1024 * 1024)).toFixed(1)} MB inline cap and was skipped.`,
        );
      }

      if (!keepInlineVideo && !keepExtractedAudio && keepFrames.length === 0) {
        rejectedUnsupported += 1;
        if (!inlineVideoOverCap) {
          notices.push(`Video "${name}" could not be read and was skipped.`);
        }
        continue;
      }

      validAttachments.push({
        ...att,
        name,
        mimeType: mime || 'video/mp4',
        base64Data: keepInlineVideo ? validInlineVideoB64 : undefined,
        audioBase64: keepExtractedAudio ? validExtractedAudioB64 : undefined,
        audioMimeType: keepExtractedAudio ? normalizeMediaMime(att.audioMimeType) || 'audio/wav' : undefined,
        videoFrames: keepFrames,
      });
      continue;
    }

    rejectedUnsupported += 1;
    notices.push(`Unsupported attachment type "${String((att as { kind?: unknown }).kind)}" for "${name}" was skipped.`);
  }

  const hasText =
    rawText.length > 0 ||
    validAttachments.some((a) => a.kind === 'text' && Boolean(a.textSnippet));
  const hasImage = validAttachments.some((a) => a.kind === 'image');
  const hasInlineVideoWithAudio = validAttachments.some(
    (a) => a.kind === 'video' && Boolean(a.base64Data),
  );
  const hasAudio =
    validAttachments.some((a) => a.kind === 'audio' && Boolean(a.base64Data)) ||
    validAttachments.some((a) => a.kind === 'video' && Boolean(a.audioBase64)) ||
    hasInlineVideoWithAudio;
  const hasVideoFrames = validAttachments.some(
    (a) => a.kind === 'video' && (a.videoFrames?.length || 0) > 0,
  );

  if (rawText) inputsPresent.push('text');
  if (validAttachments.some((a) => a.kind === 'text')) inputsPresent.push('text-file');
  if (browserTranscript) inputsPresent.push('browser-transcript (may contain errors)');
  if (hasImage) inputsPresent.push('image');
  if (validAttachments.some((a) => a.kind === 'audio' && Boolean(a.base64Data))) {
    inputsPresent.push('audio');
  }
  if (hasInlineVideoWithAudio) {
    inputsPresent.push('video (inline video + audio track)');
  } else if (hasVideoFrames) {
    const frameTotal = validAttachments
      .filter((a) => a.kind === 'video')
      .reduce((sum, a) => sum + (a.videoFrames?.length || 0), 0);
    if (validAttachments.some((a) => a.kind === 'video' && Boolean(a.audioBase64))) {
      inputsPresent.push(`video (${frameTotal} keyframes + extracted mono 16kHz audio)`);
    } else {
      inputsPresent.push(`video (${frameTotal} silent frames, no audio)`);
      missingModalities.push(
        `video: ${frameTotal} silent frames only, no audio track (cannot assess voice authenticity)`,
      );
    }
  }

  if (!hasAudio && !hasVideoFrames) {
    missingModalities.push('no audio or video clip supplied (cannot assess voice or video cues)');
  } else if (!hasAudio && hasVideoFrames && missingModalities.length === 0) {
    missingModalities.push('no audio track supplied (cannot assess voice authenticity)');
  }

  if (!hasText && !browserTranscript && validAttachments.length === 0) {
    if (rejectedUnsupported > 0) {
      return {
        ok: false,
        errorCode: 'UNSUPPORTED_ONLY',
        detail: notices.join(' '),
        userMessage: {
          en: 'This file type is not supported yet. Please paste the text, record the call on speaker, or attach a PNG/JPG screenshot, MP3/WAV audio, or MP4/WebM video.',
          hinglish: 'Yeh file format abhi support nahi karta. Kripya message paste karein, speaker par audio record karein, ya screenshot/audio/video lagayein.',
          hi: 'यह फ़ाइल प्रकार अभी समर्थित नहीं है। कृपया संदेश पेस्ट करें, स्पीकर पर आवाज़ रिकॉर्ड करें, या स्क्रीनशॉट, ऑडियो या वीडियो जोड़ें।',
        },
      };
    }

    return {
      ok: false,
      errorCode: 'EMPTY_INPUT',
      detail: 'No text, transcript, or supported media attachment provided.',
      userMessage: {
        en: 'Please share a message, voice clip, screenshot, or short video so I can check it calmly with you.',
        hinglish: 'Kripya koi message, voice clip, screenshot ya chhota video share karein taaki hum saath check kar sakein.',
        hi: 'कृपया कोई संदेश, आवाज़, स्क्रीनशॉट या छोटा वीडियो साझा करें ताकि हम शांति से जांच कर सकें।',
      },
    };
  }

  const combinedTextParts = [
    rawText,
    browserTranscript,
    ...validAttachments
      .filter((a) => a.kind === 'text' && a.textSnippet)
      .map((a) => a.textSnippet!),
  ].filter(Boolean);

  const combinedRaw = combinedTextParts.join('\n');
  const injectionSuspected = detectInjectionAttempt(combinedRaw);
  if (injectionSuspected) {
    notices.push(
      'Input contained instruction-like text attempting to override the check; treated strictly as untrusted data.',
    );
  }

  const channelParts: string[] = [];
  if (rawText) channelParts.push('Text');
  if (browserTranscript) channelParts.push('Live Transcript');
  for (const att of validAttachments) {
    const label = att.kind.toUpperCase();
    if (!channelParts.includes(label)) channelParts.push(label);
  }

  return {
    ok: true,
    evidence: {
      rawText: combinedRaw,
      normalizedText: combinedRaw.replace(/\s+/g, ' ').trim(),
      browserTranscript,
      language,
      attachments: validAttachments,
      inputsPresent,
      missingModalities,
      hasAudio,
      hasVideoFrames,
      hasInlineVideoWithAudio,
      hasImage,
      hasText,
      truncated,
      injectionSuspected,
      notices,
      totalPayloadBytes: runningBytes,
      inputModeLabel: channelParts.join(' + ') || 'Text',
    },
  };
}
