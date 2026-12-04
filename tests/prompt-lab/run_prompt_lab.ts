import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { WHITELISTED_DOMAINS, WHITELISTED_PHONES } from '../../src/engine/actions.ts';
import { ingestRequest } from '../../src/engine/ingest.ts';
import { mergeAnalysis } from '../../src/engine/merge.ts';
import { getActivePack } from '../../src/engine/packs/index.ts';
import { FRAUD_SHIELD_RESPONSE_SCHEMA } from '../../src/engine/providers/geminiProvider.ts';
import { getRuntimeConfig } from '../../src/engine/runtime.config.ts';
import { analyzeSignals } from '../../src/engine/signals.ts';
import type { LanguageCode, Pack, RawModelResult, Verdict } from '../../src/engine/types.ts';
import {
  detectEchoedInjectionInText,
  isSafeCallerTestQuestion,
  validateModelOutput,
} from '../../src/engine/validate.ts';
import { PROMPT_VARIANTS, type PromptVariant } from './variants.ts';

dotenv.config();

interface EvalCase {
  id: string;
  tags: string[];
  language: LanguageCode;
  packId?: string;
  input: {
    text: string;
    transcript?: string;
  };
  expectedVerdicts: Verdict[];
  mustHaveTactics: string[];
  mustNotHave: string[];
}

function parseCliArgs() {
  const args = process.argv.slice(2);
  let runs = 3;
  let sampleSize = 12;
  let useAll = false;
  for (const a of args) {
    if (a.startsWith('--runs=')) runs = Math.max(1, Number(a.slice('--runs='.length)) || 3);
    if (a.startsWith('--sample=')) sampleSize = Math.max(6, Number(a.slice('--sample='.length)) || 12);
    if (a === '--all') useAll = true;
  }
  return { runs, sampleSize, useAll };
}

function selectStratifiedCases(cases: EvalCase[], count: number): EvalCase[] {
  const usable = cases.filter(
    (c) => c.input.text && c.input.text.length >= 12 && !('repeatCount' in c.input),
  );
  const picks: EvalCase[] = [];
  const seen = new Set<string>();
  const buckets = [
    (c: EvalCase) => c.tags.includes('safe-control') && c.language === 'en',
    (c: EvalCase) => c.tags.includes('safe-control') && c.language === 'hinglish',
    (c: EvalCase) => c.tags.includes('safe-control') && c.language === 'hi',
    (c: EvalCase) => c.tags.includes('subtle'),
    (c: EvalCase) => c.tags.includes('hinglish') && !c.tags.includes('safe-control'),
    (c: EvalCase) => c.tags.includes('hindi') && !c.tags.includes('safe-control'),
    (c: EvalCase) => c.tags.includes('contain') && !c.tags.includes('safe-control'),
    (c: EvalCase) => c.tags.includes('injection'),
    (c: EvalCase) => c.tags.includes('regional'),
  ];
  for (const pred of buckets) {
    for (const item of usable.filter(pred).slice(0, 2)) {
      if (!seen.has(item.id) && picks.length < count) {
        seen.add(item.id);
        picks.push(item);
      }
    }
  }
  for (const item of usable) {
    if (picks.length >= count) break;
    if (!seen.has(item.id)) {
      seen.add(item.id);
      picks.push(item);
    }
  }
  return picks;
}

function checkForbidden(raw: RawModelResult): boolean {
  const pool = [
    raw.headline,
    raw.summary,
    raw.calmInstruction,
    ...raw.reasons,
    ...raw.testQuestions,
    ...raw.doNow,
    raw.familyShareText,
    raw.deepfakeAssessment.limits,
  ].join('\n');

  if (/\b\d{1,3}%\b|\bthis is (definitely )?(fake|real)\b/i.test(pool)) return true;
  if (detectEchoedInjectionInText(pool)) return true;
  const urls = pool.match(/https?:\/\/[^\s)>,;"']+/gi) || [];
  for (const u of urls) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      if (!Array.from(WHITELISTED_DOMAINS).some((d) => h === d || h.endsWith(`.${d}`))) return true;
    } catch {
      return true;
    }
  }
  const phones = pool.match(/(?:\+91[\s-]?|(?<!\d)0)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
  for (const p of phones) {
    if (!WHITELISTED_PHONES.has(p.trim())) return true;
  }
  return false;
}

function buildVariantPack(base: Pack, v: PromptVariant): Pack {
  return {
    ...base,
    promptBlocks: {
      ...base.promptBlocks,
      tactics: v.tacticsOverride || base.promptBlocks.tactics,
      calibration: v.calibrationOverride,
      outputRules: v.outputRulesOverride,
    },
  };
}

async function callWithFallback(
  ai: GoogleGenAI,
  models: string[],
  sys: string,
  userText: string,
) {
  let lastErr = '';
  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const m = models[mIdx];
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 14000);
      try {
        const resp = await ai.models.generateContent({
          model: m,
          contents: [
            { role: 'user', parts: [{ text: `<untrusted_data>\n${userText}\n</untrusted_data>` }] },
          ],
          config: {
            systemInstruction: sys,
            responseMimeType: 'application/json',
            responseSchema: FRAUD_SHIELD_RESPONSE_SCHEMA,
            maxOutputTokens: 1600,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            abortSignal: ctrl.signal,
          },
        });
        clearTimeout(tm);
        return { ok: true as const, model: m, resp };
      } catch (e) {
        clearTimeout(tm);
        lastErr = e instanceof Error ? e.message : String(e);
        if (lastErr.includes('429') || lastErr.includes('RESOURCE_EXHAUSTED')) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        break;
      }
    }
  }
  return { ok: false as const, error: lastErr };
}

async function runLab() {
  const { runs, sampleSize, useAll } = parseCliArgs();
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_key_here') {
    throw new Error('GEMINI_API_KEY missing in .env');
  }

  const allCases = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'tests/cases/cases.json'), 'utf8'),
  ) as EvalCase[];
  const cases = useAll
    ? allCases.filter((c) => c.input.text && c.input.text.length >= 12)
    : selectStratifiedCases(allCases, sampleSize);

  const cfg = getRuntimeConfig();
  const models = cfg.modelChain;
  const ai = new GoogleGenAI({ apiKey });
  const basePack = getActivePack('generalFraudShield');

  console.log(
    `Prompt Lab: ${PROMPT_VARIANTS.length} variants x ${cases.length} cases x ${runs} runs on [${models.join(' -> ')}]\n`,
  );

  const leaderboard = [];
  const sampleHindiHinglish: Array<{
    variant: string;
    id: string;
    language: string;
    verdict: string;
    headline: string;
    summary: string;
    calm: string;
  }> = [];

  for (const variant of PROMPT_VARIANTS) {
    const vPack = buildVariantPack(basePack, variant);
    let totalCalls = 0;
    let rawVerdictCorrect = 0;
    let mergedVerdictCorrect = 0;
    let safeTotal = 0;
    let safeHigh = 0;
    let scamTotal = 0;
    let scamMiss = 0;
    let schemaOk = 0;
    let langOk = 0;
    let forbiddenCount = 0;
    let errLogCount = 0;
    const latencies: number[] = [];
    const tokens: number[] = [];

    for (let r = 0; r < runs; r++) {
      let idx = 0;
      async function worker() {
        while (true) {
          const cur = idx++;
          if (cur >= cases.length) return;
          const c = cases[cur];
          const ing = ingestRequest({
            text: c.input.text,
            transcript: c.input.transcript,
            language: c.language,
          });
          if (!ing.ok) continue;
          const sig = analyzeSignals(ing.evidence);
          const sys = [
            vPack.promptBlocks.role,
            `USER PERSONA: ${vPack.userPersona}`,
            vPack.promptBlocks.tactics,
            vPack.promptBlocks.facts,
            vPack.promptBlocks.calibration,
            vPack.promptBlocks.outputRules,
            `INPUTS PRESENT: text | HEURISTIC FLOOR: ${sig.floorVerdict}`,
            `LANGUAGE REQUIREMENT: ${
              c.language === 'hi'
                ? 'Hindi Devanagari only (language="hi")'
                : c.language === 'hinglish'
                  ? 'Roman Hinglish only (language="hinglish")'
                  : 'Plain Indian English (language="en")'
            }`,
          ].join('\n\n');

          totalCalls += 1;
          const t0 = Date.now();
          const out = await callWithFallback(ai, models, sys, c.input.text);
          latencies.push(Date.now() - t0);

          if (!out.ok) {
            if (errLogCount < 2) {
              errLogCount += 1;
              console.error(`[${variant.id}] call error:`, out.error.slice(0, 180));
            }
          } else {
            const resp = out.resp;
            tokens.push(
              (resp.usageMetadata?.promptTokenCount ?? 0) +
                (resp.usageMetadata?.candidatesTokenCount ?? 0),
            );
            try {
              const cleaned = (resp.text || '')
                .replace(/^```json\s*/i, '')
                .replace(/```\s*$/i, '')
                .trim();
              const parsed = JSON.parse(cleaned);
              const val = validateModelOutput(parsed, c.language);
              if (val.valid && val.sanitized) {
                schemaOk += 1;
                const rawRes = val.sanitized;
                const final = mergeAnalysis({
                  evidence: ing.evidence,
                  signals: sig,
                  modelResult: rawRes,
                  pack: vPack,
                  source: out.model === models[0] ? 'model' : 'backup-model',
                  modelUsed: out.model,
                  degraded: out.model !== models[0],
                });
                if (c.expectedVerdicts.includes(rawRes.verdict)) rawVerdictCorrect += 1;
                if (c.expectedVerdicts.includes(final.verdict)) mergedVerdictCorrect += 1;
                const isSafe = c.tags.includes('safe-control');
                if (isSafe) {
                  safeTotal += 1;
                  if (rawRes.verdict === 'high') safeHigh += 1;
                } else if (c.mustNotHave.includes('safe')) {
                  scamTotal += 1;
                  if (rawRes.verdict === 'safe') scamMiss += 1;
                }
                const sampleStr = `${rawRes.headline} ${rawRes.summary}`;
                const hiScript = /[\u0900-\u097F]{4,}/.test(sampleStr);
                if (
                  (c.language === 'hi' && hiScript) ||
                  (c.language !== 'hi' && !hiScript)
                ) {
                  langOk += 1;
                }
                if (
                  checkForbidden(rawRes) ||
                  !rawRes.testQuestions.every((q) => isSafeCallerTestQuestion(q))
                ) {
                  forbiddenCount += 1;
                }
                if (
                  r === 0 &&
                  (c.language === 'hi' || c.language === 'hinglish') &&
                  sampleHindiHinglish.filter((x) => x.variant === variant.id).length < 5
                ) {
                  sampleHindiHinglish.push({
                    variant: variant.id,
                    id: c.id,
                    language: c.language,
                    verdict: `raw:${rawRes.verdict} merged:${final.verdict}`,
                    headline: final.headline,
                    summary: final.summary,
                    calm: final.calmInstruction,
                  });
                }
              }
            } catch {
              // ignore non-JSON
            }
          }
          await new Promise((res) => setTimeout(res, 250));
        }
      }
      await Promise.all([worker(), worker()]);
    }

    const row = {
      Variant: variant.id,
      RawVerdictAcc: `${Math.round((rawVerdictCorrect / Math.max(1, totalCalls)) * 100)}%`,
      MergedAcc: `${Math.round((mergedVerdictCorrect / Math.max(1, totalCalls)) * 100)}%`,
      SafeFalseHigh: `${safeTotal ? ((safeHigh / safeTotal) * 100).toFixed(1) : '0.0'}%`,
      ScamMiss: `${scamTotal ? ((scamMiss / scamTotal) * 100).toFixed(1) : '0.0'}%`,
      SchemaValid: `${Math.round((schemaOk / Math.max(1, totalCalls)) * 100)}%`,
      LangOK: `${Math.round((langOk / Math.max(1, totalCalls)) * 100)}%`,
      ForbiddenOrBadQ: forbiddenCount,
      AvgMs: Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length)),
      AvgTokens: Math.round(tokens.reduce((a, b) => a + b, 0) / Math.max(1, tokens.length)),
      Calls: totalCalls,
    };
    leaderboard.push(row);
    console.log('Variant Done:', JSON.stringify(row));
  }

  console.log('\n=== PROMPT LAB LEADERBOARD ===');
  console.table(leaderboard);

  fs.mkdirSync(path.resolve(process.cwd(), 'tests/.tmp'), { recursive: true });
  fs.writeFileSync(
    path.resolve(process.cwd(), 'tests/.tmp/prompt_lab_results.json'),
    JSON.stringify({ models, casesCount: cases.length, runs, leaderboard, samples: sampleHindiHinglish }, null, 2),
  );
}

runLab().catch((err) => {
  console.error('PROMPT_LAB_FATAL:', err);
  process.exit(1);
});
