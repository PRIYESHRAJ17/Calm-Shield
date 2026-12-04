import { runAnalyzePipeline } from '../src/engine/pipeline.ts';
import type { AnalysisProvider } from '../src/engine/providers/types.ts';

export async function handleAnalyzeRequest(
  body: unknown,
  opts?: { provider?: AnalysisProvider; skipSleep?: boolean },
): Promise<{
  status: number;
  payload: Record<string, unknown>;
}> {
  try {
    const res = await runAnalyzePipeline(body, opts);
    return { status: res.status, payload: res.payload };
  } catch (err) {
    // Never leak stack trace or secrets; return calm friendly fallback message
    return {
      status: 500,
      payload: {
        error: 'Unable to check right now. Please pause, do not rush, and verify using a trusted family member or official number.',
        errorCode: 'INTERNAL_SAFE_ERROR',
        detail: err instanceof Error ? err.message : 'Unexpected handler error',
      },
    };
  }
}

export default async function handler(
  req: { method?: string; body?: unknown },
  res: { status: (code: number) => { json: (data: unknown) => void } },
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  let parsedBody: unknown = req.body ?? {};
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = parsedBody.trim() ? JSON.parse(parsedBody) : {};
    } catch {
      res.status(400).json({
        error: 'Could not read what you sent. Please paste the message or attach a supported photo, audio, or video.',
        errorCode: 'INVALID_JSON',
      });
      return;
    }
  }
  const result = await handleAnalyzeRequest(parsedBody);
  res.status(result.status).json(result.payload);
}
