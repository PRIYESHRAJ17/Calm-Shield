import { buildActionPlan, buildReportDraft } from './actions.ts';
import { buildHookIntelligence } from './hookIntelligence.ts';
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
    isFamilyEmergency: tacticsSet.has('family_emergency'),
  });

  const hook = buildHookIntelligence({
    evidence,
    signals,
    verdict: finalVerdict,
    situation: finalSituation,
    tactics: Array.from(tacticsSet),
    language: evidence.language,
    modelExtras: modelResult.extras,
    observations: modelResult.observations,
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

  const prioritizedReasons: string[] = [];
  if (finalVerdict !== 'safe') {
    for (const q of hook.evidenceQuotes.slice(0, 2)) {
      if (q.formatted) prioritizedReasons.push(q.formatted);
    }
    if (hook.playbook?.summaryLine) {
      prioritizedReasons.push(hook.playbook.summaryLine);
    } else if (hook.moneyDirectionCheck?.rule) {
      prioritizedReasons.push(hook.moneyDirectionCheck.rule);
    }
  }

  const uniqueReasons: string[] = [];
  for (const r of [...prioritizedReasons, ...baseReasons]) {
    const clean = r.trim();
    if (clean && !uniqueReasons.includes(clean)) {
      uniqueReasons.push(clean);
    }
    if (uniqueReasons.length >= 4) break;
  }
  if (uniqueReasons.length < 2 && hook.hookAnatomy.length > 0) {
    for (const item of hook.hookAnatomy) {
      if (!uniqueReasons.includes(item.whyUsed)) uniqueReasons.push(item.whyUsed);
      if (uniqueReasons.length >= 2) break;
    }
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
  let doNow =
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

  let finalHeadline = calibratedCopy ? calibratedCopy.headline : modelResult.headline;
  let finalSummary = calibratedCopy ? calibratedCopy.summary : modelResult.summary;
  let finalCalm = calibratedCopy ? calibratedCopy.calmInstruction : modelResult.calmInstruction;
  const finalFamilyShareText = actionPlan.familyShareText;

  // Feature 5: Panic-Adaptive Brevity when distress cues are detected on non-safe inputs
  if (hook.distressDetected && finalVerdict !== 'safe') {
    const lang = evidence.language;
    if (lang === 'hi') {
      finalCalm = 'गहरी सांस लें। पहले कॉल या चैट रोक दें ताकि आप शांति से सोच सकें।';
      finalSummary =
        finalSituation === 'physical_threat'
          ? 'बात बंद करें, सुरक्षित स्थान पर जाएं और अभी 112 या सेव किए गए पारिवारिक नंबर पर कॉल करें।'
          : hook.isAfterPayment
            ? 'अभी कॉल काटें और कोई नया शुल्क न दें। तुरंत कार्ड के पीछे वाले बैंक नंबर और 1930 पर कॉल करें।'
            : 'अभी रुकें और कॉल काटें—कोई पैसा या ओटीपी न भेजें। तुरंत सेव नंबर से परिवार को या 1930 पर कॉल करें।';
    } else if (lang === 'hinglish') {
      finalCalm = 'Gehri saans lein. Pehle call ya chat band karein taaki aap shaanti se soch sakein.';
      finalSummary =
        finalSituation === 'physical_threat'
          ? 'Baat rokein, safe jagah rahein aur abhi 112 ya saved family number par call karein.'
          : hook.isAfterPayment
            ? 'Abhi call kaatein—koi aur fee na dein. Turant card ke peeche wale bank number aur 1930 par call karein.'
            : 'Abhi rukein aur call kaatein—paisa ya OTP mat bhejein. Saved family number par ya 1930 par call karein.';
    } else {
      finalCalm = 'Breathe slowly. Pause and hang up first so you can think clearly.';
      finalSummary =
        finalSituation === 'physical_threat'
          ? 'Stop talking to them, move to a safe room, and call 112 or a saved family contact now.'
          : hook.isAfterPayment
            ? 'Hang up right now and pay no extra fee. Call your bank (card-back number) and 1930 immediately.'
            : 'Stop and hang up right now—send no money or OTP. Call a trusted family contact on a saved number or 1930.';
    }
    doNow = doNow.map((step, idx) => {
      if (idx === 0) {
        return {
          ...step,
          detail:
            lang === 'hi'
              ? 'अभी कॉल काटें और कोई पैसा, ओटीपी या ऐप साझा न करें।'
              : lang === 'hinglish'
                ? 'Abhi call kaatein aur koi paisa, OTP ya app share na karein.'
                : 'Hang up or stop replying now—do not send money, OTP, or install any app.',
        };
      }
      if (idx === 1) {
        return {
          ...step,
          detail:
            finalSituation === 'physical_threat'
              ? lang === 'hi'
                ? 'अभी 112 या परिवार के सेव नंबर पर कॉल करें।'
                : lang === 'hinglish'
                  ? 'Abhi 112 ya family ke saved number par call karein.'
                  : 'Call 112 or your saved family contact right now.'
              : hook.isAfterPayment
                ? lang === 'hi'
                  ? 'कार्ड के पीछे वाले नंबर से बैंक और 1930 व cybercrime.gov.in पर अभी सूचना दें।'
                  : lang === 'hinglish'
                    ? 'Card ke peeche wale bank number aur 1930 / cybercrime.gov.in par abhi call karein.'
                    : 'Call your bank (card-back number) and 1930 / cybercrime.gov.in right now.'
                : lang === 'hi'
                  ? 'अपने सेव पारिवारिक नंबर या बैंक कार्ड के पीछे वाले नंबर पर खुद कॉल करके जांचें।'
                  : lang === 'hinglish'
                    ? 'Apne saved family number ya bank card ke peeche wale number par khud call karein.'
                    : 'Call a trusted family member on their saved number or your bank card-back number.',
        };
      }
      return step;
    });
  }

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
      playbook: hook.playbook,
      evidenceQuotes: hook.evidenceQuotes,
      exitLines: hook.exitLines,
      authorityCheck: hook.authorityCheck,
      hookAnatomy: hook.hookAnatomy,
      panicAdaptive: {
        distressDetected: hook.distressDetected,
        cues: hook.distressCues,
      },
      domainXray: hook.domainXray,
      identityChannelMismatch: hook.identityChannelMismatch,
      escalationTimeline: hook.escalationTimeline,
      moneyDirectionCheck: hook.moneyDirectionCheck,
      forwardSafeWarning: hook.forwardSafeWarning,
      visualChecklist: hook.visualChecklist,
      reportDraft: buildReportDraft({
        evidence,
        situation: finalSituation,
        headline: finalHeadline,
        claimedIdentity: hook.claimedIdentityLabel,
      }),
    },
  };
}
