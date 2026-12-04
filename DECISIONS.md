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

## DEC-004: Model Fallback Chain & Gemini 3.x API Parameters
- **Decision:** Default primary model is `gemini-3.8-flash` with `thinkingConfig: { thinkingLevel: 'LOW' }` (configurable via `THINKING_LEVEL` / `MODEL_CHAIN` env vars), NEVER sending `temperature`, `topP`, `topK`, or `candidateCount` to Gemini 3.x models, and NEVER sending `thinkingLevel: 'MINIMAL'` to `gemini-3.8-flash`.
- **Rationale:** Verified against official `ai.google.dev/gemini-api/docs/models` and `ai.google.dev/gemini-api/docs/deprecations` (Dec 2026): `gemini-2.5-flash` is deprecated and auto-routed to `gemini-3.5-flash-lite`; `gemini-3.8-flash` only supports `low | medium | high`. Fallback candidates verified via `/api/health` when `GEMINI_API_KEY` is present (`gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-2.5-flash-lite`), and `gemini-2.5-flash-lite` uses `thinkingBudget` rather than `thinkingLevel` if reached.

## DEC-005: Hard-Coded Indian Official Channels & Conservative Legal/Timeframe Claims
- **Decision:** All helpline numbers (`1930`, `112`) and official portals (`https://cybercrime.gov.in`, `https://sancharsaathi.gov.in/sfc/` for Chakshu) live exclusively in `src/engine/actions.ts` with a strict URL/phone whitelist scrubber in `src/engine/validate.ts`. Any model-generated phone number or URL not in the whitelist is scrubbed. Timeframes avoid unverified hard claims ("report immediately / as soon as possible", RBI's 3-working-day zero/limited-liability reporting rule for unauthorized third-party electronic banking frauds, never promising guaranteed refunds).
- **Rationale:** Section 2 & Section 5 trust-and-safety requirement; prevents hallucinated scam helplines or false legal guarantees.

## DEC-006: Inline Media Cap (12 MB) & Video-with-Audio Dual Path
- **Decision:** Client enforces a 12 MB total inline payload cap (well under Gemini's ~20 MB inline request ceiling including base64 overhead and prompt). For video uploads under ~8.5 MB raw (~11.3 MB base64), send the inline video part directly so Gemini hears the audio track AND sees the video. For larger videos (or if audio extraction is needed), extract up to 4 keyframes + extract mono 16 kHz WAV audio client-side via `AudioContext.decodeAudioData` (and mark audio missing if extraction fails).
- **Rationale:** Section 2 & Section 7. Ensures video audio is analyzed without exceeding inline limits or crashing the browser.
