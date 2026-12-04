# Calm Shield — Multimodal Fraud Shield Engine

A calm, PS-agnostic scam-interception workspace built for someone who is scared, under pressure, and possibly non-technical—supporting pasted text, live speakerphone audio + speech transcript, screenshots, and video-with-audio in **English, Hinglish, and Hindi (Devanagari)**.

## Who It Helps
- **Panicked targets on live calls** (fake CBI/police "digital arrest", AI voice-clone family emergencies, bank KYC/AnyDesk traps).
- **Non-technical & elderly users**: zero sign-up, large Speak/Upload controls, Read Aloud in `en-IN` / `hi-IN`, 90-second Calm Pause timer, and 1.2s Hold-to-Confirm gate.
- **Post-scam victims**: automatic routing to a time-ordered recovery checklist (freeze bank/UPI via card-back number, call **1930**, report on **cybercrime.gov.in**, RBI 3-working-day reporting rule).

## Never-Fail Pipeline Architecture
```text
Client (MultimodalComposer + mediaUtils + apiClient)
  ├── Video <= 2.5 MB raw: inline video+audio | > 2.5 MB (up to 4 MB server / 2.8 MB decoded cap): 4 JPEG keyframes + 16 kHz mono WAV
  ├── Live Voice: MediaRecorder + optional SpeechRecognition ("browser transcript, may contain errors")
  └── POST /api/analyze (25s client / 22s server global deadline) ──[on ANY failure]──> Local Isomorphic Engine (source: rules-local)
         │
         ▼
Server (/api/analyze -> src/engine/pipeline.ts + circuitBreaker.ts)
  1. ingest.ts      -> Validate, cap (4.0 MB server / 2.8 MB decoded inline), trim giant text, flag missing modalities, wrap <untrusted_data>
  2. signals.ts     -> Weighted EN/Hinglish/Hindi + regional Indian scripts + 2-step dot/space/homoglyph/leetspeak normalization + counter-signals
  3. chainRunner.ts -> ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'] (thinkingLevel: LOW, NO temp/topP)
                         ──[bad_input text-retry / 550ms 5xx retry / 5-min daily-RPD circuit failover]──> rulesProvider (HTTP 200 guaranteed)
  4. validate.ts    -> Strict schema + truncated JSON repair + legal/refund overclaim scrub + testQuestion safety + URL/phone whitelist
  5. merge.ts       -> Verdict = max(model, floor) + calibration guard + honest deepfake limits + reportDraft extra
  6. actions.ts     -> Hard-coded 1930 / cybercrime.gov.in / Chakshu / 112 / card-back bank + 2 test questions + family share
  7. present.ts     -> Maps FinalResult into frozen UI AnalysisResult contract + Inspect Technical Details
```

## Guardrails & Trust-and-Safety Rules
- **Phone & URL Whitelist:** Only `1930`, `112`, `cybercrime.gov.in`, `sancharsaathi.gov.in`, and `rbi.org.in` can appear in official action links; any unverified number/URL in model text is scrubbed.
- **Safety Floors + Calibration Guard:** A model `safe` reply can never override hard scam triggers (`digital_arrest`, `pressure + money/OTP/AnyDesk`, `authority + payment/secrecy`), while legitimate bank debit/EMI alerts, `.gov.in` advisories, and saved-contact messages stay calm (`0%` false-high rate).
- **Honest Deepfake Handling:** Outputs `no_evidence | some_cues | strong_cues | cannot_assess` with limits—never outputs percentages or "this is fake/real", and forbids voice claims on silent frames or text.
- **Prompt Injection Defense:** All user text, OCR, JSON wrappers, and browser speech transcripts are wrapped inside `<untrusted_data>` tags and treated strictly as data.

## Phase 2 Eval Results (`198` Tuning + `30` Sealed Holdout + Live Benchmarks)
| Scope | Mode | Passed | Schema Valid | Lang OK | Whitelist OK | Safe False-High | Safe Caution | Scam Miss | p95 Latency |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Tuning (`198/198`, Cycle 5) | `rules` | **198/198** | 100% | 100% | 100% | 0% | 0% | 0% | 1 ms |
| Tuning (`198/198`, Cycle 5) | `simulated-failure` | **198/198** | 100% | 100% | 100% | 0% | 0% | 0% | 1 ms |
| Holdout (`30/30`, Cycle 5) | `rules` / `sim-fail` | **29/30** *(1 tactic tag miss; verdict high)* | 100% | 100% | 100% | 0% | 0% | 0% | 5 ms |
| Holdout (Cycle 1 live, 3 runs) | `model` (live Gemini) | **30/30 × 3 (90/90)** | 100% | 100% | 100% | 0% | 0% | 0% | 10.7–20.6 s |
| Tuning (Cycle 4 live, 3 runs + C4) | `model` (live Gemini) | **15/15 × 3 (45/45)** + **10/10** C4 | 100% | 100% | 100% | 0% | 0% | 0% | 6.7–17.6 s |

*(Note: Live Cycle 5 verification for the +10 newest C5 cases & `npm run live-check` re-run are UNVERIFIED because Free-Tier daily RPD quota on the `.env` key was reached during Cycle 4 after ~1,000+ live calls tonight. See `LIVE_CHECKLIST.md` to re-run with a fresh/paid key.)*

## Honest Known Limits
- **Free-Tier Quota & Morning Key:** Current `.env` Free-Tier key exhausted daily RPD on all 3 verified models tonight (`3.1-flash-lite` 500 RPD, `3.5-flash-lite` RPD, `3.5-flash` 20 RPD); swap in a fresh/paid key via `LIVE_CHECKLIST.md` before hackathon launch.
- **Live Remote Vercel Deploy:** Strictly skipped locally; local handler parity (`4.0 MB` -> HTTP `413`, `OPTIONS`, `405`, CORS, `vercel.json` `maxDuration: 60`) verified.
- **Media Compression:** Heavily compressed WhatsApp/VoIP calls and AI voice clones share acoustic artifacts; behavioral checks and out-of-band callbacks remain the decisive safeguard.
- **Browser APIs:** `SpeechRecognition` (live transcript) and `speechSynthesis` (Read Aloud) vary by browser; both degrade silently when unsupported.
