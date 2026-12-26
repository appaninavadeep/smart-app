import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface BrandIntroSplashProps {
  visible: boolean;
  onComplete: () => void;
}

const BRAND_LETTERS = ['Z', 'E', 'N', 'V', 'O', 'R', 'A'] as const;
const SPLIT_SPHERES = [
  { color: '#8c23d7', targetX: -144, targetY: 4, size: 18 },
  { color: '#a239ff', targetX: -96, targetY: -8, size: 22 },
  { color: '#ff2684', targetX: -48, targetY: 6, size: 24 },
  { color: '#e32299', targetX: 0, targetY: -4, size: 20 },
  { color: '#06a2f6', targetX: 48, targetY: 5, size: 24 },
  { color: '#197ad8', targetX: 96, targetY: -7, size: 22 },
  { color: '#275fbc', targetX: 144, targetY: 4, size: 18 },
] as const;

type SceneStage = 'drop' | 'split' | 'wordmark' | 'tagline' | 'portal';

/**
 * Full-screen ZENVORA brand launch introduction:
 * - Scene 1 (0.00s): Glossy black drop falls down from top onto light stage with squash impact
 * - Scene 2 (0.54s): Impact splits the black drop outward into radiant multi-color gradient orbs
 * - Scene 3 (1.14s): Orbs form BOTH the ZENVORA 3-ribbon Logo Mark and medium-weight ZENVORA wordmark + gradient arc
 * - Scene 4 (2.02s): Tagline "Learn. Organize. Grow." rises smoothly below the brand lockup
 * - Scene 5 (2.82s): Converges cleanly into the centered glowing ZENVORA capsule -> opens dark Landing Hero
 */
export const BrandIntroSplash: React.FC<BrandIntroSplashProps> = ({
  visible,
  onComplete,
}) => {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState<SceneStage>('drop');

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
      const doneTimer = window.setTimeout(onComplete, 1150);
      return () => window.clearTimeout(doneTimer);
    }

    setStage('drop');
    const t1 = window.setTimeout(() => setStage('split'), 540);
    const t2 = window.setTimeout(() => setStage('wordmark'), 1160);
    const t3 = window.setTimeout(() => setStage('tagline'), 2040);
    const t4 = window.setTimeout(() => setStage('portal'), 2840);
    const t5 = window.setTimeout(onComplete, 3660);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, [visible, prefersReduced, onComplete]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onComplete();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onComplete]);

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
            transition: { duration: prefersReduced ? 0.22 : 0.42, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-[120] overflow-hidden select-none flex items-center justify-center px-4 sm:px-8"
          style={{
            background:
              'linear-gradient(155deg, #ffffff 0%, #f4f7fc 55%, #e9eef9 100%)',
          }}
        >
          {/* Ambient color halo appearing as colors split */}
          <motion.div
            aria-hidden="true"
            animate={{
              opacity: isPortal ? 0 : stage === 'drop' ? 0.2 : 0.9,
              scale: stage === 'drop' ? 0.8 : 1.05,
            }}
            transition={{ duration: 0.55 }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(140, 35, 215, 0.1) 0%, rgba(255, 38, 132, 0.06) 28%, rgba(6, 162, 246, 0.07) 50%, transparent 72%)',
            }}
          />

          {/* Scene 5: Expanding Obsidian Dark Curtain -> Matches #070c14 Landing Canvas */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={isPortal ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.72 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-10"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(19, 36, 62, 0.95) 0%, #070c14 58%, #070c14 100%)',
            }}
          />

          {/* Main Centered Choreography Container */}
          <div className="relative z-20 flex w-full max-w-2xl flex-col items-center justify-center text-center">
            {/* SCENE 1: Black Liquid Drop Falling Down -> Impact Squash */}
            <AnimatePresence>
              {stage === 'drop' && !prefersReduced && (
                <motion.div
                  key="scene-black-drop"
                  initial={{ opacity: 0.4, y: -170, scaleX: 0.82, scaleY: 1.28 }}
                  animate={{
                    opacity: [0.6, 1, 1, 1],
                    y: [-170, 0, 8, 0],
                    scaleX: [0.82, 0.92, 1.32, 1.15],
                    scaleY: [1.28, 1.12, 0.72, 0.88],
                  }}
                  exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.14 } }}
                  transition={{
                    duration: 0.52,
                    times: [0, 0.68, 0.85, 1],
                    ease: [0.45, 0, 0.55, 1],
                  }}
                  className="relative flex flex-col items-center"
                >
                  <svg
                    viewBox="0 0 84 92"
                    className="h-14 w-14 sm:h-18 sm:w-18 drop-shadow-[0_14px_22px_rgba(0,0,0,0.28)]"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="zv-black-drop" cx="34%" cy="30%" r="72%">
                        <stop offset="0%" stopColor="#334155" />
                        <stop offset="38%" stopColor="#0f172a" />
                        <stop offset="100%" stopColor="#03040a" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M 42 8 C 54 25 70 43 70 58 C 70 73.5 57.5 84 42 84 C 26.5 84 14 73.5 14 58 C 14 43 30 25 42 8 Z"
                      fill="url(#zv-black-drop)"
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
                  {/* Impact shadow underneath the falling drop */}
                  <motion.div
                    initial={{ scaleX: 0.3, opacity: 0.1 }}
                    animate={{ scaleX: [0.35, 0.9, 1.35], opacity: [0.1, 0.28, 0.4] }}
                    transition={{ duration: 0.52, ease: 'easeIn' }}
                    className="-mt-1 h-2.5 w-14 rounded-full bg-black/35 blur-[3px]"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* SCENE 2: Colors Split Outward on Black Drop Impact */}
            <AnimatePresence>
              {stage === 'split' && !prefersReduced && (
                <motion.div
                  key="scene-color-split"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
                  className="relative flex h-24 w-full max-w-md items-center justify-center"
                >
                  {/* Expanding color shockwave ring at impact point */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.25, opacity: 0.75 }}
                    animate={{ scale: 3.4, opacity: 0 }}
                    transition={{ duration: 0.56, ease: 'easeOut' }}
                    className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#e32299]/55"
                  />
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.2, opacity: 0.65 }}
                    animate={{ scale: 2.6, opacity: 0 }}
                    transition={{ duration: 0.48, delay: 0.06, ease: 'easeOut' }}
                    className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-[#06a2f6]/55"
                  />

                  {/* Central obsidian core fading out as colors split apart */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 1.1, opacity: 0.95 }}
                    animate={{ scale: 0.2, opacity: 0 }}
                    transition={{ duration: 0.32, ease: 'easeOut' }}
                    className="absolute h-6 w-6 rounded-full bg-[#060414]"
                  />

                  {/* Multi-color split droplets bursting radially outward from the impact */}
                  {SPLIT_SPHERES.map((sp, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0.35, opacity: 0.9 }}
                      animate={{
                        x: sp.targetX,
                        y: [0, sp.targetY - 12, 0],
                        scale: [0.4, 1.18, 1],
                        opacity: 1,
                      }}
                      transition={{
                        duration: 0.52,
                        delay: Math.abs(idx - 3) * 0.025,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="absolute rounded-full shadow-[0_8px_18px_rgba(15,23,42,0.22)]"
                      style={{
                        width: `${sp.size}px`,
                        height: `${sp.size}px`,
                        background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${sp.color} 46%, #09071a 100%)`,
                      }}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* SCENE 3 & 4: ZENVORA 3-Ribbon Logo + Morphed Letter-by-Letter Wordmark + Arc + Tagline */}
            {showBrandLockup && (
              <motion.div
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center"
              >
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5">
                  {/* ZENVORA 3-Ribbon Brand Logo formed from the split colors */}
                  <motion.div
                    initial={prefersReduced ? false : { scale: 0.65, rotate: -6, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                    className="relative grid h-16 w-16 sm:h-20 sm:w-20 place-items-center overflow-hidden rounded-[24%] bg-[#060414] shadow-[0_16px_38px_-10px_rgba(15,23,42,0.26)]"
                  >
                    <svg viewBox="0 0 512 512" className="h-full w-full" aria-hidden="true">
                      <defs>
                        <linearGradient id="zv-lock-purple" x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#9e38fa" />
                          <stop offset="100%" stopColor="#721ac4" />
                        </linearGradient>
                        <linearGradient id="zv-lock-pink" x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#ff2684" />
                          <stop offset="100%" stopColor="#c618ac" />
                        </linearGradient>
                        <linearGradient id="zv-lock-blue" x1="20%" y1="0%" x2="80%" y2="100%">
                          <stop offset="0%" stopColor="#06a2f6" />
                          <stop offset="100%" stopColor="#275fbc" />
                        </linearGradient>
                      </defs>

                      <motion.path
                        d="M 118 275 C 142 275 163 295 163 322 C 163 347 141 363 114 363 C 96 363 83 360 79 351 C 75 342 76 327 78 313 C 81 290 97 275 118 275 Z"
                        fill="url(#zv-lock-purple)"
                        initial={prefersReduced ? false : { scale: 0.35, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.38, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                        style={{ transformOrigin: '118px 324px' }}
                      />
                      <motion.path
                        d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                        fill="url(#zv-lock-pink)"
                        initial={prefersReduced ? false : { y: 20, scale: 0.75, opacity: 0 }}
                        animate={{ y: 0, scale: 1, opacity: 1 }}
                        transition={{ duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                        style={{ transformOrigin: '215px 260px' }}
                      />
                      <g transform="translate(137, 0)">
                        <motion.path
                          d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                          fill="url(#zv-lock-blue)"
                          initial={prefersReduced ? false : { y: 20, scale: 0.75, opacity: 0 }}
                          animate={{ y: 0, scale: 1, opacity: 1 }}
                          transition={{ duration: 0.44, delay: 0.19, ease: [0.22, 1, 0.36, 1] }}
                          style={{ transformOrigin: '215px 260px' }}
                        />
                      </g>
                    </svg>
                  </motion.div>

                  {/* ZENVORA Wordmark + Violet-Pink-Cyan Curve */}
                  <div className="flex flex-col items-center sm:items-start">
                    <div
                      className="flex items-center justify-center font-medium tracking-[0.2em] text-[#0b1020]"
                      style={{
                        fontFamily: "'Space Grotesk', system-ui, sans-serif",
                        fontSize: 'clamp(1.85rem, 4.8vw, 3.25rem)',
                        lineHeight: 1.05,
                      }}
                    >
                      {BRAND_LETTERS.map((char, i) => (
                        <motion.span
                          key={char + i}
                          initial={
                            prefersReduced
                              ? { opacity: 1, y: 0 }
                              : { opacity: 0, y: 12, scale: 0.75, filter: 'blur(6px)' }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                          transition={{
                            duration: prefersReduced ? 0.15 : 0.4,
                            delay: prefersReduced ? 0 : i * 0.052,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="inline-block"
                        >
                          {char}
                        </motion.span>
                      ))}
                    </div>

                    <svg
                      viewBox="0 0 320 24"
                      className="mt-1 h-4 w-52 sm:w-64 overflow-visible"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="zv-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#8c23d7" />
                          <stop offset="50%" stopColor="#e32299" />
                          <stop offset="100%" stopColor="#06a2f6" />
                        </linearGradient>
                      </defs>
                      <motion.path
                        d="M 10 6 Q 158 24 308 6"
                        fill="none"
                        stroke="url(#zv-arc-grad)"
                        strokeWidth="3.8"
                        strokeLinecap="round"
                        initial={{ pathLength: prefersReduced ? 1 : 0, opacity: prefersReduced ? 1 : 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{
                          pathLength: { duration: prefersReduced ? 0.15 : 0.62, delay: prefersReduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: 0.18, delay: prefersReduced ? 0 : 0.22 },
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
                        transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.74 }}
                      />
                    </svg>
                  </div>
                </div>

                {/* SCENE 4: Tagline "Learn. Organize. Grow." */}
                <motion.p
                  initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  animate={showTagline ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                  transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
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
                initial={{ opacity: 0, scale: 0.62, filter: 'blur(8px)' }}
                animate={{ opacity: 1, scale: [0.78, 1.06, 1], filter: 'blur(0px)' }}
                transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex flex-col items-center"
              >
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.75 }}
                  animate={{ opacity: [0.35, 0.85, 0.4], scale: [0.85, 1.35, 1.5] }}
                  transition={{ duration: 0.72, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-8 rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(97, 220, 163, 0.36) 0%, rgba(6, 162, 246, 0.24) 45%, transparent 72%)',
                  }}
                />
                <div className="relative grid h-20 w-20 sm:h-24 sm:w-24 place-items-center overflow-hidden rounded-[26px] bg-[#060414] shadow-[0_24px_64px_-12px_rgba(97,220,163,0.45),0_0_0_1px_rgba(255,255,255,0.16)]">
                  <svg viewBox="0 0 512 512" className="h-full w-full" aria-hidden="true">
                    <defs>
                      <linearGradient id="zv-cap-purple" x1="20%" y1="0%" x2="80%" y2="100%">
                        <stop offset="0%" stopColor="#9e38fa" />
                        <stop offset="100%" stopColor="#721ac4" />
                      </linearGradient>
                      <linearGradient id="zv-cap-pink" x1="20%" y1="0%" x2="80%" y2="100%">
                        <stop offset="0%" stopColor="#ff2684" />
                        <stop offset="100%" stopColor="#c618ac" />
                      </linearGradient>
                      <linearGradient id="zv-cap-blue" x1="20%" y1="0%" x2="80%" y2="100%">
                        <stop offset="0%" stopColor="#06a2f6" />
                        <stop offset="100%" stopColor="#275fbc" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 118 275 C 142 275 163 295 163 322 C 163 347 141 363 114 363 C 96 363 83 360 79 351 C 75 342 76 327 78 313 C 81 290 97 275 118 275 Z"
                      fill="url(#zv-cap-purple)"
                    />
                    <path
                      d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                      fill="url(#zv-cap-pink)"
                    />
                    <g transform="translate(137, 0)">
                      <path
                        d="M 163 150 C 188 150 218 164 234 194 L 298 310 C 309 332 296 362 268 362 C 244 362 225 348 214 330 L 147 212 C 139 194 143 166 156 154 C 159 151 161 150 163 150 Z"
                        fill="url(#zv-cap-blue)"
                      />
                    </g>
                  </svg>
                </div>
              </motion.div>
            )}
          </div>

          {/* Accessible Skip Control */}
          {!isPortal && (
            <button
              type="button"
              onClick={onComplete}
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
