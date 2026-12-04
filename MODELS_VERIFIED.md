# Verified Gemini Models & SDK Status

## SDK Version
- Installed `@google/genai`: **3.7.0** (upgraded from `^1.0.0` in `package.json`).
- Confirmed TypeScript definitions in `node_modules/@google/genai/dist/genai.d.ts`:
  - `config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW | ThinkingLevel.MEDIUM | ThinkingLevel.HIGH }`
  - `config.responseMimeType = 'application/json'`
  - `config.responseSchema` (OpenAPI 3.0 `Schema` via `Type`)

## Model Candidate Verification
| Model ID | Status | Evidence Source | Config Notes |
|---|---|---|---|
| `gemini-3.8-flash` | Primary (Docs verified; **Runtime live call pending GEMINI_API_KEY**) | Official docs (`ai.google.dev/gemini-api/docs/models`) + User brief | Use `thinkingLevel: LOW` (fast) or `MEDIUM` / `HIGH`. NEVER send `MINIMAL` (errors). NEVER send `temperature`, `topP`, `topK`, `candidateCount`. |
| `gemini-3.6-flash` | Fallback Candidate 1 (Docs verified; **Runtime live call pending GEMINI_API_KEY**) | Official docs (`ai.google.dev/gemini-api/docs/models`) | Gemini 3.x family; `thinkingLevel: LOW` supported; omit sampling params (`temperature`, `topP`, `topK`, `candidateCount`). |
| `gemini-3.5-flash-lite` | Fallback Candidate 2 (Official replacement for deprecated `gemini-2.5-flash`; **Runtime live call pending GEMINI_API_KEY**) | Official deprecations docs (`ai.google.dev/gemini-api/docs/deprecations`, effective Dec 1, 2026) | Replaces `gemini-2.5-flash`; omit sampling params. |
| `gemini-2.5-flash-lite` | Fallback Candidate 3 (Docs verified active; **Runtime live call pending GEMINI_API_KEY**) | Official deprecations docs (`ai.google.dev/gemini-api/docs/deprecations`) | 2.5 series: uses `thinkingBudget: 0` rather than `thinkingLevel`. |
| `gemini-2.5-flash` | **EXCLUDED / DEPRECATED** | Official deprecations docs (deprecated/auto-routed Dec 1, 2026) | Do NOT use. |

## `/api/health` Runtime Verification
- `GEMINI_API_KEY` present in environment: **false** (external blocker: key is user-supplied locally in `.env` and in Vercel settings).
- `/api/health` endpoint has been wired to ping every candidate in `MODEL_CHAIN` with a minimal request when `GEMINI_API_KEY` is provided and return per-model `{ model, ok, latencyMs, error }`, `keyPresent` (boolean only), `sdkVersion`, and `activePack`.
- When `GEMINI_API_KEY` is supplied tomorrow at 10:00 AM, run `npm run health` to verify live model reachability and prune any non-responding fallback ID if needed.
