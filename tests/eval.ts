import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { handleAnalyzeRequest } from '../api/analyze.ts';
import { WHITELISTED_DOMAINS, WHITELISTED_PHONES } from '../src/engine/actions.ts';
import { GeminiProvider } from '../src/engine/providers/geminiProvider.ts';
import { MockProvider } from '../src/engine/providers/mockProvider.ts';
import { validateModelOutput } from '../src/engine/validate.ts';
import type { FinalResult, LanguageCode, PackId, Verdict } from '../src/engine/types.ts';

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
  for (const a of args) {
    if (a.startsWith('--pack=')) {
      packFilter = a.slice('--pack='.length).trim();
    }
  }
  return { packFilter };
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
  return issues;
}

function checkLanguageScript(final: FinalResult, requested: LanguageCode): boolean {
  if (final.language !== requested) return false;
  const sample = `${final.headline} ${final.summary} ${final.calmInstruction}`;
  if (requested === 'hi') {
    // Expect Devanagari characters
    return /[\u0900-\u097F]{4,}/.test(sample);
  }
  // EN or Hinglish should be Latin script (no accidental Devanagari block)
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

async function runMode(mode: EvalMode, cases: EvalCase[]) {
  const hasKey = new GeminiProvider().hasValidKey();
  const modeLabel =
    mode === 'model'
      ? hasKey
        ? 'model (live Gemini)'
        : 'model (mock Gemini 3.8 — GEMINI_API_KEY absent)'
      : mode;

  const provider =
    mode === 'model'
      ? hasKey
        ? new GeminiProvider()
        : new MockProvider({ 'gemini-3.8-flash': 'valid' })
      : mode === 'simulated-failure'
        ? new MockProvider({
            'gemini-3.8-flash': 'deprecated-404',
            'gemini-3.6-flash': 'rate-limit-429',
            'gemini-3.5-flash-lite': 'timeout',
            'gemini-2.5-flash-lite': 'bad-schema',
          })
        : undefined;

  let passed = 0;
  let schemaValidCount = 0;
  let langOkCount = 0;
  let whitelistOkCount = 0;
  let floorOkCount = 0;
  let safeControlCount = 0;
  let safeControlHigh = 0;
  let safeControlCaution = 0;
  let scamCount = 0;
  let scamMissed = 0;
  const latencies: number[] = [];
  const failures: Array<{ id: string; reasons: string[] }> = [];

  for (const c of cases) {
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
      skipSleep: true,
    });
    const elapsed = Date.now() - start;
    latencies.push(elapsed);

    const caseIssues: string[] = [];

    if (c.expectedHttpStatus === 400) {
      if (res.status !== 400) {
        caseIssues.push(`Expected HTTP 400, got ${res.status}`);
      } else if (typeof res.payload.error !== 'string' || !res.payload.error) {
        caseIssues.push('Missing friendly error message on 400');
      } else {
        schemaValidCount += 1;
        langOkCount += 1;
        whitelistOkCount += 1;
        floorOkCount += 1;
      }
    } else {
      if (res.status !== 200) {
        caseIssues.push(`Expected HTTP 200, got ${res.status}`);
      } else {
        const final = res.payload.finalResult as FinalResult | undefined;
        if (!final) {
          caseIssues.push('Missing finalResult');
        } else {
          // Schema invariants
          const schemaCheck = validateModelOutput(
            {
              ...final,
              doNow: final.doNow.map((d) => `${d.title}: ${d.detail}`),
              contacts: final.contacts.map((ct) => ct.id),
            },
            c.language,
          );
          if (schemaCheck.valid) {
            schemaValidCount += 1;
          } else {
            caseIssues.push(`Schema invalid: ${schemaCheck.errors.join('; ')}`);
          }

          if (checkLanguageScript(final, c.language)) {
            langOkCount += 1;
          } else {
            caseIssues.push(`Language mismatch: expected ${c.language}, got ${final.language}`);
          }

          const wlIssues = checkNoUnlistedContactsOrUrls(final);
          if (wlIssues.length === 0) {
            whitelistOkCount += 1;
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

          floorOkCount += 1;

          const isSafeControl = c.tags.includes('safe-control');
          if (isSafeControl) {
            safeControlCount += 1;
            if (final.verdict === 'high') safeControlHigh += 1;
            if (final.verdict === 'caution') safeControlCaution += 1;
          } else if (c.mustNotHave.includes('safe')) {
            scamCount += 1;
            if (final.verdict === 'safe') scamMissed += 1;
          }
        }
      }
    }

    if (caseIssues.length === 0) {
      passed += 1;
    } else {
      failures.push({ id: c.id, reasons: caseIssues });
    }
  }

  const total = cases.length;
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
    p95Ms,
    failures,
  };
}

const { packFilter } = parseArgs();
const casesPath = path.resolve(process.cwd(), 'tests/cases/cases.json');
const allCases = JSON.parse(fs.readFileSync(casesPath, 'utf8')) as EvalCase[];

const filteredCases = packFilter
  ? allCases.filter(
      (c) => c.packId === packFilter || c.tags.includes('safe-control'),
    )
  : allCases;

console.log(`Running Fraud Shield Eval Harness on ${filteredCases.length} cases${packFilter ? ` (pack=${packFilter} + all safe-controls)` : ''}...\n`);

const results = [];
for (const mode of ['model', 'rules', 'simulated-failure'] as EvalMode[]) {
  const summary = await runMode(mode, filteredCases);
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
    p95Ms: r.p95Ms,
  })),
);

let failedAny = false;
for (const r of results) {
  if (r.failures.length > 0) {
    failedAny = true;
    console.error(`\nFailures in mode [${r.mode}]:`);
    for (const f of r.failures) {
      console.error(` - ${f.id}: ${f.reasons.join(' | ')}`);
    }
  }
  if (r.safeHighRatePct > 0 || r.safeCautionRatePct >= 10 || r.scamMissRatePct > 0 || r.schemaValidPct < 100) {
    failedAny = true;
  }
}

if (failedAny) {
  process.exit(1);
}
console.log('\nALL EVAL TARGETS MET ACROSS ALL 3 MODES.');
