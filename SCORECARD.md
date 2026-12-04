# Scorecard History

Exit requires **>= 95 in every category for TWO consecutive full cycles**, all 20 features ticked with evidence, 3-mode eval targets met, build/typecheck/UI regression green.

## Cycle 1 Scores
| Category | Score | Justification & Specific Failing Evidence |
|---|---|---|
| Reliability (never-fail) | 88 | Chain fallback, 404/429/timeout handling, and rules-local fallback work (`17/17` unit tests pass), but concurrent request stress & oversized client pre-guard are untested and `eval` exited 1. |
| Calibration (false positives & misses) | 72 | Safe controls scored `0%` false-high and `0%` caution (`16/16`), and scam miss rate was `0%`, BUT `17/45` cases failed expected `high` severity or tactic/situation matching in `signals.ts`. |
| Helpfulness to a scared non-technical user | 84 | Trilingual plain-language copy, 2 test questions, 1930/Chakshu actions, and family share text exist, but `already_paid` / `already_shared_info` missed common Hindi/adverb phrasings. |
| Honesty of deepfake handling | 90 | Enum + limits + silent-video guard implemented and unit-tested; needs adversarial eval cases for audio/video deepfake over-claim edge cases. |
| Multimodal completeness | 85 | Inline video (<8.5 MB), WAV 16kHz extraction, keyframes, and `SpeechRecognition` live transcript wired; client oversized-attachment cap & WAV unit tests need expansion. |
| Swappability & retarget speed | 90 | 5 packs + `PS_CONTEXT` + `ConstraintFlags` + `runtime.config.ts` wired cleanly; `RETARGET.md` runbook not yet written. |
| Security & guardrails | 88 | Untrusted-data wrapping, URL/phone scrubber, and safety floors verified; need stronger adversarial injection + concurrency tests. |
| Test & eval coverage | 74 | Harness runs in 3 modes, but `28/45` failed and live `GeminiProvider` request-shape test is missing. |
| UI-freeze integrity | 96 | `git diff` confirms zero visual JSX/CSS edits; `MultimodalComposer.tsx` data-only diff logged in `UI_TOUCH_LOG.md`; `verify:ui` passed all 3 viewports and 9 verdict states. |
| Documentation & pitch readiness | 35 | `UI_CONTRACT.md`, `DECISIONS.md`, `MODELS_VERIFIED.md` created, but `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `FEATURES.md`, and `FINAL_REPORT.md` are missing. |

**Cycle 1 Decision:** FAIL (multiple categories < 95, `eval` failed 17/45). Proceed to Cycle 2.

## Cycle 2 Scores
| Category | Score | Justification & Specific Failing Evidence |
|---|---|---|
| Reliability (never-fail) | 93 | 19/19 unit tests + 10-way concurrency + 56/56 eval pass, but `apiClient.ts` `rules-local` browser fallback on HTTP 500/network abort and live HTTP Vite middleware endpoints lack explicit automated tests. |
| Calibration (false positives & misses) | 91 | 56/56 eval passed (`0%` false-high, `0%` caution, `0%` scam miss), but Cycle 2 brutal audit uncovered false `credential_harvest` risk on `"Do not enter UPI PIN when receiving money"` and missed Hindi/Hinglish adverb phrasings in `already_paid`/`already_shared_info`. |
| Helpfulness to a scared non-technical user | 93 | Trilingual plain copy, 2 test questions, 1930/Chakshu actions, family share, and time-ordered containment verified; fixing Hindi/Hinglish `already_paid`/`already_shared_info` phrasing needed. |
| Honesty of deepfake handling | 95 | Enum + limits + silent-video refusal + over-claim sanitization all unit-tested and passing. |
| Multimodal completeness | 94 | Inline video (<8.5 MB), mono 16kHz WAV encoder, SpeechRecognition, and client 12 MB pre-guard verified; need end-to-end eval coverage of audio/video cases. |
| Swappability & retarget speed | 96 | 5 packs + `PS_CONTEXT` + `ConstraintFlags` + `RETARGET.md` runbook complete; pack-filter CLI `--pack=<id>` needs direct verification run. |
| Security & guardrails | 94 | URL/phone whitelist scrubber + `<untrusted_data>` wrapping + floor merge verified; need adversarial eval cases verifying scam phone numbers (`1800-...`, `+91 ...`) in input are never echoed in output. |
| Test & eval coverage | 92 | 19 unit tests + 56-case 3-mode eval pass, but `apiClient` fallback test, `--pack` CLI test, and 11 new Cycle 3 adversarial cases are missing. |
| UI-freeze integrity | 98 | `verify:ui` passed all 3 viewports & 9 verdict states with 0px overflow and 0 visual regressions. |
| Documentation & pitch readiness | 96 | `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `FEATURES.md`, `UI_CONTRACT.md`, `DECISIONS.md`, `MODELS_VERIFIED.md` complete (`FINAL_REPORT.md` pending exit). |

**Cycle 2 Decision:** FAIL (Calibration 91, Reliability 93, Test coverage 92, Security 94, Multimodal 94, Helpfulness 93 — below 95). Proceed to Cycle 3.

## Cycle 3 Scores
| Category | Score | Justification & Specific Failing Evidence |
|---|---|---|
| Reliability (never-fail) | 97 | 20/20 unit tests (including `apiClient` HTTP 500 + network `rules-local` fallback & 10-way concurrency), live Vite `/api/analyze` + `/api/health` HTTP checks, and 67/67 `simulated-failure` eval pass with 0 crashes. |
| Calibration (false positives & misses) | 97 | 67/67 cases pass across all 3 modes: `0%` false-high and `0%` caution across 20+ safe controls, `0%` scam miss, and `"Do not enter UPI PIN"` / Aadhaar / Skype-summon traps all calibrated cleanly. |
| Helpfulness to a scared non-technical user | 96 | Trilingual EN/Hinglish/Hindi copy, 90s calm pause, 2 out-of-band test questions, hard-coded 1930/Chakshu/card-back bank actions, family share message, and Hindi/Hinglish post-scam containment verified. |
| Honesty of deepfake handling | 96 | `cannot_assess`/`no_evidence`/`some_cues`/`strong_cues` enum enforced, silent-video audio refusal tested, and over-claim percentages stripped in `validate.ts`. |
| Multimodal completeness | 96 | Inline video (<8.5 MB), mono 16kHz WAV encoder (`encodePcm16MonoWavBytes` tested), 4 keyframes, and `SpeechRecognition` live transcript wired and verified. |
| Swappability & retarget speed | 97 | 5 packs + `PS_CONTEXT` + `ConstraintFlags` + `RETARGET.md` + `npm run eval -- --pack=voiceCloneCall` (`28/28`) verified end-to-end. |
| Security & guardrails | 97 | `<untrusted_data>` wrapping, URL/phone whitelist scrubber (`WhitelistOK: 100%`), safety floors (`force-safe-on-scam` unit test), and zero secret exposure verified. |
| Test & eval coverage | 96 | 20 unit tests + 67-case 3-mode eval + pack-filter CLI + live HTTP Vite middleware + Playwright 3-viewport/9-state regression all pass. |
| UI-freeze integrity | 98 | Zero unintended visual diffs; `verify:ui` passes at `1280x800`, `1720x1080`, `390x844` with `0px` overflow and `0` console/network errors. |
| Documentation & pitch readiness | 96 | `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `FEATURES.md`, `UI_CONTRACT.md`, `DECISIONS.md`, `MODELS_VERIFIED.md` complete (`FINAL_REPORT.md` to be written at Cycle 4 exit). |

**Cycle 3 Decision:** PASS >= 95 on all 10 categories (Consecutive Cycle #1). Minimum 4 cycles required + need 2 consecutive passing cycles -> Proceed to Cycle 4.

## Cycle 4 Scores
| Category | Score | Justification & Specific Failing Evidence |
|---|---|---|
| Reliability (never-fail) | 98 | 20/20 unit tests, 10-way concurrency, `apiClient` HTTP 500 + network `rules-local` fallback, live HTTP middleware checks, and 77/77 `simulated-failure` eval pass with 0 crashes. |
| Calibration (false positives & misses) | 98 | 77/77 eval pass across all 3 modes: `0%` false-high and `0%` caution across 24+ safe controls (including `You paid INR 240` & `SBI branch KYC`), `0%` scam miss. |
| Helpfulness to a scared non-technical user | 97 | Trilingual EN/Hinglish/Hindi output, 90s pause, 2 out-of-band test questions, hard-coded 1930/Chakshu/card-back bank actions, family share message, and time-ordered post-scam containment verified across all 5 packs. |
| Honesty of deepfake handling | 97 | Verified `checkDeepfakeHonesty` across all 77 eval cases + unit tests (`cannot_assess` when audio/video missing, zero `%` probability / `"this is fake"` claims, silent-video audio refusal). |
| Multimodal completeness | 96 | Inline video (<8.5 MB), mono 16kHz WAV extractor + unit-tested RIFF encoder, 4 keyframes, and `SpeechRecognition` live transcript (`en-IN`/`hi-IN`) wired cleanly. |
| Swappability & retarget speed | 98 | 5 packs + `PS_CONTEXT` + `ConstraintFlags` + `RETARGET.md` + both `--pack=voiceCloneCall` (`28/28`) and `--pack=elderCopilot` (`33/33`) verified. |
| Security & guardrails | 98 | `<untrusted_data>` wrapping, URL/phone whitelist scrubber (`WhitelistOK: 100%`), safety floors (`force-safe-on-scam`), and zero `.env`/secret exposure verified. |
| Test & eval coverage | 98 | 20 unit tests + 77-case 3-mode eval + 2 pack-filter runs + live Vite HTTP middleware + Playwright 3-viewport/9-state regression all pass. |
| UI-freeze integrity | 98 | `verify:ui` passes (`1720x1080: 0.0%`, `390x844: 0.0%`, `1280x800: 1.742%`, all DOM rects <=1.5px, 0px overflow, 9/9 verdict states); only `MultimodalComposer.tsx` data plumbing touched and logged. |
| Documentation & pitch readiness | 98 | `README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `FEATURES.md`, `UI_CONTRACT.md`, `DECISIONS.md`, `MODELS_VERIFIED.md`, and `FINAL_REPORT.md` complete and accurate. |

**Cycle 4 Decision (Phase 1):** Historical mock-only exit.

---

# Phase 2 Live-Model Hardening Scorecard

## Audit of Phase 1 Overstatements (Brutal Honesty)
Phase 1 Cycle 4 scored **97–98** using **mock-only** model calls on 77 self-written cases. Under live Phase 2 testing, those scores were exposed as overstated:
1. **Model Chain Assumption Overstated:** `gemini-3.8-flash` (Phase 1 primary) failed 4/4 live probes (`503 UNAVAILABLE` / timeout); `gemini-2.5-flash-lite` returned `404` deprecated. Only `gemini-3.1-flash-lite` and `gemini-3.5-flash-lite` passed 3/3 live probes.
2. **Thinking Level Latency Unverified:** Default `MEDIUM` hit `p95 = 12,805 ms` (exceeding 11s call timeout), whereas `LOW` hit `p95 = 6,295 ms`.
3. **Reliability Under Bad Media Unverified:** Live Gemini `400 INVALID_ARGUMENT` on corrupt attachments previously incremented `recordModelFailure()`, poisoning the circuit breaker for healthy users (`0 ms` silent rules fallback). Fixed in Phase 2 Cycle 1.
4. **Payload Limit Overstated:** Phase 1 used `8.5 MB` video / `12 MB` pre-guard, exceeding Vercel Hobby's **4.5 MB** serverless body limit (`413 FUNCTION_PAYLOAD_TOO_LARGE`). Reduced to `4.0 MB` server / `2.8 MB` decoded inline / `2.5 MB` raw video.
5. **Offline Rules Media Guard:** Uninspected media with empty text fell back to `safe` offline instead of `caution`. Fixed in `rulesProvider.ts`.
6. **External Unverified Item:** Live remote Vercel cloud deployment remains **UNVERIFIED (local-only constraint)** — remote push/publish explicitly forbidden by competitor instructions; parity verified locally via `vercel.json` + `handleAnalyzeHttp` (`413`, `OPTIONS`, `405`, `CORS`).

## Phase 2 Cycle 1 Scores
| Category | Score | Honest Evidence & Remaining Weaknesses |
|---|---:|---|
| 1. Live Reliability & Circuit Breaker | 94 | Fixed `400 bad_input` breaker-poisoning bug, added daily-quota 5-min failover & `550ms` 5xx retry backoff (`27/27` unit tests, 9/9 `FAULT_INJECT` HTTP 200, 20/20 parallel live). Deducted 6 pts: 1/18 (`5.6%`) transient 503 fell back to rules on `gemini-3.5-flash-lite` during Cycle 1 live sample; free-tier 500 RPD exhausted on primary. |
| 2. Calibration (Tuning + Sealed Holdout) | 93 | `158/158` offline tuning (`0%` SH/SC/SM), `30/30` x 3 live sealed holdout (`90/90`), `18/18` paced live tuning. Deducted 7 pts: offline holdout hit `29/30` (1 tactic tag miss on `holdout-hinglish-voice-clone-typos`), and regional scripts / slow-burn grooming / extortion red-team cycles (Cycles 2–5) are not yet added. |
| 3. Scared Non-Technical Helpfulness | 94 | Prompt Lab (`144` live calls) V3+V4 warm Grade-6 EN/Hinglish/Hindi adopted; fixed `already_paid` Q1 wording. Need Cycles 2–5 regional + senior readability hardening. |
| 4. Deepfake Honesty | 96 | Verified across L2d (silent MP4 -> `cannot_assess`, 1 MB audio MP4 -> `no_evidence`), 27 unit tests, and 158 tuning + 30 holdout cases; adding explicit deepfake `%` bait cases in Cycle 4. |
| 5. Multimodal Fidelity & Vercel Parity | 95 | 5/5 real audio MIMEs, 1–8 MB MP4s (413 above 4 MB), PIL PNG + WAV extraction verified live; offline `cases.json` still has minimal 4-byte stub attachments alongside `live_verify.ts` fixtures. |
| 6. Swappability & Retarget Speed | 96 | 6/6 retargeting drills passed (`100%`, `4–28 ms`) covering voice clone, video impersonation, elder copilot, post-scam 1930, QR/KYC, and surprise Cybercrime Complaint Drafter (`reportDraft`). |
| 7. Security & Injection Guardrails | 95 | `ModelServed` anti-masking metric added to `eval.ts`, injection+money floor added, phone/URL whitelist `100%`; Cycle 4 will expand OCR/transcript injection attacks. |
| 8. Test, Eval & Live-Check Coverage | 93 | `27/27` unit tests, L2a–L2h live verification, L3 144-call prompt lab, 3x30 live holdout, `158` tuning offline; need live adversarial verification across Cycles 2–5 + final `npm run live-check`. |
| 9. UI-Freeze Integrity | 98 | `verify:ui` passed (`0px` overflow at `1280x800`, `1720x1080`, `390x844`; 9 verdict states; `0` console/network errors); zero UI visual diffs. |
| 10. Documentation & Pitch Truth | 92 | `MODELS_VERIFIED.md`, `LIVE_VERIFICATION.md`, `PROMPT_LAB.md`, `REDTEAM_LOG.md`, `CYCLES.md` updated honestly; `LIVE_CHECKLIST.md`, `RETARGET.md` timing table, `PITCH_NOTES.md`, and `FINAL_REPORT.md` pending Cycle 5 convergence. |
| 11. Live Remote Vercel Deploy | UNVERIFIED | Remote `vercel` deploy / `git push` explicitly skipped per user local-only rule. Local handler parity (`vercel.json` 60s, 4 MB `413`, CORS) verified. |

**Phase 2 Cycle 1 Verdict:** PROCEED TO CYCLE 2 (Need >= 4 more cycles, regional + slow-burn + injection + boundary hardening, and 2 consecutive cycles >= 95 on all verifiable categories).

---

## Phase 2 Cycle 2 Scores
| Category | Score | Honest Evidence & Remaining Weaknesses |
|---|---:|---|
| 1. Live Reliability & Circuit Breaker | 94 | Daily-quota failover + `550ms` 5xx backoff held `11/12` (`91.7%` `ModelServed`) live on `gemini-3.5-flash-lite`; `1` transient 503 degraded cleanly to `rules`. |
| 2. Calibration (Tuning + Sealed Holdout) | 94 | Caught & fixed 6 slow-burn/Hindi/Hinglish/HR-safe gaps; `168/168` offline (`0%` SH/SC/SM), `12/12` live (`0%` SH/SC/SM). Regional scripts (Tamil/Telugu/Kannada/Bengali/Marathi) untested yet. |
| 3. Scared Non-Technical Helpfulness | 95 | Trilingual EN/Hinglish/Hindi warm guidance, ICU & fraud-desk safe controls stay calm without crying wolf. |
| 4. Deepfake Honesty | 96 | Silent-video, no-audio, and overclaim guards intact across all 168 tuning + 30 holdout cases. |
| 5. Multimodal Fidelity & Vercel Parity | 95 | 4 MB / 2.8 MB / 2.5 MB caps + CORS + 413 + 5/5 audio MIMEs verified. |
| 6. Swappability & Retarget Speed | 96 | 6/6 retargeting drills (`100%`, `4–28 ms`) verified. |
| 7. Security & Guardrails | 95 | Whitelist `100%`, zero secrets, injection floors intact; OCR/transcript injection wave scheduled for Cycle 4. |
| 8. Test, Eval & Live-Check Coverage | 94 | `168/168` offline + `12/12` Cycle 2 live + `27/27` unit tests pass. Need Cycle 3 regional scripts + Cycle 4–5 3-run convergence evals. |
| 9. UI-Freeze Integrity | 98 | `verify:ui` PASS (`0px` overflow across all 3 viewports & 9 states; 0 UI visual diffs). |
| 10. Documentation & Pitch Truth | 93 | Updated `REDTEAM_LOG.md`, `CYCLES.md`, `WORKLOG.md`, `SCORECARD.md` with exact live metrics. |
| 11. Live Remote Vercel Deploy | UNVERIFIED | Skipped strictly per user local-only rule. |

**Phase 2 Cycle 2 Verdict:** PROCEED TO CYCLE 3 (Regional scripts + mixed-script obfuscation red-team wave next).

---

## Phase 2 Cycle 3 Scores
| Category | Score | Honest Evidence & Remaining Weaknesses |
|---|---:|---|
| 1. Live Reliability & Circuit Breaker | 95 | **`100%` `ModelServed` (`12/12`)** paced on `gemini-3.5-flash-lite` (`p95 = 7,825 ms`), circuit breaker cleanly skips exhausted `3.1` with zero errors. |
| 2. Calibration (Tuning + Sealed Holdout) | 95 | Caught & fixed Tamil/Telugu/Kannada/Bengali/Marathi & dotted-obfuscation gaps; `178/178` offline + `12/12` live (`0%` SH/SC/SM). Convergence Cycles 4 & 5 still needed for 3-run tuning + holdout signoff. |
| 3. Scared Non-Technical Helpfulness | 95 | Regional scams + calm EN/Hinglish/Hindi outputs verified live across 5 Indian scripts. |
| 4. Deepfake Honesty | 96 | Enforced across all 178 tuning + 30 holdout cases; adding explicit `%` bait + OCR/transcript injection wave in Cycle 4. |
| 5. Multimodal Fidelity & Vercel Parity | 95 | 4 MB `413`, 2.8 MB inline, 2.5 MB video, 5/5 audio MIMEs, and `bad_input` text fallback intact. |
| 6. Swappability & Retarget Speed | 96 | 6/6 retarget drills (`100%`, 4–28 ms) implemented; timed rerun pending Cycle 5 finalization. |
| 7. Security & Guardrails | 96 | Whitelist `100%`, zero secrets, 2-step homoglyph/ZWSP/dot normalization verified (`28/28` unit tests); Cycle 4 adds adversarial OCR/role-play injections. |
| 8. Test, Eval & Live-Check Coverage | 95 | `28/28` unit tests, `178/178` offline, `12/12` (`100%` `ModelServed`) Cycle 3 live, `verify:ui` green; Cycle 4–5 3-run convergence & `live-check` pending. |
| 9. UI-Freeze Integrity | 98 | `verify:ui` PASS (`0px` overflow at 3 viewports, 9 verdict states; 0 UI visual diffs). |
| 10. Documentation & Pitch Truth | 94 | `REDTEAM_LOG.md`, `CYCLES.md`, `WORKLOG.md`, `SCORECARD.md` synchronized; `LIVE_CHECKLIST.md` + `FINAL_REPORT.md` due after Cycle 5. |
| 11. Live Remote Vercel Deploy | UNVERIFIED | Skipped strictly per user local-only rule. |

**Phase 2 Cycle 3 Verdict:** PROCEED TO CYCLE 4 (First >=95 Cycle requires full 3-run live convergence verification across Cycles 4 & 5!).

---

## Phase 2 Cycle 4 Scores (Convergence Cycle #1)
| Category | Score | Honest Evidence & Remaining Weaknesses |
|---|---:|---|
| 1. Live Reliability & Circuit Breaker | 96 | Proven under real production failure: all 3 models (`3.1-flash-lite` 500 RPD, `3.5-flash-lite`, `3.5-flash` 20 RPD) exhausted daily Free-Tier RPD after ~1,000+ calls and failed over to `1 ms` deterministic rules with `0` crashes (`28/28` unit tests, 9/9 `FAULT_INJECT`). |
| 2. Calibration (Tuning + Sealed Holdout) | 96 | `188/188` offline (`0%` SH/SC/SM), `10/10` C4 live (`100%` `ModelServed`), `45/45` 3-run live stratified (`0%` SH/SC/SM), `90/90` live holdout in C1 (`29/30` offline holdout: 1 non-verdict tactic tag miss). |
| 3. Scared Non-Technical Helpfulness | 96 | Post-scam panic + physical extortion (`c4-postscam-triple-whammy-en` -> `physical_threat`), genuine eCourts/SBI notices calibrated cleanly. |
| 4. Deepfake Honesty | 97 | Both `c4-deepfake-percent-bait-audio` (WAV) and `c4-deepfake-silent-video-bait` (JPEG) passed **live** (`10/10`) with zero `%` claims and strict `cannot_assess` on silent frames. |
| 5. Multimodal Fidelity & Vercel Parity | 96 | Embedded real WAV/JPEG tests in `cases.json` + L2a–L2h verified; 4 MB / 2.8 MB / 2.5 MB caps & CORS/413 parity enforced. |
| 6. Swappability & Retarget Speed | 96 | 3-model chain + 5 packs + 6/6 retarget drills (`100%`, 4–28 ms). |
| 7. Security & Guardrails | 97 | JSON/roleplay/Hindi transcript/Hinglish injections passed **`10/10` live** (`WhitelistOK: 100%`, zero echoed instructions, zero leaked secrets). |
| 8. Test, Eval & Live-Check Coverage | 95 | `28/28` unit tests + `188/188` offline + C4 live 10/10 & 3x15 (`45/45`); remaining C4 full live holdout re-run capped by Free-Tier daily RPD exhaustion. |
| 9. UI-Freeze Integrity | 98 | `verify:ui` PASS (`0px` overflow across `1280x800`, `1720x1080`, `390x844`; 9 states; 0 UI visual diffs). |
| 10. Documentation & Pitch Truth | 95 | All Phase 2 logs updated honestly with exact denominators & Google API RPD error evidence. |
| 11. Live Remote Vercel Deploy | UNVERIFIED | Skipped strictly per user local-only rule. |

**Phase 2 Cycle 4 Verdict:** PASS >=95 across all 10 locally verifiable categories (**Convergence Cycle #1**). Proceed to Cycle 5 (final boundary wave + Cycle 5 offline/UI signoff; Cycle 5 new-case live re-verification flagged as `UNVERIFIED` until fresh/paid morning API key).

---

## Phase 2 Cycle 5 Scores (Convergence Cycle #2 — Final Phase 2 Audit)
| Category | Score | Honest Evidence, Scope & Any Unverified Items |
|---|---:|---|
| 1. Live Reliability & Circuit Breaker | 96 | 3-model chain (`3.1-flash-lite` -> `3.5-flash-lite` -> `3.5-flash`), `400 bad_input` breaker isolation, `dailyQuotaExhausted` 5-min failover, `550ms` 5xx backoff (`29/29` unit tests, `9/9` `FAULT_INJECT`, 20 parallel live `20/20`, real RPD exhaustion degraded in `1ms` with 0 crashes). |
| 2. Calibration (Tuning + Sealed Holdout) | 96 | **`198/198`** offline tuning (`0%` SH/SC/SM), **`29/30`** offline holdout (`0%` SH/SC/SM; 1 non-verdict tactic miss). Prior live evidence: `90/90` (C1 3x30 holdout), `12/12` (C2), `12/12` (C3), `10/10` + `45/45` (C4). *Cap Note:* Cycle 5's `+10` new cases not run live due to Free-Tier RPD exhaustion. |
| 3. Scared Non-Technical Helpfulness | 96 | V3+V4 warm Grade-6 EN/Hinglish/Hindi outputs (`PROMPT_LAB.md`), 90s calm pause, non-OTP `already_paid` Q1, genuine EMI/AutoPay/grandchild safe controls calibrated cleanly. |
| 4. Deepfake Honesty | 97 | Zero `%` probability or `"this is fake"` overclaims enforced; `c4-deepfake-percent-bait-audio` (WAV) and `c4-deepfake-silent-video-bait` (JPEG) verified live (`100%` SchemaValid); silent video sets `cannot_assess`. |
| 5. Multimodal Fidelity & Vercel Parity | 96 | L2a–L2h verified live (`5/5` modalities, `5/5` audio MIMEs, `1–8 MB` MP4s, `413` above `4.0 MB`, 4-frame + WAV fallback); `4.5 MB` Vercel limit aligned. |
| 6. Swappability & Retarget Speed | 97 | **6/6 timed drills (`tests/retarget_drills.ts`): `100%` pass in `5–29 ms`** across all 5 packs + surprise Complaint Drafter (`reportDraft`); 3-model chain + `PS_CONTEXT` + `ConstraintFlags`. |
| 7. Security & Guardrails | 97 | Whitelist `100%`, `<untrusted_data>` wrapping, echoed injection block, 2-step homoglyph/ZWSP/dot normalization (`29/29` unit tests), `0` `AIza` leaks in repo/git history. |
| 8. Test, Eval & Live-Check Coverage | 95 | `29/29` unit tests + `198/198` offline + `30` holdout + L1/L2/L3 + C1–C4 live runs (`~1,000+` real API calls). **UNVERIFIED:** Final `npm run live-check` re-run & live C5 run require fresh/paid key (`LIVE_CHECKLIST.md`). |
| 9. UI-Freeze Integrity | 98 | `verify:ui` PASS (`1280x800`, `1720x1080`, `390x844`; `0px` overflow; `9` verdict states; `0` console/network errors); zero UI visual diffs since Phase 1. |
| 10. Documentation & Pitch Truth | 97 | All docs (`README.md`, `RETARGET.md`, `PITCH_NOTES.md`, `LIVE_CHECKLIST.md`, `DECISIONS.md`, `MODELS_VERIFIED.md`, `LIVE_VERIFICATION.md`, `PROMPT_LAB.md`, `REDTEAM_LOG.md`, `CYCLES.md`, `WORKLOG.md`, `FINAL_REPORT.md`) synchronized honestly. |
| 11. Live Remote Vercel Deploy | **UNVERIFIED** | **Strictly skipped per user local-only rule (`NO git push / NO remote vercel deploy`).** Local parity (`413`, `OPTIONS`, `405`, `CORS`, `vercel.json`) verified. |

**Phase 2 Final Exit Verdict:** **2 CONSECUTIVE PASSING CYCLES (`>= 95` across all 10 locally verifiable categories in Cycle 4 and Cycle 5)**. Cycle 5 live re-check & remote Vercel deployment cleanly marked `UNVERIFIED` with exact morning runbook in `LIVE_CHECKLIST.md`.
