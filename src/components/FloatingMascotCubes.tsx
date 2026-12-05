import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { playPopTick, playSwooshTick } from '../lib/hoverTicks';

interface CubeTheme {
  face: string;
  side: string;
  top: string;
  eye: string;
}

const LEFT_THEMES: CubeTheme[] = [
  { face: '#E2F78C', side: '#418B5C', top: '#F0FBBD', eye: '#1B1B1B' },
  { face: '#9FDBFF', side: '#1C91FF', top: '#E9F7FF', eye: '#1B1B1B' },
  { face: '#FFE262', side: '#FE9C1A', top: '#FFF9DF', eye: '#1B1B1B' },
];

const RIGHT_THEMES: CubeTheme[] = [
  { face: '#FFC3DF', side: '#418B5C', top: '#FFF1F7', eye: '#1B1B1B' },
  { face: '#FFE262', side: '#E14322', top: '#FFF9DF', eye: '#1B1B1B' },
  { face: '#9FDBFF', side: '#2A3241', top: '#E9F7FF', eye: '#1B1B1B' },
];

interface MascotCubeProps {
  side: 'left' | 'right';
  themes: CubeTheme[];
  className: string;
}

function MascotCube({ side, themes, className }: MascotCubeProps) {
  const cubeRef = useRef<HTMLButtonElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const currentRef = useRef({ rx: 0, ry: 0, tx: 0, ty: 0, ex: 0, ey: 0 });

  const [hovered, setHovered] = useState(false);
  const [surprised, setSurprised] = useState(false);
  const [spinCount, setSpinCount] = useState(0);
  const [clickCount, setClickCount] = useState(0);
  const [themeIdx, setThemeIdx] = useState(0);
  const [recoilKey, setRecoilKey] = useState(0);

  const [pupilOffset, setPupilOffset] = useState({ x: 0, y: 0 });
  const [tiltTransform, setTiltTransform] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = 0;
    const tick = () => {
      const el = cubeRef.current;
      if (el && pointerRef.current.active) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = pointerRef.current.x - cx;
        const dy = pointerRef.current.y - cy;
        const dist = Math.hypot(dx, dy);

        // Eye & body look-at within +/-14deg and magnetic lean within 280px radius
        const nx = Math.max(-1, Math.min(1, dx / 260));
        const ny = Math.max(-1, Math.min(1, dy / 260));
        const falloff = Math.max(0, 1 - dist / 320) ** 2;

        const targetRy = nx * 16;
        const targetRx = -ny * 14;
        const targetTx = dx * falloff * 0.12;
        const targetTy = dy * falloff * 0.12;
        const targetEx = nx * 4.5;
        const targetEy = ny * 3.5;

        const c = currentRef.current;
        c.rx += (targetRx - c.rx) * 0.12;
        c.ry += (targetRy - c.ry) * 0.12;
        c.tx += (targetTx - c.tx) * 0.1;
        c.ty += (targetTy - c.ty) * 0.1;
        c.ex += (targetEx - c.ex) * 0.18;
        c.ey += (targetEy - c.ey) * 0.18;

        setTiltTransform({
          rx: Number(c.rx.toFixed(2)),
          ry: Number(c.ry.toFixed(2)),
          tx: Number(c.tx.toFixed(2)),
          ty: Number(c.ty.toFixed(2)),
        });
        setPupilOffset({
          x: Number(c.ex.toFixed(2)),
          y: Number(c.ey.toFixed(2)),
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const handleClick = () => {
    const next = clickCount + 1;
    setSurprised(true);
    setRecoilKey((k) => k + 1);
    window.setTimeout(() => setSurprised(false), 500);

    if (next >= 3) {
      setClickCount(0);
      setSpinCount((s) => s + 1);
      setThemeIdx((idx) => (idx + 1) % themes.length);
      playSwooshTick();
    } else {
      setClickCount(next);
      playPopTick();
    }
  };

  const palette = themes[themeIdx];
  const baseTiltZ = side === 'left' ? -8 : 7;

  return (
    <motion.button
      ref={cubeRef}
      type="button"
      data-tick-hover="soft"
      aria-label={`Interactive geometric buddy (${side}) — click to bounce or spin`}
      onClick={handleClick}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      style={{
        perspective: '700px',
        transform: `translate3d(${tiltTransform.tx}px, ${tiltTransform.ty}px, 0)`,
      }}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.94 }}
      className={`cursor-pointer select-none rounded-[22px] focus-visible:outline-2 focus-visible:outline-[#E2F78C] ${className}`}
    >
      <motion.div
        key={recoilKey}
        animate={{
          rotateX: tiltTransform.rx,
          rotateY: tiltTransform.ry + spinCount * 360,
          rotateZ: hovered ? baseTiltZ * 0.5 : baseTiltZ,
          scale: hovered ? 1.04 : 1,
        }}
        transition={
          spinCount > 0
            ? { duration: 0.65, ease: [0.23, 1, 0.32, 1] }
            : { type: 'spring', stiffness: 260, damping: 20 }
        }
        style={{ transformStyle: 'preserve-3d' }}
        className="relative h-20 w-20 drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)] sm:h-24 sm:w-24"
      >
        <svg viewBox="0 0 112 112" fill="none" className="h-full w-full" aria-hidden="true">
          {/* Top 3D chamfer */}
          <path d="M18 18L32 8H96L82 18H18Z" fill={palette.top} />
          {/* Side 3D chamfer */}
          <path d="M82 18L96 8V78L82 94V18Z" fill={palette.side} />
          {/* Front volumetric rounded face */}
          <rect x="12" y="18" width="72" height="76" rx="18" fill={palette.face} />
          {/* Eyes that track cursor */}
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <circle cx="36" cy="48" r="5" fill={palette.eye} />
            <circle cx="60" cy="48" r="5" fill={palette.eye} />
            <circle cx="34.5" cy="46.2" r="1.6" fill="#FFFFFF" />
            <circle cx="58.5" cy="46.2" r="1.6" fill="#FFFFFF" />
          </g>
          {/* Expression: surprised 'O' on click vs calm friendly smile */}
          {surprised ? (
            <circle cx="48" cy="67" r="5.5" fill={palette.eye} />
          ) : (
            <path
              d="M39 63C42 69 54 69 57 63"
              stroke={palette.eye}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          )}
        </svg>
      </motion.div>
    </motion.button>
  );
}

export function FloatingMascotCubes() {
  return (
    <div aria-hidden="false" className="pointer-events-none hidden lg:block">
      <div className="pointer-events-auto absolute top-6 -left-5 z-20 xl:-left-10">
        <MascotCube side="left" themes={LEFT_THEMES} className="" />
      </div>
      <div className="pointer-events-auto absolute -right-5 -bottom-5 z-20 xl:-right-10">
        <MascotCube side="right" themes={RIGHT_THEMES} className="" />
      </div>
    </div>
  );
}
