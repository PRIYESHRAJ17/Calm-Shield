import type {
  GuidanceItem,
  LanguageCode,
  PresetSample,
  PrivacyScopeItem,
} from '../types/analysis';

// ============================================================================
// === SATURDAY 11:00 AM CUSTOMIZATION POINT ==================================
// Everything domain-specific lives here so the template stays 100% generic
// until the sealed problem statement is revealed at kickoff.
// ============================================================================

export const APP_CONFIG = {
  brandName: 'Calm Shield',
  quickSupportHref: '#guidance',
  defaultCooldownSeconds: 90,
} as const;

export const TEMPLATE_PRESETS: PresetSample[] = [
  {
    id: 'sample-high',
    severityHint: 'high',
    label: {
      en: 'High Priority Sample',
      hinglish: 'High Priority Sample',
      hi: 'तत्काल जांच नमूना',
    },
    text: {
      en: 'Sample input requiring immediate pause: claims urgent deadline within 10 minutes, asks to stay isolated and act right away without verifying independently.',
      hinglish: 'Sample input jisme turant rukne ki zaroorat hai: 10 minute ki urgent deadline aur kisi se baat na karke turant action lene ka pressure.',
      hi: 'तुरंत रुकने वाला नमूना संदेश: 10 मिनट की समय-सीमा का दबाव डालकर बिना जांचे तुरंत कदम उठाने के लिए कह रहा है।',
    },
  },
  {
    id: 'sample-caution',
    severityHint: 'caution',
    label: {
      en: 'Needs Review Sample',
      hinglish: 'Verify Karne Wala Sample',
      hi: 'संदिग्ध जांच नमूना',
    },
    text: {
      en: 'Sample input with mixed signals: includes an unfamiliar external link and requests an unusual confirmation step before proceeding.',
      hinglish: 'Mixed signals wala sample: ek anjaan external link aur unusual verification step maang raha hai.',
      hi: 'मिश्रित संकेतों वाला नमूना: एक अनजान बाहरी लिंक और असामान्य पुष्टि करने का अनुरोध शामिल है।',
    },
  },
  {
    id: 'sample-safe',
    severityHint: 'safe',
    label: {
      en: 'Safe Control Sample',
      hinglish: 'Safe Control Sample',
      hi: 'सुरक्षित नियंत्रण नमूना',
    },
    text: {
      en: 'Sample routine informational notice with no pressure, no secrecy demand, and standard official self-service instructions.',
      hinglish: 'Normal informational notice jisme koi pressure, secrecy ya jaldi baazi nahi hai.',
      hi: 'सामान्य सूचनात्मक संदेश जिसमें कोई दबाव, गोपनीयता की मांग या जल्दबाज़ी नहीं है।',
    },
  },
];

export const PRIVACY_SCOPES: PrivacyScopeItem[] = [
  {
    id: 'session-only',
    title: {
      en: 'Current Check Input',
      hinglish: 'Abhi Ka Check Input',
      hi: 'वर्तमान जांच सामग्री',
    },
    description: {
      en: 'Only the text, voice clip, image, or video frames you explicitly submit are inspected during this session.',
      hinglish: 'Sirf wahi text, audio, photo ya video frames check hote hain jo aap abhi khud submit karte hain.',
      hi: 'केवल वही टेक्स्ट, आवाज़, फ़ोटो या वीडियो फ़्रेम जांचे जाते हैं जिन्हें आप अभी स्वयं भेजते हैं।',
    },
    badgeActive: {
      en: 'Session Only',
      hinglish: 'Sirf Is Session Mein',
      hi: 'केवल इस सत्र में',
    },
    badgeOff: {
      en: 'Paused',
      hinglish: 'Ruka Hua',
      hi: 'रुका हुआ',
    },
    defaultEnabled: true,
  },
  {
    id: 'device-files',
    title: {
      en: 'Background Device Files & Contacts',
      hinglish: 'Device Ke Files Aur Contacts',
      hi: 'फ़ोन की फ़ाइलें और संपर्क',
    },
    description: {
      en: 'Never accessed automatically in the background. You stay in complete control of every upload.',
      hinglish: 'Background mein kabhi access nahi hota. Har upload aapke control mein rehta hai.',
      hi: 'बैकग्राउंड में कभी भी उपयोग नहीं किया जाता। हर अपलोड पूरी तरह आपके नियंत्रण में रहता है।',
    },
    badgeActive: {
      en: 'Allowed',
      hinglish: 'Allowed',
      hi: 'अनुमति है',
    },
    badgeOff: {
      en: 'Blocked',
      hinglish: 'Blocked',
      hi: 'पूरी तरह बंद',
    },
    defaultEnabled: false,
    locked: true,
  },
  {
    id: 'external-training',
    title: {
      en: 'Public Model Training',
      hinglish: 'Public AI Training',
      hi: 'सार्वजनिक एआई प्रशिक्षण',
    },
    description: {
      en: 'Your private uploads are kept out of public training loops and local browser memory resets on clear.',
      hinglish: 'Aapke private uploads kisi public training mein use nahi hote.',
      hi: 'आपकी निजी सामग्री का उपयोग किसी सार्वजनिक प्रशिक्षण में नहीं किया जाता।',
    },
    badgeActive: {
      en: 'Allowed',
      hinglish: 'Allowed',
      hi: 'अनुमति है',
    },
    badgeOff: {
      en: 'Blocked',
      hinglish: 'Blocked',
      hi: 'पूरी तरह बंद',
    },
    defaultEnabled: false,
    locked: true,
  },
];

export const GUIDANCE_ITEMS: GuidanceItem[] = [
  {
    index: '001',
    question: {
      en: 'What should I share first when I feel rushed or unsure?',
      hinglish: 'Jab samajh na aaye ya jaldi ka pressure ho toh sabse pehle kya share karein?',
      hi: 'जब घबराहट या जल्दबाज़ी का दबाव हो तो सबसे पहले क्या साझा करें?',
    },
    answer: {
      en: 'Paste the message, record a quick voice clip on speaker, or attach a screenshot or short video clip right at the top. You do not need technical words—just share what happened.',
      hinglish: 'Upar diye box mein message paste karein, speaker par voice record karein, ya screenshot/video lagayein. Koi technical terms ki zaroorat nahi hai.',
      hi: 'ऊपर दिए बॉक्स में संदेश पेस्ट करें, स्पीकर पर आवाज़ रिकॉर्ड करें, या स्क्रीनशॉट/वीडियो जोड़ें। किसी तकनीकी शब्द की आवश्यकता नहीं है।',
    },
  },
  {
    index: '002',
    question: {
      en: 'Why does the result show a calm pause timer before action?',
      hinglish: 'Action se pehle calm pause timer kyun dikhta hai?',
      hi: 'कार्रवाई से पहले शांत विराम टाइमर क्यों दिखाई देता है?',
    },
    answer: {
      en: 'High-pressure situations rely on panic and rushed decisions. A brief guided pause gives you space to breathe, verify through an independent channel, and avoid irreversible mistakes.',
      hinglish: 'Pressure situations mein log ghabrahat mein galat kadam utha lete hain. Chhota pause aapko saans lene aur alag se verify karne ka mauka deta hai.',
      hi: 'दबाव की स्थिति में लोग घबराहट में गलत कदम उठा लेते हैं। एक छोटा विराम आपको शांत होकर स्वतंत्र रूप से जांचने का समय देता है।',
    },
  },
  {
    index: '003',
    question: {
      en: 'Can someone who is not tech-savvy use voice and read-aloud?',
      hinglish: 'Kya non-tech log bina typing ke sirf bolkar aur sunkar use kar sakte hain?',
      hi: 'क्या बिना तकनीकी जानकारी वाले लोग केवल बोलकर और सुनकर इसका उपयोग कर सकते हैं?',
    },
    answer: {
      en: 'Yes. Tap the large microphone button to record live audio, then tap Speak Result to hear the plain-language guidance read aloud in English, Hinglish, or Hindi.',
      hinglish: 'Haan. Bada mic button dabakar live audio record karein aur Speak Result dabakar saaf bhasha mein salah sunein.',
      hi: 'हाँ। बड़ा माइक बटन दबाकर सीधे आवाज़ रिकॉर्ड करें और परिणाम सुनें बटन दबाकर सरल भाषा में सलाह सुनें।',
    },
  },
  {
    index: '004',
    question: {
      en: 'Where can I inspect the AI model details and payload verification?',
      hinglish: 'AI model details aur payload hash verification kahan dekh sakte hain?',
      hi: 'एआई मॉडल विवरण और पेलोड सत्यापन हैश कहाँ देख सकते हैं?',
    },
    answer: {
      en: 'Every result keeps technical diagnostics tucked inside Inspect Technical Details so everyday users stay calm, while reviewers can verify model latency, input mode, and SHA-256 payload hashes.',
      hinglish: 'Har result mein technical details ek alag button ke andar hoti hain taaki aam user confuse na ho aur reviewers model latency aur SHA-256 hash check kar sakein.',
      hi: 'हर परिणाम में तकनीकी विवरण अलग संवाद में रखे गए हैं ताकि आम उपयोगकर्ता भ्रमित न हों और समीक्षक मॉडल व SHA-256 हैश देख सकें।',
    },
  },
];

export const DEFAULT_SYSTEM_PROMPT = `You are a calm, protective multimodal AI assistant helping an ordinary, possibly anxious user evaluate an input (text, voice audio, image, or video frames).
Return STRICT JSON matching this exact schema (no markdown fences):
{
  "severity": "safe" | "caution" | "high",
  "score": number (0 to 100),
  "headline": "Short plain-language headline (max 8 words)",
  "plainSummary": "2 clear, empathetic sentences without technical jargon",
  "calmingInstruction": "1 concrete, reassuring instruction for what to do right now",
  "signals": [
    { "label": "Short Label", "value": "Concise finding (max 4 words)", "tone": "safe" | "caution" | "danger" | "neutral" },
    { "label": "Short Label", "value": "Concise finding (max 4 words)", "tone": "safe" | "caution" | "danger" | "neutral" },
    { "label": "Short Label", "value": "Concise finding (max 4 words)", "tone": "safe" | "caution" | "danger" | "neutral" }
  ],
  "detectedReasons": ["Plain reason 1", "Plain reason 2", "Plain reason 3"],
  "recommendedActions": [
    { "title": "Step 1 title", "detail": "Plain step 1 instruction" },
    { "title": "Step 2 title", "detail": "Plain step 2 instruction" },
    { "title": "Step 3 title", "detail": "Plain step 3 instruction" }
  ],
  "cooldownSeconds": number (0 for safe, 60 for caution, 90 for high),
  "rawReasoning": "Concise technical reasoning for reviewers"
}
Always respond in the user's requested language mode (` +
  `'en' = clear Indian English, 'hinglish' = natural everyday Hinglish, 'hi' = clear simple Hindi in Devanagari).`;

export function buildDomainPrompt(language: LanguageCode): string {
  const langRule =
    language === 'hi'
      ? 'Respond in clear, simple Hindi (Devanagari script) for every human-facing field.'
      : language === 'hinglish'
      ? 'Respond in natural, easy-to-read Hinglish (Roman script) for every human-facing field.'
      : 'Respond in clear, calm, plain English for every human-facing field.';
  return `${DEFAULT_SYSTEM_PROMPT}\nLanguage requirement: ${langRule}`;
}
