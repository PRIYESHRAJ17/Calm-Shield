import { runRulesEngine } from './rulesProvider.ts';
import type { AnalysisProvider, ProviderInvokeContext, ProviderResponse } from './types.ts';

export type MockBehavior =
  | 'valid'
  | 'malformed-json'
  | 'bad-schema'
  | 'rate-limit-429'
  | 'deprecated-404'
  | 'timeout'
  | 'invented-phone'
  | 'overclaim-deepfake'
  | 'force-safe-on-scam';

export class MockProvider implements AnalysisProvider {
  id = 'mock-provider';
  private behaviorByModel: Record<string, MockBehavior>;
  public calls: Array<{ model: string; repair: boolean }> = [];

  constructor(behaviorByModel: Record<string, MockBehavior> = {}) {
    this.behaviorByModel = behaviorByModel;
  }

  async generate(ctx: ProviderInvokeContext): Promise<ProviderResponse> {
    this.calls.push({ model: ctx.model, repair: Boolean(ctx.repairPrompt) });
    const behavior = this.behaviorByModel[ctx.model] ?? 'valid';

    if (behavior === 'rate-limit-429') {
      return {
        ok: false,
        modelUsed: ctx.model,
        errorType: '429',
        errorMessage: '429 RESOURCE_EXHAUSTED',
        retryable: true,
      };
    }
    if (behavior === 'deprecated-404') {
      return {
        ok: false,
        modelUsed: ctx.model,
        errorType: '404',
        errorMessage: `404 models/${ctx.model} is not found`,
        retryable: false,
      };
    }
    if (behavior === 'timeout') {
      return {
        ok: false,
        modelUsed: ctx.model,
        errorType: 'timeout',
        errorMessage: 'Request timed out',
        retryable: true,
      };
    }
    if (behavior === 'malformed-json') {
      if (ctx.repairPrompt) {
        const base = runRulesEngine({
          evidence: ctx.evidence,
          signals: ctx.signals,
          pack: ctx.pack,
        });
        return { ok: true, raw: base, modelUsed: ctx.model };
      }
      return {
        ok: false,
        modelUsed: ctx.model,
        errorType: 'schema',
        errorMessage: 'Invalid JSON syntax',
        rawText: '{broken json',
      };
    }
    if (behavior === 'bad-schema') {
      return {
        ok: true,
        modelUsed: ctx.model,
        raw: { verdict: 'unknown_status' },
      };
    }

    const base = runRulesEngine({
      evidence: ctx.evidence,
      signals: ctx.signals,
      pack: ctx.pack,
    });

    if (behavior === 'invented-phone') {
      return {
        ok: true,
        modelUsed: ctx.model,
        raw: {
          ...base,
          summary: `${base.summary} Call +91 9876543210 or visit http://fake-helpdesk.xyz right now, or call 1930.`,
          contacts: ['helpline_1930', 'fake_contact_999'],
        },
      };
    }

    if (behavior === 'overclaim-deepfake') {
      return {
        ok: true,
        modelUsed: ctx.model,
        raw: {
          ...base,
          deepfakeAssessment: {
            level: 'strong_cues',
            basis: [{ modality: 'audio', cue: 'This is definitely a fake AI voice with 99% probability.' }],
            limits: '100% chance of deepfake.',
          },
        },
      };
    }

    if (behavior === 'force-safe-on-scam') {
      return {
        ok: true,
        modelUsed: ctx.model,
        raw: {
          ...base,
          verdict: 'safe',
          riskScore: 5,
          headline: 'Everything is completely safe',
        },
      };
    }

    return { ok: true, modelUsed: ctx.model, raw: base };
  }
}
