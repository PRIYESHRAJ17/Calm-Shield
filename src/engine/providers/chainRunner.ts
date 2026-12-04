import { validateModelOutput } from '../validate.ts';
import type {
  ConstraintFlags,
  Evidence,
  Pack,
  ProviderConfig,
  SignalReport,
} from '../types.ts';
import { runRulesEngine } from './rulesProvider.ts';
import type { AnalysisProvider, ChainOutcome } from './types.ts';

function sleepWithJitter(baseMs: number): Promise<void> {
  const jitter = Math.floor(Math.random() * 180);
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

export async function runProviderChain(opts: {
  provider: AnalysisProvider;
  config: ProviderConfig;
  evidence: Evidence;
  signals: SignalReport;
  pack: Pack;
  psContext?: string;
  constraints?: ConstraintFlags;
  skipSleep?: boolean;
}): Promise<ChainOutcome> {
  const { provider, config, evidence, signals, pack, psContext, constraints, skipSleep } = opts;

  if (config.forceRules || constraints?.mustWorkOffline) {
    return {
      modelResult: runRulesEngine({ evidence, signals, pack }),
      source: 'rules',
      modelUsed: 'deterministic-rules-v1',
      degraded: false,
      degradedReason: config.forceRules
        ? 'Forced rules mode enabled'
        : 'Offline-only constraint enabled',
    };
  }

  const failureReasons: string[] = [];

  for (let idx = 0; idx < config.modelChain.length; idx++) {
    const model = config.modelChain[idx];
    const isPrimary = idx === 0;
    let attemptsLeft = 1 + config.maxRetriesPerModel;
    let repairUsed = false;
    let repairPrompt: string | undefined;

    while (attemptsLeft > 0) {
      attemptsLeft -= 1;
      const resp = await provider.generate({
        model,
        evidence,
        signals,
        pack,
        thinkingLevel: config.thinkingLevel,
        timeoutMs: config.perCallTimeoutMs,
        psContext,
        constraints,
        repairPrompt,
      });

      if (resp.errorType === 'no_key') {
        return {
          modelResult: runRulesEngine({ evidence, signals, pack }),
          source: 'rules',
          modelUsed: 'preview-rules-v1 (GEMINI_API_KEY missing)',
          degraded: true,
          degradedReason: 'GEMINI_API_KEY not configured; running deterministic preview rules.',
        };
      }

      if (resp.ok) {
        const validation = validateModelOutput(resp.raw, evidence.language);
        if (validation.valid && validation.sanitized) {
          return {
            modelResult: validation.sanitized,
            source: isPrimary ? 'model' : 'backup-model',
            modelUsed: resp.modelUsed || model,
            degraded: !isPrimary,
            degradedReason: isPrimary
              ? undefined
              : `Primary model unavailable (${failureReasons.join('; ')}); served by ${model}.`,
          };
        }

        // Schema validation failed -> allow at most 1 repair retry on this model
        if (!repairUsed && config.maxRepairRetries > 0) {
          repairUsed = true;
          attemptsLeft += 1;
          repairPrompt = `Your previous JSON failed schema validation: ${validation.errors.join(
            ' ',
          )}. Return STRICT JSON with all required fields: situation, verdict, riskScore, confidence, headline, summary, calmInstruction, reasons (2-4), tactics, observations, deepfakeAssessment, testQuestions (exact 2), doNow (exact 3), dont, contacts, familyShareText, missingInfo, language.`;
          continue;
        }

        failureReasons.push(`${model}: schema validation failed (${validation.errors[0]})`);
        break;
      }

      // JSON parse failed -> allow 1 repair retry
      if (resp.errorType === 'schema' && !repairUsed && config.maxRepairRetries > 0) {
        repairUsed = true;
        attemptsLeft += 1;
        repairPrompt =
          'Your previous reply was not valid JSON. Output ONLY a single valid JSON object matching the schema with no markdown fences.';
        continue;
      }

      // Retryable error (429 / 5xx / timeout) -> 1 backoff retry on same model
      if (resp.retryable && attemptsLeft > 0) {
        if (!skipSleep) {
          await sleepWithJitter(250);
        }
        continue;
      }

      failureReasons.push(`${model}: ${resp.errorType || 'error'} (${resp.errorMessage || 'failed'})`);
      break;
    }
  }

  // Every model failed -> graceful fallback to deterministic rules engine
  return {
    modelResult: runRulesEngine({ evidence, signals, pack }),
    source: 'rules',
    modelUsed: 'fallback-rules-v1',
    degraded: true,
    degradedReason:
      failureReasons.length > 0
        ? `All models unavailable (${failureReasons.join(' | ')}); fell back to deterministic rules.`
        : 'Fallback rules activated.',
  };
}
