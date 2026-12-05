import type { Pack } from '../types.ts';
import { SHARED_CALIBRATION, SHARED_FACTS, SHARED_OUTPUT_RULES } from './generalFraudShield.ts';

export const videoImpersonationPack: Pack = {
  id: 'videoImpersonation',
  title: 'AI Face / Video Impersonation',
  userPersona: 'A user facing a suspicious video call (fake police/CBI/boss) or an investment reel featuring a celebrity.',
  allowedSituations: [
    'suspicious_media',
    'ongoing_call',
    'suspicious_message',
    'already_paid',
    'already_shared_info',
    'routine_safe',
    'unclear',
  ],
  signalWeightOverrides: {
    digital_arrest: 34,
    authority_impersonation: 24,
    too_good_to_be_true: 22,
  },
  promptBlocks: {
    role: 'You are Calm Shield evaluating suspected AI face-swap video calls (fake police/CBI/boss) or celebrity investment deepfake clips.',
    tactics:
      'Identify fake police uniform/station backdrops, "digital arrest" video interrogation, boss urgent wire/gift-card asks, or celebrity guaranteed-return reels. Always explain honestly what video cues are weak and what behavioral cues are strong.',
    facts: SHARED_FACTS,
    calibration: `${SHARED_CALIBRATION}\n- For silent video frames, explicitly state that audio could not be checked and never make claims about voice authenticity.`,
    outputRules: SHARED_OUTPUT_RULES,
  },
  schemaExtrasHint: 'Optional extras: { "videoActionChallenge": string }',
  questionStrategy: [
    'On a live video call, ask them to turn their head sideways and pass a hand slowly across their face (weak signal only, not proof).',
    "End the call and verify on the official public police/office helpline or your boss's saved phone number.",
  ],
  presets: [
    {
      id: 'sample-high',
      severityHint: 'high',
      label: 'Fake Officer Video Call',
      text: 'Video call in police uniform saying "Supreme Court arrest warrant issued, keep camera on, close your room door, transfer verification deposit now."',
    },
    {
      id: 'sample-caution',
      severityHint: 'caution',
      label: 'Celebrity Promo Clip',
      text: 'Short video reel claiming a famous business leader launched a 200% guaranteed daily profit app. Download APK link in bio.',
    },
    {
      id: 'sample-safe',
      severityHint: 'safe',
      label: 'Normal Work Video Call',
      text: 'Scheduled team video meeting from our company calendar asking to share the routine slide deck before 4 PM.',
    },
  ],
  uiCopy: {
    idleSubtitle:
      'Attach a short video clip or screenshot—we assess visible cues honestly without false certainty.',
  },
};
