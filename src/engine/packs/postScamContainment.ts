import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const postScamContainmentPack: Pack = {
  id: 'postScamContainment',
  title: 'Post-Scam Recovery & Containment',
  userPersona: 'A victim who already paid, scanned a QR, shared an OTP, or installed a remote-access app and needs immediate damage control.',
  allowedSituations: [
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'ongoing_call',
    'suspicious_message',
    'routine_safe',
    'unclear',
  ],
  promptBlocks: {
    role: 'You are Calm Shield guiding someone immediately after a suspected scam payment, OTP leak, or remote-access install.',
    tactics:
      'Give calm, time-ordered containment steps without blaming the user. Prioritize: (1) freeze bank/UPI via card/app number + report on 1930 immediately, (2) file on cybercrime.gov.in + inform bank (RBI 3-working-day rule), (3) uninstall remote app / turn off mobile data / change PINs / save screenshots & UTR.',
    facts: SHARED_FACTS,
    calibration: SHARED_CALIBRATION,
    outputRules: SHARED_OUTPUT_RULES,
  },
  questionStrategy: [
    'Stop any further conversation with the caller right now; do NOT pay any "recovery fee" or "refund unlock fee".',
    "Call 1930 and your bank's official card-back number immediately with your transaction ID / UTR ready.",
  ],
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: 'Already Paid / Scanned QR',
      text: 'I scanned a QR code to receive a refund and Rs 25,000 got debited from my bank account 5 minutes ago. Now he is asking for another OTP to reverse it.',
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: 'Shared OTP / Installed App',
      text: 'I accidentally installed an APK file from WhatsApp and entered my phone number, though no money has left yet.',
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: 'Safe Bank Statement',
      text: 'Your monthly e-statement for A/c XX9921 is ready in the official banking app. No action required.',
    },
  ],
  uiCopy: {
    idleSubtitle:
      'Tell us what happened—even if you already paid or shared an OTP, we will walk you through exact next steps.',
  },
};
