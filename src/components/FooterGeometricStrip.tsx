import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * Scroll-scrubbed 3D unfolding oversized geometric Bauhaus strip at the bottom of the footer.
 * Replicates the dramatic unfolding geometry seen at 01:05–01:16 of the reference video
 * with original Calm Shield geometric compositions.
 */
export function FooterGeometricStrip() {
  const containerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end end'],
  });

  // Synchronized 3D Perspective Unfold Transforms
  const leftDoorRotateY = useTransform(scrollYProgress, [0.15, 0.85], [-82, 0]);
  const limeFanScaleX = useTransform(scrollYProgress, [0.22, 0.92], [0.08, 1]);
  const centerBowlsRotateX = useTransform(scrollYProgress, [0.2, 0.88], [84, 0]);
  const capsuleScaleX = useTransform(scrollYProgress, [0.25, 0.92], [0.28, 1]);
  const rightBlocksRotateX = useTransform(scrollYProgress, [0.3, 0.96], [76, 0]);
  const rightBlocksY = useTransform(scrollYProgress, [0.3, 0.96], [42, 0]);

  return (
    <div
      ref={containerRef}
      style={{ perspective: '1100px' }}
      className="overflow-hidden pt-4 pb-0"
      aria-hidden="true"
    >
      <div className="grid grid-cols-12 items-end gap-3 sm:gap-5">
        {/* Group 1 (Left 4 cols): Green Door Flap + Expanding Lime Quarter-Circle */}
        <motion.div
          data-tick-hover="soft"
          whileHover={{ y: -4 }}
          className="col-span-4 flex h-24 items-end sm:h-40"
        >
          <motion.div
            style={{
              rotateY: leftDoorRotateY,
              transformOrigin: 'left center',
              transformStyle: 'preserve-3d',
            }}
            className="h-full w-1/3 shrink-0 bg-[#418B5C]"
          />
          <motion.div
            style={{
              scaleX: limeFanScaleX,
              transformOrigin: 'left bottom',
            }}
            className="h-full w-2/3 rounded-tr-full bg-[#E2F78C]"
          />
        </motion.div>

        {/* Group 2 (Middle 3 cols): Stacked Vermilion & Pastel-Pink Folding Bowls */}
        <motion.div
          data-tick-hover="soft"
          whileHover={{ y: -4 }}
          style={{
            rotateX: centerBowlsRotateX,
            transformOrigin: 'bottom center',
            transformStyle: 'preserve-3d',
          }}
          className="col-span-3 flex h-24 flex-col justify-end gap-1 sm:h-40"
        >
          <div className="h-[46%] w-full rounded-b-full bg-[#E14322]" />
          <div className="h-[52%] w-full rounded-b-full bg-[#FFC3DF]" />
        </motion.div>

        {/* Group 3 (Center-Right 3 cols): Expanding Sky-Blue + Cobalt Bauhaus Capsule */}
        <motion.div
          data-tick-hover="soft"
          whileHover={{ y: -4 }}
          style={{
            scaleX: capsuleScaleX,
            transformOrigin: 'center center',
          }}
          className="col-span-3 flex h-24 items-end sm:h-40"
        >
          <div className="relative h-full w-full overflow-hidden rounded-full bg-[#9FDBFF]">
            <div className="h-full w-1/2 rounded-l-full bg-[#1C91FF]" />
          </div>
        </motion.div>

        {/* Group 4 (Far Right 2 cols): Rising Warm Amber + Charcoal Monolith */}
        <motion.div
          data-tick-hover="soft"
          whileHover={{ y: -4 }}
          style={{
            rotateX: rightBlocksRotateX,
            y: rightBlocksY,
            transformOrigin: 'bottom center',
            transformStyle: 'preserve-3d',
          }}
          className="col-span-2 grid h-24 grid-cols-2 items-end gap-1.5 sm:h-40 sm:gap-2"
        >
          <div className="h-[78%] w-full rounded-t-[4px] bg-[#FE9C1A]" />
          <div className="h-full w-full rounded-t-[4px] bg-[#2A3241]" />
        </motion.div>
      </div>
    </div>
  );
}
