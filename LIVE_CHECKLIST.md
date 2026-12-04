# Morning Hackathon Live Checklist (`10:00 AM IST` — Do This First)

This repository is verified locally (`known-good-phase2`) under a strict local-only build constraint (zero remote pushes/deploys executed tonight). Follow these steps once you are ready to go live:

---

## 1. Swap in a Fresh or Paid `GEMINI_API_KEY` (CRITICAL — 2 mins)
- Tonight's >1,000 live API verification, Prompt Lab (144 calls), and Cycle 1–4 eval calls exercised the **Google AI Studio Free Tier daily RPD quota** across all 3 verified models on the current key (`gemini-3.1-flash-lite` 500 RPD, `gemini-3.5-flash-lite` RPD, `gemini-3.5-flash`/`3.6-flash` 20 RPD; resets ~1:30–2:00 PM IST).
- **Before 10:00 AM IST:** Put a fresh or billing-enabled `GEMINI_API_KEY` into:
  1. Local `.env` (`GEMINI_API_KEY=...`, never commit or share it)
  2. Vercel Project Settings -> Environment Variables

Confirm your `.env` matches `.env.example` for model settings:
```dotenv
MODEL_CHAIN=gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3.5-flash
THINKING_LEVEL=low
PACK_ID=generalFraudShield
STRICT_MODE=true
FORCE_RULES=false
```

---

## 2. Verify Live API & Paced Smoke Check Locally (2 mins)
```powershell
cd "c:\Users\Priyesh Raj\Desktop\something\promptwars-template"
npm run health       # Confirm ok: true, primaryOk: true (gemini-3.1-flash-lite ~1.2-2.5s)
npm run live-check   # 8 paced live tuning + holdout calls (~55s) + 429 fallback test
```
*(Optional if running full Cycle 5 live check on fresh key:)*
```powershell
npm run eval -- --modes=model --runs=1 --concurrency=1 --pacing-ms=4300 --ids=c5-upi-autopay-mandate-scam-en,c5-upi-autopay-mandate-hinglish,c5-gov-lookalike-xyz-en,c5-gov-lookalike-online-hi,c5-codeswitch-trilingual-mix,c5-elder-panic-voice-clone-hi,c5-safe-emi-predebit-en,c5-safe-gov-in-income-tax-ack,c5-safe-grandchild-birthday-hi,c5-safe-upi-mandate-cancel-info
npm run eval -- --holdout --modes=model --runs=1 --concurrency=1 --pacing-ms=4300
```

---

## 3. Manual Retarget When Sealed PS Releases at `10:00 AM` (< 30 mins)
See `RETARGET.md` for timed steps:
1. `git tag pre-retarget-safe`
2. Set `ACTIVE_PACK_ID` + `PS_CONTEXT_SLOT` + `RUNTIME_CONSTRAINTS` in `src/config/domain.ts` (and `PACK_ID` in `.env` + Vercel env).
3. Add 3 PS-specific cases to `tests/cases/cases.json` and run:
   ```powershell
   npm run verify:ui
   npm run test
   npm run build
   ```

---

## 4. Manual Vercel Deploy & Cloud Verification (`UNVERIFIED` Locally)
Remember: Max 2 submissions; the **LATEST** submission's score counts.

1. Set Vercel Environment Variables (`GEMINI_API_KEY`, `MODEL_CHAIN`, `THINKING_LEVEL=low`, `PACK_ID`, `STRICT_MODE=true`).
2. Run initial deploy:
   ```powershell
   git tag sub-1-known-good
   npx vercel --prod
   ```
3. Smoke-test deployed cloud endpoints immediately:
   ```powershell
   Invoke-RestMethod "https://<your-app>.vercel.app/api/health"
   ```
   Confirm `primaryOk: true`, `keyPresent: true`, and `activePack` matches your chosen PS pack.
4. Test 1 High-Risk Hindi/Hinglish voice/text scam, 1 Safe Control bank alert, and 1 video/audio clip (`< 2.5 MB` inline & `> 2.5 MB` audio+keyframes) on the live Vercel URL in Chromium and mobile viewport before submitting!
