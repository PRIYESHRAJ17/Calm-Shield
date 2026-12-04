# Calm Shield — Multimodal Fraud Shield Engine

A calm, PS-agnostic scam-interception workspace built for someone who is scared, under pressure, and possibly non-technical—supporting pasted text, live speakerphone audio + speech transcript, screenshots, and video-with-audio in **English, Hinglish, and Hindi (Devanagari)**.

## Who It Helps
- **Panicked targets on live calls** (fake CBI/police "digital arrest", AI voice-clone family emergencies, bank KYC/AnyDesk traps).
- **Non-technical & elderly users**: zero sign-up, large Speak/Upload controls, Read Aloud in `en-IN` / `hi-IN`, 90-second Calm Pause timer, and 1.2s Hold-to-Confirm gate.
- **Post-scam victims**: automatic routing to a time-ordered recovery checklist (freeze bank/UPI via card-back number, call **1930**, report on **cybercrime.gov.in**, RBI 3-working-day reporting rule).

## Never-Fail Pipeline Architecture
```text
Client (MultimodalComposer + mediaUtils + apiClient)
  ├── Video <= 8.5 MB raw: inline video+audio | > 8.5 MB: 4 keyframes + 16 kHz mono WAV
  ├── Live Voice: MediaRecorder + optional SpeechRecognition ("browser transcript, may contain errors")
  └── POST /api/analyze (25s timeout) ──[on ANY failure]──> Local Isomorphic Engine (source: rules-local)
         │
         ▼
Server (/api/analyze -> src/engine/pipeline.ts)
  1. ingest.ts      -> Validate, cap (12 MB), truncate giant text, flag missing modalities, wrap <untrusted_data>
  2. signals.ts     -> Weighted EN/Hinglish/Hindi signals + NFKC/homoglyph/spaced/leetspeak + counter-signals + floors
  3. chainRunner.ts -> gemini-3.8-flash (thinkingLevel: LOW/MEDIUM, NO temp/topP)
                         ──[429/5xx retry + 1 schema-repair retry]──> backup models ──> rulesProvider
  4. validate.ts    -> Strict schema check, deepfake over-claim strip, URL & phone whitelist scrubber
  5. merge.ts       -> Verdict = max(model, floor) + calibration guard + honest media limits
  6. actions.ts     -> Hard-coded 1930 / cybercrime.gov.in / Chakshu / 112 / card-back bank + 2 test questions + family share
  7. present.ts     -> Maps FinalResult into frozen UI AnalysisResult contract + Inspect Technical Details
```

## Guardrails & Trust-and-Safety Rules
- **Phone & URL Whitelist:** Only `1930`, `112`, `cybercrime.gov.in`, `sancharsaathi.gov.in`, and `rbi.org.in` can appear in official action links; any unverified number/URL in model text is scrubbed.
- **Safety Floors + Calibration Guard:** A model `safe` reply can never override hard scam triggers (`digital_arrest`, `pressure + money/OTP/AnyDesk`, `authority + payment/secrecy`), while legitimate bank debit alerts, requested login/delivery OTPs, and known reminders are kept calm (`0%` false-high rate).
- **Honest Deepfake Handling:** Outputs `no_evidence | some_cues | strong_cues | cannot_assess` with limits—never outputs percentages or "this is fake/real", and forbids voice claims on silent frames or text.
- **Prompt Injection Defense:** All user text, OCR, and browser speech transcripts are wrapped inside `<untrusted_data>` tags and treated strictly as data.

## Latest Eval Results (`npm run eval`, 56 Cases Across 3 Modes)
| Mode | Passed | Schema Valid | Language OK | Whitelist OK | Safe False-High | Safe Caution | Scam Miss | p95 Latency |
|---|---|---|---|---|---|---|---|---|
| `model` (`mock Gemini 3.8` while key absent) | 56/56 | 100% | 100% | 100% | 0% | 0% | 0% | 4 ms |
| `rules` (forced deterministic) | 56/56 | 100% | 100% | 100% | 0% | 0% | 0% | 1 ms |
| `simulated-failure` (404+429+timeout+bad schema) | 56/56 | 100% | 100% | 100% | 0% | 0% | 0% | 1 ms |

## Honest Known Limits
- **Live Gemini API Verification:** `GEMINI_API_KEY` is user-supplied at runtime and absent in this build environment, so live model calls via `/api/health` and live Gemini multimodal inference on real audio/video clips must be verified once `.env` is populated (see `MODELS_VERIFIED.md`).
- **Media Compression:** Heavily compressed WhatsApp/VoIP calls and AI voice clones share acoustic artifacts; behavioral checks and out-of-band callbacks remain the decisive safeguard.
- **Browser APIs:** `SpeechRecognition` (live transcript) and `speechSynthesis` (Read Aloud) vary by browser; both degrade silently when unsupported.
