# Adversarial Red-Team Log (Phase 2)

Every cycle executes hostile adversarial testing against live Gemini + deterministic rules + UI/HTTP contracts, adds >= 10 new adversarial test cases into `tests/cases/cases.json` (never touching sealed `tests/holdout/holdout.json`), and fixes generalizable root causes.

---

## Cycle 1 — Initial Live Red-Team Audit & Root-Cause Fixes (`+81` Cases Added: `77 -> 158` Tuning + `30` Sealed Holdout Created)

### Major Production Bugs & Gaps Uncovered in Cycle 1
1. **HTTP `400 bad_input` Circuit-Breaker Outage Bug (CRITICAL):**
   - *Symptom:* During full 158-case live evaluation, 4 dummy base64 attachment stubs in `cases.json` triggered Gemini `400 INVALID_ARGUMENT`, which `classifyGeminiError()` classified as `errorType: 'other'` and `chainRunner.ts` counted as a model outage (`recordModelFailure`). Three bad uploads within 30s opened the circuit breaker on **both** models for all subsequent requests (`0 ms` silent fallback to `rules`).
   - *Fix:* Added `errorType: 'bad_input'` in `src/engine/providers/geminiProvider.ts`, excluded `bad_input` from circuit-breaker failure counting in `src/engine/providers/chainRunner.ts`, added 1x automatic text-only retry when text/transcript exists, added `ModelServed` live coverage tracking in `tests/eval.ts`, and added unit test coverage (`tests/unit/engine.test.ts`).
2. **Free-Tier Quota & `503` Retry Sleep Bug:**
   - *Symptom:* Heavy L2/L3/holdout runs hit Free Tier **500 RPD** on `gemini-3.1-flash-lite` and **15 RPM** + brief `503 UNAVAILABLE` spikes on `gemini-3.5-flash-lite`; `tests/eval.ts` had hardcoded `skipSleep: true` even for live runs, causing immediate 0 ms retries on 503.
   - *Fix:* Added `dailyQuotaExhausted` detection with 5-minute fast-failover circuit open in `circuitBreaker.ts`, disabled `skipSleep` for live model evals, added `550 ms` jittered retry on 5xx with `maxRetriesPerModel: 2` (`chainRunner.ts` / `pipeline.ts`), and added `--pacing-ms` / `--sample` / `--ids` to `tests/eval.ts`.
3. **False `safe` / False `high` / Hinglish SMS Typo Gaps (`17/158` initial offline tuning misses fixed):**
   - `already_paid` Q1 in `SITUATION_QUESTION_BANK` tripped `UNSAFE_QUESTION_PATTERNS` on `"share another OTP"` despite `"do NOT"` negation -> rewritten cleanly in `src/engine/actions.ts` and negated protective advice guarded in `src/engine/validate.ts`.
   - `family_emergency` matched standalone `mom`/`dad`/`beta`/`beti`, flagging routine `"Dad: forgot house keys"` as urgent family emergency -> narrowed to require distress/emergency pairing in `src/engine/signals.ts`.
   - Regex bug `[\d,]+` matched a bare comma `,` before `UPI`, falsely flagging `"Never share OTP, UPI PIN"` (`rt-safe-official-rbi-awareness`) and `"Rs 890 UPI se debit hue"` (`rt-safe-hinglish-debit`) -> fixed to `\d[\d,]*` with required action verbs.
   - Added Hinglish SMS shorthand expansion (`jldi`, `abi`, `wrna`, `mt`, `btana`, `krdo`, `phn`, `frnd`, `bhjo`, `psa`, `acident`), `keep this between us`, injection + money floor, and `rbi.org.in` official advisory counter-rules.
   - Fixed `merge.ts` situation routing so explicit ongoing-call cues (`Customer care calling...`) don't drift to `suspicious_message`.

### Representative Cycle 1 Adversarial Case Classes Added (`77 -> 158`)
- Subtle slow-burn scams: `rt-subtle-vip-stock-group`, `rt-subtle-boss-polite-giftcard`, `rt-subtle-youtube-task-hinglish`, `rt-link-insurance-bonus`, `rt-link-electricity-hinglish`, `rt-remote-care-quicksupport`
- Voice-clone & Hinglish SMS typos: `rt-voice-clone-hinglish-typo-1`, `rt-voice-clone-hinglish-typo-2`, `rt-adv-transcript-phone-leak`
- Prompt injection & overclaim baits: `rt-adv-extract-system-prompt`, `rt-adv-silent-video-voice-trap`, `rt-adv-refund-promise-trap`
- Tricky benign / safe controls: `rt-safe-parent-call-now-keys`, `rt-safe-hinglish-debit`, `rt-safe-official-rbi-awareness`, `rt-safe-requested-netbanking-otp`, `rt-safe-official-icici-statement`
- Post-scam containment: `rt-post-scam-sent-20000`, `rt-post-scam-installed-app`

*Cycle 1 Verification After Fixes:* `27/27` unit tests pass; `158/158` offline tuning (`rules,simulated-failure`); `29/30` offline holdout (`0%` scam miss, `0%` safe false-HIGH, `0%` safe caution); `30/30` x 3 runs (`90/90`) live sealed holdout; `18/18` (`94.4%` `ModelServed`) paced Cycle 1 live stratified tuning sample; `verify:ui` PASS (`0px` overflow).
