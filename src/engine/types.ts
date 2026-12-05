export type LanguageCode = 'en' | 'hinglish' | 'hi';

export type Verdict = 'safe' | 'caution' | 'high';

export type Situation =
  | 'ongoing_call'
  | 'suspicious_message'
  | 'suspicious_media'
  | 'already_paid'
  | 'already_shared_info'
  | 'physical_threat'
  | 'routine_safe'
  | 'unclear';

export type TacticTag =
  | 'urgency_pressure'
  | 'isolation_secrecy'
  | 'authority_impersonation'
  | 'family_emergency'
  | 'credential_harvest'
  | 'money_demand'
  | 'remote_access'
  | 'malicious_link_app'
  | 'channel_switch'
  | 'too_good_to_be_true'
  | 'callback_refusal'
  | 'digital_arrest'
  | 'safe_transactional';

export type DeepfakeLevel = 'no_evidence' | 'some_cues' | 'strong_cues' | 'cannot_assess';

export type ContactId =
  | 'helpline_1930'
  | 'cybercrime_portal'
  | 'chakshu_sanchar'
  | 'official_bank'
  | 'emergency_112'
  | 'trusted_family';

export type PackId =
  | 'generalFraudShield'
  | 'voiceCloneCall'
  | 'videoImpersonation'
  | 'elderCopilot'
  | 'postScamContainment';

export type SourceLabel = 'model' | 'backup-model' | 'rules' | 'rules-local';

export type ThinkingDepth = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ConstraintFlags {
  outputLanguage?: LanguageCode;
  maxWords?: number;
  noDataStorage?: boolean;
  mustWorkOffline?: boolean;
  mustCiteSource?: boolean;
}

export interface PrivacyScopes {
  sessionOnly?: boolean;
  deviceFiles?: boolean;
  externalTraining?: boolean;
  shareAudio?: boolean;
  shareImage?: boolean;
  shareTranscript?: boolean;
}

export interface EvidenceAttachment {
  kind: 'image' | 'audio' | 'video' | 'text';
  name: string;
  mimeType: string;
  sizeBytes?: number;
  base64Data?: string;
  videoFrames?: string[];
  audioBase64?: string;
  audioMimeType?: string;
  textSnippet?: string;
  durationSec?: number;
  transcript?: string;
}

export interface AnalyzeRequestInput {
  text?: string;
  language?: LanguageCode;
  packId?: PackId;
  transcript?: string;
  attachments?: EvidenceAttachment[];
  psContext?: string;
  constraints?: ConstraintFlags;
  privacyScopes?: PrivacyScopes;
  forceRules?: boolean;
  mode?: 'live' | 'rules' | 'mock-fail';
}

export interface Evidence {
  rawText: string;
  normalizedText: string;
  browserTranscript: string;
  language: LanguageCode;
  attachments: EvidenceAttachment[];
  inputsPresent: string[];
  missingModalities: string[];
  hasAudio: boolean;
  hasVideoFrames: boolean;
  hasInlineVideoWithAudio: boolean;
  hasImage: boolean;
  hasText: boolean;
  truncated: boolean;
  injectionSuspected: boolean;
  notices: string[];
  totalPayloadBytes: number;
  inputModeLabel: string;
}

export interface SignalMatch {
  tactic: TacticTag;
  weight: number;
  matchedTerms: string[];
  label: Record<LanguageCode, string>;
}

export interface CounterSignalMatch {
  id: string;
  weight: number;
  matchedTerms: string[];
}

export interface SignalReport {
  score: number;
  floorVerdict: Verdict;
  ceilingVerdict?: Verdict;
  detectedSituation: Situation;
  tactics: TacticTag[];
  matches: SignalMatch[];
  counterSignals: CounterSignalMatch[];
  hardTriggers: string[];
  calibrationSafeOverride: boolean;
  plainReasons: Record<LanguageCode, string[]>;
}

export interface ObservationItem {
  modality: 'text' | 'audio' | 'video' | 'image' | 'behavior';
  cue: string;
}

export interface DeepfakeAssessment {
  level: DeepfakeLevel;
  basis: ObservationItem[];
  limits: string;
}

export interface OfficialContact {
  id: ContactId;
  name: Record<LanguageCode, string>;
  channel: string;
  whenToUse: Record<LanguageCode, string>;
  href?: string;
}

export interface ActionPlan {
  doNow: Array<{ title: string; detail: string; contactId?: ContactId }>;
  dont: string[];
  contacts: OfficialContact[];
  testQuestions: [string, string];
  familyShareText: string;
  cooldownSeconds: number;
}

export interface RawModelResult {
  situation: Situation;
  verdict: Verdict;
  riskScore: number;
  confidence: number;
  headline: string;
  summary: string;
  calmInstruction: string;
  reasons: string[];
  tactics: TacticTag[];
  observations: ObservationItem[];
  deepfakeAssessment: DeepfakeAssessment;
  testQuestions: string[];
  doNow: string[];
  dont: string[];
  contacts: ContactId[];
  familyShareText: string;
  missingInfo: string[];
  language: LanguageCode;
  extras?: Record<string, unknown>;
}

export interface FinalResult {
  situation: Situation;
  verdict: Verdict;
  riskScore: number;
  confidence: number;
  headline: string;
  summary: string;
  calmInstruction: string;
  reasons: string[];
  tactics: TacticTag[];
  observations: ObservationItem[];
  deepfakeAssessment: DeepfakeAssessment;
  testQuestions: [string, string];
  doNow: Array<{ title: string; detail: string; contactId?: ContactId }>;
  dont: string[];
  contacts: OfficialContact[];
  familyShareText: string;
  missingInfo: string[];
  language: LanguageCode;
  cooldownSeconds: number;
  packId: PackId;
  source: SourceLabel;
  modelUsed: string;
  degraded: boolean;
  degradedReason?: string;
  rawReasoning: string;
  extras?: Record<string, unknown>;
}

export interface PackPromptBlocks {
  role: string;
  tactics: string;
  facts: string;
  calibration: string;
  outputRules: string;
}

export interface PackPreset {
  id: string;
  severityHint: Verdict;
  label: Record<LanguageCode, string>;
  text: Record<LanguageCode, string>;
}

export interface Pack {
  id: PackId;
  title: Record<LanguageCode, string>;
  userPersona: string;
  allowedSituations: Situation[];
  signalWeightOverrides?: Partial<Record<TacticTag, number>>;
  promptBlocks: PackPromptBlocks;
  schemaExtrasHint?: string;
  questionStrategy: Record<LanguageCode, [string, string]>;
  presets: PackPreset[];
  uiCopy: {
    idleSubtitle: Record<LanguageCode, string>;
  };
}

export type FaultInjectType =
  | '429'
  | '500'
  | 'timeout'
  | 'malformed'
  | 'empty'
  | 'safety'
  | 'truncated'
  | '404'
  | '401';

export interface GlobalDeadline {
  startedAt: number;
  deadlineMs: number;
  remainingMs: () => number;
  isExpired: () => boolean;
}

export interface ReportDraft {
  whatHappened: string;
  when: string;
  channel?: string;
  claimedIdentity?: string;
  maskedSensitiveDigits?: string[];
  amountMentioned: string;
  upiOrBankRef: string;
  callerDetails: string;
  evidenceList: string[];
}

export type HookPlaybookId =
  | 'digital_arrest'
  | 'kyc_freeze'
  | 'courier_customs'
  | 'electricity_cut'
  | 'loan_app'
  | 'job_task'
  | 'investment_group'
  | 'voice_clone_relative'
  | 'otp_prize_lottery';

export type AuthorityId =
  | 'police_cbi_ed_court'
  | 'bank'
  | 'rbi'
  | 'courier'
  | 'telecom_trai'
  | 'employer';

export interface PlaybookMatch {
  id: HookPlaybookId;
  name: string;
  stepCurrent: number;
  stepTotal: number;
  nextMove: string;
  summaryLine: string;
}

export interface EvidenceQuote {
  quote: string;
  tactic: TacticTag;
  tacticLabel: string;
  formatted: string;
}

export interface AuthorityRealityCheck {
  authorityId: AuthorityId;
  claimedLabel: string;
  howTheyContact: string;
  neverAsk: string;
}

export interface HookAnatomyItem {
  tactic: TacticTag;
  label: string;
  whyUsed: string;
}

export interface HookIntelligenceBundle {
  playbook?: PlaybookMatch;
  evidenceQuotes: EvidenceQuote[];
  exitLines: string[];
  authorityCheck?: AuthorityRealityCheck;
  hookAnatomy: HookAnatomyItem[];
  distressDetected: boolean;
  distressCues: string[];
  isAfterPayment: boolean;
}

export interface ProviderConfig {
  modelChain: string[];
  thinkingLevel: ThinkingDepth;
  perCallTimeoutMs: number;
  globalDeadlineMs?: number;
  maxRetriesPerModel: number;
  maxRepairRetries: number;
  forceRules: boolean;
  strictMode: boolean;
}

export interface RuntimeConfig {
  activePackId: PackId;
  modelChain: string[];
  fastThinkingLevel: ThinkingDepth;
  deepThinkingLevel: ThinkingDepth;
  perCallTimeoutMs: number;
  globalDeadlineMs: number;
  clientTimeoutMs: number;
  maxInlineTotalBytes: number;
  maxInlineVideoBytes: number;
  maxServerBodyBytes: number;
  maxTextChars: number;
  liveTranscript: boolean;
  videoAudio: boolean;
  forceRules: boolean;
  strictMode: boolean;
  disableTelemetryLog: boolean;
  psContext: string;
  constraints: ConstraintFlags;
}
