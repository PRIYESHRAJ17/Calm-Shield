import { APP_CONFIG, buildDomainPrompt, TEMPLATE_PRESETS } from '../config/domain';
import type { AnalysisResult, LanguageCode, MediaAttachment, SeverityLevel } from '../types/analysis';
import { sha256Payload } from './mediaUtils';

export interface AnalyzePayload {
  text: string;
  language: LanguageCode;
  attachments: MediaAttachment[];
}

function buildPreviewFallback(
  payload: AnalyzePayload,
  payloadSha256: string,
  latencyMs: number,
): AnalysisResult {
  const lower = payload.text.toLowerCase();
  const matchedPreset = TEMPLATE_PRESETS.find(
    (p) => p.text[payload.language].toLowerCase() === lower.trim(),
  );

  let severity: SeverityLevel = matchedPreset?.severityHint ?? 'caution';
  if (!matchedPreset) {
    if (
      lower.includes('urgent') ||
      lower.includes('10 minute') ||
      lower.includes('turant') ||
      lower.includes('तुरंत') ||
      lower.includes('pressure')
    ) {
      severity = 'high';
    } else if (
      lower.includes('safe') ||
      lower.includes('routine') ||
      lower.includes('normal') ||
      lower.includes('सामान्य')
    ) {
      severity = 'safe';
    }
  }

  const inputChannels = [
    payload.text.trim() ? 'Text' : null,
    ...payload.attachments.map((a) => a.kind.toUpperCase()),
  ]
    .filter(Boolean)
    .join(' + ');

  const copyBySeverity: Record<
    LanguageCode,
    Record<
      SeverityLevel,
      {
        score: number;
        headline: string;
        summary: string;
        calming: string;
        signals: AnalysisResult['signals'];
        reasons: string[];
        actions: AnalysisResult['recommendedActions'];
        cooldown: number;
      }
    >
  > = {
    en: {
      high: {
        score: 88,
        headline: 'Pause right now and verify independently',
        summary:
          'Template Preview detected high-urgency framing in your sample input. Once you add your GEMINI_API_KEY and Saturday problem prompt, live multimodal reasoning runs here.',
        calming: 'Take 90 seconds before taking any irreversible step. Never let urgency rush your decision.',
        signals: [
          { label: 'Urgency Level', value: 'High pressure', tone: 'danger' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Recommended Pace', value: 'Pause & verify', tone: 'caution' },
        ],
        reasons: [
          'Detected time-pressure phrasing asking for immediate action.',
          'Sample matched the High Priority template preview slot.',
          `Captured ${payload.attachments.length} media attachment(s) ready for Gemini multimodal inspection.`,
        ],
        actions: [
          { title: 'Pause the interaction', detail: 'Take a breath and stop responding while you verify.' },
          { title: 'Verify through an independent source', detail: 'Confirm using an official channel or trusted contact.' },
          { title: 'Save your summary', detail: 'Use Copy Summary below if you need to share details cleanly.' },
        ],
        cooldown: APP_CONFIG.defaultCooldownSeconds,
      },
      caution: {
        score: 54,
        headline: 'Mixed signals — double-check before proceeding',
        summary:
          'Template Preview marked this sample for careful review. Wire Saturday’s exact criteria inside src/config/domain.ts to specialize every check.',
        calming: 'Pause briefly and confirm the source directly through an independent channel you trust.',
        signals: [
          { label: 'Clarity Check', value: 'Needs review', tone: 'caution' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Next Step', value: 'Verify source', tone: 'caution' },
        ],
        reasons: [
          'Unverified request or external step warrants independent confirmation.',
          'Sample matched the Needs Review template preview slot.',
          `Ready to send ${inputChannels || 'Text'} payload to /api/analyze.`,
        ],
        actions: [
          { title: 'Do not rush the request', detail: 'Legitimate processes allow time to verify calmly.' },
          { title: 'Check directly', detail: 'Open an independent official channel rather than relying on the message.' },
          { title: 'Ask a trusted person', detail: 'A second pair of eyes catches pressure tactics immediately.' },
        ],
        cooldown: 60,
      },
      safe: {
        score: 8,
        headline: 'No urgent warning signs detected',
        summary:
          'Template Preview found a routine, low-pressure pattern with no coercive cues. Safe control calibration ensures legitimate inputs stay calm.',
        calming: 'Everything looks routine. You can still stay mindful and verify whenever anything changes.',
        signals: [
          { label: 'Urgency Level', value: 'Calm / Routine', tone: 'safe' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Status', value: 'Safe to proceed', tone: 'safe' },
        ],
        reasons: [
          'No artificial countdown or isolation demand detected.',
          'Tone appears informational rather than coercive.',
          'Safe Control sample confirms balanced calibration (no false alarms).',
        ],
        actions: [
          { title: 'Proceed normally', detail: 'No emergency action is required right now.' },
          { title: 'Keep standard habits', detail: 'Always double-check details if someone later asks for sudden changes.' },
          { title: 'Re-check anytime', detail: 'Come back if the conversation changes tone or adds urgency.' },
        ],
        cooldown: 0,
      },
    },
    hinglish: {
      high: {
        score: 88,
        headline: 'Abhi rukiye aur alag se verify karein',
        summary:
          'Template Preview ne high-urgency pattern pakda hai. GEMINI_API_KEY aur Saturday prompt dalte hi yahan real Gemini multimodal analysis chalega.',
        calming: 'Koi bhi step lene se pehle 90 second rukein. Jaldi baazi ke pressure mein faisla na lein.',
        signals: [
          { label: 'Urgency Level', value: 'Tez pressure', tone: 'danger' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Sahi Kadam', value: 'Rukein & jaanchein', tone: 'caution' },
        ],
        reasons: [
          'Turant faisla lene ka time-pressure pattern mila.',
          'Sample ne High Priority preview slot trigger kiya.',
          `${payload.attachments.length} media attachment(s) Gemini multimodal ke liye ready hain.`,
        ],
        actions: [
          { title: 'Baat yahin rokein', detail: 'Saans lein aur verify karne tak koi reply ya step na lein.' },
          { title: 'Alag official zariye se check karein', detail: 'Trusted contact ya official channel par khud confirm karein.' },
          { title: 'Summary save karein', detail: 'Zaroorat padne par neeche Copy Summary button use karein.' },
        ],
        cooldown: APP_CONFIG.defaultCooldownSeconds,
      },
      caution: {
        score: 54,
        headline: 'Mixed signals — aage badhne se pehle jaanchein',
        summary:
          'Template Preview ne is input ko careful review ke liye mark kiya hai. Saturday ko src/config/domain.ts mein exact prompt update karein.',
        calming: 'Thoda rukein aur jis source se message aaya hai use alag se confirm karein.',
        signals: [
          { label: 'Clarity Check', value: 'Verify karein', tone: 'caution' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Agla Kadam', value: 'Source jaanchein', tone: 'caution' },
        ],
        reasons: [
          'Anjaan request ya external step ko verify karna zaroori hai.',
          'Sample ne Needs Review preview slot trigger kiya.',
          `${inputChannels || 'Text'} payload /api/analyze ke liye ready hai.`,
        ],
        actions: [
          { title: 'Jaldi na karein', detail: 'Sahi kaam mein hamesha verify karne ka samay milta hai.' },
          { title: 'Direct check karein', detail: 'Message ke bharose rehne ke bajay official site ya number khud check karein.' },
          { title: 'Ghar ke kisi member se poochein', detail: 'Doosre vyakti ki nazar turant galti pakad leti hai.' },
        ],
        cooldown: 60,
      },
      safe: {
        score: 8,
        headline: 'Koi khatre ka sanket nahi mila',
        summary:
          'Template Preview ko yeh ek normal aur bina pressure wala message laga. Safe Control dikhata hai ki har cheez ko galat alarm nahi diya jata.',
        calming: 'Sab normal lag raha hai. Agar baad mein koi achanak demand aaye toh phir check karein.',
        signals: [
          { label: 'Urgency Level', value: 'Normal / Shant', tone: 'safe' },
          { label: 'Input Channels', value: inputChannels || 'Text', tone: 'neutral' },
          { label: 'Status', value: 'Safe hai', tone: 'safe' },
        ],
        reasons: [
          'Koi nakli deadline ya chhupane ki shart nahi mili.',
          'Bhasha samanya aur informational hai.',
          'Safe Control calibration sahi kaam kar raha hai.',
        ],
        actions: [
          { title: 'Aaram se aage badhein', detail: 'Abhi kisi emergency step ki zaroorat nahi hai.' },
          { title: 'Satark rahein', detail: 'Agar aage achanak koi badlav ho toh turant check karein.' },
          { title: 'Dobara check karein', detail: 'Kabhi bhi doubt ho toh yahan wapas aakar test karein.' },
        ],
        cooldown: 0,
      },
    },
    hi: {
      high: {
        score: 88,
        headline: 'अभी रुकें और स्वतंत्र रूप से जांच करें',
        summary:
          'टेम्पलेट प्रीव्यू ने आपके नमूने में अत्यधिक जल्दबाज़ी का दबाव पकड़ा है। GEMINI_API_KEY और शनिवार का प्रॉम्प्ट जोड़ते ही यहाँ लाइव एआई विश्लेषण चलेगा।',
        calming: 'कोई भी कदम उठाने से पहले 90 सेकंड रुकें। घबराहट या दबाव में निर्णय न लें।',
        signals: [
          { label: 'दबाव स्तर', value: 'तेज़ दबाव', tone: 'danger' },
          { label: 'इनपुट माध्यम', value: inputChannels || 'टेक्स्ट', tone: 'neutral' },
          { label: 'सही सलाह', value: 'रुकें और जांचें', tone: 'caution' },
        ],
        reasons: [
          'तुरंत निर्णय लेने का समय-सीमा दबाव पाया गया।',
          'नमूने ने उच्च प्राथमिकता प्रीव्यू स्लॉट सक्रिय किया।',
          `${payload.attachments.length} मीडिया फ़ाइलें जेमिनी जांच के लिए तैयार हैं।`,
        ],
        actions: [
          { title: 'बातचीत यहीं रोकें', detail: 'सांस लें और पुष्टि करने तक कोई जवाब या कदम न उठाएं।' },
          { title: 'स्वतंत्र स्रोत से पुष्टि करें', detail: 'भरोसेमंद व्यक्ति या आधिकारिक माध्यम से स्वयं जांचें।' },
          { title: 'सारांश सुरक्षित रखें', detail: 'ज़रूरत पड़ने पर नीचे सारांश कॉपी करें बटन दबाएं।' },
        ],
        cooldown: APP_CONFIG.defaultCooldownSeconds,
      },
      caution: {
        score: 54,
        headline: 'मिश्रित संकेत — आगे बढ़ने से पहले जांचें',
        summary:
          'टेम्पलेट प्रीव्यू ने इसे सावधानी से जांचने के लिए चिह्नित किया है। शनिवार को src/config/domain.ts में मुख्य निर्देश अपडेट करें।',
        calming: 'थोड़ा रुकें और जिस स्रोत से संदेश आया है उसकी अलग से पुष्टि करें।',
        signals: [
          { label: 'स्पष्टता जांच', value: 'जांच ज़रूरी', tone: 'caution' },
          { label: 'इनपुट माध्यम', value: inputChannels || 'टेक्स्ट', tone: 'neutral' },
          { label: 'अगला कदम', value: 'स्रोत जांचें', tone: 'caution' },
        ],
        reasons: [
          'अनजान अनुरोध या बाहरी कदम की पुष्टि आवश्यक है।',
          'नमूने ने संदिग्ध जांच स्लॉट सक्रिय किया।',
          `${inputChannels || 'टेक्स्ट'} डेटा /api/analyze के लिए तैयार है।`,
        ],
        actions: [
          { title: 'जल्दबाज़ी न करें', detail: 'सही प्रक्रिया में हमेशा जांचने का समय दिया जाता है।' },
          { title: 'सीधे जांचें', detail: 'संदेश पर निर्भर रहने के बजाय आधिकारिक माध्यम स्वयं खोलें।' },
          { title: 'विश्वसनीय व्यक्ति से पूछें', detail: 'दूसरे व्यक्ति की राय दबाव के संकेतों को तुरंत पकड़ लेती है।' },
        ],
        cooldown: 60,
      },
      safe: {
        score: 8,
        headline: 'कोई तात्कालिक चेतावनी संकेत नहीं मिला',
        summary:
          'टेम्पलेट प्रीव्यू ने इसे एक सामान्य और बिना दबाव वाला संदेश पाया। सुरक्षित नियंत्रण सुनिश्चित करता है कि सामान्य संदेशों पर गलत अलार्म न बजे।',
        calming: 'सब सामान्य दिखता है। यदि बाद में कोई अचानक बदलाव या मांग आए तो फिर जांचें।',
        signals: [
          { label: 'दबाव स्तर', value: 'सामान्य / शांत', tone: 'safe' },
          { label: 'इनपुट माध्यम', value: inputChannels || 'टेक्स्ट', tone: 'neutral' },
          { label: 'स्थिति', value: 'सुरक्षित है', tone: 'safe' },
        ],
        reasons: [
          'कोई कृत्रिम समय-सीमा या गोपनीयता की शर्त नहीं मिली।',
          'संदेश का स्वर सामान्य और सूचनात्मक है।',
          'सुरक्षित नियंत्रण अंशांकन सही काम कर रहा है।',
        ],
        actions: [
          { title: 'सामान्य रूप से आगे बढ़ें', detail: 'अभी किसी आपात कदम की आवश्यकता नहीं है।' },
          { title: 'सावधान रहें', detail: 'यदि आगे अचानक कुछ बदले तो तुरंत दोबारा जांचें।' },
          { title: 'कभी भी फिर जांचें', detail: 'कोई भी संदेह होने पर यहाँ वापस आकर जांच कर सकते हैं।' },
        ],
        cooldown: 0,
      },
    },
  };

  const chosen = copyBySeverity[payload.language][severity];

  return {
    id: `res-${Date.now()}`,
    severity,
    score: chosen.score,
    headline: chosen.headline,
    plainSummary: chosen.summary,
    calmingInstruction: chosen.calming,
    signals: chosen.signals,
    detectedReasons: chosen.reasons,
    recommendedActions: chosen.actions,
    cooldownSeconds: chosen.cooldown,
    technicalDetails: {
      modelUsed: 'Template Preview (Add GEMINI_API_KEY in .env)',
      latencyMs,
      payloadSha256,
      inputMode: inputChannels || 'Text',
      rawReasoning:
        'Preview fallback ran because GEMINI_API_KEY is not configured yet. Real payload SHA-256 and multimodal attachment counts were computed live.',
    },
    isPreviewMode: true,
  };
}

export async function runAnalysis(payload: AnalyzePayload): Promise<AnalysisResult> {
  const startedAt = performance.now();
  const hashSeed = [
    payload.text.trim(),
    ...payload.attachments.map(
      (a) => `${a.kind}:${a.name}:${a.sizeBytes}:${a.base64Data?.slice(0, 64) || a.videoFrames?.[0]?.slice(0, 64) || ''}`,
    ),
  ]
    .filter(Boolean)
    .join('|');

  const payloadSha256 = await sha256Payload(hashSeed);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25000);

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: payload.text,
        language: payload.language,
        systemPrompt: buildDomainPrompt(payload.language),
        attachments: payload.attachments.map((a) => ({
          kind: a.kind,
          name: a.name,
          mimeType: a.mimeType,
          base64Data: a.base64Data,
          videoFrames: a.videoFrames,
          textSnippet: a.textSnippet,
        })),
      }),
    });

    const data = await resp.json().catch(() => null);
    const latencyMs = Math.max(12, Math.round(performance.now() - startedAt));

    if (!resp.ok) {
      throw new Error((data && data.error) || `Server returned HTTP ${resp.status}`);
    }

    if (!data || data.previewMode) {
      return buildPreviewFallback(payload, payloadSha256, latencyMs);
    }

    const inputChannels = [
      payload.text.trim() ? 'Text' : null,
      ...payload.attachments.map((a) => a.kind.toUpperCase()),
    ]
      .filter(Boolean)
      .join(' + ');

    return {
      id: `res-${Date.now()}`,
      severity: data.severity || 'caution',
      score: typeof data.score === 'number' ? data.score : 50,
      headline: String(data.headline || 'Review carefully'),
      plainSummary: String(data.plainSummary || ''),
      calmingInstruction: String(data.calmingInstruction || ''),
      signals: Array.isArray(data.signals) ? data.signals.slice(0, 3) : [],
      detectedReasons: Array.isArray(data.detectedReasons) ? data.detectedReasons : [],
      recommendedActions: Array.isArray(data.recommendedActions) ? data.recommendedActions : [],
      cooldownSeconds: typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 60,
      technicalDetails: {
        modelUsed: String(data.modelUsed || 'gemini-2.5-flash'),
        latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : latencyMs,
        payloadSha256,
        inputMode: inputChannels || 'Text',
        rawReasoning: String(data.rawReasoning || ''),
      },
      isPreviewMode: false,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
