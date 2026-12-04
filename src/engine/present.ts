import type { AnalysisResult, GuidedActionStep, SignalTile } from '../types/analysis.ts';
import type { Evidence, FinalResult, LanguageCode } from './types.ts';

function verdictTone(verdict: FinalResult['verdict']): SignalTile['tone'] {
  if (verdict === 'high') return 'danger';
  if (verdict === 'caution') return 'caution';
  return 'safe';
}

function buildSignalTiles(final: FinalResult, evidence: Evidence): SignalTile[] {
  const lang: LanguageCode = final.language;

  const urgencyTile: SignalTile =
    final.verdict === 'high'
      ? {
          label: lang === 'hi' ? 'जोखिम स्तर' : lang === 'hinglish' ? 'Risk Level' : 'Risk Level',
          value: lang === 'hi' ? 'उच्च · तुरंत रुकें' : lang === 'hinglish' ? 'High · Abhi Rukein' : 'High · Pause Now',
          tone: 'danger',
        }
      : final.verdict === 'caution'
        ? {
            label: lang === 'hi' ? 'जोखिम स्तर' : lang === 'hinglish' ? 'Risk Level' : 'Risk Level',
            value: lang === 'hi' ? 'संदिग्ध · जांचें' : lang === 'hinglish' ? 'Verify Karein' : 'Needs Review',
            tone: 'caution',
          }
        : {
            label: lang === 'hi' ? 'जोखिम स्तर' : lang === 'hinglish' ? 'Risk Level' : 'Risk Level',
            value: lang === 'hi' ? 'सामान्य / शांत' : lang === 'hinglish' ? 'Normal / Shant' : 'Calm / Routine',
            tone: 'safe',
          };

  const mediaValue =
    final.deepfakeAssessment.level === 'cannot_assess'
      ? lang === 'hi'
        ? 'केवल टेक्स्ट/फ़ोटो'
        : lang === 'hinglish'
          ? 'Media limits hain'
          : 'Cannot assess media'
      : final.deepfakeAssessment.level === 'strong_cues'
        ? lang === 'hi'
          ? 'मज़बूत संकेत (निश्चित नहीं)'
          : lang === 'hinglish'
            ? 'Strong cues (not proof)'
            : 'Strong cues (not proof)'
        : final.deepfakeAssessment.level === 'some_cues'
          ? lang === 'hi'
            ? 'कुछ संकेत मिले'
            : lang === 'hinglish'
              ? 'Kuch cues mile'
              : 'Some cues noted'
          : lang === 'hi'
            ? 'कोई स्पष्ट नकल संकेत नहीं'
            : lang === 'hinglish'
              ? 'No clear cues'
              : 'No strong cues';

  const mediaTile: SignalTile = {
    label: lang === 'hi' ? 'मीडिया जांच' : lang === 'hinglish' ? 'Media Check' : 'Media Cues',
    value: mediaValue,
    tone:
      final.deepfakeAssessment.level === 'strong_cues'
        ? 'caution'
        : final.deepfakeAssessment.level === 'cannot_assess'
          ? 'neutral'
          : verdictTone(final.verdict),
  };

  const sourceTile: SignalTile = {
    label: lang === 'hi' ? 'माध्यम / स्रोत' : lang === 'hinglish' ? 'Channel / Source' : 'Input & Engine',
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
  const lang = final.language;

  const recommendedActions: GuidedActionStep[] = [
    ...final.doNow.map((step) => ({
      title: step.title,
      detail: step.detail,
    })),
    {
      title:
        lang === 'hi'
          ? 'कॉलर को जांचने के 2 प्रश्न'
          : lang === 'hinglish'
            ? 'Caller ko test karne ke 2 sawaal'
            : '2 questions to test the caller',
      detail: `Q1: ${final.testQuestions[0]}\nQ2: ${final.testQuestions[1]}`,
    },
    {
      title:
        lang === 'hi'
          ? 'आधिकारिक सहायता संपर्क'
          : lang === 'hinglish'
            ? 'Official Madad Contacts'
            : 'Verified official channels',
      detail: final.contacts
        .map((c) => `${c.name[lang]}: ${c.channel} — ${c.whenToUse[lang]}`)
        .join(' | '),
    },
    {
      title:
        lang === 'hi'
          ? 'परिवार को भेजने वाला संदेश'
          : lang === 'hinglish'
            ? 'Family ko bhejne wala message'
            : 'Ready-to-send family message',
      detail: final.familyShareText,
    },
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
