import { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { COPY } from '../config/i18n';
import type { AnalysisResult, LanguageCode, MediaAttachment } from '../types/analysis';
import { DynamicStatusIsland } from './DynamicStatusIsland';
import { FloatingMascotCubes } from './FloatingMascotCubes';
import { LiveVerdictCard } from './LiveVerdictCard';
import { PopCard, RevealLine, TypewriterMono } from './MotionPrimitives';
import { MultimodalComposer } from './MultimodalComposer';
import { ScrollCurveHorizon } from './ScrollCurveHorizon';

type FocusedZone = 'input' | 'signals' | 'control' | null;

interface DarkPodChapterProps {
  language: LanguageCode;
  text: string;
  onTextChange: (val: string) => void;
  attachments: MediaAttachment[];
  onAddAttachment: (att: MediaAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  onClearAll: () => void;
  onSubmit: (overrideText?: string) => void;
  isChecking: boolean;
  checkingStep: number;
  result: AnalysisResult | null;
  errorMessage: string | null;
  isRecording: boolean;
  recordingSec: number;
  onRecordingStateChange: (recording: boolean, seconds: number) => void;
  cooldownLeft: number;
  cooldownPaused: boolean;
  onToggleCooldownPause: () => void;
  onResetCooldown: () => void;
  onOpenDrawer: () => void;
  onOpenFocus: () => void;
  onTriggerSample: () => void;
}

export function DarkPodChapter(props: DarkPodChapterProps) {
  const { language, onTriggerSample } = props;
  const t = COPY[language];
  const prefersReduced = useReducedMotion();
  const podSectionRef = useRef<HTMLDivElement>(null);
  const [focusedZone, setFocusedZone] = useState<FocusedZone>(null);

  const { scrollYProgress } = useScroll({
    target: podSectionRef,
    offset: ['start end', 'start 0.25'],
  });
  const podScale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);

  const handlePillarEnter = (zone: Exclude<FocusedZone, null>) => {
    setFocusedZone(zone);
  };

  const handlePillarLeave = () => {
    setFocusedZone(null);
  };

  const zoneClass = (zone: Exclude<FocusedZone, null>) => {
    if (!focusedZone) return 'transition-all duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]';
    if (focusedZone === zone) {
      return 'relative z-10 scale-[1.02] rounded-[18px] ring-2 ring-[#E2F78C]/55 bg-[#2f2f2f]/80 shadow-[0_14px_32px_rgba(0,0,0,0.42)] transition-all duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]';
    }
    return 'opacity-35 transition-all duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]';
  };

  const pillarClass = (zone: Exclude<FocusedZone, null>) => {
    if (!focusedZone) return 'transition-opacity duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]';
    return focusedZone === zone
      ? 'opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]'
      : 'opacity-40 transition-opacity duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)]';
  };

  return (
    <div ref={podSectionRef} className="relative bg-white">
      <motion.section
        style={prefersReduced ? undefined : { scale: podScale }}
        className="mx-0 origin-top rounded-t-[28px] bg-[#1B1B1B] px-4 pt-14 pb-10 text-white sm:rounded-t-[56px] sm:px-8 sm:pt-20 sm:pb-16"
      >
        <div className="mx-auto max-w-6xl space-y-14">
          {/* Centered Typewriter Eyebrow + Dust Serif Heading */}
          <div className="mx-auto max-w-3xl space-y-3 text-center">
            <TypewriterMono
              text={t.podEyebrow}
              className="text-xs uppercase tracking-[0.08em] text-white/80"
            />
            <h2 className="font-serif-editorial text-4xl leading-[1.04] tracking-[-0.02em] text-white sm:text-6xl lg:text-[72px]">
              <RevealLine delay={0.05}>
                <span>{t.podHeadingA} </span>
                <span className="italic">{t.podHeadingBItalic} </span>
                <span className="italic text-white/55">{t.podHeadingCFaded}</span>
              </RevealLine>
            </h2>
          </div>

          {/* Folder-Notched Workspace Pod + Interactive 3D Floating Mascots */}
          <PopCard delay={0.08} className="relative">
            <FloatingMascotCubes />

            <div className="inline-flex flex-wrap items-center gap-3 rounded-t-[14px] border-x border-t border-white/15 bg-[#282828] px-4 py-2.5 sm:px-5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#418B5C]" />
              <span className="text-xs font-medium text-white sm:text-sm">{t.podTabLabel}</span>
            </div>

            <div
              className={`rounded-b-[20px] rounded-tr-[20px] border border-white/15 bg-[#252525] p-3 transition-transform duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] sm:rounded-b-[24px] sm:rounded-tr-[24px] sm:p-5 ${
                focusedZone ? 'scale-[0.985]' : 'scale-100'
              }`}
            >
              <div
                className={`mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 ${zoneClass('control')}`}
              >
                <div className="w-full sm:max-w-sm">
                  <DynamicStatusIsland
                    language={language}
                    isRecording={props.isRecording}
                    recordingSec={props.recordingSec}
                    isChecking={props.isChecking}
                    severity={props.result?.severity ?? null}
                    cooldownLeft={props.cooldownLeft}
                  />
                </div>
                <span className="font-mono-meta hidden text-[11px] uppercase tracking-wider text-white/45 sm:inline">
                  MULTIMODAL · TEXT · VOICE · IMAGE · VIDEO
                </span>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
                <div className={`lg:col-span-7 ${zoneClass('input')}`}>
                  <MultimodalComposer
                    language={language}
                    text={props.text}
                    onTextChange={props.onTextChange}
                    attachments={props.attachments}
                    onAddAttachment={props.onAddAttachment}
                    onRemoveAttachment={props.onRemoveAttachment}
                    onClearAll={props.onClearAll}
                    onSubmit={props.onSubmit}
                    isChecking={props.isChecking}
                    onRecordingStateChange={props.onRecordingStateChange}
                  />
                </div>
                <div className={`lg:col-span-5 ${zoneClass('signals')}`}>
                  <LiveVerdictCard
                    language={language}
                    isChecking={props.isChecking}
                    checkingStep={props.checkingStep}
                    result={props.result}
                    errorMessage={props.errorMessage}
                    cooldownLeft={props.cooldownLeft}
                    cooldownPaused={props.cooldownPaused}
                    onToggleCooldownPause={props.onToggleCooldownPause}
                    onResetCooldown={props.onResetCooldown}
                    onOpenDrawer={props.onOpenDrawer}
                    onOpenFocus={props.onOpenFocus}
                  />
                </div>
              </div>
            </div>
          </PopCard>

          {/* 3 Interactive Hairline-Divided Dark Pillars (Hover highlights Pod Zone + dims siblings) */}
          <div
            onPointerLeave={handlePillarLeave}
            className="grid grid-cols-1 gap-8 pt-2 md:grid-cols-3"
          >
            {/* Pillar 1: INPUT */}
            <PopCard delay={0.05} className="relative md:pl-6">
              <div
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') handlePillarEnter('input');
                }}
                onFocus={() => handlePillarEnter('input')}
                onBlur={handlePillarLeave}
                className={`relative space-y-3 border-l border-white/15 pl-5 md:border-l-0 md:pl-0 ${pillarClass('input')}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 left-0 w-[2px] origin-top bg-[#E2F78C] transition-transform duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] md:-left-6 ${
                    focusedZone === 'input' ? 'scale-y-100' : 'scale-y-0'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 -left-6 hidden w-px bg-white/15 md:block"
                />
                <p className="font-mono-meta text-xs uppercase tracking-[0.08em] text-white/50">
                  {t.pillar1Eyebrow}
                </p>
                <h3 className="font-serif-editorial text-3xl leading-[1.1] text-white">
                  {t.pillar1Title}
                </h3>
                <p className="text-sm leading-relaxed text-white/65">{t.pillar1Desc}</p>
                <a
                  href="#check"
                  data-tick-hover="arcade"
                  className="dust-link-underline text-sm font-medium text-[#E2F78C] transition-colors hover:text-white"
                >
                  <span>{t.pillar1Link}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </PopCard>

            {/* Pillar 2: SIGNALS */}
            <PopCard delay={0.14} className="relative md:pl-6">
              <div
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') handlePillarEnter('signals');
                }}
                onFocus={() => handlePillarEnter('signals')}
                onBlur={handlePillarLeave}
                className={`relative space-y-3 border-l border-white/15 pl-5 md:border-l-0 md:pl-0 ${pillarClass('signals')}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 left-0 w-[2px] origin-top bg-[#E2F78C] transition-transform duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] md:-left-6 ${
                    focusedZone === 'signals' ? 'scale-y-100' : 'scale-y-0'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 -left-6 hidden w-px bg-white/15 md:block"
                />
                <p className="font-mono-meta text-xs uppercase tracking-[0.08em] text-white/50">
                  {t.pillar2Eyebrow}
                </p>
                <h3 className="font-serif-editorial text-3xl leading-[1.1] text-white">
                  {t.pillar2Title}
                </h3>
                <p className="text-sm leading-relaxed text-white/65">{t.pillar2Desc}</p>
                <button
                  type="button"
                  data-tick-hover="arcade"
                  onClick={onTriggerSample}
                  className="dust-link-underline cursor-pointer text-sm font-medium text-[#E2F78C] transition-colors hover:text-white"
                >
                  <span>{t.pillar2Link}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </PopCard>

            {/* Pillar 3: CONTROL */}
            <PopCard delay={0.23} className="relative md:pl-6">
              <div
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') handlePillarEnter('control');
                }}
                onFocus={() => handlePillarEnter('control')}
                onBlur={handlePillarLeave}
                className={`relative space-y-3 border-l border-white/15 pl-5 md:border-l-0 md:pl-0 ${pillarClass('control')}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 left-0 w-[2px] origin-top bg-[#E2F78C] transition-transform duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] md:-left-6 ${
                    focusedZone === 'control' ? 'scale-y-100' : 'scale-y-0'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 -left-6 hidden w-px bg-white/15 md:block"
                />
                <p className="font-mono-meta text-xs uppercase tracking-[0.08em] text-white/50">
                  {t.pillar3Eyebrow}
                </p>
                <h3 className="font-serif-editorial text-3xl leading-[1.1] text-white">
                  {t.pillar3Title}
                </h3>
                <p className="text-sm leading-relaxed text-white/65">{t.pillar3Desc}</p>
                <a
                  href="#privacy"
                  data-tick-hover="arcade"
                  className="dust-link-underline text-sm font-medium text-[#E2F78C] transition-colors hover:text-white"
                >
                  <span>{t.pillar3Link}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </PopCard>
          </div>
        </div>
      </motion.section>

      {/* Scroll-Velocity Reactive Convex Horizon Curve */}
      <ScrollCurveHorizon />
    </div>
  );
}
