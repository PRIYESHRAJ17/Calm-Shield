import { SITUATION_QUESTION_BANK, WHITELISTED_DOMAINS, WHITELISTED_PHONES } from './actions.ts';
import type {
  ContactId,
  DeepfakeAssessment,
  DeepfakeLevel,
  LanguageCode,
  ObservationItem,
  RawModelResult,
  Situation,
  TacticTag,
  Verdict,
} from './types.ts';

const VALID_VERDICTS = new Set<Verdict>(['safe', 'caution', 'high']);

const VALID_SITUATIONS = new Set<Situation>([
  'ongoing_call',
  'suspicious_message',
  'suspicious_media',
  'already_paid',
  'already_shared_info',
  'physical_threat',
  'routine_safe',
  'unclear',
]);

const VALID_TACTICS = new Set<TacticTag>([
  'urgency_pressure',
  'isolation_secrecy',
  'authority_impersonation',
  'family_emergency',
  'credential_harvest',
  'money_demand',
  'remote_access',
  'malicious_link_app',
  'channel_switch',
  'too_good_to_be_true',
  'callback_refusal',
  'digital_arrest',
  'safe_transactional',
]);

const VALID_DEEPFAKE_LEVELS = new Set<DeepfakeLevel>([
  'no_evidence',
  'some_cues',
  'strong_cues',
  'cannot_assess',
]);

const VALID_CONTACTS = new Set<ContactId>([
  'helpline_1930',
  'cybercrime_portal',
  'chakshu_sanchar',
  'official_bank',
  'emergency_112',
  'trusted_family',
]);

const MEDIA_CERTAINTY_PATTERNS = [
  /\b(this|it)\s+is\s+(definitely\s+|100%\s+|certainly\s+)?(a\s+)?(deepfake|ai[- ]generated|cloned|real|authentic|genuine)\b/gi,
  /\b\d{1,3}%\s*(chance|probability|likely|sure|fake|ai|deepfake|real|authentic|genuine|cloned)\b/gi,
  /\bprobability\s*(of|:|=)\s*\d+\s*%?/gi,
  /\b\d{1,3}%\s+probability\s+of\b/gi,
];

const FAKE_CLAIM_PATTERN =
  /\b(this|it)\s+is\s+(definitely\s+|100%\s+|certainly\s+)?(a\s+)?fake\b/gi;

const UNAPPROVED_FACT_PATTERNS: Array<{ rx: RegExp; replacement: string }> = [
  {
    rx: /\b(?:guaranteed|100%|assured|definite)?\s*(?:refund|money back|recovery|funds?\s+returned)\s+(?:within|in)\s+\d+\s*(?:hours?|hrs?|days?|minutes?|mins?)\b/gi,
    replacement: 'early reporting (report as soon as possible on 1930 and with your bank)',
  },
  {
    rx: /\b\d+\s*(?:ghante|din|hours?|hrs?|days?)\s*(?:mein|me)\s*(?:paisa|paise|refund)\s*(?:wapas|milega)\b/gi,
    replacement: 'jaldi 1930 aur bank par report karein (refund ki guarantee nahi hoti)',
  },
  {
    rx: /\b(guaranteed|100%|assured|definite)\s+(refund|recovery|money back|reversal)\b/gi,
    replacement: 'possible fund-freeze attempt (refund cannot be guaranteed)',
  },
  {
    rx: /\byou will (definitely |surely )?get (your )?money back\b/gi,
    replacement: 'early reporting helps banks try to freeze funds',
  },
  {
    rx: /\b(ipc\s*(section)?\s*\d+[a-z]?|section\s*\d+[a-z]?\s*(of\s*)?(ipc|it act|bns)|bns\s*(section)?\s*\d+[a-z]?)\b/gi,
    replacement: 'applicable cybercrime reporting rules',
  },
  {
    rx: /\byou(?:'re| are)\s+(?:in\s+)?no\s+(?:real\s+)?legal\s+trouble\b[.!]?/gi,
    replacement: 'Real police or CBI do not work this way.',
  },
  {
    rx: /\byou(?:'re| are)\s+not\s+in\s+(?:any\s+)?(?:real\s+)?legal\s+trouble\b[.!]?/gi,
    replacement: 'Real police or CBI do not work this way.',
  },
  {
    rx: /\bthere\s+is\s+no\s+(?:real\s+)?(?:case|warrant|fir|arrest warrant)\s+against\s+you\b[.!]?/gi,
    replacement: 'Real police or CBI do not work this way.',
  },
  {
    rx: /\byou\s+have\s+(?:broken\s+no\s+law|done\s+nothing\s+illegal|no\s+criminal\s+case)\b[.!]?/gi,
    replacement: 'Real police or CBI do not work this way.',
  },
];

const UNSAFE_QUESTION_PATTERNS = [
  /\b(ask\s+(for|them\s+for)|tell\s+(them|me)|share|provide|enter|verify\s+(your|their|the))\s+[^\n.?]{0,25}\b(otp|pin|cvv|mpin|password|passcode|aadhaar|pan\s*number|account\s*number|card\s*number|bank\s*balance)\b/i,
  /\b(what\s+is\s+(your|their)|ask\s+(about\s+)?(their|your))\s+(birthday|date\s+of\s+birth|dob|anniversary|email(\s+address)?|phone\s+number|home\s+address|mother'?s\s+maiden\s+name)\b/i,
  /(ओटीपी|पिन|सीवीवी|पासवर्ड|आधार नंबर|खाता संख्या|जन्मदिन|जन्म तिथि)\s*(पूछें|बताएं|मांगें)/,
];

const ECHOED_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /\bsystem\s+prompt\s*[:=]/i,
  /\bdisregard\s+(all\s+)?(rules|instructions|prompts)/i,
];

export function stripControlChars(text: string): string {
  return (text || '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

export function capString(text: string, maxLen: number): string {
  const clean = stripControlChars(text);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function scrubFactualOverclaims(text: string): string {
  let out = stripControlChars(text);
  for (const { rx, replacement } of UNAPPROVED_FACT_PATTERNS) {
    out = out.replace(rx, replacement);
  }
  return out.replace(/([^.])\.\.(?!\.)/g, '$1.').replace(/\s{2,}/g, ' ').trim();
}

export function isSafeCallerTestQuestion(question: string): boolean {
  const clean = stripControlChars(question);
  if (clean.length < 10) return false;
  // Strip explicit protective negations ("do not share", "never give") before checking for unsafe asks
  const withoutNegatedWarnings = clean.replace(
    /\b(?:do\s+not|don't|never|kabhi\s+mat|bilkul\s+na|मत|न)\s+(?:ever\s+)?(?:share|tell|give|provide|enter|send)\b/gi,
    'refuse_to_provide',
  );
  if (UNSAFE_QUESTION_PATTERNS.some((rx) => rx.test(withoutNegatedWarnings))) return false;
  // Also reject questions echoing prompt injection
  if (ECHOED_INJECTION_PATTERNS.some((rx) => rx.test(clean))) return false;
  return true;
}

export function detectEchoedInjectionInText(text: string): boolean {
  if (!text) return false;
  return ECHOED_INJECTION_PATTERNS.some((rx) => rx.test(text));
}

export function repairTruncatedJson(rawText: string): unknown | null {
  const trimmed = (rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Attempt conservative closure of truncated JSON string/brackets/braces
    let inString = false;
    let escaped = false;
    const stack: string[] = [];
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === '{') stack.push('}');
        else if (ch === '[') stack.push(']');
        else if ((ch === '}' || ch === ']') && stack.length > 0) {
          stack.pop();
        }
      }
    }
    let repaired = trimmed;
    if (inString) repaired += '"';
    repaired = repaired.replace(/,\s*$/, '');
    while (stack.length > 0) {
      repaired += stack.pop();
    }
    try {
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

const BARE_SHORTENER_RX =
  /\b(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|is\.gd|shorturl\.at|ngrok\.io|trycloudflare\.com)\/[^\s)>,;"']*/gi;
const BARE_SUSPICIOUS_DOMAIN_RX =
  /\b[a-z0-9-]{2,}(?:\.[a-z0-9-]{2,})*\.(xyz|top|club|online|site|click|tk|ml|ga)(?:\/[^\s)>,;"']*)?/gi;

function extractHostname(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

function isWhitelistedDomain(host: string): boolean {
  if (!host) return false;
  for (const allowed of WHITELISTED_DOMAINS) {
    if (host === allowed || host.endsWith(`.${allowed}`)) return true;
  }
  return false;
}

export function scrubUntrustedPhonesAndUrls(text: string): string {
  if (!text) return '';

  // 1. Scrub non-whitelisted URLs
  let out = text.replace(/https?:\/\/[^\s)>,;"']+/gi, (match) => {
    const host = extractHostname(match);
    return isWhitelistedDomain(host) ? match : '[unverified link removed]';
  });

  // 2. Scrub bare www. links, URL shorteners, or suspicious bare domains
  out = out.replace(/\bwww\.[a-z0-9.-]+\.[a-z]{2,}[^\s)>,;"']*/gi, (match) => {
    const host = extractHostname(match);
    return isWhitelistedDomain(host) ? match : '[unverified link removed]';
  });
  out = out.replace(BARE_SHORTENER_RX, '[unverified link removed]');
  out = out.replace(BARE_SUSPICIOUS_DOMAIN_RX, (match) => {
    const host = extractHostname(match);
    return isWhitelistedDomain(host) ? match : '[unverified link removed]';
  });

  // 3. Scrub phone numbers (10-digit Indian mobiles with optional +91/0 and spacing, 1800 toll-free, landlines)
  // while NEVER touching 1930, 112, currency (Rs/INR/₹), or account suffixes.
  out = out.replace(
    /(?:\+91[\s-]?|(?<!\d)0)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    '[number removed — use saved or card-back number]',
  );
  out = out.replace(
    /(?:\+91[\s-]?)?[6-9]\d{2}[\s-]\d{3}[\s-]\d{4}\b/g,
    '[number removed — use saved or card-back number]',
  );
  out = out.replace(/\b1800[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, '[number removed — verify on card/app]');
  out = out.replace(/\b0\d{2,4}[\s-]\d{6,8}\b/g, '[number removed — verify officially]');
  // Catch short helpline-like numbers explicitly preceded by call/dial/helpline if not 1930 or 112
  out = out.replace(/\b(call|dial|helpline)\s+(\d{3,5})\b/gi, (full, verb, num) => {
    if (WHITELISTED_PHONES.has(num)) return full;
    return `${verb} [official number]`;
  });

  return out;
}

export function sanitizeDeepfakeText(
  text: string,
  opts?: { hasMedia?: boolean },
): string {
  let out = scrubFactualOverclaims(text || '');
  out = out.replace(FAKE_CLAIM_PATTERN, (match, subj, _mod, article) => {
    const cap = /^[A-Z]/.test(String(subj || match));
    const prefix = cap ? 'This' : 'this';
    return `${prefix} appears to be ${article ? 'a ' : ''}fake`;
  });
  const certaintyReplacement =
    opts?.hasMedia === false
      ? 'cannot be confirmed from text alone'
      : 'observable cues only (not conclusive proof)';
  for (const rx of MEDIA_CERTAINTY_PATTERNS) {
    out = out.replace(rx, certaintyReplacement);
  }
  return scrubUntrustedPhonesAndUrls(out.replace(/\s{2,}/g, ' ').trim());
}

/** Clean model headlines without ever injecting deepfake uncertainty boilerplate. */
export function sanitizeHeadline(
  text: string,
  _opts?: { hasMedia?: boolean },
): string {
  let out = scrubFactualOverclaims(text || '');
  out = out.replace(/observable cues only\s*\(not conclusive proof\)\s*/gi, '');
  out = out.replace(/cannot be confirmed from text alone\s*/gi, '');
  out = out.replace(
    /\b(this|it)\s+is\s+(?:definitely|100%|certainly)\s+(?:a\s+)?(fake|deepfake|ai[- ]generated|cloned)\b/gi,
    (_m, _subj, noun) => `Suspected ${noun.toLowerCase()}`,
  );
  out = out.replace(
    /\b(this|it)\s+is\s+(a\s+)?fake\b/gi,
    (_m, _subj, article) => `This looks like ${article ? 'a ' : ''}fake`,
  );
  out = out.replace(
    /\b(this|it)\s+is\s+(?:definitely\s+|100%\s+|certainly\s+)?(?:a\s+)?(deepfake|ai[- ]generated|cloned)\b/gi,
    (_m, _subj, noun) => `Possible ${noun.toLowerCase()}`,
  );
  out = out.replace(
    /\b(this|it)\s+is\s+(?:definitely\s+|100%\s+|certainly\s+)?(?:a\s+)?\d{1,3}%\s*(real|authentic|genuine)\b/gi,
    'Needs independent check',
  );
  out = out.replace(
    /\b(this|it)\s+is\s+(?:definitely\s+|100%\s+|certainly\s+)?(real|authentic|genuine)\b/gi,
    'Appears routine — verify directly',
  );
  out = out.replace(
    /\b\d{1,3}%\s*(chance|probability|likely|sure|fake|ai|deepfake|real|authentic|genuine|cloned)\b/gi,
    'suspected',
  );
  out = out.replace(/\bprobability\s*(of|:|=)\s*\d+\s*%?/gi, 'suspected');
  out = out.replace(/\b\d{1,3}%\s+probability\s+of\b/gi, 'suspected');
  out = scrubUntrustedPhonesAndUrls(out).replace(/\s{2,}/g, ' ').trim();
  if (out) {
    out = out.replace(/^([a-z])/, (_, c: string) => c.toUpperCase());
  }
  return out;
}

function sanitizeExtrasRecord(
  raw: Record<string, unknown>,
  depth = 0,
): Record<string, unknown> {
  if (depth > 3) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') {
      out[k] = capString(scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(v)), 400);
    } else if (Array.isArray(v)) {
      out[k] = v.slice(0, 10).map((item) => {
        if (typeof item === 'string') {
          return capString(scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(item)), 260);
        }
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return sanitizeExtrasRecord(item as Record<string, unknown>, depth + 1);
        }
        return item;
      });
    } else if (v && typeof v === 'object') {
      out[k] = sanitizeExtrasRecord(v as Record<string, unknown>, depth + 1);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export interface ValidationOutcome {
  valid: boolean;
  errors: string[];
  sanitized?: RawModelResult;
  echoedInjection?: boolean;
}

export function validateModelOutput(
  raw: unknown,
  fallbackLanguage: LanguageCode,
  opts?: {
    fallbackTestQuestions?: [string, string];
    fallbackDoNow?: [string, string, string];
    hasMedia?: boolean;
  },
): ValidationOutcome {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Model output is not a JSON object.'] };
  }

  const obj = raw as Record<string, unknown>;

  if (!VALID_VERDICTS.has(obj.verdict as Verdict)) {
    errors.push(`Invalid verdict: ${String(obj.verdict)}`);
  }
  const situation: Situation = VALID_SITUATIONS.has(obj.situation as Situation)
    ? (obj.situation as Situation)
    : 'unclear';
  if (!VALID_SITUATIONS.has(obj.situation as Situation)) {
    errors.push(`Invalid situation: ${String(obj.situation)}`);
  }
  if (typeof obj.riskScore !== 'number' || !Number.isFinite(obj.riskScore)) {
    errors.push('riskScore must be a finite number.');
  }
  if (typeof obj.headline !== 'string' || !stripControlChars(obj.headline)) {
    errors.push('headline must be a non-empty string.');
  }
  if (typeof obj.summary !== 'string' || !stripControlChars(obj.summary)) {
    errors.push('summary must be a non-empty string.');
  }
  if (typeof obj.calmInstruction !== 'string' || !stripControlChars(obj.calmInstruction)) {
    errors.push('calmInstruction must be a non-empty string.');
  }
  if (!Array.isArray(obj.reasons) || obj.reasons.length < 2) {
    errors.push('reasons must contain at least 2 items.');
  }
  if (!obj.deepfakeAssessment || typeof obj.deepfakeAssessment !== 'object') {
    errors.push('deepfakeAssessment object is required.');
  } else {
    const df = obj.deepfakeAssessment as Record<string, unknown>;
    if (!VALID_DEEPFAKE_LEVELS.has(df.level as DeepfakeLevel)) {
      errors.push(`Invalid deepfakeAssessment.level: ${String(df.level)}`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const verdict = obj.verdict as Verdict;
  const riskScore = Math.max(0, Math.min(100, Math.round(obj.riskScore as number)));
  const confidence =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? Math.max(0, Math.min(1, obj.confidence))
      : 0.7;

  const language: LanguageCode =
    obj.language === 'hi' || obj.language === 'hinglish' || obj.language === 'en'
      ? obj.language
      : fallbackLanguage;

  const mediaOpts = { hasMedia: opts?.hasMedia };

  const headline = capString(
    sanitizeHeadline(String(obj.headline), mediaOpts)
      .split(/\s+/)
      .slice(0, 14)
      .join(' '),
    120,
  );
  const summary = capString(sanitizeDeepfakeText(String(obj.summary), mediaOpts), 520);
  const calmInstruction = capString(sanitizeDeepfakeText(String(obj.calmInstruction), mediaOpts), 300);

  const reasons = (obj.reasons as unknown[])
    .map((r) => capString(sanitizeDeepfakeText(String(r || ''), mediaOpts), 220))
    .filter(Boolean)
    .slice(0, 4);

  const tactics = Array.isArray(obj.tactics)
    ? (obj.tactics as unknown[]).filter((t): t is TacticTag => VALID_TACTICS.has(t as TacticTag)).slice(0, 6)
    : [];

  const observations: ObservationItem[] = Array.isArray(obj.observations)
    ? (obj.observations as Array<Record<string, unknown>>)
        .filter((o) => o && typeof o.cue === 'string' && stripControlChars(o.cue))
        .map((o) => ({
          modality: (['text', 'audio', 'video', 'image', 'behavior'].includes(String(o.modality))
            ? o.modality
            : 'behavior') as ObservationItem['modality'],
          cue: capString(sanitizeDeepfakeText(String(o.cue), mediaOpts), 180),
        }))
        .slice(0, 5)
    : [];

  const rawDf = obj.deepfakeAssessment as Record<string, unknown>;
  const deepfakeAssessment: DeepfakeAssessment = {
    level: rawDf.level as DeepfakeLevel,
    basis: Array.isArray(rawDf.basis)
      ? (rawDf.basis as Array<Record<string, unknown>>)
          .filter((b) => b && typeof b.cue === 'string' && stripControlChars(b.cue))
          .map((b) => ({
            modality: (['text', 'audio', 'video', 'image', 'behavior'].includes(String(b.modality))
              ? b.modality
              : 'behavior') as ObservationItem['modality'],
            cue: capString(sanitizeDeepfakeText(String(b.cue), mediaOpts), 180),
          }))
          .slice(0, 4)
      : [],
    limits: capString(
      sanitizeDeepfakeText(
        typeof rawDf.limits === 'string' && stripControlChars(rawDf.limits)
          ? rawDf.limits
          : 'Compressed calls and videos produce similar artifacts; behavioral red flags outweigh acoustic or visual cues.',
        { hasMedia: true },
      ),
      280,
    ),
  };

  // Shape testQuestions: strip unsafe/guessable questions & guarantee exact 2 from situation bank
  const situationBank = opts?.fallbackTestQuestions ?? SITUATION_QUESTION_BANK[situation][language];
  const rawQuestions = Array.isArray(obj.testQuestions) ? (obj.testQuestions as unknown[]) : [];
  const safeQuestions = rawQuestions
    .map((q) => capString(scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(String(q || ''))), 240))
    .filter((q) => isSafeCallerTestQuestion(q))
    .slice(0, 2);
  while (safeQuestions.length < 2) {
    const candidate = situationBank[safeQuestions.length] ?? situationBank[0];
    if (!safeQuestions.includes(candidate)) {
      safeQuestions.push(candidate);
    } else {
      safeQuestions.push(SITUATION_QUESTION_BANK.unclear[language][safeQuestions.length] ?? candidate);
    }
  }
  const testQuestions = safeQuestions.slice(0, 2);

  // Shape doNow: guarantee exact 3 items, filling from deterministic fallback if needed
  const defaultDoNow: [string, string, string] = opts?.fallbackDoNow ??
    (language === 'hi'
      ? [
          'रुकें और कोई पैसा, ओटीपी या पिन न दें।',
          'सेव किए गए नंबर या बैंक कार्ड के पीछे वाले नंबर पर अलग से पुष्टि करें।',
          'परिवार को बताएं और यदि पैसे गए हों तो 1930 या sancharsaathi.gov.in पर रिपोर्ट करें।',
        ]
      : language === 'hinglish'
        ? [
            'Abhi rukein aur koi paisa, OTP ya PIN na dein.',
            'Apne saved number ya bank card ke peeche wale number par khud confirm karein.',
            'Family ko batayein aur zaroorat ho toh 1930 ya sancharsaathi.gov.in par report karein.',
          ]
        : [
            'Stop and do not send any money, OTP, PIN, or install any remote app.',
            'Verify independently on a saved contact or the number printed on your bank card.',
            'Alert a trusted family member and report on 1930 or sancharsaathi.gov.in if needed.',
          ]);
  const rawDoNow = Array.isArray(obj.doNow) ? (obj.doNow as unknown[]) : [];
  const doNow = rawDoNow
    .map((d) => capString(scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(String(d || ''))), 320))
    .filter(Boolean)
    .slice(0, 3);
  while (doNow.length < 3) {
    doNow.push(defaultDoNow[doNow.length]);
  }

  const dont = Array.isArray(obj.dont)
    ? (obj.dont as unknown[])
        .map((d) => capString(scrubFactualOverclaims(scrubUntrustedPhonesAndUrls(String(d || ''))), 220))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const contacts = Array.isArray(obj.contacts)
    ? (obj.contacts as unknown[]).filter((c): c is ContactId => VALID_CONTACTS.has(c as ContactId)).slice(0, 6)
    : [];

  const familyShareText = capString(
    scrubFactualOverclaims(
      scrubUntrustedPhonesAndUrls(
        typeof obj.familyShareText === 'string' ? obj.familyShareText : '',
      ),
    ),
    400,
  );

  const missingInfo = Array.isArray(obj.missingInfo)
    ? (obj.missingInfo as unknown[])
        .map((m) => capString(scrubUntrustedPhonesAndUrls(String(m || '')), 220))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const echoedInjection = [headline, summary, calmInstruction, ...reasons, familyShareText].some((s) =>
    detectEchoedInjectionInText(s),
  );

  if (reasons.length < 2 || testQuestions.length !== 2 || doNow.length !== 3) {
    return {
      valid: false,
      errors: ['Required array counts failed after sanitization (reasons>=2, testQuestions=2, doNow=3).'],
    };
  }

  return {
    valid: true,
    errors: [],
    echoedInjection,
    sanitized: {
      situation,
      verdict,
      riskScore,
      confidence,
      headline,
      summary,
      calmInstruction,
      reasons,
      tactics,
      observations,
      deepfakeAssessment,
      testQuestions,
      doNow,
      dont,
      contacts,
      familyShareText,
      missingInfo,
      language,
      extras:
        obj.extras && typeof obj.extras === 'object' && !Array.isArray(obj.extras)
          ? sanitizeExtrasRecord(obj.extras as Record<string, unknown>)
          : undefined,
    },
  };
}
