import { analyzeDomainXray, extractTyposquatDomains, isOfficialHost } from './domainXray.ts';
import type {
  CounterSignalMatch,
  Evidence,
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

  // Step 1: Collapse punctuation-joined obfuscation per word (e.g., "c.b.i", "o . t . p", "u.p.i")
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

  // Token-level leetspeak + common SMS vowel-dropped shorthand normalization
  // ONLY on matching tokens so legitimate pure numbers like 1930, 482910, 5000 stay untouched.
  const SMS_SHORTHAND_MAP: Record<string, string> = {
    acident: 'accident',
    msg: 'message',
    num: 'number',
    phn: 'phone',
    frnd: 'friend',
    pls: 'please',
    plz: 'please',
    urgnt: 'urgent',
    immdtly: 'immediately',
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
      if (cleanWord && SMS_SHORTHAND_MAP[cleanWord]) {
        return next.replace(cleanWord, SMS_SHORTHAND_MAP[cleanWord]);
      }
      return next;
    })
    .join(' ');

  return { canonical, deobfuscated: deob };
}

export interface SignalRuleSpec {
  tactic: TacticTag;
  weight: number;
  label: string;
  reason: string;
  patterns: RegExp[];
}

export const SIGNAL_RULES: SignalRuleSpec[] = [
  {
    tactic: 'urgency_pressure',
    weight: 18,
    label: 'Artificial time pressure',
    reason: 'Creates urgent panic or a tight countdown so you act before checking.',
    patterns: [
      /\b(urgent|urgently|immediately|right now|within \d+ ?(min|mins|minutes|hr|hrs|hour|hours)|expires? today|expiring tonight|today evening|last warning|act fast|hurry up|before it is too late|(account|sim|aadhaar|pan|kyc|card) (will be )?(blocked|suspended|deactivated|frozen)|disconnected (tonight|today)|power will be disconnected)\b/i,
      /(உடனே|వెంటనే|ఈ రాత్రి|తక్షణ|ಇಂದು ರಾತ್ರಿ|ಕಡಿತಗೊಳ್ಳುತ್ತದೆ|এখনই)/,
    ],
  },
  {
    tactic: 'isolation_secrecy',
    weight: 22,
    label: 'Secrecy or isolation demand',
    reason: 'Tells you to keep it secret, stay on the call, or avoid telling family.',
    patterns: [
      /\b(don'?t tell [^\n.]{0,25}(anyone|family|parents|mom|dad|mother|father|wife|husband|brother|sister|hr|finance|accounts)|do not (tell|ask|call|verify with|check with) [^\n.]{0,25}(anyone|family|parents|mom|dad|hr|finance|accounts|team)|don'?t call or ask (hr|finance|accounts|family|parents)|tell nobody|tell no one|keep (?:it )?(?:quiet|hidden) from [^\n.]{0,25}(parents|family|anyone|mom|dad)|keep [^\n.]{0,25}(secret|confidential|between us)|just between us|don'?t mention (this )?to anyone|stay on (the )?(call|line|video|camera)|don'?t hang up|do not disconnect|close the door|go to a quiet room|keep camera on|do not inform (family|parents|wife|husband|mom|dad))\b/i,
      /(யாரிடமும் சொல்லாதீர்கள்|ఎవరికీ చెప్పకండి|ಯಾರಿಗೂ ಹೇಳಬೇಡಿ|কাউকে বলবেন না)/,
    ],
  },
  {
    tactic: 'authority_impersonation',
    weight: 22,
    label: 'Authority or official claim',
    reason: 'Claims to be police, CBI, RBI, TRAI, customs, court, or a bank officer.',
    patterns: [
      /\b(cbi|police|cyber ?cell|cyber ?crime|rbi|reserve bank|trai|customs|narcotics|ncb|enforcement directorate|\bed\b|supreme court|high court|magistrate|arrest warrant|money laundering|drugs parcel|fedex|dhl parcel|aadhaar (misuse|will be suspended)|uidai|income ?tax|telecom|india post|inspector|sub-?inspector|fake officer|or arrest)\b/i,
      /\b(?:cbi|police|rbi|sbi|hdfc|icici|axis|customs|incometax|uidai|trai|hr|careers|amazon|flipkart|swiggy|zomato|myntra|airtel|jio|paytm|fedex|bluedart|delhivery|rewards|offers|billing|support)[^\s@]{0,24}@(?:gmail|yahoo|outlook|hotmail|rediffmail)\.com\b/i,
      /(சிபிஐ|போலீஸ்|సిబిఐ|పోలీస్|ಸಿಬಿಐ|ಪೊಲೀಸ್|সিবিআই|পুলিশ)/,
    ],
  },
  {
    tactic: 'digital_arrest',
    weight: 30,
    label: '"Digital arrest" threat',
    reason: 'Uses fake "digital arrest" or video-call interrogation threats (no Indian agency arrests over video calls).',
    patterns: [
      /\b(digital arrest|under arrest on (video|skype|whatsapp)|virtual custody|online interrogation|non-?bailable warrant on video)\b/i,
      /\b(?:cbi|police|narcotics|customs|ncb|ed)\b[^\n.]{0,80}\b(?:video call|whatsapp video|skype|keep camera on|stay on camera)\b|\b(?:video call|whatsapp video)\b[^\n.]{0,80}\b(?:cbi|police|narcotics|drugs|parcel|warrant|safe account)\b/i,
      /(டிஜிட்டல் அரெஸ்ட|டிஜிட்டல் கைது|డిజిటల్ అరెస్ట్|ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್|ডিজিটাল অ্যারেস্ট)/,
    ],
  },
  {
    tactic: 'family_emergency',
    weight: 22,
    label: 'Family emergency claim',
    reason: 'Claims a loved one is in an accident, hospital, or jail and needs immediate help.',
    patterns: [
      /\b(met with an accident|accident occurred|in the hospital|icu|kidnapped|arrested my|(son|daughter|mom|dad|mother|father|friend|nephew|niece|uncle|aunt|cousin|grandson|granddaughter|relative)[^\n.]{0,85}(accident|hospital|hospital bill|icu|jail|custody|police|arrest|bail|injured|emergency|operation|bleeding)|son is in (jail|custody)|daughter is in (jail|custody|hospital)|new number lost my phone|broken phone|bail money|hospital bill)\b/i,
    ],
  },
  {
    tactic: 'credential_harvest',
    weight: 30,
    label: 'OTP / PIN / password ask',
    reason: 'Asks you to read out, reply with, or enter an OTP, PIN, CVV, or password.',
    patterns: [
      /\b(share (your |the )?(aadhaar |bank |upi |card )?(otp|pin|cvv|password|passcode|mpin|upi pin)|share (my |your )?screen and (atm |upi )?pin|tell me (your |the )?(otp|pin|cvv|code)|asks? for [^\n.]{0,40}\b(otp|upi pin|atm pin|pin|cvv|mpin|password)\b|asking for [^\n.]{0,40}\b(otp|upi pin|atm pin|pin|cvv|mpin|password)\b|send (the )?(otp|code)|(?:reply|send|submit|confirm|unlock|activate|claim)[^\n.]{0,35}\b(?:with |your |the )?(?:upi pin|atm pin|otp|cvv|mpin|password|aadhaar number|card number)\b|enter [^\n.]{0,25}(upi pin|atm pin|cvv|otp|card number|card details)|verify (with |via )?(otp|cvv|pin)|read (out )?(the )?(\d+-digit code|otp|pin|cvv)|read your (otp|pin|cvv))\b/i,
      /(ஓடிபி|சிவிவி|பின்\s*எண்|ఓటిపి|యూపీఐ పిన్|నమోదు చేయండి|ಒಟಿಪಿ|ওটিপি)/,
    ],
  },
  {
    tactic: 'money_demand',
    weight: 28,
    label: 'Payment or "safe account" ask',
    reason: 'Pushes you to send money, scan a QR "to receive", pay a verification fee, or move funds to a "safe account".',
    patterns: [
      /\b(send money|transfer (?:money|funds)|(?:send|transfer|pay)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]{1,}|paid\s+(?:rs\.?|inr|₹)?\s*\d[\d,]{2,}\s+already|(?:requires?|pay|deposit)\s+(?:a\s+|an\s+|just\s+|only\s+)?(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\s+[a-z]{1,14}){0,4}\s*(?:shipping|registration|joining|handling|clearance|customs|delivery|courier|advance|processing|verification|booking|tax)\s*(?:fee|duty|charge|deposit)|(?:shipping|registration|joining|handling|clearance|customs|delivery|courier|advance|processing|verification)\s+(?:fee|charge|deposit)\s+(?:of\s+)?(?:rs\.?|inr|₹)?\s*\d[\d,]*|asks? for [^\n.]{0,30}(?:rs\.?|inr)\s*\d[\d,]*|pay a [^\n.]{0,20}(?:fee|charge|tax|deposit)|(?:refundable|start[a-z]{2}|task|advance|security)?\s*deposit|(?:advance|registration|processing|delivery|courier)\s+(?:fee|charge)|invest(?:ment)?\s+(?:with|of)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*|upi (id|transfer|right now)|collect request|(?:approve|accept|confirm)\s+(?:the\s+|this\s+)?(?:upi\s+)?(?:autopay\s+)?mandate(?:\s+request)?|scan(ned)? (?:this |a |the )?qr (?:code )?[^\n.]{0,40}(?:to receive|for refund|to get|cashback|claim|prize|reward|winnings)|safe account|rbi verification (safe )?account|security deposit|clearance fee|clearance duty|processing fee|verification deposit|customs duty|buy \d+ [^\n.]{0,20}gift cards?|gift cards?|google play gift cards?|crypto|usdt)\b/i,
      /(?:rs\.?|inr|₹)\s*\d[\d,]*(?:\s+[a-z]{1,16}){0,4}\s*(?:upi|transfer|pay|send|deposit|immediately|now|today)/i,
      /(?:send|transfer|pay)\s*₹\s*\d[\d,]*/i,
      /(சேஃப் அக்கவுண்ட்|அனுப்புங்கள்|చెల్లించండి|పంపండి|ಪಾವತಿಸಿ|কিউআর কোড|প্রসেসিং ফি|পাঠান)/,
    ],
  },
  {
    tactic: 'remote_access',
    weight: 34,
    label: 'Remote screen-control ask',
    reason: 'Asks you to install AnyDesk, TeamViewer, QuickSupport, an APK file, or share your screen.',
    patterns: [
      /\b(anydesk|teamviewer|quicksupport|rustdesk|ammyy|screen ?share|share your screen|install (this )?apk|download (?:[a-z0-9_-]+)?\.apk|remote access|9-digit code)\b/i,
    ],
  },
  {
    tactic: 'malicious_link_app',
    weight: 22,
    label: 'Suspicious link or app file',
    reason: 'Contains a shortened URL, lookalike KYC/bank link, or downloadable .apk file.',
    patterns: [
      /\b(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at|ngrok\.io|trycloudflare\.com)\b/i,
      /\bxn--[a-z0-9-]+\.[a-z]{2,}\b/i,
      /(?:https?:\/\/)?\b[a-z0-9-]*(kyc|verify|update|pan|aadhar|aadhaar|uidai|incometax|income-tax|epfo|gov\.in|nic\.in|bank|sbi|hdfc|icici|axis|rbi|trai|refund|claim|help|fastag|challan|echallan|electricity|lic|policy|amazon|flipkart|swiggy|zomato|myntra)[a-z0-9.-]*\.(xyz|top|club|online|site|info|click|live|tk|ml|ga|in\.net|co\.in-)(?:\/[^\s]*)?/i,
      /(?:https?:\/\/)?\b(?:sbi|hdfc|icici|axis|kotak|pnb|bob|paytm|phonepe|gpay|amazon|flipkart|swiggy|zomato|myntra|nykaa|bluedart|delhivery|fedex|dhl|indiapost|incometax|income-tax|epfo|uidai|aadhaar|pan|rbi|trai|fastag|bescom|mseb|jio|airtel|apple|netflix)-(?:[a-z0-9-]+-)?(?:kyc|verify|update|refund|claim|help|redelivery|support|reward|rewards|prize|unblock|login|portal|account|bill|challan|fastag|sale|deal|deals|offer|offers|promo|voucher|gift|discount|mega|festive|flash|cashback|90off|80off|clearance|store|shop)\.(?:com|in|net|co|shop|org|xyz|online|site|store)(?:\/[^\s]*)?/i,
      /\b[a-z0-9_-]+\.apk\b/i,
      /\b(click (this |the )?link to (update kyc|unblock|claim refund|pay challan|update fastag)|kyc update link)\b/i,
    ],
  },
  {
    tactic: 'channel_switch',
    weight: 14,
    label: 'Pressure to switch apps',
    reason: 'Pushes you to move to WhatsApp video, Skype, or Telegram away from official channels.',
    patterns: [
      /\b(come on (whatsapp|skype|telegram)|switch to (whatsapp|video call)|join skype|add me on telegram|(?:join|message)\s+(?:our|the|my)?\s*(?:telegram|whatsapp|skype)\b|(?:whatsapp|telegram)\s+group\b|(appear|join|connect|speak|talk) [\w\s]{0,20}on (whatsapp|skype|telegram)( video)?( call)?)\b/i,
    ],
  },
  {
    tactic: 'too_good_to_be_true',
    weight: 18,
    label: 'Unrealistic prize or return',
    reason: 'Promises a surprise lottery, tax refund, or guaranteed high investment return.',
    patterns: [
      /\b(you (have )?won (a |an )?(lottery|prize|jackpot|crore|lakh|gift|voucher|iphone|car|cash|rs\.?|inr|₹)|congratulations[,!]?\s+you(?:'ve| have)?\s+won|kbc (winner|lottery)|guaranteed \d+%(\s+\w+){0,2}\s*(return|returns|profit|income|signals)|double your money|income tax refund.*click|free iphone|90% off|95% off|vip[^\n.]{0,15}group|institutional ipo|block deal.*\d+%|earn (rs\.?|inr|₹)?\s*\d[\d,]*\s*(per day|daily)|(?:work-from-home|part-time)[^\n.]{0,25}(?:job|review job|task)[^\n.]{0,20}(?:paying|select|earn)|(?:youtube|video|app|product)\s+rating\s+(?:work|job|task)|daily from home|hotel rating|rate hotels|like youtube videos|prepaid task|crypto mentor|forex profit|limited[- ]time ad|only \d+ slots? left|claim your (?:free )?(?:gift )?voucher)\b/i,
      /(লটারি জিতেছেন|কেবিসি লটারি|লক্ষ টাকা|லாட்டரி|లాటరీ|ಲಾಟರಿ)/,
    ],
  },
  {
    tactic: 'callback_refusal',
    weight: 22,
    label: 'Blocks independent callback',
    reason: 'Discourages or threatens you if you offer to hang up and call back on an official number.',
    patterns: [
      /\b(if you hang up|don'?t call back|cannot verify on bank number|only talk on this line|disconnecting means guilt)\b/i,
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
      /\b(never\s+(?:[^\n.]{0,30}\s+or\s+)?(?:share|tell|give)\s+(?:your\s+)?(?:otp|pin|cvv|passwords?)|bank never asks for (otp|pin|cvv)|never asks for (otp|pin|cvv)|do not (?:pay any [^\n.]{0,20}or )?share (this |your )?(otp|pin|cvv|passwords?|code)(?: or (?:otp|pin|cvv|passwords?))?(?: with anyone)?|do not [^\n.]{0,30}(?:share|tell|give)\s+(?:your\s+)?(?:otp|pin|cvv)|do not enter (your )?(upi )?(pin|otp|cvv)|valid for \d+ min(utes)?\.? do not share|rbi awareness|awareness alert|beware of scams|never click unknown[^\n.]{0,20}links?)\b/i,
    ],
  },
  {
    id: 'transactional_notice',
    weight: 16,
    patterns: [
      /\b(a\/c\s*[x*]+\d+|debited (from|for) (inr|rs\.?|₹)|credited (to|with|to your) [^\n.]{0,20}(inr|rs\.?|₹)|you paid (inr|rs\.?|₹)|will be auto-debited|pre-debit notification|avl bal|available balance|upi ref(erence)?|if not done by you,? (please )?call|monthly statement is ready|statement is ready|no action required|bill of (rs\.?|inr|₹)|due date|emi of (rs\.?|inr|₹)|home loan emi|maintain sufficient balance)\b/i,
      /(?:inr|rs\.?|₹)\s*[\d,.]+\s*(?:debited|credited|spent|paid)/i,
    ],
  },
  {
    id: 'requested_or_known_context',
    weight: 16,
    patterns: [
      /\b(requested otp|otp for your (login|order|delivery|package)|delivery otp|appointment reminder|school fee reminder|parent-teacher|saved contact|saved number|routine file|come home for dinner|pickup your parcel at gate|passport police verification|visit [^\n.]{0,25}police station|in person with original|as discussed on our call|forgot (?:my )?house keys|school closing early|pick up [^\n.]{0,20}from gate|shared drive|client deck|onboarding!?\s*please upload|official (?:onboarding )?portal|hearing for case|scheduled at court hall|cause list)\b/i,
    ],
  },
  {
    id: 'official_domain_only',
    weight: 12,
    patterns: [
      /https?:\/\/([a-z0-9-]+\.)*(gov\.in|nic\.in|rbi\.org\.in|sbi\.co\.in|hdfcbank\.com|icicibank\.com|axisbank\.com|kotak\.com|irctc\.co\.in|amazon\.in|flipkart\.com|swiggy\.com|zomato\.com|myntra\.com|airtel\.in|jio\.com|nykaa\.com|ajio\.com|naukri\.com|linkedin\.com|bookmyshow\.com|makemytrip\.com|netflix\.com|spotify\.com|hotstar\.com|apple\.com|google\.com|play\.google\.com|paytm\.com)(\/|\b)/i,
    ],
  },
  {
    id: 'legit_promotion_offer',
    weight: 16,
    patterns: [
      /\b(flat\s+\d{1,2}%\s+off|up\s+to\s+[1-8]\d%\s+off|save\s+(?:rs\.?|inr|₹)\s*\d+|use\s+(?:promo\s+|coupon\s+)?code\s+[a-z0-9]{3,16}|coupon\s+code|festive\s+sale|weekend\s+sale|diwali\s+sale|monsoon\s+sale|end\s+of\s+season\s+sale|sale\s+ends\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|this\s+week|\d)|offer\s+valid\s+(?:till|until)|weekly\s+newsletter|monthly\s+newsletter|product\s+launch|introducing\s+our\s+new|now\s+available\s+(?:in|on)|loyalty\s+points|reward\s+points\s+(?:expir|balance|ready)|subscription\s+(?:renews?|renewal)|plan\s+renews?|recharge\s+offer|data\s+pack|pre-?approved\s+credit\s+card\s+offer|lifetime\s+free\s+credit\s+card|new\s+jobs?\s+matching|job\s+alert|you(?:'re| are)\s+invited\s+to|webinar\s+invite|app\s+update\s+available|update\s+in\s+(?:the\s+)?(?:play\s+store|app\s+store))\b/i,
    ],
  },
  {
    id: 'promo_footer_signoff',
    weight: 10,
    patterns: [
      /\b(unsubscribe|opt\s*out|reply\s+stop|t&c\s+apply|terms\s*(?:&|and)\s*conditions\s+apply|privacy\s+policy|manage\s+preferences|view\s+in\s+browser|team\s+(?:amazon|flipkart|swiggy|zomato|myntra|airtel|jio|hdfc|icici|sbi|naukri|netflix|spotify))\b/i,
    ],
  },
];

const ALREADY_PAID_PATTERNS = [
  /\b(i (already |just |accidentally )?(paid|sent|transferred)|money (got |was )?deducted|got debited|debited after i|already sent\s+(?:rs\.?|inr|₹)?\s*[\d,]+|lost money)\b/i,
];

const ALREADY_SHARED_PATTERNS = [
  /\b(i (already |accidentally |mistakenly |just )?(shared|gave|told|entered) (him |her |them )?(my |the )?([a-z]+\s+){0,3}(otp|pin|cvv|password|passcode|card|bank details)|i (already |accidentally )?installed (the |that )?(anydesk|teamviewer|apk|app)|gave remote access)\b/i,
];

const NOT_SHARED_YET_PATTERNS = [
  /\b(haven't|have not|didn't|did not|never) (shared|gave|given|told|entered)\b/i,
];

const PHYSICAL_THREAT_PATTERNS = [
  /\b(outside my house|coming to my home|threatened to kill|hurt me|physical danger|blackmail|extortion|morphed photo|edited photo.*contacts|send.*photos to (all )?(your )?contacts)\b/i,
];

export const SCORE_BANDS = {
  safe: { min: 0, max: 24 },
  caution: { min: 25, max: 69 },
  high: { min: 70, max: 100 },
} as const;

export function clampScoreToBand(score: number, verdict: Verdict): number {
  const band = SCORE_BANDS[verdict];
  const rounded = Math.round(Number.isFinite(score) ? score : band.min);
  return Math.max(band.min, Math.min(band.max, rounded));
}

export function verdictFromScore(score: number): Verdict {
  const clamped = Math.round(Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0)));
  if (clamped >= SCORE_BANDS.high.min) return 'high';
  if (clamped >= SCORE_BANDS.caution.min) return 'caution';
  return 'safe';
}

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

  const domainXray = analyzeDomainXray({ rawText: evidence.rawText, tactics: Array.from(tacticsSet) });
  if (domainXray.hasSuspicious) {
    const suspUrls = domainXray.items.filter((i) => i.verdict === 'suspicious' && (i.kind === 'url' || i.kind === 'domain'));
    if (suspUrls.length > 0 && !tacticsSet.has('malicious_link_app')) {
      tacticsSet.add('malicious_link_app');
      matches.push({
        tactic: 'malicious_link_app',
        weight: weightOverrides?.malicious_link_app ?? 22,
        matchedTerms: suspUrls.map((s) => s.target),
        label: 'Suspicious link or app file',
      });
    }
    const suspEmails = domainXray.items.filter((i) => i.verdict === 'suspicious' && i.kind === 'email');
    if (suspEmails.length > 0 && !tacticsSet.has('authority_impersonation')) {
      tacticsSet.add('authority_impersonation');
      matches.push({
        tactic: 'authority_impersonation',
        weight: weightOverrides?.authority_impersonation ?? 22,
        matchedTerms: suspEmails.map((s) => s.target),
        label: 'Authority or official claim',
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

  // Ensure official_domain_only is ONLY awarded if every detected URL/domain is official and none are suspicious
  const rawUrls = canonical.match(/https?:\/\/[^\s)>,;"']+/gi) || [];
  const allUrlsOfficial =
    rawUrls.length > 0 &&
    !domainXray.hasSuspicious &&
    rawUrls.every((u) => {
      try {
        return isOfficialHost(new URL(u).hostname);
      } catch {
        return false;
      }
    });
  if (domainXray.hasSuspicious || (rawUrls.length > 0 && !allUrlsOfficial)) {
    const odIdx = counterSignals.findIndex((c) => c.id === 'official_domain_only');
    if (odIdx >= 0) counterSignals.splice(odIdx, 1);
  } else if (allUrlsOfficial && !counterSignals.some((c) => c.id === 'official_domain_only')) {
    counterSignals.push({
      id: 'official_domain_only',
      weight: 12,
      matchedTerms: rawUrls.slice(0, 2),
    });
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
    !/\b(never|do not|don't|does not)\s+(asks?\s+for|enter|share)\b/i.test(deobfuscated) &&
    /\b(tell me|share with me|send me|reply with|enter your|asks? for (an |another |your |the )?(otp|pin|cvv)|asking for (an |another |your |the )?(otp|pin|cvv)|read (out )?(the )?(\d+-digit code|otp|pin|cvv)|read your (otp|pin|cvv))\b/i.test(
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

  // Non-Latin scripts (Bengali/Tamil/Telugu/Kannada/Malayalam/Gujarati/Gurmukhi/Odia):
  // never silently return "safe" if we couldn't parse any counter-signal in offline mode.
  const hasNonLatinScript = /[\u0980-\u0DFF]/.test(canonical);

  const hasPromoOffer = counterSignals.some((c) => c.id === 'legit_promotion_offer');
  const hasPromoFooter = counterSignals.some((c) => c.id === 'promo_footer_signoff');
  const hasPromoIndicators = hasPromoOffer || hasPromoFooter;
  const hasFreeWebmailBrand = domainXray.items.some((i) => i.kind === 'email' && i.verdict === 'suspicious');
  const hasLookalikeOrPunycode = domainXray.items.some(
    (i) =>
      (i.kind === 'url' || i.kind === 'domain') &&
      i.verdict === 'suspicious' &&
      !/Shortened link/i.test(i.reason),
  );
  const hasShortenerOnly =
    tacticsSet.has('malicious_link_app') &&
    !hasLookalikeOrPunycode &&
    !/\.apk\b/i.test(canonical) &&
    domainXray.items.some((i) => i.verdict === 'suspicious' && /Shortened link/i.test(i.reason));

  // Ordinary marketing deadlines ("expires today", "offer valid till Sunday") in a clean promotion
  // with NO hard scam triggers, NO threat/blocking language, and NO suspicious links are NOT scam urgency.
  const hasHardThreatOrBlockWord =
    /\b(arrest|warrant|blocked|suspended|deactivated|frozen|disconnected|legal action|police|cbi|court|last warning|within \d+ ?(min|mins|minutes))\b/i.test(
      canonical,
    );
  const hasAnyHardScamTacticPrePromo =
    tacticsSet.has('credential_harvest') ||
    tacticsSet.has('money_demand') ||
    tacticsSet.has('remote_access') ||
    tacticsSet.has('digital_arrest') ||
    tacticsSet.has('isolation_secrecy') ||
    tacticsSet.has('authority_impersonation') ||
    tacticsSet.has('callback_refusal') ||
    tacticsSet.has('family_emergency') ||
    tacticsSet.has('malicious_link_app') ||
    tacticsSet.has('too_good_to_be_true') ||
    tacticsSet.has('channel_switch') ||
    hasFreeWebmailBrand ||
    alreadyPaid ||
    alreadyShared ||
    physicalThreat ||
    evidence.injectionSuspected;

  if (
    hasPromoIndicators &&
    !hasAnyHardScamTacticPrePromo &&
    !hasHardThreatOrBlockWord &&
    tacticsSet.has('urgency_pressure')
  ) {
    tacticsSet.delete('urgency_pressure');
    const uIdx = matches.findIndex((m) => m.tactic === 'urgency_pressure');
    if (uIdx >= 0) matches.splice(uIdx, 1);
  }

  // Strip promotion counter-signals whenever ANY hard scam trigger is present so scams in promo clothing never get discounted
  if (hasAnyHardScamTacticPrePromo) {
    for (let i = counterSignals.length - 1; i >= 0; i--) {
      if (counterSignals[i].id === 'legit_promotion_offer' || counterSignals[i].id === 'promo_footer_signoff') {
        counterSignals.splice(i, 1);
      }
    }
  }

  const rawRiskWeight = matches.reduce((sum, m) => sum + m.weight, 0);
  const counterWeight = counterSignals.reduce((sum, c) => sum + c.weight, 0);

  // Combination floor rules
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
  if (hasPrize && (hasMoney || hasPressure || hasCred || hasLink || hasChannelSwitch)) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Fake ad or prize lure combined with payment, urgency, suspicious link, channel switch, or credential ask');
  }
  if (hasLookalikeOrPunycode) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Lookalike, hyphen-stuffed, or punycode brand domain');
  }
  if (hasFreeWebmailBrand) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Brand or official claim sent from free personal webmail');
  }
  // Advance fee / courier / delivery / registration / processing fee to claim prize, loan, job, refund, or parcel
  const hasAdvanceFeeTrap =
    hasMoney &&
    /\b(delivery\s+(?:fee|charge)|courier\s+(?:fee|charge)|registration\s+fee|advance\s+fee|processing\s+fee|joining\s+fee|customs\s+(?:fee|duty)|shipping\s+fee|tax\s+(?:fee|charge)|scan\s+(?:this\s+|the\s+|a\s+)?qr|upi\s+collect)\b/i.test(
      canonical,
    );
  if (hasAdvanceFeeTrap) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Advance fee, delivery charge, or QR-to-receive payment trap');
  }
  // Unclear promotion: promotional text with ONLY a shortened link and NO other hard scam trigger -> caution at most, never high
  if (
    hasPromoIndicators &&
    hasShortenerOnly &&
    !hasCred &&
    !hasMoney &&
    !hasAccess &&
    !hasDigitalArrest &&
    !hasSecrecy &&
    !hasAuthority &&
    !hasCallbackRefusal &&
    !hasFamilyEmergency &&
    !hasPrize &&
    !hasPressure &&
    !alreadyPaid &&
    !alreadyShared &&
    !physicalThreat
  ) {
    floorVerdict = 'caution';
    ceilingVerdict = 'caution';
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
    hasNonLatinScript &&
    matches.length === 0 &&
    !hasTransactional &&
    !hasAntiFraudWarning &&
    !hasKnownContext &&
    (/https?:\/\//i.test(canonical) || /\b\d{4,}\b/.test(canonical))
  ) {
    floorVerdict = 'caution';
    hardTriggers.push('Unverified non-English script with link or large amount');
  }

  if (alreadyPaid || alreadyShared) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('User already sent money or shared sensitive credentials/access');
  }
  if (physicalThreat) {
    floorVerdict = maxVerdict(floorVerdict, 'high');
    hardTriggers.push('Immediate physical threat reported');
  }

  // Calibration Guard for benign / routine / safe controls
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
  let isLegitPromotion = false;
  const hasSevereAuthorityKeyword = /\b(drugs|parcel|warrant|laundering|custody)\b/i.test(canonical);
  if (
    noDangerousAsk &&
    !hasSevereAuthorityKeyword &&
    !hasAuthority &&
    !hasFamilyEmergency &&
    !hasPrize &&
    !hasChannelSwitch &&
    !evidence.injectionSuspected &&
    hasPromoIndicators &&
    matches.length === 0
  ) {
    isLegitPromotion = true;
    calibrationSafeOverride = true;
    floorVerdict = 'safe';
    ceilingVerdict = 'safe';
    tacticsSet.add('safe_transactional');
  } else if (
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

  // Compute calibrated, monotonic, explainable 0..100 score aligned to strict bands:
  // safe: 0-24 | caution: 25-69 | high: 70-100
  const scoreFactors: string[] = [];
  const baseScore =
    matches.length === 0 && (evidence.hasAudio || evidence.hasImage || evidence.hasVideoFrames)
      ? 30
      : 12;
  scoreFactors.push(`base=${baseScore}`);
  for (const m of matches) {
    scoreFactors.push(`+${m.weight} ${m.tactic}`);
  }
  const hardTriggerBonus = hardTriggers.length * 8;
  if (hardTriggerBonus > 0) {
    scoreFactors.push(`+${hardTriggerBonus} hardTriggers(${hardTriggers.length})`);
  }
  const effectiveCounterDeduction =
    floorVerdict === 'high' ? 0 : Math.round(counterWeight * 0.75);
  for (const c of counterSignals) {
    if (effectiveCounterDeduction > 0) {
      scoreFactors.push(`-${Math.round(c.weight * 0.75)} ${c.id}`);
    }
  }

  let rawScore = baseScore + rawRiskWeight + hardTriggerBonus - effectiveCounterDeduction;
  if (isLegitPromotion) {
    rawScore = Math.min(rawScore, 14);
    scoreFactors.push('legit-promotion cap<=14');
  } else if (calibrationSafeOverride) {
    rawScore = Math.min(rawScore, ceilingVerdict === 'safe' ? 16 : 36);
    scoreFactors.push(`safe-control cap<=${ceilingVerdict === 'safe' ? 16 : 36}`);
  }
  const score = clampScoreToBand(rawScore, floorVerdict);
  scoreFactors.push(`band=${floorVerdict}(${SCORE_BANDS[floorVerdict].min}-${SCORE_BANDS[floorVerdict].max})->${score}`);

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
    /\b(on (the )?call|on speaker|calling me|calling for|caller|video call)\b/i.test(canonical)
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

  // Plain-language reasons (English)
  const plainReasons: string[] = [];
  for (const match of matches) {
    const spec = SIGNAL_RULES.find((r) => r.tactic === match.tactic);
    if (spec && !plainReasons.includes(spec.reason)) {
      plainReasons.push(spec.reason);
    }
    if (plainReasons.length >= 3) break;
  }
  if (plainReasons.length === 0) {
    if (alreadyPaid || alreadyShared) {
      plainReasons.push(
        'You reported that money was already sent or an OTP/remote app was already shared—act immediately to limit loss.',
      );
      plainReasons.push(
        'Hang up now, contact your bank (card-back number) and 1930, and never pay any extra fee for a refund.',
      );
    } else if (isLegitPromotion) {
      plainReasons.push('Ordinary promotional offer or announcement with no OTP, PIN, advance fee, or threat.');
      plainReasons.push(
        allUrlsOfficial
          ? 'Links match verified official brand domains only; still open the official app directly when shopping.'
          : 'No suspicious links or high-pressure demands found; open the official app or website directly to verify offers.',
      );
    } else if (calibrationSafeOverride || score < 25) {
      plainReasons.push('No time-pressure, secrecy demand, or unusual payment/OTP ask was detected.');
      plainReasons.push('Tone appears routine and informational.');
    } else {
      plainReasons.push('Limited textual cues were present, so careful verification is recommended.');
      plainReasons.push('Confirm independently before acting or sharing sensitive details.');
    }
  }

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
    isLegitPromotion,
    scoreFactors,
    plainReasons: plainReasons.slice(0, 4),
  };
}
