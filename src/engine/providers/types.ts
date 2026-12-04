import type {
  ConstraintFlags,
  Evidence,
  GlobalDeadline,
  Pack,
  RawModelResult,
  SignalReport,
  ThinkingDepth,
} from '../types.ts';

export interface ProviderInvokeContext {
  model: string;
  evidence: Evidence;
  signals: SignalReport;
  pack: Pack;
  thinkingLevel: ThinkingDepth;
  timeoutMs: number;
  deadline?: GlobalDeadline;
  psContext?: string;
  constraints?: ConstraintFlags;
  repairPrompt?: string;
}

export interface ProviderResponse {
  ok: boolean;
  raw?: unknown;
  rawText?: string;
  modelUsed: string;
  errorType?: '429' | '5xx' | '404' | 'auth' | 'safety' | 'timeout' | 'schema' | 'no_key' | 'bad_input' | 'other';
  errorMessage?: string;
  retryable?: boolean;
  dailyQuotaExhausted?: boolean;
  finishReason?: string;
  totalTokens?: number;
}

export interface AnalysisProvider {
  id: string;
  generate(ctx: ProviderInvokeContext): Promise<ProviderResponse>;
}

export interface ChainOutcome {
  modelResult: RawModelResult;
  source: 'model' | 'backup-model' | 'rules';
  modelUsed: string;
  degraded: boolean;
  degradedReason?: string;
}
