import { useState } from 'react';
import { motion } from 'framer-motion';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { RevealLine } from './MotionPrimitives';

interface StickyShowcaseSectionProps {
  language: LanguageCode;
  onTriggerSample: () => void;
}

const STAGE_ACCENTS = [
  { bg: '#F7F7F7', blob: '#FFC3DF', pillBg: '#418B5C', pillFg: '#FFFFFF', chips: ['Voice Live', 'No Login', '1-Tap Check'] },
  { bg: '#E9F7FF', blob: '#9FDBFF', pillBg: '#1C91FF', pillFg: '#FFFFFF', chips: ['Text + Audio', 'Keyframes', 'Safe Baseline'] },
  { bg: '#F0FBBD', blob: '#E2F78C', pillBg: '#2A3241', pillFg: '#FFFFFF', chips: ['90s Pause', 'Hold 1.2s', 'SHA-256 Proof'] },
];

export function StickyShowcaseSection({ language, onTriggerSample }: StickyShowcaseSectionProps) {
  const t = COPY[language];
  const [activeIdx, setActiveIdx] = useState(0);
  const current = t.stickyItems[activeIdx] || t.stickyItems[0];

  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          {/* Column 1: Sticky Left Vertical Nav (3 cols) */}
          <div className="lg:sticky lg:top-28 lg:col-span-3">
            <nav aria-label="Calm Shield workflow stages" className="space-y-1 border-l border-black/10">
              {t.stickyItems.map((item, idx) => {
                const active = idx === activeIdx;
                return (
                  <a
                    key={item.eyebrow}
                    href={`#sticky-stage-${idx}`}
                    data-tick-hover="arcade"
                    onClick={() => setActiveIdx(idx)}
                    className={`-ml-px block border-l-2 py-2.5 pl-4 text-sm font-medium transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                      active
                        ? 'border-[#418B5C] text-[#418B5C]'
                        : 'border-transparent text-black/30 hover:text-[#418B5C]'
                    }`}
                  >
                    {item.navLabel}
                  </a>
                );
              })}
            </nav>
          </div>

          {/* Column 2: Scrolling Visual Bauhaus Showcase Cards (5 cols) */}
          <div className="space-y-8 lg:col-span-5">
            {t.stickyItems.map((item, idx) => {
              const style = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
              return (
                <motion.div
                  key={item.eyebrow}
                  id={`sticky-stage-${idx}`}
                  onViewportEnter={() => setActiveIdx(idx)}
                  viewport={{ amount: 0.5 }}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  style={{ backgroundColor: style.bg }}
                  className="relative overflow-hidden rounded-[22px] border border-black/8 p-6 sm:p-8"
                >
                  {/* Layered Bauhaus Corner Shape */}
                  <div
                    aria-hidden="true"
                    style={{ backgroundColor: style.blob }}
                    className="pointer-events-none absolute -right-10 -bottom-10 h-44 w-44 rounded-full opacity-75"
                  />

                  <div className="relative z-10 space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-meta text-[11px] uppercase tracking-wider text-[#757A85]">
                        {item.eyebrow}
                      </span>
                      <span
                        style={{ backgroundColor: style.pillBg, color: style.pillFg }}
                        className="rounded-[6px] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {item.badge}
                      </span>
                    </div>

                    {/* Crisp Interactive Preview Card */}
                    <div className="rounded-[14px] border border-black/8 bg-white p-4 shadow-[0_8px_22px_-14px_rgba(0,0,0,0.16)]">
                      <p className="text-sm font-semibold text-[#2A3241]">{item.navLabel}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {style.chips.map((chip, cIdx) => (
                          <span
                            key={chip}
                            className={`rounded-[6px] px-2.5 py-1 text-xs font-medium ${
                              cIdx === 0
                                ? 'bg-[#E2F78C] text-[#1D6C3A]'
                                : 'bg-[#F7F7F7] text-[#364153]'
                            }`}
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="lg:hidden">
                      <h3 className="font-serif-editorial text-3xl leading-[1.08] text-[#2A3241]">
                        <span>{item.titleA} </span>
                        <span className="italic text-[#757A85]">{item.titleBItalic}</span>
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#364153]">{item.desc}</p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Column 3: Sticky Right Serif Statement + CTA (4 cols on desktop) */}
          <div className="hidden lg:sticky lg:top-28 lg:col-span-4 lg:block">
            <motion.div
              key={activeIdx}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.215, 0.61, 0.355, 1] }}
              className="space-y-5"
            >
              <p className="font-mono-meta text-xs uppercase tracking-[0.08em] text-[#757A85]">
                {current.eyebrow}
              </p>
              <h2 className="font-serif-editorial text-4xl leading-[1.06] tracking-[-0.02em] text-[#2A3241] xl:text-5xl">
                <RevealLine immediate>
                  <span>{current.titleA} </span>
                  <span className="italic">{current.titleBItalic}</span>
                </RevealLine>
              </h2>
              <p className="text-base leading-relaxed text-[#364153]">{current.desc}</p>
              <div className="pt-2">
                <button
                  type="button"
                  data-tick-hover="arcade"
                  onClick={onTriggerSample}
                  className="dust-btn dust-btn-primary touch-target cursor-pointer px-6 py-3.5"
                >
                  <span className="dust-btn-track">
                    <span className="dust-btn-main">{t.pillar2Link}</span>
                    <span className="dust-btn-alt" aria-hidden="true">
                      {t.pillar2Link}
                    </span>
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
