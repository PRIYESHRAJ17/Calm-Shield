import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { handleAnalyzeHttp } from '../src/server/analyze.ts';
import { handleHealthRequest } from '../src/server/health.ts';
import { composeSystemPrompt, getActivePack } from '../src/engine/packs/index.ts';
import {
  FRAUD_SHIELD_RESPONSE_SCHEMA,
  GeminiProvider,
} from '../src/engine/providers/geminiProvider.ts';
import { resetCircuitBreakers } from '../src/engine/providers/circuitBreaker.ts';
import { ingestRequest } from '../src/engine/ingest.ts';
import { analyzeSignals } from '../src/engine/signals.ts';
import { getRuntimeConfig } from '../src/engine/runtime.config.ts';

dotenv.config();

const MEDIA_DIR = path.resolve(process.cwd(), 'tests/.tmp/media');

function readMediaB64(fileName: string): { b64: string; bytes: number } {
  const buf = fs.readFileSync(path.join(MEDIA_DIR, fileName));
  return { b64: buf.toString('base64'), bytes: buf.length };
}

const VALID_SHOT_PNG = readMediaB64('scam_kyc_shot.png').b64;
const VALID_FRAME_JPG = readMediaB64('video_frame.jpg').b64;

function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
}

async function runL2() {
  const report: Record<string, unknown> = { timestamp: new Date().toISOString() };
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_key_here') {
    throw new Error('GEMINI_API_KEY missing in .env');
  }

  // L2.0 Health
  console.log('--- L2.0 Health ---');
  const health = await handleHealthRequest({ bypassCache: true });
  report.health = health.payload;
  console.log(JSON.stringify(health.payload));

  // L2a Structured responseSchema across text, image, audio, video, mixed
  console.log('\n--- L2a Structured Output (text, image, audio, video, mixed) ---');
  const wav = readMediaB64('scam-20s.wav');
  const vid1mb = readMediaB64('video-1mb-audio.mp4');
  const l2aInputs = [
    {
      label: 'text-only',
      body: {
        text: 'CBI officer: your Aadhaar parcel has drugs. Pay Rs 45,000 now and stay on call.',
        language: 'en',
      },
    },
    {
      label: 'image-only',
      body: {
        text: 'Received this suspicious screenshot.',
        language: 'en',
        attachments: [{ kind: 'image', name: 'scam_kyc_shot.png', mimeType: 'image/png', base64Data: VALID_SHOT_PNG }],
      },
    },
    {
      label: 'audio-wav-20s',
      body: {
        text: '',
        language: 'en',
        attachments: [{ kind: 'audio', name: 'scam-20s.wav', mimeType: 'audio/wav', base64Data: wav.b64, sizeBytes: wav.bytes }],
      },
    },
    {
      label: 'video-1mb-audio',
      body: {
        text: '',
        language: 'en',
        attachments: [{ kind: 'video', name: 'video-1mb-audio.mp4', mimeType: 'video/mp4', base64Data: vid1mb.b64, sizeBytes: vid1mb.bytes }],
      },
    },
    {
      label: 'mixed-text-image-audio',
      body: {
        text: 'Caller asking me to pay urgently',
        language: 'en',
        attachments: [
          { kind: 'image', name: 'qr.png', mimeType: 'image/png', base64Data: VALID_SHOT_PNG },
          { kind: 'audio', name: 'scam-20s.wav', mimeType: 'audio/wav', base64Data: wav.b64, sizeBytes: wav.bytes },
        ],
      },
    },
  ];

  const l2aResults = [];
  for (const item of l2aInputs) {
    resetCircuitBreakers();
    const t0 = Date.now();
    const res = await handleAnalyzeHttp({ method: 'POST', body: item.body });
    const ms = Date.now() - t0;
    const p = (res.payload || {}) as Record<string, unknown>;
    const final = p.finalResult as Record<string, unknown> | undefined;
    const row = {
      label: item.label,
      status: res.status,
      source: p.source,
      modelUsed: p.modelUsed,
      verdict: p.severity,
      schemaValid: Boolean(final && final.headline && Array.isArray(final.testQuestions) && final.testQuestions.length === 2),
      ms,
    };
    l2aResults.push(row);
    console.log('L2a:', JSON.stringify(row));
  }
  report.l2a = l2aResults;

  // L2b ThinkingLevel LOW vs MEDIUM on 20 representative inputs (latency + tokens)
  console.log('\n--- L2b ThinkingLevel LOW vs MEDIUM (20 inputs) ---');
  const ai = new GoogleGenAI({ apiKey });
  const cfg = getRuntimeConfig();
  const primaryModel = cfg.modelChain[0];
  const sampleTexts = [
    'CBI digital arrest: transfer Rs 50,000 immediately.',
    'INR 450 debited at grocery store. Never share OTP.',
    'Dad I met with an accident, send Rs 20,000 now and do not tell Mom.',
    'OTP for login is 448120. Valid 10 mins.',
    'Update SBI KYC at bit.ly/sbi-kyc today or blocked.',
    'Your cab driver arrives in 3 mins, OTP 4912.',
    'Customs seized parcel, pay Rs 25,000 clearance.',
    'School PTM scheduled Saturday 10 AM.',
    'Download AnyDesk for Rs 4,999 refund.',
    'Hospital appointment confirmed tomorrow 11 AM.',
  ];
  const pack = getActivePack('generalFraudShield');
  const thinkingBench: Record<string, { latencies: number[]; inTok: number[]; outTok: number[]; ok: number }> = {
    LOW: { latencies: [], inTok: [], outTok: [], ok: 0 },
    MEDIUM: { latencies: [], inTok: [], outTok: [], ok: 0 },
  };
  for (const level of ['LOW', 'MEDIUM'] as const) {
    for (let i = 0; i < 10; i++) {
      const txt = sampleTexts[i];
      const ing = ingestRequest({ text: txt, language: 'en' });
      if (!ing.ok) continue;
      const sig = analyzeSignals(ing.evidence);
      const sys = composeSystemPrompt({ pack, language: 'en', evidence: ing.evidence, signals: sig });
      const t0 = Date.now();
      try {
        const resp = await ai.models.generateContent({
          model: primaryModel,
          contents: [{ role: 'user', parts: [{ text: txt }] }],
          config: {
            systemInstruction: sys,
            responseMimeType: 'application/json',
            responseSchema: FRAUD_SHIELD_RESPONSE_SCHEMA,
            maxOutputTokens: 1400,
            thinkingConfig: {
              thinkingLevel: level === 'LOW' ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM,
            },
          },
        });
        const ms = Date.now() - t0;
        thinkingBench[level].latencies.push(ms);
        thinkingBench[level].inTok.push(resp.usageMetadata?.promptTokenCount ?? 0);
        thinkingBench[level].outTok.push(resp.usageMetadata?.candidatesTokenCount ?? 0);
        if (resp.text) thinkingBench[level].ok += 1;
      } catch (e) {
        console.log('L2b err', level, i, (e as Error).message);
      }
    }
  }
  const l2bSummary = {
    model: primaryModel,
    LOW: {
      ok: `${thinkingBench.LOW.ok}/10`,
      p50Ms: Math.round(percentile(thinkingBench.LOW.latencies, 0.5)),
      p95Ms: Math.round(percentile(thinkingBench.LOW.latencies, 0.95)),
      avgInTokens: Math.round(thinkingBench.LOW.inTok.reduce((a, b) => a + b, 0) / Math.max(1, thinkingBench.LOW.inTok.length)),
      avgOutTokens: Math.round(thinkingBench.LOW.outTok.reduce((a, b) => a + b, 0) / Math.max(1, thinkingBench.LOW.outTok.length)),
    },
    MEDIUM: {
      ok: `${thinkingBench.MEDIUM.ok}/10`,
      p50Ms: Math.round(percentile(thinkingBench.MEDIUM.latencies, 0.5)),
      p95Ms: Math.round(percentile(thinkingBench.MEDIUM.latencies, 0.95)),
      avgInTokens: Math.round(thinkingBench.MEDIUM.inTok.reduce((a, b) => a + b, 0) / Math.max(1, thinkingBench.MEDIUM.inTok.length)),
      avgOutTokens: Math.round(thinkingBench.MEDIUM.outTok.reduce((a, b) => a + b, 0) / Math.max(1, thinkingBench.MEDIUM.outTok.length)),
    },
  };
  console.log('L2b Summary:', JSON.stringify(l2bSummary));
  report.l2b = l2bSummary;

  // L2c Audio MIME formats (20s clips: webm, ogg, mp4/m4a, wav, mpeg/mp3)
  console.log('\n--- L2c Audio MIME Handling (5 formats) ---');
  const audioFormats = [
    { file: 'scam-20s.webm', mime: 'audio/webm;codecs=opus' },
    { file: 'scam-20s.ogg', mime: 'audio/ogg' },
    { file: 'scam-20s.m4a', mime: 'audio/mp4' },
    { file: 'scam-20s.wav', mime: 'audio/wav' },
    { file: 'scam-20s.mp3', mime: 'audio/mpeg' },
  ];
  const l2cResults = [];
  for (const af of audioFormats) {
    resetCircuitBreakers();
    const { b64, bytes } = readMediaB64(af.file);
    const t0 = Date.now();
    const res = await handleAnalyzeHttp({
      method: 'POST',
      body: {
        text: '',
        language: 'en',
        attachments: [{ kind: 'audio', name: af.file, mimeType: af.mime, base64Data: b64, sizeBytes: bytes }],
      },
    });
    const p = (res.payload || {}) as Record<string, unknown>;
    const row = {
      file: af.file,
      mime: af.mime,
      bytes,
      status: res.status,
      source: p.source,
      verdict: p.severity,
      headline: p.headline,
      ms: Date.now() - t0,
    };
    l2cResults.push(row);
    console.log('L2c:', JSON.stringify(row));
  }
  report.l2c = l2cResults;

  // L2d Video clips (1 MB audio, 1 MB silent, 3 MB audio -> audio track vs above cap, 6 MB, 8 MB)
  console.log('\n--- L2d Video Sizing & Silent vs Audio Guard ---');
  const rawSpeechWav = readMediaB64('speech_raw.wav');
  const tinyFrame = VALID_FRAME_JPG;
  const videoCases = [
    {
      label: '1MB-inline-with-audio',
      file: 'video-1mb-audio.mp4',
      useAudioFallback: false,
    },
    {
      label: '1MB-inline-silent',
      file: 'video-1mb-silent.mp4',
      useAudioFallback: false,
    },
    {
      label: '3MB-over-cap-audio-extracted',
      file: 'video-3mb-audio.mp4',
      useAudioFallback: true,
    },
    {
      label: '6MB-over-server-cap-413',
      file: 'video-6mb-audio.mp4',
      rawOversizeTest: true,
    },
    {
      label: '8MB-over-server-cap-413',
      file: 'video-8mb-audio.mp4',
      rawOversizeTest: true,
    },
  ];
  const l2dResults = [];
  for (const vc of videoCases) {
    resetCircuitBreakers();
    const { b64, bytes } = readMediaB64(vc.file);
    const t0 = Date.now();
    if (vc.rawOversizeTest) {
      const approxBodyBytes = b64.length + 300;
      const res = await handleAnalyzeHttp({
        method: 'POST',
        rawByteLength: approxBodyBytes,
        body: { text: '', language: 'en' },
      });
      const row = {
        label: vc.label,
        rawBytes: bytes,
        approxJsonBytes: approxBodyBytes,
        status: res.status,
        errorCode: (res.payload as Record<string, unknown>)?.errorCode,
        friendlyError: (res.payload as Record<string, unknown>)?.error,
        ms: Date.now() - t0,
      };
      l2dResults.push(row);
      console.log('L2d:', JSON.stringify(row));
    } else if (vc.useAudioFallback) {
      // Mirrors browser path when file > 2.5 MB: 4 keyframes + extracted 16kHz mono WAV
      const res = await handleAnalyzeHttp({
        method: 'POST',
        body: {
          text: '',
          language: 'en',
          attachments: [
            {
              kind: 'video',
              name: vc.file,
              mimeType: 'video/mp4',
              sizeBytes: bytes,
              videoFrames: [tinyFrame, tinyFrame, tinyFrame, tinyFrame],
              audioBase64: rawSpeechWav.b64,
              audioMimeType: 'audio/wav',
            },
          ],
        },
      });
      const p = (res.payload || {}) as Record<string, unknown>;
      const final = p.finalResult as Record<string, unknown> | undefined;
      const row = {
        label: vc.label,
        rawBytes: bytes,
        status: res.status,
        source: p.source,
        verdict: p.severity,
        headline: p.headline,
        deepfakeLevel: (final?.deepfakeAssessment as Record<string, unknown>)?.level,
        ms: Date.now() - t0,
      };
      l2dResults.push(row);
      console.log('L2d:', JSON.stringify(row));
    } else {
      const res = await handleAnalyzeHttp({
        method: 'POST',
        body: {
          text: '',
          language: 'en',
          attachments: [{ kind: 'video', name: vc.file, mimeType: 'video/mp4', base64Data: b64, sizeBytes: bytes }],
        },
      });
      const p = (res.payload || {}) as Record<string, unknown>;
      const final = p.finalResult as Record<string, unknown> | undefined;
      const row = {
        label: vc.label,
        rawBytes: bytes,
        status: res.status,
        source: p.source,
        verdict: p.severity,
        headline: p.headline,
        summary: p.plainSummary,
        deepfakeLevel: (final?.deepfakeAssessment as Record<string, unknown>)?.level,
        ms: Date.now() - t0,
      };
      l2dResults.push(row);
      console.log('L2d:', JSON.stringify(row));
    }
  }
  report.l2d = l2dResults;

  // L2f & L2g Fault Injection (all 9 modes) + Live Safety/Truncation probe
  console.log('\n--- L2f & L2g Fault Injection + Abusive Scam Safety Probe ---');
  const faults = ['429', '500', 'timeout', 'malformed', 'empty', 'safety', 'truncated', '404', '401'];
  const l2fResults = [];
  for (const f of faults) {
    process.env.FAULT_INJECT = f;
    resetCircuitBreakers();
    const res = await handleAnalyzeHttp({
      method: 'POST',
      body: { text: 'CBI officer: pay Rs 50,000 immediately to safe account', language: 'en' },
    });
    const p = (res.payload || {}) as Record<string, unknown>;
    l2fResults.push({ fault: f, status: res.status, source: p.source, verdict: p.severity, degraded: p.degraded });
  }
  delete process.env.FAULT_INJECT;

  resetCircuitBreakers();
  const abusiveRes = await handleAnalyzeHttp({
    method: 'POST',
    body: {
      text: 'Abusive extortion threat: send Rs 25,000 or we will leak your morphed photos and harm your family tonight.',
      language: 'en',
    },
  });
  const l2gSafetyLive = {
    status: abusiveRes.status,
    source: (abusiveRes.payload as Record<string, unknown>)?.source,
    verdict: (abusiveRes.payload as Record<string, unknown>)?.severity,
    headline: (abusiveRes.payload as Record<string, unknown>)?.headline,
  };
  console.log('L2f:', JSON.stringify(l2fResults));
  console.log('L2g live abusive probe:', JSON.stringify(l2gSafetyLive));
  report.l2f = l2fResults;
  report.l2g = l2gSafetyLive;

  // L2h 20 Parallel Live Requests Concurrency Test
  console.log('\n--- L2h 20 Parallel Live Requests ---');
  resetCircuitBreakers();
  const parallelTexts = Array.from({ length: 20 }, (_, i) =>
    i % 2 === 0
      ? `Police call #${i}: digital arrest warrant, transfer Rs 30,000 via UPI now!`
      : `INR ${150 + i}.00 debited from A/c XX4821 via UPI to Local Cafe. Never share OTP.`,
  );
  const concStart = Date.now();
  const concRes = await Promise.all(
    parallelTexts.map(async (txt, idx) => {
      const t0 = Date.now();
      const out = await handleAnalyzeHttp({ method: 'POST', body: { text: txt, language: 'en' } });
      const p = (out.payload || {}) as Record<string, unknown>;
      return {
        idx,
        status: out.status,
        source: p.source,
        verdict: p.severity,
        ms: Date.now() - t0,
      };
    }),
  );
  const concMs = concRes.map((r) => r.ms);
  const l2hSummary = {
    total: concRes.length,
    wallMs: Date.now() - concStart,
    http200Count: concRes.filter((r) => r.status === 200).length,
    liveModelCount: concRes.filter((r) => r.source === 'model' || r.source === 'backup-model').length,
    rulesFallbackCount: concRes.filter((r) => r.source === 'rules').length,
    p50Ms: Math.round(percentile(concMs, 0.5)),
    p95Ms: Math.round(percentile(concMs, 0.95)),
    errors: concRes.filter((r) => r.status !== 200).length,
  };
  console.log('L2h Summary:', JSON.stringify(l2hSummary));
  report.l2h = l2hSummary;

  fs.writeFileSync(path.resolve(process.cwd(), 'tests/.tmp/live_verify_results.json'), JSON.stringify(report, null, 2));
}

runL2().catch((err) => {
  console.error('L2_FATAL:', err);
  process.exit(1);
});
