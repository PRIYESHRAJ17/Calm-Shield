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
Verify `primaryOk: true` for `gemini-3.8-flash` and inspect which fallback IDs respond. Update `MODELS_VERIFIED.md` and `MODEL_CHAIN` in `.env` if any fallback returned 404.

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
