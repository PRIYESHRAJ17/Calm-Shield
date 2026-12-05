import { buildActionPlan } from '../actions.ts';
import type {
  DeepfakeLevel,
  Evidence,
  ObservationItem,
  Pack,
  RawModelResult,
  SignalReport,
  Verdict,
} from '../types.ts';

function pickCopy(
  verdict: Verdict,
  situation: SignalReport['detectedSituation'],
  isLegitPromotion = false,
): { headline: string; summary: string; calm: string } {
  if (situation === 'already_paid' || situation === 'already_shared_info') {
    return {
      headline: 'Stop contact — freeze bank & call 1930 now',
      summary:
        'Since money or sensitive access was already shared, stop talking to the caller and alert your bank and 1930 immediately. Never pay any extra "refund fee".',
      calm: 'Stay steady and act in order: hang up, call your bank card-back number, and call 1930.',
    };
  }

  if (verdict === 'high') {
    return {
      headline: 'Pause right now — strong scam pressure detected',
      summary:
        'This carries clear red flags such as urgency, secrecy, or a money, OTP, or remote-access demand. Real police, CBI, RBI, and banks never arrest over video calls or ask for verification transfers.',
      calm: 'Take a calm breath. Hang up or stop replying, wait 90 seconds, and verify on an independent saved number.',
    };
  }

  if (verdict === 'caution') {
    return {
      headline: 'Double-check calmly before taking any step',
      summary:
        'Unverified links, urgency, or unusual requests appeared in what you shared. Confirm independently through an official app or saved number before clicking or paying.',
      calm: 'Do not rush. Legitimate banks and services always allow time for you to verify directly.',
    };
  }

  if (isLegitPromotion) {
    return {
      headline: 'This looks like a normal promotion',
      summary:
        'This reads like an ordinary brand offer, sale, or announcement with no OTP, PIN, advance fee, or threat request. Open the official app or type the official website yourself instead of tapping links.',
      calm: 'Open the official app or type the official website yourself instead of tapping links, and never share an OTP or PIN for an offer.',
    };
  }

  return {
    headline: 'No urgent scam signs detected',
    summary:
      'What you shared looks routine with no artificial deadline, secrecy demand, or suspicious payment ask. Keep normal habits and never share your OTP or PIN.',
    calm: 'Everything looks calm and routine. Re-check if anyone later asks for money, links, or secrecy.',
  };
}

export function runRulesEngine(opts: {
  evidence: Evidence;
  signals: SignalReport;
  pack: Pack;
}): RawModelResult {
  const { evidence, signals, pack } = opts;
  const hasMediaOnlyNoText =
    !evidence.rawText.trim() &&
    !evidence.browserTranscript.trim() &&
    (evidence.hasAudio ||
      evidence.hasImage ||
      evidence.hasVideoFrames ||
      evidence.hasInlineVideoWithAudio);
  const verdict: Verdict = hasMediaOnlyNoText ? 'caution' : signals.floorVerdict;
  const situation = hasMediaOnlyNoText ? 'suspicious_media' : signals.detectedSituation;
  const copy = pickCopy(verdict, situation, Boolean(signals.isLegitPromotion));
  if (hasMediaOnlyNoText) {
    copy.summary =
      'Offline rules cannot inspect raw photos, audio, or video without a transcript or message text. Please paste what was said or verify directly with someone you trust.';
  }
  const actionPlan = buildActionPlan({
    situation,
    verdict,
    language: 'en',
    pack,
    headline: copy.headline,
    hasVideo: evidence.hasVideoFrames || evidence.hasInlineVideoWithAudio,
    isFamilyEmergency: signals.tactics.includes('family_emergency'),
  });

  const observations: ObservationItem[] = signals.matches.slice(0, 4).map((m) => ({
    modality: evidence.hasAudio ? 'audio' : evidence.hasImage ? 'image' : 'text',
    cue: `${m.label} (${m.matchedTerms.slice(0, 2).join(', ')})`,
  }));

  let dfLevel: DeepfakeLevel = 'cannot_assess';
  if (evidence.hasAudio || evidence.hasVideoFrames || evidence.hasInlineVideoWithAudio) {
    dfLevel = 'no_evidence';
  }

  const dfLimits = !evidence.hasAudio && !evidence.hasVideoFrames
    ? 'No audio or video clip was supplied; deepfake cues cannot be assessed from text or screenshots alone.'
    : !evidence.hasAudio
      ? 'Only silent video frames were available (no audio track). Compressed clips and behavioral red flags matter far more than frame artifacts.'
      : 'Rule-based offline mode cannot perform acoustic or visual deepfake inspection. Compressed calls create artifacts anyway; verify via an out-of-band callback.';

  const reasons = [...signals.plainReasons];
  if (evidence.missingModalities.length > 0 && reasons.length < 4) {
    reasons.push(
      'Evidence gap: voice or video authenticity cannot be assessed without an audio/video clip.',
    );
  }

  const hasNonLatinScript = /[\u0980-\u0DFF]/.test(evidence.rawText);
  const nonLatinNotice =
    hasNonLatinScript && signals.matches.length === 0
      ? 'Non-English script detected; offline rules rely on universal links/numbers only—verify independently.'
      : null;

  return {
    situation,
    verdict,
    riskScore: hasMediaOnlyNoText ? 48 : signals.score,
    confidence: nonLatinNotice
      ? 0.45
      : signals.matches.length > 0 || signals.counterSignals.length > 0
        ? 0.82
        : 0.65,
    headline: copy.headline,
    summary: copy.summary,
    calmInstruction: copy.calm,
    reasons: reasons.slice(0, 4),
    tactics: signals.tactics,
    observations,
    deepfakeAssessment: {
      level: dfLevel,
      basis: [],
      limits: dfLimits,
    },
    testQuestions: actionPlan.testQuestions,
    doNow: actionPlan.doNow.map((step) => `${step.title}: ${step.detail}`),
    dont: actionPlan.dont,
    contacts: actionPlan.contacts.map((c) => c.id),
    familyShareText: actionPlan.familyShareText,
    missingInfo: [...evidence.missingModalities, ...evidence.notices, ...(nonLatinNotice ? [nonLatinNotice] : [])],
    language: 'en',
  };
}
