# Verified Gemini Models & SDK Status (Live API Probed)

Verified against the live Google AI Studio / Gemini API (`@google/genai` **3.7.0**) on **2026-12-05** via `ai.models.list()` + 3-round live latency probes (`thinkingLevel: LOW` for Gemini 3.x, `12s` timeout per probe).

## Available Models Returned by `ai.models.list()`
`gemini-2.5-flash`, `gemini-2.5-flash-image`, `gemini-2.5-flash-lite`, `gemini-2.5-pro`, `gemini-3-pro-image`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite`, `gemini-3.1-flash-lite-image`, `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-4-argon`, `gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-embedding-001`, `gemini-embedding-2`, `gemini-nano-banana-2.1`, `gemini-omni-flash-preview`.

---

## Live 3-Round Ping Probe Results (2026-12-05, `thinkingLevel: LOW`)

| Model ID | Chain Role | Round 1 | Round 2 | Round 3 | Decision |
|---|---|---:|---:|---:|---|
| `gemini-3.1-flash-lite` | **Primary** | **OK (1184 ms)** | **OK (1240 ms)** | **OK (1834 ms)** | **KEPT (Primary)** — 3/3 OK, ~1.4 s avg latency |
| `gemini-3.5-flash-lite` | **Backup 1** | **OK (8505 ms)** | **OK (9084 ms)** | **OK (7810 ms)** | **KEPT (Backup)** — 3/3 OK, ~8.5 s avg latency |
| `gemini-3.6-flash` | Pruned candidate | FAIL (>12s abort) | FAIL (>12s abort) | FAIL (>12s abort) | **PRUNED** — 1/4 earlier (`6067 ms`), 3/3 timeout under load |
| `gemini-3.7-flash` | Pruned candidate | FAIL 503 (`1627 ms`) | FAIL 503 (`8726 ms`) | FAIL (>12s abort) | **PRUNED** — 503 high demand / timeout |
| `gemini-3.8-flash` | Pruned candidate | FAIL (>12s abort) | FAIL (>12s abort) | FAIL 503 (`2292 ms`) | **PRUNED** — 503 UNAVAILABLE (`currently experiencing high demand`) & timeouts |
| `gemini-2.5-flash-lite` | Excluded | — | — | — | **EXCLUDED (`404`)** — `"no longer available to new users"` |
| `gemini-2.5-flash` | Excluded | — | — | — | **EXCLUDED (Deprecated)** — excluded in `parseModelChain()` |

---

## Final Hardened Model Chain & Live Quota Findings
- `DEFAULT_MODEL_CHAIN` = `['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite']`
- SDK: `@google/genai` **3.7.0**
- Parameter rules enforced in `src/engine/providers/geminiProvider.ts`:
  - **Omitted completely** for Gemini 3.x: `temperature`, `topP`, `topK`, `candidateCount`.
  - **Thinking control:** `thinkingConfig: { thinkingLevel: LOW | MEDIUM | HIGH }` (`MINIMAL` is clamped to `LOW` in `normalizeThinkingLevel()`).
  - **Fallback order:** `gemini-3.1-flash-lite` (fast ~1.4 s) -> `gemini-3.5-flash-lite` (~3.4–8.5 s) -> deterministic `rulesProvider` (HTTP 200 guaranteed).
- **Live Free-Tier Quota Discovery (`2026-12-05`):**
  - `gemini-3.1-flash-lite` Free Tier **RPD = 500 requests/day** (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`). During heavy Phase 2 live L2/L3/holdout benchmarking (~500 requests), this daily cap was reached (`retryDelay: 40793s`).
  - `gemini-3.5-flash-lite` remained **active and healthy** (`~2.4–4.3 s`), subject to Free Tier **15 RPM**.
  - **Engine Hardening Applied:** Added `dailyQuotaExhausted` detection in `geminiProvider.ts` + 5-minute circuit-open failover in `circuitBreaker.ts` so once primary hits daily RPD, traffic routes directly to `gemini-3.5-flash-lite` in `0 ms` overhead without hammering `429`. Hackathon morning checklist (`LIVE_CHECKLIST.md`) advises swapping in a fresh/paid `GEMINI_API_KEY` if `3.1` primary speed is desired before the daily reset.
