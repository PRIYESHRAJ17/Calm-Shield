import { GoogleGenAI } from '@google/genai';

interface IncomingAttachment {
  kind: 'image' | 'audio' | 'video' | 'text';
  name: string;
  mimeType: string;
  base64Data?: string;
  videoFrames?: string[];
  textSnippet?: string;
}

interface IncomingBody {
  text?: string;
  language?: 'en' | 'hinglish' | 'hi';
  systemPrompt?: string;
  attachments?: IncomingAttachment[];
}

export async function handleAnalyzeRequest(body: IncomingBody): Promise<{
  status: number;
  payload: Record<string, unknown>;
}> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 200,
      payload: { previewMode: true },
    };
  }

  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const startedAt = Date.now();
  const ai = new GoogleGenAI({ apiKey });

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  const textInput = (body.text || '').trim();
  if (textInput) {
    parts.push({ text: `USER INPUT TEXT:\n${textInput}` });
  }

  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  for (const att of attachments) {
    if (att.kind === 'text' && att.textSnippet) {
      parts.push({ text: `ATTACHED TEXT FILE (${att.name}):\n${att.textSnippet}` });
    } else if ((att.kind === 'image' || att.kind === 'audio') && att.base64Data) {
      parts.push({
        inlineData: {
          mimeType: att.mimeType || (att.kind === 'image' ? 'image/png' : 'audio/webm'),
          data: att.base64Data,
        },
      });
    } else if (att.kind === 'video' && Array.isArray(att.videoFrames)) {
      parts.push({ text: `VIDEO CLIP FRAMES (${att.name}, ${att.videoFrames.length} sampled frames):` });
      for (const frame of att.videoFrames.slice(0, 4)) {
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: frame,
          },
        });
      }
    }
  }

  if (parts.length === 0) {
    return {
      status: 400,
      payload: { error: 'No text or media attachment provided.' },
    };
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: body.systemPrompt || undefined,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const rawText = (response.text || '').trim();
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    return {
      status: 200,
      payload: {
        ...parsed,
        previewMode: false,
        modelUsed: model,
        latencyMs: Date.now() - startedAt,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini request failed';
    return {
      status: 502,
      payload: { error: `Gemini error (${model}): ${message}` },
    };
  }
}

export default async function handler(req: { method?: string; body?: IncomingBody }, res: {
  status: (code: number) => { json: (data: unknown) => void };
}) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  const result = await handleAnalyzeRequest(req.body || {});
  res.status(result.status).json(result.payload);
}
