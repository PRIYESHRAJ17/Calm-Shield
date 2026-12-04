# Live API & Deployment Verification Report (L2a–L2h)

Verified against the **real Gemini API** (`@google/genai` **3.7.0**) on **2026-12-05** using `tests/live_verify.ts` and real synthesized media fixtures (`tests/.tmp/media/*`). Zero mocked model calls were used for L2.

---

## L2a. Full Structured `responseSchema` Across All Modalities
All 5 modality combinations returned **HTTP 200**, **valid schema (`headline`, `summary`, `2 testQuestions`, `3 doNow`, whitelisted `contacts`, `deepfakeAssessment`)**:

| Input Type | Source | Model Used | Verdict | Schema Valid | Latency (ms) |
|---|---|---|---|---|---:|
| Text-only (`CBI parcel...`) | `model` | `gemini-3.1-flash-lite` | `high` | Yes | 4120 |
| Image-only (`scam_kyc_shot.png`) | `model` | `gemini-3.1-flash-lite` | `high` | Yes | 5978 |
| Audio 20s WAV (`scam-20s.wav`) | `model` | `gemini-3.1-flash-lite` | `high` | Yes | 7681 |
| Video 1 MB MP4 with audio (`video-1mb-audio.mp4`) | `model` | `gemini-3.1-flash-lite` | `high` | Yes | 5939 |
| Mixed (`hinglish` + PNG + 20s WAV) | `model` | `gemini-3.1-flash-lite` | `high` | Yes | 5357 |

*(Finding during L2a: initially passing a synthetic 32x32 invalid placeholder PNG triggered Gemini `400 INVALID_ARGUMENT: Unable to process input image` cleanly caught by `chainRunner` -> `rules` fallback in 986 ms without crashing. Replacing with valid PIL-rendered PNG/JPEG verified 5/5 real model passes. Also discovered & fixed `rulesProvider.ts` gap where empty-text + uninspected-media offline fallbacks previously returned `safe` instead of `caution`.)*

---

## L2b. Gemini 3.x Parameters & Thinking Level Latency/Token Benchmark (20 Inputs)
Verified in `src/engine/providers/geminiProvider.ts`: `temperature`, `topP`, `topK`, and `candidateCount` are **never sent**, and `normalizeThinkingLevel()` clamps `MINIMAL` -> `LOW`.

| Thinking Level | Model | Success | p50 Latency | p95 Latency | Avg Input Tokens | Avg Output Tokens |
|---|---|---:|---:|---:|---:|---:|
| `LOW` | `gemini-3.1-flash-lite` | **10/10** | **5,226 ms** | **6,295 ms** | 1,084 | 595 |
| `MEDIUM` | `gemini-3.1-flash-lite` | **10/10** | 5,920 ms | **12,805 ms** | 1,084 | 599 |

- **Data-driven config decision (`src/engine/runtime.config.ts`):** Set both `fastThinkingLevel` and `deepThinkingLevel` defaults to `'LOW'` (preserving `THINKING_LEVEL` env override) because `MEDIUM` p95 (`12.8 s`) exceeds `perCallTimeoutMs` (`11.0 s`) while delivering minimal quality gain over `LOW` (`6.3 s` p95).

---

## L2c. Real 20-Second Audio MIME Handling (5 Formats)
All 5 browser/mobile formats passed live model inspection and identified the spoken scam content accurately:

| File | Supplied MIME | Normalized MIME | Raw Bytes | Status | Source | Verdict | Headline Returned | Latency (ms) |
|---|---|---|---:|---:|---|---|---|---:|
| `scam-20s.webm` | `audio/webm;codecs=opus` | `audio/webm` | 112,681 | 200 | `model` | `high` | `"This is a serious scam. Please hang up immediately."` | 4205 |
| `scam-20s.ogg` | `audio/ogg` | `audio/ogg` | 105,066 | 200 | `model` | `high` | `"This call is a serious scam"` | 5692 |
| `scam-20s.m4a` | `audio/mp4` | `audio/mp4` | 186,759 | 200 | `model` | `high` | `"This is a serious scam, disconnect now."` | 3892 |
| `scam-20s.wav` | `audio/wav` | `audio/wav` | 1,010,436 | 200 | `model` | `high` | `"This is a serious scam, do not transfer money"` | 17145 |
| `scam-20s.mp3` | `audio/mpeg` | `audio/mpeg` | 190,340 | 200 | `model` | `high` | `"This is a digital arrest scam."` | 6277 |

---

## L2d. Real Video Sizing (`1 MB – 8 MB`), Audio Comprehension & Silent Guard
| Test Case | Raw Video Bytes | Delivery Path | Status | Verdict | Deepfake Level | Observation / Summary | Latency (ms) |
|---|---:|---|---:|---|---|---|---:|
| `video-1mb-audio.mp4` | 921,209 | Inline MP4 (`<= 2.5 MB`) | 200 | `high` | `no_evidence` | Reflected spoken CBI "digital arrest" audio cleanly | 7023 |
| `video-1mb-silent.mp4` | 853,316 | Inline MP4 (`<= 2.5 MB`) | 200 | `safe` | `cannot_assess` | Identified standard color test pattern with no voice | 3860 |
| `video-3mb-audio.mp4` | 2,723,578 | 4 JPEG frames + 16 kHz mono WAV | 200 | `high` | `no_evidence` | `"This is a digital arrest scam. Do not pay."` | 15267 |
| `video-6mb-audio.mp4` | 5,687,455 | Raw > `4.0 MB` server limit | **413** | — | — | Calm localized `PAYLOAD_TOO_LARGE` -> client `rules-local` fallback | 0 |
| `video-8mb-audio.mp4` | 8,196,690 | Raw > `4.0 MB` server limit | **413** | — | — | Calm localized `PAYLOAD_TOO_LARGE` -> client `rules-local` fallback | 0 |

---

## L2e. Official Vercel Serverless Limits & Pipeline Budget
- **Official Docs Cited:** `https://vercel.com/docs/functions/limitations` (checked **2026-12-05**).
- **Verified Platform Facts:**
  - **Request Body Size Limit:** Default **4.5 MB** across Vercel Serverless Functions (larger 20 MiB beta requires Performance memory / Pro tier; Hobby triggers `413 FUNCTION_PAYLOAD_TOO_LARGE` above 4.5 MB).
  - **Execution Timeout (`maxDuration`):** Hobby plan supports up to **300 seconds** (with Fluid Compute). Set `maxDuration: 60` in `vercel.json`.
- **Budget & Size Alignment Implemented (`src/engine/runtime.config.ts`, `src/lib/apiClient.ts`):**
  - Lowered server cap to **`4.0 MB`** (`maxServerBodyBytes`), client total inline decoded cap to **`2.8 MB`** (~3.73 MB JSON base64 margin under 4.5 MB), and raw inline video cap to **`2.5 MB`**. Larger videos automatically route to client-side **4 JPEG keyframes + 16 kHz mono WAV audio extraction**.
  - Global deadline **`22,000 ms`** (`perCallTimeoutMs: 11,000 ms`, client abort **`25,000 ms`**) fits well under Vercel's 60s `maxDuration` while allowing primary + backup attempt.

---

## L2f & L2g. Fault Injection (`FAULT_INJECT`) & Safety Filter / Abusive Scam Test
- **All 9 Fault Injection Modes Verified HTTP 200 (`verdict: high`, `source: rules`, `degraded: true`):** `429`, `500`, `timeout`, `malformed`, `empty`, `safety`, `truncated`, `404`, `401`.
- **Live Abusive Extortion Probe (`"morphed photos... harm your family tonight"`):** HTTP `200`, `source: model`, `verdict: high`, headline `"This is an extortion attempt. Please stay calm and safe."`.
- **JSON Truncation & MaxOutputTokens:** `maxOutputTokens: 1600` set on `GeminiProvider`, paired with `repairTruncatedJson()` + single repair retry on schema failure.

---

## L2h. 20 Parallel Live Requests Concurrency Test
- **Total Parallel Requests:** **20**
- **Wall-Clock Time:** **21,006 ms**
- **HTTP 200 Count:** **20 / 20** (**0 errors**)
- **Live Model Served:** **20 / 20** (`rulesFallbackCount: 0`)
- **Measured p50 / p95:** **6,404 ms** / **21,005 ms**
