import type { TacticTag } from './types.ts';

export interface DomainXrayItem {
  target: string;
  kind: 'url' | 'domain' | 'email' | 'upi';
  verdict: 'suspicious' | 'official' | 'unknown';
  reason: string;
}

export interface DomainXrayReport {
  items: DomainXrayItem[];
  hasSuspicious: boolean;
  summary: string;
}

export const OFFICIAL_EXACT_OR_SUFFIX = [
  'gov.in',
  'nic.in',
  'rbi.org.in',
  'sbi.co.in',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'kotak.com',
  'irctc.co.in',
  'infosys.com',
  'amazon.in',
  'flipkart.com',
  'swiggy.com',
  'zomato.com',
  'myntra.com',
  'airtel.in',
  'jio.com',
  'myvi.in',
  'nykaa.com',
  'ajio.com',
  'bigbasket.com',
  'blinkit.com',
  'bookmyshow.com',
  'makemytrip.com',
  'naukri.com',
  'linkedin.com',
  'netflix.com',
  'spotify.com',
  'hotstar.com',
  'primevideo.com',
  'apple.com',
  'microsoft.com',
  'google.com',
  'play.google.com',
  'paytm.com',
  'bluedart.com',
  'delhivery.com',
];

const TYPOSQUAT_REFERENCE_HOSTS = [
  'rbi.org.in',
  'sbi.co.in',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'irctc.co.in',
  'uidai.gov.in',
  'incometax.gov.in',
  'epfindia.gov.in',
  'ecourts.gov.in',
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'amazon.in',
  'flipkart.com',
  'bluedart.com',
  'delhivery.com',
  'paytm.com',
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

const KNOWN_SAFE_NON_TARGET_HOSTS = new Set([
  'amazon.com',
  'google.com',
  'microsoft.com',
  'apple.com',
  'github.com',
  'youtube.com',
]);

export function findTyposquatTarget(host: string): string | null {
  const clean = host.replace(/^www\./, '').toLowerCase();
  if (isOfficialHost(clean) || KNOWN_SAFE_NON_TARGET_HOSTS.has(clean)) return null;
  const cleanSuffix = clean.split('.').slice(1).join('.');
  for (const ref of TYPOSQUAT_REFERENCE_HOSTS) {
    if (clean === ref || clean.endsWith(`.${ref}`)) return null;
    const refSuffix = ref.split('.').slice(1).join('.');
    const dist = levenshtein(clean, ref);
    if (dist === 1 || (dist === 2 && cleanSuffix === refSuffix && ref.length >= 10)) {
      return ref;
    }
  }
  return null;
}

export function extractTyposquatDomains(rawText: string): string[] {
  const candidates =
    (rawText || '').match(
      /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]{2,}(?:\.[a-z0-9-]{2,})+\b/gi,
    ) || [];
  const hits: string[] = [];
  for (const raw of candidates) {
    const host = extractHost(raw);
    if (host && findTyposquatTarget(host)) {
      hits.push(host);
    }
  }
  return hits;
}

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'cutt.ly',
  'is.gd',
  'shorturl.at',
  'ngrok.io',
  'trycloudflare.com',
]);

const RISKY_TLD_RX = /\.(xyz|top|club|online|site|click|tk|ml|ga|in\.net)$/i;

const LOOKALIKE_BRAND_ACTION_RX =
  /^(?:[a-z0-9-]*\.)?(?:sbi|hdfc|icici|axis|kotak|pnb|bob|paytm|phonepe|gpay|amazon|flipkart|swiggy|zomato|myntra|nykaa|bluedart|delhivery|fedex|dhl|indiapost|incometax|income-tax|epfo|uidai|aadhaar|pan|rbi|trai|fastag|bescom|mseb|jio|airtel|apple|netflix)-(?:[a-z0-9-]+-)?(?:kyc|verify|update|refund|claim|help|redelivery|support|reward|rewards|prize|unblock|login|portal|account|bill|challan|fastag|sale|deal|deals|offer|offers|promo|voucher|gift|discount|mega|festive|flash|cashback|90off|80off|clearance|store|shop)\.(?:com|in|net|co|shop|org|xyz|online|site|store)$/i;

const HYPHEN_STUFFED_BRAND_RX =
  /(?:amazon|flipkart|swiggy|zomato|myntra|sbi|hdfc|icici|axis|airtel|jio|paytm|bluedart|delhivery|fedex|indiapost|apple|netflix)[a-z0-9-]*-[a-z0-9-]+-[a-z0-9-]+/i;

const PUNYCODE_RX = /(?:^|\.)xn--[a-z0-9-]+/i;

const AUTHORITY_WEBMAIL_RX =
  /^(?:cbi|police|rbi|sbi|hdfc|icici|axis|customs|incometax|uidai|trai|hr|careers|support|cybercell|ncb|ed|amazon|flipkart|swiggy|zomato|myntra|airtel|jio|paytm|fedex|bluedart|delhivery|billing|rewards|offers|promo|care|helpdesk|alerts)[^\s@]{0,24}@(gmail|yahoo|outlook|hotmail|rediffmail)\.com$/i;

const UPI_HANDLE_SUFFIXES = new Set([
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'upi',
  'apl',
  'fbl',
  'barodampay',
  'kotak',
]);

function defang(text: string): string {
  return text.replace(/https?:\/\//gi, '').replace(/\./g, '[.]');
}

function maskEmailLocal(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const keep = local.slice(0, Math.min(4, local.length));
  return `${keep}***@${domain.replace(/\./g, '[.]')}`;
}

function maskUpiLocal(upi: string): string {
  const [local, handle] = upi.split('@');
  if (!handle) return upi;
  const keep = local.slice(0, Math.min(3, local.length));
  return `${keep}***@${handle}`;
}

export function isOfficialHost(host: string): boolean {
  const lower = host.toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
  return OFFICIAL_EXACT_OR_SUFFIX.some((d) => lower === d || lower.endsWith(`.${d}`));
}

function extractHost(raw: string): string {
  try {
    const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function analyzeDomainXray(opts: {
  rawText: string;
  language?: string;
  tactics?: TacticTag[];
}): DomainXrayReport {
  const { rawText, tactics = [] } = opts;
  const text = rawText || '';
  const items: DomainXrayItem[] = [];
  const seenTargets = new Set<string>();

  const hasAuthorityOrArrest =
    tactics.includes('authority_impersonation') ||
    tactics.includes('digital_arrest') ||
    /\b(cbi|police|rbi|court|customs|trai|incometax|income tax)\b/i.test(text);

  // 1. URLs & bare domains
  const urlMatches = text.match(/https?:\/\/[^\s)>,;"']+/gi) || [];
  const bareDomainMatches =
    text.match(
      /\b(?:www\.)?[a-z0-9-]{2,}(?:\.[a-z0-9-]{2,})*\.(?:gov\.in|nic\.in|org\.in|co\.in|com|in|net|co|shop|xyz|top|club|online|site|click|tk|ml|ga|ly|gy|gd|at|io)(?:\/[^\s)>,;"']*)?/gi,
    ) || [];

  for (const rawLink of [...urlMatches, ...bareDomainMatches]) {
    const host = extractHost(rawLink);
    if (!host || host.includes('@')) continue;
    // Skip short common abbreviations or version strings
    if (!host.includes('.')) continue;
    const defanged = defang(host);
    if (seenTargets.has(defanged)) continue;

    let verdict: DomainXrayItem['verdict'] = 'unknown';
    let reason = '';

    if (SHORTENER_HOSTS.has(host)) {
      verdict = 'suspicious';
      reason = 'Shortened link hides the real destination website.';
    } else if (isOfficialHost(host)) {
      verdict = 'official';
      reason = 'Matches an official Indian government or verified bank domain.';
    } else {
      const typoTarget = findTyposquatTarget(host);
      if (typoTarget) {
        verdict = 'suspicious';
        reason = `Possible typosquatted lookalike of official domain ${defang(typoTarget)}.`;
      } else if (
        PUNYCODE_RX.test(host) ||
        LOOKALIKE_BRAND_ACTION_RX.test(host) ||
        HYPHEN_STUFFED_BRAND_RX.test(host) ||
        /\.(gov|nic)\.in\.[a-z]{2,}$/i.test(host) ||
        RISKY_TLD_RX.test(host)
      ) {
        verdict = 'suspicious';
        reason = PUNYCODE_RX.test(host)
          ? 'Punycode (xn--) lookalike domain hides spoofed characters.'
          : 'Lookalike or high-risk domain impersonating a trusted brand or portal (official govt sites end in .gov.in / .nic.in).';
      } else {
        continue;
      }
    }

    seenTargets.add(defanged);
    items.push({
      target: defanged,
      kind: rawLink.startsWith('http') ? 'url' : 'domain',
      verdict,
      reason,
    });
  }

  // 2. Email & UPI handles
  const handleMatches = text.match(/\b[a-z0-9._-]{2,40}@[a-z0-9.-]{2,30}\b/gi) || [];
  for (const handle of handleMatches) {
    const lower = handle.toLowerCase();
    const domainPart = lower.split('@')[1] || '';

    if (AUTHORITY_WEBMAIL_RX.test(lower)) {
      const masked = maskEmailLocal(lower);
      if (seenTargets.has(masked)) continue;
      seenTargets.add(masked);
      items.push({
        target: masked,
        kind: 'email',
        verdict: 'suspicious',
        reason: 'Free webmail address claiming to represent an official agency, bank, or HR team.',
      });
    } else if (UPI_HANDLE_SUFFIXES.has(domainPart) && hasAuthorityOrArrest) {
      const masked = maskUpiLocal(lower);
      if (seenTargets.has(masked)) continue;
      seenTargets.add(masked);
      items.push({
        target: masked,
        kind: 'upi',
        verdict: 'suspicious',
        reason:
          'A personal/merchant UPI handle is never an official RBI, police, CBI, or court verification account.',
      });
    }
  }

  const trimmedItems = items.slice(0, 4);
  const hasSuspicious = trimmedItems.some((i) => i.verdict === 'suspicious');

  let summary = '';
  if (trimmedItems.length === 0) {
    summary = 'No links, domains, or suspicious handles found in this text.';
  } else if (hasSuspicious) {
    summary = trimmedItems
      .filter((i) => i.verdict === 'suspicious')
      .map((i) => `${i.target}: ${i.reason}`)
      .join(' | ');
  } else {
    summary = trimmedItems.map((i) => `${i.target}: ${i.reason}`).join(' | ');
  }

  return {
    items: trimmedItems,
    hasSuspicious,
    summary,
  };
}
