# Saturday 10:30 AM Retarget Runbook (< 45 Minutes)

Use this step-by-step runbook right after the sealed Problem Statement (PS) is revealed at **10:00 AM IST**.

## 0. Pre-Flight (2 mins)
```powershell
cd "c:\Users\Priyesh Raj\Desktop\something\promptwars-template"
git status
# Tag current verified baseline before editing anything:
git tag pre-retarget-safe
```
Ensure `.env` exists locally (never commit `.env`) with your `GEMINI_API_KEY=...`, then run:
```powershell
npm run health
```
Verify `primaryOk: true` for `gemini-3.1-flash-lite` (`['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash']`, `THINKING_LEVEL=low`). Note: replace the Free-Tier `.env` key with a fresh/paid `GEMINI_API_KEY` before 10:00 AM IST if nightly Phase 2 RPD quota has not yet reset (`LIVE_CHECKLIST.md`).

---

## 1. Pick the Matching Scenario Pack (2 mins)
Edit **one line** in `src/config/domain.ts` (`ACTIVE_PACK_ID`) and `.env` (`PACK_ID`):

| Problem Statement Focus | Set `ACTIVE_PACK_ID` to |
|---|---|
| AI voice-clone / family emergency call | `'voiceCloneCall'` |
| AI face/video impersonation (police/CBI/boss/celebrity) | `'videoImpersonation'` |
| Elderly panic-call / zero-tech co-pilot | `'elderCopilot'` |
| Post-scam containment / money already lost / 1930 recovery | `'postScamContainment'` |
| Broad scam shield / link + UPI + call + media | `'generalFraudShield'` |

---

## 2. Paste Verbatim PS & Flip Constraint Flags (5 mins)
In `src/config/domain.ts`:
1. Paste the verbatim **Problem Statement, Challenge, Example, and Constraints** into `PS_CONTEXT_SLOT`.
2. Flip any required flags in `RUNTIME_CONSTRAINTS`:
   - `outputLanguage`: force `'en' | 'hinglish' | 'hi'` if PS requires one fixed language
   - `maxWords`: cap explanation length if PS imposes brevity
   - `noDataStorage`: `true` (default)
   - `mustWorkOffline`: `true` if PS requires offline-only mode
   - `mustCiteSource`: `true` if PS asks for explicit evidence citations

*(Optional)* Customize the 3 preset buttons or sample copy inside the chosen pack file (`src/engine/packs/<pack>.ts`) keeping labels short so pill width stays identical.

---

## 3. Add 3 PS-Specific Eval Cases & Run Targeted Eval (10 mins)
1. Append 3 cases matching the revealed PS to `tests/cases/cases.json` with `"packId": "<yourPackId>"`.
2. Run pack-scoped eval (runs your pack cases + all 28 safe controls across all 3 modes):
```powershell
npm run eval -- --pack=<yourPackId>
```
3. Run the full verification suite:
```powershell
npm run verify
```

---

## 4. Tag Submission #1, Deploy, and Smoke-Test Live (10 mins)
**Remember:** Max 2 submissions; the **LATEST** submission counts. Never deploy untested edits!
```powershell
git add -A
git commit -m "retarget: competition PS build"
git tag sub-1-known-good
vercel --prod
```
In Vercel Project Settings -> Environment Variables, confirm `GEMINI_API_KEY`, `PACK_ID`, `MODEL_CHAIN`, `THINKING_LEVEL=low` are set, then verify `https://<your-app>.vercel.app/api/health` returns `primaryOk: true`.

If submitting a second refinement before 14:00 IST:
```powershell
npm run verify
git add -A
git commit -m "retarget: submission 2 verified"
git tag sub-2-known-good
vercel --prod
```

---

## 5. One-Command Rollback (If Anything Breaks)
To immediately revert working tree & code back to the last known-good tagged state:
```powershell
git reset --hard pre-retarget-safe
```
(Or `git reset --hard sub-1-known-good` after submission 1.) Then re-run `npm run verify` and `vercel --prod`.

---

## 6. Verified Timed Retargeting Drills (`tests/retarget_drills.ts`, Config-Only)
All **6 simulated PS retargeting drills** ran via `node tests/retarget_drills.ts` with zero code edits outside `src/config/domain.ts` & pack config (`rules-verify` deterministic pass across relevant PS slices + safe controls + structured `reportDraft` generation):

| # | Drill Problem Statement | Pack | Mode | Passed | ReportDrafts Generated | Measured Time (ms) |
|---|---|---|---:|---:|---:|---:|
| 1 | AI Voice-Clone Family Emergency Call | `voiceCloneCall` | `rules-verify` | **35/35** | 35/35 | **29 ms** |
| 2 | AI Face/Video Impersonation (Digital Arrest / Executive) | `videoImpersonation` | `rules-verify` | **22/22** | 22/22 | **6 ms** |
| 3 | Elderly Panic-Call Co-Pilot | `elderCopilot` | `rules-verify` | **25/25** | 25/25 | **5 ms** |
| 4 | Post-Scam Containment & 1930 Action Router | `postScamContainment` | `rules-verify` | **26/26** | 26/26 | **5 ms** |
| 5 | Hybrid Link / KYC / UPI QR Scam Shield | `generalFraudShield` | `rules-verify` | **86/86** | 84/86 | **18 ms** |
| 6 | **SURPRISE PS:** Cybercrime Complaint Drafter & WhatsApp Monitor (`PS_CONTEXT` + `extras.reportDraft`) | `generalFraudShield` | `rules-verify` | **84/84** | 82/84 | **18 ms** |
