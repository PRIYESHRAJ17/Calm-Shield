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
