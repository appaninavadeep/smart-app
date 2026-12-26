import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type PandaMood =
  | 'curious'      // Before starting
  | 'encouraging'  // While completing a level
  | 'happy'        // After completing a level
  | 'ecstatic'     // After completing multiple levels
  | 'waiting'      // When viewing/tapping a locked level
  | 'welcoming';   // Returning to continue learning

interface PandaMascotProps {
  mood: PandaMood;
  size?: 'sm' | 'md' | 'lg';
  caption?: string;
  onTap?: () => void;
  className?: string;
}

const SIZE_MAP = {
  sm: 72,
  md: 112,
  lg: 146,
};

export const MOOD_DEFAULT_CAPTION: Record<PandaMood, string> = {
  curious: 'Ready for your first stage?',
  encouraging: 'Keep going! You are doing great!',
  happy: 'Woohoo! Level complete!',
  ecstatic: 'Unstoppable streak! So proud of you!',
  waiting: 'Waiting patiently — clear earlier stages first!',
  welcoming: 'Welcome back! Ready to continue?',
};

export const PandaMascot: React.FC<PandaMascotProps> = ({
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

  // Subtle natural eye blink every ~3.8s
  useEffect(() => {
    if (prefersReduced || mood === 'happy' || mood === 'ecstatic') return;
    const interval = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 150);
    }, 3800);
    return () => window.clearInterval(interval);
  }, [prefersReduced, mood]);

  const handleClick = () => {
    if (!prefersReduced) {
      setBouncing(true);
      window.setTimeout(() => setBouncing(false), 500);
    }
    onTap?.();
  };

  const headTilt =
    mood === 'curious'
      ? -7
      : mood === 'waiting'
      ? 5
      : mood === 'ecstatic'
      ? -4
      : 0;

  const armAnim =
    mood === 'happy' || mood === 'ecstatic'
      ? -28
      : mood === 'welcoming' || mood === 'encouraging'
      ? -18
      : 0;

  const displayCaption = caption ?? MOOD_DEFAULT_CAPTION[mood];

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {/* Celebration Sparkles for Happy / Ecstatic */}
      {(mood === 'happy' || mood === 'ecstatic') && !prefersReduced && (
        <div className="pointer-events-none absolute -top-2 inset-x-0 flex justify-between px-1 z-20">
          <motion.span
            animate={{ y: [-2, -8, -2], opacity: [0.7, 1, 0.7], scale: [0.9, 1.15, 0.9] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="text-amber-300 text-sm drop-shadow-[0_0_6px_rgba(252,211,77,0.85)]"
          >
            ✦
          </motion.span>
          <motion.span
            animate={{ y: [-4, -10, -4], opacity: [0.6, 1, 0.6], scale: [1, 1.2, 1] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
            className="text-[#61dca3] text-sm drop-shadow-[0_0_6px_rgba(97,220,163,0.85)]"
          >
            ★
          </motion.span>
        </div>
      )}

      <motion.button
        type="button"
        onClick={handleClick}
        aria-label={`Bamboo Panda mascot (${mood}): ${displayCaption}`}
        animate={
          prefersReduced
            ? undefined
            : bouncing
            ? { y: [0, -10, 0], scale: [1, 1.07, 1] }
            : mood === 'ecstatic'
            ? { y: [0, -5, 0], scale: [1, 1.025, 1] }
            : { y: [0, -3, 0], scale: [1, 1.012, 1] }
        }
        transition={
          bouncing
            ? { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
            : { duration: mood === 'ecstatic' ? 1.5 : 3.4, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61dca3] cursor-pointer touch-manipulation"
        style={{ width: px, height: px, WebkitTapHighlightColor: 'transparent' }}
      >
        <svg
          viewBox="0 0 160 160"
          width={px}
          height={px}
          className="overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="panda-fur-head" cx="42%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="72%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
            <radialGradient id="panda-fur-body" cx="45%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="75%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
            <radialGradient id="panda-dark" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="55%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
            <radialGradient id="panda-cheek" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(251, 113, 133, 0.72)" />
              <stop offset="100%" stopColor="rgba(251, 113, 133, 0)" />
            </radialGradient>
          </defs>

          {/* Soft ground shadow */}
          <ellipse cx="80" cy="147" rx="38" ry="8" fill="rgba(7,12,20,0.45)" />

          {/* Lower Body & Chubby Belly */}
          <ellipse cx="80" cy="121" rx="36" ry="27" fill="url(#panda-dark)" />
          <ellipse cx="80" cy="123" rx="23" ry="19" fill="url(#panda-fur-body)" />

          {/* Cute Feet */}
          <ellipse cx="56" cy="141" rx="12" ry="8" fill="url(#panda-dark)" />
          <ellipse cx="104" cy="141" rx="12" ry="8" fill="url(#panda-dark)" />
          <ellipse cx="56" cy="141" rx="6" ry="4" fill="#475569" opacity="0.55" />
          <ellipse cx="104" cy="141" rx="6" ry="4" fill="#475569" opacity="0.55" />

          {/* Left Arm (waves/cheers dynamically) */}
          <g transform={`rotate(${-armAnim} 46 108)`}>
            <ellipse cx="42" cy="117" rx="11" ry="17" transform="rotate(24 42 117)" fill="url(#panda-dark)" />
            {/* Small bamboo sprig when welcoming/curious */}
            {(mood === 'welcoming' || mood === 'curious') && (
              <g transform="translate(23, 94) rotate(-18)">
                <rect x="6" y="8" width="4" height="24" rx="2" fill="#4ade80" />
                <ellipse cx="4" cy="12" rx="6" ry="2.8" transform="rotate(-24 4 12)" fill="#61dca3" />
                <ellipse cx="13" cy="16" rx="6" ry="2.8" transform="rotate(22 13 16)" fill="#34d399" />
              </g>
            )}
          </g>

          {/* Right Arm */}
          <g transform={`rotate(${armAnim} 114 108)`}>
            <ellipse cx="118" cy="117" rx="11" ry="17" transform="rotate(-24 118 117)" fill="url(#panda-dark)" />
          </g>

          {/* Head Group with Mood Tilt */}
          <g transform={`rotate(${headTilt} 80 68)`}>
            {/* Round Dark Ears */}
            <circle cx="42" cy="34" r="16" fill="url(#panda-dark)" />
            <circle cx="118" cy="34" r="16" fill="url(#panda-dark)" />
            <circle cx="43" cy="35" r="7" fill="#334155" opacity="0.65" />
            <circle cx="117" cy="35" r="7" fill="#334155" opacity="0.65" />

            {/* Fluffy 3D Head */}
            <ellipse cx="80" cy="68" rx="46" ry="39" fill="url(#panda-fur-head)" />

            {/* Characteristic Dark Eye Patches */}
            <ellipse cx="59" cy="66" rx="14" ry="16" transform="rotate(-14 59 66)" fill="url(#panda-dark)" />
            <ellipse cx="101" cy="66" rx="14" ry="16" transform="rotate(14 101 66)" fill="url(#panda-dark)" />

            {/* Expressive Eyes by Mood */}
            {mood === 'happy' ? (
              <>
                <path d="M 52 67 Q 59 59 66 67" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M 94 67 Q 101 59 108 67" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : mood === 'ecstatic' ? (
              <>
                <text x="59" y="72" textAnchor="middle" fill="#fde047" fontSize="16" fontWeight="bold">★</text>
                <text x="101" y="72" textAnchor="middle" fill="#fde047" fontSize="16" fontWeight="bold">★</text>
              </>
            ) : blinking ? (
              <>
                <line x1="52" y1="67" x2="66" y2="67" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
                <line x1="94" y1="67" x2="108" y2="67" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                {/* Glossy Eye Whites & Pupils */}
                <circle cx="59" cy="66" r="7.5" fill="#ffffff" />
                <circle cx="101" cy="66" r="7.5" fill="#ffffff" />
                <circle
                  cx={mood === 'waiting' ? 59 : 60.5}
                  cy={mood === 'waiting' ? 68 : 65.5}
                  r="4.7"
                  fill="#0f172a"
                />
                <circle
                  cx={mood === 'waiting' ? 101 : 102.5}
                  cy={mood === 'waiting' ? 68 : 65.5}
                  r="4.7"
                  fill="#0f172a"
                />
                {/* Large sparkly catchlights */}
                <circle cx="62.2" cy="63.5" r="2" fill="#ffffff" />
                <circle cx="104.2" cy="63.5" r="2" fill="#ffffff" />
                <circle cx="57.5" cy="68.2" r="1" fill="#67e8f9" />
                <circle cx="99.5" cy="68.2" r="1" fill="#67e8f9" />
                {/* Gentle half-eyelids for patient waiting mood */}
                {mood === 'waiting' && (
                  <>
                    <path d="M 51 62 Q 59 58 67 62" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M 93 62 Q 101 58 109 62" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
                  </>
                )}
              </>
            )}

            {/* Rosy Cheeks */}
            <circle cx="44" cy="79" r="9" fill="url(#panda-cheek)" />
            <circle cx="116" cy="79" r="9" fill="url(#panda-cheek)" />

            {/* Cute Button Nose */}
            <ellipse cx="80" cy="76" rx="6" ry="4" fill="#0f172a" />
            <ellipse cx="78.5" cy="74.8" rx="1.8" ry="0.9" fill="#94a3b8" opacity="0.6" />

            {/* Mouth Expression */}
            {mood === 'happy' || mood === 'ecstatic' ? (
              <path
                d="M 70 83 Q 80 94 90 83 Z"
                fill="#fb7185"
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            ) : mood === 'waiting' ? (
              <path
                d="M 75 85 Q 80 83 85 85"
                fill="none"
                stroke="#0f172a"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
            ) : mood === 'curious' ? (
              <circle cx="80" cy="85" r="3" fill="#0f172a" />
            ) : (
              <path
                d="M 72 82 Q 76 87 80 82 Q 84 87 88 82"
                fill="none"
                stroke="#0f172a"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Emerald headband / tiny sprout accent connecting to Smart Life Hub theme */}
            <circle cx="80" cy="27" r="4" fill="#61dca3" />
          </g>
        </svg>
      </motion.button>

      {caption !== '' && (
        <div className="mt-1.5 max-w-[230px] rounded-full border border-[#61dca3]/35 bg-[#0b1428]/90 px-3 py-1 text-center text-[11px] font-semibold text-[#e6ebf2] shadow-sm">
          {displayCaption}
        </div>
      )}
    </div>
  );
};
