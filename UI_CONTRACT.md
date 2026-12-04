# UI Contract (Frozen Frontend)

This document records the exact TypeScript contracts, DOM slots, and behavioral invariants that the frozen `promptwars-template/` UI consumes. **No UI component files (`src/components/*`, `src/App.tsx`, `src/index.css`, `index.html`) may be redesigned, restyled, or restructured.** All backend/engine outputs MUST map cleanly into this contract via `src/engine/present.ts`.

## 1. Core Result Contract (`src/types/analysis.ts`)

### `AnalysisResult` (consumed by `App.tsx`, `LiveVerdictCard.tsx`, `ActionDrawer.tsx`, `DynamicStatusIsland.tsx`)
| Field | Type | UI Consumer & Constraints |
|---|---|---|
| `id` | `string` | `LiveVerdictCard` (`key={result.id}`), resets hold-confirm/copy/TTS on change |
| `severity` | `'safe' \| 'caution' \| 'high'` | Badge color/icon (`severityBadge[result.severity]`), `CircularProgressRing` stroke (`#418B5C` / `#FE9C1A` / `#E14322`), calming callout styling, `DynamicStatusIsland` dot/label, `ActionDrawer` focus badge |
| `score` | `number` (`0..100`) | `CircularProgressRing` clamps `0..100` and renders integer inside ring |
| `headline` | `string` | `LiveVerdictCard` H3, `ActionDrawer` focus H2, `handleCopySummary`, `handleToggleSpeak` |
| `plainSummary` | `string` | `LiveVerdictCard` body paragraph, `handleCopySummary`, `handleToggleSpeak` |
| `calmingInstruction` | `string` | `LiveVerdictCard` calming callout box, `ActionDrawer` focus view body, fallback step detail, `handleCopySummary`, `handleToggleSpeak` |
| `signals` | `SignalTile[]` (rendered up to 3) | `LiveVerdictCard` 3-column grid (`label`, `value`, `tone`: `'safe' \| 'caution' \| 'danger' \| 'neutral'`) |
| `detectedReasons` | `string[]` | `LiveVerdictCard` bullet list (`key={reason}` — **MUST be unique strings** to avoid React key collision!) |
| `recommendedActions` | `GuidedActionStep[]` | `ActionDrawer` step-by-step carousel (`title`, `detail`, optional `actionLabel`, `href`). Note: currently `ActionDrawer` renders `currentStep.title` and `currentStep.detail` (not clickable `href` yet). |
| `cooldownSeconds` | `number` | `App.tsx` initializes `cooldownLeft`. `LiveVerdictCard` and `ActionDrawer` focus view show timer when `> 0`. `DynamicStatusIsland` shows `Calm pause active · MM:SS` when `> 0` and severity is `high` or `caution`. |
| `technicalDetails` | `TechnicalDetails` | `LiveVerdictCard` "Inspect Technical Details" modal (`modelUsed`, `latencyMs`, `payloadSha256`, `inputMode`, `rawReasoning`) |
| `isPreviewMode` | `boolean` | `LiveVerdictCard` tag pill: `t.previewModeTag` when `true`, `t.liveAiTag` when `false` |

### Extra Engine Metadata (Optional Fields)
The presenter adapter (`src/engine/present.ts`) maps rich engine fields (`FinalResult`: `situation`, `tactics`, `observations`, `deepfakeAssessment`, `testQuestions`, `doNow`, `dont`, `contacts`, `familyShareText`, `missingInfo`, `source`, `degraded`, `degradedReason`, `packId`) into:
- The existing visible slots (`headline`, `plainSummary`, `calmingInstruction`, `signals` [3 tiles], `detectedReasons` [plain-language reasons including honest media/evidence-gap notes and deepfake cues when relevant], `recommendedActions` [guided steps including immediate stop/action, verification test questions, official contacts, and ready-to-share family text]),
- `technicalDetails.rawReasoning` (includes source label, degraded status/reason, situation, tactics, deepfake assessment limits, missingInfo, SHA/audit info),
- Optional additive fields on `AnalysisResult` (`engineMeta?: ...`) that existing UI ignores without error while tests/evals/copy-summary/action steps can inspect them.

## 2. Composer & Media Input Contract

- `runAnalysis(payload: AnalyzePayload): Promise<AnalysisResult>` in `src/lib/apiClient.ts`
  - `payload.text: string`
  - `payload.language: 'en' | 'hinglish' | 'hi'`
  - `payload.attachments: MediaAttachment[]` (`id`, `kind: 'image'|'audio'|'video'|'text'`, `name`, `mimeType`, `sizeBytes`, `base64Data?`, `previewUrl?`, `videoFrames?`, `durationSec?`, `textSnippet?`; may have optional `transcript?` / `audioBase64?` / `audioMimeType?` / `videoInlineUnderCap?`)
- `src/lib/mediaUtils.ts` exports (MUST be preserved):
  - `fileToBase64(file: File): Promise<string>`
  - `extractVideoFrames(file: File, maxFrames?: number): Promise<{ frames: string[]; durationSec: number; posterUrl: string }>`
  - `sha256Payload(rawInput: string): Promise<string>`
  - `formatBytes(bytes: number): string`
  - `formatTimer(totalSeconds: number): string`
  - `useVoiceRecorder(onRecorded: (attachment: MediaAttachment) => void)`
  - `useVoiceReader()`

## 3. Domain & i18n Config Contract (`src/config/domain.ts`, `src/config/i18n.ts`)

- `APP_CONFIG`: `{ brandName, quickSupportHref, defaultCooldownSeconds }`
- `TEMPLATE_PRESETS`: `PresetSample[]` (3 chips: `high`, `caution`, `safe`)
- `PRIVACY_SCOPES`: `PrivacyScopeItem[]` (3 toggles)
- `GUIDANCE_ITEMS`: `GuidanceItem[]` (4 FAQ cards)
- `DEFAULT_SYSTEM_PROMPT`, `buildDomainPrompt(language: LanguageCode): string`
- `COPY`: `Record<LanguageCode, CopyBundle>` in `src/config/i18n.ts`

## 4. UI Invariants Verified by Regression Suite

1. Zero console errors and zero uncaught page errors.
2. Zero failed network requests (HTTP >= 400 or requestfailed).
3. Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) at `1280x800`, `1720x1080`, and `390x844`.
4. All 3 languages (`en`, `hinglish`, `hi`) and all 3 result states (`safe`, `caution`, `high`) render cleanly with identical layout structure to the baseline.
5. `detectedReasons` items are deduplicated so React `key={reason}` never warns.
