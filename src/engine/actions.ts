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

export const SITUATION_QUESTION_BANK: Record<Situation, [string, string]> = {
  ongoing_call: [
    'Ask one private memory question only the real person would know (never a birthday or public social media fact).',
    'Hang up right now and call them or the official office back on a saved or card-back number.',
  ],
  suspicious_message: [
    'Did you initiate this request yourself, and does the sender address match the official domain without shortening?',
    'Verify directly inside your official bank/service app or call the number printed on your card—never use links or numbers inside the message.',
  ],
  suspicious_media: [
    'Ask the person on live video to answer a private family memory question while you check from another saved contact.',
    'End the call or close the clip and verify the claim independently on an official helpline or saved family number.',
  ],
  already_paid: [
    'Are you still on the call or chatting with them? Hang up right away and never pay any extra fee to "unlock" a refund.',
    'Call your bank using the card-back number and call 1930 immediately with your transaction reference (UTR).',
  ],
  already_shared_info: [
    'Have you disconnected mobile data/Wi-Fi if a screen-share or APK app was installed?',
    'Call your bank on the card-back number right now to block your card/UPI and report on 1930 or cybercrime.gov.in.',
  ],
  physical_threat: [
    'Are you in a safe place with doors locked or near trusted people right now?',
    'Call 112 immediately for physical danger and alert a trusted family member on their saved number.',
  ],
  routine_safe: [
    'Does this notification match a recent activity you initiated or an official statement?',
    'If anything ever feels rushed or asks for OTP/PIN, confirm inside your official app or saved contact.',
  ],
  unclear: [
    'Can the sender/caller wait while you check with a trusted family member on a saved number?',
    'Hang up or pause replying and verify directly through your official bank/service app or saved number.',
  ],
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
    name: 'National Cyber Crime Helpline (1930)',
    channel: '1930',
    whenToUse:
      'If money was already sent or deducted—call immediately; early reporting helps banks freeze funds.',
    href: 'tel:1930',
  },
  cybercrime_portal: {
    id: 'cybercrime_portal',
    name: 'National Cyber Crime Portal',
    channel: 'https://cybercrime.gov.in',
    whenToUse: 'File a written online cyber fraud complaint and save your acknowledgement number.',
    href: 'https://cybercrime.gov.in',
  },
  chakshu_sanchar: {
    id: 'chakshu_sanchar',
    name: 'Sanchar Saathi / Chakshu Portal',
    channel: 'https://sancharsaathi.gov.in/sfc/',
    whenToUse: 'Report suspected scam calls, SMS, or WhatsApp messages when money was NOT lost yet.',
    href: 'https://sancharsaathi.gov.in/sfc/',
  },
  official_bank: {
    id: 'official_bank',
    name: 'Your Bank (Card-Back / Official App Only)',
    channel: 'Number printed on your debit/credit card or inside your official bank app',
    whenToUse:
      'Freeze your card/UPI/account immediately. Never call a number given by the caller. Reporting within 3 working days limits liability for unauthorized third-party frauds.',
  },
  emergency_112: {
    id: 'emergency_112',
    name: 'Emergency Police / Physical Danger (112)',
    channel: '112',
    whenToUse: 'Call 112 right away if anyone threatens your physical safety or is near your home.',
    href: 'tel:112',
  },
  trusted_family: {
    id: 'trusted_family',
    name: 'Trusted Family Member',
    channel: 'Call on your saved phone contact',
    whenToUse: 'Speak to a family member before sending any money, OTP, or staying isolated on a call.',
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
  language?: LanguageCode;
  verdict: Verdict;
  situation: Situation;
  headline: string;
  isFamilyEmergency?: boolean;
}): string {
  const { verdict, situation, headline, isFamilyEmergency } = opts;
  if (situation === 'already_paid' || situation === 'already_shared_info') {
    return `Urgent help needed (after payment/info share): I may have fallen for a scam (${headline}). Next step for you: call me right now and help me freeze my bank/UPI and report on 1930 immediately.`;
  }
  if (verdict === 'safe') {
    return `Quick update: I checked a message with Calm Shield (${headline}) and no urgent scam signs appeared.`;
  }
  if (isFamilyEmergency) {
    return `Please verify right now (before paying): someone using a family emergency claim (${headline}) wants urgent money/secrecy. Next step for you: call our relative directly on their saved number to confirm they are safe.`;
  }
  return `Please call me right now (before I pay or reply): I received a high-pressure call/message (${headline}). Next step for you: call me on my saved number and help me verify independently before any money or OTP moves.`;
}

export function buildActionPlan(opts: {
  situation: Situation;
  verdict: Verdict;
  language?: LanguageCode;
  pack: Pack;
  headline: string;
  hasVideo?: boolean;
  isFamilyEmergency?: boolean;
}): ActionPlan {
  const { situation, verdict, pack, headline, hasVideo, isFamilyEmergency } = opts;
  const contactIds = selectContactIds(situation, verdict);
  const contacts = contactIds.map((id) => OFFICIAL_CONTACTS[id]);
  const familyShareText = buildFamilyShareText({
    verdict,
    situation,
    headline,
    isFamilyEmergency,
  });

  // Build two verification questions (Q1 private knowledge / situation-specific, Q2 out-of-band check)
  const situationQuestions = SITUATION_QUESTION_BANK[situation];
  let testQuestions: [string, string] =
    pack.id === 'generalFraudShield' && situationQuestions
      ? ([...situationQuestions] as [string, string])
      : ([...pack.questionStrategy] as [string, string]);
  if (situation === 'already_paid' || situation === 'already_shared_info' || situation === 'physical_threat') {
    testQuestions = [...SITUATION_QUESTION_BANK[situation]] as [string, string];
  }
  if (hasVideo && pack.id !== 'videoImpersonation' && situation !== 'already_paid' && situation !== 'already_shared_info') {
    testQuestions = [
      'If on a live video call, ask them to turn sideways and pass a hand across their face (weak signal only, not proof).',
      pack.questionStrategy[1],
    ];
  }

  // Time-ordered post-scam containment checklist for already_paid / already_shared_info
  if (situation === 'already_paid' || situation === 'already_shared_info') {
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
