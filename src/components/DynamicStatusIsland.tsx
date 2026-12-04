import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, AlertTriangle, CheckCircle2, ChevronDown, Clock, Mic, Shield } from 'lucide-react';
import { COPY } from '../config/i18n';
import { formatTimer } from '../lib/mediaUtils';
import type { LanguageCode, SeverityLevel } from '../types/analysis';

interface DynamicStatusIslandProps {
  language: LanguageCode;
  isRecording: boolean;
  recordingSec: number;
  isChecking: boolean;
  severity: SeverityLevel | null;
  cooldownLeft: number;
}

export function DynamicStatusIsland({
  language,
  isRecording,
  recordingSec,
  isChecking,
  severity,
  cooldownLeft,
}: DynamicStatusIslandProps) {
  const [expanded, setExpanded] = useState(false);
  const t = COPY[language];

  let label = t.islandReady;
  let dotColor = '#418B5C';
  let Icon = Shield;

  if (isRecording) {
    label = `${t.islandListening} · ${formatTimer(recordingSec)}`;
    dotColor = '#E14322';
    Icon = Mic;
  } else if (isChecking) {
    label = t.islandChecking;
    dotColor = '#1C91FF';
    Icon = Activity;
  } else if (severity === 'high') {
    label = cooldownLeft > 0 ? `${t.islandPause} · ${formatTimer(cooldownLeft)}` : t.islandHigh;
    dotColor = '#E14322';
    Icon = cooldownLeft > 0 ? Clock : AlertTriangle;
  } else if (severity === 'caution') {
    label = cooldownLeft > 0 ? `${t.islandPause} · ${formatTimer(cooldownLeft)}` : t.islandCaution;
    dotColor = '#FE9C1A';
    Icon = Clock;
  } else if (severity === 'safe') {
    label = t.islandSafe;
    dotColor = '#418B5C';
    Icon = CheckCircle2;
  }

  return (
    <motion.div
      layout
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="overflow-hidden rounded-[10px] border border-white/15 bg-[#1F1F1F] text-white"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-1.5 text-left"
      >
        <span className="flex items-center gap-2 text-[11px] font-medium">
          <span
            style={{ backgroundColor: dotColor }}
            className="h-2 w-2 shrink-0 rounded-full"
          />
          <Icon className="h-3.5 w-3.5 shrink-0 text-white/75" aria-hidden="true" />
          <span className="font-mono-meta tracking-wide uppercase">{label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-white/60 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-white/10 px-3 py-2 text-[11px] leading-relaxed text-white/70"
          >
            {t.islandExpandedHint}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
