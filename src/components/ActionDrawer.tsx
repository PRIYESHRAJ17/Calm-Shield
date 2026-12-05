import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, ShieldAlert, X } from 'lucide-react';
import { COPY } from '../config/i18n';
import { formatTimer } from '../lib/mediaUtils';
import type { AnalysisResult, LanguageCode } from '../types/analysis';

interface ActionDrawerProps {
  language: LanguageCode;
  result: AnalysisResult | null;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  focusOpen: boolean;
  onCloseFocus: () => void;
  cooldownLeft: number;
}

export function ActionDrawer({
  language,
  result,
  drawerOpen,
  onCloseDrawer,
  focusOpen,
  onCloseFocus,
  cooldownLeft,
}: ActionDrawerProps) {
  const t = COPY[language];
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  if (!result) return null;

  const steps = result.recommendedActions.length
    ? result.recommendedActions
    : [{ title: result.headline, detail: result.calmingInstruction }];
  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  return createPortal(
    <AnimatePresence>
      {/* Guided Action Drawer */}
      {drawerOpen && (
        <motion.div
          key="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guided-drawer-title"
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            key="drawer-panel"
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="w-full max-w-lg rounded-t-[20px] border border-black/10 bg-white p-6 text-[#2A3241] sm:rounded-[16px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="guided-drawer-title" className="font-serif-editorial text-2xl text-[#2A3241]">
                  {t.drawerTitle}
                </h2>
                <p className="mt-0.5 text-sm text-[#757A85]">{t.drawerSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompleted(false);
                  setStepIndex(0);
                  onCloseDrawer();
                }}
                aria-label={t.closeBtn}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-black/10 text-[#2A3241] hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {completed ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mt-5 space-y-4 rounded-[12px] border border-[#418B5C]/30 bg-[#EAF6EE] p-5 text-[#16522C]"
              >
                <div className="flex items-center gap-2.5 text-sm font-medium">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>{t.drawerCompletedBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCompleted(false);
                    setStepIndex(0);
                    onCloseDrawer();
                  }}
                  className="touch-target w-full cursor-pointer rounded-[8px] bg-[#418B5C] px-5 text-sm font-medium text-white hover:bg-[#1D6C3A]"
                >
                  {t.closeBtn}
                </button>
              </motion.div>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-meta text-xs uppercase text-[#418B5C]">
                    {t.drawerStepOf} {stepIndex + 1} / {steps.length}
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {steps.map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 w-3 rounded-full transition-colors sm:w-4 ${
                          idx <= stepIndex ? 'bg-[#418B5C]' : 'bg-black/10'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={stepIndex}
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                    className="rounded-[12px] border border-black/10 bg-[#F7F7F7] p-5"
                  >
                    <h3 className="font-serif-editorial text-2xl text-[#2A3241]">
                      {currentStep.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#364153]">
                      {currentStep.detail}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={stepIndex === 0}
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                    className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-black/10 px-4 text-sm font-medium text-[#2A3241] disabled:opacity-40"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {t.drawerPrev}
                  </button>

                  {stepIndex < steps.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                      className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#418B5C] px-5 text-sm font-medium text-white hover:bg-[#1D6C3A]"
                    >
                      {t.drawerNext}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCompleted(true)}
                      className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] bg-[#418B5C] px-5 text-sm font-medium text-white hover:bg-[#1D6C3A]"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {t.drawerDone}
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}

      {/* Full-Screen Distraction-Free Calm Focus Takeover */}
      {focusOpen && (
        <motion.div
          key="focus-overlay"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="calm-focus-heading"
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#FFFFFF] p-6 text-[#2A3241] sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-[8px] border border-black/10 bg-[#F7F7F7] px-3.5 py-1.5 text-xs font-medium text-[#2A3241]">
              <ShieldAlert className="h-4 w-4 text-[#418B5C]" aria-hidden="true" />
              {t.severityBadge[result.severity]}
            </span>
            <button
              type="button"
              onClick={onCloseFocus}
              className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-[8px] border border-black/10 bg-white px-4 text-sm font-medium text-[#2A3241] hover:bg-[#E2F78C]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t.focusExitBtn}
            </button>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.35 }}
            className="mx-auto w-full max-w-2xl space-y-6"
          >
            <p className="font-mono-meta mono-caret text-xs uppercase tracking-widest text-[#418B5C]">
              {t.focusHeading}
            </p>
            <h2
              id="calm-focus-heading"
              className="font-serif-editorial text-4xl leading-[1.06] text-[#2A3241] sm:text-6xl"
            >
              {result.headline}
            </h2>
            <p className="text-lg leading-relaxed text-[#364153] sm:text-xl">
              {result.calmingInstruction}
            </p>

            {result.cooldownSeconds > 0 && (
              <div className="inline-flex items-center gap-3 rounded-[10px] border border-black/10 bg-[#FFF9DF] px-5 py-3">
                <Clock className="h-5 w-5 text-[#FE9C1A]" aria-hidden="true" />
                <span className="font-mono-meta text-xl font-medium text-[#2A3241]">
                  {formatTimer(cooldownLeft)}
                </span>
              </div>
            )}
          </motion.div>

          <div className="mx-auto w-full max-w-2xl">
            <button
              type="button"
              onClick={onCloseFocus}
              className="touch-target w-full cursor-pointer rounded-[8px] bg-[#418B5C] px-6 text-base font-medium text-white hover:bg-[#1D6C3A] sm:w-auto"
            >
              {t.focusExitBtn}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
