import { getActivePack } from '../engine/packs/index.ts';
import type { ConstraintFlags, PackId } from '../engine/types.ts';
import type {
  GuidanceItem,
  PresetSample,
  PrivacyScopeItem,
} from '../types/analysis.ts';

// ============================================================================
// === STAGE 02 (THE HOOK) DOMAIN CONFIGURATION ===============================
// 1. Active pack: 'generalFraudShield'
// 2. PS_CONTEXT_SLOT holds the Stage 02 Hook mandate
// 3. RUNTIME_CONSTRAINTS enforces session-only, zero-storage behavior
// ============================================================================

export const ACTIVE_PACK_ID: PackId = 'generalFraudShield';

export const PS_CONTEXT_SLOT =
  'Stage 02 (The Hook): Break scammer trust-building and panic tactics—fake official names, AI-cloned voices or faces, urgent deadlines, stay-on-line isolation, and secrecy demands—before money or personal data moves. Built for scared, rushed, non-tech-savvy users including elderly parents, first-time smartphone users, students, and job seekers.';

export const RUNTIME_CONSTRAINTS: ConstraintFlags = {
  noDataStorage: true,
  mustWorkOffline: false,
  mustCiteSource: false,
};

export const APP_CONFIG = {
  brandName: 'Calm Shield',
  quickSupportHref: '#guidance',
  defaultCooldownSeconds: 90,
} as const;

const activePack = getActivePack(ACTIVE_PACK_ID);

export const SCENARIO_PRESETS: PresetSample[] = activePack.presets.map((p) => ({
  id: p.id,
  severityHint: p.severityHint,
  label: p.label,
  text: p.text,
}));

export const PRIVACY_SCOPES: PrivacyScopeItem[] = [
  {
    id: 'session-only',
    title: 'Current Check Input',
    description:
      'Only the text, voice clip, image, or video frames you explicitly submit are inspected during this session.',
    badgeActive: 'Session Only',
    badgeOff: 'Paused',
    defaultEnabled: true,
  },
  {
    id: 'device-files',
    title: 'Background Device Files & Contacts',
    description:
      'Never accessed automatically in the background. You stay in complete control of every upload.',
    badgeActive: 'Allowed',
    badgeOff: 'Blocked',
    defaultEnabled: false,
    locked: true,
  },
  {
    id: 'external-training',
    title: 'Public Model Training',
    description:
      'Your private uploads are kept out of public training loops and local browser memory resets on clear.',
    badgeActive: 'Allowed',
    badgeOff: 'Blocked',
    defaultEnabled: false,
    locked: true,
  },
];

export const GUIDANCE_ITEMS: GuidanceItem[] = [
  {
    index: '001',
    question: 'Why do callers demand secrecy and urgent deadlines?',
    answer:
      'Scammers use 10-minute deadlines, arrest threats, and "tell nobody" rules to keep you isolated so a family member cannot spot the lie before money or OTPs move.',
  },
  {
    index: '002',
    question: 'How can I verify a cloned voice or fake official call?',
    answer:
      'Hang up on the incoming call or video. Ask a private family memory question, or call back independently using your saved contact or the number on your bank card.',
  },
  {
    index: '003',
    question: 'Why does the 90-second pause break panic before acting?',
    answer:
      'Scam hooks rely on stay-on-line panic so you act without thinking. A 90-second pause plus voice Read Aloud helps anyone calm down and verify safely—no typing needed.',
  },
  {
    index: '004',
    question: 'Where can I inspect the AI model details and payload verification?',
    answer:
      'Every result keeps technical diagnostics tucked inside Inspect Technical Details so everyday users stay calm, while reviewers can verify model latency, input mode, and SHA-256 payload hashes.',
  },
];

export const DEFAULT_SYSTEM_PROMPT = activePack.promptBlocks.role;

export function buildDomainPrompt(): string {
  return `${DEFAULT_SYSTEM_PROMPT} Respond in plain English.`;
}
