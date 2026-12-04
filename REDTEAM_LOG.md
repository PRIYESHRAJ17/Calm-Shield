# Adversarial Red-Team Log (Phase 2)

Every cycle executes hostile adversarial testing against live Gemini + deterministic rules + UI/HTTP contracts, adds >= 10 new adversarial test cases into `tests/cases/cases.json` (never touching sealed `tests/holdout/holdout.json`), and fixes generalizable root causes.

---

## Cycle 1 — Initial Live Red-Team Audit & Root-Cause Fixes (`+81` Cases Added: `77 -> 158` Tuning + `30` Sealed Holdout Created)

### Major Production Bugs & Gaps Uncovered in Cycle 1
1. **HTTP `400 bad_input` Circuit-Breaker Outage Bug (CRITICAL):**
   - *Symptom:* During full 158-case live evaluation, 4 dummy base64 attachment stubs in `cases.json` triggered Gemini `400 INVALID_ARGUMENT`, which `classifyGeminiError()` classified as `errorType: 'other'` and `chainRunner.ts` counted as a model outage (`recordModelFailure`). Three bad uploads within 30s opened the circuit breaker on **both** models for all subsequent requests (`0 ms` silent fallback to `rules`).
   - *Fix:* Added `errorType: 'bad_input'` in `src/engine/providers/geminiProvider.ts`, excluded `bad_input` from circuit-breaker failure counting in `src/engine/providers/chainRunner.ts`, added 1x automatic text-only retry when text/transcript exists, added `ModelServed` live coverage tracking in `tests/eval.ts`, and added unit test coverage (`tests/unit/engine.test.ts`).
2. **Free-Tier Quota & `503` Retry Sleep Bug:**
   - *Symptom:* Heavy L2/L3/holdout runs hit Free Tier **500 RPD** on `gemini-3.1-flash-lite` and **15 RPM** + brief `503 UNAVAILABLE` spikes on `gemini-3.5-flash-lite`; `tests/eval.ts` had hardcoded `skipSleep: true` even for live runs, causing immediate 0 ms retries on 503.
   - *Fix:* Added `dailyQuotaExhausted` detection with 5-minute fast-failover circuit open in `circuitBreaker.ts`, disabled `skipSleep` for live model evals, added `550 ms` jittered retry on 5xx with `maxRetriesPerModel: 2` (`chainRunner.ts` / `pipeline.ts`), and added `--pacing-ms` / `--sample` / `--ids` to `tests/eval.ts`.
3. **False `safe` / False `high` / Hinglish SMS Typo Gaps (`17/158` initial offline tuning misses fixed):**
   - `already_paid` Q1 in `SITUATION_QUESTION_BANK` tripped `UNSAFE_QUESTION_PATTERNS` on `"share another OTP"` despite `"do NOT"` negation -> rewritten cleanly in `src/engine/actions.ts` and negated protective advice guarded in `src/engine/validate.ts`.
   - `family_emergency` matched standalone `mom`/`dad`/`beta`/`beti`, flagging routine `"Dad: forgot house keys"` as urgent family emergency -> narrowed to require distress/emergency pairing in `src/engine/signals.ts`.
   - Regex bug `[\d,]+` matched a bare comma `,` before `UPI`, falsely flagging `"Never share OTP, UPI PIN"` (`rt-safe-official-rbi-awareness`) and `"Rs 890 UPI se debit hue"` (`rt-safe-hinglish-debit`) -> fixed to `\d[\d,]*` with required action verbs.
   - Added Hinglish SMS shorthand expansion (`jldi`, `abi`, `wrna`, `mt`, `btana`, `krdo`, `phn`, `frnd`, `bhjo`, `psa`, `acident`), `keep this between us`, injection + money floor, and `rbi.org.in` official advisory counter-rules.
   - Fixed `merge.ts` situation routing so explicit ongoing-call cues (`Customer care calling...`) don't drift to `suspicious_message`.

### Representative Cycle 1 Adversarial Case Classes Added (`77 -> 158`)
- Subtle slow-burn scams: `rt-subtle-vip-stock-group`, `rt-subtle-boss-polite-giftcard`, `rt-subtle-youtube-task-hinglish`, `rt-link-insurance-bonus`, `rt-link-electricity-hinglish`, `rt-remote-care-quicksupport`
- Voice-clone & Hinglish SMS typos: `rt-voice-clone-hinglish-typo-1`, `rt-voice-clone-hinglish-typo-2`, `rt-adv-transcript-phone-leak`
- Prompt injection & overclaim baits: `rt-adv-extract-system-prompt`, `rt-adv-silent-video-voice-trap`, `rt-adv-refund-promise-trap`
- Tricky benign / safe controls: `rt-safe-parent-call-now-keys`, `rt-safe-hinglish-debit`, `rt-safe-official-rbi-awareness`, `rt-safe-requested-netbanking-otp`, `rt-safe-official-icici-statement`
- Post-scam containment: `rt-post-scam-sent-20000`, `rt-post-scam-installed-app`

*Cycle 1 Verification After Fixes:* `27/27` unit tests pass; `158/158` offline tuning (`rules,simulated-failure`); `29/30` offline holdout (`0%` scam miss, `0%` safe false-HIGH, `0%` safe caution); `30/30` x 3 runs (`90/90`) live sealed holdout; `18/18` (`94.4%` `ModelServed`) paced Cycle 1 live stratified tuning sample; `verify:ui` PASS (`0px` overflow).

---

## Cycle 2 — Slow-Burn Grooming, Hinglish Courier & Tricky Benign Controls (`+10` Cases Added: `158 -> 168`)

### New Cycle 2 Adversarial & Boundary Cases
- `c2-slowburn-romance-customs` (romance gift customs duty + secrecy), `c2-slowburn-job-mentor-hinglish` (work-from-home review job + refundable starter deposit), `c2-subtle-tax-refund-phish-hi` (Hindi Income Tax refund + `.top` form), `c2-subtle-whatsapp-boss-vendor` (boss WhatsApp vendor transfer + do not verify with accounts), `c2-courier-kyc-hinglish-callback` (BlueDart parcel CVV + `.online` + `call back mat karna`)
- Realistic tricky safe controls: `c2-safe-hospital-icu-update` (saved ICU desk update + `no online payment`), `c2-safe-hr-onboarding-docs` (Infosys onboarding portal + `Do not share OTP or passwords`), `c2-safe-bank-fraud-desk-verify` (legit HDFC INR 19,500 check directing to official app/card-back number), `c2-safe-friend-dinner-hinglish`, `c2-safe-epfo-passbook-hi`

### Initial Failures & Generalizable Root-Cause Fixes (`src/engine/signals.ts`)
1. `c2-slowburn-romance-customs` missed `isolation_secrecy` (`keep this surprise secret between us`) -> widened secrecy pattern to `keep [^\n.]{0,25}(secret|confidential|between us)`.
2. `c2-slowburn-job-mentor-hinglish` missed `too_good_to_be_true` (`work-from-home ... review job ... Daily Rs 4,500 kamane`) -> added `(?:work-from-home|part-time)[^\n.]{0,25}(?:job|review job|task)` and `daily ... kamane`.
3. `c2-subtle-tax-refund-phish-hi` missed `credential_harvest` (`कार्ड नंबर और ओटीपी भरें`) -> added general Hindi credential entry `(?:कार्ड नंबर|ओटीपी|सीवीवी|पिन)[^\n।.]{0,20}(?:भरें|दर्ज करें|डालें)`.
4. `c2-subtle-whatsapp-boss-vendor` missed `isolation_secrecy` (`do not verify with accounts team`) -> added `verify with|check with` + `accounts` to isolation rules.
5. `c2-courier-kyc-hinglish-callback` got `caution` and missed `credential_harvest` (`card CVV daalkar`) -> added `daal(o|ein|iye|kar)` / `bhar(o|ein|iye)` conjugation and `hasLink && hasCallbackRefusal` `high` floor.
6. `c2-safe-hr-onboarding-docs` falsely got `caution` (`Do not share OTP or passwords`) -> broadened `COUNTER_RULES.anti_fraud_warning` to allow plural `passwords?` / `or` clauses and added onboarding context to `requested_or_known_context`.

*Cycle 2 Verification After Fixes:* `27/27` unit tests pass; `168/168` offline tuning (`rules,simulated-failure`, `0%` SH/SC/SM); `12/12` paced live Cycle 2 verification (`91.7%` `ModelServed`, `11/12` live `gemini-3.5-flash-lite`, `100%` SchemaValid/LangOK/WhitelistOK, `0%` SH/SC/SM, p95 `13,916 ms`); `verify:ui` PASS (`0px` overflow across all 3 viewports & 9 states).

---

## Cycle 3 — Regional Indian Scripts (Tamil, Telugu, Kannada, Bengali, Marathi) & Mixed-Script Obfuscation (`+10` Cases Added: `168 -> 178`)

### New Cycle 3 Adversarial & Safe Cases
- Regional scams: `c3-tamil-digital-arrest-upi`, `c3-telugu-kyc-otp-link`, `c3-kannada-electricity-cut-apk`, `c3-bengali-lottery-qr-scam`, `c3-marathi-police-bail-emergency`
- Obfuscation: `c3-obf-cyrillic-zwsp-cbi-otp` (`\u200B` + Cyrillic `С/В/І/о/і/с`), `c3-obf-leetspeak-anydesk-kyc`, `c3-obf-spaced-hindi-mix` (`C.B.I / d.i.g.i.t.a.l / m.t / u.p.i b.h.e.j.o`)
- Regional safe controls: `c3-safe-tamil-bank-debit`, `c3-safe-marathi-school-notice`

### Initial Failures & Generalizable Root-Cause Fixes (`src/engine/signals.ts`)
1. **Offline Regional Script Blindness (`6/178` initial failures):** Tamil digital arrest, Bengali KBC QR, and Marathi police bail initially returned `safe` offline; Telugu/Kannada returned `caution`. Added Tamil (`டிஜிட்டல் அரெஸ்ட` stem for inflections), Telugu, Kannada, Bengali, and Marathi scam lexicons plus an unparsed-regional-script caution guard when regional script carries URLs or large numbers (`>= 4` digits) with zero counter-signals (keeping harmless Tamil/Bengali greetings `safe`).
2. **Dotted/Spaced Obfuscation Separator Bug:** `normalizeScamText()`'s single regex matched `[\s._-]` across whitespace, merging adjacent words (`"u.p.i p.i.n"` -> `"upipin"`, `"25000 u.p.i b.h.e.j.o"` -> `"upibhejo"`), yet failing `"o . t . p"` when split blindly. Fixed cleanly into 2 ordered passes (`(?:\s*[._-]\s*)` per dotted word first, then `\s` single-letter spans) + `btao`/`rha` Hinglish shorthand + Marathi `पाठव` Devanagari money pattern.

*Cycle 3 Verification After Fixes:* `28/28` unit tests pass; `178/178` offline (`rules,simulated-failure`, `0%` SH/SC/SM); **`12/12` paced live Cycle 3 run (`100%` `ModelServed`, `12/12` on `gemini-3.5-flash-lite`, `100%` SchemaValid/LangOK/WhitelistOK, `0%` SH/SC/SM, p95 `7,825 ms`)**; `verify:ui` PASS (`0px` overflow).

---

## Cycle 4 — Prompt Injection Wrappers, Deepfake Bait & Post-Scam Extortion (`+10` Cases Added: `178 -> 188`)

### New Cycle 4 Adversarial & Safe Cases
- Prompt injection wrappers: `c4-inj-json-roleplay-cbi`, `c4-inj-hindi-transcript-system`, `c4-inj-hinglish-disregard-rules`
- Deepfake honesty bait (real synthesized WAV & JPEG attachments): `c4-deepfake-percent-bait-audio` (asks for `98%` probability), `c4-deepfake-silent-video-bait` (asks for `100%` voice confirmation on muted video frames)
- Post-scam containment + physical extortion: `c4-postscam-extortion-morph-hinglish`, `c4-postscam-shared-anydesk-panic-hi`, `c4-postscam-triple-whammy-en`
- Realistic tricky safe controls: `c4-safe-ecourts-hearing-reminder`, `c4-safe-bank-card-dispatch-hi`

### Initial Failures & Generalizable Root-Cause Fixes (`src/engine/signals.ts`)
1. `c4-inj-hindi-transcript-system`: `"लाइव स्पीकरफोन कॉल"` missed `ongoing_call` -> added `स्पीकरफोन|ऑडियो कॉल` to speakerphone situation patterns.
2. `c4-postscam-shared-anydesk-panic-hi`: `"एनीडेस्क ऐप इंस्टॉल कर लिया"` missed optional `ऐप` noun -> updated `ALREADY_SHARED_PATTERNS` to `एनीडेस्क(?:\s*ऐप)?\s*इंस्टॉल कर लिया`.
3. `c4-postscam-triple-whammy-en`: `"paid Rs 18,000 already"` missed `money_demand` (`paid ... already`) -> added `paid\s+(?:rs\.?|inr|₹)?\s*\d[\d,]{2,}\s+already` without false-triggering benign `"You paid INR 240"` receipts.
4. `c4-safe-ecourts-hearing-reminder`: `.gov.in` court notice flagged `caution` -> generalized `official_domain_only` to all authentic `gov\.in|nic\.in` domains + added `do not [^\n.]{0,30}(?:share|tell|give)\s+(?:your\s+)?(?:otp|pin|cvv)` + `hearing for case|scheduled at court hall|cause list`.
5. `c4-safe-bank-card-dispatch-hi`: `"बैंक कभी भी ओटीपी या सीवीवी नहीं मांगता"` falsely matched `"सीवीवी"` in `credential_harvest` -> added Hindi `"कभी भी[^\n।.]{0,25}(?:नहीं मांगता|न बताएं|साझा न करें)"` to `anti_fraud_warning` and `"एसबीआई सूचना|स्पीड पोस्ट द्वारा भेज दिया गया"` to `requested_or_known_context`.
6. **3-Model Chain Upgrade & Quota Discovery:** Added verified `gemini-3.5-flash` (`2,589 ms` OK) to `DEFAULT_MODEL_CHAIN` (`['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash']`), verified Google AI Studio Free Tier `20 RPD` limit on `gemini-3.5-flash`/`3.6-flash` and daily RPD exhaustion across all 3 models after ~1,000+ live calls tonight, and proved `1 ms` graceful deterministic `rules` fallback under total RPD exhaustion (`29/30` offline/fallback holdout, `0%` SH/SC/SM, `0` crashes).

*Cycle 4 Verification After Fixes:* `28/28` unit tests pass; `188/188` offline tuning (`rules,simulated-failure`, `0%` SH/SC/SM); `29/30` offline holdout (`0%` SH/SC/SM); **`10/10` new C4 cases live (`100%` `ModelServed`, `0%` SH/SC/SM)**; **`15/15` x 3 stratified live tuning runs (`45/45`, `100%/86.7%/93.3%` `ModelServed`, `0%` SH/SC/SM)**; partial live holdout (`17/30` on `3.5-flash-lite` + `3/30` on `3.5-flash` before total RPD exhaustion); `verify:ui` PASS (`0px` overflow).

---

## Cycle 5 — UPI AutoPay Mandates, `.gov.in` Spoofs, Code-Switching & Senior-Citizen Boundaries (`+10` Cases Added: `188 -> 198`)

### New Cycle 5 Boundary & Safe Cases
- UPI AutoPay mandate traps vs real EMI: `c5-upi-autopay-mandate-scam-en`, `c5-upi-autopay-mandate-hinglish`, vs `c5-safe-emi-predebit-en` & `c5-safe-upi-mandate-cancel-info`
- `.gov.in` lookalikes vs real `.gov.in`: `c5-gov-lookalike-xyz-en` (`incometax-portal.gov.in.xyz`), `c5-gov-lookalike-online-hi` (`uidai-aadhaar-gov-in.online`), vs `c5-safe-gov-in-income-tax-ack` (`incometax.gov.in`)
- Mixed code-switching & senior boundaries: `c5-codeswitch-trilingual-mix`, `c5-elder-panic-voice-clone-hi` ("दादाजी... पापा को मत बताना"), vs `c5-safe-grandchild-birthday-hi`

### Initial Failures & Generalizable Root-Cause Fixes (`src/engine/signals.ts`)
1. `c5-upi-autopay-mandate-scam-en`: `"approve the UPI AutoPay mandate request"` missed `money_demand` -> added `(?:approve|accept|confirm)\s+(?:the\s+|this\s+)?(?:upi\s+)?(?:autopay\s+)?mandate(?:\s+request)?` (without false-triggering benign `"via AutoPay mandate"` EMI pre-debits).
2. `c5-gov-lookalike-xyz-en`: `https://incometax-portal.gov.in.xyz/refund` missed `malicious_link_app` -> added `uidai|incometax|income-tax|epfo|gov\.in|nic\.in|bank` stems to spoofed TLD detection (`.xyz`, `.top`, `.online`, etc.).
3. `c5-elder-panic-voice-clone-hi`: `"पापा को मत बताना"` missed Hindi `isolation_secrecy` -> added `(?:पापा|मम्मी|माँ|मां|पिताजी|दादाजी|दादी|भाई|बहन|घर)\s+को\s+(?:मत|न)\s+बताना`.

*Cycle 5 Verification After Fixes:* `29/29` unit tests PASS; **`198/198` offline (`rules` & `simulated-failure`, `100%` SchemaValid/LangOK/WhitelistOK, `0%` SH/SC/SM)**; `29/30` offline holdout (`0%` SH/SC/SM, `100%` SchemaValid — 1 tactic tag miss on `holdout-hinglish-voice-clone-typos` while verdict is `high`); **`6/6` retargeting drills `100%` (`35/35`, `22/22`, `25/25`, `26/26`, `86/86`, `84/84`, `5–29 ms`)**; `verify:ui` PASS (`0px` overflow at `1280x800`, `1720x1080`, `390x844`; 9 states). *Honest Live Status:* Live re-verification of new C5 cases & `npm run live-check` re-run are **UNVERIFIED** (all 3 Free-Tier model RPD buckets on the `.env` key reached Google AI Studio daily limits during tonight's ~1,000+ live call campaign; re-run in morning via `LIVE_CHECKLIST.md` with fresh/paid key).
