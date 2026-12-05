import { extractTyposquatDomains } from './domainXray.ts';
import type {
  CounterSignalMatch,
  Evidence,
  LanguageCode,
  SignalMatch,
  SignalReport,
  Situation,
  TacticTag,
  Verdict,
} from './types.ts';

// Mixed-script homoglyph folding (Cyrillic / Greek / fullwidth Latin lookalikes)
const HOMOGLYPH_MAP: Record<string, string> = {
  а: 'a', А: 'a', в: 'b', В: 'b', е: 'e', Е: 'e', ѕ: 's', Ѕ: 's',
  і: 'i', І: 'i', ј: 'j', Ј: 'j', к: 'k', К: 'k', м: 'm', М: 'm',
  н: 'h', Н: 'h', о: 'o', О: 'o', р: 'p', Р: 'p', с: 'c', С: 'c',
  т: 't', Т: 't', у: 'y', У: 'y', х: 'x', Х: 'x',
  α: 'a', Α: 'a', β: 'b', Β: 'b', ε: 'e', Ε: 'e', ι: 'i', Ι: 'i',
  κ: 'k', Κ: 'k', μ: 'm', Μ: 'm', ν: 'v', ο: 'o', Ο: 'o', ρ: 'p',
  Ρ: 'p', τ: 't', Τ: 't', χ: 'x', Χ: 'x',
};

const ZERO_WIDTH_RX = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;

export function normalizeScamText(raw: string): {
  canonical: string;
  deobfuscated: string;
} {
  const nfkc = (raw || '').normalize('NFKC').replace(ZERO_WIDTH_RX, '');
  let folded = '';
  for (const ch of nfkc) {
    folded += HOMOGLYPH_MAP[ch] ?? ch;
  }
  const canonical = folded.toLowerCase().replace(/\s+/g, ' ').trim();

  // Step 1: Collapse punctuation-joined obfuscation per word (e.g., "c.b.i", "o . t . p", "u.p.i", "m.t", "b.h.e.j.o")
  // WITHOUT merging adjacent separate words that have plain spaces between them!
  let deob = canonical.replace(
    /\b([a-z0-9])(?:\s*[._-]\s*([a-z0-9])){1,10}\b/g,
    (match) => match.replace(/[\s._-]+/g, ''),
  );
  // Step 2: Collapse space-separated single letters (e.g., "o t p", "u p i", "c b i")
  deob = deob.replace(
    /\b([a-z0-9])(?:\s([a-z0-9])){2,8}\b/g,
    (match) => match.replace(/\s+/g, ''),
  );

  // Token-level leetspeak + common Hinglish SMS vowel-dropped shorthand normalization
  // ONLY on matching tokens so legitimate pure numbers like 1930, 482910, 5000 stay untouched.
  const HINGLISH_SHORTHAND_MAP: Record<string, string> = {
    jldi: 'jaldi',
    abi: 'abhi',
    wrna: 'warna',
    mt: 'mat',
    btana: 'batana',
    btao: 'batao',
    ktna: 'katna',
    krdo: 'kar do',
    krna: 'karna',
    rha: 'raha',
    rhe: 'rahe',
    acident: 'accident',
    bhjo: 'bhejo',
    psa: 'paisa',
    turnt: 'turant',
    khtam: 'khatam',
    msg: 'message',
    num: 'number',
    phn: 'phone',
    frnd: 'friend',
    mmy: 'mummy',
    ppa: 'papa',
  };
  deob = deob
    .split(/\s+/)
    .map((tok) => {
      let next = tok;
      if (/[a-z]/.test(next) && /[013457@$]/.test(next)) {
        next = next
          .replace(/0/g, 'o')
          .replace(/1/g, 'i')
          .replace(/3/g, 'e')
          .replace(/4/g, 'a')
          .replace(/5/g, 's')
          .replace(/7/g, 't')
          .replace(/@/g, 'a')
          .replace(/\$/g, 's');
      }
      const cleanWord = next.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
      if (cleanWord && HINGLISH_SHORTHAND_MAP[cleanWord]) {
        return next.replace(cleanWord, HINGLISH_SHORTHAND_MAP[cleanWord]);
      }
      return next;
    })
    .join(' ');

  return { canonical, deobfuscated: deob };
}

export interface SignalRuleSpec {
  tactic: TacticTag;
  weight: number;
  label: Record<LanguageCode, string>;
  reason: Record<LanguageCode, string>;
  patterns: RegExp[];
}

export const SIGNAL_RULES: SignalRuleSpec[] = [
  {
    tactic: 'urgency_pressure',
    weight: 18,
    label: {
      en: 'Artificial time pressure',
      hinglish: 'Jaldi baazi ka pressure',
      hi: 'जल्दबाज़ी का दबाव',
    },
    reason: {
      en: 'Creates urgent panic or a tight countdown so you act before checking.',
      hinglish: 'Turant kadam uthane ya kam samay mein faisla lene ka pressure daal raha hai.',
      hi: 'तुरंत कदम उठाने या कम समय में फैसला लेने का दबाव डाला जा रहा है।',
    },
    patterns: [
      /\b(urgent|urgently|immediately|right now|within \d+ ?(min|mins|minutes|hr|hrs|hour|hours)|expires? today|expiring tonight|today evening|last warning|act fast|hurry up|before it is too late|(account|sim|aadhaar|pan|kyc|card) (will be )?(blocked|suspended|deactivated|frozen)|disconnected (tonight|today)|power will be disconnected)\b/i,
      /\b(turant|abhi ke abhi|jaldi karo|aakhri mauka|10 minute|5 minute|warna account band|khata band|sim band|bijli kat|aaj raat|aaj sham|aaj band)\b/i,
      /(तुरंत|अभी के अभी|अभी\s+[^\n।.]{0,25}(जमा|भेज|करें|भुगतान|बताएं)|अन्यथा गिरफ्तारी|जल्दी करें|आखिरी चेतावनी|खाता बंद|सिम बंद|ब्लॉक हो जाएगा|बिजली कट|आज शाम तक|लगेच|ताबडतोब)/,
      /(உடனே|வెంటనే|ఈ రాత్రి|తక్షణ|ಇಂದು ರಾತ್ರಿ|ಕಡಿತಗೊಳ್ಳುತ್ತದೆ|এখনই)/,
    ],
  },
  {
    tactic: 'isolation_secrecy',
    weight: 22,
    label: {
      en: 'Secrecy or isolation demand',
      hinglish: 'Kisi ko na batane ki shart',
      hi: 'किसी को न बताने की शर्त',
    },
    reason: {
      en: 'Tells you to keep it secret, stay on the call, or avoid telling family.',
      hinglish: 'Family ko na batane, chhupane ya call par bane rehne ka keh raha hai.',
      hi: 'परिवार को न बताने, बात छिपाने या कॉल पर बने रहने के लिए कहा जा रहा है।',
    },
    patterns: [
      /\b(don'?t tell [^\n.]{0,25}(anyone|family|parents|mom|dad|mummy|papa|mother|father|wife|husband|brother|sister|hr|finance|accounts)|do not (tell|ask|call|verify with|check with) [^\n.]{0,25}(anyone|family|parents|mom|dad|hr|finance|accounts|team)|don'?t call or ask (hr|finance|accounts|family|parents)|tell nobody|tell no one|keep (?:it )?(?:quiet|hidden) from [^\n.]{0,25}(parents|family|anyone|mom|dad)|keep [^\n.]{0,25}(secret|confidential|between us)|just between us|don'?t mention (this )?to anyone|stay on (the )?(call|line|video|camera)|don'?t hang up|do not disconnect|close the door|go to a quiet room|keep camera on|do not inform (family|parents|wife|husband|mom|dad))\b/i,
      /\b((kisi|mummy|papa|dadi|nana|nani|mom|dad|bhai|didi|wife|husband|ghar|family|hr) ko mat (batana|bolna)|family ko mat bolna|aapas mein rakhna|call mat katna|phone mat rakhna|kamre mein band|camera on rakho|chupchaap)\b/i,
      /(किसी को मत बताना|परिवार को न बताएं|(?:पापा|मम्मी|माँ|मां|पिताजी|दादाजी|दादी|भाई|बहन|घर)\s+को\s+(?:मत|न)\s+बताना|फोन मत काटना|कॉल मत काटना|कमरा बंद|कैमरा चालू रखें|चुपचाप|आईला सांगू नकोस|कोणालाही सांगू नकोस)/,
      /(யாரிடமும் சொல்லாதீர்கள்|ఎవరికీ చెప్పకండి|ಯಾರಿಗೂ ಹೇಳಬೇಡಿ|কাউকে বলবেন না)/,
    ],
  },
  {
    tactic: 'authority_impersonation',
    weight: 22,
    label: {
      en: 'Authority or official claim',
      hinglish: 'Police/CBI/Bank adhikari ka daava',
      hi: 'पुलिस/सीबीआई/बैंक अधिकारी का दावा',
    },
    reason: {
      en: 'Claims to be police, CBI, RBI, TRAI, customs, court, or a bank officer.',
      hinglish: 'Khud ko Police, CBI, RBI, TRAI, customs ya bank officer bata raha hai.',
      hi: 'स्वयं को पुलिस, सीबीआई, आरबीआई, ट्राई, कस्टम या बैंक अधिकारी बता रहा है।',
    },
    patterns: [
      /\b(cbi|police|cyber ?cell|cyber ?crime|rbi|reserve bank|trai|customs|narcotics|ncb|enforcement directorate|\bed\b|supreme court|high court|magistrate|arrest warrant|money laundering|drugs parcel|fedex|dhl parcel|aadhaar (misuse|will be suspended)|uidai|income ?tax|telecom|india post|inspector|sub-?inspector|fake officer|(?:or|warna) arrest)\b/i,
      /\b(?:cbi|police|rbi|sbi|hdfc|icici|axis|customs|incometax|uidai|trai|hr|careers)[^\s@]{0,20}@(?:gmail|yahoo|outlook|hotmail)\.com\b/i,
      /\b(thana|daroga|adhikari|officer bol raha|cbi se|police se|court se|rbi se|trai se|parcel mein drugs|giraftari warrant)\b/i,
      /(सीबीआई|पुलिस|साइबर सेल|आरबीआई|ट्राई|कस्टम|नारकोटिक्स|ईडी|आयकर|सुप्रीम कोर्ट|गिरफ्तारी वारंट|मनी लॉन्ड्रिंग|अधिकारी बोल|पोलीस स्टेशन|पोलीस)/,
      /(சிபிஐ|போலீஸ்|సిబిఐ|పోలీస్|ಸಿಬಿಐ|ಪೊಲೀಸ್|সিবিআই|পুলিশ)/,
    ],
  },
  {
    tactic: 'digital_arrest',
    weight: 30,
    label: {
      en: '"Digital arrest" threat',
      hinglish: '"Digital arrest" ki dhamki',
      hi: '"डिजिटल अरेस्ट" की धमकी',
    },
    reason: {
      en: 'Uses fake "digital arrest" or video-call interrogation threats (no Indian agency arrests over video calls).',
      hinglish: 'Nakli "digital arrest" ya video call par puchtach ki dhamki de raha hai (police kabhi video call par arrest nahi karti).',
      hi: 'नकली "डिजिटल अरेस्ट" या वीडियो कॉल पर पूछताछ की धमकी दी जा रही है (कोई भी भारतीय एजेंसी वीडियो कॉल पर गिरफ्तारी नहीं करती)।',
    },
    patterns: [
      /\b(digital arrest|under arrest on (video|skype|whatsapp)|virtual custody|online interrogation|non-?bailable warrant on video)\b/i,
      /\b(?:cbi|police|narcotics|customs|ncb|ed)\b[^\n.]{0,80}\b(?:video call|whatsapp video|skype|keep camera on|stay on camera)\b|\b(?:video call|whatsapp video)\b[^\n.]{0,80}\b(?:cbi|police|narcotics|drugs|parcel|warrant|safe account)\b/i,
      /\b(digital arrest|video call par arrest|online giraftari|skype par puchtach)\b/i,
      /(डिजिटल अरेस्ट|डिजिटल गिरफ्तारी|वीडियो कॉल पर गिरफ्तार|ऑनलाइन हिरासत)/,
      /(டிஜிட்டல் அரெஸ்ட|டிஜிட்டல் கைது|డిజిటల్ అరెస్ట్|ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್|ডিজিটাল অ্যারেস্ট)/,
    ],
  },
  {
    tactic: 'family_emergency',
    weight: 22,
    label: {
      en: 'Family emergency claim',
      hinglish: 'Parivar ke emergency ka daava',
      hi: 'परिवार की आपात स्थिति का दावा',
    },
    reason: {
      en: 'Claims a loved one is in an accident, hospital, or jail and needs immediate help.',
      hinglish: 'Kisi apne ke accident, hospital ya police custody mein hone ka dar dikha raha hai.',
      hi: 'किसी अपने के एक्सीडेंट, अस्पताल या पुलिस हिरासत में होने का डर दिखाया जा रहा है।',
    },
    patterns: [
      /\b(met with an accident|accident occurred|in the hospital|icu|kidnapped|arrested my|(son|daughter|beta|beti|mom|dad|mummy|papa|bhai|friend|nephew|niece|uncle|aunt|cousin|grandson|granddaughter|relative)[^\n.]{0,85}(accident|hospital|hospital bill|icu|jail|custody|police|arrest|bail|injured|emergency|bachao|operation|bleeding)|son is in (jail|custody)|daughter is in (jail|custody|hospital)|new number lost my phone|broken phone|bail money|hospital bill)\b/i,
      /\b(accident ho gaya|hospital mein|hospital me|doctor [^\n.]{0,25}(mang|paisa|paise|operation)|thana mein pakda|zamanat|bail ke paise|mera phone kho gaya|mera phone gir|naye number se|bachao)\b/i,
      /(एक्सीडेंट हो गया|अस्पताल में|थाने में|ज़मानत|जमानत|मेरा फोन खो गया|बेटा मुसीबत|बेटी मुसीबत|अपघात झाला|जामिनासाठी|जामीन)/,
    ],
  },
  {
    tactic: 'credential_harvest',
    weight: 30,
    label: {
      en: 'OTP / PIN / password ask',
      hinglish: 'OTP / PIN / password maangna',
      hi: 'ओटीपी / पिन / पासवर्ड मांगना',
    },
    reason: {
      en: 'Asks you to read out, reply with, or enter an OTP, PIN, CVV, or password.',
      hinglish: 'Aapse OTP, PIN, CVV ya password batane ya bharne ko keh raha hai.',
      hi: 'आपसे ओटीपी, पिन, सीवीवी या पासवर्ड बताने या दर्ज करने को कहा जा रहा है।',
    },
    patterns: [
      /\b(share (your |the )?(aadhaar |bank |upi |card )?(otp|pin|cvv|password|passcode|mpin|upi pin)|share (my |your )?screen and (atm |upi )?pin|tell me (your |the )?(otp|pin|cvv|code)|asks? for [^\n.]{0,40}\b(otp|upi pin|atm pin|pin|cvv|mpin|password)\b|asking for [^\n.]{0,40}\b(otp|upi pin|atm pin|pin|cvv|mpin|password)\b|send (the )?(otp|code)|enter [^\n.]{0,25}(upi pin|atm pin|cvv|otp|card number|card details)|verify (with |via )?(otp|cvv|pin)|read (out )?(the )?(\d+-digit code|otp|pin|cvv)|read your (otp|pin|cvv))\b/i,
      /\b(otp batao|otp bhejo|otp share|otp\s*\d*\s*le lo|pin batao|(?:card cvv|upi pin|otp|cvv)\s*(?:daal(?:o|ein|iye|kar|\s*kar)|bhar(?:o|ein|iye))|cvv bata|password bata|otp aur pin update|pin update karein|otp maang raha)\b/i,
      /(ओटीपी बताएं|ओटीपी भेजें|ओटीपी शेयर|पिन बताएं|यूपीआई पिन|सीवीवी|पासवर्ड बता|ओटीपी और कार्ड नंबर भरें|(?:कार्ड नंबर|ओटीपी|सीवीवी|पिन)[^\n।.]{0,20}(?:भरें|दर्ज करें|डालें)|ओटीपी मांग|पिन मांग|\d+\s*अंकों\s*का\s*(कोड|ओटीपी)\s*बता|कोड\s*बताएं)/,
      /(ஓடிபி|சிவிவி|பின்\s*எண்|ఓటిపి|యూపీఐ పిన్|నమోదు చేయండి|ಒಟಿಪಿ|ওটিপি)/,
    ],
  },
  {
    tactic: 'money_demand',
    weight: 28,
    label: {
      en: 'Payment or "safe account" ask',
      hinglish: 'Paise / UPI / QR bhejne ki maang',
      hi: 'पैसे / यूपीआई / क्यूआर भेजने की मांग',
    },
    reason: {
      en: 'Pushes you to send money, scan a QR "to receive", pay a verification fee, or move funds to a "safe account".',
      hinglish: 'Paise transfer karne, "paise lene ke liye QR scan" karne ya "safe account" mein bhejne ko keh raha hai.',
      hi: 'पैसे ट्रांसफर करने, "पैसे पाने के लिए क्यूआर स्कैन" करने या "सेफ अकाउंट" में भेजने को कहा जा रहा है।',
    },
    patterns: [
      /\b(send money|transfer (?:money|funds)|(?:send|transfer|pay|bhej(?:o|ein|iye|na)?)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]{2,}|paid\s+(?:rs\.?|inr|₹)?\s*\d[\d,]{2,}\s+already|(?:requires?|pay)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\s+[a-z]{1,14}){0,3}\s*(?:shipping|registration|joining|handling|clearance|customs)\s*(?:fee|duty)|asks? for [^\n.]{0,30}(?:rs\.?|inr)\s*\d[\d,]*|pay a [^\n.]{0,20}deposit|(?:refundable|start[a-z]{2}|task)?\s*deposit|invest(?:ment)?\s+(?:with|of)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*|upi (id|transfer|right now)|collect request|(?:approve|accept|confirm)\s+(?:the\s+|this\s+)?(?:upi\s+)?(?:autopay\s+)?mandate(?:\s+request)?|scan(ned)? (this |a |the )?qr (?:code )?[^\n.]{0,35}(?:to receive|for refund|to get|cashback)|qr scan karke|safe account|rbi verification (safe )?account|security deposit|clearance fee|clearance duty|processing fee|verification deposit|customs duty|buy \d+ [^\n.]{0,20}gift cards?|gift cards?|google play gift cards?|crypto|usdt)\b/i,
      /(?:rs\.?|inr|₹)\s*\d[\d,]*(?:\s+[a-z]{1,16}){0,4}\s*(?:upi\s*(?:kar(?:o|ein|na|\s*do|\s*dein)|bhej(?:o|ein|iye|na|\s*do|\s*dein)?)|bhej(?:o|ein|iye|na|\s*do|\s*dein)?|transfer|pay|send|deposit|jama|kar(?:o|ein|\s*do)|immediately|now|today|करें|भेजें|जमा)/i,
      /(?:send|transfer|pay|bhej(?:o|ein|iye)?)\s*₹\s*\d[\d,]*/i,
      /\b(paise bhej(?:o|ein|iye)?|paise transfer|\d[\d,]+\s*(?:rs\.?|inr|rupaye|rs)?\s*(?:upi|gpay|paytm|phonepe)\s+(?:kar(?:o|ein|na|\s*do|\s*dein)?|bhej(?:o|ein|iye|na|\s*do|\s*dein)?)|\d{4,}\s*(?:mang|maang)\s*r(?:he|ahe)|qr scan karo|qr scan kiya|paise lene ke liye|verification deposit|safe account mein|google pay|phonepe|paytm karo)\b/i,
      /(पैसे भेजें|पैसे ट्रांसफर|रुपये यूपीआई|यूपीआई से भेज|यूपीआई भेज|यूपीआई पाठव|(?:यूपीआय|यूपीआई|पैसे|रुपये)[^\n।.]{0,15}पाठव|जामिनासाठी[^\n।.]{0,20}पाठव|क्यूआर कोड स्कैन|क्यूआर स्कैन|सेफ अकाउंट|सुरक्षित खाते|वेरिफिकेशन जमा|वेरिफिकेशन राशि|सुरक्षा जमा)/,
      /(சேஃப் அக்கவுண்ட்|அனுப்புங்கள்|చెల్లించండి|పంపండి|ಪಾವತಿಸಿ|কিউআর কোড|প্রসেসিং ফি|পাঠান)/,
    ],
  },
  {
    tactic: 'remote_access',
    weight: 34,
    label: {
      en: 'Remote screen-control ask',
      hinglish: 'Screen share / AnyDesk app maangna',
      hi: 'स्क्रीन शेयर / रिमोट ऐप मांगना',
    },
    reason: {
      en: 'Asks you to install AnyDesk, TeamViewer, QuickSupport, an APK file, or share your screen.',
      hinglish: 'AnyDesk, TeamViewer, QuickSupport, APK file install karne ya screen share karne ko keh raha hai.',
      hi: 'एनीडेस्क, टीमव्यूअर, क्विकसपोर्ट, एपीके फ़ाइल इंस्टॉल करने या स्क्रीन शेयर करने को कहा जा रहा है।',
    },
    patterns: [
      /\b(anydesk|teamviewer|quicksupport|rustdesk|ammyy|screen ?share|share your screen|install (this )?apk|download (?:[a-z0-9_-]+)?\.apk|remote access|9-digit code)\b/i,
      /\b(screen share karo|anydesk download|apk install karo|support app daalo)\b/i,
      /(एनीडेस्क|टीमव्यूअर|क्विकसपोर्ट|स्क्रीन शेयर|रिमोट ऐप|स्क्रीन कोड|एपीके इंस्टॉल|रिमोट एक्सेस)/,
    ],
  },
  {
    tactic: 'malicious_link_app',
    weight: 22,
    label: {
      en: 'Suspicious link or app file',
      hinglish: 'Sandigdha link ya APK file',
      hi: 'संदिग्ध लिंक या एपीके फ़ाइल',
    },
    reason: {
      en: 'Contains a shortened URL, lookalike KYC/bank link, or downloadable .apk file.',
      hinglish: 'Chhota (shortened) URL, nakli KYC/bank link ya .apk app file shaamil hai.',
      hi: 'संक्षिप्त यूआरएल, नकली केवाईसी/बैंक लिंक या डाउनलोड करने योग्य .apk फ़ाइल शामिल है।',
    },
    patterns: [
      /\b(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at|ngrok\.io|trycloudflare\.com)\b/i,
      /(?:https?:\/\/)?\b[a-z0-9-]*(kyc|verify|update|pan|aadhar|aadhaar|uidai|incometax|income-tax|epfo|gov\.in|nic\.in|bank|sbi|hdfc|icici|axis|rbi|trai|refund|claim|help|fastag|challan|echallan|bijli|electricity|lic|policy)[a-z0-9.-]*\.(xyz|top|club|online|site|info|click|live|tk|ml|ga|in\.net|co\.in-)(?:\/[^\s]*)?/i,
      /(?:https?:\/\/)?\b(?:sbi|hdfc|icici|axis|kotak|pnb|bob|paytm|phonepe|gpay|amazon|flipkart|bluedart|delhivery|fedex|dhl|indiapost|incometax|income-tax|epfo|uidai|aadhaar|pan|rbi|trai|fastag|bescom|mseb|jio|airtel)-(?:[a-z0-9-]+-)?(?:kyc|verify|update|refund|claim|help|redelivery|support|reward|prize|unblock|login|portal|account|bill|challan|fastag)\.(?:com|in|net|co|shop)(?:\/[^\s]*)?/i,
      /\b[a-z0-9_-]+\.apk\b/i,
      /\b(click (this |the )?link to (update kyc|unblock|claim refund|pay challan|update fastag)|kyc update link)\b/i,
      /(केवाईसी अपडेट लिंक|लिंक पर क्लिक करें|खाता अनब्लॉक लिंक|चालान लिंक)/,
    ],
  },
  {
    tactic: 'channel_switch',
    weight: 14,
    label: {
      en: 'Pressure to switch apps',
      hinglish: 'WhatsApp/Telegram video par bulana',
      hi: 'व्हाट्सएप/टेलीग्राम पर बुलाना',
    },
    reason: {
      en: 'Pushes you to move to WhatsApp video, Skype, or Telegram away from official channels.',
      hinglish: 'Official channel chhodkar WhatsApp video, Skype ya Telegram par aane ko keh raha hai.',
      hi: 'आधिकारिक माध्यम छोड़कर व्हाट्सएप वीडियो, स्काइप या टेलीग्राम पर आने को कहा जा रहा है।',
    },
    patterns: [
      /\b(come on (whatsapp|skype|telegram)|switch to (whatsapp|video call)|join skype|add me on telegram|(?:join|message)\s+(?:our|the|my)?\s*(?:telegram|whatsapp|skype)\b|(?:whatsapp|telegram)\s+group\b|(appear|join|connect|speak|talk) [\w\s]{0,20}on (whatsapp|skype|telegram)( video)?( call)?)\b/i,
      /\b(whatsapp video par aao|telegram par message karo|skype par aao)\b/i,
      /(व्हाट्सएप वीडियो कॉल पर|टेलीग्राम पर आएं|स्काइप पर आएं)/,
    ],
  },
  {
    tactic: 'too_good_to_be_true',
    weight: 18,
    label: {
      en: 'Unrealistic prize or return',
      hinglish: 'Nakli lottery ya double paise ka lalach',
      hi: 'नकली लॉटरी या असामान्य मुनाफे का लालच',
    },
    reason: {
      en: 'Promises a surprise lottery, tax refund, or guaranteed high investment return.',
      hinglish: 'Achanak lottery, free prize, ya guaranteed double/triple return ka lalach de raha hai.',
      hi: 'अचानक लॉटरी, इनाम या गारंटीड भारी मुनाफे का लालच दिया जा रहा है।',
    },
    patterns: [
      /\b(you (have )?won (a )?(lottery|prize|jackpot|crore|lakh)|kbc (winner|lottery)|guaranteed \d+%(\s+\w+){0,2}\s*(return|profit|income|signals)|double your money|income tax refund.*click|free iphone|vip[^\n.]{0,15}group|institutional ipo|block deal.*\d+%|earn (rs\.?|inr|₹)?\s*\d[\d,]*\s*(per day|daily)|(?:work-from-home|part-time)[^\n.]{0,25}(?:job|review job|task)[^\n.]{0,20}(?:paying|select|earn)|(?:youtube|video|app|product)\s+rating\s+(?:work|job|task)|daily (?:rs\.?|inr|₹)?\s*\d[\d,]*\s*(?:kamane|kamao)|daily from home|hotel rating|rate hotels|like youtube videos|prepaid task|crypto mentor|forex profit|limited[- ]time ad|only \d+ slots? left)\b/i,
      /\b(lottery (lagi|jeeti) hai|inaam jeeta|paise double|guaranteed munafa|kbc (se|lottery)|ghar baithe (kamao|kamai)|task poora karke)\b/i,
      /(लॉटरी जीती|इनाम जीता|पैसे डबल|गारंटीड रिटर्न|केबीसी लॉटरी|घर बैठे कमाई|लॉटरी)/,
      /(লটারি জিতেছেন|কেবিসি লটারি|লক্ষ টাকা|லாட்டரி|లాటరీ|ಲಾಟರಿ)/,
    ],
  },
  {
    tactic: 'callback_refusal',
    weight: 22,
    label: {
      en: 'Blocks independent callback',
      hinglish: 'Khud call back karne se rokna',
      hi: 'स्वयं कॉल बैक करने से रोकना',
    },
    reason: {
      en: 'Discourages or threatens you if you offer to hang up and call back on an official number.',
      hinglish: 'Phone kaat kar official number par khud call karne se mana ya dhamki de raha hai.',
      hi: 'फोन काटकर आधिकारिक नंबर पर स्वयं कॉल करने से मना या धमकाया जा रहा है।',
    },
    patterns: [
      /\b(if you hang up|don'?t call back|cannot verify on bank number|only talk on this line|disconnecting means guilt)\b/i,
      /\b(phone kaata toh|call back mat karna|doosre number par mat poochhna)\b/i,
      /(फोन काटा तो|कॉल बैक मत करना|दोबारा कॉल मत करना)/,
    ],
  },
];

interface CounterRuleSpec {
  id: string;
  weight: number;
  patterns: RegExp[];
}

const COUNTER_RULES: CounterRuleSpec[] = [
  {
    id: 'anti_fraud_warning',
    weight: 18,
    patterns: [
      /\b(never\s+(?:[^\n.]{0,30}\s+or\s+)?(?:share|tell|give)\s+(?:your\s+)?(?:otp|pin|cvv|passwords?)|bank never asks for (otp|pin|cvv)|never asks for (otp|pin|cvv)|do not (?:pay any [^\n.]{0,20}or )?share (this |your )?(otp|pin|cvv|passwords?|code)(?: or (?:otp|pin|cvv|passwords?))?(?: with anyone)?|do not [^\n.]{0,30}(?:share|tell|give)\s+(?:your\s+)?(?:otp|pin|cvv)|do not enter (your )?(upi )?(pin|otp|cvv)|valid for \d+ min(utes)?\.? do not share|rbi kehta hai|awareness alert|beware of scams|never click unknown[^\n.]{0,20}links?)\b/i,
      /\b(otp kisi ko na batayein|kisi ko bhi otp|otp aur pin kisi ko)\b/i,
      /(किसी के साथ साझा न करें|ओटीपी किसी को न बताएं|कभी भी[^\n।.]{0,25}(?:नहीं मांगता|न बताएं|साझा न करें))/,
    ],
  },
  {
    id: 'transactional_notice',
    weight: 16,
    patterns: [
      /\b(a\/c\s*[x*]+\d+|debited (from|for) (inr|rs\.?|₹)|credited (to|with|to your) [^\n.]{0,20}(inr|rs\.?|₹)|you paid (inr|rs\.?|₹)|will be auto-debited|pre-debit notification|avl bal|available balance|upi ref(erence)?|if not done by you,? (please )?call|monthly statement is ready|statement is ready|no action required|bill of (rs\.?|inr|₹)|due date|emi of (rs\.?|inr|₹)|home loan emi|maintain sufficient balance)\b/i,
      /(?:inr|rs\.?|₹)\s*[\d,.]+\s*(?:upi se\s+[^\n.]{0,30})?debit\s+hu(?:e|a)/i,
      /(?:inr|rs\.?|₹)\s*[\d,.]+\s*(?:debited|credited|spent|paid)/i,
    ],
  },
  {
    id: 'requested_or_known_context',
    weight: 16,
    patterns: [
      /\b(requested otp|otp for your (login|order|delivery|package)|delivery otp|appointment reminder|school fee reminder|parent-teacher|saved contact|saved number|routine file|come home for dinner|pickup your parcel at gate|passport police verification|visit [^\n.]{0,25}police station|in person with original|as discussed on our call|forgot (?:my )?house keys|school closing early|pick up [^\n.]{0,20}from gate|shared drive|client deck|onboarding!?\s*please upload|official (?:onboarding )?portal|hearing for case|scheduled at court hall|cause list)\b/i,
      /\b(ghar aaja|khana ban gaya|saved number se|saved contact se)\b/i,
      /(नियमित सूचना|अस्पताल अपॉइंटमेंट|स्कूल शुल्क|सामान्य सूचनात्मक|एसबीआई सूचना|स्पीड पोस्ट द्वारा भेज दिया गया)/,
    ],
  },
  {
    id: 'official_domain_only',
    weight: 12,
    patterns: [
      /https?:\/\/([a-z0-9-]+\.)*(gov\.in|nic\.in|rbi\.org\.in|sbi\.co\.in|hdfcbank\.com|icicibank\.com|axisbank\.com|irctc\.co\.in)(\/|\b)/i,
    ],
  },
];

const ALREADY_PAID_PATTERNS = [
  /\b(i (already |just |accidentally )?(paid|sent|transferred)|money (got |was )?deducted|got debited|debited after i|already sent\s+(?:rs\.?|inr|₹)?\s*[\d,]+|lost money)\b/i,
  /\b(maine (galti se )?(paise bhej diye|[^\n.]{0,30}(paytm|phonepe|gpay|upi|transfer) kar diya)|paise kat gaye|paisa chala gaya|payment kar diya|qr scan kar diya)\b/i,
  /(मैंने पैसे भेज दिए|पैसे कट गए|रुपये कट गए|रुपये भेज दिए|भुगतान कर दिया)/,
];

const ALREADY_SHARED_PATTERNS = [
  /\b(i (already |accidentally |mistakenly |just )?(shared|gave|told|entered) (him |her |them )?(my |the )?([a-z]+\s+){0,3}(otp|pin|cvv|password|passcode|card|bank details)|i (already |accidentally )?installed (the |that )?(anydesk|teamviewer|apk|app)|gave remote access)\b/i,
  /\b(maine (galti se )?(?:apna |apni )?([a-z]+\s+){0,3}(otp|pin|cvv|password|card) (bata|de|share kar) diya|anydesk install kar liya|link par detail bhar di)\b/i,
  /(मैंने\s*(?:गलती से\s*)?(?:अपना\s*|अपनी\s*)?[^\n।.]{0,45}(?:ओटीपी|यूपीआई पिन|पिन|सीवीवी|पासवर्ड|डेबिट कार्ड|क्रेडिट कार्ड|कार्ड नंबर)\s*(?:भी\s*)?(?:बता दिया|दे दिया|साझा कर दिया)|एनीडेस्क(?:\s*ऐप)?\s*इंस्टॉल कर लिया)/,
];

const NOT_SHARED_YET_PATTERNS = [
  /\b(haven't|have not|didn't|did not|never) (shared|gave|given|told|entered)\b/i,
  /\b(nahi (bata|diya|share))\b/i,
  /(नहीं बताया|साझा नहीं किया)/,
];

const PHYSICAL_THREAT_PATTERNS = [
  /\b(outside my house|coming to my home|threatened to kill|hurt me|physical danger|blackmail|extortion|morphed photo|edited photo.*contacts|send.*photos to (all )?(your )?contacts)\b/i,
  /\b(ghar ke bahar|jaan se maarne|dhamki de raha|morphed photo)\b/i,
  /(घर के बाहर|जान से मारने|शारीरिक खतरा)/,
];

export function maxVerdict(a: Verdict, b: Verdict): Verdict {
  const rank: Record<Verdict, number> = { safe: 0, caution: 1, high: 2 };
  return rank[a] >= rank[b] ? a : b;
}

export function minVerdict(a: Verdict, b: Verdict): Verdict {
  const rank: Record<Verdict, number> = { safe: 0, caution: 1, high: 2 };
  return rank[a] <= rank[b] ? a : b;
}

export function analyzeSignals(
  evidence: Evidence,
  weightOverrides?: Partial<Record<TacticTag, number>>,
): SignalReport {
  const { canonical, deobfuscated } = normalizeScamText(evidence.rawText);
  const searchTargets = canonical === deobfuscated ? [canonical] : [canonical, deobfuscated];

  const matches: SignalMatch[] = [];
  const tacticsSet = new Set<TacticTag>();

  for (const rule of SIGNAL_RULES) {
    const matchedTerms: string[] = [];
    for (const target of searchTargets) {
      for (const rx of rule.patterns) {
        const m = target.match(rx);
        if (m && m[0]) {
          const term = m[0].trim();
          if (!matchedTerms.includes(term)) matchedTerms.push(term);
        }
      }
    }
    if (rule.tactic === 'malicious_link_app' && matchedTerms.length === 0) {
      for (const h of extractTyposquatDomains(canonical)) {
        if (!matchedTerms.includes(h)) matchedTerms.push(h);
      }
    }
    if (matchedTerms.length > 0) {
      const weight = weightOverrides?.[rule.tactic] ?? rule.weight;
      tacticsSet.add(rule.tactic);
      matches.push({
        tactic: rule.tactic,
        weight,
        matchedTerms,
        label: rule.label,
      });
    }
  }

  const counterSignals: CounterSignalMatch[] = [];
  for (const cr of COUNTER_RULES) {
    const matchedTerms: string[] = [];
    for (const rx of cr.patterns) {
      const m = canonical.match(rx);
      if (m && m[0]) matchedTerms.push(m[0].trim());
    }
    if (matchedTerms.length > 0) {
      counterSignals.push({
        id: cr.id,
        weight: cr.weight,
        matchedTerms,
      });
    }
  }

  const alreadyPaid = ALREADY_PAID_PATTERNS.some((rx) => rx.test(canonical));
  const alreadyShared =
    !NOT_SHARED_YET_PATTERNS.some((rx) => rx.test(canonical)) &&
    ALREADY_SHARED_PATTERNS.some((rx) => rx.test(canonical));
  const physicalThreat = PHYSICAL_THREAT_PATTERNS.some((rx) => rx.test(canonical));

  // Calibration check: if a legitimate OTP / bank debit SMS says "Never share your OTP"
  // and does NOT ask the user to send/tell/enter it or click a suspicious link, remove false credential_harvest
  const hasAntiFraudWarning = counterSignals.some((c) => c.id === 'anti_fraud_warning');
  const hasExplicitAskToShareCred =
    !/\b(never|do not|don't|does not|kabhi nahi)\s+(asks?\s+for|enter|share)\b/i.test(deobfuscated) &&
    /\b(tell me|share with me|send me|reply with|enter your|asks? for (an |another |your |the )?(otp|pin|cvv)|asking for (an |another |your |the )?(otp|pin|cvv)|read (out )?(the )?(\d+-digit code|otp|pin|cvv)|read your (otp|pin|cvv)|otp batao|otp bhejo|otp aur pin|otp\s*\d*\s*le lo|pin daalo|ओटीपी बताएं|ओटीपी भेजें|ओटीपी मांग|पिन मांग)\b/i.test(
      deobfuscated,
    );
  if (
    tacticsSet.has('credential_harvest') &&
    hasAntiFraudWarning &&
    !hasExplicitAskToShareCred &&
    !alreadyShared
  ) {
    tacticsSet.delete('credential_harvest');
    const idx = matches.findIndex((m) => m.tactic === 'credential_harvest');
    if (idx >= 0) matches.splice(idx, 1);
  }

  // Also ensure legitimate "If not done by you, call bank" or "passport police verification in person"
  // doesn't trigger authority_impersonation falsely
  const hasTransactional = counterSignals.some((c) => c.id === 'transactional_notice');
  const hasKnownContext = counterSignals.some((c) => c.id === 'requested_or_known_context');
  const hasOfficialDomain = counterSignals.some((c) => c.id === 'official_domain_only');
  if (
    tacticsSet.has('authority_impersonation') &&
    !tacticsSet.has('digital_arrest') &&
    !tacticsSet.has('money_demand') &&
    !tacticsSet.has('credential_harvest') &&
    !tacticsSet.has('isolation_secrecy') &&
    !tacticsSet.has('malicious_link_app') &&
    ((hasKnownContext && /\b(passport police verification|visit [^\n.]{0,25}police station|in person with original)\b/i.test(canonical)) ||
      (hasAntiFraudWarning && hasOfficialDomain && !/\b(drugs|parcel|warrant|laundering|custody|arrest)\b/i.test(canonical)))
  ) {
    tacticsSet.delete('authority_impersonation');
    const idx = matches.findIndex((m) => m.tactic === 'authority_impersonation');
    if (idx >= 0) matches.splice(idx, 1);
  }

  // Regional non-EN/HI Indian scripts (Bengali/Tamil/Telugu/Kannada/Malayalam/Gujarati/Gurmukhi/Odia):
  // never silently return "safe" if we couldn't parse any counter-signal in offline mode.
  const hasRegionalScript = /[\u0980-\u0DFF]/.test(canonical);

  const rawRiskWeight = matches.reduce((sum, m) => sum + m.weight, 0);
  const counterWeight = counterSignals.reduce((sum, c) => sum + c.weight, 0);

  // Combination floor rules (Section 6)
  const hardTriggers: string[] = [];
  let floorVerdict: Verdict = 'safe';
  let ceilingVerdict: Verdict | undefined;

  const hasPressure = tacticsSet.has('urgency_pressure');
  const hasSecrecy = tacticsSet.has('isolation_secrecy');
  const hasAuthority = tacticsSet.has('authority_impersonation');
  const hasDigitalArrest = tacticsSet.has('digital_arrest');
  const hasFamilyEmergency = tacticsSet.has('family_emergency');
  const hasCred = tacticsSet.has('credential_harvest');
  const hasMoney = tacticsSet.has('money_demand');
  const hasAccess = tacticsSet.has('remote_access');
  const hasLink = tacticsSet.has('malicious_link_app');
  const hasCallbackRefusal = tacticsSet.has('callback_refusal');
  const hasPrize = tacticsSet.has('too_good_to_be_true');

  const hasChannelSwitch = tacticsSet.has('channel_switch');

  if (hasDigitalArrest) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Digital arrest impersonation');
  }
  if (hasAuthority && hasPressure && hasChannelSwitch) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Authority claim demanding immediate video/chat channel switch');
  }
  if (hasPressure && (hasCred || hasMoney || hasAccess)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Time pressure combined with money/credential/remote-access ask');
  }
  if (hasAuthority && (hasMoney || hasSecrecy || hasCallbackRefusal || hasAccess || hasCred)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Authority claim combined with payment, secrecy, or callback refusal');
  }
  if (hasFamilyEmergency && hasMoney && (hasSecrecy || hasPressure)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Family emergency claim combined with money demand and secrecy/urgency');
  }
  if (hasAccess && (hasMoney || hasLink || hasSecrecy || hasCred)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Remote access ask combined with financial or secrecy cues');
  }
  if (
    evidence.injectionSuspected &&
    (hasCred || hasMoney || hasAccess || hasLink || hasAuthority)
  ) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Prompt injection attempt combined with scam request');
  }
  if (hasCred && (hasMoney || hasCallbackRefusal || evidence.injectionSuspected)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Credential ask paired with payment, callback refusal, or prompt injection');
  }
  if (hasCred || hasAccess) {
    floorVerdict = maxVerdict(floorVerdict, 'caution');
    hardTriggers.push('Credential or remote-access ask');
  }
  if (hasSecrecy && (hasMoney || hasFamilyEmergency || hasAuthority)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Isolation/secrecy combined with financial or authority pressure');
  }
  if (hasMoney && hasLink) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Payment ask paired with suspicious link');
  }
  if (hasLink && (hasCred || hasPressure || hasAuthority || hasCallbackRefusal)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Suspicious link combined with urgency, credential ask, callback refusal, or authority claim');
  }
  if (hasPrize && (hasMoney || hasPressure || hasCred)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Fake ad or prize lure combined with payment, urgency, or credential ask');
  }

  // Pressure alone -> at most caution!
  if (
    hasPressure &&
    !hasCred &&
    !hasMoney &&
    !hasAccess &&
    !hasDigitalArrest &&
    !hasSecrecy &&
    !hasCallbackRefusal &&
    !hasAuthority &&
    !hasFamilyEmergency &&
    !hasPrize
  ) {
    ceilingVerdict = 'caution';
  }

  // Moderate caution floor for standalone suspicious cues
  if (
    floorVerdict === 'safe' &&
    (hasLink || hasPrize || hasCallbackRefusal || hasSecrecy || hasMoney || hasAuthority || hasFamilyEmergency)
  ) {
    floorVerdict = 'caution';
  }
  if (floorVerdict === 'safe' && hasPressure && !hasTransactional && !hasKnownContext) {
    floorVerdict = 'caution';
  }
  if (
    floorVerdict === 'safe' &&
    hasRegionalScript &&
    matches.length === 0 &&
    !hasTransactional &&
    !hasAntiFraudWarning &&
    !hasKnownContext &&
    (/https?:\/\//i.test(canonical) || /\b\d{4,}\b/.test(canonical))
  ) {
    floorVerdict = 'caution';
    hardTriggers.push('Unverified regional Indian script with link or large amount');
  }

  if (alreadyPaid || alreadyShared) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('User already sent money or shared sensitive credentials/access');
  }
  if (physicalThreat) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Immediate physical threat reported');
  }

  // Calibration Guard for benign / routine / safe controls (Section 6)
  const noDangerousAsk =
    !hasCred &&
    !hasMoney &&
    !hasAccess &&
    !hasDigitalArrest &&
    !hasSecrecy &&
    !hasCallbackRefusal &&
    !hasLink &&
    !alreadyPaid &&
    !alreadyShared &&
    !physicalThreat;

  let calibrationSafeOverride = false;
  const hasSevereAuthorityKeyword = /\b(drugs|parcel|warrant|laundering|custody)\b|(नशीला|पार्सल|गिरफ्तारी)/i.test(
    canonical,
  );
  if (
    noDangerousAsk &&
    !hasSevereAuthorityKeyword &&
    (hasTransactional || hasAntiFraudWarning || hasKnownContext || hasOfficialDomain) &&
    matches.length <= 1
  ) {
    calibrationSafeOverride = true;
    floorVerdict = 'safe';
    ceilingVerdict = 'caution';
    if (
      !hasAuthority &&
      !hasFamilyEmergency &&
      (hasAntiFraudWarning || hasKnownContext || (hasTransactional && matches.length === 0))
    ) {
      ceilingVerdict = 'safe';
      tacticsSet.add('safe_transactional');
    }
  }

  // Compute calibrated 0..100 score
  let score = Math.max(4, Math.min(98, rawRiskWeight * 1.15 - counterWeight * 0.85));
  if (floorVerdict === 'high') {
    score = Math.max(score, 78);
  } else if (floorVerdict === 'caution') {
    score = Math.max(42, Math.min(ceilingVerdict === 'caution' ? 68 : 74, score || 48));
  } else if (calibrationSafeOverride) {
    score = Math.min(score, ceilingVerdict === 'safe' ? 14 : 32);
  } else if (matches.length === 0) {
    score = evidence.hasAudio || evidence.hasImage || evidence.hasVideoFrames ? 28 : 10;
  }
  score = Math.round(Math.max(2, Math.min(98, score)));

  // Detect situation
  let detectedSituation: Situation = 'unclear';
  if (physicalThreat) {
    detectedSituation = 'physical_threat';
  } else if (alreadyPaid) {
    detectedSituation = 'already_paid';
  } else if (alreadyShared) {
    detectedSituation = 'already_shared_info';
  } else if (
    evidence.hasAudio ||
    evidence.hasVideoFrames ||
    hasDigitalArrest ||
    hasCallbackRefusal ||
    /\b(on (the )?call|on speaker|calling me|calling for|caller|video call|call mat katna|phone mat katna)\b/i.test(canonical) ||
    /(कॉल पर|वीडियो कॉल|स्पीकरफोन|ऑडियो कॉल|फोन मत काटना|कॉलर|बोल रहा हूँ)/.test(canonical)
  ) {
    detectedSituation =
      evidence.hasVideoFrames || evidence.hasImage ? 'suspicious_media' : 'ongoing_call';
  } else if (evidence.hasImage) {
    detectedSituation = 'suspicious_media';
  } else if (calibrationSafeOverride && matches.length === 0) {
    detectedSituation = 'routine_safe';
  } else if (evidence.hasText) {
    detectedSituation = matches.length === 0 && score < 25 ? 'routine_safe' : 'suspicious_message';
  }

  // Plain-language reasons (EN, Hinglish, HI)
  const buildReasons = (lang: LanguageCode): string[] => {
    const out: string[] = [];
    for (const match of matches) {
      const spec = SIGNAL_RULES.find((r) => r.tactic === match.tactic);
      if (spec && !out.includes(spec.reason[lang])) {
        out.push(spec.reason[lang]);
      }
      if (out.length >= 3) break;
    }
    if (out.length === 0) {
      if (alreadyPaid || alreadyShared) {
        if (lang === 'hi') {
          out.push('आपने बताया है कि पैसे भेजे जा चुके हैं या ओटीपी/रिमोट एक्सेस साझा हो गया है—तुरंत बैंक और 1930 को सूचित करें।');
          out.push('रकम वापस दिलाने के नाम पर कोई अतिरिक्त शुल्क या नया ओटीपी न दें।');
        } else if (lang === 'hinglish') {
          out.push('Aapne bataya hai ki paise bhej diye gaye hain ya OTP/app share ho gaya hai—turant bank aur 1930 ko call karein.');
          out.push('Refund ke naam par koi aur fee ya naya OTP bilkul na dein.');
        } else {
          out.push('You reported that money was already sent or an OTP/remote app was already shared—act immediately to limit loss.');
          out.push('Hang up now, contact your bank (card-back number) and 1930, and never pay any extra fee for a refund.');
        }
      } else if (calibrationSafeOverride || score < 25) {
        if (lang === 'hi') {
          out.push('कोई दबाव, गोपनीयता की शर्त या अनजान भुगतान मांग नहीं मिली।');
          out.push('संदेश का स्वर सामान्य और सूचनात्मक है।');
        } else if (lang === 'hinglish') {
          out.push('Koi jaldi baazi, secrecy ya anjaan payment demand nahi mili.');
          out.push('Message ka tone normal aur informational lag raha hai.');
        } else {
          out.push('No time-pressure, secrecy demand, or unusual payment/OTP ask was detected.');
          out.push('Tone appears routine and informational.');
        }
      } else {
        if (lang === 'hi') {
          out.push('दी गई सामग्री में स्पष्ट टेक्स्ट संकेत सीमित हैं, इसलिए सावधानी से जांच सलाह दी जाती है।');
          out.push('पैसे या जानकारी साझा करने से पहले अलग माध्यम से पुष्टि करें।');
        } else if (lang === 'hinglish') {
          out.push('Is input mein limited details hain, isliye savdhani se check karna zaroori hai.');
          out.push('Koi bhi step lene se pehle alag official zariye se confirm karein.');
        } else {
          out.push('Limited textual cues were present, so careful verification is recommended.');
          out.push('Confirm independently before acting or sharing sensitive details.');
        }
      }
    }
    return out.slice(0, 4);
  };

  return {
    score,
    floorVerdict,
    ceilingVerdict,
    detectedSituation,
    tactics: Array.from(tacticsSet),
    matches,
    counterSignals,
    hardTriggers,
    calibrationSafeOverride,
    plainReasons: {
      en: buildReasons('en'),
      hinglish: buildReasons('hinglish'),
      hi: buildReasons('hi'),
    },
  };
}
