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
    /\b(cbi|police|cyber ?cell|cyber ?crime|ed|enforcement directorate|ncb|narcotics|supreme court|high court|magistrate|warrant)\b/i.test(
      lower,
    )
  ) {
    return { authorityId: 'police_cbi_ed_court', label: 'Police / CBI / ED / Court' };
  }
  if (/\b(rbi|reserve bank)\b/i.test(lower)) {
    return { authorityId: 'rbi', label: 'Reserve Bank of India (RBI)' };
  }
  if (/\b(trai|telecom|sim (will be )?(blocked|suspended|deactivated)|airtel|jio|vi)\b/i.test(lower)) {
    return { authorityId: 'telecom_trai', label: 'TRAI / Telecom Operator' };
  }
  if (/\b(fedex|dhl|bluedart|delhivery|india post|customs|parcel)\b/i.test(lower)) {
    return { authorityId: 'courier', label: 'Courier / Customs' };
  }
  if (
    /\b(hr|careers|recruiter|employer|work-from-home|hotel rating|job|joining|onboarding)\b/i.test(lower)
  ) {
    return { authorityId: 'employer', label: 'Employer / Recruiter' };
  }
  if (/\b(sbi|hdfc|icici|axis|kotak|pnb|bank|kyc|debit card|credit card|upi|yono|imobile)\b/i.test(lower)) {
    return { authorityId: 'bank', label: 'Bank / Payment Support' };
  }
  return { label: 'Unknown sender / caller' };
}

const AUTHORITY_FACTS: Record<
  AuthorityId,
  { claimedLabel: string; howTheyContact: string; neverAsk: string }
> = {
  police_cbi_ed_court: {
    claimedLabel: 'Police / CBI / ED / Court',
    howTheyContact:
      'Real agencies issue written notices or summon you through your local police station with verifiable records.',
    neverAsk:
      'They NEVER arrest over video calls ("digital arrest"), tell you to keep the camera on, hide from family, or transfer money to a "safe account".',
  },
  bank: {
    claimedLabel: 'Bank / Card Support',
    howTheyContact:
      'Banks notify you via official banking apps, registered SMS alerts, or in-branch service—not random links or remote apps.',
    neverAsk:
      'Banks NEVER ask for your OTP, ATM/UPI PIN, CVV, or tell you to install AnyDesk/TeamViewer/APK files.',
  },
  rbi: {
    claimedLabel: 'Reserve Bank of India (RBI)',
    howTheyContact:
      'RBI regulates banks and posts public advisories on rbi.org.in; it does not call citizens to audit personal funds.',
    neverAsk:
      'RBI NEVER holds individual "verification safe accounts", threatens arrest, or asks you to transfer money.',
  },
  courier: {
    claimedLabel: 'Courier / Customs',
    howTheyContact:
      'Real couriers show tracking updates inside their official app/site; customs duties use formal documented notices.',
    neverAsk:
      'They NEVER transfer your call to "CBI/police" or demand urgent UPI transfers to release an unexpected parcel.',
  },
  telecom_trai: {
    claimedLabel: 'TRAI / Telecom Operator',
    howTheyContact:
      'SIM and KYC status is checked in your official telecom app or at an authorized operator store.',
    neverAsk:
      'TRAI NEVER calls citizens threatening 2-hour SIM disconnection or transfers calls to "cyber police".',
  },
  employer: {
    claimedLabel: 'Employer / Recruiter',
    howTheyContact:
      'Legitimate companies write from verified corporate domains and follow formal interview processes.',
    neverAsk:
      'Genuine employers NEVER ask for refundable deposits, registration fees, or prepaid task payments.',
  },
};

export function buildAuthorityRealityCheck(
  authorityId: AuthorityId | undefined,
  _language: LanguageCode = 'en',
): AuthorityRealityCheck | undefined {
  if (!authorityId) return undefined;
  const spec = AUTHORITY_FACTS[authorityId];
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
  name: string;
  matchRx: RegExp;
  steps: Array<{
    rx: RegExp;
    nextMove: string;
  }>;
}

const PLAYBOOKS: PlaybookSpec[] = [
  {
    id: 'digital_arrest',
    name: 'Digital Arrest Script',
    matchRx: /\b(digital arrest|virtual custody|keep camera on|cbi|ncb|enforcement directorate|money laundering|arrest warrant)\b/i,
    steps: [
      {
        rx: /\b(parcel|aadhaar|trai|sim|cbi|police|case|warrant)\b/i,
        nextMove:
          'They will push you onto WhatsApp/Skype video and tell you to keep the camera on and tell nobody.',
      },
      {
        rx: /\b(video|skype|whatsapp|camera on|tell nobody|don'?t tell|quiet room|stay on)\b/i,
        nextMove: 'They will claim you are under "digital arrest" and show fake warrant documents.',
      },
      {
        rx: /\b(digital arrest|warrant|interrogation|custody|guilt)\b/i,
        nextMove: 'They will demand a large transfer to an "RBI verification safe account" to clear your name.',
      },
      {
        rx: /\b(safe account|transfer|rs\.?|inr|₹|upi|deposit|money)\b/i,
        nextMove: 'After one transfer, they invent another "clearance" fee. Hang up now and alert family/1930.',
      },
    ],
  },
  {
    id: 'voice_clone_relative',
    name: 'Panicked Relative / Cloned Voice Script',
    matchRx: /\b(accident|hospital|icu|bail|custody|lost my phone|new number|mom|dad|son|daughter|relative)\b/i,
    steps: [
      {
        rx: /\b(new number|lost my phone|broken phone|calling)\b/i,
        nextMove: 'They will describe a sudden accident or police arrest to trigger immediate panic.',
      },
      {
        rx: /\b(accident|hospital|icu|jail|police|arrest|bail|injured)\b/i,
        nextMove: 'They will tell you "don\'t tell Mom/Dad" so nobody verifies on the real saved number.',
      },
      {
        rx: /\b(don'?t tell|secret|stay on|no time)\b/i,
        nextMove: 'They will demand immediate UPI transfer to an unfamiliar hospital/friend ID.',
      },
      {
        rx: /\b(upi|send|transfer|rs\.?|inr|₹|gpay|paytm|phonepe)\b/i,
        nextMove: 'They will ask for a second transfer before you check. Hang up and call your relative\'s saved number.',
      },
    ],
  },
  {
    id: 'courier_customs',
    name: 'Fake Courier / Customs Parcel Script',
    matchRx: /\b(fedex|dhl|bluedart|delhivery|india post|drugs parcel|customs|redelivery)\b/i,
    steps: [
      {
        rx: /\b(parcel|fedex|dhl|bluedart|india post|customs)\b/i,
        nextMove: 'They will claim illegal items (drugs/passports) or unpaid duty and transfer you to a fake officer.',
      },
      {
        rx: /\b(drugs|narcotics|police|cbi|officer|aadhaar)\b/i,
        nextMove: 'They will demand secrecy and push you onto a video call or ask for a clearance/redelivery fee.',
      },
      {
        rx: /\b(fee|deposit|pay|transfer|link|click|rs\.?|inr|₹)\b/i,
        nextMove: 'Never pay or click the tracking link. Verify only inside the official courier app.',
      },
    ],
  },
  {
    id: 'electricity_cut',
    name: 'Electricity Disconnection Script',
    matchRx: /\b(electricity|power will be disconnected|meter|bescom|mseb|unpaid bill)\b/i,
    steps: [
      {
        rx: /\b(electricity|power|disconnected|tonight|today)\b/i,
        nextMove: 'They will tell you to call a personal mobile number or click a quick-update link immediately.',
      },
      {
        rx: /\b(call|link|click|update|verify)\b/i,
        nextMove: 'They will ask you to install AnyDesk/TeamViewer/APK or pay a small token Rs 10 fee to capture your PIN.',
      },
      {
        rx: /\b(anydesk|teamviewer|apk|otp|pin|upi|pay)\b/i,
        nextMove: 'Once remote access or PIN is entered, they drain the bank account. Check your official DISCOM app only.',
      },
    ],
  },
  {
    id: 'kyc_freeze',
    name: 'Fake Bank / SIM KYC Freeze Script',
    matchRx: /\b(kyc|pan update|aadhaar.*suspend|sim.*block|account.*(block|suspend|freeze|deactivat|pause))\b/i,
    steps: [
      {
        rx: /\b(kyc|pan|aadhaar|sim|account)\b/i,
        nextMove: 'They will send a lookalike link or ask you to install an update APK or screen-share app.',
      },
      {
        rx: /\b(http|www\.|\.xyz|\.com|\.in|bit\.ly|apk|anydesk|teamviewer)\b/i,
        nextMove: 'The fake page or caller will ask for your OTP, ATM/UPI PIN, or CVV.',
      },
      {
        rx: /\b(otp|pin|cvv|password|card)\b/i,
        nextMove: 'Do not enter credentials. Close the page and check inside your official bank app.',
      },
    ],
  },
  {
    id: 'job_task',
    name: 'Fake Part-Time Job / Prepaid Task Script',
    matchRx:
      /\b(prepaid task|daily task|like youtube|hotel rating|earn\s*(?:rs\.?|inr|₹)?\s*\d[\d,]*\s*(?:\/|per)\s*(?:day|hour|week|task)|(?:rs\.?|inr|₹)\s*\d[\d,]*\s*(?:\/|per)\s*(?:day|hour|task)|registration fee|joining fee|only \d+ slots? left|(?:work[- ]from[- ]home|part[- ]time)[^\n.]{0,40}\b(?:task|earn|salary|fee|deposit|slots?|youtube|rating|telegram))\b/i,
    steps: [
      {
        rx: /\b(job|work-from-home|part-time|hotel|youtube|earn|slots? left)\b/i,
        nextMove: 'They will move you to Telegram/WhatsApp and pay a tiny initial reward to build false trust.',
      },
      {
        rx: /\b(telegram|whatsapp|mentor|coordinator)\b/i,
        nextMove: 'They will ask for a "refundable deposit", "registration fee", or "prepaid task" payment.',
      },
      {
        rx: /\b(deposit|fee|pay|upi|rs\.?|inr|₹)\b/i,
        nextMove: 'Each task demands a bigger deposit and locks your money. Stop before paying anything.',
      },
    ],
  },
  {
    id: 'investment_group',
    name: 'Fake VIP Investment / Crypto Group Script',
    matchRx: /\b(vip[^\n.]{0,15}group|guaranteed \d+%|institutional ipo|block deal|crypto mentor|forex profit|double your money|usdt)\b/i,
    steps: [
      {
        rx: /\b(vip|group|mentor|guaranteed|ipo|block deal|crypto|forex)\b/i,
        nextMove: 'They will show fake profit screenshots and push you to deposit into an unlisted trading app.',
      },
      {
        rx: /\b(invest|deposit|usdt|transfer|rs\.?|inr|₹)\b/i,
        nextMove: 'When you try to withdraw, they demand fake "tax" or "commission" fees. Never deposit.',
      },
    ],
  },
  {
    id: 'loan_app',
    name: 'Predatory Instant Loan App Script',
    matchRx: /\b(loan|emi|morphed photo|contacts|extortion|blackmail|install (this )?apk)\b/i,
    steps: [
      {
        rx: /\b(loan|apk|processing fee)\b/i,
        nextMove: 'The app harvests your contacts and gallery permissions or asks for an upfront processing fee.',
      },
      {
        rx: /\b(morphed|contacts|blackmail|extortion|threat)\b/i,
        nextMove: 'They threaten to message your contacts unless you keep paying. Do not pay; report on 1930 and cybercrime.gov.in.',
      },
    ],
  },
  {
    id: 'otp_prize_lottery',
    name: 'Fake Prize / Lottery / OTP Claim Script',
    matchRx:
      /\b(claim (?:your )?(?:prize|reward|lottery|winnings?|gift|bonus|cashback)|you (?:have )?won|lucky draw|lottery winner|kbc (?:lottery|prize|winner)|gift voucher|prize money)\b/i,
    steps: [
      {
        rx: /\b(prize|lottery|reward|won|lucky draw|cashback|gift|bonus)\b/i,
        nextMove: 'They will ask for your OTP, UPI PIN, or a small "processing fee" to release or claim the prize.',
      },
      {
        rx: /\b(otp|pin|fee|pay|send|transfer|upi|link|click)\b/i,
        nextMove: 'Sharing the OTP or paying a claim fee empties your account. Real prizes never ask for OTPs or upfront fees.',
      },
    ],
  },
];

export function matchScamPlaybook(
  text: string,
  tactics: TacticTag[],
  _language: LanguageCode,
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
      /\b(kyc|bank|sim|pan|account|card)\b/i.test(combined)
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
  const nextMove = chosen.steps[stepIdx].nextMove;
  const name = chosen.name;

  const summaryLine = `Script match: ${name} — Step ${highestStep} of ${total}. What they ask NEXT: ${nextMove}`;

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
  _language: LanguageCode,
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

    const tacticLabel = match.label;
    const formatted = `They said: '${masked}' — ${tacticLabel}`;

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
  language?: LanguageCode;
  verdict: Verdict;
}): string[] {
  const { situation, authorityId, tactics, verdict } = opts;
  if (verdict === 'safe') return [];

  if (situation === 'already_paid' || situation === 'already_shared_info') {
    return [
      'I am ending this call immediately and contacting my bank and 1930.',
      'I will not share another OTP or pay any fee to reverse a transaction.',
    ].map(sanitizeHookText);
  }

  if (tactics.includes('family_emergency')) {
    return [
      'Wait—before I send anything, answer a private family question or wait while I call your saved number.',
      'I am hanging up for two minutes to check directly with family.',
    ].map(sanitizeHookText);
  }

  if (authorityId === 'police_cbi_ed_court' || authorityId === 'rbi' || tactics.includes('digital_arrest')) {
    return [
      'I do not handle police, CBI, or legal matters on video calls. Please send an official written notice to my address.',
      'I am hanging up now to verify this directly with my family and local police station.',
      'Do not ask me to keep my camera on or stay silent; I am disconnecting now.',
    ].map(sanitizeHookText);
  }

  if (authorityId === 'courier' || authorityId === 'telecom_trai') {
    return [
      'I do not pay parcel fees or speak to officers transferred on a call. I will check the official app directly.',
      'Please do not ask me to stay on the line; I am hanging up to verify independently.',
    ].map(sanitizeHookText);
  }

  if (authorityId === 'employer') {
    return [
      'I never pay registration fees or deposits for any job or task.',
      "I will verify this offer directly on the company's official website. Goodbye.",
    ].map(sanitizeHookText);
  }

  // Default (Bank / General Hook)
  return [
    'I never confirm KYC, OTP, or account updates on incoming calls. I will check inside my official app or branch.',
    'I am disconnecting now and calling the official number printed on the back of my card.',
  ].map(sanitizeHookText);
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
    /\b(help me|please help|scared|terrified|panicking|panic|crying|shaking|what should i do|what do i do|i already sent|i am trapped|save me)\b/i.test(
      text,
    )
  ) {
    cues.push('Explicit distress or urgency wording');
  }
  return { detected: cues.length > 0, cues };
}

// --- Feature 7: Hook Anatomy ---
const HOOK_ANATOMY_BANK: Record<Exclude<TacticTag, 'safe_transactional'>, string> = {
  urgency_pressure:
    'Artificial countdowns stop your brain from pausing or checking calmly with family.',
  isolation_secrecy:
    'Telling you to keep silent keeps anyone nearby from spotting the scam in five seconds.',
  authority_impersonation:
    'Using police, CBI, or bank names triggers instant fear and obedience so you stop questioning.',
  digital_arrest:
    '"Digital arrest" is a made-up trap to hold you on camera until fear pushes you to transfer money.',
  family_emergency:
    'A crying loved one or accident claim uses love and shock so you pay before calling their saved number.',
  credential_harvest:
    'Asking for an OTP, PIN, or CVV lets them empty your bank account the moment panic lowers your guard.',
  money_demand:
    'Asking for a "safe account" transfer or verification fee disguises theft as a temporary safety step.',
  remote_access:
    'Screen-share apps let scammers watch your PINs and operate your banking apps behind your back.',
  malicious_link_app:
    'Lookalike links and APK files steal passwords or silently read your incoming OTP SMS messages.',
  channel_switch:
    'Pushing you onto WhatsApp or Telegram moves the conversation away from monitored bank records.',
  too_good_to_be_true:
    'Exciting prizes, easy daily jobs, or scarce slots rush you into paying a small first deposit.',
  callback_refusal:
    'Stopping you from hanging up keeps you trapped inside their story instead of hearing the truth.',
};

export function buildHookAnatomy(
  tactics: TacticTag[],
  _language: LanguageCode,
  verdict: Verdict,
): HookAnatomyItem[] {
  if (verdict === 'safe') return [];
  const items: HookAnatomyItem[] = [];
  for (const tactic of tactics) {
    if (tactic === 'safe_transactional') continue;
    const rule = SIGNAL_RULES.find((r) => r.tactic === tactic);
    const whyUsed = HOOK_ANATOMY_BANK[tactic];
    if (!whyUsed) continue;
    items.push({
      tactic,
      label: rule?.label ?? tactic,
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
  language?: LanguageCode;
  verdict: Verdict;
}): IdentityChannelMismatch | undefined {
  const { rawText, evidence, authorityId, claimedIdentityLabel, tactics, verdict } = opts;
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
    const explanation = `Claims to be ${claimed}, but contacted via ${channelUsed}—real offices and relatives can always be verified back on official or saved numbers.`;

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
  language?: LanguageCode;
  verdict: Verdict;
}): EscalationTimeline | undefined {
  const { rawText, verdict } = opts;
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
      .map((t) => SIGNAL_RULES.find((r) => r.tactic === t)?.label ?? t);
    const summary = labels.length > 0 ? labels.join(' + ') : 'Opening hook / context';

    turns.push({
      step: i + 1,
      excerpt: sanitizeHookText(excerpt),
      tactics: foundTactics,
      summary,
    });
  }

  const anyEscalation = turns.length >= 2 && turns.some((t) => t.tactics.length > 0);
  if (!anyEscalation) return undefined;

  const summary = turns.map((t) => `Step ${t.step}: ${t.summary}`).join(' -> ');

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
  _language: LanguageCode,
  verdict: Verdict,
): MoneyDirectionCheck | undefined {
  if (verdict === 'safe') return undefined;
  const text = rawText || '';
  const claimsReceive =
    /\b(to receive|for refund|get refund|claim (?:your )?(?:prize|reward|cashback|refund)|cashback|winner|buyer|olx|quikr|salary|payout)\b/i.test(
      text,
    );

  const asksOutflowAction =
    /\b(scan(ned)? (?:this |a |the )?qr|enter [^\n.]{0,20}(?:upi )?pin|collect request|autopay|mandate|pay (?:rs\.?|inr|₹)?\s*\d|deposit|shipping fee|registration fee|handling fee|delivery fee|delivery charge)\b/i.test(
      text,
    );

  if (!(claimsReceive && (asksOutflowAction || tactics.includes('money_demand')))) {
    return undefined;
  }

  return {
    triggered: true,
    headline: 'Money-Direction Trap: "Receive" Claim Actually Sends Your Money',
    rule: 'You NEVER scan a QR code, enter your UPI PIN, approve an AutoPay mandate, or pay a fee to RECEIVE money.',
  };
}

// --- Feature 13: Forward-Safe Warning (< 280 chars) ---
export function buildForwardSafeWarning(opts: {
  language?: LanguageCode;
  verdict: Verdict;
  isAfterPayment: boolean;
  claimedIdentityLabel: string;
}): string {
  const { verdict, isAfterPayment, claimedIdentityLabel } = opts;
  let msg = '';
  if (verdict === 'safe') {
    msg =
      'Safety reminder: This looks routine, yet never share your OTP, PIN, or CVV with anyone.';
  } else if (isAfterPayment) {
    msg =
      'Scam Alert: Hang up now, call your bank on the card-back number, and report immediately on 1930 or cybercrime.gov.in. Never pay any refund fee.';
  } else {
    msg = `Hook Alert (${claimedIdentityLabel} claim): Pause, hang up, and do NOT pay or share OTP/screen access. Verify on a saved/card-back number. Report: 1930 / cybercrime.gov.in`;
  }
  const clean = sanitizeHookText(msg);
  return clean.length < 280 ? clean : capString(clean, 276);
}

// --- Feature 15: Visual Checklist ---
export function buildVisualChecklist(opts: {
  evidence: Evidence;
  tactics: TacticTag[];
  language?: LanguageCode;
  verdict: Verdict;
  observations?: ObservationItem[];
}): string[] | undefined {
  const { evidence, tactics, verdict, observations = [] } = opts;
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

  const list = [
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
  language?: LanguageCode;
  modelExtras?: Record<string, unknown>;
  observations?: ObservationItem[];
}): HookIntelligenceOutput {
  const { evidence, signals, verdict, situation, tactics, modelExtras, observations } = opts;
  const isAfterPayment = situation === 'already_paid' || situation === 'already_shared_info';

  const authority = detectClaimedAuthority(evidence.rawText, tactics);
  const playbook = matchScamPlaybook(evidence.rawText, tactics, 'en', verdict);
  const evidenceQuotes = extractEvidenceQuotes(evidence.rawText, signals, 'en', verdict);
  const exitLines = buildExitLines({
    situation,
    authorityId: authority.authorityId,
    tactics,
    language: 'en',
    verdict,
  });
  const authorityCheck =
    verdict === 'safe' ? undefined : buildAuthorityRealityCheck(authority.authorityId, 'en');
  const hookAnatomy = buildHookAnatomy(tactics, 'en', verdict);
  const distress = detectDistressCues(evidence.rawText);
  const domainXray = analyzeDomainXray({
    rawText: evidence.rawText,
    language: 'en',
    tactics,
  });
  const identityChannelMismatch = detectIdentityChannelMismatch({
    rawText: evidence.rawText,
    evidence,
    authorityId: authority.authorityId,
    claimedIdentityLabel: authority.label,
    tactics,
    language: 'en',
    verdict,
  });
  const escalationTimeline = buildEscalationTimeline({
    rawText: evidence.rawText,
    language: 'en',
    verdict,
  });
  const moneyDirectionCheck = detectMoneyDirectionTrap(
    evidence.rawText,
    tactics,
    'en',
    verdict,
  );
  const forwardSafeWarning = buildForwardSafeWarning({
    language: 'en',
    verdict,
    isAfterPayment,
    claimedIdentityLabel: authority.label,
  });
  const visualChecklist = buildVisualChecklist({
    evidence,
    tactics,
    language: 'en',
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
