import { SITUATION_QUESTION_BANK } from '../actions.ts';
import { createGlobalDeadline } from '../runtime.config.ts';
import { validateModelOutput } from '../validate.ts';
import type {
  ConstraintFlags,
  Evidence,
  GlobalDeadline,
  Pack,
  ProviderConfig,
  SignalReport,
} from '../types.ts';
import { canAttemptModel, recordModelFailure, recordModelSuccess } from './circuitBreaker.ts';
import { runRulesEngine } from './rulesProvider.ts';
import type { AnalysisProvider, ChainOutcome } from './types.ts';

function sleepWithJitter(baseMs: number, deadline?: GlobalDeadline): Promise<void> {
  const jitter = Math.floor(Math.random() * 180);
  const wait = deadline ? Math.min(baseMs + jitter, Math.max(0, deadline.remainingMs() - 1200)) : baseMs + jitter;
  if (wait <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, wait));
}

export async function runProviderChain(opts: {
  provider: AnalysisProvider;
  config: ProviderConfig;
  evidence: Evidence;
  signals: SignalReport;
  pack: Pack;
  deadline?: GlobalDeadline;
  psContext?: string;
  constraints?: ConstraintFlags;
  skipSleep?: boolean;
  useCircuitBreaker?: boolean;
}): Promise<ChainOutcome> {
  const {
    provider,
    config,
    evidence,
    signals,
    pack,
    psContext,
    constraints,
    skipSleep,
  } = opts;
  const deadline = opts.deadline ?? createGlobalDeadline(config.globalDeadlineMs ?? 22000);
  const useBreaker = opts.useCircuitBreaker ?? provider.id !== 'mock-provider';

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
    if (deadline.remainingMs() < 1200) {
      failureReasons.push('global deadline budget exhausted');
      break;
    }

    const model = config.modelChain[idx];
    if (useBreaker) {
      const gate = canAttemptModel(model);
      if (!gate.allowed) {
        failureReasons.push(`${model}: circuit-open (cooldown)`);
        continue;
      }
    }

    const isPrimary = idx === 0;
    let attemptsLeft = 1 + config.maxRetriesPerModel;
    let repairUsed = false;
    let repairPrompt: string | undefined;
    let modelEvidence = evidence;
    let textOnlyRetryUsed = false;

    while (attemptsLeft > 0) {
      if (deadline.remainingMs() < 1200) {
        failureReasons.push(`${model}: skipped due to global deadline`);
        break;
      }

      attemptsLeft -= 1;
      const resp = await provider.generate({
        model,
        evidence: modelEvidence,
        signals,
        pack,
        thinkingLevel: config.thinkingLevel,
        timeoutMs: Math.min(config.perCallTimeoutMs, deadline.remainingMs()),
        deadline,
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
        const fallbackQuestions =
          pack.id === 'generalFraudShield'
            ? SITUATION_QUESTION_BANK[signals.detectedSituation][evidence.language]
            : pack.questionStrategy[evidence.language];
        const hasMedia = Boolean(
          evidence.hasAudio ||
            evidence.hasImage ||
            evidence.hasVideoFrames ||
            evidence.hasInlineVideoWithAudio,
        );
        const validation = validateModelOutput(resp.raw, evidence.language, {
          fallbackTestQuestions: fallbackQuestions,
          hasMedia,
        });
        if (validation.valid && validation.sanitized) {
          if (useBreaker) recordModelSuccess(model);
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
        if (!repairUsed && config.maxRepairRetries > 0 && deadline.remainingMs() >= 2500) {
          repairUsed = true;
          attemptsLeft += 1;
          repairPrompt = `Your previous JSON failed schema validation: ${validation.errors.join(
            ' ',
          )}. Return STRICT JSON with all required fields: situation, verdict, riskScore, confidence, headline, summary, calmInstruction, reasons (2-4), tactics, observations, deepfakeAssessment, testQuestions (exact 2), doNow (exact 3), dont, contacts, familyShareText, missingInfo, language.`;
          continue;
        }

        if (useBreaker) recordModelFailure(model);
        failureReasons.push(`${model}: schema validation failed (${validation.errors[0]})`);
        break;
      }

      // Safety block -> do not retry same model; fall through to backup or rules
      if (resp.errorType === 'safety') {
        failureReasons.push(`${model}: safety/recitation filter (${resp.finishReason || 'blocked'})`);
        break;
      }

      // Invalid API key / 401 / 403 -> fall back immediately to rules
      if (resp.errorType === 'auth') {
        if (useBreaker) recordModelFailure(model, { hardOpen: true });
        failureReasons.push(`${model}: auth error (${resp.errorMessage || '401/403'})`);
        return {
          modelResult: runRulesEngine({ evidence, signals, pack }),
          source: 'rules',
          modelUsed: 'fallback-rules-v1 (auth)',
          degraded: true,
          degradedReason: `API authentication error; fell back to deterministic rules (${failureReasons.join(' | ')}).`,
        };
      }

      // JSON parse failed (only if non-empty) -> allow 1 repair retry
      if (resp.errorType === 'schema' && resp.rawText && !repairUsed && config.maxRepairRetries > 0 && deadline.remainingMs() >= 2500) {
        repairUsed = true;
        attemptsLeft += 1;
        repairPrompt =
          'Your previous reply was not valid JSON. Output ONLY a single valid JSON object matching the schema with no markdown fences.';
        continue;
      }

      // Bad client media (400 INVALID_ARGUMENT) -> NEVER poison the circuit breaker.
      // Retry ONCE with text/transcript only if available, otherwise fall back gracefully to rules.
      if (resp.errorType === 'bad_input') {
        if (
          !textOnlyRetryUsed &&
          modelEvidence.attachments.length > 0 &&
          Boolean(modelEvidence.rawText.trim() || modelEvidence.browserTranscript?.trim()) &&
          deadline.remainingMs() >= 2500
        ) {
          textOnlyRetryUsed = true;
          modelEvidence = {
            ...modelEvidence,
            attachments: [],
            hasAudio: false,
            hasImage: false,
            hasVideoFrames: false,
            hasInlineVideoWithAudio: false,
            notices: Array.from(
              new Set([
                ...modelEvidence.notices,
                'Attached media could not be decoded by the model; analyzed your text/transcript instead.',
              ]),
            ),
          };
          attemptsLeft += 1;
          continue;
        }
        failureReasons.push(`${model}: bad_input (${resp.errorMessage || '400 INVALID_ARGUMENT'})`);
        break;
      }

      // Daily RPD quota exhausted -> open circuit immediately for 5 minutes and fail over cleanly to backup model
      if (resp.dailyQuotaExhausted) {
        if (useBreaker) {
          recordModelFailure(model, { hardOpen: true, cooldownMs: 300_000 });
        }
        failureReasons.push(`${model}: daily RPD quota exhausted (${resp.errorMessage || '429'})`);
        break;
      }

      // Retryable error (429 / 5xx / timeout) -> jittered backoff retry on same model if deadline allows
      if (resp.retryable && attemptsLeft > 0 && deadline.remainingMs() >= 3000) {
        if (!skipSleep) {
          await sleepWithJitter(resp.errorType === '5xx' ? 550 : 350, deadline);
        }
        continue;
      }

      if (useBreaker) {
        recordModelFailure(model, { hardOpen: resp.errorType === '404' });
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
