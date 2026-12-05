import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCode2,
  ListChecks,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { COPY } from '../config/i18n';
import { formatTimer, useVoiceReader } from '../lib/mediaUtils';
import { buildReadAloudScript } from '../lib/readAloud';
import type { AnalysisResult } from '../types/analysis';

interface LiveVerdictCardProps {
  isChecking: boolean;
  checkingStep: number;
  result: AnalysisResult | null;
  errorMessage: string | null;
  cooldownLeft: number;
  cooldownPaused: boolean;
  onToggleCooldownPause: () => void;
  onResetCooldown: () => void;
  onOpenDrawer: () => void;
  onOpenFocus: () => void;
}

function CircularProgressRing({
  score,
  severity,
}: {
  score: number;
  severity: AnalysisResult['severity'];
}) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    severity === 'high' ? '#E14322' : severity === 'caution' ? '#FE9C1A' : '#418B5C';

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="5"
        />
        <motion.circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </svg>
      <span className="font-mono-meta absolute text-sm font-medium text-white">{clamped}</span>
    </div>
  );
}

function HoldConfirmButton({
  label,
  doneLabel,
  hint,
  confirmed,
  onConfirmed,
}: {
  label: string;
  doneLabel: string;
  hint: string;
  confirmed: boolean;
  onConfirmed: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<number | null>(null);

  const stopHold = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (!confirmed) {
      setProgress(0);
    }
  };

  useEffect(() => stopHold, []);

  const startHold = () => {
    if (confirmed || intervalRef.current !== null) return;
    const started = Date.now();
    const durationMs = 1200;
    intervalRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        onConfirmed();
      }
    }, 30);
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onBlur={stopHold}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!e.repeat) startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            stopHold();
          }
        }}
        aria-pressed={confirmed}
        className={`touch-target relative w-full cursor-pointer overflow-hidden rounded-[8px] px-4 text-sm font-medium transition-colors select-none ${
          confirmed
            ? 'border border-[#418B5C] bg-[#418B5C]/25 text-[#E2F78C]'
            : 'bg-[#418B5C] text-white hover:bg-[#1D6C3A]'
        }`}
      >
        {!confirmed && (
          <span
            aria-hidden="true"
            style={{ width: `${progress}%` }}
            className="absolute inset-y-0 left-0 bg-white/25 transition-[width] duration-75"
          />
        )}
        <span className="relative z-10 inline-flex items-center gap-2">
          {confirmed && <Check className="h-4 w-4" aria-hidden="true" />}
          {confirmed ? doneLabel : label}
        </span>
      </button>
      <p className="text-[11px] text-white/55">{hint}</p>
    </div>
  );
}

function formatUnknownMeta(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => formatUnknownMeta(item))
      .filter(Boolean)
      .join('\n- ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('whatHappened' in obj) {
      const lines = [
        obj.whatHappened ? `What: ${String(obj.whatHappened)}` : '',
        obj.when ? `When: ${String(obj.when)}` : '',
        obj.channel ? `Channel: ${String(obj.channel)}` : '',
        obj.claimedIdentity ? `Claimed Identity: ${String(obj.claimedIdentity)}` : '',
        obj.amountMentioned ? `Amount: ${String(obj.amountMentioned)}` : '',
        obj.upiOrBankRef ? `UPI/Bank Ref: ${String(obj.upiOrBankRef)}` : '',
        obj.callerDetails ? `Caller/Contact: ${String(obj.callerDetails)}` : '',
        Array.isArray(obj.maskedSensitiveDigits) && obj.maskedSensitiveDigits.length
          ? `Masked PII: ${obj.maskedSensitiveDigits.map(String).join(', ')}`
          : '',
        Array.isArray(obj.evidenceList) && obj.evidenceList.length
          ? `Evidence: ${obj.evidenceList.map(String).join(', ')}`
          : '',
      ].filter(Boolean);
      return lines.join('\n');
    }
    if (Array.isArray(obj.items)) {
      return (obj.items as Array<Record<string, unknown>>)
        .map((it) =>
          `[${String(it.verdict || 'info').toUpperCase()}] ${String(it.target || '')} — ${String(it.reason || '')}`.trim(),
        )
        .filter(Boolean)
        .join('\n- ');
    }
    if (Array.isArray(obj.turns) && obj.turns.length) {
      return (obj.turns as Array<Record<string, unknown>>)
        .map((turn) => `Step ${String(turn.step || '')} (${String(turn.summary || '')}): "${String(turn.excerpt || '')}"`)
        .join('\n- ');
    }
    if (typeof obj.label === 'string' && typeof obj.whyUsed === 'string') {
      return `${obj.label}: ${obj.whyUsed}`;
    }
    if (typeof obj.howTheyContact === 'string' && typeof obj.neverAsk === 'string') {
      return `${obj.claimedLabel ? `${String(obj.claimedLabel)}: ` : ''}${obj.howTheyContact} ${obj.neverAsk}`;
    }
    const textKeys = [
      'summaryLine',
      'summary',
      'headline',
      'rule',
      'explanation',
      'takeaway',
      'message',
      'warning',
      'detail',
      'title',
    ];
    const parts: string[] = [];
    for (const k of textKeys) {
      if (typeof obj[k] === 'string' && obj[k]) parts.push(String(obj[k]));
    }
    if (parts.length > 0) return parts.join(' — ');
    return Object.entries(obj)
      .filter(([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(' | ');
  }
  return '';
}

function buildCopySummaryText(result: AnalysisResult, severityLabel: string): string {
  const sections: string[] = [
    `${result.headline} (${severityLabel})`,
    result.plainSummary,
    result.calmingInstruction,
  ];

  if (result.detectedReasons.length > 0) {
    sections.push(`What stood out:\n- ${result.detectedReasons.join('\n- ')}`);
  }

  const meta = (result.engineMeta || {}) as Record<string, unknown>;
  const extras = (meta.extras && typeof meta.extras === 'object' ? meta.extras : {}) as Record<string, unknown>;
  const pickMeta = (...keys: string[]): unknown => {
    for (const k of keys) {
      if (meta[k] !== undefined && meta[k] !== null) return meta[k];
      if (extras[k] !== undefined && extras[k] !== null) return extras[k];
    }
    return undefined;
  };

  const actions = result.recommendedActions || [];
  const usedTitles = new Set<string>();
  const pickAction = (rx: RegExp) => {
    const matches = actions.filter((a) => !usedTitles.has(a.title) && rx.test(a.title));
    matches.forEach((m) => usedTitles.add(m.title));
    return matches;
  };

  const exitLinesMeta = formatUnknownMeta(pickMeta('exitLines', 'exitScripts'));
  const exitActions = pickAction(/exit lines|polite sentences/i);
  if (exitLinesMeta || exitActions.length > 0) {
    const lines = exitLinesMeta
      ? [`- ${exitLinesMeta}`]
      : exitActions.map((a) => a.detail);
    sections.push(`Exit Lines:\n${lines.join('\n')}`);
  }

  const domainMeta = formatUnknownMeta(pickMeta('domainXray', 'domainXRay'));
  const playbookMeta = formatUnknownMeta(pickMeta('playbook', 'scamPlaybook'));
  const hookAnatomyMeta = formatUnknownMeta(pickMeta('hookAnatomy'));
  const authorityMeta = formatUnknownMeta(pickMeta('authorityCheck', 'authorityReality'));
  const mismatchRaw = pickMeta('identityChannelMismatch') as { detected?: boolean } | undefined;
  const mismatchMeta = mismatchRaw?.detected ? formatUnknownMeta(mismatchRaw) : '';
  const timelineRaw = pickMeta('escalationTimeline') as { detected?: boolean } | undefined;
  const timelineMeta = timelineRaw?.detected ? formatUnknownMeta(timelineRaw) : '';
  const moneyRaw = pickMeta('moneyDirectionCheck') as { triggered?: boolean } | undefined;
  const moneyMeta = moneyRaw?.triggered ? formatUnknownMeta(moneyRaw) : '';

  const hookTakeaways = [
    domainMeta,
    playbookMeta,
    moneyMeta,
    mismatchMeta,
    authorityMeta,
    hookAnatomyMeta,
    timelineMeta,
  ].filter(Boolean);
  const hookActions =
    hookTakeaways.length > 0
      ? []
      : pickAction(/x-?ray|playbook|hook|authority|mismatch|timeline|money-direction/i);

  if (hookTakeaways.length > 0 || hookActions.length > 0) {
    const lines = [
      ...hookTakeaways.map((item) => `- ${item}`),
      ...hookActions.map((a) => `${a.title}: ${a.detail}`),
    ];
    sections.push(`Domain X-Ray & Hook Takeaways:\n${lines.join('\n')}`);
  }

  const forwardMeta = formatUnknownMeta(pickMeta('forwardSafeWarning', 'forwardWarning'));
  const forwardActions = pickAction(/forward-?safe/i);
  if (forwardMeta || forwardActions.length > 0) {
    const lines = forwardMeta ? [forwardMeta] : forwardActions.map((a) => a.detail);
    sections.push(`Forward-Safe Warning:\n${lines.join('\n')}`);
  }

  const reportMeta = result.severity !== 'safe' ? formatUnknownMeta(pickMeta('reportDraft')) : '';
  const reportActions = pickAction(/report draft/i);
  if (reportMeta || reportActions.length > 0) {
    const lines = reportMeta ? [reportMeta] : reportActions.map((a) => a.detail);
    sections.push(`PII-Masked Report Draft:\n${lines.join('\n')}`);
  }

  sections.push(`SHA-256: ${result.technicalDetails.payloadSha256}`);
  return sections.filter(Boolean).join('\n\n');
}

export function LiveVerdictCard({
  isChecking,
  checkingStep,
  result,
  errorMessage,
  cooldownLeft,
  cooldownPaused,
  onToggleCooldownPause,
  onResetCooldown,
  onOpenDrawer,
  onOpenFocus,
}: LiveVerdictCardProps) {
  const t = COPY;
  const prefersReduced = useReducedMotion();
  const voice = useVoiceReader();
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [holdConfirmed, setHoldConfirmed] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

  useEffect(() => {
    setHoldConfirmed(false);
    setCopied(false);
    setTtsNotice(null);
    voice.clearUnavailable();
    voice.stop();
  }, [result?.id, voice.stop, voice.clearUnavailable]);

  useEffect(() => {
    if (isChecking) {
      voice.stop();
    }
  }, [isChecking, voice.stop]);

  useEffect(() => {
    if (voice.unavailableMessage) {
      setTtsNotice(voice.unavailableMessage);
    }
  }, [voice.unavailableMessage]);

  const handleCopySummary = async () => {
    if (!result) return;
    const summaryText = buildCopySummaryText(result, t.severityBadge[result.severity]);
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleSpeak = () => {
    if (!result) return;
    if (voice.isSpeaking) {
      voice.stop();
      return;
    }
    setTtsNotice(null);
    const script = buildReadAloudScript(result);
    void voice.speak(script).then((ok) => {
      if (!ok) {
        setTtsNotice(t.ttsUnsupported);
      }
    });
  };

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      aria-busy={isChecking}
      className="rounded-[16px] border border-white/12 bg-[#1F1F1F] p-4 sm:p-5"
    >
      <AnimatePresence mode="wait">
        {/* Error State */}
        {errorMessage && (
          <motion.div
            key="verdict-error"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="rounded-[10px] border border-[#E14322]/40 bg-[#E14322]/15 p-4 text-[#FFC3DF]"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-medium">{errorMessage}</p>
            </div>
          </motion.div>
        )}

        {/* Idle State */}
        {!errorMessage && !isChecking && !result && (
          <motion.div
            key="verdict-idle"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#418B5C]/20 text-[#E2F78C]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-mono-meta text-[11px] uppercase tracking-wider text-white/60">
                {t.idleBadge}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/12 bg-[#282828] px-2.5 py-1 text-[11px] font-medium text-[#E2F78C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#418B5C]" />
              {t.idleTag}
            </span>
          </div>

          <div className="space-y-1">
            <h3 className="font-serif-editorial text-2xl text-white sm:text-3xl">{t.idleTitle}</h3>
            <p className="text-sm leading-relaxed text-white/65">{t.idleSubtitle}</p>
          </div>

          <ul className="space-y-2 pt-1">
            {[t.step1Label, t.step2Label, t.step3Label].map((label, idx) => (
              <li
                key={label}
                className="flex items-center gap-3 rounded-[10px] border border-white/10 bg-[#181818] px-3.5 py-2.5 text-xs text-white/85"
              >
                <span className="font-mono-meta flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border border-white/15 bg-[#282828] text-[10px] text-white/70">
                  {idx + 1}
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>

          <p className="rounded-[10px] border border-white/10 bg-[#252525] px-3.5 py-2.5 text-xs text-white/60">
            {t.idleFootnote}
          </p>
        </motion.div>
        )}

        {/* Checking State */}
        {!errorMessage && isChecking && (
          <motion.section
            key="verdict-checking"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            aria-live="polite"
            className="space-y-4"
          >
          <div>
            <p className="text-shimmer font-serif-editorial text-2xl sm:text-3xl">
              {t.checkingHeading}
            </p>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">{t.checkingSub}</p>
          </div>

          <ul className="space-y-2.5">
            {[t.step1Label, t.step2Label, t.step3Label].map((label, idx) => {
              const stepNum = idx + 1;
              const done = checkingStep > stepNum;
              const active = checkingStep === stepNum;
              return (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-[10px] border border-white/10 bg-[#181818] px-3.5 py-2.5"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-xs font-medium ${
                      done
                        ? 'bg-[#418B5C] text-white'
                        : active
                          ? 'border border-[#E2F78C] text-[#E2F78C]'
                          : 'border border-white/15 text-white/45'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : stepNum}
                  </span>
                  <span
                    className={`text-xs sm:text-sm ${
                      done || active ? 'text-white' : 'text-white/50'
                    }`}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </motion.section>
        )}

        {/* Active Persistent Verdict */}
        {!errorMessage && !isChecking && result && (
          <motion.section
            key={result.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            aria-live="polite"
            className="space-y-4"
          >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium ${
                  result.severity === 'high'
                    ? 'border-[#E14322]/50 bg-[#E14322]/20 text-[#FFC3DF]'
                    : result.severity === 'caution'
                      ? 'border-[#FE9C1A]/50 bg-[#FE9C1A]/20 text-[#FFE262]'
                      : 'border-[#418B5C]/50 bg-[#418B5C]/25 text-[#E2F78C]'
                }`}
              >
                {result.severity === 'high' ? (
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                ) : result.severity === 'caution' ? (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t.severityBadge[result.severity]}
              </span>

              <span className="font-mono-meta rounded-[6px] border border-white/12 bg-[#282828] px-2 py-1 text-[10px] uppercase text-white/65">
                {result.isPreviewMode ? t.previewModeTag : t.liveAiTag}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleSpeak}
              aria-pressed={voice.isSpeaking}
              aria-label={voice.isSpeaking ? 'Stop reading aloud' : 'Read verdict aloud'}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors ${
                voice.isSpeaking
                  ? 'border-[#E2F78C] bg-[#E2F78C] text-[#1B1B1B]'
                  : 'border-white/15 bg-[#282828] text-white hover:border-[#E2F78C]'
              }`}
            >
              {voice.isSpeaking ? (
                <VolumeX
                  className={`h-3.5 w-3.5 ${prefersReduced ? '' : 'animate-pulse'}`}
                  aria-hidden="true"
                />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E2F78C]" aria-hidden="true" />
              )}
              {voice.isSpeaking ? t.stopSpeakBtn : t.speakBtn}
            </button>
          </div>

          {ttsNotice && (
            <p role="status" aria-live="polite" className="text-xs text-white/65">
              {ttsNotice}
            </p>
          )}

          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-serif-editorial text-2xl leading-tight text-white sm:text-3xl">
                {result.headline}
              </h3>
              <p className="text-xs leading-relaxed text-white/70 sm:text-sm">
                {result.plainSummary}
              </p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <CircularProgressRing score={result.score} severity={result.severity} />
              <span className="font-mono-meta text-[10px] uppercase text-white/55">
                {t.scoreLabel}
              </span>
            </div>
          </div>

          {/* Calming Callout */}
          <div
            className={`rounded-[10px] border p-3 text-xs leading-relaxed font-medium sm:text-sm ${
              result.severity === 'high'
                ? 'border-[#E14322]/45 bg-[#E14322]/15 text-[#FFC3DF]'
                : result.severity === 'caution'
                  ? 'border-[#FE9C1A]/45 bg-[#FE9C1A]/15 text-[#FFE262]'
                  : 'border-[#418B5C]/45 bg-[#418B5C]/20 text-[#E2F78C]'
            }`}
          >
            {result.calmingInstruction}
          </div>

          {/* 3-Tile Signal Summary (Staggered Pop-Up) */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {result.signals.map((tile, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24, delay: idx * 0.07 }}
                className="rounded-[10px] border border-white/12 bg-[#171717] p-3 text-white"
              >
                <p className="font-mono-meta text-[10px] uppercase text-white/55">{tile.label}</p>
                <p className="mt-1 text-xs font-semibold break-words sm:text-sm">{tile.value}</p>
              </motion.div>
            ))}
          </div>

          {/* Calm Pause Timer */}
          {result.cooldownSeconds > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#FE9C1A]/35 bg-[#FE9C1A]/10 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#FFE262]" aria-hidden="true" />
                <div>
                  <p className="font-mono-meta text-[10px] uppercase text-white/65">
                    {t.pauseCardTitle}
                  </p>
                  <p className="font-mono-meta text-base font-medium text-white">
                    {formatTimer(cooldownLeft)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleCooldownPause}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-white/15 bg-[#282828] px-2.5 text-xs font-medium text-white hover:border-white/35"
                >
                  {cooldownPaused ? (
                    <Play className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3 w-3" aria-hidden="true" />
                  )}
                  {cooldownPaused ? t.resumeBtn : t.pauseBtn}
                </button>
                <button
                  type="button"
                  onClick={onResetCooldown}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-white/15 bg-[#282828] px-2.5 text-xs font-medium text-white hover:border-white/35"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t.resetBtn}
                </button>
              </div>
            </div>
          )}

          {/* Reasons */}
          <div className="space-y-1.5">
            <h4 className="font-mono-meta text-[11px] uppercase tracking-wider text-white/55">
              {t.reasonsTitle}
            </h4>
            <ul className="space-y-1.5">
              {result.detectedReasons.map((reason, idx) => (
                <motion.li
                  key={reason}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="flex items-start gap-2 rounded-[8px] border border-white/10 bg-[#181818] px-3 py-2 text-xs text-white/85"
                >
                  <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#418B5C]" />
                  <span>{reason}</span>
                </motion.li>
              ))}
            </ul>
          </div>

          {/* Gate + Actions */}
          <div className="space-y-3 rounded-[10px] border border-white/12 bg-[#282828] p-3.5">
            <div className="space-y-0.5">
              <span className="font-mono-meta text-[10px] uppercase tracking-wider text-[#E2F78C]">
                {t.gateLabel}
              </span>
              <p className="text-xs font-medium text-white sm:text-sm">{t.gateTitle}</p>
            </div>

            <HoldConfirmButton
              label={t.holdConfirmBtn}
              doneLabel={t.holdConfirmDone}
              hint={t.holdConfirmHint}
              confirmed={holdConfirmed}
              onConfirmed={() => setHoldConfirmed(true)}
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={onOpenDrawer}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-white/15 bg-[#1F1F1F] px-3 text-xs font-medium text-white hover:border-[#E2F78C]"
              >
                <ListChecks className="h-3.5 w-3.5 text-[#E2F78C]" aria-hidden="true" />
                {t.openDrawerBtn}
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-white/15 bg-[#1F1F1F] px-3 text-xs font-medium text-white hover:border-[#E2F78C]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#E2F78C]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                )}
                {copied ? t.copiedBtn : t.copySummaryBtn}
              </button>

              <button
                type="button"
                onClick={onOpenFocus}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-white/15 bg-[#1F1F1F] px-3 text-xs font-medium text-white hover:border-[#E2F78C]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                {t.openFocusBtn}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setTechOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium text-white/60 hover:bg-white/10 hover:text-white"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.inspectTechBtn}
            </button>
          </div>
        </motion.section>
        )}
      </AnimatePresence>

      {/* Portaled Light-Editorial Technical Details Modal with Animated Pop-Up */}
      {createPortal(
        <AnimatePresence>
          {techOpen && result && (
            <motion.div
              key="tech-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tech-dialog-title"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            >
              <motion.div
                key="tech-modal-card"
                initial={{ opacity: 0, scale: 0.92, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 12 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[16px] border border-black/10 bg-white p-6 text-[#2A3241]"
              >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 id="tech-dialog-title" className="font-serif-editorial text-2xl text-[#2A3241]">
                    {t.techTitle}
                  </h3>
                  <p className="mt-1 text-xs text-[#757A85]">{t.techSubtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTechOpen(false)}
                  aria-label={t.closeBtn}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-black/10 text-[#2A3241] hover:bg-[#F7F7F7]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="rounded-[10px] border border-black/10 bg-[#F7F7F7] p-3">
                  <dt className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                    {t.techModel}
                  </dt>
                  <dd className="font-mono-meta mt-0.5 text-xs font-medium text-[#2A3241]">
                    {result.technicalDetails.modelUsed}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[10px] border border-black/10 bg-[#F7F7F7] p-3">
                    <dt className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                      {t.techLatency}
                    </dt>
                    <dd className="font-mono-meta mt-0.5 text-xs font-medium text-[#2A3241]">
                      {result.technicalDetails.latencyMs} ms
                    </dd>
                  </div>
                  <div className="rounded-[10px] border border-black/10 bg-[#F7F7F7] p-3">
                    <dt className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                      {t.techInputMode}
                    </dt>
                    <dd className="font-mono-meta mt-0.5 text-xs font-medium text-[#2A3241]">
                      {result.technicalDetails.inputMode}
                    </dd>
                  </div>
                </div>
                <div className="rounded-[10px] border border-black/10 bg-[#F7F7F7] p-3">
                  <dt className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                    {t.techHash}
                  </dt>
                  <dd className="font-mono-meta mt-0.5 text-xs break-all text-[#2A3241]">
                    {result.technicalDetails.payloadSha256}
                  </dd>
                </div>
                <div className="rounded-[10px] border border-black/10 bg-[#F7F7F7] p-3">
                  <dt className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                    {t.techReasoning}
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#364153]">
                    {result.technicalDetails.rawReasoning}
                  </dd>
                </div>
              </dl>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
