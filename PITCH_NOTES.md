# 3-Minute Live Pitch Script & Fallback Plan

## 3-Minute Pitch Flow

### 0:00 – 0:40 | The Real User Moment (Empathy + Stakes)
> "Imagine your parent gets a video call at 2 PM from someone in a police uniform saying you've been arrested with a drug parcel—'stay on camera, tell nobody, transfer ₹50,000 in 10 minutes.' When someone is terrified and non-technical, they can't read a cybersecurity dashboard. **Calm Shield** meets them in the moment: zero login, one big input box or speakerphone mic button, and English, Hinglish, or Hindi read aloud."

### 0:40 – 1:45 | Live Scam Demo + Safe Control (No Cry-Wolf!)
1. **Live Scam Input (High):** Click the High Risk sample (or paste/speak live in Hindi/Hinglish).
   - Point out: **90-second Calm Pause timer** + **Hold-to-Confirm 1.2s gate** (prevents panic taps).
   - Point out the **2 Verification Questions** in *Guided Steps*:
     1. A private memory question not on social media, and
     2. Hang up and call back on a **saved number / card-back number**.
   - Point out **Hard-Coded Indian Channels**: `1930` Helpline, `cybercrime.gov.in`, `Sanchar Saathi Chakshu`, and RBI's 3-working-day reporting rule—never invented by the LLM.
   - Point out **Honest Deepfake Handling**: we never claim "99% fake"—if audio is missing from video frames, it explicitly says *cannot assess voice* and prioritizes behavioral coercion cues.
2. **Live Safe Control (Zero False Alarms):** Click the **Safe Control** bank debit alert.
   - Show it stays **Looks Safe** (score < 20, 0s pause). *"A tool that cries wolf on every OTP or bank SMS gets uninstalled. Our calibration guard keeps routine alerts calm."*

### 1:45 – 2:35 | Agentic Architecture & Technical Proof
- Click **Inspect Technical Details**: show `modelUsed` (`gemini-3.8-flash`), `source` tag, real `SHA-256` payload digest, `latencyMs`, and `rawReasoning`.
- Summarize the **Never-Fail Pipeline**:
  - Gemini 3.8 Flash primary -> verified fallback chain -> deterministic isomorphic rules engine (`rules` server / `rules-local` browser) -> **always returns a calm answer, never crashes**.
  - Prompt-injection wrapping (`<untrusted_data>`), phone/URL whitelist scrubber, and 88-case 3-mode eval (`0%` false-high, `0%` scam miss).

### 2:35 – 3:00 | Honest Limits & Close
> "We don't claim magical deepfake certainty—compressed WhatsApp calls and real AI clones share artifacts, so we pair weak media cues with out-of-band human verification. Calm Shield turns panic into a 90-second pause and safe action."

---

## Live Demo Failure Fallback Plan (Wi-Fi / API Down)
1. **Automatic zero-crash protection:** If Wi-Fi drops or `/api/analyze` fails/times out, `apiClient.ts` silently executes the exact same deterministic signal & rules engine locally (`source: rules-local`) within < 20ms—the UI never shows an error screen.
2. **Pre-recorded clip backup:** Keep 1 short MP4/WAV scam clip (< 5 MB) in a desktop folder for offline file upload demo if mic permission is tricky in the auditorium.
3. **Never touch UI live on stage:** Do all testing before 13:45 IST and tag `sub-2-known-good`.
