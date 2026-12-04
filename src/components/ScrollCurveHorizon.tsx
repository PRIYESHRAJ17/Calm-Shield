import { useEffect, useRef } from 'react';

/**
 * Scroll-velocity-reactive convex dark horizon curve transitioning #1B1B1B into #FFFFFF.
 * Matches Dust's `ScrollCurve` quadratic Bezier bend driven by smoothed scroll velocity.
 */
export function ScrollCurveHorizon() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastScrollY = window.scrollY;
    let velocity = 0;
    let smoothBend = 0;
    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(48, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onScroll = () => {
      const y = window.scrollY;
      velocity = Math.max(-42, Math.min(42, (y - lastScrollY) * 0.9));
      lastScrollY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const draw = () => {
      velocity *= 0.86;
      const targetBend = prefersReduced ? 0 : velocity;
      smoothBend += (targetBend - smoothBend) * 0.16;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Resting downward convex curve from #1B1B1B plus scroll-velocity bend
      const edgeY = Math.round(height * 0.22);
      const restingApex = Math.round(height * 1.15);
      const dynamicControlY = Math.max(4, Math.min(height * 1.55, restingApex + smoothBend));

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width, 0);
      ctx.lineTo(width, edgeY);
      ctx.quadraticCurveTo(width / 2, dynamicControlY, 0, edgeY);
      ctx.closePath();
      ctx.fillStyle = '#1B1B1B';
      ctx.fill();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="w-full overflow-hidden bg-white leading-none" aria-hidden="true">
      <canvas ref={canvasRef} className="pointer-events-none block h-12 w-full sm:h-16 lg:h-20" />
    </div>
  );
}
