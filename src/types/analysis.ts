export type LanguageCode = 'en' | 'hinglish' | 'hi';

export type SeverityLevel = 'safe' | 'caution' | 'high';

export type AttachmentKind = 'image' | 'audio' | 'video' | 'text';

export interface MediaAttachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  previewUrl?: string;
  videoFrames?: string[];
  audioBase64?: string;
  audioMimeType?: string;
  durationSec?: number;
  textSnippet?: string;
  transcript?: string;
}

export interface SignalTile {
  label: string;
  value: string;
  tone: 'safe' | 'caution' | 'danger' | 'neutral';
}

export interface GuidedActionStep {
  title: string;
  detail: string;
  actionLabel?: string;
  href?: string;
}

export interface TechnicalDetails {
  modelUsed: string;
  latencyMs: number;
  payloadSha256: string;
  inputMode: string;
  rawReasoning: string;
}

export interface AnalysisResult {
  id: string;
  severity: SeverityLevel;
  score: number;
  headline: string;
  plainSummary: string;
  calmingInstruction: string;
  signals: SignalTile[];
  detectedReasons: string[];
  recommendedActions: GuidedActionStep[];
  cooldownSeconds: number;
  technicalDetails: TechnicalDetails;
  isPreviewMode: boolean;
  engineMeta?: object;
}

export interface PresetSample {
  id: string;
  severityHint: SeverityLevel;
  label: Record<LanguageCode, string>;
  text: Record<LanguageCode, string>;
}

export interface PrivacyScopeItem {
  id: string;
  title: Record<LanguageCode, string>;
  description: Record<LanguageCode, string>;
  badgeActive: Record<LanguageCode, string>;
  badgeOff: Record<LanguageCode, string>;
  defaultEnabled: boolean;
  locked?: boolean;
}

export interface GuidanceItem {
  index: string;
  question: Record<LanguageCode, string>;
  answer: Record<LanguageCode, string>;
}
