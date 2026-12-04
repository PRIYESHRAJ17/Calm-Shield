# Engineering Decisions Log

## DEC-001: Visual Regression Runner Without Heavy Node Dependencies
- **Decision:** Use the system's existing Python 3.13 + Playwright + Chromium (`ms-playwright/chromium-1243`) for headless visual regression and DOM/console/overflow checks, invoked via `npm run verify:ui` (and part of `npm run verify`).
- **Rationale:** Section 15 forbids unnecessary heavy dependencies in `package.json`. Python Playwright + Chromium 1243 is already installed locally, runs fast at `1280x800`, `1720x1080`, and `390x844`, and avoids bloating `node_modules` or Vercel builds.
- **Reversibility:** Self-contained script in `tests/visual_regression.py`.

## DEC-002: Git Repository Initialization in `promptwars-template/`
- **Decision:** Initialize a local git repository in `promptwars-template/` with `.env` / `.env.local` / `dist` / `node_modules` ignored, commit the untouched baseline first, and make small atomic commits per build batch.
- **Rationale:** Required by Section 11 (tag known-good commits for 1-command rollback) and Section 13 (small commits). `.env` is verified ignored before any `git add`.

## DEC-003: Shared Isomorphic Engine (`src/engine/`)
- **Decision:** Build the Fraud Shield core engine in pure TypeScript under `src/engine/` with zero Node-only or browser-only imports in the core modules (`types.ts`, `signals.ts`, `actions.ts`, `validate.ts`, `merge.ts`, `present.ts`, `packs/*`, `providers/rulesProvider.ts`, `providers/mockProvider.ts`), while `geminiProvider.ts` and `api/analyze.ts` run server-side and `apiClient.ts` imports the exact same `signals`, `rulesProvider`, `validate`, `merge`, `actions`, and `present` for zero-throw client offline fallback (`source: 'rules-local'`).
- **Rationale:** Guarantees identical rule/signal/action/calibration behavior across `/api/analyze`, `npm run eval`, and offline client fallback without code duplication.

## DEC-004: Live-Verified 3-Model Fallback Chain & Gemini 3.x Parameters
- **Decision:** Updated `DEFAULT_MODEL_CHAIN` to `['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash']` with `thinkingConfig: { thinkingLevel: 'LOW' }` (configurable via `THINKING_LEVEL` / `MODEL_CHAIN` env vars), NEVER sending `temperature`, `topP`, `topK`, or `candidateCount` to Gemini 3.x models, and clamping `MINIMAL` -> `LOW`.
- **Rationale:** Live probes against the actual Gemini API (`MODELS_VERIFIED.md`, `LIVE_VERIFICATION.md`) proved Phase 1 candidate `gemini-3.8-flash` returned `503 UNAVAILABLE` / timeout, `gemini-3.7-flash` and `3.6-flash` timed out/`503` at 11s budget, and `gemini-2.5-flash`/`2.5-flash-lite` returned `404` deprecated. Only `gemini-3.1-flash-lite` (`~1.4s`), `gemini-3.5-flash-lite` (`~3.4–8.5s`), and `gemini-3.5-flash` (`2.6s`, 20 Free-Tier RPD) responded fast within budget. Live 20-input benchmark (`L2b`) showed `LOW` (`p95 = 6,295 ms`) vs `MEDIUM` (`p95 = 12,805 ms` > `11s` timeout), locking `LOW` for both fast and deep paths.

## DEC-005: Hard-Coded Indian Official Channels & Conservative Legal/Timeframe Claims
- **Decision:** All helpline numbers (`1930`, `112`) and official portals (`https://cybercrime.gov.in`, `https://sancharsaathi.gov.in/sfc/` for Chakshu) live exclusively in `src/engine/actions.ts` with a strict URL/phone whitelist scrubber in `src/engine/validate.ts`. Any model-generated phone number or URL not in the whitelist is scrubbed. Timeframes avoid unverified hard claims ("report immediately / as soon as possible", RBI's 3-working-day zero/limited-liability reporting rule for unauthorized third-party electronic banking frauds, never promising guaranteed refunds).
- **Rationale:** Section 2 & Section 5 trust-and-safety requirement; prevents hallucinated scam helplines or false legal guarantees.

## DEC-006: Vercel Hobby 4.5 MB Payload Alignment (`4.0 MB` Server / `2.8 MB` Inline / `2.5 MB` Video)
- **Decision:** Lowered server HTTP body cap to **`4.0 MB`** (returning localized HTTP `413 PAYLOAD_TOO_LARGE`), client decoded inline total cap to **`2.8 MB`** (~3.73 MB JSON base64 margin), and raw inline video cap to **`2.5 MB`** — automatically extracting up to 4 JPEG keyframes + 16 kHz mono WAV audio client-side for larger videos (`3 MB`–`8 MB`).
- **Rationale:** Official Vercel Serverless Functions documentation (`https://vercel.com/docs/functions/limitations`, checked 2026-12-05) enforces a strict **4.5 MB** request body limit (`413 FUNCTION_PAYLOAD_TOO_LARGE`) on Hobby tier (`maxDuration` up to 300s; `vercel.json` configured to `60s`, global deadline `22s`). Live verification (`L2d`) confirmed `6 MB`/`8 MB` MP4 uploads cleanly trigger HTTP `413` + instant `rules-local` client fallback without crashing.

## DEC-007: Per-Model Circuit Breaker & `bad_input` / Daily-RPD Isolation
- **Decision:** Classify HTTP `400 INVALID_ARGUMENT` as `bad_input` (never incrementing circuit failures; 1x automatic text-only retry when text/transcript exists), detect `GenerateRequestsPerDay` 429 limits for immediate 5-minute circuit failover (`cooldownMs: 300_000`), and retry transient 5xx with `550 ms` jittered backoff (`maxRetriesPerModel: 2`).
- **Rationale:** Live red-team Cycle 1 uncovered that invalid attachment stubs (`400`) previously tripped circuit breakers for all healthy users, and daily-exhausted primary models wasted latency/quota on repeated retries.
