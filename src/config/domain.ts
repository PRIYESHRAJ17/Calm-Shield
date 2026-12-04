import { getActivePack } from '../engine/packs/index.ts';
import type { ConstraintFlags, PackId } from '../engine/types.ts';
import type {
  GuidanceItem,
  LanguageCode,
  PresetSample,
  PrivacyScopeItem,
} from '../types/analysis.ts';

// ============================================================================
// === SATURDAY 10:30 AM RETARGETING POINT ====================================
// 1. Pick ACTIVE_PACK_ID ('generalFraudShield' | 'voiceCloneCall' |
//    'videoImpersonation' | 'elderCopilot' | 'postScamContainment')
// 2. Paste verbatim Problem Statement, Challenge, Example & Constraints into PS_CONTEXT_SLOT
// 3. Flip any RUNTIME_CONSTRAINTS if required by the PS
// ============================================================================

export const ACTIVE_PACK_ID: PackId = 'generalFraudShield';

export const PS_CONTEXT_SLOT = '';

export const RUNTIME_CONSTRAINTS: ConstraintFlags = {
  noDataStorage: true,
  mustWorkOffline: false,
  mustCiteSource: false,
};

export const APP_CONFIG = {
  brandName: 'Calm Shield',
  quickSupportHref: '#guidance',
  defaultCooldownSeconds: 90,
} as const;

const activePack = getActivePack(ACTIVE_PACK_ID);

export const TEMPLATE_PRESETS: PresetSample[] = activePack.presets.map((p) => ({
  id: p.id,
  severityHint: p.severityHint,
  label: p.label,
  text: p.text,
}));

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

export const DEFAULT_SYSTEM_PROMPT = activePack.promptBlocks.role;

export function buildDomainPrompt(language: LanguageCode): string {
  return `${DEFAULT_SYSTEM_PROMPT} Respond in ${language}.`;
}
