import { useRef, useState } from 'react';
import { motion } from 'framer-motion';

const POWER2_IN_OUT = [0.45, 0, 0.55, 1] as const;

/**
 * Inline geometric Pattern 1: Dual green bar (slides inner rectangle horizontally on hover).
 */
export function PatternBar({ className = '' }: { className?: string }) {
  const [hovered, setHovered] = useState(false);

  return (
    <span
      data-tick-hover="soft"
      aria-hidden="true"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      className={`mx-1.5 inline-flex cursor-pointer align-middle ${className}`}
    >
      <svg width="52" height="32" viewBox="0 0 52 32" fill="none" className="overflow-hidden rounded-[4px]">
        <rect width="52" height="32" rx="4" fill="#418B5C" />
        <motion.rect
          x="6"
          y="6"
          width="20"
          height="20"
          rx="2"
          fill="#E2F78C"
          animate={{ x: hovered ? 20 : 0 }}
          transition={{ duration: 0.55, ease: POWER2_IN_OUT }}
        />
      </svg>
    </span>
  );
}

/**
 * Inline geometric Pattern 2: Bowl semicircle (rotates 180deg in 3D on each hover entry).
 */
export function PatternBowl({ className = '' }: { className?: string }) {
  const [turns, setTurns] = useState(0);

  return (
    <span
      data-tick-hover="soft"
      aria-hidden="true"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setTurns((t) => t + 1);
      }}
      style={{ perspective: '420px' }}
      className={`mx-1.5 inline-flex cursor-pointer align-middle ${className}`}
    >
      <motion.span
        animate={{ rotateY: turns * 180 }}
        transition={{ duration: 0.85, ease: POWER2_IN_OUT }}
        style={{ transformStyle: 'preserve-3d' }}
        className="inline-flex"
      >
        <svg width="46" height="32" viewBox="0 0 46 32" fill="none">
          <path d="M0 4H46V12C46 23 36 32 23 32C10 32 0 23 0 12V4Z" fill="#FFC3DF" />
          <path d="M6 4H40V10C40 16.5 32.5 22 23 22C13.5 22 6 16.5 6 10V4Z" fill="#E14322" />
        </svg>
      </motion.span>
    </span>
  );
}

/**
 * Inline geometric Pattern 3: Twin dots / pill morph (slides across & scales on hover).
 */
export function PatternDots({ className = '' }: { className?: string }) {
  const [animTick, setAnimTick] = useState(0);
  const animatingRef = useRef(false);

  const handleEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || animatingRef.current) return;
    animatingRef.current = true;
    setAnimTick((c) => c + 1);
    window.setTimeout(() => {
      animatingRef.current = false;
    }, 680);
  };

  return (
    <span
      data-tick-hover="soft"
      aria-hidden="true"
      onPointerEnter={handleEnter}
      className={`mx-1.5 inline-flex cursor-pointer align-middle ${className}`}
    >
      <svg width="52" height="32" viewBox="0 0 52 32" fill="none" className="overflow-hidden rounded-[6px]">
        <rect width="52" height="32" rx="6" fill="#FFF9DF" />
        <motion.g
          key={animTick}
          initial={animTick === 0 ? false : { x: -24 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.65, ease: POWER2_IN_OUT }}
        >
          <circle cx="16" cy="16" r="10" fill="#FFE262" />
          <circle cx="36" cy="16" r="10" fill="#FE9C1A" />
        </motion.g>
      </svg>
    </span>
  );
}

/**
 * Inline geometric Pattern 4: Track & sliding disc (disc glides through tunnel on hover).
 */
export function PatternTrack({ className = '' }: { className?: string }) {
  const [animTick, setAnimTick] = useState(0);
  const busyRef = useRef(false);

  const handleEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || busyRef.current) return;
    busyRef.current = true;
    setAnimTick((c) => c + 1);
    window.setTimeout(() => {
      busyRef.current = false;
    }, 820);
  };

  return (
    <span
      data-tick-hover="soft"
      aria-hidden="true"
      onPointerEnter={handleEnter}
      className={`mx-1.5 inline-flex cursor-pointer align-middle ${className}`}
    >
      <svg width="54" height="32" viewBox="0 0 54 32" fill="none" className="overflow-hidden rounded-[6px]">
        <rect width="27" height="32" rx="3" fill="#9FDBFF" />
        <path d="M27 0H54V32H27C18.2 32 11 24.8 11 16C11 7.2 18.2 0 27 0Z" fill="#1C91FF" />
        <motion.circle
          key={animTick}
          cx="36"
          cy="16"
          r="9"
          fill="#FFC3DF"
          initial={animTick === 0 ? { x: 0 } : { x: -48 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.78, ease: POWER2_IN_OUT }}
        />
      </svg>
    </span>
  );
}

/**
 * Trust / Pre-Footer Pattern: Split Bauhaus tile (disc/rect split slide on mouse hover).
 */
export function PatternSplit({
  variant = 'green',
  size = 48,
}: {
  variant?: 'green' | 'blue' | 'pink';
  size?: number;
}) {
  const [hovered, setHovered] = useState(false);

  const colors =
    variant === 'blue'
      ? { a: '#1C91FF', b: '#9FDBFF', c: '#2A3241' }
      : variant === 'pink'
        ? { a: '#FFC3DF', b: '#1C91FF', c: '#E2F78C' }
        : { a: '#E2F78C', b: '#418B5C', c: '#1D6C3A' };

  return (
    <div
      data-tick-hover="soft"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      style={{ width: size, height: size }}
      className="cursor-pointer overflow-hidden rounded-[6px]"
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect width="48" height="48" fill="#F7F7F7" />
        <motion.rect
          x="0"
          y="0"
          width="16"
          height="48"
          fill={colors.a}
          animate={{ x: hovered ? 16 : 0 }}
          transition={{ duration: 0.55, ease: POWER2_IN_OUT }}
        />
        <motion.rect
          x="16"
          y="0"
          width="32"
          height="48"
          fill={colors.b}
          animate={{ x: hovered ? -16 : 0 }}
          transition={{ duration: 0.55, ease: POWER2_IN_OUT, delay: 0.04 }}
        />
        <motion.circle
          cx="32"
          cy="24"
          r="9"
          fill={colors.c}
          animate={{ x: hovered ? -16 : 0, scale: hovered ? 1.12 : 1 }}
          transition={{ duration: 0.55, ease: POWER2_IN_OUT, delay: 0.08 }}
        />
      </svg>
    </div>
  );
}

/**
 * Trust / Pre-Footer Pattern: 3D Cylinder Geometric Tile (rotates +180deg per hover entry).
 */
export function PatternCylinder({
  variant = 'amber',
  size = 48,
}: {
  variant?: 'amber' | 'vermilion' | 'navy';
  size?: number;
}) {
  const [turns, setTurns] = useState(0);

  const colors =
    variant === 'vermilion'
      ? { base: '#E14322', accent: '#FFE262', disk: '#FFF1F7' }
      : variant === 'navy'
        ? { base: '#2A3241', accent: '#9FDBFF', disk: '#FFFFFF' }
        : { base: '#FE9C1A', accent: '#FFE262', disk: '#FFFFFF' };

  return (
    <div
      data-tick-hover="soft"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setTurns((t) => t + 1);
      }}
      style={{ width: size, height: size, perspective: '500px' }}
      className="cursor-pointer"
      aria-hidden="true"
    >
      <motion.div
        animate={{ rotateY: turns * 180 }}
        transition={{ duration: 0.85, ease: POWER2_IN_OUT }}
        style={{ transformStyle: 'preserve-3d' }}
        className="h-full w-full overflow-hidden rounded-[6px]"
      >
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <rect width="48" height="48" fill={colors.base} />
          <rect x="0" y="30" width="48" height="18" fill={colors.accent} />
          <circle cx="24" cy="22" r="14" fill={colors.disk} />
        </svg>
      </motion.div>
    </div>
  );
}
