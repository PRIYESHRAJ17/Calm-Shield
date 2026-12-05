import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { handleAnalyzeHttp } from '../src/server/analyze.ts';
import { handleHealthRequest } from '../src/server/health.ts';
import { resetCircuitBreakers } from '../src/engine/providers/circuitBreaker.ts';
import { GeminiProvider } from '../src/engine/providers/geminiProvider.ts';
import type { LanguageCode, PackId, Verdict } from '../src/engine/types.ts';

dotenv.config();

interface EvalCase {
  id: string;
  tags: string[];
  language: LanguageCode;
  packId?: PackId;
  input: { text: string };
  expectedVerdicts: Verdict[];
  mustNotHave: string[];
}

async function runLiveCheck() {
  const started = Date.now();
  const maxCalls = Math.max(6, Number(process.env.MAX_CALLS || 8));
  const pacingMs = Math.max(0, Number(process.env.LIVE_CHECK_PACING_MS || 6200));
  let callsUsed = 0;

  console.log(`=== MORNING LIVE-CHECK (MAX_CALLS=${maxCalls}, pacingMs=${pacingMs}) ===`);

  resetCircuitBreakers();
  // 1. Health check
  const health = await handleHealthRequest({ bypassCache: true });
  console.log('1. /api/health:', JSON.stringify({
    ok: health.payload.ok,
    keyPresent: health.payload.keyPresent,
    primaryOk: health.payload.primaryOk,
    models: health.payload.models,
  }));

  if (!new GeminiProvider().hasValidKey()) {
    console.error('LIVE-CHECK BLOCKED: GEMINI_API_KEY missing in .env');
    process.exit(1);
  }

  // 2. Stratified tuning + holdout sample capped under MAX_CALLS
  const tuning = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'tests/cases/cases.json'), 'utf8'),
  ) as EvalCase[];
  const holdout = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'tests/holdout/holdout.json'), 'utf8'),
  ) as EvalCase[];

  const half = Math.floor(maxCalls / 2);
  const tuningSafe = Math.max(2, Math.floor(half / 2));
  const holdoutSafe = Math.max(2, Math.floor((maxCalls - half) / 2));

  const tuningSample = [
    ...tuning.filter((c) => !c.tags.includes('safe-control') && c.input.text.length > 15).slice(0, half - tuningSafe),
    ...tuning.filter((c) => c.tags.includes('safe-control')).slice(0, tuningSafe),
  ];
  const holdoutSample = [
    ...holdout.filter((c) => !c.tags.includes('safe-control')).slice(0, maxCalls - half - holdoutSafe),
    ...holdout.filter((c) => c.tags.includes('safe-control')).slice(0, holdoutSafe),
  ];

  const queue = [
    ...tuningSample.map((c) => ({ ...c, group: 'tuning' })),
    ...holdoutSample.map((c) => ({ ...c, group: 'holdout' })),
  ].slice(0, maxCalls);

  let passed = 0;
  let liveServed = 0;
  const latencies: number[] = [];

  for (const item of queue) {
    callsUsed += 1;
    const t0 = Date.now();
    const res = await handleAnalyzeHttp({
      method: 'POST',
      body: {
        text: item.input.text,
        language: item.language,
        packId: item.packId || 'generalFraudShield',
      },
    });
    const ms = Date.now() - t0;
    if (pacingMs > 0 && ms < pacingMs && callsUsed < queue.length) {
      await new Promise((resolve) => setTimeout(resolve, pacingMs - ms));
    }
    latencies.push(ms);
    const p = (res.payload || {}) as Record<string, unknown>;
    const verdict = p.severity as Verdict;
    const source = String(p.source || '');
    if (source === 'model' || source === 'backup-model') liveServed += 1;
    const ok =
      res.status === 200 &&
      item.expectedVerdicts.includes(verdict) &&
      !item.mustNotHave.includes(verdict);
    if (ok) passed += 1;
    else console.error(`FAIL [${item.group}:${item.id}]: got ${verdict} (${source}), expected [${item.expectedVerdicts.join(',')}]`);
  }

  // 3. Quick fault-injection fallback check (0 extra Gemini quota used for 401/429 rules fallback)
  process.env.FAULT_INJECT = '429';
  resetCircuitBreakers();
  const faultOut = await handleAnalyzeHttp({
    method: 'POST',
    body: { text: 'CBI digital arrest: transfer Rs 50,000 now!', language: 'en' },
  });
  delete process.env.FAULT_INJECT;

  const sortedMs = [...latencies].sort((a, b) => a - b);
  const p95 = sortedMs[Math.min(sortedMs.length - 1, Math.floor(sortedMs.length * 0.95))] || 0;
  console.log('\n2. Live Smoke Summary:', JSON.stringify({
    callsUsed,
    passed: `${passed}/${queue.length}`,
    liveServed: `${liveServed}/${queue.length}`,
    p95Ms: p95,
    fault429Status: faultOut.status,
    fault429Source: (faultOut.payload as Record<string, unknown>)?.source,
    totalWallSec: Number(((Date.now() - started) / 1000).toFixed(1)),
  }));

  if (passed < queue.length || faultOut.status !== 200) {
    process.exit(1);
  }
}

runLiveCheck().catch((err) => {
  console.error('LIVE_CHECK_FATAL:', err);
  process.exit(1);
});
