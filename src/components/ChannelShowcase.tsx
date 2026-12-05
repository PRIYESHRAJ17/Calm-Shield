import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { COPY } from '../config/i18n';
import { PopCard, RevealLine } from './MotionPrimitives';

interface ChannelTabItem {
  id: string;
  label: string;
  bgOuter: string;
  bgArc: string;
  badgeColor: string;
  promptQuote: string;
  verdictTitle: string;
  metrics: Array<{ label: string; value: string }>;
  subFeatures: Array<{
    title: string;
    desc: string;
  }>;
}

const CHANNEL_TABS: ChannelTabItem[] = [
  {
    id: 'messages',
    label: 'Messages & Links',
    bgOuter: '#FFC3DF',
    bgArc: '#E9786B',
    badgeColor: '#418B5C',
    promptQuote: '“Confirm within 10 minutes or access closes permanently.”',
    verdictTitle: 'Calm verdict ready for review',
    metrics: [
      { label: 'PACE', value: 'Pause 90s' },
      { label: 'TONE', value: 'Rushed' },
      { label: 'CLARITY', value: 'Verified' },
    ],
    subFeatures: [
      {
        title: 'Spot artificial urgency instantly',
        desc: 'Separates real deadlines from high-pressure phrasing before anyone clicks or replies.',
      },
      {
        title: 'Plain-language summaries',
        desc: 'Explains why something looks unusual without confusing technical terms.',
      },
      {
        title: 'Safe control calibration',
        desc: 'Routine messages stay green so everyday notifications never cause false panic.',
      },
    ],
  },
  {
    id: 'voice',
    label: 'Voice & Calls',
    bgOuter: '#E9F7FF',
    bgArc: '#9FDBFF',
    badgeColor: '#1C91FF',
    promptQuote: 'Live speakerphone audio · 00:18s captured',
    verdictTitle: 'Read aloud in plain English',
    metrics: [
      { label: 'AUDIO', value: 'Live Mic' },
      { label: 'READOUT', value: 'English' },
      { label: 'GATE', value: 'Hold 1.2s' },
    ],
    subFeatures: [
      {
        title: 'Hands-free speaker capture',
        desc: 'Built for people who cannot type while on a stressful call—just tap Record Voice.',
      },
      {
        title: 'Spoken guidance back to you',
        desc: 'Reads the calm next instruction aloud so elders do not need to squint at small screens.',
      },
      {
        title: 'Audio file fallback',
        desc: 'Supports MP3, WAV, OGG, and voice notes directly if microphone access is unavailable.',
      },
    ],
  },
  {
    id: 'visuals',
    label: 'Images & Video',
    bgOuter: '#F0FBBD',
    bgArc: '#418B5C',
    badgeColor: '#418B5C',
    promptQuote: '4 video keyframes sampled + screenshot OCR ready',
    verdictTitle: 'Inspects text and visual cues together',
    metrics: [
      { label: 'FRAMES', value: '4 Keyframes' },
      { label: 'OCR', value: 'Text + Visual' },
      { label: 'HASH', value: 'SHA-256' },
    ],
    subFeatures: [
      {
        title: 'Client-side video frame sampler',
        desc: 'Automatically extracts sharp JPEG keyframes from MP4/WebM/MOV clips for multimodal review.',
      },
      {
        title: 'Drag-and-drop screenshot intake',
        desc: 'Drop any PNG/JPG/WEBP screenshot without cropping or copying text manually.',
      },
      {
        title: 'Cryptographic payload verification',
        desc: 'Computes a real SHA-256 digest of your shared input inside the browser.',
      },
    ],
  },
];

export function ChannelShowcase() {
  const t = COPY;
  const prefersReduced = useReducedMotion();
  const [activeTabId, setActiveTabId] = useState<string>(CHANNEL_TABS[0].id);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState<number>(0);
  const [isHovering, setIsHovering] = useState<boolean>(false);

  const currentTab = CHANNEL_TABS.find((tab) => tab.id === activeTabId) || CHANNEL_TABS[0];
  const pillTargetId = hoveredTabId ?? activeTabId;
  const isHoveringInactive = hoveredTabId !== null && hoveredTabId !== activeTabId;

  useEffect(() => {
    if (isHovering || prefersReduced) return;
    const timer = window.setTimeout(() => {
      setActiveFeatureIdx((prev) => (prev + 1) % currentTab.subFeatures.length);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activeTabId, activeFeatureIdx, isHovering, prefersReduced, currentTab.subFeatures.length]);

  return (
    <section
      id="channels"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className="bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <h2 className="font-serif-editorial mx-auto max-w-3xl text-center text-4xl leading-[1.06] tracking-[-0.02em] text-[#2A3241] sm:text-6xl">
          <RevealLine>
            <span>{t.channelHeadingA} </span>
            <span className="italic">{t.channelHeadingBItalic} </span>
            <span className="italic text-[#757A85]">{t.channelHeadingCFaded}</span>
          </RevealLine>
        </h2>

        {/* Horizontal Tab Strip with Hover-Gliding Lime Pill & Dimming Siblings */}
        <div
          onPointerLeave={() => setHoveredTabId(null)}
          className="mt-8 flex items-center justify-center gap-2 overflow-x-auto pb-2 sm:mt-10"
        >
          {CHANNEL_TABS.map((tab) => {
            const active = tab.id === activeTabId;
            const hasPill = tab.id === pillTargetId;
            const hovered = tab.id === hoveredTabId;
            const dimmed = hoveredTabId !== null && !hovered;

            let textClass = 'text-[#364153]';
            if (hasPill && (!isHoveringInactive || active)) {
              textClass = active && !isHoveringInactive ? 'text-white' : 'text-[#364153]';
            }
            if (isHoveringInactive && hovered) {
              textClass = 'text-[#418B5C]';
            } else if (active && !isHoveringInactive) {
              textClass = 'text-white';
            } else if (dimmed) {
              textClass = 'text-black/35';
            }

            return (
              <button
                key={tab.id}
                type="button"
                data-tick-hover="arcade"
                aria-pressed={active}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHoveredTabId(tab.id);
                }}
                onFocus={() => setHoveredTabId(tab.id)}
                onBlur={() => setHoveredTabId(null)}
                onClick={() => {
                  setActiveTabId(tab.id);
                  setActiveFeatureIdx(0);
                }}
                className={`relative cursor-pointer rounded-[8px] border px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                  hasPill ? 'border-transparent' : 'border-black/10 bg-white'
                } ${textClass}`}
              >
                {hasPill && (
                  <motion.span
                    layoutId="channel-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-[8px] transition-colors duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                      isHoveringInactive ? 'bg-[#E2F78C]' : 'bg-[#418B5C]'
                    }`}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 2-Column Color-Blocked Mockup Left + Hairline Editorial List Right */}
        <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Pastel Square Stage with Animated Cards + Dust Cursor */}
          <PopCard className="lg:col-span-6">
            <div
              style={{ backgroundColor: currentTab.bgOuter }}
              className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[24px] p-6 transition-colors duration-300 sm:p-10"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${currentTab.id}-${activeFeatureIdx}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="relative flex h-full w-full items-center justify-center"
                >
                  {/* Animated Bauhaus Background Arc */}
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.84, rotate: -10 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                    style={{ backgroundColor: currentTab.bgArc }}
                    className="pointer-events-none absolute -right-12 -bottom-12 h-3/4 w-3/4 rounded-full opacity-90"
                  />

                  {/* Staggered White Mockup Cards */}
                  <div className="relative z-10 w-full max-w-sm space-y-3">
                    <motion.div
                      initial={{ opacity: 0, y: 20, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                      className="rounded-[14px] border border-black/8 bg-white p-4"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: currentTab.badgeColor }}
                          className="h-2.5 w-2.5 rounded-full"
                        />
                        <span className="font-mono-meta text-[11px] uppercase text-[#757A85]">
                          {currentTab.label}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-[#2A3241]">
                        {currentTab.promptQuote}
                      </p>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 22, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.08 }}
                      className="relative rounded-[14px] border border-black/8 bg-white p-4"
                    >
                      <p className="text-xs font-semibold text-[#418B5C]">
                        {currentTab.verdictTitle}
                      </p>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {currentTab.metrics.map((m) => (
                          <div key={m.label} className="rounded-[8px] bg-[#F7F7F7] p-2.5">
                            <p className="font-mono-meta text-[9px] uppercase text-[#757A85]">
                              {m.label}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#2A3241]">{m.value}</p>
                          </div>
                        ))}
                      </div>

                      {/* Dust Signature Floating Pointer Cursor */}
                      <motion.svg
                        aria-hidden="true"
                        width="28"
                        height="28"
                        viewBox="0 0 28 28"
                        fill="none"
                        initial={{ x: 14, y: 12, opacity: 0 }}
                        animate={{ x: 0, y: 0, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.16 }}
                        className="pointer-events-none absolute -right-3 -bottom-3 drop-shadow-sm"
                      >
                        <path
                          d="M4 3L23 11L14.5 14.5L11 23L4 3Z"
                          fill="#2A3241"
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                          strokeLinejoin="round"
                        />
                      </motion.svg>
                    </motion.div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </PopCard>

          {/* Borderless Instrument Serif Interactive List + 6-Second Auto-Advancing Progress Underline */}
          <div className="divide-y divide-black/10 border-b border-black/10 lg:col-span-6">
            {currentTab.subFeatures.map((feat, idx) => {
              const active = idx === activeFeatureIdx;
              return (
                <div key={idx} className="relative py-5">
                  <button
                    type="button"
                    data-tick-hover="arcade"
                    aria-expanded={active}
                    onClick={() => setActiveFeatureIdx(idx)}
                    className={`flex w-full items-center justify-between gap-4 text-left ${
                      active ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  >
                    <span
                      className={`font-serif-editorial text-2xl transition-colors duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] sm:text-[32px] ${
                        active ? 'text-[#2A3241]' : 'text-black/35 hover:text-[#364153]'
                      }`}
                    >
                      {feat.title}
                    </span>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-opacity ${
                        active ? 'text-[#418B5C] opacity-100' : 'opacity-0'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {active && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2.5 pr-6">
                          <p className="text-sm leading-relaxed text-[#364153] sm:text-base">
                            {feat.desc}
                          </p>
                          <div className="mt-4 h-[2px] w-full overflow-hidden bg-black/8">
                            {!isHovering && !prefersReduced ? (
                              <motion.div
                                key={`${currentTab.id}-${idx}-timer`}
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 6, ease: 'linear' }}
                                className="h-full origin-left bg-[#418B5C]"
                              />
                            ) : (
                              <div className="h-full w-1/3 bg-[#418B5C]" />
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
