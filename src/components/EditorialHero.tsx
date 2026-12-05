import { type ReactNode, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { COPY } from '../config/i18n';
import type { LanguageCode } from '../types/analysis';
import { PatternBar, PatternBowl, PatternDots, PatternTrack } from './InteractivePatterns';
import { RevealLine, ScrollScrubSentence, TypewriterMono } from './MotionPrimitives';

interface EditorialHeroProps {
  language: LanguageCode;
  onTriggerSample: () => void;
}

interface HeroTileSpec {
  id: string;
  width: number;
  mode: 'turn' | 'slide';
  front: ReactNode;
  back: ReactNode;
}

const HERO_TILES: HeroTileSpec[] = [
  {
    id: 'pink-arch',
    width: 210,
    mode: 'turn',
    front: (
      <svg width="210" height="148" viewBox="0 0 210 148" fill="none">
        <rect width="210" height="148" rx="6" fill="#FFC3DF" />
        <path d="M0 148C0 95 43 52 96 52V148H0Z" fill="#FFF1F7" />
        <circle cx="154" cy="48" r="24" fill="#E14322" />
      </svg>
    ),
    back: (
      <svg width="210" height="148" viewBox="0 0 210 148" fill="none">
        <rect width="210" height="148" rx="6" fill="#418B5C" />
        <path d="M0 148C0 82 54 28 120 28H210V148H0Z" fill="#E2F78C" />
        <circle cx="58" cy="54" r="22" fill="#FFF1F7" />
      </svg>
    ),
  },
  {
    id: 'slate-amber',
    width: 220,
    mode: 'slide',
    front: (
      <svg width="220" height="148" viewBox="0 0 220 148" fill="none">
        <rect width="220" height="148" rx="6" fill="#2A3241" />
        <path d="M0 0H220V148C122 148 36 88 0 0Z" fill="#FE9C1A" />
        <circle cx="72" cy="108" r="34" fill="#FFE262" />
      </svg>
    ),
    back: (
      <svg width="220" height="148" viewBox="0 0 220 148" fill="none">
        <rect width="220" height="148" rx="6" fill="#FFE262" />
        <path d="M0 148H220V0C122 0 36 60 0 148Z" fill="#2A3241" />
        <circle cx="148" cy="46" r="30" fill="#FFC3DF" />
      </svg>
    ),
  },
  {
    id: 'lime-curve',
    width: 230,
    mode: 'turn',
    front: (
      <svg width="230" height="148" viewBox="0 0 230 148" fill="none">
        <rect width="230" height="148" rx="6" fill="#F0FBBD" />
        <path d="M0 148C0 66 66 0 148 0H230V148H0Z" fill="#418B5C" />
        <path d="M22 148C22 78 78 22 148 22H230V148H22Z" fill="#E2F78C" />
      </svg>
    ),
    back: (
      <svg width="230" height="148" viewBox="0 0 230 148" fill="none">
        <rect width="230" height="148" rx="6" fill="#1C91FF" />
        <path d="M0 0C0 82 66 148 148 148H230V0H0Z" fill="#9FDBFF" />
        <circle cx="152" cy="74" r="38" fill="#E2F78C" />
      </svg>
    ),
  },
  {
    id: 'sky-vermilion',
    width: 210,
    mode: 'turn',
    front: (
      <svg width="210" height="148" viewBox="0 0 210 148" fill="none">
        <rect width="210" height="148" rx="74" fill="#E9F7FF" />
        <path d="M0 74C0 33.1 33.1 0 74 0H105V148H74C33.1 148 0 114.9 0 74Z" fill="#9FDBFF" />
        <circle cx="152" cy="74" r="40" fill="#E14322" />
      </svg>
    ),
    back: (
      <svg width="210" height="148" viewBox="0 0 210 148" fill="none">
        <rect width="210" height="148" rx="74" fill="#FFF1F7" />
        <circle cx="72" cy="74" r="46" fill="#FFC3DF" />
        <rect x="118" y="24" width="66" height="100" rx="33" fill="#418B5C" />
      </svg>
    ),
  },
];

function InteractiveHeroTile({ tile }: { tile: HeroTileSpec }) {
  const [turns, setTurns] = useState(0);
  const [slideToggle, setSlideToggle] = useState(false);
  const turningRef = useRef(false);

  const handleMouseEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || turningRef.current) return;
    turningRef.current = true;
    if (tile.mode === 'slide') {
      setSlideToggle((prev) => !prev);
      window.setTimeout(() => {
        turningRef.current = false;
      }, 620);
    } else {
      setTurns((t) => t + 1);
      window.setTimeout(() => {
        turningRef.current = false;
      }, 820);
    }
  };

  if (tile.mode === 'slide') {
    return (
      <div
        data-tick-hover="soft"
        onPointerEnter={handleMouseEnter}
        style={{ width: tile.width, height: 148 }}
        className="relative overflow-hidden rounded-[6px]"
      >
        <motion.div
          animate={{ y: slideToggle ? -148 : 0 }}
          transition={{ duration: 0.6, ease: [0.45, 0, 0.55, 1] }}
          className="flex flex-col"
        >
          <div className="h-[148px] w-full shrink-0">{tile.front}</div>
          <div className="h-[148px] w-full shrink-0">{tile.back}</div>
        </motion.div>
      </div>
    );
  }

  return (
    <div
      data-tick-hover="soft"
      onPointerEnter={handleMouseEnter}
      style={{ width: tile.width, height: 148 }}
      className="hero-card-3d shrink-0"
    >
      <motion.div
        animate={{ rotateY: turns * 180 }}
        transition={{ duration: 0.8, ease: [0.45, 0, 0.55, 1] }}
        className="hero-card-inner relative h-full w-full"
      >
        <div className="hero-card-face absolute inset-0">{tile.front}</div>
        <div className="hero-card-back absolute inset-0">{tile.back}</div>
      </motion.div>
    </div>
  );
}

function BauhausShapesBlock() {
  return (
    <div className="flex shrink-0 items-end gap-4 sm:gap-6" aria-hidden="true">
      {HERO_TILES.map((tile) => (
        <InteractiveHeroTile key={tile.id} tile={tile} />
      ))}
    </div>
  );
}

export function EditorialHero({ language, onTriggerSample }: EditorialHeroProps) {
  const t = COPY[language];
  const prefersReduced = useReducedMotion();
  const ribbonRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress: ribbonScroll } = useScroll({
    target: ribbonRef,
    offset: ['start end', 'end start'],
  });
  const ribbonY = useTransform(ribbonScroll, [0, 1], [16, -24]);

  return (
    <section id="top" className="overflow-x-clip bg-white pt-10 pb-8 sm:pt-14 sm:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        {/* Staggered Two-Line Instrument Serif H1 with Masked Line Reveals */}
        <h1 className="font-serif-editorial text-[44px] leading-[1.03] tracking-[-0.02em] text-[#2A3241] sm:text-[76px] lg:text-[104px]">
          <RevealLine immediate delay={0.05}>
            {t.heroLine1}
          </RevealLine>
          <RevealLine immediate delay={0.18} className="mt-1 italic sm:pl-[16%] lg:pl-[26%]">
            {t.heroLine2Italic}
          </RevealLine>
        </h1>

        {/* 2-Column Paragraph + Dust Button Pair */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.28 }}
          className="mt-8 grid grid-cols-1 items-center gap-6 sm:mt-12 md:grid-cols-12"
        >
          <p className="text-base leading-[1.45] text-[#364153] sm:text-lg md:col-span-6 lg:col-span-5">
            {t.heroSubtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 md:col-span-6 md:justify-end lg:col-span-7">
            <a
              href="#check"
              data-tick-hover="arcade"
              className="dust-btn dust-btn-primary touch-target px-6 py-3.5"
            >
              <span className="dust-btn-track">
                <span className="dust-btn-main">{t.heroPrimaryCta}</span>
                <span className="dust-btn-alt" aria-hidden="true">
                  {t.heroPrimaryCta}
                </span>
              </span>
            </a>

            <button
              type="button"
              data-tick-hover="arcade"
              onClick={onTriggerSample}
              className="dust-btn dust-btn-secondary touch-target cursor-pointer px-6 py-3.5"
            >
              <span className="dust-btn-track">
                <span className="dust-btn-main">{t.heroSecondaryCta}</span>
                <span className="dust-btn-alt" aria-hidden="true">
                  {t.heroSecondaryCta}
                </span>
              </span>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Continuous Bauhaus Geometric Ribbon with Individual Hover 3D Flips */}
      <motion.div
        ref={ribbonRef}
        style={prefersReduced ? undefined : { y: ribbonY }}
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.34 }}
        className="mt-10 overflow-hidden py-2 sm:mt-14"
      >
        <div className="bauhaus-track gap-4 sm:gap-6">
          <BauhausShapesBlock />
          <BauhausShapesBlock />
        </div>
      </motion.div>

      {/* Dust Section-2 Inline Hover-Reactive c-pattern Sentence Bridge */}
      <div className="mx-auto mt-10 max-w-4xl px-4 text-center sm:mt-16 sm:px-8">
        <TypewriterMono
          text={t.bridgeEyebrow}
          className="text-xs uppercase tracking-[0.08em] text-[#757A85]"
        />

        <ScrollScrubSentence
          partA={t.bridgeA}
          partBItalic={t.bridgeBItalic}
          partC={t.bridgeC}
          className="font-serif-editorial mt-4 text-3xl leading-[1.16] tracking-[-0.02em] text-[#2A3241] sm:text-5xl"
          inlineSlot1={<PatternBar />}
          inlineSlot2={<PatternBowl />}
          inlineSlot3={<PatternDots />}
          trailing={<PatternTrack />}
        />
      </div>
    </section>
  );
}
