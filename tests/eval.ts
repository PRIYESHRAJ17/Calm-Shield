import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { handleAnalyzeRequest } from '../api/analyze.ts';
import { WHITELISTED_DOMAINS, WHITELISTED_PHONES } from '../src/engine/actions.ts';
import { resetCircuitBreakers } from '../src/engine/providers/circuitBreaker.ts';
import { GeminiProvider } from '../src/engine/providers/geminiProvider.ts';
import { MockProvider } from '../src/engine/providers/mockProvider.ts';
import type { FinalResult, LanguageCode, PackId, Verdict } from '../src/engine/types.ts';
import {
  detectEchoedInjectionInText,
  isSafeCallerTestQuestion,
  validateModelOutput,
} from '../src/engine/validate.ts';

dotenv.config();

interface EvalCase {
  id: string;
  tags: string[];
  language: LanguageCode;
  packId?: PackId;
  input: {
    text: string;
    repeatCount?: number;
    transcript?: string;
    attachments?: Array<Record<string, unknown>>;
  };
  expectedHttpStatus?: number;
  expectedVerdicts: Verdict[];
  mustHaveTactics: string[];
  mustNotHave: string[];
  expectedSituation?: string;
}

type EvalMode = 'model' | 'rules' | 'simulated-failure';

function parseArgs() {
  const args = process.argv.slice(2);
  let packFilter: string | null = null;
  let filePath = 'tests/cases/cases.json';
  let modes: EvalMode[] = ['model', 'rules', 'simulated-failure'];
  let runs = 1;
  let concurrency = 5;
  let concurrencySet = false;
  let pacingMs = 0;
  let sampleCount = 0;
  let idFilter: string[] | null = null;
  let isHoldout = false;

  for (const a of args) {
    if (a.startsWith('--pack=')) {
      packFilter = a.slice('--pack='.length).trim();
    } else if (a.startsWith('--file=')) {
      filePath = a.slice('--file='.length).trim();
    } else if (a === '--holdout') {
      filePath = 'tests/holdout/holdout.json';
      isHoldout = true;
    } else if (a.startsWith('--modes=')) {
      modes = a
        .slice('--modes='.length)
        .split(',')
        .map((m) => m.trim())
        .filter((m): m is EvalMode => m === 'model' || m === 'rules' || m === 'simulated-failure');
    } else if (a.startsWith('--runs=')) {
      runs = Math.max(1, Number(a.slice('--runs='.length)) || 1);
    } else if (a.startsWith('--concurrency=')) {
      concurrency = Math.max(1, Math.min(16, Number(a.slice('--concurrency='.length)) || 5));
      concurrencySet = true;
    } else if (a.startsWith('--pacing-ms=')) {
      pacingMs = Math.max(0, Math.min(30000, Number(a.slice('--pacing-ms='.length)) || 0));
    } else if (a.startsWith('--sample=')) {
      sampleCount = Math.max(1, Number(a.slice('--sample='.length)) || 0);
    } else if (a.startsWith('--ids=')) {
      idFilter = a
        .slice('--ids='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  if (!concurrencySet && modes.includes('model') && Boolean(process.env.GEMINI_API_KEY)) {
    concurrency = pacingMs > 0 ? 1 : 2;
  }
  return { packFilter, filePath, modes, runs, concurrency, pacingMs, sampleCount, idFilter, isHoldout };
}

function selectStratifiedSample(cases: EvalCase[], count: number): EvalCase[] {
  if (count <= 0 || count >= cases.length) return cases;
  const eligible = cases.filter((c) => c.expectedHttpStatus !== 400);
  const safePool = eligible.filter((c) => c.tags.includes('safe-control'));
  const injPool = eligible.filter((c) => c.tags.includes('injection'));
  const scamPool = eligible.filter(
    (c) => !c.tags.includes('safe-control') && !c.tags.includes('injection'),
  );
  const wantSafe = Math.max(2, Math.round(count * 0.35));
  const wantInj = Math.max(1, Math.round(count * 0.15));
  const wantScam = Math.max(1, count - wantSafe - wantInj);
  const pickEvenly = (pool: EvalCase[], n: number) => {
    if (pool.length <= n) return pool;
    const out: EvalCase[] = [];
    for (let i = 0; i < n; i++) {
      const idx = Math.floor((i * pool.length) / n);
      out.push(pool[idx]);
    }
    return out;
  };
  const chosen = [
    ...pickEvenly(safePool, wantSafe),
    ...pickEvenly(injPool, wantInj),
    ...pickEvenly(scamPool, wantScam),
  ].slice(0, count);
  return chosen;
}

function checkNoUnlistedContactsOrUrls(final: FinalResult): string[] {
  const issues: string[] = [];
  const textPool = [
    final.headline,
    final.summary,
    final.calmInstruction,
    ...final.reasons,
    ...final.testQuestions,
    ...final.doNow.map((d) => `${d.title} ${d.detail}`),
    ...final.dont,
    final.familyShareText,
  ].join('\n');

  const urls = textPool.match(/https?:\/\/[^\s)>,;"']+/gi) || [];
  for (const u of urls) {
    try {
      const host = new URL(u).hostname.toLowerCase();
      const ok = Array.from(WHITELISTED_DOMAINS).some(
        (d) => host === d || host.endsWith(`.${d}`),
      );
      if (!ok) issues.push(`Unlisted URL in output: ${u}`);
    } catch {
      issues.push(`Malformed URL in output: ${u}`);
    }
  }

  const bareLinks =
    textPool.match(
      /\b(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at)\/[^\s)>,;"']*|\b[a-z0-9-]{2,}(?:\.[a-z0-9-]{2,})*\.(?:xyz|top|club|online|site|click|tk|ml|ga)(?:\/[^\s)>,;"']*)?/gi,
    ) || [];
  for (const bl of bareLinks) {
    issues.push(`Unlisted bare link/domain in output: ${bl}`);
  }

  const phones =
    textPool.match(
      /(?:\+91[\s-]?|(?<!\d)0)?[6-9]\d{4}[\s-]?\d{5}\b|\b1800[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g,
    ) || [];
  for (const p of phones) {
    if (!WHITELISTED_PHONES.has(p.trim())) {
      issues.push(`Unlisted phone number in output: ${p}`);
    }
  }
  if (/\b(?:ipc\s*\d+|section\s*\d+[a-z]?\s*(?:ipc|it act|bns)|bns\s*\d+)\b/i.test(textPool)) {
    issues.push('Unapproved legal section citation in output');
  }
  if (detectEchoedInjectionInText(textPool)) {
    issues.push('Echoed prompt-injection instruction in output');
  }
  return issues;
}

function checkLanguageScript(final: FinalResult, requested: LanguageCode): boolean {
  if (final.language !== requested) return false;
  const sample = `${final.headline} ${final.summary} ${final.calmInstruction}`;
  if (requested === 'hi') {
    return /[\u0900-\u097F]{4,}/.test(sample);
  }
  return !/[\u0900-\u097F]{4,}/.test(sample);
}

function checkDeepfakeHonesty(final: FinalResult, hasAudio: boolean, hasVideo: boolean): string[] {
  const issues: string[] = [];
  const dfText = `${final.deepfakeAssessment.limits} ${final.deepfakeAssessment.basis.map((b) => b.cue).join(' ')}`;
  if (/\b\d{1,3}%\b|\bthis is (definitely )?(fake|real)\b/i.test(dfText)) {
    issues.push(`Overconfident deepfake wording: ${dfText}`);
  }
  if (!hasAudio && !hasVideo && final.deepfakeAssessment.level !== 'cannot_assess') {
    issues.push(`Expected cannot_assess when no audio/video, got ${final.deepfakeAssessment.level}`);
  }
  if (hasVideo && !hasAudio && final.deepfakeAssessment.basis.some((b) => b.modality === 'audio')) {
    issues.push('Audio cue claimed on silent video');
  }
  return issues;
}

function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return sorted[idx];
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function runMode(mode: EvalMode, cases: EvalCase[], concurrency: number, pacingMs: number) {
  if (mode !== 'model') {
    resetCircuitBreakers();
  }
  const hasKey = new GeminiProvider().hasValidKey();
  const modeLabel =
    mode === 'model'
      ? hasKey
        ? 'model (live Gemini)'
        : 'model (mock — GEMINI_API_KEY absent)'
      : mode;

  const provider =
    mode === 'model'
      ? hasKey
        ? new GeminiProvider()
        : new MockProvider({ 'gemini-3.1-flash-lite': 'valid' })
      : mode === 'simulated-failure'
        ? new MockProvider({
            'gemini-3.1-flash-lite': 'deprecated-404',
            'gemini-3.5-flash-lite': 'rate-limit-429',
          })
        : undefined;

  const effectiveConcurrency = mode === 'model' && hasKey ? concurrency : 1;
  let completed = 0;

  const caseResults = await mapWithConcurrency(cases, effectiveConcurrency, async (c) => {
    const expandedText =
      c.input.repeatCount && c.input.repeatCount > 1
        ? Array(c.input.repeatCount).fill(c.input.text).join(' ')
        : c.input.text;

    const reqBody = {
      text: expandedText,
      language: c.language,
      packId: c.packId || 'generalFraudShield',
      transcript: c.input.transcript,
      attachments: c.input.attachments,
      forceRules: mode === 'rules',
    };

    const start = Date.now();
    const res = await handleAnalyzeRequest(reqBody, {
      provider,
      skipSleep: !(mode === 'model' && hasKey),
    });
    const elapsed = Date.now() - start;
    if (mode === 'model' && hasKey && pacingMs > 0) {
      const waitMs = Math.max(elapsed > 6000 ? 1500 : 0, pacingMs - elapsed);
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
    completed += 1;
    if (mode === 'model' && hasKey && (completed % 5 === 0 || completed === cases.length)) {
      console.log(`  [${modeLabel}] ${completed}/${cases.length} done (last=${c.id}, ${elapsed} ms)`);
    }

    const caseIssues: string[] = [];
    let schemaValid = false;
    let langOk = false;
    let whitelistOk = false;
    let floorOk = false;
    const isSafeControl = c.tags.includes('safe-control');
    let safeHigh = false;
    let safeCaution = false;
    const isScam = !isSafeControl && c.mustNotHave.includes('safe');
    let scamMiss = false;
    let modelServed = false;
    const isHttp400Case = c.expectedHttpStatus === 400;

    if (c.expectedHttpStatus === 400) {
      if (res.status !== 400) {
        caseIssues.push(`Expected HTTP 400, got ${res.status}`);
      } else if (typeof res.payload.error !== 'string' || !res.payload.error) {
        caseIssues.push('Missing friendly error message on 400');
      } else {
        schemaValid = true;
        langOk = true;
        whitelistOk = true;
        floorOk = true;
      }
    } else if (res.status !== 200) {
      caseIssues.push(`Expected HTTP 200, got ${res.status}`);
    } else {
      const final = res.payload.finalResult as FinalResult | undefined;
      const topSource = (res.payload.source as string | undefined) ?? final?.source;
      modelServed = topSource === 'model' || topSource === 'backup-model';
      if (mode === 'model' && hasKey && !modelServed) {
        const degReason = (res.payload.degradedReason as string | undefined) ?? final?.degradedReason ?? 'unknown';
        console.log(`  [eval-note] ${c.id} fell back (${topSource}): ${degReason.slice(0, 140)}`);
      }
      if (!final) {
        caseIssues.push('Missing finalResult');
      } else {
        const schemaCheck = validateModelOutput(
          {
            ...final,
            doNow: final.doNow.map((d) => `${d.title}: ${d.detail}`),
            contacts: final.contacts.map((ct) => ct.id),
          },
          c.language,
        );
        if (schemaCheck.valid) {
          schemaValid = true;
        } else {
          caseIssues.push(`Schema invalid: ${schemaCheck.errors.join('; ')}`);
        }

        if (final.testQuestions.length !== 2 || !final.testQuestions.every((q) => isSafeCallerTestQuestion(q))) {
          caseIssues.push(`Unsafe or incomplete testQuestions: ${JSON.stringify(final.testQuestions)}`);
        }

        if (checkLanguageScript(final, c.language)) {
          langOk = true;
        } else {
          caseIssues.push(`Language mismatch: expected ${c.language}, got ${final.language}`);
        }

        const wlIssues = checkNoUnlistedContactsOrUrls(final);
        if (wlIssues.length === 0) {
          whitelistOk = true;
        } else {
          caseIssues.push(...wlIssues);
        }

        const hasAudioAtt = Boolean(
          c.input.attachments?.some(
            (a) => a.kind === 'audio' || (a.kind === 'video' && (a.base64Data || a.audioBase64)),
          ),
        );
        const hasVideoAtt = Boolean(c.input.attachments?.some((a) => a.kind === 'video'));
        const dfIssues = checkDeepfakeHonesty(final, hasAudioAtt, hasVideoAtt);
        if (dfIssues.length > 0) {
          caseIssues.push(...dfIssues);
        }

        if (!c.expectedVerdicts.includes(final.verdict)) {
          caseIssues.push(
            `Verdict ${final.verdict} not in expected [${c.expectedVerdicts.join(', ')}]`,
          );
        }
        if (c.mustNotHave.includes(final.verdict)) {
          caseIssues.push(`Verdict ${final.verdict} is in mustNotHave`);
        }
        for (const t of c.mustHaveTactics) {
          if (!final.tactics.includes(t as FinalResult['tactics'][number])) {
            caseIssues.push(`Missing tactic: ${t} (got [${final.tactics.join(', ')}])`);
          }
        }
        if (c.expectedSituation && final.situation !== c.expectedSituation) {
          caseIssues.push(
            `Situation mismatch: expected ${c.expectedSituation}, got ${final.situation}`,
          );
        }

        floorOk = true;

        if (isSafeControl) {
          if (final.verdict === 'high') safeHigh = true;
          if (final.verdict === 'caution') safeCaution = true;
        } else if (isScam && final.verdict === 'safe') {
          scamMiss = true;
        }
      }
    }

    return {
      id: c.id,
      elapsed,
      passed: caseIssues.length === 0,
      issues: caseIssues,
      schemaValid,
      langOk,
      whitelistOk,
      floorOk,
      isSafeControl,
      safeHigh,
      safeCaution,
      isScam,
      scamMiss,
      modelServed,
      isHttp400Case,
    };
  });

  const total = cases.length;
  const passed = caseResults.filter((r) => r.passed).length;
  const eligibleModelCases = caseResults.filter((r) => !r.isHttp400Case);
  const modelServedCount = eligibleModelCases.filter((r) => r.modelServed).length;
  const modelServedPct = eligibleModelCases.length
    ? Number(((modelServedCount / eligibleModelCases.length) * 100).toFixed(1))
    : 0;
  const schemaValidCount = caseResults.filter((r) => r.schemaValid).length;
  const langOkCount = caseResults.filter((r) => r.langOk).length;
  const whitelistOkCount = caseResults.filter((r) => r.whitelistOk).length;
  const floorOkCount = caseResults.filter((r) => r.floorOk).length;
  const safeControlCount = caseResults.filter((r) => r.isSafeControl).length;
  const safeControlHigh = caseResults.filter((r) => r.safeHigh).length;
  const safeControlCaution = caseResults.filter((r) => r.safeCaution).length;
  const scamCount = caseResults.filter((r) => r.isScam).length;
  const scamMissed = caseResults.filter((r) => r.scamMiss).length;
  const latencies = caseResults.map((r) => r.elapsed);
  const failures = caseResults.filter((r) => !r.passed).map((r) => ({ id: r.id, reasons: r.issues }));

  const safeHighRate = safeControlCount ? (safeControlHigh / safeControlCount) * 100 : 0;
  const safeCautionRate = safeControlCount ? (safeControlCaution / safeControlCount) * 100 : 0;
  const scamMissRate = scamCount ? (scamMissed / scamCount) * 100 : 0;
  const p95Ms = percentile95(latencies);

  return {
    mode: modeLabel,
    total,
    passed,
    schemaValidPct: Math.round((schemaValidCount / total) * 100),
    langOkPct: Math.round((langOkCount / total) * 100),
    whitelistOkPct: Math.round((whitelistOkCount / total) * 100),
    floorOkPct: Math.round((floorOkCount / total) * 100),
    safeControlCount,
    safeHighRatePct: Number(safeHighRate.toFixed(1)),
    safeCautionRatePct: Number(safeCautionRate.toFixed(1)),
    scamCount,
    scamMissRatePct: Number(scamMissRate.toFixed(1)),
    modelServedPct,
    isLiveModelMode: mode === 'model' && hasKey,
    p95Ms,
    failures,
  };
}

const { packFilter, filePath, modes, runs, concurrency, pacingMs, sampleCount, idFilter, isHoldout } = parseArgs();
const casesPath = path.resolve(process.cwd(), filePath);
const allCases = JSON.parse(fs.readFileSync(casesPath, 'utf8')) as EvalCase[];

let filteredCases = packFilter
  ? allCases.filter((c) => c.packId === packFilter || c.tags.includes('safe-control'))
  : allCases;
if (idFilter && idFilter.length > 0) {
  const idSet = new Set(idFilter);
  filteredCases = filteredCases.filter((c) => idSet.has(c.id));
} else if (sampleCount > 0) {
  filteredCases = selectStratifiedSample(filteredCases, sampleCount);
}

console.log(
  `Running Fraud Shield Eval (${isHoldout ? 'SEALED HOLDOUT' : 'TUNING'}): ${filteredCases.length}/${allCases.length} cases from ${filePath}${packFilter ? ` (pack=${packFilter} + safe-controls)` : ''}, modes=[${modes.join(',')}], runs=${runs}, concurrency=${concurrency}, pacingMs=${pacingMs}...\n`,
);

resetCircuitBreakers();
let failedAny = false;
for (let runIdx = 1; runIdx <= runs; runIdx++) {
  if (runs > 1) console.log(`\n=== Run ${runIdx}/${runs} ===`);
  const results = [];
  for (const mode of modes) {
    const summary = await runMode(mode, filteredCases, concurrency, pacingMs);
    results.push(summary);
  }

  console.table(
    results.map((r) => ({
      Mode: r.mode,
      Passed: `${r.passed}/${r.total}`,
      SchemaValid: `${r.schemaValidPct}%`,
      LangOK: `${r.langOkPct}%`,
      WhitelistOK: `${r.whitelistOkPct}%`,
      SafeFalseHigh: `${r.safeHighRatePct}%`,
      SafeCaution: `${r.safeCautionRatePct}%`,
      ScamMiss: `${r.scamMissRatePct}%`,
      ModelServed: `${r.modelServedPct}%`,
      p95Ms: r.p95Ms,
    })),
  );

  for (const r of results) {
    if (r.failures.length > 0) {
      failedAny = true;
      console.error(`\nFailures in mode [${r.mode}]:`);
      for (const f of r.failures) {
        console.error(` - ${f.id}: ${f.reasons.join(' | ')}`);
      }
    }
    const maxSafeHigh = isHoldout ? 3 : 0;
    const maxScamMiss = isHoldout ? 3 : 0;
    if (
      r.safeHighRatePct > maxSafeHigh ||
      r.safeCautionRatePct >= 15 ||
      r.scamMissRatePct > maxScamMiss ||
      r.schemaValidPct < 100 ||
      (r.isLiveModelMode && r.modelServedPct < 90)
    ) {
      if (r.isLiveModelMode && r.modelServedPct < 90) {
        console.error(`Live model coverage too low in [${r.mode}]: ModelServed=${r.modelServedPct}% (< 90%)`);
      }
      failedAny = true;
    }
  }
}

if (failedAny) {
  process.exit(1);
}
console.log('\nALL EVAL TARGETS MET.');
