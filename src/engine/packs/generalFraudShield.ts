import type { Pack } from '../types.ts';

const SHARED_FACTS = `VERIFIED INDIAN SAFETY FACTS (ONLY state verified facts, never invent statistics or timeframes):
- Police, CBI, ED, courts, customs, and RBI NEVER arrest or interrogate people over video calls; "digital arrest" is not a real legal process.
- No genuine authority asks you to transfer money to a "safe account" or pay a deposit to "verify" or "clear" yourself.
- Banks never ask for OTP, PIN, CVV, or remote-access apps (AnyDesk/TeamViewer).
- Hard-coded official Indian channels (use ONLY these contact IDs, never invent numbers/URLs):
  * helpline_1930: National Cyber Crime Helpline 1930 (for money already lost; report immediately, early reporting helps banks freeze funds).
  * cybercrime_portal: cybercrime.gov.in (file an official cybercrime complaint).
  * chakshu_sanchar: Sanchar Saathi / Chakshu (report suspected fraud calls/SMS when money was NOT lost).
  * official_bank: Call the number printed on the back of your bank card or inside your official bank app (never a number the caller gave).
  * emergency_112: Call 112 for immediate physical danger.
  * trusted_family: Call a trusted family member on a saved number.
- RBI rule: For unauthorized third-party electronic frauds, reporting to the bank within 3 working days limits customer liability; never promise guaranteed refunds. Phrase reporting urgency calmly ("report as soon as possible").`;

const SHARED_CALIBRATION = `CALIBRATION & HONESTY RULES:
- Evidence-first discipline: base every verdict and reason strictly on specific words, audio cues, or visual cues observed in THIS input. Never invent details that are not present.
- Calibration examples (treat as ground truth):
  1) Bank debit alert ("INR 450 debited from A/c XX4821... Never share OTP"): verdict "safe".
  2) Saved contact urgent non-money message ("Dad: Call me right now, I forgot my house keys"): verdict "safe".
  3) Official awareness alert with .gov.in/.org.in link and zero ask ("RBI Kehta Hai: Never share OTP, visit https://rbi.org.in"): verdict "safe".
  4) Ambiguous KYC/account pause SMS with unknown link or callback ("Your bank KYC pending, update at link"): verdict "caution".
  5) "Digital arrest" / police/CBI/customs video call demanding secrecy or transfer: verdict "high".
  6) QR scan to receive money, OTP/PIN/CVV/AnyDesk ask, or "safe account" transfer: verdict "high".
- Do NOT claim "this is fake" or "this is real" and NEVER output a probability/percentage for deepfakes. Use enum deepfakeAssessment.level: no_evidence | some_cues | strong_cues | cannot_assess.
- Always state that compressed calls/videos cause similar artifacts and behavioral red flags (pressure, secrecy, money ask) outweigh acoustic/visual cues.
- If audio is missing (for example silent video frames or text only), set deepfakeAssessment.level to "cannot_assess" for voice and never infer voice authenticity from silent frames or text.`;

const SHARED_OUTPUT_RULES = `OUTPUT SCHEMA & LANGUAGE RULES:
- Return STRICT JSON only (no markdown fences).
- Write EVERY user-facing string (headline, summary, calmInstruction, reasons, testQuestions, doNow, dont, familyShareText, deepfakeAssessment.limits) in natural warm spoken Indian family style in the EXACT requested language:
  * en: warm, calm, Grade-6 plain Indian English with short sentences.
  * hinglish: natural everyday Roman Hinglish spoken at home — STRICTLY avoid lapsing into full English sentences even on "safe" verdicts (e.g. say "Yeh ek surakshit message hai, ghabrane ki koi baat nahi", NOT "This is a safe message"). Zero Devanagari script.
  * hi: natural, clear, spoken Hindi in Devanagari script (e.g. "यह एक सुरक्षित और सामान्य संदेश है। घबराने की कोई बात नहीं है।" — avoid stiff translated bookish phrasing).
- testQuestions MUST have exactly 2 items: Q1 = private memory question not on social media/data leaks; Q2 = out-of-band callback/check step on a saved or official number. NEVER ask the user or caller to share OTP, PIN, CVV, Aadhaar, bank account, or birthday.
- doNow MUST have exactly 3 steps; when verdict is "caution" or "high", step 1 MUST tell the user to stop/pause/hang up/not pay first.
- contacts MUST contain ONLY valid ContactId values from: helpline_1930, cybercrime_portal, chakshu_sanchar, official_bank, emergency_112, trusted_family.
- NEVER include unverified phone numbers or URLs in any generated text.`;

export const generalFraudShieldPack: Pack = {
  id: 'generalFraudShield',
  title: {
    en: 'General Fraud Shield',
    hinglish: 'General Fraud Shield',
    hi: 'सामान्य धोखाधड़ी सुरक्षा',
  },
  userPersona: 'Ordinary Indian user or family member under pressure on a call, message, or media clip.',
  allowedSituations: [
    'ongoing_call',
    'suspicious_message',
    'suspicious_media',
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'routine_safe',
    'unclear',
  ],
  promptBlocks: {
    role: 'You are Calm Shield, a calm, protective trust-and-safety co-pilot helping a possibly scared, non-technical person in the moment.',
    tactics:
      'Detect coercion tactics: artificial urgency, secrecy/isolation, authority impersonation, "digital arrest", family emergency, OTP/PIN/CVV harvest, money/QR/"safe account" demands, remote-access apps (AnyDesk/TeamViewer/APK), suspicious links, channel-switching, unrealistic prizes, and callback refusal.',
    facts: SHARED_FACTS,
    calibration: SHARED_CALIBRATION,
    outputRules: SHARED_OUTPUT_RULES,
  },
  questionStrategy: {
    en: [
      'Ask one private memory question only the real person would know (never a birthday or public social media fact).',
      'Hang up and call them or the official office directly using a saved number or the number on your bank card.',
    ],
    hinglish: [
      'Ek aisa private sawaal poochein jo sirf asli vyakti jaanta ho (social media wali jaankari nahi).',
      'Phone kaat kar apne saved number ya bank card ke peeche wale official number par khud call karein.',
    ],
    hi: [
      'कोई एक निजी बात पूछें जो केवल असली व्यक्ति जानता हो (सोशल मीडिया वाली जानकारी नहीं)।',
      'कॉल काटकर अपने सेव किए गए नंबर या बैंक कार्ड के पीछे लिखे नंबर पर स्वयं कॉल करें।',
    ],
  },
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: {
        en: 'High Risk Scam Sample',
        hinglish: 'High Risk Scam Sample',
        hi: 'उच्च जोखिम धोखाधड़ी नमूना',
      },
      text: {
        en: 'CBI officer speaking: your Aadhaar parcel had drugs. You are under digital arrest on video call. Do not tell anyone, stay on the line, and transfer Rs 50,000 to RBI verification safe account within 10 minutes.',
        hinglish: 'CBI officer bol raha hoon: aapke parcel mein drugs mile hain. Aap digital arrest mein hain. Kisi ko mat batana, call mat katna, aur 10 minute mein RBI verification account mein 50,000 UPI karo.',
        hi: 'सीबीआई अधिकारी बोल रहा हूँ: आपके नाम के पार्सल में ड्रग्स मिले हैं। आप डिजिटल अरेस्ट में हैं। किसी को मत बताना, फोन मत काटना और 10 मिनट में वेरिफिकेशन खाते में 50,000 रुपये भेजें।',
      },
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: {
        en: 'Verify First Sample',
        hinglish: 'Verify Karne Wala Sample',
        hi: 'जांच ज़रूरी नमूना',
      },
      text: {
        en: 'Dear customer, your bank KYC is pending and your account may pause today. Please update via http://sbi-kyc-help.xyz/verify or call our helpdesk.',
        hinglish: 'Dear customer, aapka bank KYC pending hai aur account aaj band ho sakta hai. Is link http://sbi-kyc-help.xyz/verify par turant update karein.',
        hi: 'प्रिय ग्राहक, आपका बैंक केवाईसी अधूरा है और खाता आज बंद हो सकता है। कृपया http://sbi-kyc-help.xyz/verify लिंक पर अपडेट करें।',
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
        en: 'INR 450.00 debited from A/c XX4821 via UPI to Metro Groceries. Avl Bal INR 18,240.00. Never share OTP or PIN with anyone. If not done by you, call bank via official app.',
        hinglish: 'INR 450.00 aapke A/c XX4821 se UPI dwara Metro Groceries ko debit hua. Avl Bal INR 18,240.00. Kabhi kisi ko OTP ya PIN na batayein.',
        hi: 'आपके खाते XX4821 से यूपीआई द्वारा 450 रुपये सामान्य खरीदारी में कटे हैं। शेष राशि 18,240 रुपये। कृपया ओटीपी या पिन किसी के साथ साझा न करें।',
      },
    },
  ],
  uiCopy: {
    idleSubtitle: {
      en: 'Your verdict, signal breakdown, and pause gate appear right here the moment you run a check.',
      hinglish: 'Check chalate hi verdict, signal breakdown aur calm pause gate yahin dikhega.',
      hi: 'जांच चलाते ही आपका परिणाम, संकेत विवरण और विराम नियंत्रण यहाँ दिखाई देंगे।',
    },
  },
};

export { SHARED_FACTS, SHARED_CALIBRATION, SHARED_OUTPUT_RULES };
