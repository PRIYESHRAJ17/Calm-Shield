import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { RevealLine, TypewriterMono } from './MotionPrimitives';

interface StoryCarouselProps {
  language: LanguageCode;
}

const CARD_STYLES = [
  { bg: '#E9F7FF', accent: '#1C91FF', blockBg: '#9FDBFF' },
  { bg: '#FFF1F7', accent: '#E14322', blockBg: '#FFC3DF' },
  { bg: '#F0FBBD', accent: '#418B5C', blockBg: '#E2F78C' },
];

export function StoryCarousel({ language }: StoryCarouselProps) {
  const t = COPY[language];
  const prefersReduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartRef = useRef<number | null>(null);

  const stories = t.stories;
  const active = stories[index] || stories[0];
  const palette = CARD_STYLES[index % CARD_STYLES.length];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartRef.current === null) return;
    const delta = e.clientX - dragStartRef.current;
    setDragOffset(Math.max(-90, Math.min(90, delta * 0.45)));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartRef.current === null) return;
    const delta = e.clientX - dragStartRef.current;
    if (delta <= -60 && index < stories.length - 1) {
      setIndex((i) => i + 1);
    } else if (delta >= 60 && index > 0) {
      setIndex((i) => i - 1);
    }
    dragStartRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  return (
    <section aria-labelledby="stories-heading" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="space-y-3">
            <TypewriterMono
              text={t.storiesEyebrow}
              className="text-xs uppercase tracking-[0.08em] text-[#757A85]"
            />
            <h2
              id="stories-heading"
              className="font-serif-editorial text-4xl leading-[1.06] tracking-[-0.02em] text-[#2A3241] sm:text-5xl"
            >
              <RevealLine>
                <span>{t.storiesHeadingA} </span>
                <span className="italic text-[#757A85]">{t.storiesHeadingBItalic}</span>
              </RevealLine>
            </h2>
          </div>

          {/* Dust Signature Square Prev/Next Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-tick-hover="arcade"
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              aria-label={t.storyPrevLabel}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-[8px] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                index === 0
                  ? 'cursor-not-allowed bg-[#EEEEEF] text-[#A0A4AD]'
                  : 'cursor-pointer bg-[#418B5C] text-white hover:bg-[#1D6C3A]'
              }`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-tick-hover="arcade"
              disabled={index >= stories.length - 1}
              onClick={() => setIndex((i) => Math.min(stories.length - 1, i + 1))}
              aria-label={t.storyNextLabel}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-[8px] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                index >= stories.length - 1
                  ? 'cursor-not-allowed bg-[#EEEEEF] text-[#A0A4AD]'
                  : 'cursor-pointer bg-[#418B5C] text-white hover:bg-[#1D6C3A]'
              }`}
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Grab-to-Drag Carousel Track */}
        <div
          data-carousel-track="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={`mt-10 select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${language}-${index}`}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 18 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, x: dragOffset }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -18 }}
              transition={
                prefersReduced
                  ? { duration: 0.01 }
                  : isDragging
                    ? { duration: 0.02 }
                    : { duration: 0.35, ease: [0.215, 0.61, 0.355, 1] }
              }
              className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
            >
              {/* Left Bauhaus Illustration Tile */}
              <div
                style={{ backgroundColor: palette.blockBg }}
                className="flex flex-col justify-between rounded-[20px] p-6 lg:col-span-4"
              >
                <span className="font-mono-meta inline-block self-start rounded-[6px] bg-white px-2.5 py-1 text-[10px] uppercase text-[#2A3241]">
                  {active.tag}
                </span>

                <div className="my-6 flex justify-center" aria-hidden="true">
                  <svg width="140" height="104" viewBox="0 0 140 104" fill="none">
                    <rect width="70" height="104" rx="8" fill="#2A3241" />
                    <circle cx="96" cy="52" r="44" fill="#FFFFFF" />
                    <circle cx="96" cy="52" r="18" fill={palette.accent} />
                  </svg>
                </div>

                <div>
                  <p className="font-serif-editorial text-2xl text-[#2A3241]">{active.name}</p>
                  <p className="text-xs font-medium text-[#364153]">{active.role}</p>
                </div>
              </div>

              {/* Right Dust Asymmetric 220px Curved Quote Card */}
              <div
                style={{ backgroundColor: palette.bg }}
                className="flex flex-col justify-between rounded-[20px] p-7 sm:p-10 lg:col-span-8 lg:rounded-br-[220px]"
              >
                <p className="font-serif-editorial text-2xl leading-[1.2] text-[#2A3241] sm:text-4xl">
                  {active.quote}
                </p>

                <div className="mt-8 flex items-center gap-2">
                  {stories.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      data-tick-hover="arcade"
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => setIndex(i)}
                      className={`h-2 cursor-pointer rounded-full transition-all ${
                        i === index ? 'w-7 bg-[#418B5C]' : 'w-2 bg-black/15 hover:bg-black/35'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
