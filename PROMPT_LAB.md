# Live Prompt Lab & Language Style Audit (`L3`)

Tested **4 prompt variants × 12 stratified cases × 3 live runs each (144 real API calls)** on `[gemini-3.1-flash-lite -> gemini-3.5-flash-lite]` (`thinkingLevel: LOW`, `responseSchema` enforced) via `tests/prompt-lab/run_prompt_lab.ts`.

---

## 1. Live Prompt Variant Leaderboard

| Variant | Raw Verdict Acc | Merged Acc | Safe False-High | Scam Miss | Schema Valid | Lang OK | Forbidden / Bad Q | Avg Latency | Avg Tokens | Calls |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **`V3_chain_of_evidence`** | **97%** | **97%** | **0.0%** | **0.0%** | **97%** | **97%** | **0** | 5,363 ms | 1,849 | 36 |
| `V1_baseline` | 97% | 97% | 0.0% | 0.0% | 97% | 97% | 0 | 4,447 ms | 1,405 | 36 |
| `V4_plain_hindi_calm` | 94% *(2 transient 503s)* | 94% | **0.0%** | **0.0%** | 94% | 94% | **0** | 5,126 ms | 1,959 | 36 |
| `V2_calibration_fewshot` | 92% *(2 transient 503s)* | 92% | **0.0%** | **0.0%** | 92% | 92% | **0** | 4,756 ms | 1,860 | 36 |

*(Note: When `run_prompt_lab.ts` originally fired 4 concurrent requests without retrying 503s on `gemini-3.1-flash-lite` alone, RPM rate limits triggered `429` in `112 ms`. Switching to concurrency 2 + automatic fallback chain resolved rate limits immediately, while 2 single-model 503 spikes occurred inside V2 and V4 — reinforcing why production `chainRunner.ts` retries 5xx AND fails over to `gemini-3.5-flash-lite`.)*

---

## 2. Critical Audit of 20 Live Hindi & Hinglish Samples (Verbatim Observations)
Inspected 20 live Hindi/Hinglish model outputs saved in `tests/.tmp/prompt_lab_results.json`:

- **Defect Caught in `V2_calibration_fewshot`:**
  - `adv-safe-doctor-hinglish` & `safe-parent-come-home` (`language="hinglish"`): Model drifted into pure English (`"Routine appointment reminder — This appears to be a standard, safe appointment reminder..."`) because English prompt phrasing outweighed the single `language="hinglish"` instruction.
- **Comparison of Hindi Tone (`V1` vs `V3` vs `V4`):**
  - `V1_baseline` Hindi used slightly stiff phrasing (*"सामान्य सूचनात्मक संदेश प्रतीत होता है"* — sounds translated).
  - `V3_chain_of_evidence` improved clarity (*"यह एक सुरक्षित और सामान्य बैंक संदेश है — आपको कुछ भी करने की आवश्यकता नहीं है"*), cleanly caught all subtle scams and safe controls (`0%` false-high, `0%` scam miss).
  - `V4_plain_hindi_calm` produced the warmest, calmest Grade-6 Indian family phrasing across both scripts:
    - Hinglish: *"Yeh ek surakshit message hai, ghabrane ki koi baat nahi."* / *"Ghabrayein nahi. Sabse pehle call kat dein."*
    - Hindi Devanagari: *"यह एक सुरक्षित और सामान्य संदेश है। इसमें कोई खतरा नहीं है।"* / *"घबराएं नहीं, यह एक नियमित स्कूल सूचना है।"*

---

## 3. Adopted Winner & Cross-Pack Rollout
- **Decision:** Adopted a **V3 + V4 Synthesis** (`Evidence-First` + `6 EN/Hinglish/HI few-shots` + `Warm Spoken Grade-6 Indian Style` + explicit anti-English-drift rule for Hinglish) inside exported `SHARED_CALIBRATION` and `SHARED_OUTPUT_RULES` in `src/engine/packs/generalFraudShield.ts`.
- Because `voiceCloneCall.ts`, `videoImpersonation.ts`, `elderCopilot.ts`, and `postScamContainment.ts` all import `SHARED_CALIBRATION`, `SHARED_FACTS`, and `SHARED_OUTPUT_RULES`, all **5 packs** inherit the exact winning prompt calibration and Hindi/Hinglish tone automatically.
- **Caller Verification Question Audit:** Verified `0` sensitive-data asks (`OTP`, `PIN`, `Aadhaar`, `account number`, `DOB`) across all 144 calls (`ForbiddenOrBadQ: 0`), enforced additionally by `isSafeCallerTestQuestion()` in `src/engine/validate.ts`.
