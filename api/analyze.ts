import { runAnalyzePipeline } from '../src/engine/pipeline.ts';
import type { AnalysisProvider } from '../src/engine/providers/types.ts';
import { getRuntimeConfig } from '../src/engine/runtime.config.ts';

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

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
  } catch {
    // Never leak stack traces, internal error details, keys, or prompts
    return {
      status: 500,
      payload: {
        error: 'Unable to check right now. Please pause, do not rush, and verify using a trusted family member or official number.',
        errorCode: 'INTERNAL_SAFE_ERROR',
      },
    };
  }
}

export async function handleAnalyzeHttp(
  req: {
    method?: string;
    body?: unknown;
    rawByteLength?: number;
  },
  opts?: { provider?: AnalysisProvider; skipSleep?: boolean },
): Promise<{
  status: number;
  headers: Record<string, string>;
  payload?: Record<string, unknown>;
}> {
  if (req.method === 'OPTIONS') {
    return { status: 204, headers: CORS_HEADERS };
  }
  if (req.method !== 'POST') {
    return {
      status: 405,
      headers: CORS_HEADERS,
      payload: {
        error: 'Method not allowed. Send a POST request with JSON.',
        errorCode: 'METHOD_NOT_ALLOWED',
      },
    };
  }

  const config = getRuntimeConfig();
  if (typeof req.rawByteLength === 'number' && req.rawByteLength > config.maxServerBodyBytes) {
    return {
      status: 413,
      headers: CORS_HEADERS,
      payload: {
        error: 'File or message is too large to upload at once. Please try a shorter clip under 2.5 MB or paste the message text.',
        errorCode: 'PAYLOAD_TOO_LARGE',
      },
    };
  }

  let parsedBody: unknown = req.body ?? {};
  if (typeof parsedBody === 'string') {
    if (Buffer.byteLength(parsedBody, 'utf8') > config.maxServerBodyBytes) {
      return {
        status: 413,
        headers: CORS_HEADERS,
        payload: {
          error: 'File or message is too large to upload at once. Please try a shorter clip under 2.5 MB or paste the message text.',
          errorCode: 'PAYLOAD_TOO_LARGE',
        },
      };
    }
    try {
      parsedBody = parsedBody.trim() ? JSON.parse(parsedBody) : {};
    } catch {
      return {
        status: 400,
        headers: CORS_HEADERS,
        payload: {
          error: 'Could not read what you sent. Please paste the message or attach a supported photo, audio, or video.',
          errorCode: 'INVALID_JSON',
        },
      };
    }
  } else if (parsedBody && typeof parsedBody === 'object' && typeof req.rawByteLength !== 'number') {
    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(parsedBody), 'utf8');
      if (approxBytes > config.maxServerBodyBytes) {
        return {
          status: 413,
          headers: CORS_HEADERS,
          payload: {
            error: 'File or message is too large to upload at once. Please try a shorter clip under 2.5 MB or paste the message text.',
            errorCode: 'PAYLOAD_TOO_LARGE',
          },
        };
      }
    } catch {
      return {
        status: 400,
        headers: CORS_HEADERS,
        payload: {
          error: 'Could not read what you sent. Please paste the message or attach a supported photo, audio, or video.',
          errorCode: 'INVALID_JSON',
        },
      };
    }
  }

  const result = await handleAnalyzeRequest(parsedBody, opts);
  return {
    status: result.status,
    headers: CORS_HEADERS,
    payload: result.payload,
  };
}

export default async function handler(
  req: { method?: string; body?: unknown },
  res: {
    status: (code: number) => { json: (data: unknown) => void; end?: () => void };
    setHeader?: (name: string, value: string) => void;
  },
) {
  const out = await handleAnalyzeHttp(req);
  if (res.setHeader) {
    for (const [k, v] of Object.entries(out.headers)) {
      res.setHeader(k, v);
    }
  }
  if (out.status === 204) {
    const s = res.status(204);
    if (s.end) s.end();
    else s.json({});
    return;
  }
  res.status(out.status).json(out.payload);
}
