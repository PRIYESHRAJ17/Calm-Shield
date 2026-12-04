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

**Cycle 4 Decision:** EXIT CONDITION MET (4 cycles completed; 2 consecutive cycles >= 95 across all 10 categories; 20/20 features ticked; 77/77 eval targets met across all 3 modes; UI regression green; live Gemini API test honestly flagged as pending `GEMINI_API_KEY`).
