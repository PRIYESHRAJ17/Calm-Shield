import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const elderCopilotPack: Pack = {
  id: 'elderCopilot',
  title: {
    en: 'Elderly Panic-Call Co-Pilot',
    hinglish: 'Buzurgon Ke Liye Shant Sahayak',
    hi: 'वरिष्ठ नागरिकों के लिए शांत सहायक',
  },
  userPersona: 'An anxious senior citizen on a scary call who needs ultra-simple, warm, zero-jargon steps and one-tap family help.',
  allowedSituations: [
    'ongoing_call',
    'suspicious_message',
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    urgency_pressure: 22,
    isolation_secrecy: 26,
    remote_access: 36,
  },
  promptBlocks: {
    role: 'You are a warm, respectful, ultra-calm family co-pilot helping an elderly person who feels frightened or confused.',
    tactics:
      'Use very short Grade-4/5 sentences with zero technical terms (explain "screen share/AnyDesk" simply as "someone controlling your phone"). Emphasize hanging up and calling a child/trusted family member.',
    facts: SHARED_FACTS,
    calibration: SHARED_CALIBRATION,
    outputRules: `${SHARED_OUTPUT_RULES}\n- Keep every sentence under 14 words where possible so Read Aloud sounds calm and easy to follow.`,
  },
  questionStrategy: {
    en: [
      'Tell the caller: "I will check with my family first" and notice if they get angry or stop you.',
      'Press the red button to end the call, then call your son, daughter, or trusted family member on their saved number.',
    ],
    hinglish: [
      'Caller se bolein: "Main pehle apne ghar walon se poochhunga" aur dekhein kya woh gussa hote hain.',
      'Laal button dabakar call kaatein, phir apne bete, beti ya trusted member ko saved number par phone karein.',
    ],
    hi: [
      'कॉल करने वाले से कहें: "मैं पहले अपने परिवार से पूछूँगा" और देखें कि क्या वे आपको रोकते हैं।',
      'लाल बटन दबाकर कॉल काटें, फिर अपने बेटे, बेटी या भरोसेमंद परिजन को सेव नंबर पर फोन करें।',
    ],
  },
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: {
        en: 'Pension / KYC Scare Call',
        hinglish: 'Pension / KYC Dar Call',
        hi: 'पेंशन / केवाईसी डर कॉल',
      },
      text: {
        en: 'Bank caller saying pension will stop in 15 minutes unless I install AnyDesk and tell them the 9-digit code and OTP.',
        hinglish: 'Bank se bolkar keh rahe hain ki 15 minute mein pension ruk jayegi, AnyDesk install karke code aur OTP batao.',
        hi: 'बैंक से बोलकर कह रहे हैं कि 15 मिनट में पेंशन रुक जाएगी, एनीडेस्क इंस्टॉल करके कोड और ओटीपी बताएं।',
      },
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: {
        en: 'Electricity Bill Threat',
        hinglish: 'Bijli Katne Ki Dhamki',
        hi: 'बिजली कटने की धमकी',
      },
      text: {
        en: 'SMS saying electricity power will be disconnected tonight at 9:30 PM because last bill was not updated. Call mobile number.',
        hinglish: 'SMS aaya hai ki raat 9:30 baje bijli kat jayegi kyunki pichhla bill update nahi hua, is mobile number par call karein.',
        hi: 'एसएमएस आया है कि आज रात 9:30 बजे बिजली कट जाएगी क्योंकि पिछला बिल अपडेट नहीं है, दिए मोबाइल नंबर पर कॉल करें।',
      },
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: {
        en: 'Hospital Appointment',
        hinglish: 'Hospital Reminder',
        hi: 'अस्पताल अपॉइंटमेंट',
      },
      text: {
        en: 'Reminder: Your eye checkup appointment is tomorrow at 10:30 AM with Dr. Sharma. No payment or OTP needed.',
        hinglish: 'Reminder: Kal subah 10:30 baje Dr. Sharma ke saath aapka eye checkup appointment hai.',
        hi: 'रिमाइंडर: कल सुबह 10:30 बजे डॉ. शर्मा के साथ आपकी आँखों की जांच का समय तय है। किसी ओटीपी या भुगतान की ज़रूरत नहीं।',
      },
    },
  ],
  uiCopy: {
    idleSubtitle: {
      en: 'You are safe to pause. Record the call on speaker or type a few words for calm, clear help.',
      hinglish: 'Aap bilkul aaram se ruk sakte hain. Speaker par record karein ya thoda likhein, hum saath hain.',
      hi: 'आप आराम से रुक सकते हैं। कॉल स्पीकर पर रिकॉर्ड करें या कुछ शब्द लिखें, हम शांत मदद देंगे।',
    },
  },
};
