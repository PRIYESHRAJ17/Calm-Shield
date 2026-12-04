import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 right-0 left-0 z-[60] h-[2.5px] origin-left bg-gradient-to-r from-[#418B5C] via-[#418B5C] to-[#E2F78C]"
    />
  );
}

interface RevealLineProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  immediate?: boolean;
}

export function RevealLine({
  children,
  delay = 0,
  className = '',
  immediate = false,
}: RevealLineProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.05 });
  const shouldShow = immediate || inView;

  return (
    <span ref={containerRef} className={`-mx-2 block overflow-hidden px-2 ${className}`}>
      <motion.span
        className="block"
        initial={{ y: '105%', opacity: 0 }}
        animate={shouldShow ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
        transition={{
          duration: 0.7,
          ease: [0.22, 1, 0.36, 1],
          delay,
        }}
      >
        {children}
      </motion.span>
    </span>
  );
}

interface PopCardProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function PopCard({ children, delay = 0, className = '' }: PopCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.05 });

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={inView ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 28, scale: 0.97 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 24,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

interface TypewriterMonoProps {
  text: string;
  className?: string;
}

export function TypewriterMono({ text, className = '' }: TypewriterMonoProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.1 });
  const prefersReduced = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (prefersReduced) {
      setCount(text.length);
      return;
    }
    if (!inView) return;

    setCount(1);
    const interval = window.setInterval(() => {
      setCount((prev) => {
        if (prev >= text.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 28);
    return () => window.clearInterval(interval);
  }, [inView, text, prefersReduced]);

  const done = count >= text.length;
  const visible = prefersReduced ? text : text.slice(0, Math.max(0, count));

  return (
    <p ref={ref} aria-label={text} className={`font-mono-meta ${className}`}>
      <span>{visible}</span>
      <span
        aria-hidden="true"
        className={`ml-1 inline-block h-[11px] w-[6px] align-[-1px] bg-[#418B5C] ${
          done ? 'caret-blink-only' : ''
        }`}
      />
    </p>
  );
}

function ScrubWord({
  word,
  progress,
  start,
  end,
  italic = false,
}: {
  word: string;
  progress: ReturnType<typeof useScroll>['scrollYProgress'];
  start: number;
  end: number;
  italic?: boolean;
}) {
  const opacity = useTransform(progress, [start, end], [0.18, 1]);
  return (
    <motion.span style={{ opacity }} className={italic ? 'italic' : ''}>
      {word}{' '}
    </motion.span>
  );
}

interface ScrollScrubSentenceProps {
  partA: string;
  partBItalic: string;
  partC: string;
  inlineSlot1?: ReactNode;
  inlineSlot2?: ReactNode;
  inlineSlot3?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}

export function ScrollScrubSentence({
  partA,
  partBItalic,
  partC,
  inlineSlot1,
  inlineSlot2,
  inlineSlot3,
  trailing,
  className = '',
}: ScrollScrubSentenceProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.88', 'end 0.45'],
  });

  const aWords = partA.split(/\s+/).filter(Boolean);
  const bWords = partBItalic.split(/\s+/).filter(Boolean);
  const cWords = partC.split(/\s+/).filter(Boolean);
  const total = Math.max(1, aWords.length + bWords.length + cWords.length);

  const renderWords = (list: string[], offset: number, italic = false) =>
    list.map((w, idx) => {
      const globalIdx = offset + idx;
      const start = (globalIdx / total) * 0.72;
      const end = Math.min(1, start + 0.28);
      return (
        <ScrubWord
          key={`${w}-${globalIdx}`}
          word={w}
          italic={italic}
          progress={scrollYProgress}
          start={start}
          end={end}
        />
      );
    });

  return (
    <p ref={ref} className={className}>
      {renderWords(aWords, 0, false)}
      {inlineSlot1}
      {renderWords(bWords, aWords.length, true)}
      {inlineSlot2}
      {renderWords(cWords.slice(0, 1), aWords.length + bWords.length, false)}
      {inlineSlot3}
      {renderWords(cWords.slice(1), aWords.length + bWords.length + 1, false)}
      {trailing}
    </p>
  );
}
