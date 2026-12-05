# Calm Shield — Fraud Shield (Stage 02: The Hook)

**Live App:** https://calm-shield.vercel.app | **Repository:** https://github.com/PRIYESHRAJ17/Calm-Shield

Calm, accessible multimodal scam-interception workspace built for someone who is scared, rushed, or non-technical during **Stage 02: The Hook** — the high-pressure window where an attacker manufactures authority, urgency, secrecy, or fear to break critical thinking before money or data moves. Supports pasted text, screenshots/photos, live microphone audio + browser transcript, and short video clips with audio in **plain English** (English-only UI and output).

## PS Requirement -> What We Built

| PS Requirement (Stage 02: The Hook) | What We Built |
|---|---|
| Intercept trust-building & panic hooks before money/OTP/remote-access moves | 7-stage deterministic + Gemini multimodal pipeline (`src/engine/`) with safety floors that never downgrade hard scam triggers (`digital_arrest`, `pressure + money/OTP/AnyDesk`, `authority + secrecy`). |
| Help scared, rushed, non-technical & elderly users stay grounded | Calm 90-second pause gate with 1.2s keyboard/pointer hold-to-confirm, panic-adaptive brevity, plain-English Read Aloud, and single clear Stop + Call actions. |
| Expose the scammer's script & psychological hook in plain language | Playbook Tracker (`Step X of N` + next ask), PII-masked Red-Flag Evidence Quotes, Hook Anatomy explanations, and Authority Reality Checks. |
| Handle multimodal evidence (text, screenshots, live calls, video clips) | Client video keyframe + 16 kHz mono WAV extraction (`mediaUtils.ts`), live voice capture, and Gemini multimodal inspection within a `4.0 MB` server / `2.8 MB` decoded cap. |
| Never leave the user stranded if AI fails, times out, or quota runs out | 3-model circuit-broken Gemini chain (`25s` server / `28s` client deadline) degrading automatically to an isomorphic local rules engine (`HTTP 200` guaranteed). |
| Protect privacy & prevent leaked secrets or spoofed helplines | Whitelisted official Indian channels only (`1930`, `112`, `cybercrime.gov.in`, `sancharsaathi.gov.in`, `rbi.org.in`), `<untrusted_data>` prompt isolation, and enforced user privacy scopes. |

## 1-Minute Judge Test Guide (3 Scams + 1 Safe Control)

1. **Scam 1 — Digital Arrest Hook (High Risk):** Click the **Digital Arrest Hook** sample (fake CBI/police video call, parcel threat, 10-minute deadline, secrecy pressure, "safe account" transfer) -> observe `HIGH` verdict, 90s calm pause lock, Playbook Step match + next move, masked evidence quotes, and whitelisted `1930` / `cybercrime.gov.in` actions.
2. **Scam 2 — Cloned Voice Hook (Caution / Verify First):** Click **Cloned Voice Hook** (panicked relative on an unknown number asking for Rs 25,000 urgently without telling family) -> observe `CAUTION` verdict, 2 safe verification questions (1 private memory question + 1 out-of-band callback on saved number), and copyable exit lines.
3. **Scam 3 — Suspicious Link / Fake Brand Hook (Paste or Screenshot):** Paste `SBI KYC blocked today. Update immediately at http://sbi-kyc-update.com/verify or call 98XXXXXX12` (or upload a suspicious webpage/SMS screenshot) -> observe Domain & Link X-Ray warnings, Hook Anatomy breakdown, Visual Checklist cues, and Forward-Safe family warning.
4. **Safe Control — Routine Bank Debit Alert:** Click **Safe Bank Alert** (`INR 450.00 debited ... Never share OTP or PIN`) -> observe `SAFE` verdict, `0s` pause, zero false-alarm panic, and calm confirmation.

## Step-by-Step Setup & Usage Guide

> Both the **React 19 + Vite frontend** (`src/components/`, `src/App.tsx`, `index.html`) and the **backend engine & serverless endpoints** (`src/engine/`, `api/`) live in this single repository and run together locally or on Vercel.

### Prerequisites
- **Node.js 20+** (verified on Node `v24`) and **npm**
- Optional **Gemini API Key** from Google AI Studio (without a key, the app runs deterministically using its local rules engine and never crashes)

### Step 1 — Clone the Repository
```bash
git clone https://github.com/PRIYESHRAJ17/Calm-Shield.git
cd Calm-Shield
```

### Step 2 — Install Dependencies
```bash
npm install
```

### Step 3 — Configure Environment Variables
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
Edit `.env`:
```env
GEMINI_API_KEY=your_google_ai_studio_key_here
```
*(Never commit `.env` to Git.)*

### Step 4 — Start Locally (Frontend + API Together)
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser. The Vite dev server launches the full React UI and automatically mounts the `/api/analyze` and `/api/health` middleware endpoints.

### Step 5 — Run Checks & Production Build
```bash
npm run typecheck
npm test
npm run eval -- --modes=rules,simulated-failure
npm run build
npm run preview
```
- `npm run build` outputs the compiled frontend into `dist/`.
- `npm run preview` serves the compiled production build locally at `http://localhost:5173`.

### Step 6 — Deploy to Vercel
1. Open the Vercel Dashboard -> **Add New Project** -> Import **`PRIYESHRAJ17/Calm-Shield`**.
2. Set Framework Preset to **`Vite`** (root directory `.`, build command `npm run build`, output directory `dist`).
3. Under **Environment Variables**, add **`GEMINI_API_KEY`** for **Production** with your Google AI Studio key.
4. Click **Deploy**, then smoke-test your live URL:
```bash
curl https://<your-vercel-domain>/api/health
```

## All 15 Capabilities & UI Visibility

1. **Scam Playbook Tracker (`hookIntelligence.ts` -> `LiveVerdictCard` & `ActionDrawer`):** Matches active scripts (Digital Arrest, KYC Freeze, Courier/Customs, Electricity Cut, Loan App, Job/Task, Investment Group, Voice Clone Relative, Prize/Lottery/OTP Claim) as `Script match: <Name> — Step X of N. What they ask NEXT: <next move>`.
2. **PII-Masked Red-Flag Evidence Quotes (`hookIntelligence.ts` -> `LiveVerdictCard` detected reasons):** Extracts matched phrases as `They said: '...' — <tactic>` while masking OTP, card, account, and phone digits (`****`) and defanging links.
3. **Polite Exit Lines (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** 2–3 short copyable hang-up sentences tailored to the claimed authority and situation.
4. **Authority Reality Check (`hookIntelligence.ts` -> `ActionDrawer`, `GuidanceAccordion`):** Verified facts on how Police/CBI/ED/Courts, Banks, RBI, Couriers, TRAI, and Employers contact citizens and what they never demand.
5. **Panic-Adaptive Brevity (`hookIntelligence.ts` -> `LiveVerdictCard`):** Detects distress cues (`ALL CAPS`, `!!`, panic phrases, `"I already sent"`) and compresses guidance to calm instruction + 1 stop action + 1 call action while keeping whitelisted channels intact.
6. **PII-Masked 1930 / Cybercrime Report Draft (`actions.ts` -> `ActionDrawer` & `Copy Summary`):** Structured incident report (`what`, `when`, `channel`, masked phones/accounts/OTP, amount, evidence checklist) ready for `1930` / `cybercrime.gov.in`.
7. **Hook Anatomy (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** Plain-English explanation of why each detected tactic triggers panic and bypasses skepticism.
8. **Trusted-Person Share Message (`actions.ts` -> `ActionDrawer` share):** Pre-payment vs. post-payment message naming the single concrete next action for a family member.
9. **Domain & Link X-Ray (`domainXray.ts` -> `LiveVerdictCard` signals/reasons & `ActionDrawer`):** Flags Levenshtein typosquats (edit distance 1–2 against official Indian banks/govt/couriers), hyphenated brand lookalikes, free-webmail authority spoofing, IP/shortener URLs, and risky TLDs while keeping official domains clean.
10. **Identity vs. Channel Mismatch (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** Flags mismatches such as government/bank officials operating over personal `@gmail.com`, WhatsApp, Telegram, or Skype video calls.
11. **Escalation Timeline (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** Tracks multi-message or multi-turn progression from initial hook/trust-building to urgency, secrecy, and payment/remote-access demands.
12. **Money-Direction Check (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** Explicitly flags QR-to-receive, refundable deposit, and "safe account" reversals where money flows *from* the victim instead of to them.
13. **Forward-Safe Warning Banner (`hookIntelligence.ts` -> `ActionDrawer` & `Copy Summary`):** Concise `<280`-character warning ready to paste back into WhatsApp or family groups before forwarding.
14. **Enforced Privacy Scope Controls (`ScopedPrivacyCard` -> `App.tsx` -> `apiClient.ts` -> `ingest.ts`):** Toggleable `Current Check Input` scope strips attachments/transcripts locally before dispatch when paused and enforces `privacyScopes` on the server; background device files and external model training stay locked off.
15. **Fake Website/Ad Visual Checklist & Isomorphic Rules Engine (`geminiProvider.ts` / `hookIntelligence.ts` / `rulesProvider.ts`):** Surfaces `visualChecklist` verification cues on image/video checks and runs identical safety rules locally (`rules-local`) and server-side whenever Gemini is unreachable.

## Project Structure (Frontend & Backend)

```text
Calm-Shield/
├── index.html                  # Document entry (<html lang="en">, Instrument Sans/Serif/Geist Mono fonts)
├── vite.config.ts              # Vite 6 frontend build + /api dev middleware + manual vendor chunks
├── vercel.json                 # Serverless /api/*.mjs functions, security headers, and SPA rewrites
├── scripts/
│   └── build_api.mjs           # Bundles src/server/*.ts -> self-contained Node ESM api/*.mjs handlers
├── api/
│   ├── analyze.mjs             # Bundled POST /api/analyze Vercel Node ESM handler
│   └── health.mjs              # Bundled GET /api/health Vercel Node ESM handler
├── src/
│   ├── main.tsx & App.tsx      # React 19 application root & state orchestration
│   ├── index.css               # Tailwind CSS v4 styles, theme tokens, focus & reduced-motion rules
│   ├── server/                 # TypeScript source handlers (analyze.ts, health.ts)
│   ├── components/             # 18 UI components (MultimodalComposer, LiveVerdictCard, ActionDrawer,
│   │                           # ScopedPrivacyCard, Header, EditorialHero, ChannelShowcase, GuidanceAccordion, etc.)
│   ├── config/                 # domain.ts (presets & domain config) & i18n.ts (plain-English UI copy)
│   ├── lib/                    # apiClient.ts, mediaUtils.ts (WAV/keyframe prep), readAloud.ts, hoverTicks.ts
│   ├── types/analysis.ts       # Shared frontend/backend AnalysisResult types
│   └── engine/                 # 7-stage scam-interception pipeline (ingest, signals, domainXray,
│                               # hookIntelligence, merge, actions, present, providers/, packs/)
└── tests/                      # Unit tests, offline eval runner, holdout & tuning suites, handler checks
```

## Architecture

```text
Browser (React 19 + Vite + MultimodalComposer + mediaUtils + apiClient)
  ├── Video <= 2.5 MB: inline video+audio | > 2.5 MB (up to 4.0 MB server / 2.8 MB decoded cap): 4 JPEG keyframes + 16 kHz mono WAV
  ├── Live Voice: MediaRecorder + optional SpeechRecognition (labeled as browser transcript)
  └── POST /api/analyze (28s client / 25s server global deadline) ──[on failure/offline]──> Local Isomorphic Rules Engine
         │
         ▼
Server (/api/analyze, /api/health -> src/engine/pipeline.ts + circuitBreaker.ts)
  1. ingest.ts         -> Validate, enforce privacyScopes, cap 4.0 MB / 2.8 MB, wrap <untrusted_data>
  2. signals.ts        -> Weighted English signals + domainXray.ts + counter-signals
  3. chainRunner.ts    -> ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'] (thinkingLevel: LOW, 15s per-call)
  4. validate.ts       -> Strict schema + JSON repair + overclaim scrub + whitelisted contacts only
  5. merge.ts          -> Verdict = max(model, floor) + calibration guard + hookIntelligence extras
  6. actions.ts        -> Hard-coded 1930 / 112 / cybercrime.gov.in / sancharsaathi.gov.in / card-back bank
  7. present.ts        -> Maps FinalResult to UI AnalysisResult contract
```

## Security

- **HTTP Security Headers (`vercel.json` & `src/server/*.ts`):** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: microphone=(self), camera=(self)`, and `Cache-Control: no-store` on `/api/(.*)`.
- **Payload & Memory Guard:** `4.0 MB` server request limit (`HTTP 413` `PAYLOAD_TOO_LARGE` on raw strings and parsed objects), `2.8 MB` decoded inline media cap, `12,000` char text cap.
- **Prompt Injection Defense:** User messages, OCR text, JSON wrappers, and speech transcripts are isolated inside `<untrusted_data>` delimiters.
- **Zero Secret/Stack Leaks:** API handlers scrub errors to safe user-facing messages (`INTERNAL_SAFE_ERROR`) and never expose stack traces or `GEMINI_API_KEY`.
- **Helpline Whitelist:** Outbound official links are restricted to `1930`, `112`, `cybercrime.gov.in`, `sancharsaathi.gov.in`, and `rbi.org.in`.

## Efficiency

Vite production build (`npm run build`, `2.12s`) splits vendor bundles cleanly with `rollupOptions.output.manualChunks` (zero lazy-loaded UI flicker, zero `>500 kB` bundle warnings):

| Asset | Raw Size | Gzip Size |
|---|---:|---:|
| `dist/index.html` | 1.14 kB | 0.58 kB |
| `dist/assets/index-*.css` | 55.39 kB | 10.61 kB |
| `dist/assets/motion-vendor-*.js` (`framer-motion`) | 139.75 kB | 46.24 kB |
| `dist/assets/react-vendor-*.js` (`react`, `react-dom`, `scheduler`) | 223.09 kB | 69.19 kB |
| `dist/assets/index-*.js` (app + isomorphic rules engine) | 268.82 kB | 83.18 kB |

## Testing & Verification

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** (`0` errors) |
| Unit Tests | `npm test` | **43/43** pass (11 suites: Features 1–15, Read Aloud reliability, score bands & monotonicity, circuit breakers, 9 fault modes, HTTP parity, `privacyScopes`) |
| Offline Eval (Tuning) | `npm run eval -- --modes=rules,simulated-failure` | **182/182** pass (`100%` SchemaValid / LangOK / WhitelistOK, `0%` SafeFalseHigh / `1.3%` SafeCaution / `0%` ScamMiss; includes 24 English promotion-vs-scam cases) |
| Offline Eval (Sealed Holdout) | `npm run eval -- --holdout --modes=rules,simulated-failure` | **22/22** pass (`0%` SafeFalseHigh / SafeCaution / ScamMiss) |
| Vercel Handler Parity | `node tests/verify_handlers.ts` | **8/8** pass (`esbuild` Node ESM bundle + mock `req`/`res` for `/api/health`, `/api/analyze`, `OPTIONS`, `405`, `400`, `>4 MB` `413`, headers, no-leak checks) |
| UI Visual Regression | `npm run verify:ui` (`FORCE_RULES=true`) | **PASS** (`0px` overflow across `1280x800`, `1720x1080`, `390x844`; `0.0%` pixel diff; `3` English verdict states; `0` console/page/network errors) |
| Live Gemini Probes | 6 live promo-vs-scam checks (`gemini-3.1-flash-lite`) | **6/6** live `source="model"` (`3/3` legit promotions -> `safe`, `3/3` promotion-style scams -> `high`) |

## Accessibility

- **English-Only Plain Language:** Fixed `<html lang="en">` UI and plain Grade-6 English output across every response; non-English user inputs are still analyzed and answered in plain English.
- **Screen Readers & Keyboard Navigation:** `aria-live="polite"` on verdict output, `aria-label` on icon/mic controls, `:focus-visible` outlines, and keyboard `Space` / `Enter` 1.2s hold support on the Hold-to-Confirm pause gate.
- **Motion & Voice:** Honors `prefers-reduced-motion: reduce`.
- **Read Aloud:** Click-triggered English `speechSynthesis` (`rate=0.9`, `en-IN` -> `en-GB`/`en-US` -> `en*` voice selection with `voiceschanged` wait, 160–200 char sentence chunking to avoid Chrome cutoffs, panic-mode brevity, spoken `1930` / masked digits, auto-stop on toggle/result-change/tab-hide, and `aria-live` fallback notice when unavailable).

## Honest Limits

- **Free-Tier Gemini Quota:** Free-tier Gemini API keys enforce daily request limits (`429`). When quota is reached, the circuit breaker automatically degrades to the deterministic local rules engine so checks stay available; configure an active `GEMINI_API_KEY` in `.env` or Vercel environment variables for live multimodal `model` responses.
- **Audio Compression vs. Voice Cloning:** Heavy WhatsApp/VoIP compression produces artifacts similar to synthetic speech; private memory questions and out-of-band callbacks remain essential.
- **Browser Speech APIs:** `SpeechRecognition` and `speechSynthesis` availability vary by browser and OS; both degrade silently when unavailable.
- **Offline Rules vs. Multimodal Media:** Without a live Gemini response, text/transcript heuristics run locally at `100%` availability, while raw image/audio/video binary inspection requires a live Gemini call.
- **Production Deployment:** Deployed live at `https://calm-shield.vercel.app` (`GET /` HTTP `200`, `GET /api/health` HTTP `200` with `3/3` Gemini models healthy, and `POST /api/analyze` HTTP `200` returning `severity="high"`, `source="model"` via `gemini-3.1-flash-lite` in `3472 ms`). Browser spoken audio output from `speechSynthesis` requires human listening in a real browser.
