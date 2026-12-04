import { WHITELISTED_DOMAINS, WHITELISTED_PHONES } from './actions.ts';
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

const OVERCLAIM_PATTERNS = [
  /\b(this|it)\s+is\s+(definitely\s+|100%\s+|certainly\s+)?(a\s+)?(fake|deepfake|ai[- ]generated|cloned|real|authentic|genuine)\b/gi,
  /\b\d{1,3}%\s*(chance|probability|likely|sure|fake|ai|deepfake|real|authentic|genuine|cloned)\b/gi,
  /\bprobability\s*(of|:|=)\s*\d+\s*%?/gi,
  /\b\d{1,3}%\s+probability\s+of\b/gi,
];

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

export function sanitizeDeepfakeText(text: string): string {
  let out = text || '';
  for (const rx of OVERCLAIM_PATTERNS) {
    out = out.replace(rx, 'observable cues only (not conclusive proof)');
  }
  return scrubUntrustedPhonesAndUrls(out);
}

export interface ValidationOutcome {
  valid: boolean;
  errors: string[];
  sanitized?: RawModelResult;
}

export function validateModelOutput(
  raw: unknown,
  fallbackLanguage: LanguageCode,
): ValidationOutcome {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Model output is not a JSON object.'] };
  }

  const obj = raw as Record<string, unknown>;

  if (!VALID_VERDICTS.has(obj.verdict as Verdict)) {
    errors.push(`Invalid verdict: ${String(obj.verdict)}`);
  }
  if (!VALID_SITUATIONS.has(obj.situation as Situation)) {
    errors.push(`Invalid situation: ${String(obj.situation)}`);
  }
  if (typeof obj.riskScore !== 'number' || !Number.isFinite(obj.riskScore)) {
    errors.push('riskScore must be a finite number.');
  }
  if (typeof obj.headline !== 'string' || !obj.headline.trim()) {
    errors.push('headline must be a non-empty string.');
  }
  if (typeof obj.summary !== 'string' || !obj.summary.trim()) {
    errors.push('summary must be a non-empty string.');
  }
  if (typeof obj.calmInstruction !== 'string' || !obj.calmInstruction.trim()) {
    errors.push('calmInstruction must be a non-empty string.');
  }
  if (!Array.isArray(obj.reasons) || obj.reasons.length < 2) {
    errors.push('reasons must contain at least 2 items.');
  }
  if (!Array.isArray(obj.testQuestions) || obj.testQuestions.length !== 2) {
    errors.push('testQuestions must contain exactly 2 items.');
  }
  if (!Array.isArray(obj.doNow) || obj.doNow.length !== 3) {
    errors.push('doNow must contain exactly 3 items.');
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
  const situation = obj.situation as Situation;
  const riskScore = Math.max(0, Math.min(100, Math.round(obj.riskScore as number)));
  const confidence =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? Math.max(0, Math.min(1, obj.confidence))
      : 0.7;

  const headline = sanitizeDeepfakeText(String(obj.headline).trim())
    .split(/\s+/)
    .slice(0, 14)
    .join(' ');
  const summary = sanitizeDeepfakeText(String(obj.summary).trim());
  const calmInstruction = sanitizeDeepfakeText(String(obj.calmInstruction).trim());

  const reasons = (obj.reasons as unknown[])
    .map((r) => sanitizeDeepfakeText(String(r || '').trim()))
    .filter(Boolean)
    .slice(0, 4);

  const tactics = Array.isArray(obj.tactics)
    ? (obj.tactics as unknown[]).filter((t): t is TacticTag => VALID_TACTICS.has(t as TacticTag))
    : [];

  const observations: ObservationItem[] = Array.isArray(obj.observations)
    ? (obj.observations as Array<Record<string, unknown>>)
        .filter((o) => o && typeof o.cue === 'string' && o.cue.trim())
        .map((o) => ({
          modality: (['text', 'audio', 'video', 'image', 'behavior'].includes(String(o.modality))
            ? o.modality
            : 'behavior') as ObservationItem['modality'],
          cue: sanitizeDeepfakeText(String(o.cue).trim()),
        }))
        .slice(0, 5)
    : [];

  const rawDf = obj.deepfakeAssessment as Record<string, unknown>;
  const deepfakeAssessment: DeepfakeAssessment = {
    level: rawDf.level as DeepfakeLevel,
    basis: Array.isArray(rawDf.basis)
      ? (rawDf.basis as Array<Record<string, unknown>>)
          .filter((b) => b && typeof b.cue === 'string' && b.cue.trim())
          .map((b) => ({
            modality: (['text', 'audio', 'video', 'image', 'behavior'].includes(String(b.modality))
              ? b.modality
              : 'behavior') as ObservationItem['modality'],
            cue: sanitizeDeepfakeText(String(b.cue).trim()),
          }))
          .slice(0, 4)
      : [],
    limits: sanitizeDeepfakeText(
      typeof rawDf.limits === 'string' && rawDf.limits.trim()
        ? rawDf.limits.trim()
        : 'Compressed calls and videos produce similar artifacts; behavioral red flags outweigh acoustic or visual cues.',
    ),
  };

  const testQuestions = (obj.testQuestions as unknown[])
    .map((q) => scrubUntrustedPhonesAndUrls(String(q || '').trim()))
    .filter(Boolean)
    .slice(0, 2);

  const doNow = (obj.doNow as unknown[])
    .map((d) => scrubUntrustedPhonesAndUrls(String(d || '').trim()))
    .filter(Boolean)
    .slice(0, 3);

  const dont = Array.isArray(obj.dont)
    ? (obj.dont as unknown[])
        .map((d) => scrubUntrustedPhonesAndUrls(String(d || '').trim()))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const contacts = Array.isArray(obj.contacts)
    ? (obj.contacts as unknown[]).filter((c): c is ContactId => VALID_CONTACTS.has(c as ContactId))
    : [];

  const familyShareText = scrubUntrustedPhonesAndUrls(
    typeof obj.familyShareText === 'string' ? obj.familyShareText.trim() : '',
  );

  const missingInfo = Array.isArray(obj.missingInfo)
    ? (obj.missingInfo as unknown[])
        .map((m) => scrubUntrustedPhonesAndUrls(String(m || '').trim()))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const language: LanguageCode =
    obj.language === 'hi' || obj.language === 'hinglish' || obj.language === 'en'
      ? obj.language
      : fallbackLanguage;

  if (reasons.length < 2 || testQuestions.length !== 2 || doNow.length !== 3) {
    return {
      valid: false,
      errors: ['Required array counts failed after sanitization (reasons>=2, testQuestions=2, doNow=3).'],
    };
  }

  return {
    valid: true,
    errors: [],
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
          ? (obj.extras as Record<string, unknown>)
          : undefined,
    },
  };
}
