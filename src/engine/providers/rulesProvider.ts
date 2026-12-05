import { buildActionPlan } from '../actions.ts';
import type {
  DeepfakeLevel,
  Evidence,
  LanguageCode,
  ObservationItem,
  Pack,
  RawModelResult,
  SignalReport,
  Verdict,
} from '../types.ts';

function pickCopy(
  verdict: Verdict,
  language: LanguageCode,
  situation: SignalReport['detectedSituation'],
): { headline: string; summary: string; calm: string } {
  if (situation === 'already_paid' || situation === 'already_shared_info') {
    if (language === 'hi') {
      return {
        headline: 'रुकें — अभी अपना बैंक और 1930 सुरक्षित करें',
        summary:
          'यदि पैसे कट गए हैं या ओटीपी/ऐप साझा हो गया है, तो तुरंत कॉल काटकर बैंक और 1930 पर सूचना दें। कोई भी अतिरिक्त "रिफंड शुल्क" न भेजें।',
        calm: 'घबराएं नहीं। अभी सबसे पहला कदम कॉल बंद करके कार्ड के पीछे वाले नंबर पर बैंक को सूचित करना है।',
      };
    }
    if (language === 'hinglish') {
      return {
        headline: 'Rukiye — abhi bank aur 1930 par report karein',
        summary:
          'Agar paise kat chuke hain ya OTP/app share ho gaya hai, toh turant call kaat kar bank aur 1930 par khabar karein. Koi bhi "refund fee" dobara na bhejein.',
        calm: 'Ghabrayein nahi. Sabse pehle call band karein aur apne bank card ke peeche wale number par phone karein.',
      };
    }
    return {
      headline: 'Stop contact — freeze bank & call 1930 now',
      summary:
        'Since money or sensitive access was already shared, stop talking to the caller and alert your bank and 1930 immediately. Never pay any extra "refund fee".',
      calm: 'Stay steady and act in order: hang up, call your bank card-back number, and call 1930.',
    };
  }

  if (verdict === 'high') {
    if (language === 'hi') {
      return {
        headline: 'अभी रुकें — यह धोखाधड़ी का तेज़ संकेत है',
        summary:
          'इसमें घबराहट, गोपनीयता, या पैसे/ओटीपी/स्क्रीन-शेयर की मांग जैसे स्पष्ट खतरे के संकेत हैं। कोई भी पुलिस, सीबीआई या आरबीआई वीडियो कॉल पर गिरफ्तारी या वेरिफिकेशन जमा नहीं मांगता।',
        calm: 'गहरी सांस लें। 90 सेकंड रुकें, कॉल काटें और अपने परिवार या आधिकारिक नंबर से अलग जांच करें।',
      };
    }
    if (language === 'hinglish') {
      return {
        headline: 'Abhi rukiye — yeh scam ka tez sanket hai',
        summary:
          'Ismein jaldi baazi, secrecy ya paise/OTP/screen-share ki maang jaise pakke khatre ke sanket mile hain. Koi bhi police, CBI ya RBI video call par arrest ya paisa nahi maangti.',
        calm: 'Gehri saans lein. 90 second rukein, call kaatein aur apne family member ya official number par khud confirm karein.',
      };
    }
    return {
      headline: 'Pause right now — strong scam pressure detected',
      summary:
        'This carries clear red flags such as urgency, secrecy, or a money, OTP, or remote-access demand. Real police, CBI, RBI, and banks never arrest over video calls or ask for verification transfers.',
      calm: 'Take a calm breath. Hang up or stop replying, wait 90 seconds, and verify on an independent saved number.',
    };
  }

  if (verdict === 'caution') {
    if (language === 'hi') {
      return {
        headline: 'सावधानी से जांचें — आगे बढ़ने से पहले पुष्टि करें',
        summary:
          'इसमें संदिग्ध संकेत या अनजान लिंक/अनुरोध मिला है जिसे बिना जांचे मानना सुरक्षित नहीं है। पैसे या जानकारी देने से पहले आधिकारिक माध्यम से स्वयं पुष्टि करें।',
        calm: 'जल्दबाज़ी न करें। सही प्रक्रिया में हमेशा शांत होकर जांचने का समय मिलता है।',
      };
    }
    if (language === 'hinglish') {
      return {
        headline: 'Dhyan se check karein — pehle alag se confirm karein',
        summary:
          'Ismein sandigdha link, anjaan request ya pressure ka sanket mila hai. Koi bhi paisa ya detail dene se pehle official website ya saved number par khud jaanchein.',
        calm: 'Jaldi baazi na karein. Sahi kaam mein hamesha verify karne ka poora samay milta hai.',
      };
    }
    return {
      headline: 'Double-check calmly before taking any step',
      summary:
        'Unverified links, urgency, or unusual requests appeared in what you shared. Confirm independently through an official app or saved number before clicking or paying.',
      calm: 'Do not rush. Legitimate banks and services always allow time for you to verify directly.',
    };
  }

  // SAFE
  if (language === 'hi') {
    return {
      headline: 'कोई तात्कालिक धोखाधड़ी संकेत नहीं मिला',
      summary:
        'दी गई सामग्री सामान्य और बिना दबाव वाली प्रतीत होती है। इसमें गोपनीयता, धमकी या असामान्य भुगतान मांग का कोई संकेत नहीं मिला।',
      calm: 'सब सामान्य दिखता है। फिर भी कभी किसी के साथ अपना ओटीपी या पिन साझा न करें।',
    };
  }
  if (language === 'hinglish') {
    return {
      headline: 'Koi khatre ka sanket nahi mila',
      summary:
        'Yeh message ya call normal aur bina kisi galat pressure wala lag raha hai. Ismein paise, secrecy ya OTP maangne ka koi khatra nahi dikha.',
      calm: 'Sab normal lag raha hai. Phir bhi apna OTP aur PIN hamesha sirf apne paas rakhein.',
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
  const language = evidence.language;
  const hasMediaOnlyNoText =
    !evidence.rawText.trim() &&
    !evidence.browserTranscript.trim() &&
    (evidence.hasAudio ||
      evidence.hasImage ||
      evidence.hasVideoFrames ||
      evidence.hasInlineVideoWithAudio);
  const verdict: Verdict = hasMediaOnlyNoText ? 'caution' : signals.floorVerdict;
  const situation = hasMediaOnlyNoText ? 'suspicious_media' : signals.detectedSituation;
  const copy = pickCopy(verdict, language, situation);
  if (hasMediaOnlyNoText) {
    if (language === 'hi') {
      copy.summary =
        'ऑफ़लाइन नियम केवल टेक्स्ट पढ़ सकते हैं और फ़ोटो, ऑडियो या वीडियो की सामग्री अपने आप नहीं सुन/देख सकते। कृपया संदेश लिखें या किसी विश्वसनीय व्यक्ति से पुष्टि करें।';
    } else if (language === 'hinglish') {
      copy.summary =
        'Offline mode bina text ke photo, audio ya video ki awaaz khud nahi padh sakta. Kripya jo kaha gaya woh likhein ya kisi bharosemand vyakti se confirm karein.';
    } else {
      copy.summary =
        'Offline rules cannot inspect raw photos, audio, or video without a transcript or message text. Please paste what was said or verify directly with someone you trust.';
    }
  }
  const actionPlan = buildActionPlan({
    situation,
    verdict,
    language,
    pack,
    headline: copy.headline,
    hasVideo: evidence.hasVideoFrames || evidence.hasInlineVideoWithAudio,
    isFamilyEmergency: signals.tactics.includes('family_emergency'),
  });

  const observations: ObservationItem[] = signals.matches.slice(0, 4).map((m) => ({
    modality: evidence.hasAudio ? 'audio' : evidence.hasImage ? 'image' : 'text',
    cue: `${m.label[language]} (${m.matchedTerms.slice(0, 2).join(', ')})`,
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

  const reasons = [...signals.plainReasons[language]];
  if (evidence.missingModalities.length > 0 && reasons.length < 4) {
    reasons.push(
      language === 'hi'
        ? 'मीडिया की सीमा: बिना ऑडियो/वीडियो के आवाज़ या चेहरे की नकल की जांच नहीं की जा सकती।'
        : language === 'hinglish'
          ? 'Media limit: bina audio/video ke awaaz ya chehre ke deepfake cues check nahi kiye ja sakte.'
          : 'Evidence gap: voice or video authenticity cannot be assessed without an audio/video clip.',
    );
  }

  const hasRegionalScript = /[\u0980-\u0DFF]/.test(evidence.rawText);
  const regionalNotice =
    hasRegionalScript && signals.matches.length === 0
      ? 'Regional Indian script detected; offline rules rely on universal links/numbers only—verify independently.'
      : null;

  return {
    situation,
    verdict,
    riskScore: hasMediaOnlyNoText ? 48 : signals.score,
    confidence: regionalNotice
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
    missingInfo: [...evidence.missingModalities, ...evidence.notices, ...(regionalNotice ? [regionalNotice] : [])],
    language,
  };
}
