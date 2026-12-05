import { getActivePack } from '../engine/packs/index.ts';
import type { ConstraintFlags, PackId } from '../engine/types.ts';
import type {
  GuidanceItem,
  LanguageCode,
  PresetSample,
  PrivacyScopeItem,
} from '../types/analysis.ts';

// ============================================================================
// === STAGE 02 (THE HOOK) DOMAIN CONFIGURATION ===============================
// 1. Active pack: 'generalFraudShield'
// 2. PS_CONTEXT_SLOT holds the Stage 02 Hook mandate
// 3. RUNTIME_CONSTRAINTS enforces session-only, zero-storage behavior
// ============================================================================

export const ACTIVE_PACK_ID: PackId = 'generalFraudShield';

export const PS_CONTEXT_SLOT =
  'Stage 02 (The Hook): Break scammer trust-building and panic tactics—fake official names, AI-cloned voices or faces, urgent deadlines, stay-on-line isolation, and secrecy demands—before money or personal data moves. Built for scared, rushed, non-tech-savvy users including elderly parents, first-time smartphone users, students, and job seekers.';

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

export const SCENARIO_PRESETS: PresetSample[] = activePack.presets.map((p) => ({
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
      en: 'Why do callers demand secrecy and urgent deadlines?',
      hinglish: 'Callers raaz rakhne aur turant deadline ka pressure kyun daalte hain?',
      hi: 'कॉल करने वाले गोपनीयता और तुरंत समय-सीमा का दबाव क्यों डालते हैं?',
    },
    answer: {
      en: 'Scammers use 10-minute deadlines, arrest threats, and "tell nobody" rules to keep you isolated so a family member cannot spot the lie before money or OTPs move.',
      hinglish: 'Scammers 10-minute deadline, arrest ki dhamki aur "kisi ko mat batana" bolkar aapko akela karte hain taaki koi gharwala jhooth pakad na sake.',
      hi: 'धोखेबाज़ 10 मिनट की समय-सीमा, गिरफ्तारी की धमकी और "किसी को न बताने" का दबाव डालकर आपको अलग-थलग करते हैं ताकि परिवार सच्चाई न पकड़ पाए।',
    },
  },
  {
    index: '002',
    question: {
      en: 'How can I verify a cloned voice or fake official call?',
      hinglish: 'Cloned voice ya nakli officer call ko kaise verify karein?',
      hi: 'क्लोन आवाज़ या नकली अधिकारी कॉल की जांच कैसे करें?',
    },
    answer: {
      en: 'Hang up on the incoming call or video. Ask a private family memory question, or call back independently using your saved contact or the number on your bank card.',
      hinglish: 'Aane wali call ya video kaatein. Ghar ka koi private sawaal poochein, ya khud apne saved number ya bank card ke peeche wale number par call karein.',
      hi: 'आने वाली कॉल या वीडियो काटें। परिवार की कोई निजी बात पूछें, या अपने सेव किए नंबर अथवा बैंक कार्ड के पीछे लिखे नंबर पर स्वयं कॉल करें।',
    },
  },
  {
    index: '003',
    question: {
      en: 'Why does the 90-second pause break panic before acting?',
      hinglish: 'Action se pehle 90-second ka calm pause ghabrahat kaise todta hai?',
      hi: 'कार्रवाई से पहले 90 सेकंड का शांत विराम घबराहट कैसे तोड़ता है?',
    },
    answer: {
      en: 'Scam hooks rely on stay-on-line panic so you act without thinking. A 90-second pause plus voice Read Aloud helps anyone calm down and verify safely—no typing needed.',
      hinglish: 'Scam hooks lagatar call par rakh kar ghabrahat failate hain. 90-second pause aur Read Aloud aapko shant hokar alag se verify karne ka mauka deta hai.',
      hi: 'धोखाधड़ी की चाल लगातार कॉल पर रखकर घबराहट बढ़ाती है। 90 सेकंड का विराम और बोलकर सुनने की सुविधा आपको शांत होकर सही जांच करने का समय देती है।',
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
