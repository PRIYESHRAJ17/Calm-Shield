import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { GUIDANCE_ITEMS } from '../config/domain';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { PopCard, RevealLine, TypewriterMono } from './MotionPrimitives';

interface GuidanceAccordionProps {
  language: LanguageCode;
}

export function GuidanceAccordion({ language }: GuidanceAccordionProps) {
  const t = COPY[language];
  const [openIndex, setOpenIndex] = useState<string | null>(GUIDANCE_ITEMS[0]?.index ?? null);

  return (
    <section id="guidance" aria-labelledby="guidance-heading" className="bg-[#E9F7FF] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="max-w-3xl space-y-3">
          <TypewriterMono
            text={t.skyEyebrow}
            className="text-xs uppercase tracking-[0.08em] text-[#364153]"
          />
          <h2
            id="guidance-heading"
            className="font-serif-editorial text-4xl leading-[1.06] tracking-[-0.02em] text-[#2A3241] sm:text-5xl"
          >
            <RevealLine delay={0.05}>{t.guideTitle}</RevealLine>
          </h2>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-base text-[#364153]"
          >
            {t.guideSubtitle}
          </motion.p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {GUIDANCE_ITEMS.map((item, idx) => {
            const isOpen = openIndex === item.index;
            return (
              <PopCard key={item.index} delay={idx * 0.08}>
                <div className="group relative h-full overflow-hidden rounded-[16px] border border-black/8 bg-white p-5 pb-12 sm:p-6 sm:pb-12">
                  <button
                    type="button"
                    data-tick-hover="arcade"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : item.index)}
                    className="flex w-full cursor-pointer items-start justify-between gap-4 text-left"
                  >
                    <div className="space-y-1.5">
                      <span className="font-mono-meta block text-xs uppercase tracking-wider text-[#418B5C]">
                        ({item.index})
                      </span>
                      <span className="font-serif-editorial block text-2xl leading-snug text-[#2A3241]">
                        {item.question[language]}
                      </span>
                    </div>
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : 0 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                      className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-black/10 bg-[#F7F7F7] text-[#2A3241]"
                    >
                      {isOpen ? <Minus className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="mt-3 border-t border-black/8 pt-3 text-sm leading-relaxed text-[#364153]">
                          {item.answer[language]}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Dust Elastic Bottom-Right Sky-Blue Concave Notch + Diagonal Blue Arrow Swap */}
                  <div
                    aria-hidden="true"
                    className="press-card-notch pointer-events-none absolute right-0 bottom-0 flex h-[60px] w-[60px] items-end justify-end rounded-tl-[20px] bg-[#E9F7FF] p-1.5"
                  >
                    {/* Top concave corner filler */}
                    <span
                      className="pointer-events-none absolute -top-4 right-0 h-4 w-4"
                      style={{
                        background:
                          'radial-gradient(circle at 0 0, transparent 16px, #E9F7FF 16.5px)',
                      }}
                    />
                    {/* Left concave corner filler */}
                    <span
                      className="pointer-events-none absolute bottom-0 -left-4 h-4 w-4"
                      style={{
                        background:
                          'radial-gradient(circle at 0 0, transparent 16px, #E9F7FF 16.5px)',
                      }}
                    />

                    <div className="press-arrow-box relative flex h-11 w-11 items-center justify-center rounded-[10px]">
                      <ArrowUpRight className="press-arrow-out h-5 w-5" />
                      <ArrowUpRight className="press-arrow-in absolute h-5 w-5" />
                    </div>
                  </div>
                </div>
              </PopCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
