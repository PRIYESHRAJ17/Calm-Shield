import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const voiceCloneCallPack: Pack = {
  id: 'voiceCloneCall',
  title: 'AI Voice-Clone Family Emergency',
  userPersona: 'A parent or family member receiving a panicked call claiming a loved one is in an accident, hospital, or custody.',
  allowedSituations: [
    'ongoing_call',
    'suspicious_media',
    'already_paid',
    'already_shared_info',
    'physical_threat',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    family_emergency: 26,
    isolation_secrecy: 26,
    callback_refusal: 26,
  },
  promptBlocks: {
    role: 'You are Calm Shield protecting a panicked family member from suspected AI voice-clone emergency scams.',
    tactics:
      'Focus on: emotional panic ("Mom/Dad I met with an accident"), demands for immediate UPI/bail transfer, secrecy ("don\'t tell anyone else"), and refusal to let you hang up and call the relative\'s saved number. Note honest limits on voice cues.',
    facts: SHARED_FACTS,
    calibration: `${SHARED_CALIBRATION}\n- A real relative calling from a saved number without secrecy or payment pressure should remain safe/mild caution.`,
    outputRules: SHARED_OUTPUT_RULES,
  },
  schemaExtrasHint: 'Optional extras: { "voiceCueSummary": string, "outOfBandCheckTarget": "saved_relative_number" }',
  questionStrategy: [
    'Ask a childhood or family inside-joke question that could never appear on Instagram or in a phone-number leak.',
    'Hang up right now and call your relative directly on their saved number (or message another family member to check where they are).',
  ],
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: 'Voice Clone Panic Sample',
      text: "Dad please help, I met with an accident! My phone broke so calling from an officer phone. Don't tell Mom, stay on the call and send Rs 35,000 UPI right now for hospital/police clearance.",
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: 'Unknown Number Claim',
      text: 'Hi, this is your cousin calling from a temporary SIM because my battery died. Can we talk quickly?',
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: 'Safe Family Call',
      text: 'Hey, calling from my saved number. Traffic is heavy today, will reach home by 8 PM for dinner.',
    },
  ],
  uiCopy: {
    idleSubtitle:
      'Put the caller on speaker or describe what they are saying—we will help you verify safely.',
  },
};
