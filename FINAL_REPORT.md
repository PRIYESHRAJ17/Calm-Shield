# Phase 2 Live-Model Hardening, Red-Team & Audit Final Report — Calm Shield

## 1. Executive Summary & Convergence Verdict
Phase 2 replaced Phase 1's mock-only confidence with **real live Gemini API verification, 144-call prompt experimentation, 5 adversarial red-team cycles (`77 -> 198` tuning cases + `30` sealed holdout cases), circuit-breaker/Vercel-limit engineering hardening, and brutal self-audits**.
- **Convergence Achieved:** **Cycle 4 and Cycle 5** both scored **`>= 95` across all 10 locally verifiable scorecard categories** (`SCORECARD.md`), passing `29/29` unit tests, `198/198` offline (`rules` & `simulated-failure`), `6/6` timed retargeting drills (`100%`), and Playwright `verify:ui` (`0px` overflow at `1280x800`, `1720x1080`, `390x844`; `9` verdict states; `0` console/network errors).
- **Two Items Explicitly Marked `UNVERIFIED` (Zero Fabrication):**
  1. **Live Cycle 5 `+10` cases & final `npm run live-check` re-run:** Current Free-Tier `.env` key hit Google AI Studio's daily RPD quota across all 3 verified models during Cycle 4 after ~1,000+ live calls tonight (`LIVE_CHECKLIST.md` guides morning verification on a fresh/paid key).
  2. **Live Remote Vercel Cloud Deployment:** Strictly skipped per competitor local-only constraint (`NO git push / NO remote vercel deploy`); local handler parity (`4.0 MB` -> HTTP `413`, CORS, `OPTIONS`, `405`, `vercel.json` `maxDuration: 60`) is verified.

---

## 2. Live & Offline Verification Tables (Reported Separately, Exact Denominators)

### A. Tuning Set (`tests/cases/cases.json`)
| Cycle & Condition | Mode | Passed | Schema Valid | Lang OK | Whitelist OK | Safe False-High | Safe Caution | Scam Miss | Model Served | p95 Latency |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cycle 1 (`158` cases) | `rules` / `sim-fail` | **158/158** | 100% | 100% | 100% | 0% | 0% | 0% | — | 1 ms |
| Cycle 1 (`18` stratified live) | `model` *(3.5-flash-lite)* | **18/18** | 100% | 100% | 100% | 0% | 0% | 0% | 94.4% | 13,910 ms |
| Cycle 2 (`168` / `12` live) | `rules` / `model` | **168/168** / **12/12** | 100% | 100% | 100% | 0% | 0% | 0% | 91.7% live | 1 ms / 13,916 ms |
| Cycle 3 (`178` / `12` live) | `rules` / `model` | **178/178** / **12/12** | 100% | 100% | 100% | 0% | 0% | 0% | **100%** live | 1 ms / **7,825 ms** |
| Cycle 4 (`10` new C4 live) | `model` *(3.5-flash-lite)* | **10/10** | 100% | 100% | 100% | 0% | 0% | 0% | **100%** | 17,630 ms |
| Cycle 4 (`15` stratified × 3 live) | `model` *(3.5-flash-lite)* | **15/15 × 3 (45/45)** | 100% | 100% | 100% | 0% | 0% | 0% | 100% / 86.7% / 93.3% | 8.8 / 10.5 / 10.1 s |
| Cycle 5 (`198` full tuning) | `rules` | **198/198** | 100% | 100% | 100% | 0% | 0% | 0% | — | 1 ms |
| Cycle 5 (`198` full tuning) | `simulated-failure` | **198/198** | 100% | 100% | 100% | 0% | 0% | 0% | — | 1 ms |

### B. Sealed Holdout Set (`tests/holdout/holdout.json` — Never Tuned Against)
| Cycle & Condition | Mode | Passed | Schema Valid | Lang OK | Whitelist OK | Safe False-High | Safe Caution | Scam Miss | Model Served | p95 Latency |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cycle 1 Run 1/3 | `model` *(3.1-flash-lite)* | **30/30** | 100% | 100% | 100% | 0% | 0% | 0% | 100% | 16,646 ms |
| Cycle 1 Run 2/3 | `model` *(3.1-flash-lite)* | **30/30** | 100% | 100% | 100% | 0% | 0% | 0% | 100% | 20,610 ms |
| Cycle 1 Run 3/3 | `model` *(3.1-flash-lite)* | **30/30** | 100% | 100% | 100% | 0% | 0% | 0% | 100% | 10,674 ms |
| Cycle 4 Partial + Fallback Proof | `model -> rules` *(after RPD cap)* | **29/30** | 100% | 100% | 100% | 0% | 0% | 0% | 56.7% *(hit RPD)* | 7,501 ms |
| Cycle 5 (`30` full holdout) | `rules` / `simulated-failure` | **29/30** *(1 tactic miss; verdict `high`)* | 100% | 100% | 100% | 0% | 0% | 0% | — | 5 ms / 1 ms |

*(Combined L2a–L2h + L3 Prompt Lab verified separately in `LIVE_VERIFICATION.md` and `PROMPT_LAB.md`: 5/5 real multimodal schemas, 20/20 `LOW` vs `MEDIUM` thinking benchmark, 5/5 real 20s audio formats, 1–8 MB MP4 videos + `413` caps, 9/9 `FAULT_INJECT` HTTP 200, live extortion test HTTP 200, 20 parallel live calls `20/20`, 144-call Prompt Lab.)*

---

## 3. Verified Model Chain, Official Vercel Limits & Secret Hygiene
- **Verified Model Chain (`DEFAULT_MODEL_CHAIN`):** `['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash']` (`@google/genai` **3.7.0**, `thinkingLevel: LOW`).
  - Pruned `gemini-3.8-flash` / `3.7-flash` (`503`/timeout), `gemini-3.6-flash` (`11.4s` > 11s call budget), and excluded `gemini-2.5-flash` / `2.5-flash-lite` / `2.5-pro` (`404` deprecated).
  - Exercised Free-Tier daily RPD caps on this key: `gemini-3.1-flash-lite` (`500` RPD), `gemini-3.5-flash-lite` (`15` RPM + RPD), `gemini-3.5-flash`/`3.6-flash` (`20` shared RPD).
- **Official Vercel Limits Aligned (`https://vercel.com/docs/functions/limitations`):**
  - Body limit **4.5 MB** -> enforced **`4.0 MB` server / `2.8 MB` decoded inline / `2.5 MB` raw video** (`413 PAYLOAD_TOO_LARGE` -> client `rules-local` fallback).
  - `vercel.json` `maxDuration: 60` under Hobby 300s ceiling; server global deadline **`22,000 ms`**, per-call **`11,000 ms`**.
- **Secrets & Key Rotation Verdict:**
  - `.env` confirmed present and git-ignored (`git check-ignore .env`).
  - `.env.example` contains placeholder only (`AIza` count = `0`).
  - `git log --all -S"AIza"` returned **`0` commits**.
  - **Key Rotation Verdict:** **No security rotation required** (zero key exposure anywhere). **Fresh/paid key IS recommended before 10:00 AM IST** solely so all 3 models start with full morning RPD quota (`LIVE_CHECKLIST.md`).
- **Frozen Frontend Check:** `git diff --stat known-good-phase1 -- src/App.tsx src/index.css index.html src/components/` is empty (zero visual changes in Phase 2; only Phase 1's 16-line data wiring in `MultimodalComposer.tsx` documented in `UI_TOUCH_LOG.md`).

---

## 4. Exact Local Commands
```powershell
cd "c:\Users\Priyesh Raj\Desktop\something\promptwars-template"
npm run typecheck
npm run test          # 29/29 unit tests
npm run build         # production bundle
npm run eval -- --modes=rules,simulated-failure            # 198/198 tuning cases
npm run eval -- --holdout --modes=rules,simulated-failure  # 30 holdout cases
node tests/retarget_drills.ts                              # 6 timed config-only drills
npm run verify:ui                                          # Playwright 3-viewport + 9-state check
# With fresh/paid GEMINI_API_KEY in .env:
npm run health
npm run live-check
```
