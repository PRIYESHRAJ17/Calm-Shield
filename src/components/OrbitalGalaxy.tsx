import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Languages,
  Link2,
  Lock,
  Maximize2,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { TypewriterMono } from './MotionPrimitives';

const INNER_ORBS = [
  { Icon: Mic, bg: '#1C91FF', fg: '#FFFFFF', label: 'Voice' },
  { Icon: ImageIcon, bg: '#FFE262', fg: '#1B1B1B', label: 'Image' },
  { Icon: Film, bg: '#111827', fg: '#FFFFFF', label: 'Video' },
  { Icon: FileText, bg: '#E14322', fg: '#FFFFFF', label: 'Text' },
  { Icon: Volume2, bg: '#418B5C', fg: '#FFFFFF', label: 'Speak' },
  { Icon: Lock, bg: '#7C3AED', fg: '#FFFFFF', label: 'Private' },
  { Icon: Clock, bg: '#FE9C1A', fg: '#FFFFFF', label: 'Pause' },
  { Icon: Sparkles, bg: '#1D4ED8', fg: '#FFFFFF', label: 'Gemini' },
];

const OUTER_ORBS = [
  { Icon: ShieldCheck, bg: '#0EA5E9', fg: '#FFFFFF', label: 'Shield' },
  { Icon: Languages, bg: '#7C3AED', fg: '#FFFFFF', label: 'Hindi' },
  { Icon: Globe, bg: '#059669', fg: '#FFFFFF', label: 'Web' },
  { Icon: CheckCircle2, bg: '#1E3A8A', fg: '#FFFFFF', label: 'Safe' },
  { Icon: Link2, bg: '#881337', fg: '#FFFFFF', label: 'Links' },
  { Icon: BellRing, bg: '#F43F5E', fg: '#FFFFFF', label: 'Alerts' },
  { Icon: Maximize2, bg: '#2563EB', fg: '#FFFFFF', label: 'Focus' },
  { Icon: Copy, bg: '#1D4ED8', fg: '#FFFFFF', label: 'Summary' },
];

interface OrbMagneticSlot {
  el: HTMLDivElement | null;
  ox: number;
  oy: number;
}

function OrbitRingItems({
  items,
  radiusPx,
  angleOffsetDeg,
  sizeClass,
  iconClass,
  counterSpinClass,
  slotOffset,
  magneticSlotsRef,
}: {
  items: typeof INNER_ORBS;
  radiusPx: number;
  angleOffsetDeg: number;
  sizeClass: string;
  iconClass: string;
  counterSpinClass: string;
  slotOffset: number;
  magneticSlotsRef: MutableRefObject<OrbMagneticSlot[]>;
}) {
  return (
    <>
      {items.map((orb, idx) => {
        const angleRad = ((idx * (360 / items.length) + angleOffsetDeg) * Math.PI) / 180;
        const x = Math.round(Math.cos(angleRad) * radiusPx);
        const y = Math.round(Math.sin(angleRad) * radiusPx);
        const Icon = orb.Icon;
        const slotIdx = slotOffset + idx;

        return (
          <div
            key={orb.label}
            style={{
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute"
          >
            {/* Outer inverse spin keeps orb upright */}
            <div className={counterSpinClass}>
              {/* Inner magnetic attraction offset wrapper updated via RAF */}
              <div
                ref={(node) => {
                  magneticSlotsRef.current[slotIdx] = magneticSlotsRef.current[slotIdx] || {
                    el: null,
                    ox: 0,
                    oy: 0,
                  };
                  magneticSlotsRef.current[slotIdx].el = node;
                }}
              >
                <div
                  title={orb.label}
                  style={{ backgroundColor: orb.bg, color: orb.fg }}
                  className={`${sizeClass} flex items-center justify-center rounded-full shadow-md ring-4 ring-white`}
                >
                  <Icon className={iconClass} aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

function ScrubGalaxyWord({
  word,
  progress,
  start,
  end,
  italic = false,
  muted = false,
}: {
  word: string;
  progress: ReturnType<typeof useScroll>['scrollYProgress'];
  start: number;
  end: number;
  italic?: boolean;
  muted?: boolean;
}) {
  const opacity = useTransform(progress, [start, end], [0.18, 1]);
  return (
    <motion.span
      style={{ opacity }}
      className={`${italic ? 'italic' : ''} ${muted ? 'text-[#757A85]' : 'text-[#2A3241]'}`}
    >
      {word}{' '}
    </motion.span>
  );
}

interface OrbitalGalaxyProps {
  language: LanguageCode;
}

export function OrbitalGalaxy({ language }: OrbitalGalaxyProps) {
  const t = COPY[language];
  const runwayRef = useRef<HTMLDivElement>(null);
  const magneticSlotsRef = useRef<OrbMagneticSlot[]>([]);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const [isDesktop, setIsDesktop] = useState(true);
  const [revealTypewriter, setRevealTypewriter] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => {
      setIsDesktop(mq.matches);
      if (!mq.matches) setRevealTypewriter(true);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ['start end', 'end start'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (latest >= 0.34) {
      setRevealTypewriter(true);
    }
  });

  // Scroll-zooming rings: start tightly clustered (0.24 / 0.28) -> clear center (1.02 / 1.06) -> expand outward (1.55 / 1.75)
  const innerScale = useTransform(scrollYProgress, [0, 0.25, 0.56, 0.85, 1], [0.24, 0.44, 1.02, 1.3, 1.55]);
  const outerScale = useTransform(scrollYProgress, [0, 0.25, 0.56, 0.85, 1], [0.28, 0.54, 1.08, 1.42, 1.75]);
  const ringsOpacity = useTransform(scrollYProgress, [0.04, 0.14, 0.78, 0.96], [0.75, 1, 1, 0.18]);
  const centerOpacity = useTransform(scrollYProgress, [0.34, 0.5, 0.82, 0.98], [0, 1, 1, 0.82]);
  const centerScale = useTransform(scrollYProgress, [0.34, 0.52], [0.92, 1]);

  // Cursor-Magnetic Orb Attraction (radius 600px, quadratic falloff)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canHover = window.matchMedia('(hover: hover)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover || reduced) return;

    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = 0;
    const radius = 600;
    const pull = 0.48;
    const lerp = 0.08;

    const tick = () => {
      const ptr = pointerRef.current;
      const slots = magneticSlotsRef.current;

      if (ptr.active) {
        for (let i = 0; i < slots.length; i += 1) {
          const slot = slots[i];
          if (!slot || !slot.el) continue;

          const rect = slot.el.getBoundingClientRect();
          if (rect.bottom < -120 || rect.top > window.innerHeight + 120) continue;

          const cx = rect.left + rect.width / 2 - slot.ox;
          const cy = rect.top + rect.height / 2 - slot.oy;
          const dx = ptr.x - cx;
          const dy = ptr.y - cy;
          const dist = Math.hypot(dx, dy);

          const falloff = Math.max(0, 1 - dist / radius) ** 2 * pull;
          const targetX = dx * falloff;
          const targetY = dy * falloff;

          slot.ox += (targetX - slot.ox) * lerp;
          slot.oy += (targetY - slot.oy) * lerp;

          slot.el.style.transform = `translate3d(${slot.ox.toFixed(1)}px, ${slot.oy.toFixed(1)}px, 0)`;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const titleAWords = t.galaxyTitleA.split(/\s+/).filter(Boolean);
  const titleBWords = t.galaxyTitleBItalic.split(/\s+/).filter(Boolean);
  const totalWords = Math.max(1, titleAWords.length + titleBWords.length);

  return (
    <section
      ref={runwayRef}
      aria-labelledby="galaxy-heading"
      className="relative bg-white lg:min-h-[240vh]"
    >
      {/* Desktop Sticky Centered Dual Orbital Stage */}
      <div className="relative flex min-h-[540px] items-center justify-center overflow-hidden py-16 lg:sticky lg:top-0 lg:h-screen lg:py-0">
        {/* Subtle Guide Rings */}
        <motion.div
          aria-hidden="true"
          style={isDesktop ? { opacity: ringsOpacity, scale: innerScale } : undefined}
          className="pointer-events-none absolute hidden h-[460px] w-[460px] rounded-full border border-black/5 md:block"
        />
        <motion.div
          aria-hidden="true"
          style={isDesktop ? { opacity: ringsOpacity, scale: outerScale } : undefined}
          className="pointer-events-none absolute hidden h-[740px] w-[740px] rounded-full border border-black/5 lg:block"
        />

        {/* Inner Ring (Clockwise + Counter-Spinning Orbs, Scroll-Expanding) */}
        <motion.div
          aria-hidden="true"
          style={isDesktop ? { scale: innerScale, opacity: ringsOpacity } : undefined}
          className="pointer-events-none absolute hidden h-[460px] w-[460px] items-center justify-center md:flex"
        >
          <div className="orbit-cw relative h-full w-full">
            <OrbitRingItems
              items={INNER_ORBS}
              radiusPx={230}
              angleOffsetDeg={0}
              sizeClass="h-11 w-11"
              iconClass="h-4 w-4"
              counterSpinClass="orbit-icon-ccw"
              slotOffset={0}
              magneticSlotsRef={magneticSlotsRef}
            />
          </div>
        </motion.div>

        {/* Outer Ring (Counter-Clockwise + Counter-Spinning Orbs, Scroll-Expanding) */}
        <motion.div
          aria-hidden="true"
          style={isDesktop ? { scale: outerScale, opacity: ringsOpacity } : undefined}
          className="pointer-events-none absolute hidden h-[740px] w-[740px] items-center justify-center lg:flex"
        >
          <div className="orbit-ccw relative h-full w-full">
            <OrbitRingItems
              items={OUTER_ORBS}
              radiusPx={370}
              angleOffsetDeg={22.5}
              sizeClass="h-14 w-14"
              iconClass="h-5 w-5"
              counterSpinClass="orbit-icon-cw"
              slotOffset={INNER_ORBS.length}
              magneticSlotsRef={magneticSlotsRef}
            />
          </div>
        </motion.div>

        {/* Centered Editorial Copy Revealed Once Orbs Open */}
        <motion.div
          style={isDesktop ? { opacity: centerOpacity, scale: centerScale } : undefined}
          className="relative z-10 mx-auto max-w-[310px] px-4 text-center sm:max-w-[340px]"
        >
          <div className="min-h-[18px]">
            {revealTypewriter && (
              <TypewriterMono
                text={t.galaxyEyebrow}
                className="text-xs uppercase tracking-[0.08em] text-[#757A85]"
              />
            )}
          </div>

          <h2
            id="galaxy-heading"
            className="font-serif-editorial mt-3 text-3xl leading-[1.06] tracking-[-0.02em] sm:text-4xl"
          >
            {isDesktop ? (
              <>
                {titleAWords.map((w, idx) => {
                  const start = 0.36 + (idx / totalWords) * 0.16;
                  const end = Math.min(0.6, start + 0.08);
                  return (
                    <ScrubGalaxyWord
                      key={`ga-${idx}`}
                      word={w}
                      progress={scrollYProgress}
                      start={start}
                      end={end}
                    />
                  );
                })}
                {titleBWords.map((w, idx) => {
                  const gIdx = titleAWords.length + idx;
                  const start = 0.36 + (gIdx / totalWords) * 0.16;
                  const end = Math.min(0.6, start + 0.08);
                  return (
                    <ScrubGalaxyWord
                      key={`gb-${idx}`}
                      word={w}
                      italic
                      muted
                      progress={scrollYProgress}
                      start={start}
                      end={end}
                    />
                  );
                })}
              </>
            ) : (
              <>
                <span className="text-[#2A3241]">{t.galaxyTitleA} </span>
                <span className="italic text-[#757A85]">{t.galaxyTitleBItalic}</span>
              </>
            )}
          </h2>

          {/* Compact Mobile Orb Grid (< md where orbital rings hide) */}
          <div className="mt-6 flex flex-wrap justify-center gap-2.5 md:hidden" aria-hidden="true">
            {INNER_ORBS.slice(0, 6).map((orb) => {
              const Icon = orb.Icon;
              return (
                <span
                  key={orb.label}
                  style={{ backgroundColor: orb.bg, color: orb.fg }}
                  className="flex h-10 w-10 items-center justify-center rounded-full shadow-xs"
                >
                  <Icon className="h-4 w-4" />
                </span>
              );
            })}
          </div>

          <div className="mt-6">
            <a
              href="#check"
              data-tick-hover="arcade"
              className="dust-btn dust-btn-primary touch-target px-6 py-3"
            >
              <span className="dust-btn-track">
                <span className="dust-btn-main">{t.galaxyBtn}</span>
                <span className="dust-btn-alt" aria-hidden="true">
                  {t.galaxyBtn}
                </span>
              </span>
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
