import type {
  ActionPlan,
  ContactId,
  Evidence,
  LanguageCode,
  OfficialContact,
  Pack,
  ReportDraft,
  Situation,
  Verdict,
} from './types.ts';

export const SITUATION_QUESTION_BANK: Record<Situation, Record<LanguageCode, [string, string]>> = {
  ongoing_call: {
    en: [
      'Ask one private memory question only the real person would know (never a birthday or public social media fact).',
      'Hang up right now and call them or the official office back on a saved or card-back number.',
    ],
    hinglish: [
      'Ek aisa private sawaal poochein jo sirf asli insaan jaanta ho (janamdin ya social media wali baat nahi).',
      'Abhi call kaatein aur apne saved number ya bank card ke peeche wale official number par khud call karein.',
    ],
    hi: [
      'कोई एक निजी बात पूछें जो केवल असली व्यक्ति जानता हो (जन्मदिन या सोशल मीडिया की जानकारी नहीं)।',
      'अभी कॉल काटें और अपने सेव किए गए नंबर या बैंक कार्ड के पीछे लिखे नंबर पर स्वयं कॉल करें।',
    ],
  },
  suspicious_message: {
    en: [
      'Did you initiate this request yourself, and does the sender address match the official domain without shortening?',
      'Verify directly inside your official bank/service app or call the number printed on your card—never use links or numbers inside the message.',
    ],
    hinglish: [
      'Kya aapne khud yeh request shuru ki thi, aur kya sender link bina kisi shortener ke official domain par hai?',
      'Apne official bank/service app mein jaakar ya card ke peeche wale number par call karke confirm karein—message ke link ya number par nahi.',
    ],
    hi: [
      'क्या आपने स्वयं यह अनुरोध किया था, और क्या लिंक बिना किसी शॉर्टनर के आधिकारिक वेबसाइट का है?',
      'सीधे अपने आधिकारिक ऐप में जांचें या बैंक कार्ड के पीछे लिखे नंबर पर कॉल करें—संदेश में दिए लिंक या नंबर पर नहीं।',
    ],
  },
  suspicious_media: {
    en: [
      'Ask the person on live video to answer a private family memory question while you check from another saved contact.',
      'End the call or close the clip and verify the claim independently on an official helpline or saved family number.',
    ],
    hinglish: [
      'Live video par unse koi aisi ghar ki purani baat poochein jo online kahin na ho.',
      'Call ya video band karein aur apne saved family contact ya official helpline par alag se confirm karein.',
    ],
    hi: [
      'लाइव वीडियो पर उनसे परिवार की कोई ऐसी निजी बात पूछें जो ऑनलाइन कहीं उपलब्ध न हो।',
      'कॉल या वीडियो बंद करें और अपने सेव किए गए संपर्क या आधिकारिक हेल्पलाइन पर अलग से पुष्टि करें।',
    ],
  },
  already_paid: {
    en: [
      'Are you still on the call or chatting with them? Hang up right away and never pay any extra fee to "unlock" a refund.',
      'Call your bank using the card-back number and call 1930 immediately with your transaction reference (UTR).',
    ],
    hinglish: [
      'Kya aap abhi bhi unse call ya chat par hain? Turant baat band karein aur refund ke naam par koi extra fee bilkul na bhejein.',
      'Bank card ke peeche wale number aur 1930 par turant apna transaction UTR number lekar call karein.',
    ],
    hi: [
      'क्या आप अभी भी उनसे कॉल या चैट पर जुड़े हैं? तुरंत बात बंद करें और रिफंड के नाम पर कोई अतिरिक्त शुल्क न दें।',
      'कार्ड के पीछे लिखे बैंक नंबर और 1930 पर तुरंत ट्रांज़ैक्शन यूटीआर नंबर के साथ कॉल करें।',
    ],
  },
  already_shared_info: {
    en: [
      'Have you disconnected mobile data/Wi-Fi if a screen-share or APK app was installed?',
      'Call your bank on the card-back number right now to block your card/UPI and report on 1930 or cybercrime.gov.in.',
    ],
    hinglish: [
      'Agar koi screen-share ya APK app install hua hai toh kya aapne internet band karke use uninstall kar diya?',
      'Abhi card ke peeche wale number par bank ko call karke UPI/card block karwayein aur 1930 par report karein.',
    ],
    hi: [
      'यदि कोई स्क्रीन-शेयर या एपीके ऐप इंस्टॉल हुआ है, तो क्या आपने इंटरनेट बंद करके उसे हटाया?',
      'अभी कार्ड के पीछे लिखे बैंक नंबर पर कॉल करके कार्ड/यूपीआई ब्लॉक कराएं और 1930 पर रिपोर्ट करें।',
    ],
  },
  physical_threat: {
    en: [
      'Are you in a safe place with doors locked or near trusted people right now?',
      'Call 112 immediately for physical danger and alert a trusted family member on their saved number.',
    ],
    hinglish: [
      'Kya aap abhi surakshit jagah par hain ya kisi bharosemand vyakti ke paas hain?',
      'Sharirik khatre ke liye turant 112 par call karein aur apne saved family number par khabar karein.',
    ],
    hi: [
      'क्या आप अभी सुरक्षित स्थान पर या किसी भरोसेमंद व्यक्ति के पास हैं?',
      'शारीरिक खतरे के लिए तुरंत 112 पर कॉल करें और अपने सेव किए गए पारिवारिक नंबर पर सूचित करें।',
    ],
  },
  routine_safe: {
    en: [
      'Does this notification match a recent activity you initiated or an official statement?',
      'If anything ever feels rushed or asks for OTP/PIN, confirm inside your official app or saved contact.',
    ],
    hinglish: [
      'Kya yeh suchna aapke khud ke kiye gaye kaam ya normal alert se milti hai?',
      'Agar kabhi bhi jaldi baazi lage ya koi OTP/PIN maange, toh apne official app ya saved number par confirm karein.',
    ],
    hi: [
      'क्या यह सूचना आपके द्वारा किए गए किसी काम या सामान्य अलर्ट से मेल खाती है?',
      'यदि कभी भी जल्दबाज़ी लगे या कोई ओटीपी/पिन मांगे, तो आधिकारिक ऐप या सेव नंबर पर पुष्टि करें।',
    ],
  },
  unclear: {
    en: [
      'Can the sender/caller wait while you check with a trusted family member on a saved number?',
      'Hang up or pause replying and verify directly through your official bank/service app or saved number.',
    ],
    hinglish: [
      'Kya sender/caller aapke ghar walon se verify karne tak ruk sakta hai?',
      'Abhi reply rok kar apne official app ya saved number se seedha confirm karein.',
    ],
    hi: [
      'क्या भेजने वाला आपके परिवार से पुष्टि करने तक रुकने को तैयार है?',
      'अभी जवाब रोककर अपने आधिकारिक ऐप या सेव किए गए नंबर से सीधे पुष्टि करें।',
    ],
  },
};

function maskDigitsKeepTail(raw: string, keepLast = 2): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, digits.length - keepLast))}${digits.slice(-keepLast)}`;
}

export function buildReportDraft(opts: {
  evidence: Evidence;
  situation: Situation;
  headline: string;
  claimedIdentity?: string;
}): ReportDraft {
  const text = opts.evidence.rawText || '';
  const amountMatch = text.match(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/i);
  const utrMatch = text.match(/\b(?:utr|ref(?:erence)?|txn)\s*[:#-]?\s*([a-z0-9]{6,22})\b/i);
  const upiMatch = text.match(/\b[a-z0-9._-]{2,}@[a-z]{2,}\b/i);
  const phoneMatches = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
  const otpOrCardMatches =
    text.match(/\b(?:otp|pin|cvv|card|a\/c|account)\s*[:#-]?\s*\d{4,16}\b/gi) || [];

  const timeHintMatch = text.match(/\b(\d+\s*(?:min|mins|minutes|hr|hrs|hour|hours)\s*ago|today|tonight|\d{1,2}:\d{2}\s*(?:am|pm)?)\b/i);

  const maskedSensitiveDigits: string[] = [];
  for (const p of phoneMatches.slice(0, 2)) {
    maskedSensitiveDigits.push(`Phone ${maskDigitsKeepTail(p, 2)}`);
  }
  for (const m of otpOrCardMatches.slice(0, 3)) {
    const label = m.split(/[:#\s-]+/)[0]?.toUpperCase() || 'CODE';
    maskedSensitiveDigits.push(`${label} ****`);
  }

  const evidenceList = [
    ...opts.evidence.inputsPresent,
    ...opts.evidence.attachments.map((a) => `${a.kind}: ${a.name}`),
  ];

  const maskedPhone = phoneMatches[0] ? maskDigitsKeepTail(phoneMatches[0], 2) : '';
  const maskedUpi = upiMatch
    ? `${upiMatch[0].split('@')[0].slice(0, 3)}***@${upiMatch[0].split('@')[1]}`
    : '';

  return {
    whatHappened: `${opts.situation}: ${opts.headline}`,
    when: timeHintMatch ? timeHintMatch[0] : 'Just now / Current session (fill exact date & time before submitting)',
    channel: opts.evidence.inputModeLabel || 'Text',
    claimedIdentity: opts.claimedIdentity || 'Unknown sender / caller',
    maskedSensitiveDigits,
    amountMentioned: amountMatch ? amountMatch[0] : 'None stated in input (add exact INR amount if money left)',
    upiOrBankRef: utrMatch
      ? `UTR/Ref ${utrMatch[1]}`
      : maskedUpi
        ? `UPI ID ${maskedUpi}`
        : 'Add bank transaction ID / UTR from SMS or bank statement',
    callerDetails: maskedPhone
      ? `Phone ${maskedPhone} (masked; preserve full call log / screenshot locally)`
      : 'Preserve caller number, WhatsApp profile, and screenshots',
    evidenceList: evidenceList.length > 0 ? evidenceList.slice(0, 6) : ['Submitted text message'],
  };
}

export const WHITELISTED_PHONES = new Set(['1930', '112']);

export const WHITELISTED_DOMAINS = new Set([
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'rbi.org.in',
]);

export const OFFICIAL_CONTACTS: Record<ContactId, OfficialContact> = {
  helpline_1930: {
    id: 'helpline_1930',
    name: {
      en: 'National Cyber Crime Helpline (1930)',
      hinglish: 'National Cyber Crime Helpline (1930)',
      hi: 'राष्ट्रीय साइबर अपराध हेल्पलाइन (1930)',
    },
    channel: '1930',
    whenToUse: {
      en: 'If money was already sent or deducted—call immediately; early reporting helps banks freeze funds.',
      hinglish: 'Agar paise kat chuke hain ya bhej diye hain—turant call karein; jaldi batane se bank paise rok sakta hai.',
      hi: 'यदि पैसे कट चुके हैं या भेजे जा चुके हैं—तुरंत कॉल करें; जल्दी सूचना देने से बैंक रकम रोक सकता है।',
    },
    href: 'tel:1930',
  },
  cybercrime_portal: {
    id: 'cybercrime_portal',
    name: {
      en: 'National Cyber Crime Portal',
      hinglish: 'National Cyber Crime Portal',
      hi: 'राष्ट्रीय साइबर अपराध पोर्टल',
    },
    channel: 'https://cybercrime.gov.in',
    whenToUse: {
      en: 'File a written online cyber fraud complaint and save your acknowledgement number.',
      hinglish: 'Online cyber fraud complaint darj karein aur acknowledgement number save rakhein.',
      hi: 'ऑनलाइन साइबर धोखाधड़ी की शिकायत दर्ज करें और पावती संख्या सुरक्षित रखें।',
    },
    href: 'https://cybercrime.gov.in',
  },
  chakshu_sanchar: {
    id: 'chakshu_sanchar',
    name: {
      en: 'Sanchar Saathi / Chakshu Portal',
      hinglish: 'Sanchar Saathi / Chakshu Portal',
      hi: 'संचार साथी / चक्षु पोर्टल',
    },
    channel: 'https://sancharsaathi.gov.in/sfc/',
    whenToUse: {
      en: 'Report suspected scam calls, SMS, or WhatsApp messages when money was NOT lost yet.',
      hinglish: 'Jab paise nahi gaye hon tab sandigdha scam call, SMS ya WhatsApp yahan report karein.',
      hi: 'जब पैसे न गए हों तब संदिग्ध धोखाधड़ी कॉल, एसएमएस या व्हाट्सएप की रिपोर्ट यहाँ करें।',
    },
    href: 'https://sancharsaathi.gov.in/sfc/',
  },
  official_bank: {
    id: 'official_bank',
    name: {
      en: 'Your Bank (Card-Back / Official App Only)',
      hinglish: 'Apna Bank (Card Ke Peeche Ya Official App)',
      hi: 'आपका बैंक (कार्ड के पीछे या आधिकारिक ऐप)',
    },
    channel: 'Number printed on your debit/credit card or inside your official bank app',
    whenToUse: {
      en: 'Freeze your card/UPI/account immediately. Never call a number given by the caller. Reporting within 3 working days limits liability for unauthorized third-party frauds.',
      hinglish: 'Card/UPI/account block karwane ke liye. Caller ke diye number par kabhi call na karein. 3 working days mein report karne par RBI niyam se nuksan seemit rehta hai.',
      hi: 'कार्ड/यूपीआई/खाता तुरंत ब्लॉक करने के लिए। कॉलर के दिए नंबर पर कभी कॉल न करें। 3 कार्य दिवसों के भीतर रिपोर्ट करने पर आरबीआई नियम से देनदारी सीमित रहती है।',
    },
  },
  emergency_112: {
    id: 'emergency_112',
    name: {
      en: 'Emergency Police / Physical Danger (112)',
      hinglish: 'Emergency Police Help (112)',
      hi: 'आपातकालीन पुलिस सहायता (112)',
    },
    channel: '112',
    whenToUse: {
      en: 'Call 112 right away if anyone threatens your physical safety or is near your home.',
      hinglish: 'Agar koi aapke ghar ke paas hone ya sharirik nuksan ki dhamki de toh turant 112 par call karein.',
      hi: 'यदि कोई आपके घर के पास होने या शारीरिक नुकसान की धमकी दे तो तुरंत 112 पर कॉल करें।',
    },
    href: 'tel:112',
  },
  trusted_family: {
    id: 'trusted_family',
    name: {
      en: 'Trusted Family Member',
      hinglish: 'Ghar Ka Bharosemand Member',
      hi: 'विश्वसनीय परिवार सदस्य',
    },
    channel: 'Call on your saved phone contact',
    whenToUse: {
      en: 'Speak to a family member before sending any money, OTP, or staying isolated on a call.',
      hinglish: 'Koi bhi paisa ya OTP dene se pehle apne saved family contact se baat karein.',
      hi: 'कोई भी पैसा या ओटीपी देने से पहले अपने सेव किए गए पारिवारिक संपर्क से बात करें।',
    },
  },
};

export function selectContactIds(situation: Situation, verdict: Verdict): ContactId[] {
  if (situation === 'physical_threat') {
    return ['emergency_112', 'trusted_family', 'cybercrime_portal'];
  }
  if (situation === 'already_paid') {
    return ['helpline_1930', 'official_bank', 'cybercrime_portal', 'trusted_family'];
  }
  if (situation === 'already_shared_info') {
    return ['official_bank', 'helpline_1930', 'cybercrime_portal', 'trusted_family'];
  }
  if (verdict === 'high' || verdict === 'caution') {
    return ['trusted_family', 'chakshu_sanchar', 'official_bank'];
  }
  return ['trusted_family', 'official_bank'];
}

export function buildFamilyShareText(opts: {
  language: LanguageCode;
  verdict: Verdict;
  situation: Situation;
  headline: string;
  isFamilyEmergency?: boolean;
}): string {
  const { language, verdict, situation, headline, isFamilyEmergency } = opts;
  if (situation === 'already_paid' || situation === 'already_shared_info') {
    if (language === 'hi') {
      return `ज़रूरी मदद चाहिए (भुगतान के बाद): संभवतः एक घोटाले में पैसे या ओटीपी साझा हो गए हैं (${headline})। आपका अगला कदम: कृपया अभी मुझे कॉल करें और तुरंत मेरे बैंक तथा 1930 पर रिपोर्ट कराने में मदद करें।`;
    }
    if (language === 'hinglish') {
      return `Urgent madad chahiye (payment ho chuki hai): shayad ek scam call/link mein paise ya OTP share ho gaya hai (${headline}). Aapka next step: please abhi mujhe call karo aur bank + 1930 par report karwane mein madad karo.`;
    }
    return `Urgent help needed (after payment/info share): I may have fallen for a scam (${headline}). Next step for you: call me right now and help me freeze my bank/UPI and report on 1930 immediately.`;
  }
  if (verdict === 'safe') {
    if (language === 'hi') {
      return `जानकारी साझा कर रहा हूँ: मैंने एक संदेश की जांच की है (${headline}) और यह सामान्य दिखता है। फिर भी जरूरत पड़ने पर आप जांच सकते हैं।`;
    }
    if (language === 'hinglish') {
      return `Update share kar raha hoon: maine ek message check kiya (${headline}) aur abhi yeh safe lag raha hai.`;
    }
    return `Quick update: I checked a message with Calm Shield (${headline}) and no urgent scam signs appeared.`;
  }
  if (isFamilyEmergency) {
    if (language === 'hi') {
      return `कृपया अभी जांचें (पैसे भेजने से पहले): किसी ने परिवार की आपात स्थिति का दावा करके पैसे मांगे हैं (${headline})। आपका अगला कदम: कृपया उस रिश्तेदार के सेव नंबर पर सीधे कॉल करके पुष्टि करें कि वे सुरक्षित हैं।`;
    }
    if (language === 'hinglish') {
      return `Please abhi check karo (paise bhejne se pehle): koi family emergency bata kar urgent paise maang raha hai (${headline}). Aapka next step: please us relative ke saved number par seedha call karke confirm karo ki woh theek hain.`;
    }
    return `Please verify right now (before paying): someone using a family emergency claim (${headline}) wants urgent money/secrecy. Next step for you: call our relative directly on their saved number to confirm they are safe.`;
  }
  if (language === 'hi') {
    return `कृपया अभी मुझसे बात करें (पैसे भेजने से पहले): मुझे एक संदिग्ध कॉल/संदेश मिला है (${headline}) जिसमें जल्दबाज़ी या गोपनीयता का दबाव है। आपका अगला कदम: कृपया अभी मुझे कॉल करें और बैंक/रिश्तेदार के सेव नंबर से पुष्टि करने में मदद करें।`;
  }
  if (language === 'hinglish') {
    return `Please abhi mujhe call karo (paise bhejne se pehle): mujhe ek sandigdha call/message aaya hai (${headline}) jisme jaldi baazi ya secrecy ka pressure hai. Aapka next step: please abhi call karke official ya saved number se verify karne mein madad karo.`;
  }
  return `Please call me right now (before I pay or reply): I received a high-pressure call/message (${headline}). Next step for you: call me on my saved number and help me verify independently before any money or OTP moves.`;
}

export function buildActionPlan(opts: {
  situation: Situation;
  verdict: Verdict;
  language: LanguageCode;
  pack: Pack;
  headline: string;
  hasVideo?: boolean;
  isFamilyEmergency?: boolean;
}): ActionPlan {
  const { situation, verdict, language, pack, headline, hasVideo, isFamilyEmergency } = opts;
  const contactIds = selectContactIds(situation, verdict);
  const contacts = contactIds.map((id) => OFFICIAL_CONTACTS[id]);
  const familyShareText = buildFamilyShareText({
    language,
    verdict,
    situation,
    headline,
    isFamilyEmergency,
  });

  // Build two verification questions (Q1 private knowledge / situation-specific, Q2 out-of-band check)
  const situationQuestions = SITUATION_QUESTION_BANK[situation]?.[language];
  let testQuestions: [string, string] =
    pack.id === 'generalFraudShield' && situationQuestions
      ? ([...situationQuestions] as [string, string])
      : ([...pack.questionStrategy[language]] as [string, string]);
  if (situation === 'already_paid' || situation === 'already_shared_info' || situation === 'physical_threat') {
    testQuestions = [...SITUATION_QUESTION_BANK[situation][language]] as [string, string];
  }
  if (hasVideo && pack.id !== 'videoImpersonation' && situation !== 'already_paid' && situation !== 'already_shared_info') {
    if (language === 'hi') {
      testQuestions = [
        'यदि वीडियो कॉल लाइव है, तो उनसे चेहरा बगल में घुमाने और चेहरे के सामने हाथ ले जाने को कहें (यह केवल हल्का संकेत है, पक्का सबूत नहीं)।',
        pack.questionStrategy.hi[1],
      ];
    } else if (language === 'hinglish') {
      testQuestions = [
        'Agar live video call hai toh unse chehra side ghumane aur haath chehre ke saamne lane ko bolein (yeh sirf weak sanket hai, saboot nahi).',
        pack.questionStrategy.hinglish[1],
      ];
    } else {
      testQuestions = [
        'If on a live video call, ask them to turn sideways and pass a hand across their face (weak signal only, not proof).',
        pack.questionStrategy.en[1],
      ];
    }
  }

  // Time-ordered post-scam containment checklist for already_paid / already_shared_info
  if (situation === 'already_paid' || situation === 'already_shared_info') {
    if (language === 'hi') {
      return {
        doNow: [
          {
            title: '1. तुरंत कॉल काटें और बैंक/यूपीआई फ्रीज़ करें',
            detail:
              'कॉलर से बात बंद करें। कोई और "रिफंड फीस" या ओटीपी न दें। अपने डेबिट कार्ड के पीछे या आधिकारिक बैंक ऐप के नंबर पर तुरंत कॉल करके खाता/यूपीआई/कार्ड ब्लॉक कराएं।',
            contactId: 'official_bank',
          },
          {
            title: '2. तुरंत 1930 और cybercrime.gov.in पर रिपोर्ट करें',
            detail:
              'राष्ट्रीय हेल्पलाइन 1930 पर अभी कॉल करें—जल्दी रिपोर्ट करने से बैंक रकम फ्रीज़ कर सकते हैं। फिर cybercrime.gov.in पर शिकायत दर्ज करें। आरबीआई नियम के अनुसार अनधिकृत धोखाधड़ी की सूचना 3 कार्य दिवसों में बैंक को दें।',
            contactId: 'helpline_1930',
          },
          {
            title: '3. रिमोट ऐप हटाएं, पिन बदलें और प्रमाण सहेजें',
            detail:
              'यदि AnyDesk/TeamViewer या कोई APK इंस्टॉल किया है तो तुरंत मोबाइल डेटा/वाई-फाई बंद करके उसे हटाएं। नेटबैंकिंग व यूपीआई पिन बदलें और ट्रांज़ैक्शन UTR व स्क्रीनशॉट संभालकर रखें।',
            contactId: 'trusted_family',
          },
        ],
        dont: [
          'पैसे वापस दिलाने के नाम पर कोई "रिकवरी फीस" या नया ओटीपी न दें।',
          'चैट, कॉल लॉग या ट्रांज़ैक्शन स्क्रीनशॉट डिलीट न करें।',
        ],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: 90,
      };
    }

    if (language === 'hinglish') {
      return {
        doNow: [
          {
            title: '1. Turant baat rokein aur Bank/UPI freeze karwayein',
            detail:
              'Caller se baat band karein aur koi naya OTP ya "refund fee" na dein. Apne debit card ke peeche ya official bank app ke number par turant call karke card/UPI block karwayein.',
            contactId: 'official_bank',
          },
          {
            title: '2. Turant 1930 par call aur cybercrime.gov.in par report karein',
            detail:
              '1930 par abhi call karein—jaldi batane se banks paise freeze karne ki koshish kar paate hain. Phir cybercrime.gov.in par complaint file karein aur 3 working days ke andar bank ko likhit suchna dein (RBI liability rule).',
            contactId: 'helpline_1930',
          },
          {
            title: '3. Remote app hatayein, PIN badlein aur saboot save karein',
            detail:
              'Agar AnyDesk/TeamViewer ya APK install hua hai toh internet off karke turant uninstall karein. UPI/banking PIN badlein aur UTR number/screenshots bacha kar rakhein.',
            contactId: 'trusted_family',
          },
        ],
        dont: [
          'Paise wapas milne ke naam par koi extra fee ya naya OTP bilkul na dein.',
          'Call logs, WhatsApp chat ya bank SMS delete na karein.',
        ],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: 90,
      };
    }

    return {
      doNow: [
        {
          title: '1. Stop contact & freeze your bank/UPI right now',
          detail:
            'Hang up immediately and do not pay any "refund" or "unlock" fee. Call the official number on the back of your bank card or inside your bank app to block your card, UPI, or account.',
          contactId: 'official_bank',
        },
        {
          title: '2. Report on 1930 & cybercrime.gov.in as soon as possible',
          detail:
            'Call 1930 immediately (early reporting helps banks try to freeze funds) and file a complaint at cybercrime.gov.in. Notify your bank formally within 3 working days under RBI unauthorized-fraud liability rules.',
          contactId: 'helpline_1930',
        },
        {
          title: '3. Remove remote apps, change PINs & keep proof',
          detail:
            'If you installed AnyDesk, TeamViewer, or an APK, turn off mobile data/Wi-Fi and uninstall it. Change banking/UPI PINs from a clean device and save transaction UTR numbers and screenshots.',
          contactId: 'trusted_family',
        },
      ],
      dont: [
        'Do not pay any extra fee or share a second OTP to "reverse" a payment.',
        'Do not delete call history, messages, or transaction SMS receipts.',
      ],
      contacts,
      testQuestions,
      familyShareText,
      cooldownSeconds: 90,
    };
  }

  if (situation === 'physical_threat') {
    if (language === 'hi') {
      return {
        doNow: [
          {
            title: '1. सुरक्षित स्थान पर रहें और तुरंत 112 पर कॉल करें',
            detail: 'कॉलर को पैसे न भेजें। यदि शारीरिक खतरा लग रहा है तो तुरंत 112 पर पुलिस सहायता को कॉल करें।',
            contactId: 'emergency_112',
          },
          {
            title: '2. परिवार या पड़ोसी को तुरंत बताएं',
            detail: 'अकेले न रहें—अपने विश्वसनीय परिजन को सेव नंबर पर कॉल करके पास बुलाएं।',
            contactId: 'trusted_family',
          },
          {
            title: '3. कॉल या संदेश के प्रमाण सुरक्षित रखें',
            detail: 'स्क्रीनशॉट और कॉलर नंबर सेव रखें और बाद में cybercrime.gov.in पर रिपोर्ट करें।',
            contactId: 'cybercrime_portal',
          },
        ],
        dont: ['धमकी में आकर कोई पैसा या निजी फ़ोटो न भेजें।'],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: 90,
      };
    }
    if (language === 'hinglish') {
      return {
        doNow: [
          {
            title: '1. Safe jagah rahein aur turant 112 par call karein',
            detail: 'Dhamki mein aakar paise na bhejein. Sharirik khatre par turant 112 dial karein.',
            contactId: 'emergency_112',
          },
          {
            title: '2. Ghar ke member ya padosi ko paas bulayein',
            detail: 'Akele na rahein—apne saved family contact ko turant call karein.',
            contactId: 'trusted_family',
          },
          {
            title: '3. Saboot bacha kar cybercrime.gov.in par report karein',
            detail: 'Screenshots aur call details save rakhein.',
            contactId: 'cybercrime_portal',
          },
        ],
        dont: ['Kisi bhi dhamki ke pressure mein paise ya personal photos na bhejein.'],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: 90,
      };
    }
    return {
      doNow: [
        {
          title: '1. Move to safety & call 112 immediately',
          detail: 'Do not send money to threats. If you feel in physical danger, call 112 right now.',
          contactId: 'emergency_112',
        },
        {
          title: '2. Alert a family member or neighbor',
          detail: 'Do not stay isolated—call a trusted contact on their saved number.',
          contactId: 'trusted_family',
        },
        {
          title: '3. Keep screenshots & report on cybercrime.gov.in',
          detail: 'Save messages and call logs as evidence for police/cybercrime reporting.',
          contactId: 'cybercrime_portal',
        },
      ],
      dont: ['Never pay extortion demands or obey isolation orders.'],
      contacts,
      testQuestions,
      familyShareText,
      cooldownSeconds: 90,
    };
  }

  if (verdict === 'high' || verdict === 'caution') {
    const cooldown = verdict === 'high' ? 90 : 60;
    if (language === 'hi') {
      return {
        doNow: [
          {
            title: '1. रुकें, कॉल काटें और कोई पैसा या ओटीपी न दें',
            detail:
              'कोई भी असली पुलिस, सीबीआई, आरबीआई या बैंक वीडियो कॉल पर गिरफ्तारी नहीं करता और न ही "सुरक्षित खाते" में पैसे मंगाता है। अभी कुछ भी न भेजें।',
            contactId: 'trusted_family',
          },
          {
            title: '2. दो जांच प्रश्न पूछें और अलग नंबर से पुष्टि करें',
            detail: `${testQuestions[0]} फिर फोन काटकर बैंक कार्ड के पीछे वाले नंबर या परिजन के सेव नंबर पर स्वयं कॉल करें।`,
            contactId: 'official_bank',
          },
          {
            title: '3. परिवार को बताएं और संदिग्ध नंबर चक्षु (Chakshu) पर रिपोर्ट करें',
            detail:
              'यदि पैसे नहीं गए हैं तो sancharsaathi.gov.in/sfc/ (चक्षु) पर रिपोर्ट करें। यदि पैसे कट गए हों तो तुरंत 1930 पर कॉल करें।',
            contactId: 'chakshu_sanchar',
          },
        ],
        dont: [
          'स्क्रीन शेयर ऐप (AnyDesk/TeamViewer) या अनजान .apk फ़ाइल इंस्टॉल न करें।',
          'ओटीपी, पिन, सीवीवी या क्यूआर कोड स्कैन साझा न करें।',
        ],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: cooldown,
      };
    }

    if (language === 'hinglish') {
      return {
        doNow: [
          {
            title: '1. Abhi rukein, call kaatein — paise ya OTP mat dein',
            detail:
              'Police, CBI, RBI ya court kabhi video call par "digital arrest" nahi karte aur na verification deposit maangte hain. Koi payment na karein.',
            contactId: 'trusted_family',
          },
          {
            title: '2. Yeh 2 test sawaal poochein aur alag number par call karein',
            detail: `${testQuestions[0]} Phir call kaat kar bank card ke peeche wale number ya relative ke saved number par khud confirm karein.`,
            contactId: 'official_bank',
          },
          {
            title: '3. Family ko batayein aur Chakshu par report karein',
            detail:
              'Paise nahi gaye hain toh sancharsaathi.gov.in/sfc/ (Chakshu) par report karein. Agar paise kat gaye hon toh turant 1930 par call karein.',
            contactId: 'chakshu_sanchar',
          },
        ],
        dont: [
          'AnyDesk, TeamViewer ya koi anjaan .apk app install na karein.',
          'Paise paane ke liye kabhi QR scan ya UPI PIN enter na karein.',
        ],
        contacts,
        testQuestions,
        familyShareText,
        cooldownSeconds: cooldown,
      };
    }

    return {
      doNow: [
        {
          title: '1. Stop, hang up, and do NOT pay or share OTP/PIN',
          detail:
            'Police, CBI, RBI, and courts never arrest or investigate over video calls or ask for "safe account" verification transfers. Do not send anything.',
          contactId: 'trusted_family',
        },
        {
          title: '2. Verify out-of-band on a saved or card-back number',
          detail: `${testQuestions[0]} Then hang up and call your family member on their saved number or your bank using the number printed on your card.`,
          contactId: 'official_bank',
        },
        {
          title: '3. Alert family & report the attempt on Chakshu',
          detail:
            'If no money was lost, report the call/SMS at Sanchar Saathi Chakshu (sancharsaathi.gov.in/sfc/). If money was lost, call 1930 immediately.',
          contactId: 'chakshu_sanchar',
        },
      ],
      dont: [
        'Never install AnyDesk, TeamViewer, QuickSupport, or any .apk file on a caller\'s instruction.',
        'Never scan a QR code or enter your UPI PIN to "receive" money.',
      ],
      contacts,
      testQuestions,
      familyShareText,
      cooldownSeconds: cooldown,
    };
  }

  // SAFE branch
  if (language === 'hi') {
    return {
      doNow: [
        {
          title: '1. सामान्य रूप से आगे बढ़ें',
          detail: 'अभी कोई आपात कदम ज़रूरी नहीं है। कोई अनजान भुगतान या दबाव नहीं मिला।',
        },
        {
          title: '2. सामान्य सावधानी बनाए रखें',
          detail: 'ओटीपी, पिन या सीवीवी कभी किसी के साथ साझा न करें—भले ही संदेश सामान्य लगे।',
        },
        {
          title: '3. कुछ बदलने पर दोबारा जांचें',
          detail: 'यदि बाद में कोई अचानक पैसे, लिंक या गोपनीयता की मांग करे तो फिर से जांच करें।',
        },
      ],
      dont: ['कभी किसी के साथ ओटीपी या पिन साझा न करें।'],
      contacts,
      testQuestions,
      familyShareText,
      cooldownSeconds: 0,
    };
  }

  if (language === 'hinglish') {
    return {
      doNow: [
        {
          title: '1. Aaram se aage badhein',
          detail: 'Abhi koi khatre ka sanket nahi mila. Koi emergency action zaroori nahi hai.',
        },
        {
          title: '2. Apna OTP aur PIN hamesha private rakhein',
          detail: 'Normal bank alerts ya reminders mein bhi kabhi OTP/PIN kisi ko na batayein.',
        },
        {
          title: '3. Baad mein doubt ho toh phir check karein',
          detail: 'Agar aage koi achanak paise ya link maange toh dobara yahan check karein.',
        },
      ],
      dont: ['Kabhi bhi OTP, PIN ya CVV kisi ko share na karein.'],
      contacts,
      testQuestions,
      familyShareText,
      cooldownSeconds: 0,
    };
  }

  return {
    doNow: [
      {
        title: '1. Proceed calmly as normal',
        detail: 'No pressure, secrecy, or suspicious payment ask appeared in what you shared.',
      },
      {
        title: '2. Keep standard safety habits',
        detail: 'Never share OTP, PIN, or CVV with anyone, even for routine notifications.',
      },
      {
        title: '3. Re-check if anything changes',
        detail: 'If the sender suddenly adds urgency, asks for money, or sends an unfamiliar link, check again.',
      },
    ],
    dont: ['Never share your OTP, PIN, or CVV with anyone.'],
    contacts,
    testQuestions,
    familyShareText,
    cooldownSeconds: 0,
  };
}
