import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type PetMood =
  | 'curious'      // Before starting
  | 'encouraging'  // While completing a level
  | 'happy'        // After completing a level
  | 'ecstatic'     // After completing multiple levels
  | 'waiting'      // When viewing/tapping a locked level
  | 'welcoming';   // Returning to continue learning

interface JellyfishPetProps {
  mood: PetMood;
  size?: 'sm' | 'md' | 'lg';
  caption?: string;
  onTap?: () => void;
  className?: string;
}

const SIZE_MAP = {
  sm: 72,
  md: 112,
  lg: 150,
};

export const PET_DEFAULT_CAPTION: Record<PetMood, string> = {
  curious: 'Ready to dive into Stage 1?',
  encouraging: 'Keep swimming! You are doing great!',
  happy: 'Woohoo! Level complete!',
  ecstatic: 'Glowing streak! Multiple levels mastered!',
  waiting: 'Locked ahead — clear earlier levels first!',
  welcoming: 'Welcome back! Ready to continue?',
};

export const JellyfishPet: React.FC<JellyfishPetProps> = ({
  mood,
  size = 'md',
  caption,
  onTap,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [blinking, setBlinking] = useState(false);
  const [bouncing, setBouncing] = useState(false);
  const px = SIZE_MAP[size];

  // Natural eye blink every ~3.6s
  useEffect(() => {
    if (prefersReduced || mood === 'happy' || mood === 'ecstatic') return;
    const interval = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 150);
    }, 3600);
    return () => window.clearInterval(interval);
  }, [prefersReduced, mood]);

  const handleClick = () => {
    if (!prefersReduced) {
      setBouncing(true);
      window.setTimeout(() => setBouncing(false), 520);
    }
    onTap?.();
  };

  const tiltDeg =
    mood === 'curious'
      ? -6
      : mood === 'waiting'
      ? 5
      : mood === 'ecstatic'
      ? -4
      : 0;

  const displayCaption = caption ?? PET_DEFAULT_CAPTION[mood];

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {/* Bioluminescent celebration sparkles for happy/ecstatic */}
      {(mood === 'happy' || mood === 'ecstatic') && !prefersReduced && (
        <div className="pointer-events-none absolute -top-2 inset-x-0 flex justify-between px-1 z-20">
          <motion.span
            animate={{ y: [-2, -8, -2], opacity: [0.65, 1, 0.65], scale: [0.9, 1.15, 0.9] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="text-cyan-300 text-sm drop-shadow-[0_0_8px_rgba(103,232,249,0.9)]"
          >
            ✦
          </motion.span>
          <motion.span
            animate={{ y: [-4, -10, -4], opacity: [0.6, 1, 0.6], scale: [1, 1.2, 1] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
            className="text-amber-300 text-sm drop-shadow-[0_0_8px_rgba(252,211,77,0.9)]"
          >
            ★
          </motion.span>
        </div>
      )}

      <motion.button
        type="button"
        onClick={handleClick}
        aria-label={`Glowing Jellyfish pet (${mood}): ${displayCaption}`}
        animate={
          prefersReduced
            ? undefined
            : bouncing
            ? { y: [0, -12, 0], scaleX: [1, 0.93, 1.06, 1], scaleY: [1, 1.08, 0.95, 1] }
            : {
                y: [0, -7, 0],
                scaleX: [1, 1.05, 0.96, 1],
                scaleY: [1, 0.95, 1.04, 1],
              }
        }
        transition={
          bouncing
            ? { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
            : { duration: mood === 'ecstatic' ? 1.8 : 2.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer touch-manipulation"
        style={{ width: px, height: px, WebkitTapHighlightColor: 'transparent' }}
      >
        <svg
          viewBox="0 0 160 170"
          width={px}
          height={px}
          className="overflow-visible drop-shadow-[0_0_18px_rgba(103,232,249,0.45)]"
          aria-hidden="true"
        >
          <defs>
            {/* Outer glowing halo matching reference jellyfish */}
            <radialGradient id="jf-aura" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="rgba(165, 243, 252, 0.5)" />
              <stop offset="55%" stopColor="rgba(96, 165, 250, 0.22)" />
              <stop offset="100%" stopColor="rgba(34, 211, 238, 0)" />
            </radialGradient>

            {/* Translucent glowing dome gradient */}
            <radialGradient id="jf-bell" cx="40%" cy="26%" r="72%">
              <stop offset="0%" stopColor="#eff6ff" />
              <stop offset="48%" stopColor="#bae6fd" />
              <stop offset="85%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#60a5fa" />
            </radialGradient>

            {/* Volumetric light cone projecting down from bell */}
            <linearGradient id="jf-beam" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="rgba(186, 230, 253, 0.48)" />
              <stop offset="60%" stopColor="rgba(103, 232, 249, 0.14)" />
              <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
            </linearGradient>

            {/* Tentacle gradient */}
            <linearGradient id="jf-tentacle" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>

            <radialGradient id="jf-blush" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 114, 182, 0.45)" />
              <stop offset="100%" stopColor="rgba(244, 114, 182, 0)" />
            </radialGradient>
          </defs>

          {/* Soft Volumetric Light Aura & Downward Beam */}
          <circle cx="80" cy="70" r="68" fill="url(#jf-aura)" />
          <motion.polygon
            points="44,96 116,96 144,166 16,166"
            fill="url(#jf-beam)"
            animate={prefersReduced ? undefined : { opacity: [0.55, 0.9, 0.55] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          />

          <g transform={`rotate(${tiltDeg} 80 76)`}>
            {/* Swaying Ribbon Tentacles (4 fluid tentacles crossing/curling gently as in reference video) */}
            <motion.path
              d="M 56 96 Q 42 122 50 144"
              fill="none"
              stroke="url(#jf-tentacle)"
              strokeWidth="7.5"
              strokeLinecap="round"
              animate={
                prefersReduced
                  ? undefined
                  : {
                      d: [
                        'M 56 96 Q 40 120 48 143',
                        'M 56 96 Q 64 122 52 146',
                        'M 56 96 Q 40 120 48 143',
                      ],
                    }
              }
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.path
              d="M 72 98 Q 88 126 70 156"
              fill="none"
              stroke="url(#jf-tentacle)"
              strokeWidth="8.5"
              strokeLinecap="round"
              animate={
                prefersReduced
                  ? undefined
                  : {
                      d: [
                        'M 72 98 Q 92 126 68 156',
                        'M 72 98 Q 58 128 84 154',
                        'M 72 98 Q 92 126 68 156',
                      ],
                    }
              }
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.25 }}
            />
            <motion.path
              d="M 89 98 Q 71 128 92 156"
              fill="none"
              stroke="url(#jf-tentacle)"
              strokeWidth="8.5"
              strokeLinecap="round"
              animate={
                prefersReduced
                  ? undefined
                  : {
                      d: [
                        'M 89 98 Q 69 128 92 156',
                        'M 89 98 Q 104 124 76 154',
                        'M 89 98 Q 69 128 92 156',
                      ],
                    }
              }
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.1 }}
            />
            <motion.path
              d="M 105 95 Q 119 118 112 138"
              fill="none"
              stroke="url(#jf-tentacle)"
              strokeWidth="7"
              strokeLinecap="round"
              animate={
                prefersReduced
                  ? undefined
                  : {
                      d: [
                        'M 105 95 Q 120 116 112 138',
                        'M 105 95 Q 98 118 108 140',
                        'M 105 95 Q 120 116 112 138',
                      ],
                    }
              }
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
            />

            {/* Jellyfish Bell Underside Rim */}
            <ellipse cx="80" cy="94" rx="40" ry="11" fill="#38bdf8" opacity="0.55" />

            {/* Translucent Luminous Bell Body */}
            <path
              d="M 38 78 C 36 40, 56 24, 80 24 C 104 24, 124 40, 122 78 C 122 92, 108 98, 80 98 C 52 98, 38 92, 38 78 Z"
              fill="url(#jf-bell)"
            />

            {/* Soft Gloss Highlight on Dome (like frame_1/frame_3) */}
            <ellipse cx="95" cy="44" rx="14" ry="9" transform="rotate(24 95 44)" fill="#ffffff" opacity="0.45" />
            <ellipse cx="64" cy="40" rx="8" ry="4" transform="rotate(-20 64 40)" fill="#ffffff" opacity="0.3" />

            {/* Soft Pink Inner Cheek Glow */}
            <circle cx="52" cy="80" r="8" fill="url(#jf-blush)" />
            <circle cx="108" cy="80" r="8" fill="url(#jf-blush)" />

            {/* Characteristic Side-by-Side Eyes */}
            {mood === 'happy' ? (
              <>
                <ellipse cx="70" cy="70" rx="10" ry="11" fill="#ffffff" />
                <ellipse cx="92" cy="70" rx="10" ry="11" fill="#ffffff" />
                <path d="M 64 71 Q 70 64 76 71" fill="none" stroke="#1e1b4b" strokeWidth="3" strokeLinecap="round" />
                <path d="M 86 71 Q 92 64 98 71" fill="none" stroke="#1e1b4b" strokeWidth="3" strokeLinecap="round" />
              </>
            ) : mood === 'ecstatic' ? (
              <>
                <ellipse cx="70" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
                <ellipse cx="92" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
                <text x="70" y="75" textAnchor="middle" fill="#0284c7" fontSize="14" fontWeight="bold">★</text>
                <text x="92" y="75" textAnchor="middle" fill="#0284c7" fontSize="14" fontWeight="bold">★</text>
              </>
            ) : blinking ? (
              <>
                <ellipse cx="70" cy="70" rx="10" ry="11" fill="#ffffff" />
                <ellipse cx="92" cy="70" rx="10" ry="11" fill="#ffffff" />
                <line x1="63" y1="70" x2="77" y2="70" stroke="#1e1b4b" strokeWidth="2.8" strokeLinecap="round" />
                <line x1="85" y1="70" x2="99" y2="70" stroke="#1e1b4b" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                {/* Joined glossy white ovals + deep indigo/navy pupils */}
                <ellipse cx="70" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
                <ellipse cx="92" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
                <circle
                  cx={mood === 'curious' ? 72 : mood === 'waiting' ? 70 : 71}
                  cy={mood === 'waiting' ? 72.5 : 70.5}
                  r="6.2"
                  fill="#1e1b4b"
                />
                <circle
                  cx={mood === 'curious' ? 94 : mood === 'waiting' ? 92 : 93}
                  cy={mood === 'waiting' ? 72.5 : 70.5}
                  r="6.2"
                  fill="#1e1b4b"
                />
                <circle cx="73.5" cy="68" r="2" fill="#ffffff" />
                <circle cx="95.5" cy="68" r="2" fill="#ffffff" />
              </>
            )}

            {/* Iconic Soft-Blue Floating Rectangular Eyebrows (expression-driven!) */}
            <rect
              x="61"
              y={mood === 'encouraging' || mood === 'ecstatic' ? 50 : mood === 'waiting' ? 55 : 53}
              width="15"
              height="4.2"
              rx="2"
              fill="#60a5fa"
              transform={
                mood === 'curious'
                  ? 'rotate(-10 68 55)'
                  : mood === 'waiting'
                  ? 'rotate(10 68 57)'
                  : mood === 'happy' || mood === 'ecstatic'
                  ? 'rotate(-8 68 52)'
                  : undefined
              }
            />
            <rect
              x="85"
              y={mood === 'encouraging' || mood === 'ecstatic' ? 50 : mood === 'waiting' ? 55 : 53}
              width="15"
              height="4.2"
              rx="2"
              fill="#60a5fa"
              transform={
                mood === 'curious'
                  ? 'rotate(4 92 55)'
                  : mood === 'waiting'
                  ? 'rotate(-10 92 57)'
                  : mood === 'happy' || mood === 'ecstatic'
                  ? 'rotate(8 92 52)'
                  : undefined
              }
            />
          </g>
        </svg>
      </motion.button>

      {caption !== '' && (
        <div className="mt-1.5 max-w-[230px] rounded-full border border-cyan-400/35 bg-[#0b1428]/90 px-3 py-1 text-center text-[11px] font-semibold text-[#e6ebf2] shadow-sm">
          {displayCaption}
        </div>
      )}
    </div>
  );
};
