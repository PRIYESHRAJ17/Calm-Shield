# Feature Checklist (All 20 Required Capabilities)

| # | Feature | Status | Implementation & Verification Evidence |
|---|---|---|---|
| 1 | Model fallback chain returning HTTP 200 with `source` label | Done | `src/engine/providers/chainRunner.ts`, `src/engine/runtime.config.ts`, `api/analyze.ts`; verified in `tests/unit/engine.test.ts` and `tests/eval.ts` (`model` / `backup-model` / `rules` / `rules-local`). |
| 2 | `/api/health` endpoint pinging models in chain | Done | `api/health.ts`, `vite.config.ts` (`/api/health`), `tests/run_health.ts`; reports `keyPresent` boolean, `sdkVersion` (`3.7.0`), `activePack`, per-model status/latency. |
| 3 | Strict schema validator with single repair retry | Done | `src/engine/validate.ts`, `src/engine/providers/chainRunner.ts`; unit test `repairs malformed JSON on first retry`. |
| 4 | Offline rules engine shared client & server | Done | `src/engine/providers/rulesProvider.ts` + `src/lib/apiClient.ts` (`rules-local` zero-throw fallback); `eval` `rules` mode `88/88`. |
| 5 | Input guardrails and friendly translated errors | Done | `src/engine/ingest.ts` (empty, invalid JSON, giant text truncation, unsupported MIME skip, 12 MB inline cap); tested in `tests/unit/engine.test.ts` and `tests/cases/cases.json`. |
| 6 | Weighted signals with combination rules | Done | `src/engine/signals.ts` (11 signal families + `digital_arrest`, NFKC/zero-width/homoglyph/spaced-letter/leetspeak normalization); verified across 88 cases. |
| 7 | Counter-signals & calibration guard for safe controls | Done | `src/engine/signals.ts` (`COUNTER_RULES`, `calibrationSafeOverride`) + `src/engine/merge.ts`; `0%` false-high and `0%` caution across all 28 safe controls. |
| 8 | Safety-floor merge (model `safe` cannot override hard triggers) | Done | `src/engine/merge.ts` (`maxVerdict`); unit test `never lets a model "safe" verdict override a hard scam floor`. |
| 9 | Tactic tagging in plain Grade-6 language | Done | `src/engine/signals.ts` (`plainReasons`), `src/engine/packs/*.ts`, `src/engine/present.ts`. |
| 10 | Hinglish & Devanagari Hindi detection + output | Done | `src/engine/signals.ts`, `src/engine/actions.ts`, `src/engine/providers/rulesProvider.ts`, `tests/eval.ts` (`LangOK: 100%`). |
| 11 | Video with audio (inline <8.5 MB raw; keyframes + 16 kHz mono WAV >8.5 MB) | Done | `src/lib/mediaUtils.ts` (`extractAudioFromVideo`, `encodePcm16MonoWavBytes`), `src/components/MultimodalComposer.tsx`, `src/engine/providers/geminiProvider.ts`. |
| 12 | Live speakerphone audio + optional SpeechRecognition transcript | Done | `src/lib/mediaUtils.ts` (`useVoiceRecorder`, `useSpeechTranscript` with `en-IN`/`hi-IN`, webkit prefix, silent degradation) + explicit `"browser transcript, may contain errors"` label in `ingest.ts`. |
| 13 | Honest deepfake assessment (enum + basis + limits, zero probabilities) | Done | `src/engine/validate.ts`, `src/engine/merge.ts` (`enforceDeepfakeHonesty`), `src/engine/present.ts`; unit test `sanitizes over-confident deepfake claims`. |
| 14 | Evidence-gap reporting (`inputsPresent` / `missingModalities`) | Done | `src/engine/ingest.ts`, `src/engine/packs/index.ts`, `src/engine/merge.ts`; refuses voice authenticity claims on silent frames or text. |
| 15 | Caller verification challenge (2 questions: private knowledge + out-of-band) | Done | `src/engine/actions.ts`, `src/engine/packs/*.ts`, `src/engine/present.ts` (maps into `recommendedActions` drawer). |
| 16 | Situation router (`already_paid`, `already_shared_info`, `physical_threat`, etc.) | Done | `src/engine/signals.ts`, `src/engine/merge.ts`, `src/engine/actions.ts`; verified in `scam-already-paid-qr`, `scam-already-paid-hindi`, `scam-already-shared-otp`, `scam-physical-extortion`. |
| 17 | Hard-coded contact & action table + phone/URL whitelist scrubber | Done | `src/engine/actions.ts` (`1930`, `cybercrime.gov.in`, `sancharsaathi.gov.in/sfc/`, `112`, card-back bank, saved family), `src/engine/validate.ts` (`scrubUntrustedPhonesAndUrls`); `WhitelistOK: 100%`. |
| 18 | Ready-to-send family-share message | Done | `src/engine/actions.ts` (`buildFamilyShareText` in EN, Hinglish, Hindi), surfaced in `ActionDrawer` via `present.ts`. |
| 19 | Time-ordered post-scam containment checklist | Done | `src/engine/actions.ts` (1. freeze bank/UPI via card/app + stop paying; 2. 1930 + `cybercrime.gov.in` + RBI 3-day notice; 3. remove remote apps, change PINs, save UTRs/screenshots). |
| 20 | 5 domain packs + `PS_CONTEXT` slot + `ConstraintFlags` + 3-mode eval harness | Done | `src/engine/packs/*.ts`, `src/config/domain.ts`, `src/engine/runtime.config.ts`, `tests/eval.ts`. |
