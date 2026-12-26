import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface BrandIntroSplashProps {
  visible: boolean;
  onComplete: () => void;
}

const BRAND_LETTERS = ['Z', 'E', 'N', 'V', 'O', 'R', 'A'] as const;
const SPLIT_SPHERES = [
  { color: '#8c23d7', pct: -1, targetY: 5, size: 17 },
  { color: '#a239ff', pct: -0.66, targetY: -8, size: 21 },
  { color: '#ff2684', pct: -0.33, targetY: 6, size: 23 },
  { color: '#e32299', pct: 0, targetY: -5, size: 19 },
  { color: '#06a2f6', pct: 0.33, targetY: 6, size: 23 },
  { color: '#197ad8', pct: 0.66, targetY: -7, size: 21 },
  { color: '#275fbc', pct: 1, targetY: 5, size: 17 },
] as const;

type SceneStage = 'drop' | 'split' | 'wordmark' | 'tagline' | 'portal';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Full-screen ZENVORA brand launch introduction:
 * - Scene 1 (0.00s): Glossy black drop falls onto center stage with fluid squash impact
 * - Scene 2 (0.52s): Impact splits the black drop radially into multi-color spheres (0px layout jump)
 * - Scene 3 (1.12s): Spheres resolve into ZENVORA 3-ribbon Logo Mark + wordmark + gradient arc
 * - Scene 4 (1.92s): Tagline "Learn. Organize. Grow." glides upward cleanly beneath lockup
 * - Scene 5 (2.78s): Full-bleed dark transition & centered glowing ZENVORA capsule -> Landing Hero
 */
export const BrandIntroSplash: React.FC<BrandIntroSplashProps> = ({
  visible,
  onComplete,
}) => {
  const uid = useId().replace(/:/g, '');
  const prefersReduced = Boolean(useReducedMotion());
  const [stage, setStage] = useState<SceneStage>('drop');
  const [burstSpread, setBurstSpread] = useState<number>(138);
  const [isShortViewport, setIsShortViewport] = useState<boolean>(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Responsive burst radius & drop travel so portrait (320px+) and landscape mobile never clip
  useEffect(() => {
    const syncViewport = () => {
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 844;
      setBurstSpread(Math.round(Math.max(96, Math.min(168, vw * 0.31))));
      setIsShortViewport(vh < 500);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport, { passive: true });
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    if (prefersReduced) {
      setStage('tagline');
      const doneTimer = window.setTimeout(() => onCompleteRef.current(), 1100);
      return () => window.clearTimeout(doneTimer);
    }

    setStage('drop');
    const timers = [
      window.setTimeout(() => setStage('split'), 520),
      window.setTimeout(() => setStage('wordmark'), 1120),
      window.setTimeout(() => setStage('tagline'), 1920),
      window.setTimeout(() => setStage('portal'), 2780),
      window.setTimeout(() => onCompleteRef.current(), 3560),
    ];

    const startedAt = Date.now();
    const onVisibility = () => {
      if (!document.hidden && Date.now() - startedAt > 3600) {
        onCompleteRef.current();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [visible, prefersReduced]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCompleteRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  const showBrandLockup = stage === 'wordmark' || stage === 'tagline';
  const showTagline = stage === 'tagline';
  const isPortal = stage === 'portal';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="zenvora-brand-intro"
          role="dialog"
          aria-modal="true"
          aria-label="Zenvora brand introduction"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: prefersReduced ? 0.22 : 0.44, ease: EASE_OUT_EXPO },
          }}
          className="fixed inset-0 h-dvh w-screen z-[120] overflow-hidden select-none flex items-center justify-center px-4 sm:px-8 pt-safe pb-safe"
          style={{
            background:
              'linear-gradient(155deg, #ffffff 0%, #f4f7fc 55%, #e9eef9 100%)',
          }}
        >
          {/* Ambient color halo appearing smoothly as colors split */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              opacity: isPortal ? 0 : stage === 'drop' ? 0.16 : 0.88,
              scale: stage === 'drop' ? 0.86 : 1.04,
            }}
            transition={{ duration: 0.52, ease: EASE_OUT_EXPO }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(140, 35, 215, 0.1) 0%, rgba(255, 38, 132, 0.06) 28%, rgba(6, 162, 246, 0.07) 50%, transparent 72%)',
            }}
          />

          {/* Scene 5: Full-bleed dark curtain crossfade (no scaled box edges) -> #070c14 Landing Canvas */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ opacity: isPortal ? 1 : 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="pointer-events-none fixed inset-0 z-10"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(19, 36, 62, 0.96) 0%, #070c14 58%, #070c14 100%)',
            }}
          />

          {/* Fixed-coordinate grid stage so concurrent entering/exiting scenes NEVER jump vertically */}
          <div className="relative z-20 grid w-full max-w-2xl min-h-[190px] sm:min-h-[250px] place-items-center text-center">
            <AnimatePresence mode="sync">
              {/* SCENE 1: Black Liquid Drop Falling Down -> Impact Squash */}
              {stage === 'drop' && !prefersReduced && (
                <motion.div
                  key="scene-black-drop"
                  initial={{
                    opacity: 0.35,
                    y: isShortViewport ? -88 : -132,
                    scaleX: 0.84,
                    scaleY: 1.24,
                  }}
                  animate={{
                    opacity: [0.65, 1, 1, 1],
                    y: [isShortViewport ? -88 : -132, 0, 7, 0],
                    scaleX: [0.84, 0.94, 1.28, 1.1],
                    scaleY: [1.24, 1.1, 0.76, 0.92],
                  }}
                  exit={{ opacity: 0, scale: 0.45, transition: { duration: 0.16, ease: 'easeIn' } }}
                  transition={{
                    duration: 0.5,
                    times: [0, 0.68, 0.86, 1],
                    ease: [0.42, 0, 0.58, 1],
                  }}
                  className="[grid-area:1/1] flex flex-col items-center justify-center will-change-transform"
                >
                  <svg
                    viewBox="0 0 84 92"
                    className="h-14 w-14 sm:h-16 sm:w-16"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id={`${uid}-black-drop`} cx="34%" cy="30%" r="72%">
                        <stop offset="0%" stopColor="#334155" />
                        <stop offset="38%" stopColor="#0f172a" />
                        <stop offset="100%" stopColor="#03040a" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M 42 8 C 54 25 70 43 70 58 C 70 73.5 57.5 84 42 84 C 26.5 84 14 73.5 14 58 C 14 43 30 25 42 8 Z"
                      fill={`url(#${uid}-black-drop)`}
                    />
                    <ellipse
                      cx="33"
                      cy="38"
                      rx="6"
                      ry="11"
                      fill="#ffffff"
                      opacity="0.32"
                      transform="rotate(-18 33 38)"
                    />
                  </svg>
                  <motion.div
                    initial={{ scaleX: 0.35, opacity: 0.1 }}
                    animate={{ scaleX: [0.35, 0.9, 1.3], opacity: [0.1, 0.25, 0.34] }}
                    transition={{ duration: 0.5, ease: 'easeIn' }}
                    className="-mt-1 h-2.5 w-14 rounded-full will-change-transform"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(3,4,10,0.42) 0%, transparent 72%)',
                    }}
                  />
                </motion.div>
              )}

              {/* SCENE 2: Colors Split Outward on Black Drop Impact */}
              {stage === 'split' && !prefersReduced && (
                <motion.div
                  key="scene-color-split"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.72, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
                  className="[grid-area:1/1] relative flex h-24 w-full max-w-md items-center justify-center will-change-transform"
                >
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.25, opacity: 0.72 }}
                    animate={{ scale: 3.1, opacity: 0 }}
                    transition={{ duration: 0.54, ease: 'easeOut' }}
                    className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#e32299]/55"
                  />
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.2, opacity: 0.62 }}
                    animate={{ scale: 2.45, opacity: 0 }}
                    transition={{ duration: 0.46, delay: 0.06, ease: 'easeOut' }}
                    className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#06a2f6]/55"
                  />
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 1.05, opacity: 0.9 }}
                    animate={{ scale: 0.18, opacity: 0 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    className="absolute h-6 w-6 rounded-full bg-[#060414]"
                  />

                  {SPLIT_SPHERES.map((sp, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0.35, opacity: 0.85 }}
                      animate={{
                        x: sp.pct * burstSpread,
                        y: [0, sp.targetY - 12, 0],
                        scale: [0.42, 1.15, 1],
                        opacity: 1,
                      }}
                      transition={{
                        duration: 0.52,
                        delay: Math.abs(idx - 3) * 0.025,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="absolute rounded-full shadow-[0_8px_18px_rgba(15,23,42,0.2)] will-change-transform"
                      style={{
                        width: `${sp.size}px`,
                        height: `${sp.size}px`,
                        background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${sp.color} 46%, #09071a 100%)`,
                      }}
                    />
                  ))}
                </motion.div>
              )}

              {/* SCENE 3 & 4: ZENVORA 3-Ribbon Logo + Wordmark + Gradient Arc + Tagline */}
              {showBrandLockup && (
                <motion.div
                  key="scene-brand-lockup"
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    prefersReduced
                      ? { opacity: 0, transition: { duration: 0.2 } }
                      : { opacity: 0, scale: 0.9, transition: { duration: 0.28, ease: EASE_OUT_EXPO } }
                  }
                  transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
                  className="[grid-area:1/1] flex flex-col items-center will-change-transform"
                >
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
                    {/* ZENVORA 3-Ribbon Brand Logo animated as clean GPU-safe SVG layers (WebKit/Chrome/Firefox identical) */}
                    <motion.div
                      initial={prefersReduced ? false : { scale: 0.72, rotate: -5, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
                      className="relative grid h-14 w-14 sm:h-20 sm:w-20 place-items-center overflow-hidden rounded-[24%] bg-[#060414] shadow-[0_14px_34px_-10px_rgba(15,23,42,0.28)] will-change-transform"
                    >
                      <svg viewBox="0 0 512 512" className="h-full w-full" aria-hidden="true">
                        <defs>
                          <radialGradient id={`${uid}-lock-bg`} cx="50%" cy="48%" r="72%">
                            <stop offset="0%" stopColor="#09071a" />
                            <stop offset="65%" stopColor="#04020f" />
                            <stop offset="100%" stopColor="#020108" />
                          </radialGradient>
                          <linearGradient id={`${uid}-lock-purple`} x1="20%" y1="0%" x2="80%" y2="100%">
                            <stop offset="0%" stopColor="#9e38fa" />
                            <stop offset="55%" stopColor="#8c23d7" />
                            <stop offset="100%" stopColor="#721ac4" />
                          </linearGradient>
                          <linearGradient id={`${uid}-lock-pink`} x1="20%" y1="0%" x2="80%" y2="100%">
                            <stop offset="0%" stopColor="#ff2684" />
                            <stop offset="50%" stopColor="#e32299" />
                            <stop offset="100%" stopColor="#c618ac" />
                          </linearGradient>
                          <linearGradient id={`${uid}-lock-blue`} x1="20%" y1="0%" x2="80%" y2="100%">
                            <stop offset="0%" stopColor="#06a2f6" />
                            <stop offset="52%" stopColor="#197ad8" />
                            <stop offset="100%" stopColor="#275fbc" />
                          </linearGradient>
                        </defs>
                        <rect width="512" height="512" fill={`url(#${uid}-lock-bg)`} />

                        <motion.path
                          d="M 118 275 C 142 275 163 295 163 322 C 163 347 141 363 114 363 C 96 363 83 360 79 351 C 75 342 76 327 78 313 C 81 290 97 275 118 275 Z"
                          fill={`url(#${uid}-lock-purple)`}
                          initial={prefersReduced ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.34, delay: 0.04, ease: EASE_OUT_EXPO }}
                        />
                        <motion.path
                          d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                          fill={`url(#${uid}-lock-pink)`}
                          initial={prefersReduced ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.38, delay: 0.11, ease: EASE_OUT_EXPO }}
                        />
                        <g transform="translate(137, 0)">
                          <motion.path
                            d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                            fill={`url(#${uid}-lock-blue)`}
                            initial={prefersReduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.4, delay: 0.18, ease: EASE_OUT_EXPO }}
                          />
                        </g>
                      </svg>
                    </motion.div>

                    {/* ZENVORA Wordmark (compositor-only GPU transform/opacity) + Signature Arc */}
                    <div className="flex flex-col items-center sm:items-start">
                      <div
                        className="flex items-center justify-center font-medium tracking-[0.14em] sm:tracking-[0.2em] text-[#0b1020]"
                        style={{
                          fontFamily: "'Space Grotesk', system-ui, sans-serif",
                          fontSize: 'clamp(1.42rem, 4.4vw, 3.25rem)',
                          lineHeight: 1.05,
                        }}
                      >
                        {BRAND_LETTERS.map((char, i) => (
                          <motion.span
                            key={char + i}
                            initial={
                              prefersReduced
                                ? { opacity: 1, y: 0, scale: 1 }
                                : { opacity: 0, y: 12, scale: 0.86 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                              duration: prefersReduced ? 0.15 : 0.36,
                              delay: prefersReduced ? 0 : i * 0.048,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="inline-block will-change-transform"
                          >
                            {char}
                          </motion.span>
                        ))}
                      </div>

                      <svg
                        viewBox="0 0 320 24"
                        className="mt-1 h-4 w-44 sm:w-64 overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id={`${uid}-arc-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#8c23d7" />
                            <stop offset="50%" stopColor="#e32299" />
                            <stop offset="100%" stopColor="#06a2f6" />
                          </linearGradient>
                        </defs>
                        <motion.path
                          d="M 10 6 Q 158 24 308 6"
                          fill="none"
                          stroke={`url(#${uid}-arc-grad)`}
                          strokeWidth="3.8"
                          strokeLinecap="round"
                          initial={{ pathLength: prefersReduced ? 1 : 0, opacity: prefersReduced ? 1 : 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{
                            pathLength: {
                              duration: prefersReduced ? 0.15 : 0.58,
                              delay: prefersReduced ? 0 : 0.22,
                              ease: EASE_OUT_EXPO,
                            },
                            opacity: { duration: 0.18, delay: prefersReduced ? 0 : 0.2 },
                          }}
                        />
                        <motion.path
                          d="M 294 2 L 310 6 L 301 16"
                          fill="none"
                          stroke="#06a2f6"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: prefersReduced ? 1 : 0, opacity: prefersReduced ? 1 : 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.7 }}
                        />
                      </svg>
                    </div>
                  </div>

                  {/* SCENE 4: Tagline "Learn. Organize. Grow." */}
                  <motion.p
                    initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    animate={showTagline ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                    className="mt-4 sm:mt-5 text-[11px] sm:text-sm font-medium uppercase tracking-[0.28em] text-[#334155]"
                  >
                    Learn. Organize. Grow.
                  </motion.p>
                </motion.div>
              )}

              {/* SCENE 5: Converges cleanly into centered ZENVORA 3-Ribbon Obsidian Capsule -> Hero */}
              {isPortal && (
                <motion.div
                  key="scene-portal"
                  initial={{ opacity: 0, scale: 0.76 }}
                  animate={{ opacity: 1, scale: [0.82, 1.04, 1] }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.24 } }}
                  transition={{ duration: 0.54, times: [0, 0.72, 1], ease: EASE_OUT_EXPO }}
                  className="[grid-area:1/1] relative flex flex-col items-center will-change-transform"
                >
                  <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.78 }}
                    animate={{ opacity: [0.35, 0.8, 0.42], scale: [0.88, 1.24, 1.36] }}
                    transition={{ duration: 0.68, ease: 'easeOut' }}
                    className="pointer-events-none absolute -inset-10 rounded-full will-change-transform"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(97, 220, 163, 0.32) 0%, rgba(6, 162, 246, 0.18) 42%, transparent 70%)',
                    }}
                  />
                  <div className="relative grid h-16 w-16 sm:h-24 sm:w-24 place-items-center overflow-hidden rounded-[24px] bg-[#060414] shadow-[0_24px_64px_-12px_rgba(97,220,163,0.45),0_0_0_1px_rgba(255,255,255,0.16)]">
                    <svg viewBox="0 0 512 512" className="h-full w-full" aria-hidden="true">
                      <defs>
                        <radialGradient id={`${uid}-cap-bg`} cx="50%" cy="48%" r="72%">
                          <stop offset="0%" stopColor="#09071a" />
                          <stop offset="65%" stopColor="#04020f" />
                          <stop offset="100%" stopColor="#020108" />
                        </radialGradient>
                        <linearGradient id={`${uid}-cap-purple`} x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#9e38fa" />
                          <stop offset="55%" stopColor="#8c23d7" />
                          <stop offset="100%" stopColor="#721ac4" />
                        </linearGradient>
                        <linearGradient id={`${uid}-cap-pink`} x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#ff2684" />
                          <stop offset="50%" stopColor="#e32299" />
                          <stop offset="100%" stopColor="#c618ac" />
                        </linearGradient>
                        <linearGradient id={`${uid}-cap-blue`} x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#06a2f6" />
                          <stop offset="52%" stopColor="#197ad8" />
                          <stop offset="100%" stopColor="#275fbc" />
                        </linearGradient>
                      </defs>
                      <rect width="512" height="512" fill={`url(#${uid}-cap-bg)`} />
                      <path
                        d="M 118 275 C 142 275 163 295 163 322 C 163 347 141 363 114 363 C 96 363 83 360 79 351 C 75 342 76 327 78 313 C 81 290 97 275 118 275 Z"
                        fill={`url(#${uid}-cap-purple)`}
                      />
                      <path
                        d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                        fill={`url(#${uid}-cap-pink)`}
                      />
                      <g transform="translate(137, 0)">
                        <path
                          d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                          fill={`url(#${uid}-cap-blue)`}
                        />
                      </g>
                    </svg>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Accessible Skip Control */}
          {!isPortal && (
            <button
              type="button"
              onClick={() => onCompleteRef.current()}
              className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-30 rounded-full border border-slate-900/15 bg-white/85 px-4 py-2 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm transition hover:border-slate-900/35 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 touch-manipulation"
            >
              Skip Intro
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
