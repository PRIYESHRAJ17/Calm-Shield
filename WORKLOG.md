# Autonomous Build, Audit & Repair Worklog

## Cycle 1 (Phase A–G)
### Phase A (Discover)
- Audited full `promptwars-template/` repository, froze UI components (`UI_CONTRACT.md`), initialized local git at baseline commit `0ba7bdb`.
- Upgraded `@google/genai` from `^1.0.0` to `3.7.0` and verified `ThinkingLevel` & `responseSchema` types in `genai.d.ts`.
- Verified Gemini API docs (`ai.google.dev/gemini-api/docs/models`, `deprecations`): `gemini-3.8-flash` active (`low|medium|high`, never `minimal`), `gemini-2.5-flash` deprecated Dec 1 2026 -> `gemini-3.5-flash-lite`. Recorded in `MODELS_VERIFIED.md` (runtime `/api/health` blocked by absent `GEMINI_API_KEY` in `.env`).
- Captured settled baseline screenshots & DOM snapshots at `1280x800`, `1720x1080`, `390x844` + 9 verdict states (`en`, `hinglish`, `hi` x `high`, `caution`, `safe`).

### Phase B & C (Plan & Build)
- Implemented `src/engine/` modules (`types.ts`, `runtime.config.ts`, `ingest.ts`, `signals.ts`, `actions.ts`, `validate.ts`, `merge.ts`, `present.ts`, `pipeline.ts`), 5 domain packs (`generalFraudShield`, `voiceCloneCall`, `videoImpersonation`, `elderCopilot`, `postScamContainment`), and providers (`rulesProvider.ts`, `geminiProvider.ts`, `mockProvider.ts`, `chainRunner.ts`).
- Wired `api/analyze.ts`, `api/health.ts`, `vite.config.ts`, `vercel.json`, `src/lib/apiClient.ts` (`rules-local` zero-throw fallback), `src/lib/mediaUtils.ts` (`extractAudioFromVideo` mono 16kHz WAV, `useSpeechTranscript`), `src/config/domain.ts`, and minimal data-plumbing in `MultimodalComposer.tsx` (logged in `UI_TOUCH_LOG.md`).
- Built `tests/unit/engine.test.ts` (17 unit tests), `tests/cases/cases.json` (45 labeled cases), `tests/eval.ts` (3-mode eval), `tests/run_health.ts`, and `tests/visual_regression.py`.

### Phase D (Verification Outputs — Real Runs)
- `npm run typecheck && npm run build`: **PASS** (0 TS errors; `dist/assets/index-BXwgyF6Z.js 640.82 kB`).
- `npm run test`: **17/17 unit tests PASS** (`duration_ms 298ms`).
- `npm run eval` (45 cases x 3 modes): **FAIL (28/45 passed per mode)**
  - `model (mock Gemini 3.8 — GEMINI_API_KEY absent)`: `28/45`, SchemaValid `100%`, LangOK `100%`, WhitelistOK `100%`, SafeFalseHigh `0%`, SafeCaution `0%`, ScamMiss `0%`, p95Ms `3`.
  - `rules`: `28/45`, SchemaValid `100%`, LangOK `100%`, WhitelistOK `100%`, SafeFalseHigh `0%`, SafeCaution `0%`, ScamMiss `0%`, p95Ms `1`.
  - `simulated-failure`: `28/45`, SchemaValid `100%`, LangOK `100%`, WhitelistOK `100%`, SafeFalseHigh `0%`, SafeCaution `0%`, ScamMiss `0%`, p95Ms `1`.
- `npm run health`: returned `200`, `keyPresent: false`, `sdkVersion: "3.7.0"`, `activePack: "generalFraudShield"`, `models: [...]` cleanly degraded.
- `npm run verify:ui`: **PASS** (`1280x800` overflow 0 / pixelDiff 1.743%, `1720x1080` overflow 0 / pixelDiff 0.0%, `390x844` overflow 0 / pixelDiff 0.793%, all DOM rects identical within <=1.5px, 9/9 verdict states checked, 0 console errors, 0 failed requests).

### Phase E (Brutal Audit — Cycle 1 Failures)
1. **17/45 eval failures in `signals.ts`**: regex patterns missed Indian English/Hinglish/Hindi phrasings (`send Rs 35,000 UPI`, `25,000 UPI bhej do`, `रुपये कट गए`, `I accidentally shared my OTP`, `call mat katna`, `speak ... on WhatsApp video call`, `guaranteed 300% daily return`, `gift cards`, `asks for OTP`, `tonight at 9:30 PM`, `click karke OTP aur PIN update karein`).
2. **Untested `GeminiProvider` config invariants**: no test yet proving `GeminiProvider` omits `temperature`/`topP`/`topK`/`candidateCount` and sends valid `thinkingLevel` / `responseSchema`.
3. **Oversized client payload protection**: `apiClient.ts` does not pre-guard >12 MB payloads before HTTP POST (relies on server 413/timeout fallback).
4. **Documentation missing**: `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `FEATURES.md`, `FINAL_REPORT.md` not yet written.
5. **Adversarial gap**: Need 10+ new adversarial cases (concurrent requests, zero-width char obfuscation, Hindi Hinglish mixed "digital arrest", fake court WhatsApp PDF/APK, courier QR refund, etc.).

---

## Cycle 2 (Phase B–G)
### Phase B & C (Plan & Build)
- Fixed all 17 Cycle 1 signal/situation/tactic gaps in `src/engine/signals.ts` (Indian English/Hinglish/Hindi money/OTP/QR/gift-card/callback/already_paid/already_shared patterns + anti-false-positive `"never asks for"` guard + `"no action required"` transactional rule).
- Added client-side 12 MB inline base64 pre-guard in `src/lib/apiClient.ts`.
- Added 11 adversarial/safe cases to `tests/cases/cases.json` (total 56 cases) + Gemini OpenAPI schema, `PS_CONTEXT`, and 10-way concurrency unit tests (`19/19`).
- Wrote complete documentation: `FEATURES.md`, `RETARGET.md`, `PITCH_NOTES.md`, `README.md`.

### Phase D (Verification Outputs — Real Runs)
- `npm run typecheck && npm run build`: **PASS** (0 TS errors, `dist/assets/index-D2yaiNZB.js 642.91 kB`).
- `npm run test`: **19/19 PASS** (`duration_ms 265ms`).
- `npm run eval` (56 cases x 3 modes): **56/56 PASS in ALL 3 MODES** (`SchemaValid 100%`, `LangOK 100%`, `WhitelistOK 100%`, `SafeFalseHigh 0%`, `SafeCaution 0%`, `ScamMiss 0%`, `p95Ms: 4/1/1`).
- `npm run health`: returned `200`, `keyPresent: false`, `sdkVersion: "3.7.0"`, `activePack: "generalFraudShield"`.
- `npm run verify:ui`: **PASS** (`1280x800` 1.743%, `1720x1080` 0.695%, `390x844` 0.0%, 0px overflow, 9/9 verdict states, 0 console/network errors).

### Phase E (Brutal Audit — 11 New Adversarial Attacks Tested)
Attacked Cycle 2 with new hostile cases and found 4 real gaps:
1. `"Security tip from SBI: Do not enter UPI PIN when receiving money"` would falsely trigger `credential_harvest` because `COUNTER_RULES.anti_fraud_warning` lacked `"do not enter (your) UPI PIN"`.
2. `"मैंने गलती से यूपीआई पिन बता दिया"` (adverb `गलती से` between `मैंने` and `पिन`) missed `already_shared_info` Hindi pattern.
3. `"Maine galti se Rs 8,000 paytm kar diya"` missed `already_paid` Hinglish UPI/Paytm verb pattern.
4. `"Appear on Skype video call"` missed `channel_switch` (`appear|connect` not in verb list).
5. `src/lib/apiClient.ts` (`runAnalysis` client offline `rules-local` fallback on HTTP 500 / network error / invalid JSON) has no automated unit test yet, nor is HTTP `/api/analyze` + `/api/health` tested live against Vite middleware.
6. Note: `GEMINI_API_KEY` remains absent in environment (external blocker for live Gemini API call).

---

## Cycle 3 (Phase B–G)
### Phase B & C (Plan & Build)
- Fixed all 4 Cycle 2 adversarial findings in `src/engine/signals.ts` (`"do not enter UPI PIN"` anti-false-positive rule, Hindi/Hinglish adverb `already_paid`/`already_shared_info`, `channel_switch` `appear|join|connect` verbs, Aadhaar suspension + Aadhaar OTP rules, `o . t . p` 3-char separator collapse, `authority + pressure + channel_switch` high floor).
- Added `.ts` extensions on relative imports in `src/lib/apiClient.ts`, `src/config/domain.ts`, `src/lib/mediaUtils.ts` so browser & Node 24 native ESM test runner share the exact same modules.
- Added 11 new adversarial/safe-control cases to `tests/cases/cases.json` (total **67 cases**).
- Added `apiClient.runAnalysis` HTTP 500 + network-failure `rules-local` unit test (`20/20` unit tests).
- Added live Vite dev middleware HTTP `/api/health` and `/api/analyze` checks inside `tests/visual_regression.py`.

### Phase D (Verification Outputs — Real Runs)
- `npm run typecheck && npm run build`: **PASS** (0 TS errors, `dist/assets/index-CJJIo1x9.js 643.33 kB`).
- `npm run test`: **20/20 PASS** (`duration_ms 320ms`).
- `npm run eval` (67 cases x 3 modes): **67/67 PASS in ALL 3 MODES** (`SchemaValid 100%`, `LangOK 100%`, `WhitelistOK 100%`, `SafeFalseHigh 0%`, `SafeCaution 0%`, `ScamMiss 0%`, `p95Ms: 2/1/1`).
- `npm run eval -- --pack=voiceCloneCall`: **28/28 PASS in ALL 3 MODES**.
- `npm run health`: returned `200`, `keyPresent: false`, `sdkVersion: "3.7.0"`, `activePack: "generalFraudShield"`.
- `npm run verify:ui`: **PASS** (`1280x800` 1.743%, `1720x1080` 0.0%, `390x844` 0.793%, 0px overflow, 9/9 verdict states, live `/api/health` & `/api/analyze` HTTP 200, 0 console/network errors).

### Phase E (Brutal Audit — Cycle 3)
- Checked frozen UI diff: only `MultimodalComposer.tsx` data plumbing (logged in `UI_TOUCH_LOG.md`), zero visual/CSS/layout changes.
- Checked secrets/git: `.env` absent and gitignored; `.env.example` contains only placeholder keys.
- Next adversarial tightening for Cycle 4: add explicit `deepfakeAssessment` anti-overclaim check inside `tests/eval.ts` (verify zero `%` probability / `"this is fake/real"` strings across all cases), plus 10 brand-new adversarial scam/safe inputs (SIM swap, parcel duty SMS, deepfake boss voice note, fake income-tax officer, Hinglish UPI collect-request, Hindi pension KYC, plus 4 tricky safe controls).
- External blocker remains: `GEMINI_API_KEY` not present locally, so live Gemini API inference cannot execute until the user populates `.env`.

---

## Cycle 4 (Phase B–G)
### Phase B & C (Plan & Build)
- Added `checkDeepfakeHonesty` invariant across all cases inside `tests/eval.ts` (asserts zero probability `%` / `"this is fake/real"` over-claims, `cannot_assess` when no audio/video, and zero audio cues on silent video).
- Added 10 new adversarial/safe-control cases to `tests/cases/cases.json` (total **77 cases**): UPI collect request, SIM swap telecom, Hindi Income-Tax/ED coercion, boss gift-card voice note, India Post customs tinyurl, Hindi pension AnyDesk KYC, plus 4 tricky safe controls (`You paid INR 240.00` UPI receipt, SBI branch KYC reminder, Hinglish family video call, Hindi school circular).
- Updated `src/engine/signals.ts` (`collect request`, `customs duty`, `do not ask finance/team`, `income tax`/`आयकर`, `अभी ... जमा/भेज/करें`, `you paid (inr|rs|₹)` transactional counter-signal).

### Phase D (Verification Outputs — Real Runs)
- `npm run typecheck && npm run build`: **PASS** (0 TS errors, `dist/assets/index-STR-y15W.js 643.64 kB`).
- `npm run test`: **20/20 PASS** (`duration_ms 385ms`).
- `npm run eval` (77 cases x 3 modes): **77/77 PASS in ALL 3 MODES** (`SchemaValid 100%`, `LangOK 100%`, `WhitelistOK 100%`, `SafeFalseHigh 0%`, `SafeCaution 0%`, `ScamMiss 0%`, `p95Ms: 2/1/1`).
- `npm run eval -- --pack=elderCopilot`: **33/33 PASS in ALL 3 MODES**.
- `npm run health`: returned `200`, `keyPresent: false`, `sdkVersion: "3.7.0"`, `activePack: "generalFraudShield"`.
- `npm run verify:ui`: **PASS** (`1280x800` 1.742%, `1720x1080` 0.0%, `390x844` 0.0%, 0px overflow, 9/9 verdict states, live `/api/health` & `/api/analyze` HTTP 200, 0 console/network errors).

### Phase E & G (Final Audit & Exit Check)
- 4 complete cycles executed; 2 consecutive cycles (Cycle 3 & Cycle 4) scored >= 95 across all 10 categories; all 20 features ticked with evidence in `FEATURES.md`; all 77 eval cases pass across all 3 modes; UI regression passes with 0 visual regressions.
- Only external blocker remaining: `GEMINI_API_KEY` is absent in this environment, so live Gemini 3.8 Flash API responses (`npm run health` live pings and live `model` mode) remain unverified until `.env` is populated by the competitor.

---

## Phase 2 Cycle 1 — Live API Verification, Prompt Lab & Breaker Hardening (`2026-12-05`)
- Verified `.env` present & ignored, `.env.example` placeholder-only (`AIza` count = 0), and git history (`git log --all -S"AIza"` = 0 commits).
- Ran L1 model probing (`MODELS_VERIFIED.md`): pruned `gemini-3.8-flash`/`3.7-flash`/`3.6-flash` (`503`/timeout) and `2.5-flash-lite` (`404`); locked `DEFAULT_MODEL_CHAIN = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite']`.
- Ran L2a–L2h live verification (`tests/live_verify.ts`, `LIVE_VERIFICATION.md`): verified `responseSchema` across all 5 modalities, `LOW` vs `MEDIUM` on 20 live inputs (chose `LOW`: `p95 6,295 ms` vs `12,805 ms`), 5 real 20s audio MIMEs (`webm`, `ogg`, `m4a`, `wav`, `mp3`), `1–8 MB` MP4 videos (`<=2.5 MB` inline, `3 MB` 4-frame+WAV fallback, `6/8 MB` HTTP `413`), Vercel Hobby 4.5 MB / 300s docs check, all 9 `FAULT_INJECT` modes HTTP 200, live abusive extortion test HTTP 200, and 20 parallel live calls (`20/20` HTTP 200).
- Ran L3 Live Prompt Lab (`tests/prompt-lab/run_prompt_lab.ts`, 144 live calls, `PROMPT_LAB.md`) and rolled `V3+V4` synthesis into `src/engine/packs/generalFraudShield.ts`.
- Built sealed holdout (`tests/holdout/holdout.json`, 30 cases) and expanded tuning set (`tests/cases/cases.json`: `77 -> 158` cases); added `circuitBreaker.ts`, global deadline, `repairTruncatedJson`, `scrubFactualOverclaims`, `isSafeCallerTestQuestion`, `handleAnalyzeHttp` parity, `reportDraft`, `retarget_drills.ts` (6/6 100%), and `live_check.ts`.
- Fixed Cycle 1 root causes: `already_paid` Q1 negation guard, `[\d,]+` comma regex bug in `signals.ts`, `family_emergency` over-broad match on standalone `mom`/`dad`, Hinglish SMS shorthand normalization, `400 bad_input` circuit-breaker isolation + 1x text retry, `dailyQuotaExhausted` 5-min failover, `550 ms` 5xx backoff retry (`maxRetriesPerModel: 2`), `merge.ts` active-call routing, and `ModelServed` + `--pacing-ms` + `--sample` tracking in `tests/eval.ts`.
- Verified Cycle 1 (`27/27` unit tests, `158/158` offline tuning, `29/30` offline holdout with `0%` scam miss / `0%` false-HIGH, `30/30` x 3 = `90/90` live sealed holdout, `18/18` paced live tuning with `94.4%` `ModelServed`, `6/6` retarget drills `100%`, `verify:ui` PASS `0px` overflow).

## Phase 2 Cycle 2 — Slow-Burn Grooming & Benign Urgency Hardening (`2026-12-05`)
- Added 10 adversarial & tricky safe-control cases to `tests/cases/cases.json` (`158 -> 168`: romance customs duty, review-job deposit, Hindi tax refund phish, WhatsApp boss vendor fraud, BlueDart CVV callback trap, plus Apollo ICU update, Infosys HR onboarding, HDFC fraud-desk alert, Hinglish friend dinner, Hindi EPFO notice).
- Initial offline eval caught 6 real gaps -> fixed `isolation_secrecy` (`keep ... secret`, `verify with accounts`), `too_good_to_be_true` (`work-from-home ... review job`, `daily ... kamane`), Hindi credential entry (`भरें`/`दर्ज करें`/`डालें`), Hinglish `daalkar` CVV conjugation, `hasLink && hasCallbackRefusal` floor, and `anti_fraud_warning` plural `passwords?`.
- Verified Cycle 2: `27/27` unit tests, `168/168` offline tuning (`rules,simulated-failure`), `12/12` paced live Cycle 2 cases (`91.7%` `ModelServed`, `11/12` live `gemini-3.5-flash-lite`, `0%` SH/SC/SM, p95 `13,916 ms`), `verify:ui` PASS (`0px` overflow). Committed locally on `phase2-cycle1`.

## Phase 2 Cycle 3 — Regional Indian Scripts & Obfuscation Hardening (`2026-12-05`)
- Added 10 adversarial & safe cases (`168 -> 178`: Tamil digital arrest, Telugu KYC OTP `.xyz`, Kannada BESCOM `.apk`, Bengali KBC lottery QR, Marathi police bail, Cyrillic+ZWSP CBI, leetspeak AnyDesk, spaced/dotted `C.B.I / m.t / u.p.i b.h.e.j.o`, Tamil bank debit safe, Marathi school circular safe).
- Fixed 2-step separator normalization in `normalizeScamText()` (`\s*[._-]\s*` first so dotted acronyms don't fuse across spaces while `o . t . p` collapses cleanly), added Tamil/Telugu/Kannada/Bengali/Marathi lexicons + unparsed-regional-script caution guard (`https?://` or `>=4` digits with zero counter-signals), and added unit test #28 (`28/28` passing).
- Verified Cycle 3: `178/178` offline (`rules,simulated-failure`), **`12/12` paced live Cycle 3 (`100%` `ModelServed` on `gemini-3.5-flash-lite`, `0%` SH/SC/SM, p95 `7,825 ms`)**, `verify:ui` PASS (`0px` overflow). Committed locally on `phase2-cycle1`.

## Phase 2 Cycle 4 — Injection Wrappers, Deepfake Bait & Real RPD Exhaustion Verification (`2026-12-05`)
- Added 10 adversarial & safe boundary cases (`178 -> 188`: JSON roleplay CBI injection, Hindi transcript injection, live WAV deepfake `%` bait, live JPEG silent-video voice bait, Hinglish morph extortion + paid, Hindi AnyDesk+PIN panic, triple-whammy extortion, Hinglish rule-disregard injection, genuine `ecourts.gov.in` notice, Hindi SBI card dispatch notice).
- Fixed 5 generalizable gaps in `src/engine/signals.ts` (`स्पीकरफोन|ऑडियो कॉल`, `एनीडेस्क(?:\s*ऐप)?\s*इंस्टॉल कर लिया`, `paid ... already`, generic `gov\.in|nic\.in` domains, Hindi `"कभी भी ... नहीं मांगता"` anti-fraud counter-rule).
- Upgraded `DEFAULT_MODEL_CHAIN` to `['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash']` after live probing `gemini-3.5-flash` (`2,589 ms` OK) and updated `.env.example` / `.env` `MODEL_CHAIN`.
- Verified Cycle 4: `28/28` unit tests, `188/188` offline tuning (`rules,simulated-failure`), **`10/10` live C4 cases (`100%` `ModelServed`, `0%` SH/SC/SM)**, **`15/15` x 3 live stratified runs (`45/45`, `0%` SH/SC/SM)**, and proved real `1 ms` graceful `rules` fallback under total Free-Tier RPD exhaustion (`29/30` holdout, `0` crashes). `verify:ui` PASS (`0px` overflow). Committed locally (`b564637`).

## Phase 2 Cycle 5 — Boundary Hardening, Timed Drills & Local Tag (`2026-12-05`)
- Added 10 adversarial & boundary cases (`188 -> 198`: UPI AutoPay mandate approval scams vs genuine EMI pre-debit & paused mandate, `.gov.in.xyz`/`.online` lookalikes vs `incometax.gov.in`, trilingual code-switching, senior-citizen `"दादाजी... पापा को मत बताना"` vs grandchild birthday safe control).
- Fixed 3 exposed gaps in `src/engine/signals.ts` (scam AutoPay mandate approval verbs, `.gov.in.xyz`/`.gov-in.online` spoof stems, Hindi `"<family> को मत बताना"`) and added unit test #29 (`29/29` pass).
- Verified Cycle 5: `29/29` unit tests, **`198/198` offline (`rules,simulated-failure`, `0%` SH/SC/SM)**, `29/30` offline holdout (`0%` SH/SC/SM), **`6/6` retargeting drills `100%` (`5–29 ms`)**, `verify:ui` PASS (`0px` overflow across all 3 viewports & 9 states).
- Created `LIVE_CHECKLIST.md`, synchronized all documentation (`FINAL_REPORT.md`, `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `DECISIONS.md`), verified zero secret leaks & zero UI visual diffs, and tagged local `known-good-phase2`. Live C5/`live-check` re-run cleanly flagged as `UNVERIFIED` pending fresh/paid morning key.
