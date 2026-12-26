import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

interface MaskedRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/** Smoothly slides typography up out of an overflow mask without layout shifts. */
export const MaskedReveal: React.FC<MaskedRevealProps> = ({
  children,
  className = '',
  delay = 0,
}) => {
  const prefersReduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(wrapRef, { once: true, amount: 0.02 });

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={wrapRef} className={`overflow-hidden ${className}`}>
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={inView ? { y: '0%', opacity: 1 } : { y: '100%', opacity: 0 }}
        transition={{
          duration: 0.58,
          delay,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

interface CountUpMetricProps {
  value: string;
  className?: string;
}

/**
 * Animates numeric metric prefixes (e.g. "23", "20+", "6", "100%") on scroll entry.
 * Preserves final static display immediately under prefers-reduced-motion.
 */
export const CountUpMetric: React.FC<CountUpMetricProps> = ({ value, className = '' }) => {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLParagraphElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });

  const match = value.match(/^(\d+)(.*)$/);
  const targetNum = match ? Number(match[1]) : null;
  const suffix = match ? match[2] : '';

  const [displayNum, setDisplayNum] = useState<number>(targetNum ?? 0);

  useEffect(() => {
    if (prefersReduced || targetNum === null || !inView) {
      if (targetNum !== null) setDisplayNum(targetNum);
      return;
    }

    let rafId = 0;
    const durationMs = 850;
    const startMs = performance.now();

    const step = (nowMs: number) => {
      const t = Math.min(1, (nowMs - startMs) / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(Math.round(targetNum * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    setDisplayNum(0);
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [inView, prefersReduced, targetNum]);

  return (
    <p ref={ref} className={`tabular-nums whitespace-nowrap ${className}`}>
      {targetNum === null || prefersReduced ? value : `${displayNum}${suffix}`}
    </p>
  );
};

/**
 * Scroll-driven oversized horizontal typography connector inspired by modern SaaS transitions.
 * Clamped inside overflow-hidden and purely GPU translate3d so horizontal scrollWidth never increases.
 */
export const ScrollTypographyBand: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const bandRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: bandRef,
    offset: ['start end', 'end start'],
  });

  const shiftLeft = useTransform(scrollYProgress, [0, 1], ['6%', '-18%']);
  const shiftRight = useTransform(scrollYProgress, [0, 1], ['-16%', '6%']);

  return (
    <div
      ref={bandRef}
      aria-hidden="true"
      className="relative overflow-hidden border-b border-[#e6ebf2]/10 bg-[#070c14] py-6 sm:py-9 select-none"
    >
      <div className="space-y-1.5 sm:space-y-2">
        <motion.div
          style={prefersReduced ? undefined : { x: shiftLeft }}
          className="flex whitespace-nowrap font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-[0.14em] text-[#e6ebf2]/[0.14] will-change-transform"
        >
          <span className="pr-8">
            LANGUAGE MATRIX <span className="text-[#61dca3]/55">·</span> SMART PLANNER{' '}
            <span className="text-[#61dca3]/55">·</span> CAMERA SCANNER{' '}
            <span className="text-[#61dca3]/55">·</span> DOCUMENT VAULT{' '}
            <span className="text-[#61dca3]/55">·</span>
          </span>
          <span className="pr-8">
            LANGUAGE MATRIX <span className="text-[#61dca3]/55">·</span> SMART PLANNER{' '}
            <span className="text-[#61dca3]/55">·</span> CAMERA SCANNER{' '}
            <span className="text-[#61dca3]/55">·</span> DOCUMENT VAULT
          </span>
        </motion.div>

        <motion.div
          style={prefersReduced ? undefined : { x: shiftRight }}
          className="flex whitespace-nowrap font-mono-tech text-[11px] sm:text-xs tracking-[0.28em] uppercase text-[#61dca3]/60 will-change-transform"
        >
          <span className="pr-8">
            LEARN · ORGANIZE · GROW · PRIVATE CLOUD VAULT · 23 LANGUAGES · HD VOICE ·{' '}
          </span>
          <span className="pr-8">
            LEARN · ORGANIZE · GROW · PRIVATE CLOUD VAULT · 23 LANGUAGES · HD VOICE
          </span>
        </motion.div>
      </div>
    </div>
  );
};
