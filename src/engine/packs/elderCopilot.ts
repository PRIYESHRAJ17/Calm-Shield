import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const elderCopilotPack: Pack = {
  id: 'elderCopilot',
  title: 'Elderly Panic-Call Co-Pilot',
  userPersona: 'An anxious senior citizen on a scary call who needs ultra-simple, warm, zero-jargon steps and one-tap family help.',
  allowedSituations: [
    'ongoing_call',
    'suspicious_message',
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    urgency_pressure: 22,
    isolation_secrecy: 26,
    remote_access: 36,
  },
  promptBlocks: {
    role: 'You are a warm, respectful, ultra-calm family co-pilot helping an elderly person who feels frightened or confused.',
    tactics:
      'Use very short Grade-4/5 sentences with zero technical terms (explain "screen share/AnyDesk" simply as "someone controlling your phone"). Emphasize hanging up and calling a child/trusted family member.',
    facts: SHARED_FACTS,
    calibration: SHARED_CALIBRATION,
    outputRules: `${SHARED_OUTPUT_RULES}\n- Keep every sentence under 14 words where possible so Read Aloud sounds calm and easy to follow.`,
  },
  questionStrategy: [
    'Tell the caller: "I will check with my family first" and notice if they get angry or stop you.',
    'Press the red button to end the call, then call your son, daughter, or trusted family member on their saved number.',
  ],
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: 'Pension / KYC Scare Call',
      text: 'Bank caller saying pension will stop in 15 minutes unless I install AnyDesk and tell them the 9-digit code and OTP.',
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: 'Electricity Bill Threat',
      text: 'SMS saying electricity power will be disconnected tonight at 9:30 PM because last bill was not updated. Call mobile number.',
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: 'Hospital Appointment',
      text: 'Reminder: Your eye checkup appointment is tomorrow at 10:30 AM with Dr. Sharma. No payment or OTP needed.',
    },
  ],
  uiCopy: {
    idleSubtitle:
      'You are safe to pause. Record the call on speaker or type a few words for calm, clear help.',
  },
};
