import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const videoImpersonationPack: Pack = {
  id: 'videoImpersonation',
  title: {
    en: 'AI Face / Video Impersonation',
    hinglish: 'AI Video / Chehra Nakal Jaanch',
    hi: 'एआई चेहरा / वीडियो नकल जांच',
  },
  userPersona: 'A user facing a suspicious video call (fake police/CBI/boss) or an investment reel featuring a celebrity.',
  allowedSituations: [
    'suspicious_media',
    'ongoing_call',
    'suspicious_message',
    'already_paid',
    'already_shared_info',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    digital_arrest: 34,
    authority_impersonation: 24,
    too_good_to_be_true: 22,
  },
  promptBlocks: {
    role: 'You are Calm Shield evaluating suspected AI face-swap video calls (fake police/CBI/boss) or celebrity investment deepfake clips.',
    tactics:
      'Identify fake police uniform/station backdrops, "digital arrest" video interrogation, boss urgent wire/gift-card asks, or celebrity guaranteed-return reels. Always explain honestly what video cues are weak and what behavioral cues are strong.',
    facts: SHARED_FACTS,
    calibration: `${SHARED_CALIBRATION}\n- For silent video frames, explicitly state that audio could not be checked and never make claims about voice authenticity.`,
    outputRules: SHARED_OUTPUT_RULES,
  },
  schemaExtrasHint: 'Optional extras: { "videoActionChallenge": string }',
  questionStrategy: {
    en: [
      'On a live video call, ask them to turn their head sideways and pass a hand slowly across their face (weak signal only, not proof).',
      'End the call and verify on the official public police/office helpline or your boss\'s saved phone number.',
    ],
    hinglish: [
      'Live video call par unhe chehra side ghumane aur haath chehre ke saamne le jaane ko kahein (sirf ek chhota sanket, saboot nahi).',
      'Call band karein aur official public office number ya boss ke saved number par khud confirm karein.',
    ],
    hi: [
      'लाइव वीडियो कॉल पर उनसे चेहरा बगल में घुमाने और चेहरे के सामने हाथ ले जाने को कहें (यह केवल हल्का संकेत है, पक्का सबूत नहीं)।',
      'कॉल बंद करें और आधिकारिक पब्लिक नंबर या अपने बॉस के सेव किए गए नंबर पर स्वयं पुष्टि करें।',
    ],
  },
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: {
        en: 'Fake Officer Video Call',
        hinglish: 'Nakli Police Video Call',
        hi: 'नकली अधिकारी वीडियो कॉल',
      },
      text: {
        en: 'Video call in police uniform saying "Supreme Court arrest warrant issued, keep camera on, close your room door, transfer verification deposit now."',
        hinglish: 'Police uniform mein video call par keh rahe hain ki digital arrest warrant nikla hai, camera on rakho aur verification deposit bhejo.',
        hi: 'पुलिस वर्दी में वीडियो कॉल पर कह रहे हैं कि गिरफ्तारी वारंट है, कैमरा चालू रखो और वेरिफिकेशन राशि भेजो।',
      },
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: {
        en: 'Celebrity Promo Clip',
        hinglish: 'Celebrity Investment Clip',
        hi: 'सेलिब्रिटी निवेश क्लिप',
      },
      text: {
        en: 'Short video reel claiming a famous business leader launched a 200% guaranteed daily profit app. Download APK link in bio.',
        hinglish: 'Ek viral video reel mein famous leader ke naam se 200% guaranteed profit app aur APK download link dikhaya ja raha hai.',
        hi: 'एक वीडियो रील में प्रसिद्ध व्यक्ति के नाम पर 200% गारंटीड मुनाफे वाले ऐप का एपीके लिंक दिखाया जा रहा है।',
      },
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: {
        en: 'Normal Work Video Call',
        hinglish: 'Normal Office Video Call',
        hi: 'सामान्य कार्यालय वीडियो कॉल',
      },
      text: {
        en: 'Scheduled team video meeting from our company calendar asking to share the routine slide deck before 4 PM.',
        hinglish: 'Company calendar ki normal video meeting hai jisme 4 baje se pehle routine presentation file bhejne ko kaha gaya.',
        hi: 'कंपनी कैलेंडर की नियमित वीडियो मीटिंग है जिसमें शाम 4 बजे से पहले सामान्य प्रेजेंटेशन फ़ाइल साझा करने को कहा गया है।',
      },
    },
  ],
  uiCopy: {
    idleSubtitle: {
      en: 'Attach a short video clip or screenshot—we assess visible cues honestly without false certainty.',
      hinglish: 'Chhota video clip ya screenshot lagayein—hum imaandari se bina galat daave ke check karenge.',
      hi: 'छोटा वीडियो क्लिप या स्क्रीनशॉट जोड़ें—हम बिना किसी झूठे दावे के ईमानदारी से जांच करेंगे।',
    },
  },
};
