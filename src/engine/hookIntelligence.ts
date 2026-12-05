import { analyzeDomainXray, type DomainXrayReport } from './domainXray.ts';
import { SIGNAL_RULES, normalizeScamText } from './signals.ts';
import type {
  AuthorityId,
  AuthorityRealityCheck,
  Evidence,
  EvidenceQuote,
  HookAnatomyItem,
  HookPlaybookId,
  LanguageCode,
  ObservationItem,
  PlaybookMatch,
  SignalReport,
  Situation,
  TacticTag,
  Verdict,
} from './types.ts';
import { capString, scrubFactualOverclaims, scrubUntrustedPhonesAndUrls } from './validate.ts';

export interface IdentityChannelMismatch {
  detected: boolean;
  claimedIdentity: string;
  channelUsed: string;
  explanation: string;
}

export interface EscalationTurn {
  step: number;
  excerpt: string;
  tactics: TacticTag[];
  summary: string;
}

export interface EscalationTimeline {
  detected: boolean;
  turns: EscalationTurn[];
  summary: string;
}

export interface MoneyDirectionCheck {
  triggered: boolean;
  headline: string;
  rule: string;
}

export interface HookIntelligenceOutput {
  playbook?: PlaybookMatch;
  evidenceQuotes: EvidenceQuote[];
  exitLines: string[];
  authorityCheck?: AuthorityRealityCheck;
  hookAnatomy: HookAnatomyItem[];
  distressDetected: boolean;
  distressCues: string[];
  isAfterPayment: boolean;
  domainXray: DomainXrayReport;
  identityChannelMismatch?: IdentityChannelMismatch;
  escalationTimeline?: EscalationTimeline;
  moneyDirectionCheck?: MoneyDirectionCheck;
  forwardSafeWarning: string;
  visualChecklist?: string[];
  claimedAuthorityId?: AuthorityId;
  claimedIdentityLabel: string;
}

function sanitizeHookText(text: string): string {
  return scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(text || '')).trim();
}

export function maskSensitiveDigitsInQuote(raw: string): string {
  let out = raw || '';
  // 1. Mask phone numbers (Indian 10-digit with optional +91/0, 1800 toll-free, landlines) unless 1930/112
  out = out.replace(/(?:\+91[\s-]?|(?<!\d)0)?[6-9]\d{4}[\s-]?\d{5}\b/g, '****');
  out = out.replace(/(?:\+91[\s-]?)[6-9]\d{2}[\s-]\d{3}[\s-]\d{4}\b/g, '****');
  out = out.replace(/\b1800[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, '****');
  // 2. Mask digits near OTP / PIN / CVV / card / account keywords
  out = out.replace(
    /\b(otp|pin|cvv|mpin|passcode|code|card|a\/c|acct|account)\b([^a-z0-9]{0,6})\d{4,16}\b/gi,
    '$1$2****',
  );
  out = out.replace(
    /\b\d{4,16}([^a-z0-9]{0,6})\b(otp|pin|cvv|mpin|passcode|code)\b/gi,
    '****$1$2',
  );
  // 3. Mask standalone unformatted 6-19 digit card/account/ID sequences (not comma-formatted currency)
  out = out.replace(/(?<![\d,.])\d{6,19}(?![\d,.])/g, '****');
  // 4. Defang non-whitelisted URLs/shorteners inside quotes so reasons stay informative without raw links
  out = out.replace(/https?:\/\/([^\s)>,;"']+)/gi, (_m, rest: string) => rest.replace(/\./g, '[.]'));
  out = out.replace(
    /\b(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at)\/[^\s)>,;"']*/gi,
    (m) => m.replace(/\./g, '[.]'),
  );
  out = out.replace(
    /\b[a-z0-9-]{2,}(?:\.[a-z0-9-]{2,})*\.(?:xyz|top|club|online|site|click|tk|ml|ga|com|in|net|co|shop)(?:\/[^\s)>,;"']*)?/gi,
    (m) =>
      /(?:^|\.)(?:gov\.in|nic\.in|rbi\.org\.in|sbi\.co\.in|hdfcbank\.com|icicibank\.com|axisbank\.com|irctc\.co\.in)$/i.test(
        m.split('/')[0],
      )
        ? m
        : m.replace(/\./g, '[.]'),
  );
  return scrubUntrustedPhonesAndUrls(out);
}

// --- Feature 4: Authority Reality Check table ---
export function detectClaimedAuthority(
  text: string,
  tactics: TacticTag[],
): { authorityId?: AuthorityId; label: string } {
  const lower = (text || '').toLowerCase();
  if (
    tactics.includes('digital_arrest') ||
    /\b(cbi|police|cyber ?cell|cyber ?crime|ed|enforcement directorate|ncb|narcotics|supreme court|high court|magistrate|warrant|thana|daroga)\b/i.test(
      lower,
    ) ||
    /(सीबीआई|पुलिस|साइबर सेल|ईडी|सुप्रीम कोर्ट|गिरफ्तारी वारंट|डिजिटल अरेस्ट)/.test(text)
  ) {
    return { authorityId: 'police_cbi_ed_court', label: 'Police / CBI / ED / Court' };
  }
  if (/\b(rbi|reserve bank)\b/i.test(lower) || /(आरबीआई|रिज़र्व बैंक)/.test(text)) {
    return { authorityId: 'rbi', label: 'Reserve Bank of India (RBI)' };
  }
  if (
    /\b(trai|telecom|sim (will be )?(blocked|suspended|deactivated)|airtel|jio|vi)\b/i.test(lower) ||
    /(ट्राई|सिम बंद)/.test(text)
  ) {
    return { authorityId: 'telecom_trai', label: 'TRAI / Telecom Operator' };
  }
  if (
    /\b(fedex|dhl|bluedart|delhivery|india post|customs|parcel)\b/i.test(lower) ||
    /(पार्सल|कस्टम)/.test(text)
  ) {
    return { authorityId: 'courier', label: 'Courier / Customs' };
  }
  if (
    /\b(hr|careers|recruiter|employer|work-from-home|hotel rating|job|joining|onboarding)\b/i.test(lower)
  ) {
    return { authorityId: 'employer', label: 'Employer / Recruiter' };
  }
  if (
    /\b(sbi|hdfc|icici|axis|kotak|pnb|bank|kyc|debit card|credit card|upi|yono|imobile)\b/i.test(
      lower,
    ) ||
    /(बैंक|केवाईसी|खाता)/.test(text)
  ) {
    return { authorityId: 'bank', label: 'Bank / Payment Support' };
  }
  return { label: 'Unknown sender / caller' };
}

const AUTHORITY_FACTS: Record<
  AuthorityId,
  Record<LanguageCode, { claimedLabel: string; howTheyContact: string; neverAsk: string }>
> = {
  police_cbi_ed_court: {
    en: {
      claimedLabel: 'Police / CBI / ED / Court',
      howTheyContact:
        'Real agencies issue written notices or summon you through your local police station with verifiable records.',
      neverAsk:
        'They NEVER arrest over video calls ("digital arrest"), tell you to keep the camera on, hide from family, or transfer money to a "safe account".',
    },
    hinglish: {
      claimedLabel: 'Police / CBI / ED / Court',
      howTheyContact:
        'Asli police ya CBI likhit notice bhejti hai ya local thane se sampark karti hai—video call par nahi.',
      neverAsk:
        'Yeh log kabhi "digital arrest" nahi karte, camera on rakhne, family se chhupane ya "safe account" mein paise bhejne ko nahi kehte.',
    },
    hi: {
      claimedLabel: 'पुलिस / सीबीआई / ईडी / कोर्ट',
      howTheyContact:
        'असली पुलिस या सीबीआई लिखित नोटिस देती है या स्थानीय थाने से संपर्क करती है—वीडियो कॉल पर नहीं।',
      neverAsk:
        'वे कभी वीडियो कॉल पर "डिजिटल अरेस्ट" नहीं करते, कैमरा चालू रखने, परिवार से छिपाने या "सेफ अकाउंट" में पैसे भेजने को नहीं कहते।',
    },
  },
  bank: {
    en: {
      claimedLabel: 'Bank / Card Support',
      howTheyContact:
        'Banks notify you via official banking apps, registered SMS alerts, or in-branch service—not random links or remote apps.',
      neverAsk:
        'Banks NEVER ask for your OTP, ATM/UPI PIN, CVV, or tell you to install AnyDesk/TeamViewer/APK files.',
    },
    hinglish: {
      claimedLabel: 'Bank / Card Support',
      howTheyContact:
        'Bank sirf official app, verified SMS ya branch ke zariye sampark karta hai—unknown link ya screen-share se nahi.',
      neverAsk:
        'Bank kabhi OTP, ATM/UPI PIN, CVV nahi maangta aur na AnyDesk/TeamViewer ya APK install karwata hai.',
    },
    hi: {
      claimedLabel: 'बैंक / कार्ड सहायता',
      howTheyContact:
        'बैंक केवल आधिकारिक ऐप, पंजीकृत एसएमएस या शाखा के माध्यम से संपर्क करता है—अनजान लिंक या रिमोट ऐप से नहीं।',
      neverAsk:
        'बैंक कभी ओटीपी, पिन, सीवीवी नहीं मांगता और न ही एनीडेस्क/टीमव्यूअर या एपीके फ़ाइल इंस्टॉल करने को कहता है।',
    },
  },
  rbi: {
    en: {
      claimedLabel: 'Reserve Bank of India (RBI)',
      howTheyContact:
        'RBI regulates banks and posts public advisories on rbi.org.in; it does not call citizens to audit personal funds.',
      neverAsk:
        'RBI NEVER holds individual "verification safe accounts", threatens arrest, or asks you to transfer money.',
    },
    hinglish: {
      claimedLabel: 'Reserve Bank of India (RBI)',
      howTheyContact:
        'RBI sirf rbi.org.in par public rules aur alerts jaari karta hai—personal logon ko verification call nahi karta.',
      neverAsk:
        'RBI ke paas koi personal "verification safe account" nahi hota aur na woh kabhi paise transfer karwata hai.',
    },
    hi: {
      claimedLabel: 'भारतीय रिज़र्व बैंक (आरबीआई)',
      howTheyContact:
        'आरबीआई केवल rbi.org.in पर सार्वजनिक नियम और चेतावनी जारी करता है—व्यक्तिगत खातों की जांच के लिए कॉल नहीं करता।',
      neverAsk:
        'आरबीआई का कोई व्यक्तिगत "वेरिफिकेशन सेफ अकाउंट" नहीं होता और वह कभी पैसे ट्रांसफर करने को नहीं कहता।',
    },
  },
  courier: {
    en: {
      claimedLabel: 'Courier / Customs',
      howTheyContact:
        'Real couriers show tracking updates inside their official app/site; customs duties use formal documented notices.',
      neverAsk:
        'They NEVER transfer your call to "CBI/police" or demand urgent UPI transfers to release an unexpected parcel.',
    },
    hinglish: {
      claimedLabel: 'Courier / Customs',
      howTheyContact:
        'Asli courier company sirf apni official app ya website par tracking dikhati hai.',
      neverAsk:
        'Courier kabhi aapki call "police/CBI" ko transfer nahi karta aur na hi anjaan parcel ke liye turant UPI deposit maangta hai.',
    },
    hi: {
      claimedLabel: 'कूरियर / कस्टम',
      howTheyContact:
        'असली कूरियर कंपनी केवल अपने आधिकारिक ऐप या वेबसाइट पर ट्रैकिंग दिखाती है।',
      neverAsk:
        'वे कभी आपकी कॉल "पुलिस/सीबीआई" को ट्रांसफर नहीं करते और न ही अनजान पार्सल छुड़ाने के लिए तुरंत यूपीआई पैसे मांगते हैं।',
    },
  },
  telecom_trai: {
    en: {
      claimedLabel: 'TRAI / Telecom Operator',
      howTheyContact:
        'SIM and KYC status is checked in your official telecom app or at an authorized operator store.',
      neverAsk:
        'TRAI NEVER calls citizens threatening 2-hour SIM disconnection or transfers calls to "cyber police".',
    },
    hinglish: {
      claimedLabel: 'TRAI / Telecom Operator',
      howTheyContact:
        'SIM ya KYC status aapke official telecom app ya store par hi check hota hai.',
      neverAsk:
        'TRAI kabhi 2 ghante mein SIM band karne ki dhamki dekar call nahi karta aur na cyber police ko connect karta hai.',
    },
    hi: {
      claimedLabel: 'ट्राई / टेलीकॉम कंपनी',
      howTheyContact:
        'सिम या केवाईसी स्थिति आपके आधिकारिक टेलीकॉम ऐप या स्टोर पर ही जांची जाती है।',
      neverAsk:
        'ट्राई कभी सिम बंद करने की धमकी देकर व्यक्तिगत कॉल नहीं करता और न ही "साइबर पुलिस" से जोड़ता है।',
    },
  },
  employer: {
    en: {
      claimedLabel: 'Employer / Recruiter',
      howTheyContact:
        'Legitimate companies write from verified corporate domains and follow formal interview processes.',
      neverAsk:
        'Genuine employers NEVER ask for refundable deposits, registration fees, or prepaid task payments.',
    },
    hinglish: {
      claimedLabel: 'Employer / Recruiter',
      howTheyContact:
        'Asli company official domain email se baat karti hai aur bina paise liye interview leti hai.',
      neverAsk:
        'Asli naukri dene wale kabhi refundable deposit, registration fee ya prepaid task ke paise nahi maangte.',
    },
    hi: {
      claimedLabel: 'नियोक्ता / भर्तीकर्ता',
      howTheyContact:
        'असली कंपनियाँ अपने आधिकारिक कॉर्पोरेट ईमेल डोमेन से संपर्क करती हैं।',
      neverAsk:
        'असली नियोक्ता कभी भी रिफंडेबल डिपॉज़िट, रजिस्ट्रेशन शुल्क या प्रीपेड टास्क के पैसे नहीं मांगते।',
    },
  },
};

export function buildAuthorityRealityCheck(
  authorityId: AuthorityId | undefined,
  language: LanguageCode,
): AuthorityRealityCheck | undefined {
  if (!authorityId) return undefined;
  const spec = AUTHORITY_FACTS[authorityId][language];
  return {
    authorityId,
    claimedLabel: spec.claimedLabel,
    howTheyContact: spec.howTheyContact,
    neverAsk: spec.neverAsk,
  };
}

// --- Feature 1: Scam Playbook Tracker ---
interface PlaybookSpec {
  id: HookPlaybookId;
  name: Record<LanguageCode, string>;
  matchRx: RegExp;
  steps: Array<{
    rx: RegExp;
    nextMove: Record<LanguageCode, string>;
  }>;
}

const PLAYBOOKS: PlaybookSpec[] = [
  {
    id: 'digital_arrest',
    name: {
      en: 'Digital Arrest Script',
      hinglish: 'Digital Arrest Script',
      hi: 'डिजिटल अरेस्ट स्क्रिप्ट',
    },
    matchRx: /\b(digital arrest|virtual custody|keep camera on|cbi|ncb|enforcement directorate|money laundering|arrest warrant)\b|(डिजिटल अरेस्ट|वीडियो कॉल पर गिरफ्तार|सीबीआई)/i,
    steps: [
      {
        rx: /\b(parcel|aadhaar|trai|sim|cbi|police|case|warrant)\b|(पार्सल|आधार|सीबीआई)/i,
        nextMove: {
          en: 'They will push you onto WhatsApp/Skype video and tell you to keep the camera on and tell nobody.',
          hinglish: 'Agle step mein woh WhatsApp/Skype video par aane, camera on rakhne aur kisi ko na batane ko kahenge.',
          hi: 'अगले कदम में वे व्हाट्सएप/स्काइप वीडियो कॉल पर आने, कैमरा चालू रखने और किसी को न बताने को कहेंगे।',
        },
      },
      {
        rx: /\b(video|skype|whatsapp|camera on|tell nobody|don'?t tell|quiet room|stay on)\b|(कैमरा चालू|किसी को मत बताना)/i,
        nextMove: {
          en: 'They will claim you are under "digital arrest" and show fake warrant documents.',
          hinglish: 'Agle step mein woh aapko "digital arrest" mein bata kar nakli warrant dikhayenge.',
          hi: 'अगले कदम में वे आपको "डिजिटल अरेस्ट" बताकर नकली वारंट दिखाएंगे।',
        },
      },
      {
        rx: /\b(digital arrest|warrant|interrogation|custody|guilt)\b|(डिजिटल अरेस्ट|वारंट)/i,
        nextMove: {
          en: 'They will demand a large transfer to an "RBI verification safe account" to clear your name.',
          hinglish: 'Agle step mein woh "RBI verification safe account" mein badi rakam transfer karne ko kahenge.',
          hi: 'अगले कदम में वे नाम साफ करने के लिए "आरबीआई सेफ अकाउंट" में बड़ी रकम भेजने को कहेंगे।',
        },
      },
      {
        rx: /\b(safe account|transfer|rs\.?|inr|₹|upi|deposit|money)\b|(सेफ अकाउंट|रुपये|पैसे)/i,
        nextMove: {
          en: 'After one transfer, they invent another "clearance" fee. Hang up now and alert family/1930.',
          hinglish: 'Ek baar paise dene ke baad woh aur "clearance fee" maangenge. Abhi call kaatein aur family/1930 ko batayein.',
          hi: 'एक बार पैसे देने के बाद वे और "क्लियरेंस फीस" मांगेंगे। अभी कॉल काटें और परिवार/1930 को बताएं।',
        },
      },
    ],
  },
  {
    id: 'voice_clone_relative',
    name: {
      en: 'Panicked Relative / Cloned Voice Script',
      hinglish: 'Panicked Relative / Cloned Voice Script',
      hi: 'घबराया रिश्तेदार / क्लोन आवाज़ स्क्रिप्ट',
    },
    matchRx: /\b(accident|hospital|icu|bail|custody|lost my phone|new number|mom|dad|son|daughter|relative|beta|beti)\b|(एक्सीडेंट|अस्पताल|जमानत)/i,
    steps: [
      {
        rx: /\b(new number|lost my phone|broken phone|calling)\b|(नए नंबर|फोन खो गया)/i,
        nextMove: {
          en: 'They will describe a sudden accident or police arrest to trigger immediate panic.',
          hinglish: 'Agle step mein woh achanak accident ya police pakad lene ki khabar dekar ghabrahat paida karenge.',
          hi: 'अगले कदम में वे अचानक एक्सीडेंट या पुलिस द्वारा पकड़े जाने की कहानी सुनाकर घबराहट पैदा करेंगे।',
        },
      },
      {
        rx: /\b(accident|hospital|icu|jail|police|arrest|bail|injured)\b|(एक्सीडेंट|अस्पताल|थाने)/i,
        nextMove: {
          en: 'They will tell you "don\'t tell Mom/Dad" so nobody verifies on the real saved number.',
          hinglish: 'Agle step mein woh kahenge "Mummy/Papa ko mat batana" taaki aap asli number par confirm na karein.',
          hi: 'अगले कदम में वे कहेंगे "मम्मी/पापा को मत बताना" ताकि आप असली नंबर पर पुष्टि न करें।',
        },
      },
      {
        rx: /\b(don'?t tell|mat batana|secret|stay on|no time)\b|(मत बताना)/i,
        nextMove: {
          en: 'They will demand immediate UPI transfer to an unfamiliar hospital/friend ID.',
          hinglish: 'Agle step mein woh kisi anjaan UPI ID par turant paise bhejne ko kahenge.',
          hi: 'अगले कदम में वे किसी अनजान यूपीआई आईडी पर तुरंत पैसे भेजने को कहेंगे।',
        },
      },
      {
        rx: /\b(upi|send|transfer|rs\.?|inr|₹|gpay|paytm|phonepe)\b|(यूपीआई|पैसे भेजें|रुपये)/i,
        nextMove: {
          en: 'They will ask for a second transfer before you check. Hang up and call your relative\'s saved number.',
          hinglish: 'Woh aur paise maangenge. Phone kaatein aur apne relative ke saved number par khud call karein.',
          hi: 'वे और पैसे मांगेंगे। कॉल काटें और अपने रिश्तेदार के सेव किए गए नंबर पर स्वयं कॉल करें।',
        },
      },
    ],
  },
  {
    id: 'courier_customs',
    name: {
      en: 'Fake Courier / Customs Parcel Script',
      hinglish: 'Fake Courier / Customs Parcel Script',
      hi: 'नकली कूरियर / कस्टम पार्सल स्क्रिप्ट',
    },
    matchRx: /\b(fedex|dhl|bluedart|delhivery|india post|drugs parcel|customs|redelivery)\b|(पार्सल|कस्टम)/i,
    steps: [
      {
        rx: /\b(parcel|fedex|dhl|bluedart|india post|customs)\b|(पार्सल|कस्टम)/i,
        nextMove: {
          en: 'They will claim illegal items (drugs/passports) or unpaid duty and transfer you to a fake officer.',
          hinglish: 'Agle step mein woh parcel mein illegal saman bata kar aapko nakli officer se connect karenge.',
          hi: 'अगले कदम में वे पार्सल में अवैध सामान बताकर आपकी बात नकली अधिकारी से कराएंगे।',
        },
      },
      {
        rx: /\b(drugs|narcotics|police|cbi|officer|aadhaar)\b/i,
        nextMove: {
          en: 'They will demand secrecy and push you onto a video call or ask for a clearance/redelivery fee.',
          hinglish: 'Agle step mein woh secrecy maangenge aur clearance ya redelivery fee bharne ko kahenge.',
          hi: 'अगले कदम में वे गोपनीयता रखवाएंगे और क्लियरेंस या रीडिलीवरी शुल्क मांगेंगे।',
        },
      },
      {
        rx: /\b(fee|deposit|pay|transfer|link|click|rs\.?|inr|₹)\b/i,
        nextMove: {
          en: 'Never pay or click the tracking link. Verify only inside the official courier app.',
          hinglish: 'Koi fee ya link par click na karein. Sirf official courier app par tracking check karein.',
          hi: 'कोई शुल्क न दें और लिंक न खोलें। केवल आधिकारिक कूरियर ऐप पर ट्रैकिंग जांचें।',
        },
      },
    ],
  },
  {
    id: 'electricity_cut',
    name: {
      en: 'Electricity Disconnection Script',
      hinglish: 'Electricity Disconnection Script',
      hi: 'बिजली कनेक्शन कटने की स्क्रिप्ट',
    },
    matchRx: /\b(electricity|power will be disconnected|bijli|meter|bescom|mseb|unpaid bill)\b|(बिजली कट)/i,
    steps: [
      {
        rx: /\b(electricity|power|bijli|disconnected|tonight|today)\b|(बिजली)/i,
        nextMove: {
          en: 'They will tell you to call a personal mobile number or click a quick-update link immediately.',
          hinglish: 'Agle step mein woh kisi personal mobile number par call karne ya bill link kholne ko kahenge.',
          hi: 'अगले कदम में वे किसी निजी मोबाइल नंबर पर कॉल करने या बिल अपडेट लिंक खोलने को कहेंगे।',
        },
      },
      {
        rx: /\b(call|link|click|update|verify)\b/i,
        nextMove: {
          en: 'They will ask you to install AnyDesk/TeamViewer/APK or pay a small token Rs 10 fee to capture your PIN.',
          hinglish: 'Agle step mein woh AnyDesk/TeamViewer/APK install karne ya Rs 10 bharne ko kahenge taaki PIN chori ho sake.',
          hi: 'अगले कदम में वे एनीडेस्क/टीमव्यूअर/एपीके इंस्टॉल करने या पिन चुराने के लिए छोटा भुगतान करने को कहेंगे।',
        },
      },
      {
        rx: /\b(anydesk|teamviewer|apk|otp|pin|upi|pay)\b/i,
        nextMove: {
          en: 'Once remote access or PIN is entered, they drain the bank account. Check your official DISCOM app only.',
          hinglish: 'Screen-share ya PIN milte hi woh khata khali kar denge. Sirf official bijli app mein bill dekhein.',
          hi: 'स्क्रीन-शेयर या पिन मिलते ही वे खाता खाली कर देंगे। केवल आधिकारिक बिजली ऐप में बिल देखें।',
        },
      },
    ],
  },
  {
    id: 'kyc_freeze',
    name: {
      en: 'Fake Bank / SIM KYC Freeze Script',
      hinglish: 'Fake Bank / SIM KYC Freeze Script',
      hi: 'नकली बैंक / सिम केवाईसी स्क्रिप्ट',
    },
    matchRx: /\b(kyc|pan update|aadhaar.*suspend|sim.*block|account.*(block|suspend|freeze|deactivat|pause))\b|(केवाईसी|सिम बंद|खाता बंद)/i,
    steps: [
      {
        rx: /\b(kyc|pan|aadhaar|sim|account)\b/i,
        nextMove: {
          en: 'They will send a lookalike link or ask you to install an update APK or screen-share app.',
          hinglish: 'Agle step mein woh lookalike link bhejenge ya APK/screen-share app install karne ko kahenge.',
          hi: 'अगले कदम में वे नकली लिंक भेजेंगे या एपीके/स्क्रीन-शेयर ऐप इंस्टॉल करने को कहेंगे।',
        },
      },
      {
        rx: /\b(http|www\.|\.xyz|\.com|\.in|bit\.ly|apk|anydesk|teamviewer)\b/i,
        nextMove: {
          en: 'The fake page or caller will ask for your OTP, ATM/UPI PIN, or CVV.',
          hinglish: 'Agle step mein nakli page ya caller aapse OTP, PIN ya CVV maangega.',
          hi: 'अगले कदम में नकली पेज या कॉलर आपसे ओटीपी, पिन या सीवीवी मांगेगा।',
        },
      },
      {
        rx: /\b(otp|pin|cvv|password|card)\b|(ओटीपी|पिन|सीवीवी)/i,
        nextMove: {
          en: 'Do not enter credentials. Close the page and check inside your official bank app.',
          hinglish: 'Koi detail na bharein. Page band karein aur apne official bank app mein status dekhein.',
          hi: 'कोई विवरण न भरें। पेज बंद करें और अपने आधिकारिक बैंक ऐप में स्थिति जांचें।',
        },
      },
    ],
  },
  {
    id: 'job_task',
    name: {
      en: 'Fake Part-Time Job / Prepaid Task Script',
      hinglish: 'Fake Part-Time Job / Prepaid Task Script',
      hi: 'नकली पार्ट-टाइम जॉब / टास्क स्क्रिप्ट',
    },
    matchRx:
      /\b(prepaid task|daily task|like youtube|hotel rating|earn\s*(?:rs\.?|inr|₹)?\s*\d[\d,]*\s*(?:\/|per)\s*(?:day|hour|week|task)|(?:rs\.?|inr|₹)\s*\d[\d,]*\s*(?:\/|per)\s*(?:day|hour|task)|registration fee|joining fee|only \d+ slots? left|(?:work[- ]from[- ]home|part[- ]time)[^\n.]{0,40}\b(?:task|earn|salary|fee|deposit|slots?|youtube|rating|telegram))\b|(घर बैठे कमाई|प्रीपेड टास्क|टास्क)/i,
    steps: [
      {
        rx: /\b(job|work-from-home|part-time|hotel|youtube|earn|slots? left)\b/i,
        nextMove: {
          en: 'They will move you to Telegram/WhatsApp and pay a tiny initial reward to build false trust.',
          hinglish: 'Agle step mein woh Telegram/WhatsApp par bulakar pehle chhota reward denge taaki bharosa bane.',
          hi: 'अगले कदम में वे टेलीग्राम/व्हाट्सएप पर बुलाकर भरोसा बनाने के लिए छोटा इनाम देंगे।',
        },
      },
      {
        rx: /\b(telegram|whatsapp|mentor|coordinator)\b/i,
        nextMove: {
          en: 'They will ask for a "refundable deposit", "registration fee", or "prepaid task" payment.',
          hinglish: 'Agle step mein woh "refundable deposit", "registration fee" ya "prepaid task" ke paise maangenge.',
          hi: 'अगले कदम में वे "रिफंडेबल डिपॉज़िट", "रजिस्ट्रेशन फीस" या "प्रीपेड टास्क" के पैसे मांगेंगे।',
        },
      },
      {
        rx: /\b(deposit|fee|pay|upi|rs\.?|inr|₹)\b/i,
        nextMove: {
          en: 'Each task demands a bigger deposit and locks your money. Stop before paying anything.',
          hinglish: 'Har task par aur bada deposit maanga jaata hai. Koi bhi paisa dene se pehle ruk jaayein.',
          hi: 'हर टास्क पर बड़ा डिपॉज़िट मांगा जाता है। कोई भी पैसा देने से पहले रुक जाएं।',
        },
      },
    ],
  },
  {
    id: 'investment_group',
    name: {
      en: 'Fake VIP Investment / Crypto Group Script',
      hinglish: 'Fake VIP Investment / Crypto Group Script',
      hi: 'नकली वीआईपी निवेश / क्रिप्टो ग्रुप स्क्रिप्ट',
    },
    matchRx: /\b(vip[^\n.]{0,15}group|guaranteed \d+%|institutional ipo|block deal|crypto mentor|forex profit|double your money|usdt)\b|(पैसे डबल|गारंटीड रिटर्न)/i,
    steps: [
      {
        rx: /\b(vip|group|mentor|guaranteed|ipo|block deal|crypto|forex)\b/i,
        nextMove: {
          en: 'They will show fake profit screenshots and push you to deposit into an unlisted trading app.',
          hinglish: 'Agle step mein woh nakli profit dikhakar anjaan trading app mein paise daalne ko kahenge.',
          hi: 'अगले कदम में वे नकली मुनाफा दिखाकर अनजान ट्रेडिंग ऐप में पैसे डालने को कहेंगे।',
        },
      },
      {
        rx: /\b(invest|deposit|usdt|transfer|rs\.?|inr|₹)\b/i,
        nextMove: {
          en: 'When you try to withdraw, they demand fake "tax" or "commission" fees. Never deposit.',
          hinglish: 'Withdrawal ke samay woh nakli tax ya fee maangenge. Kabhi paise na daalein.',
          hi: 'पैसे निकालने के समय वे नकली टैक्स या शुल्क मांगेंगे। कभी पैसे न डालें।',
        },
      },
    ],
  },
  {
    id: 'loan_app',
    name: {
      en: 'Predatory Instant Loan App Script',
      hinglish: 'Predatory Instant Loan App Script',
      hi: 'नकली इंस्टेंट लोन ऐप स्क्रिप्ट',
    },
    matchRx: /\b(loan|emi|morphed photo|contacts|extortion|blackmail|install (this )?apk)\b/i,
    steps: [
      {
        rx: /\b(loan|apk|processing fee)\b/i,
        nextMove: {
          en: 'The app harvests your contacts and gallery permissions or asks for an upfront processing fee.',
          hinglish: 'App aapke contacts aur photos copy karta hai ya pehle processing fee maangta hai.',
          hi: 'ऐप आपके संपर्क और फ़ोटो कॉपी कर लेता है या पहले प्रोसेसिंग फीस मांगता है।',
        },
      },
      {
        rx: /\b(morphed|contacts|blackmail|extortion|threat)\b/i,
        nextMove: {
          en: 'They threaten to message your contacts unless you keep paying. Do not pay; report on 1930 and cybercrime.gov.in.',
          hinglish: 'Woh contacts ko message bhejne ki dhamki dete hain. Paise na dein; 1930 aur cybercrime.gov.in par report karein.',
          hi: 'वे संपर्कों को संदेश भेजने की धमकी देते हैं। पैसे न दें; 1930 और cybercrime.gov.in पर रिपोर्ट करें।',
        },
      },
    ],
  },
  {
    id: 'otp_prize_lottery',
    name: {
      en: 'Fake Prize / Lottery / OTP Claim Script',
      hinglish: 'Fake Prize / Lottery / OTP Claim Script',
      hi: 'नकली इनाम / लॉटरी / ओटीपी स्क्रिप्ट',
    },
    matchRx:
      /\b(claim (?:your )?(?:prize|reward|lottery|winnings?|gift|bonus|cashback)|you (?:have )?won|lucky draw|lottery winner|kbc (?:lottery|prize|winner)|gift voucher|prize money)\b|(इनाम|लॉटरी|कैशबैक जीतने)/i,
    steps: [
      {
        rx: /\b(prize|lottery|reward|won|lucky draw|cashback|gift|bonus)\b|(इनाम|लॉटरी|कैशबैक)/i,
        nextMove: {
          en: 'They will ask for your OTP, UPI PIN, or a small "processing fee" to release or claim the prize.',
          hinglish: 'Agle step mein woh prize chhudane ke naam par OTP, UPI PIN ya "processing fee" maangenge.',
          hi: 'अगले कदम में वे इनाम दिलाने के नाम पर ओटीपी, यूपीआई पिन या "प्रोसेसिंग फीस" मांगेंगे।',
        },
      },
      {
        rx: /\b(otp|pin|fee|pay|send|transfer|upi|link|click)\b|(ओटीपी|पिन|शुल्क)/i,
        nextMove: {
          en: 'Sharing the OTP or paying a claim fee empties your account. Real prizes never ask for OTPs or upfront fees.',
          hinglish: 'OTP batane ya claim fee dene se khata khali ho jaata hai. Asli prize kabhi OTP ya advance fee nahi maangta.',
          hi: 'ओटीपी बताने या क्लेम फीस देने से खाता खाली हो जाता है। असली इनाम कभी ओटीपी या एडवांस फीस नहीं मांगता।',
        },
      },
    ],
  },
];

export function matchScamPlaybook(
  text: string,
  tactics: TacticTag[],
  language: LanguageCode,
  verdict: Verdict,
): PlaybookMatch | undefined {
  if (verdict === 'safe') return undefined;
  const combined = text || '';
  let chosen = PLAYBOOKS.find((p) => p.matchRx.test(combined));
  if (!chosen) {
    if (tactics.includes('digital_arrest')) {
      chosen = PLAYBOOKS.find((p) => p.id === 'digital_arrest');
    } else if (tactics.includes('family_emergency')) {
      chosen = PLAYBOOKS.find((p) => p.id === 'voice_clone_relative');
    } else if (
      (tactics.includes('malicious_link_app') || tactics.includes('credential_harvest')) &&
      /\b(kyc|bank|sim|pan|account|card)\b|(केवाईसी|बैंक|सिम|खाता)/i.test(combined)
    ) {
      chosen = PLAYBOOKS.find((p) => p.id === 'kyc_freeze');
    }
  }
  if (!chosen) return undefined;

  let highestStep = 1;
  for (let i = 0; i < chosen.steps.length; i++) {
    if (chosen.steps[i].rx.test(combined)) {
      highestStep = i + 1;
    }
  }
  const total = chosen.steps.length;
  const stepIdx = Math.min(highestStep - 1, total - 1);
  const nextMove = chosen.steps[stepIdx].nextMove[language];
  const name = chosen.name[language];

  const summaryLine =
    language === 'hi'
      ? `स्क्रिप्ट मिलान: ${name} — चरण ${highestStep}/${total}। वे आगे क्या मांगेंगे: ${nextMove}`
      : language === 'hinglish'
        ? `Script match: ${name} — Step ${highestStep} of ${total}. Woh aage kya maangenge: ${nextMove}`
        : `Script match: ${name} — Step ${highestStep} of ${total}. What they ask NEXT: ${nextMove}`;

  return {
    id: chosen.id,
    name,
    stepCurrent: highestStep,
    stepTotal: total,
    nextMove,
    summaryLine: sanitizeHookText(summaryLine),
  };
}

// --- Feature 2: Red-Flag Evidence Quotes ---
export function extractEvidenceQuotes(
  rawText: string,
  signals: SignalReport,
  language: LanguageCode,
  verdict: Verdict,
): EvidenceQuote[] {
  if (verdict === 'safe' || !rawText.trim()) return [];
  const quotes: EvidenceQuote[] = [];
  const seenQuotes = new Set<string>();
  const { deobfuscated } = normalizeScamText(rawText);

  for (const match of signals.matches) {
    if (match.tactic === 'safe_transactional') continue;
    const rule = SIGNAL_RULES.find((r) => r.tactic === match.tactic);
    if (!rule) continue;

    let rawPhrase = '';
    for (const rx of rule.patterns) {
      const m = rawText.match(rx);
      if (m && m[0]) {
        rawPhrase = m[0].trim();
        break;
      }
    }
    if (!rawPhrase) {
      for (const rx of rule.patterns) {
        const m = deobfuscated.match(rx);
        if (m && m[0]) {
          rawPhrase = m[0].trim();
          break;
        }
      }
    }
    if (!rawPhrase && match.matchedTerms[0]) {
      rawPhrase = match.matchedTerms[0];
    }
    if (!rawPhrase) continue;

    const masked = capString(maskSensitiveDigitsInQuote(rawPhrase), 85);
    const key = masked.toLowerCase();
    if (!masked || seenQuotes.has(key)) continue;
    seenQuotes.add(key);

    const tacticLabel = match.label[language];
    const formatted =
      language === 'hi'
        ? `उन्होंने कहा: '${masked}' — ${tacticLabel}`
        : language === 'hinglish'
          ? `Unhone kaha: '${masked}' — ${tacticLabel}`
          : `They said: '${masked}' — ${tacticLabel}`;

    quotes.push({
      quote: masked,
      tactic: match.tactic,
      tacticLabel,
      formatted: sanitizeHookText(formatted),
    });
    if (quotes.length >= 3) break;
  }

  return quotes;
}

// --- Feature 3: Exit Lines ---
export function buildExitLines(opts: {
  situation: Situation;
  authorityId?: AuthorityId;
  tactics: TacticTag[];
  language: LanguageCode;
  verdict: Verdict;
}): string[] {
  const { situation, authorityId, tactics, language, verdict } = opts;
  if (verdict === 'safe') return [];

  if (situation === 'already_paid' || situation === 'already_shared_info') {
    const lines =
      language === 'hi'
        ? [
            'मैं अभी यह कॉल समाप्त कर रहा हूँ और अपने बैंक तथा 1930 पर बात कर रहा हूँ।',
            'मैं कोई और ओटीपी नहीं बताऊँगा और किसी "रिफंड" के लिए अतिरिक्त पैसे नहीं भेजूँगा।',
          ]
        : language === 'hinglish'
          ? [
              'Main abhi call band kar raha hoon aur seedha apne bank aur 1930 par baat kar raha hoon.',
              'Main koi naya OTP ya "refund fee" bilkul nahi bhejunga.',
            ]
          : [
              'I am ending this call immediately and contacting my bank and 1930.',
              'I will not share another OTP or pay any fee to reverse a transaction.',
            ];
    return lines.map(sanitizeHookText);
  }

  if (tactics.includes('family_emergency')) {
    const lines =
      language === 'hi'
        ? [
            'रुकिए—पैसे भेजने से पहले परिवार की एक निजी बात बताएं या मैं अभी आपके सेव किए गए नंबर पर वापस कॉल करता हूँ।',
            'मैं दो मिनट में परिवार से सीधे पुष्टि करके ही कोई कदम उठाऊँगा।',
          ]
        : language === 'hinglish'
          ? [
              'Ruko—paise bhejne se pehle ghar ki koi private baat batao ya main aapke saved number par call back kar raha hoon.',
              'Main 2 minute mein family se confirm karke hi kuch bhejunga.',
            ]
          : [
              'Wait—before I send anything, answer a private family question or wait while I call your saved number.',
              'I am hanging up for two minutes to check directly with family.',
            ];
    return lines.map(sanitizeHookText);
  }

  if (authorityId === 'police_cbi_ed_court' || authorityId === 'rbi' || tactics.includes('digital_arrest')) {
    const lines =
      language === 'hi'
        ? [
            'मैं वीडियो कॉल पर किसी कानूनी या पुलिस मामले पर बात नहीं करता। कृपया मेरे पते पर लिखित आधिकारिक नोटिस भेजें।',
            'मैं अभी फोन काटकर अपने परिवार और स्थानीय पुलिस थाने से स्वयं पुष्टि कर रहा हूँ।',
            'कृपया इस नंबर पर दोबारा कॉल न करें।',
          ]
        : language === 'hinglish'
          ? [
              'Main video call par kisi police ya court matter par baat nahi karta. Kripya mere address par official written notice bhejein.',
              'Main abhi call kaat kar apne family aur local police station se khud confirm kar raha hoon.',
              'Is number par dobara call mat kijiye.',
            ]
          : [
              'I do not handle police, CBI, or legal matters on video calls. Please send an official written notice to my address.',
              'I am hanging up now to verify this directly with my family and local police station.',
              'Do not ask me to keep my camera on or stay silent; I am disconnecting now.',
            ];
    return lines.map(sanitizeHookText);
  }

  if (authorityId === 'courier' || authorityId === 'telecom_trai') {
    const lines =
      language === 'hi'
        ? [
            'मैं कॉल पर किसी अधिकारी से बात नहीं करूँगा और कोई शुल्क नहीं दूँगा। मैं आधिकारिक ऐप पर स्वयं जांचूँगा।',
            'मैं अभी कॉल काट रहा हूँ और अपने सेव किए गए नंबरों से पुष्टि करूँगा।',
          ]
        : language === 'hinglish'
          ? [
              'Main call par kisi transferred officer se baat nahi karunga aur koi fee nahi dunga. Main official app par khud check karunga.',
              'Main abhi phone rakh raha hoon aur alag se verify karunga.',
            ]
          : [
              'I do not pay parcel fees or speak to officers transferred on a call. I will check the official app directly.',
              'Please do not ask me to stay on the line; I am hanging up to verify independently.',
            ];
    return lines.map(sanitizeHookText);
  }

  if (authorityId === 'employer') {
    const lines =
      language === 'hi'
        ? [
            'मैं किसी नौकरी या कार्य के लिए कोई रजिस्ट्रेशन शुल्क या डिपॉज़िट नहीं देता।',
            'मैं कंपनी की आधिकारिक वेबसाइट से स्वयं इसकी पुष्टि करूँगा। धन्यवाद।',
          ]
        : language === 'hinglish'
          ? [
              'Main kisi job ya task ke liye koi registration fee ya refundable deposit nahi deta.',
              'Main company ki official website par khud check karunga. Thank you.',
            ]
          : [
              'I never pay registration fees or deposits for any job or task.',
              'I will verify this offer directly on the company\'s official website. Goodbye.',
            ];
    return lines.map(sanitizeHookText);
  }

  // Default (Bank / General Hook)
  const lines =
    language === 'hi'
      ? [
          'मैं इनकमिंग कॉल पर केवाईसी, ओटीपी या पिन की पुष्टि नहीं करता। मैं अपने आधिकारिक बैंक ऐप या शाखा में जांचूँगा।',
          'मैं अभी कॉल काटकर अपने डेबिट कार्ड के पीछे लिखे नंबर पर स्वयं कॉल कर रहा हूँ।',
        ]
      : language === 'hinglish'
        ? [
            'Main incoming call par KYC, OTP ya PIN confirm nahi karta. Main apne official bank app ya branch mein check karunga.',
            'Main abhi call kaat kar apne debit card ke peeche wale official number par khud call kar raha hoon.',
          ]
        : [
            'I never confirm KYC, OTP, or account updates on incoming calls. I will check inside my official app or branch.',
            'I am disconnecting now and calling the official number printed on the back of my card.',
          ];
  return lines.map(sanitizeHookText);
}

// --- Feature 5: Panic-Adaptive Brevity ---
export function detectDistressCues(rawText: string): { detected: boolean; cues: string[] } {
  const text = rawText || '';
  const cues: string[] = [];
  const alphaChars = text.match(/[A-Za-z]/g) || [];
  const upperChars = text.match(/[A-Z]/g) || [];
  if (alphaChars.length >= 12 && upperChars.length / alphaChars.length >= 0.45) {
    cues.push('High ALL-CAPS distress formatting');
  }
  if (/!{2,}/.test(text)) {
    cues.push('Multiple urgent exclamation marks');
  }
  if (
    /\b(help me|please help|scared|terrified|panicking|panic|crying|shaking|what should i do|what do i do|i already sent|i am trapped|save me|bachao|dar lag raha|ghabra|madad)\b/i.test(
      text,
    ) ||
    /(मदद|बचाओ|डर लग रहा|घबरा)/.test(text)
  ) {
    cues.push('Explicit distress or urgency wording');
  }
  return { detected: cues.length > 0, cues };
}

// --- Feature 7: Hook Anatomy ---
const HOOK_ANATOMY_BANK: Record<Exclude<TacticTag, 'safe_transactional'>, Record<LanguageCode, string>> = {
  urgency_pressure: {
    en: 'Artificial countdowns stop your brain from pausing or checking calmly with family.',
    hinglish: 'Jaldi baazi ki deadline aapke dimaag ko ruk kar sochne aur family se poochhne se rokti hai.',
    hi: 'जल्दबाज़ी की समयसीमा आपके दिमाग को शांत होकर सोचने और परिवार से पूछने से रोकती है।',
  },
  isolation_secrecy: {
    en: 'Telling you to keep silent keeps anyone nearby from spotting the scam in five seconds.',
    hinglish: 'Kisi ko na batane ki shart isliye hoti hai taaki ghar ka koi insaan turant scam na pakad le.',
    hi: 'किसी को न बताने की शर्त इसलिए रखी जाती है ताकि आसपास का कोई व्यक्ति तुरंत धोखाधड़ी न पकड़ ले।',
  },
  authority_impersonation: {
    en: 'Using police, CBI, or bank names triggers instant fear and obedience so you stop questioning.',
    hinglish: 'Police, CBI ya bank ka naam sunkar dar paida hota hai aur log sawaal karna band kar dete hain.',
    hi: 'पुलिस, सीबीआई या बैंक का नाम डर और आज्ञाकारिता पैदा करता है ताकि आप सवाल पूछना बंद कर दें।',
  },
  digital_arrest: {
    en: '"Digital arrest" is a made-up trap to hold you on camera until fear pushes you to transfer money.',
    hinglish: '"Digital arrest" ek nakli jaal hai jisse video call par dara kar paise transfer karwaye jaate hain.',
    hi: '"डिजिटल अरेस्ट" एक नकली जाल है जिससे वीडियो कॉल पर डराकर पैसे ट्रांसफर करवाए जाते हैं।',
  },
  family_emergency: {
    en: 'A crying loved one or accident claim uses love and shock so you pay before calling their saved number.',
    hinglish: 'Apnon ke accident ya hospital ka dar pyaar aur shock ka fayda utha kar bina verify kiye paise mangwata hai.',
    hi: 'किसी अपने के एक्सीडेंट या अस्पताल का डर भावनात्मक झटका देकर बिना पुष्टि के पैसे मंगवाने के लिए बनाया जाता है।',
  },
  credential_harvest: {
    en: 'Asking for an OTP, PIN, or CVV lets them empty your bank account the moment panic lowers your guard.',
    hinglish: 'OTP, PIN ya CVV milte hi ghabrahat ke dauran aapke account se turant paise nikal liye jaate hain.',
    hi: 'ओटीपी, पिन या सीवीवी मिलते ही घबराहट का फायदा उठाकर तुरंत खाते से पैसे निकाल लिए जाते हैं।',
  },
  money_demand: {
    en: 'Asking for a "safe account" transfer or verification fee disguises theft as a temporary safety step.',
    hinglish: '"Safe account" ya verification deposit keh kar chori ko ek surakshit step ki tarah dikhaya jaata hai.',
    hi: '"सेफ अकाउंट" या वेरिफिकेशन शुल्क कहकर चोरी को एक अस्थायी सुरक्षा कदम की तरह दिखाया जाता है।',
  },
  remote_access: {
    en: 'Screen-share apps let scammers watch your PINs and operate your banking apps behind your back.',
    hinglish: 'Screen-share app se scammer aapke phone ki screen dekh kar khud banking app chala sakta hai.',
    hi: 'स्क्रीन-शेयर ऐप से ठग आपके फोन की स्क्रीन देखकर खुद बैंकिंग ऐप चला सकता है।',
  },
  malicious_link_app: {
    en: 'Lookalike links and APK files steal passwords or silently read your incoming OTP SMS messages.',
    hinglish: 'Nakli link aur APK file aapke password churate hain ya chupke se OTP SMS padh lete hain.',
    hi: 'नकली लिंक और एपीके फ़ाइलें पासवर्ड चुराती हैं या चुपचाप आपके ओटीपी एसएमएस पढ़ लेती हैं।',
  },
  channel_switch: {
    en: 'Pushing you onto WhatsApp or Telegram moves the conversation away from monitored bank records.',
    hinglish: 'WhatsApp ya Telegram par bulane se scammer official bank logs aur spam filters se bach jaata hai.',
    hi: 'व्हाट्सएप या टेलीग्राम पर बुलाने से ठग आधिकारिक बैंक रिकॉर्ड और स्पैम फ़िल्टर से बच जाता है।',
  },
  too_good_to_be_true: {
    en: 'Exciting prizes, easy daily jobs, or scarce slots rush you into paying a small first deposit.',
    hinglish: 'Bade inaam, aasan kaam ya "limited slots" ka lalach aapko jaldi pehla deposit dene ke liye uksata hai.',
    hi: 'बड़े इनाम, आसान कमाई या सीमित स्लॉट का लालच आपको जल्दी पहला डिपॉज़िट देने के लिए उकसाता है।',
  },
  callback_refusal: {
    en: 'Stopping you from hanging up keeps you trapped inside their story instead of hearing the truth.',
    hinglish: 'Phone kaatne se rokna aapko unki nakli kahani mein bandhe rakhta hai taaki aap sach na jaan sakein.',
    hi: 'फोन काटने से रोकना आपको उनकी नकली कहानी में फंसाए रखता है ताकि आप सच्चाई न जान सकें।',
  },
};

export function buildHookAnatomy(
  tactics: TacticTag[],
  language: LanguageCode,
  verdict: Verdict,
): HookAnatomyItem[] {
  if (verdict === 'safe') return [];
  const items: HookAnatomyItem[] = [];
  for (const tactic of tactics) {
    if (tactic === 'safe_transactional') continue;
    const rule = SIGNAL_RULES.find((r) => r.tactic === tactic);
    const whyUsed = HOOK_ANATOMY_BANK[tactic]?.[language];
    if (!whyUsed) continue;
    items.push({
      tactic,
      label: rule?.label[language] ?? tactic,
      whyUsed: sanitizeHookText(whyUsed),
    });
    if (items.length >= 4) break;
  }
  return items;
}

// --- Feature 10: Identity vs Channel Mismatch ---
export function detectIdentityChannelMismatch(opts: {
  rawText: string;
  evidence: Evidence;
  authorityId?: AuthorityId;
  claimedIdentityLabel: string;
  tactics: TacticTag[];
  language: LanguageCode;
  verdict: Verdict;
}): IdentityChannelMismatch | undefined {
  const { rawText, evidence, authorityId, claimedIdentityLabel, tactics, language, verdict } = opts;
  if (verdict === 'safe') return undefined;
  const lower = (rawText || '').toLowerCase();

  let channelUsed = '';
  if (
    evidence.hasVideoFrames ||
    evidence.hasInlineVideoWithAudio ||
    /\b(whatsapp|skype|telegram|video call)\b/i.test(lower)
  ) {
    channelUsed = 'WhatsApp / Telegram / Video Call';
  } else if (/@(gmail|yahoo|outlook|hotmail)\.com\b/i.test(lower)) {
    channelUsed = 'Free personal webmail (@gmail/@yahoo/@outlook)';
  } else if (/\b(new number|unknown number|lost my phone)\b/i.test(lower)) {
    channelUsed = 'New / unknown phone number';
  } else if (/\b(anydesk|teamviewer|quicksupport|\.apk)\b/i.test(lower)) {
    channelUsed = 'Remote screen-share or APK download';
  } else if (tactics.includes('malicious_link_app')) {
    channelUsed = 'Unverified / lookalike web link';
  }

  if (!channelUsed) return undefined;

  if (authorityId || tactics.includes('family_emergency')) {
    const claimed = tactics.includes('family_emergency')
      ? 'Family member / relative'
      : claimedIdentityLabel;
    const explanation =
      language === 'hi'
        ? `दावा "${claimed}" का है, लेकिन माध्यम "${channelUsed}" है—असली संस्थान या परिवार इस तरह तुरंत पैसे या गोपनीयता नहीं मांगते।`
        : language === 'hinglish'
          ? `Daava "${claimed}" ka hai, lekin channel "${channelUsed}" hai—asli sanstha ya family is tarah turant paise ya secrecy nahi maangti.`
          : `Claims to be ${claimed}, but contacted via ${channelUsed}—real offices and relatives can always be verified back on official or saved numbers.`;

    return {
      detected: true,
      claimedIdentity: claimed,
      channelUsed,
      explanation: sanitizeHookText(explanation),
    };
  }
  return undefined;
}

// --- Feature 11: Escalation Timeline (Multi-Message Thread) ---
export function buildEscalationTimeline(opts: {
  rawText: string;
  language: LanguageCode;
  verdict: Verdict;
}): EscalationTimeline | undefined {
  const { rawText, language, verdict } = opts;
  if (verdict === 'safe') return undefined;

  const rawLines = (rawText || '')
    .split(/\r?\n+|(?=(?:msg|message|turn|step)\s*\d+\s*[:\-])/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);

  if (rawLines.length < 2) return undefined;

  const turns: EscalationTurn[] = [];
  for (let i = 0; i < Math.min(rawLines.length, 5); i++) {
    const line = rawLines[i];
    const { deobfuscated } = normalizeScamText(line);
    const foundTactics: TacticTag[] = [];
    for (const rule of SIGNAL_RULES) {
      if (rule.patterns.some((rx) => rx.test(line) || rx.test(deobfuscated))) {
        foundTactics.push(rule.tactic);
      }
    }
    const excerpt = capString(maskSensitiveDigitsInQuote(line), 70);
    const labels = foundTactics
      .slice(0, 2)
      .map((t) => SIGNAL_RULES.find((r) => r.tactic === t)?.label[language] ?? t);
    const summary =
      labels.length > 0
        ? labels.join(' + ')
        : language === 'hi'
          ? 'संदर्भ / प्रारंभिक संपर्क'
          : language === 'hinglish'
            ? 'Opening hook / context'
            : 'Opening hook / context';

    turns.push({
      step: i + 1,
      excerpt: sanitizeHookText(excerpt),
      tactics: foundTactics,
      summary,
    });
  }

  const anyEscalation =
    turns.length >= 2 && turns.some((t) => t.tactics.length > 0);
  if (!anyEscalation) return undefined;

  const summary = turns
    .map((t) => `Step ${t.step}: ${t.summary}`)
    .join(' -> ');

  return {
    detected: true,
    turns,
    summary: sanitizeHookText(summary),
  };
}

// --- Feature 12: Money-Direction Check ---
export function detectMoneyDirectionTrap(
  rawText: string,
  tactics: TacticTag[],
  language: LanguageCode,
  verdict: Verdict,
): MoneyDirectionCheck | undefined {
  if (verdict === 'safe') return undefined;
  const text = rawText || '';
  const claimsReceive =
    /\b(to receive|for refund|get refund|claim (?:your )?(?:prize|reward|cashback|refund)|cashback|winner|buyer|olx|quikr|salary|payout)\b/i.test(
      text,
    ) || /(पाने के लिए|रिफंड|कैशबैक|इनाम)/.test(text);

  const asksOutflowAction =
    /\b(scan(ned)? (?:this |a |the )?qr|enter [^\n.]{0,20}(?:upi )?pin|collect request|autopay|mandate|pay (?:rs\.?|inr|₹)?\s*\d|deposit|shipping fee|registration fee|handling fee)\b/i.test(
      text,
    ) || /(क्यूआर|पिन|शुल्क|जमा)/.test(text);

  if (!(claimsReceive && (asksOutflowAction || tactics.includes('money_demand')))) {
    return undefined;
  }

  if (language === 'hi') {
    return {
      triggered: true,
      headline: 'पैसे मिलने के नाम पर पैसे भेजने का जाल',
      rule: 'पैसे प्राप्त करने के लिए कभी भी क्यूआर कोड स्कैन नहीं करना पड़ता, यूपीआई पिन नहीं डालना पड़ता और कोई शुल्क नहीं देना पड़ता।',
    };
  }
  if (language === 'hinglish') {
    return {
      triggered: true,
      headline: 'Paise lene ke bahane paise katne ka jaal',
      rule: 'Paise receive karne ke liye kabhi bhi QR scan nahi karna hota, UPI PIN nahi dalna hota aur koi deposit nahi dena hota.',
    };
  }
  return {
    triggered: true,
    headline: 'Money-Direction Trap: "Receive" Claim Actually Sends Your Money',
    rule: 'You NEVER scan a QR code, enter your UPI PIN, approve an AutoPay mandate, or pay a fee to RECEIVE money.',
  };
}

// --- Feature 13: Forward-Safe Warning (< 280 chars) ---
export function buildForwardSafeWarning(opts: {
  language: LanguageCode;
  verdict: Verdict;
  isAfterPayment: boolean;
  claimedIdentityLabel: string;
}): string {
  const { language, verdict, isAfterPayment, claimedIdentityLabel } = opts;
  let msg = '';
  if (verdict === 'safe') {
    msg =
      language === 'hi'
        ? 'सुरक्षा सलाह: संदेश सामान्य दिखता है। फिर भी कभी किसी के साथ ओटीपी, पिन या सीवीवी साझा न करें।'
        : language === 'hinglish'
          ? 'Safety tip: Message normal lag raha hai. Phir bhi kabhi kisi ko OTP, PIN ya CVV share na karein.'
          : 'Safety reminder: This looks routine, yet never share your OTP, PIN, or CVV with anyone.';
  } else if (isAfterPayment) {
    msg =
      language === 'hi'
        ? 'चेतावनी: संदिग्ध लेनदेन की तुरंत सूचना दें। कॉल काटें, कार्ड के पीछे वाले नंबर से बैंक को कॉल करें और 1930 व cybercrime.gov.in पर रिपोर्ट करें।'
        : language === 'hinglish'
          ? 'Alert: Scam lagne par turant call kaatein, bank card ke peeche wale number par call karein aur 1930 / cybercrime.gov.in par report karein.'
          : 'Scam Alert: Hang up now, call your bank on the card-back number, and report immediately on 1930 or cybercrime.gov.in. Never pay any refund fee.';
  } else {
    msg =
      language === 'hi'
        ? `सावधान (${claimedIdentityLabel}): तुरंत कॉल काटें और कोई पैसा, ओटीपी या स्क्रीन-शेयर न दें। सेव नंबर से पुष्टि करें। रिपोर्ट: 1930 / cybercrime.gov.in`
        : language === 'hinglish'
          ? `Savdhan (${claimedIdentityLabel} claim): Turant call kaatein—paisa, OTP ya AnyDesk na dein. Apne saved number se confirm karein. Report: 1930 / cybercrime.gov.in`
          : `Hook Alert (${claimedIdentityLabel} claim): Pause, hang up, and do NOT pay or share OTP/screen access. Verify on a saved/card-back number. Report: 1930 / cybercrime.gov.in`;
  }
  const clean = sanitizeHookText(msg);
  return clean.length < 280 ? clean : capString(clean, 276);
}

// --- Feature 15: Visual Checklist ---
export function buildVisualChecklist(opts: {
  evidence: Evidence;
  tactics: TacticTag[];
  language: LanguageCode;
  verdict: Verdict;
  observations?: ObservationItem[];
}): string[] | undefined {
  const { evidence, tactics, language, verdict, observations = [] } = opts;
  const hasMedia = evidence.hasImage || evidence.hasVideoFrames || evidence.hasInlineVideoWithAudio;
  const visualHook =
    hasMedia ||
    (verdict !== 'safe' &&
      (tactics.includes('digital_arrest') || tactics.includes('malicious_link_app')));
  if (!visualHook) return undefined;

  const modelVisualCues = observations
    .filter((o) => o.modality === 'image' || o.modality === 'video')
    .map((o) => sanitizeHookText(o.cue))
    .filter(Boolean)
    .slice(0, 2);

  const list =
    language === 'hi'
      ? [
          'वेबसाइट पते की स्पेलिंग जांचें—असली भारतीय सरकारी साइट .gov.in या .nic.in पर समाप्त होती हैं।',
          'यूपीआई स्क्रीन पर "Pay" या "Mandate Approve" लिखा है या नहीं, ध्यान से पढ़ें।',
          'वीडियो कॉल में वर्दी, लोगो या होठों की गति में अस्वाभाविक अंतर और बार-बार स्क्रिप्ट दोहराने पर ध्यान दें।',
          'यदि कोई .apk फ़ाइल डाउनलोड करने को कहे, तो तुरंत रद्द करें।',
        ]
      : language === 'hinglish'
        ? [
            'Address bar ki spelling check karein—asli Indian govt sites .gov.in ya .nic.in par khatam hoti hain.',
            'UPI screen par "Pay" ya "AutoPay Mandate" likha ho toh turant ruk jaayein.',
            'Video call par background, police badge ya lip-sync mein gadbadi par dhyan dein (yeh sirf clue hai, proof nahi).',
            'Agar phone .apk install permission maange toh turant cancel karein.',
          ]
        : [
            'Check the exact URL spelling—real Indian government portals end in .gov.in or .nic.in, not hyphenated .com/.xyz domains.',
            'On any UPI screen, check whether it says "Paying" or "Approve Mandate" instead of receiving.',
            'On video calls, notice scripted pressure, cropped badges, or awkward lip-sync (supporting clues only, not sole proof).',
            'Cancel immediately if a download prompts to install an .apk file outside official app stores.',
          ];

  const combined = [...modelVisualCues, ...list.map(sanitizeHookText)];
  return Array.from(new Set(combined)).slice(0, 5);
}

// --- Main Orchestrator ---
export function buildHookIntelligence(opts: {
  evidence: Evidence;
  signals: SignalReport;
  verdict: Verdict;
  situation: Situation;
  tactics: TacticTag[];
  language: LanguageCode;
  modelExtras?: Record<string, unknown>;
  observations?: ObservationItem[];
}): HookIntelligenceOutput {
  const { evidence, signals, verdict, situation, tactics, language, modelExtras, observations } = opts;
  const isAfterPayment = situation === 'already_paid' || situation === 'already_shared_info';

  const authority = detectClaimedAuthority(evidence.rawText, tactics);
  const playbook = matchScamPlaybook(evidence.rawText, tactics, language, verdict);
  const evidenceQuotes = extractEvidenceQuotes(evidence.rawText, signals, language, verdict);
  const exitLines = buildExitLines({
    situation,
    authorityId: authority.authorityId,
    tactics,
    language,
    verdict,
  });
  const authorityCheck =
    verdict === 'safe' ? undefined : buildAuthorityRealityCheck(authority.authorityId, language);
  const hookAnatomy = buildHookAnatomy(tactics, language, verdict);
  const distress = detectDistressCues(evidence.rawText);
  const domainXray = analyzeDomainXray({
    rawText: evidence.rawText,
    language,
    tactics,
  });
  const identityChannelMismatch = detectIdentityChannelMismatch({
    rawText: evidence.rawText,
    evidence,
    authorityId: authority.authorityId,
    claimedIdentityLabel: authority.label,
    tactics,
    language,
    verdict,
  });
  const escalationTimeline = buildEscalationTimeline({
    rawText: evidence.rawText,
    language,
    verdict,
  });
  const moneyDirectionCheck = detectMoneyDirectionTrap(
    evidence.rawText,
    tactics,
    language,
    verdict,
  );
  const forwardSafeWarning = buildForwardSafeWarning({
    language,
    verdict,
    isAfterPayment,
    claimedIdentityLabel: authority.label,
  });
  const visualChecklist = buildVisualChecklist({
    evidence,
    tactics,
    language,
    verdict,
    observations,
  });

  // If Gemini model provided sanitized optional exitLines in modelExtras, merge safely
  let mergedExitLines = exitLines;
  if (
    modelExtras &&
    Array.isArray(modelExtras.exitLines) &&
    modelExtras.exitLines.length > 0 &&
    verdict !== 'safe'
  ) {
    const cleanModelExit = (modelExtras.exitLines as unknown[])
      .map((l) => capString(sanitizeHookText(maskSensitiveDigitsInQuote(String(l || ''))), 180))
      .filter((l) => l.length >= 8)
      .slice(0, 3);
    if (cleanModelExit.length >= 2) {
      mergedExitLines = cleanModelExit;
    }
  }

  return {
    playbook,
    evidenceQuotes,
    exitLines: mergedExitLines,
    authorityCheck,
    hookAnatomy,
    distressDetected: distress.detected,
    distressCues: distress.cues,
    isAfterPayment,
    domainXray,
    identityChannelMismatch,
    escalationTimeline,
    moneyDirectionCheck,
    forwardSafeWarning,
    visualChecklist,
    claimedAuthorityId: authority.authorityId,
    claimedIdentityLabel: authority.label,
  };
}
