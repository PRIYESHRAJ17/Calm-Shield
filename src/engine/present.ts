import type { AnalysisResult, GuidedActionStep, SignalTile } from '../types/analysis.ts';
import type { Evidence, FinalResult } from './types.ts';

function verdictTone(verdict: FinalResult['verdict']): SignalTile['tone'] {
  if (verdict === 'high') return 'danger';
  if (verdict === 'caution') return 'caution';
  return 'safe';
}

function buildSignalTiles(final: FinalResult, evidence: Evidence): SignalTile[] {
  const urgencyTile: SignalTile =
    final.verdict === 'high'
      ? {
          label: 'Risk Level',
          value: 'High · Pause Now',
          tone: 'danger',
        }
      : final.verdict === 'caution'
        ? {
            label: 'Risk Level',
            value: 'Needs Review',
            tone: 'caution',
          }
        : {
            label: 'Risk Level',
            value: 'Calm / Routine',
            tone: 'safe',
          };

  const mediaValue =
    final.deepfakeAssessment.level === 'cannot_assess'
      ? 'Cannot assess media'
      : final.deepfakeAssessment.level === 'strong_cues'
        ? 'Strong cues (not proof)'
        : final.deepfakeAssessment.level === 'some_cues'
          ? 'Some cues noted'
          : 'No strong cues';

  const mediaTile: SignalTile = {
    label: 'Media Cues',
    value: mediaValue,
    tone:
      final.deepfakeAssessment.level === 'strong_cues'
        ? 'caution'
        : final.deepfakeAssessment.level === 'cannot_assess'
          ? 'neutral'
          : verdictTone(final.verdict),
  };

  const sourceTile: SignalTile = {
    label: 'Input & Engine',
    value: `${evidence.inputModeLabel} · ${final.source}`,
    tone: 'neutral',
  };

  return [urgencyTile, mediaTile, sourceTile];
}

export function presentToUI(opts: {
  final: FinalResult;
  evidence: Evidence;
  latencyMs: number;
  payloadSha256: string;
  id?: string;
}): AnalysisResult & { engineMeta: FinalResult } {
  const { final, evidence, latencyMs, payloadSha256, id } = opts;

  const extras = (final.extras || {}) as Record<string, unknown>;
  const playbook = extras.playbook as { summaryLine?: string } | undefined;
  const exitLines = Array.isArray(extras.exitLines) ? (extras.exitLines as string[]) : [];
  const authorityCheck = extras.authorityCheck as
    | { claimedLabel?: string; howTheyContact?: string; neverAsk?: string }
    | undefined;
  const hookAnatomy = Array.isArray(extras.hookAnatomy)
    ? (extras.hookAnatomy as Array<{ label: string; whyUsed: string }>)
    : [];
  const domainXray = extras.domainXray as
    | { items?: Array<{ target: string; verdict: string; reason: string }>; hasSuspicious?: boolean }
    | undefined;
  const identityMismatch = extras.identityChannelMismatch as
    | { detected?: boolean; explanation?: string }
    | undefined;
  const escalationTimeline = extras.escalationTimeline as
    | { detected?: boolean; turns?: Array<{ step: number; excerpt: string; summary: string }> }
    | undefined;
  const moneyDirection = extras.moneyDirectionCheck as
    | { triggered?: boolean; headline?: string; rule?: string }
    | undefined;
  const forwardSafeWarning =
    typeof extras.forwardSafeWarning === 'string' ? extras.forwardSafeWarning : '';
  const visualChecklist = Array.isArray(extras.visualChecklist)
    ? (extras.visualChecklist as string[])
    : [];
  const reportDraft = extras.reportDraft as
    | {
        whatHappened?: string;
        when?: string;
        channel?: string;
        claimedIdentity?: string;
        maskedSensitiveDigits?: string[];
        amountMentioned?: string;
        upiOrBankRef?: string;
        callerDetails?: string;
        evidenceList?: string[];
      }
    | undefined;

  const recommendedActions: GuidedActionStep[] = [
    ...final.doNow.map((step) => ({
      title: step.title,
      detail: step.detail,
    })),
    {
      title: '2 questions to test the caller',
      detail: `Q1: ${final.testQuestions[0]}\nQ2: ${final.testQuestions[1]}`,
    },
    ...(exitLines.length > 0
      ? [
          {
            title: 'Copyable exit lines (say this & hang up)',
            detail: exitLines.map((l, i) => `${i + 1}. "${l}"`).join('\n'),
          },
        ]
      : []),
    ...(playbook?.summaryLine
      ? [
          {
            title: 'Scam playbook tracker',
            detail: playbook.summaryLine,
          },
        ]
      : []),
    ...(moneyDirection?.triggered && moneyDirection.rule
      ? [
          {
            title: moneyDirection.headline || 'Money-Direction Check',
            detail: moneyDirection.rule,
          },
        ]
      : []),
    ...(identityMismatch?.detected && identityMismatch.explanation
      ? [
          {
            title: 'Identity vs channel mismatch',
            detail: identityMismatch.explanation,
          },
        ]
      : []),
    ...(domainXray?.items && domainXray.items.length > 0
      ? [
          {
            title: 'Domain & handle X-Ray',
            detail: domainXray.items
              .map((item) => `[${item.verdict.toUpperCase()}] ${item.target} — ${item.reason}`)
              .join('\n'),
          },
        ]
      : []),
    ...(authorityCheck?.howTheyContact && authorityCheck?.neverAsk
      ? [
          {
            title: `Authority reality check (${authorityCheck.claimedLabel})`,
            detail: `${authorityCheck.howTheyContact} ${authorityCheck.neverAsk}`,
          },
        ]
      : []),
    ...(hookAnatomy.length > 0
      ? [
          {
            title: 'Hook anatomy — why they use these tactics',
            detail: hookAnatomy.map((h) => `• ${h.label}: ${h.whyUsed}`).join('\n'),
          },
        ]
      : []),
    ...(escalationTimeline?.detected && escalationTimeline.turns?.length
      ? [
          {
            title: 'Escalation timeline',
            detail: escalationTimeline.turns
              .map((turn) => `Step ${turn.step} (${turn.summary}): "${turn.excerpt}"`)
              .join('\n'),
          },
        ]
      : []),
    ...(visualChecklist.length > 0
      ? [
          {
            title: 'Visual inspection checklist',
            detail: visualChecklist.map((v, i) => `${i + 1}. ${v}`).join('\n'),
          },
        ]
      : []),
    {
      title: 'Verified official channels',
      detail: final.contacts
        .map((c) => `${c.name}: ${c.channel} — ${c.whenToUse}`)
        .join(' | '),
    },
    {
      title: 'Ready-to-send family message',
      detail: final.familyShareText,
    },
    ...(forwardSafeWarning
      ? [
          {
            title: 'Forward-safe group warning (<280 chars)',
            detail: forwardSafeWarning,
          },
        ]
      : []),
    ...(final.verdict !== 'safe' && reportDraft
      ? [
          {
            title: '1930 / cybercrime.gov.in report draft (PII-masked)',
            detail: [
              `What: ${reportDraft.whatHappened}`,
              `When: ${reportDraft.when}`,
              `Channel: ${reportDraft.channel || evidence.inputModeLabel}`,
              `Claimed Identity: ${reportDraft.claimedIdentity || 'Unknown'}`,
              `Amount: ${reportDraft.amountMentioned}`,
              `UPI/Ref: ${reportDraft.upiOrBankRef}`,
              `Caller/Contact: ${reportDraft.callerDetails}`,
              ...(reportDraft.maskedSensitiveDigits?.length
                ? [`Masked PII: ${reportDraft.maskedSensitiveDigits.join(', ')}`]
                : []),
              `Evidence checklist: ${(reportDraft.evidenceList || []).join(', ')}`,
            ].join('\n'),
          },
        ]
      : []),
  ];

  // Ensure detectedReasons are unique non-empty strings (React key safety)
  const detectedReasons: string[] = [];
  for (const r of final.reasons) {
    if (r && !detectedReasons.includes(r)) detectedReasons.push(r);
  }
  if (final.missingInfo.length > 0 && detectedReasons.length < 4) {
    const gap = final.missingInfo[0];
    if (gap && !detectedReasons.includes(gap)) detectedReasons.push(gap);
  }

  return {
    id: id || `res-${Date.now()}`,
    severity: final.verdict,
    score: final.riskScore,
    headline: final.headline,
    plainSummary: final.summary,
    calmingInstruction: final.calmInstruction,
    signals: buildSignalTiles(final, evidence),
    detectedReasons: detectedReasons.slice(0, 4),
    recommendedActions,
    cooldownSeconds: final.cooldownSeconds,
    technicalDetails: {
      modelUsed: `${final.modelUsed} [source: ${final.source}${final.degraded ? ' · degraded' : ''}]`,
      latencyMs,
      payloadSha256,
      inputMode: evidence.inputModeLabel,
      rawReasoning: final.rawReasoning,
    },
    // Only mark preview mode when running degraded/rules fallback rather than live Gemini model
    isPreviewMode: final.source === 'rules' || final.source === 'rules-local',
    engineMeta: final,
  };
}
