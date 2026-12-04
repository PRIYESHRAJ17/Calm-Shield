import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const voiceCloneCallPack: Pack = {
  id: 'voiceCloneCall',
  title: {
    en: 'AI Voice-Clone Family Emergency',
    hinglish: 'AI Voice-Clone Family Emergency',
    hi: 'एआई आवाज़ नकल (परिवार आपात) जांच',
  },
  userPersona: 'A parent or family member receiving a panicked call claiming a loved one is in an accident, hospital, or custody.',
  allowedSituations: [
    'ongoing_call',
    'suspicious_media',
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    family_emergency: 26,
    isolation_secrecy: 26,
    callback_refusal: 26,
  },
  promptBlocks: {
    role: 'You are Calm Shield protecting a panicked family member from suspected AI voice-clone emergency scams.',
    tactics:
      'Focus on: emotional panic ("Mom/Dad I met with an accident"), demands for immediate UPI/bail transfer, secrecy ("don\'t tell anyone else"), and refusal to let you hang up and call the relative\'s saved number. Note honest limits on voice cues.',
    facts: SHARED_FACTS,
    calibration: `${SHARED_CALIBRATION}\n- A real relative calling from a saved number without secrecy or payment pressure should remain safe/mild caution.`,
    outputRules: SHARED_OUTPUT_RULES,
  },
  schemaExtrasHint: 'Optional extras: { "voiceCueSummary": string, "outOfBandCheckTarget": "saved_relative_number" }',
  questionStrategy: {
    en: [
      'Ask a childhood or family inside-joke question that could never appear on Instagram or in a phone-number leak.',
      'Hang up right now and call your relative directly on their saved number (or message another family member to check where they are).',
    ],
    hinglish: [
      'Koi aisi ghar ki purani yaad ya nick-name poochein jo social media par kabhi na ho.',
      'Abhi call kaat kar apne relative ke saved number par seedha call karein ya ghar ke kisi aur member se confirm karein.',
    ],
    hi: [
      'परिवार की कोई ऐसी पुरानी निजी बात या घर का नाम पूछें जो सोशल मीडिया पर कभी न रही हो।',
      'अभी कॉल काटें और अपने परिजन के सेव किए हुए नंबर पर सीधे फोन करें या परिवार के किसी दूसरे सदस्य से पुष्टि करें।',
    ],
  },
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: {
        en: 'Voice Clone Panic Sample',
        hinglish: 'Voice Clone Panic Sample',
        hi: 'आवाज़ नकल आपात नमूना',
      },
      text: {
        en: 'Papa please help, I met with an accident! My phone broke so calling from an officer phone. Don\'t tell Mom, stay on the call and send Rs 35,000 UPI right now for hospital/police clearance.',
        hinglish: 'Papa bachao, mera accident ho gaya hai! Phone toot gaya isliye naye number se bol raha hoon. Mummy ko mat batana, call mat katna aur abhi 35,000 UPI bhej do.',
        hi: 'पापा बचाओ, मेरा एक्सीडेंट हो गया है! मेरा फोन टूट गया इसलिए दूसरे नंबर से बोल रहा हूँ। मम्मी को मत बताना, फोन मत काटना और अभी 35,000 रुपये यूपीआई भेज दो।',
      },
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: {
        en: 'Unknown Number Claim',
        hinglish: 'Anjaan Number Daava',
        hi: 'अनजान नंबर दावा',
      },
      text: {
        en: 'Hi, this is your cousin calling from a temporary SIM because my battery died. Can we talk quickly?',
        hinglish: 'Hi, main tumhara cousin naye temporary number se call kar raha hoon kyunki battery khatam ho gayi.',
        hi: 'नमस्ते, मैं आपका रिश्तेदार अस्थायी नंबर से बोल रहा हूँ क्योंकि मेरी बैटरी खत्म हो गई है।',
      },
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: {
        en: 'Safe Family Call',
        hinglish: 'Safe Family Call',
        hi: 'सुरक्षित परिवार कॉल',
      },
      text: {
        en: 'Hey, calling from my saved number. Traffic is heavy today, will reach home by 8 PM for dinner.',
        hinglish: 'Saved number se call kar raha hoon. Aaj traffic zyada hai, raat 8 baje ghar pahunchunga.',
        hi: 'सेव किए नंबर से बात हो रही है। आज ट्रैफिक ज़्यादा है, रात 8 बजे तक घर पहुँचूँगा।',
      },
    },
  ],
  uiCopy: {
    idleSubtitle: {
      en: 'Put the caller on speaker or describe what they are saying—we will help you verify safely.',
      hinglish: 'Call ko speaker par rakhein ya jo woh keh rahe hain likhein—hum safe tareeke se verify karwayenge.',
      hi: 'कॉल को स्पीकर पर रखें या जो कहा जा रहा है लिखें—हम सुरक्षित जांच में मदद करेंगे।',
    },
  },
};
