import { buildActionPlan, buildReportDraft } from './actions.ts';
import { runRulesEngine } from './providers/rulesProvider.ts';
import { maxVerdict, minVerdict } from './signals.ts';
import { detectEchoedInjectionInText, isSafeCallerTestQuestion } from './validate.ts';
import type {
  DeepfakeAssessment,
  Evidence,
  FinalResult,
  Pack,
  RawModelResult,
  SignalReport,
  Situation,
  SourceLabel,
  TacticTag,
  Verdict,
} from './types.ts';

function alignScoreToVerdict(score: number, verdict: Verdict): number {
  if (verdict === 'high') return Math.max(76, Math.min(99, score));
  if (verdict === 'caution') return Math.max(40, Math.min(72, score));
  return Math.max(2, Math.min(28, score));
}

function enforceDeepfakeHonesty(
  rawDf: DeepfakeAssessment,
  evidence: Evidence,
  verdict: Verdict,
): DeepfakeAssessment {
  const defaultLimit =
    'Compressed calls and videos can create similar audio/visual artifacts. Cues are weak evidence; pressure, secrecy, and money demands outweigh media cues.';

  // Never infer voice authenticity when no audio exists (silent video frames or text/image only)
  if (!evidence.hasAudio && !evidence.hasVideoFrames) {
    return {
      level: 'cannot_assess',
      basis: [],
      limits: `No audio or video clip was provided. ${defaultLimit}`,
    };
  }

  if (evidence.hasVideoFrames && !evidence.hasAudio) {
    const filteredBasis = rawDf.basis.filter((b) => b.modality !== 'audio');
    return {
      level: filteredBasis.length > 0 ? rawDf.level : 'cannot_assess',
      basis: filteredBasis,
      limits: `Silent video frames only (no audio track to assess voice). ${rawDf.limits || defaultLimit}`,
    };
  }

  // Also ensure even "no_evidence" warns about verifying via another channel
  const limitsText = rawDf.limits?.trim()
    ? rawDf.limits
    : defaultLimit;

  const extraAdvice =
    verdict === 'safe'
      ? ' Even a clear-sounding voice or face should be confirmed independently if anything unusual is asked.'
      : '';

  return {
    level: rawDf.level,
    basis: rawDf.basis,
    limits: `${limitsText}${extraAdvice}`.trim(),
  };
}

export function mergeAnalysis(opts: {
  evidence: Evidence;
  signals: SignalReport;
  modelResult: RawModelResult;
  pack: Pack;
  source: SourceLabel;
  modelUsed: string;
  degraded: boolean;
  degradedReason?: string;
}): FinalResult {
  const {
    evidence,
    signals,
    modelResult,
    pack,
    source,
    modelUsed,
    degraded,
    degradedReason,
  } = opts;

  // 1. Safety floor: final verdict = more cautious of (model verdict, heuristic floor)
  let finalVerdict = maxVerdict(modelResult.verdict, signals.floorVerdict);

  // 2. Calibration guard: benign routine / safe controls with zero dangerous asks must not stay "high"
  if (signals.calibrationSafeOverride && signals.ceilingVerdict) {
    finalVerdict = minVerdict(finalVerdict, signals.ceilingVerdict);
  }

  // 3. Situation routing: already_paid / already_shared_info / physical_threat ALWAYS override generic wording;
  // also prefer ongoing_call over suspicious_message when explicit active-call cues are present.
  let finalSituation: Situation = modelResult.situation;
  if (
    signals.detectedSituation === 'already_paid' ||
    signals.detectedSituation === 'already_shared_info' ||
    signals.detectedSituation === 'physical_threat'
  ) {
    finalSituation = signals.detectedSituation;
  } else if (finalVerdict === 'safe' && signals.calibrationSafeOverride) {
    finalSituation = 'routine_safe';
  } else if (
    modelResult.situation === 'suspicious_message' &&
    signals.detectedSituation === 'ongoing_call' &&
    !evidence.hasImage &&
    (evidence.hasAudio ||
      /\b(calling|on (the )?call|on speaker|call mat katna|phone mat katna)\b/i.test(evidence.rawText))
  ) {
    finalSituation = 'ongoing_call';
  }

  const mergedScore = alignScoreToVerdict(
    Math.round(modelResult.riskScore * 0.6 + signals.score * 0.4),
    finalVerdict,
  );

  // Merge tactics (union of model + deterministic signal matches)
  // If calibration guard downgraded verdict to 'safe', drop false-alarm scam tactics from the model.
  const tacticsSet = new Set<TacticTag>(
    finalVerdict === 'safe' && signals.calibrationSafeOverride
      ? signals.tactics
      : [...signals.tactics, ...modelResult.tactics],
  );
  if (finalVerdict !== 'safe') {
    tacticsSet.delete('safe_transactional');
  }

  // Merge missing info & evidence gaps
  const missingInfo = Array.from(
    new Set([
      ...evidence.missingModalities,
      ...evidence.notices,
      ...modelResult.missingInfo,
    ]),
  ).slice(0, 5);

  // Enforce honest deepfake limits
  const deepfakeAssessment = enforceDeepfakeHonesty(
    modelResult.deepfakeAssessment,
    evidence,
    finalVerdict,
  );

  // Build deterministic hard-coded official actions, contacts, test questions, and family share message
  const actionPlan = buildActionPlan({
    situation: finalSituation,
    verdict: finalVerdict,
    language: evidence.language,
    pack,
    headline: modelResult.headline,
    hasVideo: evidence.hasVideoFrames || evidence.hasInlineVideoWithAudio,
  });

  // When safety floor escalated OR calibration guard downgraded the model verdict OR echoed injection appeared,
  // use calibrated deterministic copy so headline, summary, calmInstruction, and reasons
  // never contradict the final verdict.
  const echoedInjection = [
    modelResult.headline,
    modelResult.summary,
    modelResult.calmInstruction,
    ...modelResult.reasons,
  ].some((s) => detectEchoedInjectionInText(s));
  const verdictOverridden = finalVerdict !== modelResult.verdict || echoedInjection;
  const calibratedCopy = verdictOverridden
    ? runRulesEngine({
        evidence,
        signals: {
          ...signals,
          floorVerdict: finalVerdict,
          detectedSituation: finalSituation,
          score: mergedScore,
        },
        pack,
      })
    : null;

  const baseReasons = calibratedCopy
    ? calibratedCopy.reasons
    : modelResult.reasons;

  const uniqueReasons: string[] = [];
  for (const r of baseReasons) {
    const clean = r.trim();
    if (clean && !uniqueReasons.includes(clean)) {
      uniqueReasons.push(clean);
    }
    if (uniqueReasons.length >= 4) break;
  }

  // When audio/video was supplied or missing, append a concise honest note if space permits
  if (
    (evidence.hasVideoFrames || evidence.hasAudio) &&
    deepfakeAssessment.level !== 'cannot_assess' &&
    uniqueReasons.length < 4
  ) {
    const dfNote =
      evidence.language === 'hi'
        ? 'मीडिया संकेत केवल सहायक हैं; दबाव, गोपनीयता और पैसों की मांग अधिक मजबूत सबूत हैं।'
        : evidence.language === 'hinglish'
          ? 'Media cues sirf weak sanket hain; pressure, secrecy aur paise ki maang zyada bada saboot hai.'
          : 'Audio/visual cues alone are weak evidence; behavioral pressure and money/OTP asks matter most.';
    if (!uniqueReasons.includes(dfNote)) uniqueReasons.push(dfNote);
  }

  // Merge model test questions ONLY if 2 valid & safe ones came back and don't contradict out-of-band rules;
  // otherwise use pack/situation's guaranteed 2-question strategy.
  const modelQuestionsSafe =
    modelResult.testQuestions.length === 2 &&
    modelResult.testQuestions.every((q) => isSafeCallerTestQuestion(q));
  const testQuestions: [string, string] =
    !verdictOverridden && modelQuestionsSafe
      ? [modelResult.testQuestions[0], modelResult.testQuestions[1]]
      : actionPlan.testQuestions;

  // Prefer deterministic containment steps for already_paid/already_shared_info/physical_threat;
  // otherwise keep Step 1 safe stop rule + merge model steps when verdict wasn't overridden
  const doNow =
    verdictOverridden ||
    finalSituation === 'already_paid' ||
    finalSituation === 'already_shared_info' ||
    finalSituation === 'physical_threat'
      ? actionPlan.doNow
      : actionPlan.doNow.map((fallbackStep, idx) => {
          // For caution/high, always keep deterministic Step 1 stop/don't-pay anchor and official Step 3 contacts
          if (idx === 0 || idx === 2 || !modelResult.doNow[idx]) {
            return fallbackStep;
          }
          return {
            ...fallbackStep,
            detail: modelResult.doNow[idx],
          };
        });

  const finalHeadline = calibratedCopy ? calibratedCopy.headline : modelResult.headline;
  const finalSummary = calibratedCopy ? calibratedCopy.summary : modelResult.summary;
  const finalCalm = calibratedCopy ? calibratedCopy.calmInstruction : modelResult.calmInstruction;
  const finalFamilyShareText = calibratedCopy ? calibratedCopy.familyShareText : actionPlan.familyShareText;

  const rawReasoningLines = [
    `source=${source} | model=${modelUsed} | pack=${pack.id} | degraded=${String(degraded)}`,
    degradedReason ? `degradedReason=${degradedReason}` : '',
    `situation=${finalSituation} | floor=${signals.floorVerdict} | modelVerdict=${modelResult.verdict} -> final=${finalVerdict} (score=${mergedScore})`,
    `tactics=[${Array.from(tacticsSet).join(', ')}]`,
    `inputsPresent=[${evidence.inputsPresent.join(', ')}]`,
    missingInfo.length > 0 ? `missingOrNotices=[${missingInfo.join(' ; ')}]` : '',
    `deepfake=${deepfakeAssessment.level} (${deepfakeAssessment.limits})`,
  ].filter(Boolean);

  return {
    situation: finalSituation,
    verdict: finalVerdict,
    riskScore: mergedScore,
    confidence: modelResult.confidence,
    headline: finalHeadline,
    summary: finalSummary,
    calmInstruction: finalCalm,
    reasons: uniqueReasons,
    tactics: Array.from(tacticsSet),
    observations: verdictOverridden && finalVerdict === 'safe' ? [] : modelResult.observations,
    deepfakeAssessment,
    testQuestions,
    doNow,
    dont: actionPlan.dont.length > 0 ? actionPlan.dont : modelResult.dont,
    contacts: actionPlan.contacts,
    familyShareText: finalFamilyShareText,
    missingInfo,
    language: evidence.language,
    cooldownSeconds: actionPlan.cooldownSeconds,
    packId: pack.id,
    source,
    modelUsed,
    degraded,
    degradedReason,
    rawReasoning: rawReasoningLines.join('\n'),
    extras: {
      ...(modelResult.extras || {}),
      reportDraft: buildReportDraft({
        evidence,
        situation: finalSituation,
        headline: finalHeadline,
      }),
    },
  };
}
