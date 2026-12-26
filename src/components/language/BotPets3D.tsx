import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  PET_TOPIC_THEMES,
  type PetMood,
  type PetMotionStyle,
  type PetThemePalette,
} from './JellyfishPet';

interface BotPetProps {
  mood: PetMood;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  palette?: PetThemePalette;
  motionStyle?: PetMotionStyle;
  asDiv?: boolean;
  onTap?: () => void;
  className?: string;
}

const SIZE_MAP = {
  xs: 54,
  sm: 72,
  md: 112,
  lg: 148,
};

function getBotMotion(style: PetMotionStyle, bouncing: boolean, variant: 'stage' | 'level') {
  if (bouncing) {
    return {
      animate: { y: [0, -10, 0], scale: [1, 1.1, 0.95, 1], rotate: [0, -7, 7, 0] },
      transition: { duration: 0.48, ease: 'easeOut' as const },
    };
  }
  if (variant === 'stage') {
    // Spectral Ghost float
    switch (style) {
      case 'hop':
        return {
          animate: { y: [0, -8, 0], rotate: [-3, 3, -3] },
          transition: { duration: 2.0, repeat: Infinity, ease: 'easeInOut' as const },
        };
      case 'sway':
        return {
          animate: { x: [-2.5, 2.5, -2.5], y: [0, -5, 0], rotate: [-4, 4, -4] },
          transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const },
        };
      default:
        return {
          animate: { y: [0, -6, 0], scale: [1, 1.03, 1] },
          transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const },
        };
    }
  }
  // Agile Mouse scurry/bob
  return {
    animate: { y: [0, -4, 0, -2, 0], rotate: [-2.5, 2.5, -2.5] },
    transition: { duration: 1.9, repeat: Infinity, ease: 'easeInOut' as const },
  };
}

/**
 * STAGE PET — 3D Cyber-Ghost Companion (distinct scalloped phantom cloak,
 * floating little arms, glossy 3D shading, glowing eyes, and floating halo).
 */
export const StageBotPet: React.FC<BotPetProps> = ({
  mood,
  size = 'xs',
  palette = PET_TOPIC_THEMES[0],
  motionStyle = 'float',
  asDiv = false,
  onTap,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [bouncing, setBouncing] = useState(false);
  const uid = useId().replace(/:/g, '');
  const px = SIZE_MAP[size];
  const isHappy = mood === 'happy' || mood === 'ecstatic' || mood === 'excited' || mood === 'delighted' || mood === 'proud';
  const isFocused = mood === 'focused' || mood === 'waiting';
  const anim = getBotMotion(motionStyle, bouncing, 'stage');

  const body = (
    <motion.div
      animate={prefersReduced ? undefined : anim.animate}
      transition={prefersReduced ? undefined : anim.transition}
      className="relative flex items-center justify-center"
    >
      <svg
        viewBox="0 0 120 126"
        width={px}
        height={px}
        className="overflow-visible select-none drop-shadow-[0_7px_14px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`sg-body-${uid}`} cx="36%" cy="24%" r="76%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="38%" stopColor={palette.bellTop} />
            <stop offset="78%" stopColor={palette.bellMid} />
            <stop offset="100%" stopColor={palette.accent} />
          </radialGradient>
          <linearGradient id={`sg-shadow-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.bellTop} stopOpacity="0.95" />
            <stop offset="100%" stopColor={palette.skirt} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Ground Shadow Oval */}
        <ellipse cx="60" cy="116" rx="26" ry="5" fill="rgba(0,0,0,0.32)" />

        {/* Floating Halo Ring above Ghost (Electric Purple & Sand accent) */}
        <motion.ellipse
          cx="60"
          cy="14"
          rx="16"
          ry="4.5"
          fill="none"
          stroke="#8B5CF6"
          strokeWidth="2.4"
          animate={prefersReduced ? undefined : { y: [0, -2.5, 0], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        />

        {/* Cute Floating Ghost Left & Right Arms */}
        <motion.path
          d="M28 60 Q14 55 18 68 Q22 76 31 71"
          fill={`url(#sg-body-${uid})`}
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="1.4"
          animate={prefersReduced ? undefined : { rotate: [-6, 8, -6] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '29px', originY: '65px' }}
        />
        <motion.path
          d="M92 60 Q106 55 102 68 Q98 76 89 71"
          fill={`url(#sg-body-${uid})`}
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="1.4"
          animate={prefersReduced ? undefined : { rotate: [6, -8, 6] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '91px', originY: '65px' }}
        />

        {/* Main 3D Ghost Silhouette with Wavy Scalloped Cloak Hem */}
        <path
          d="M28 58 C28 31, 43 21, 60 21 C77 21, 92 31, 92 58 L95 97 Q88 106 80 97 Q70 107 60 97 Q50 107 40 97 Q32 106 25 97 Z"
          fill={`url(#sg-body-${uid})`}
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.8"
        />

        {/* 3D Inner Cloak Depth Curve + Specular Highlight */}
        <path
          d="M36 93 Q48 102 60 93 Q72 102 84 93"
          fill="none"
          stroke={`url(#sg-shadow-${uid})`}
          strokeWidth="2.4"
          opacity="0.45"
        />
        <ellipse cx="45" cy="34" rx="10" ry="5" transform="rotate(-22 45 34)" fill="rgba(255,255,255,0.68)" />

        {/* Expressive Ghost Eyes & Mouth */}
        {isHappy ? (
          <>
            <path d="M41 58 Q47 49 53 58" fill="none" stroke="#0f172a" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M67 58 Q73 49 79 58" fill="none" stroke="#0f172a" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M53 67 Q60 75 67 67" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : isFocused ? (
          <>
            <ellipse cx="47" cy="57" rx="5.5" ry="4" fill="#0f172a" />
            <ellipse cx="73" cy="57" rx="5.5" ry="4" fill="#0f172a" />
            <line x1="40" y1="50" x2="53" y2="52" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="80" y1="50" x2="67" y2="52" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="60" cy="68" rx="3.2" ry="3.6" fill="#0f172a" />
          </>
        ) : (
          <>
            <ellipse cx="47" cy="56" rx="5.6" ry="7.2" fill="#0f172a" />
            <circle cx="49" cy="53" r="2.1" fill="#ffffff" />
            <ellipse cx="73" cy="56" rx="5.6" ry="7.2" fill="#0f172a" />
            <circle cx="75" cy="53" r="2.1" fill="#ffffff" />
            <ellipse cx="60" cy="67" rx="3.6" ry="4.4" fill="#334155" />
          </>
        )}

        {/* Rosy Cheeks */}
        <ellipse cx="37" cy="65" rx="4.6" ry="2.6" fill={palette.blush} />
        <ellipse cx="83" cy="65" rx="4.6" ry="2.6" fill={palette.blush} />
      </svg>
    </motion.div>
  );

  if (asDiv) return <div className={className}>{body}</div>;
  return (
    <button
      type="button"
      onClick={() => {
        setBouncing(true);
        window.setTimeout(() => setBouncing(false), 500);
        onTap?.();
      }}
      className={`cursor-pointer focus:outline-none ${className}`}
      aria-label={`3D Stage Ghost Pet (${mood})`}
    >
      {body}
    </button>
  );
};

/**
 * LEVEL PET — 3D Mecha-Mouse Bot Companion (distinct large round mouse ears,
 * cute nose & whiskers, expressive glowing eyes, paws, and curled tail).
 */
export const LevelOrbBotPet: React.FC<BotPetProps> = ({
  mood,
  size = 'xs',
  palette = PET_TOPIC_THEMES[4],
  motionStyle = 'glide',
  asDiv = false,
  onTap,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [bouncing, setBouncing] = useState(false);
  const uid = useId().replace(/:/g, '');
  const px = SIZE_MAP[size];
  const isEcstatic = mood === 'ecstatic' || mood === 'happy' || mood === 'excited';
  const anim = getBotMotion(motionStyle, bouncing, 'level');

  const body = (
    <motion.div
      animate={prefersReduced ? undefined : anim.animate}
      transition={prefersReduced ? undefined : anim.transition}
      className="relative flex items-center justify-center"
    >
      <svg
        viewBox="0 0 120 120"
        width={px}
        height={px}
        className="overflow-visible select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`lm-head-${uid}`} cx="34%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="32%" stopColor={palette.bellTop} />
            <stop offset="72%" stopColor={palette.bellMid} />
            <stop offset="100%" stopColor={palette.skirt} />
          </radialGradient>
          <radialGradient id={`lm-ear-${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F3EBDC" />
            <stop offset="60%" stopColor="#C4B5FD" />
            <stop offset="100%" stopColor={palette.skirt} />
          </radialGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="60" cy="111" rx="26" ry="4.5" fill="rgba(0,0,0,0.34)" />

        {/* Curled Kinetic Mouse Tail */}
        <motion.path
          d="M 86 92 C 106 94, 112 72, 100 66 C 92 62, 91 74, 98 76"
          fill="none"
          stroke={palette.bellMid}
          strokeWidth="4.2"
          strokeLinecap="round"
          animate={prefersReduced ? undefined : { rotate: [-6, 8, -6] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '86px', originY: '92px' }}
        />

        {/* Big Sculpted Round 3D Mouse Ears */}
        <motion.g
          animate={prefersReduced ? undefined : { rotate: [-4, 3, -4] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '34px', originY: '36px' }}
        >
          <circle cx="30" cy="29" r="18" fill={`url(#lm-head-${uid})`} stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
          <circle cx="31" cy="30" r="11" fill={`url(#lm-ear-${uid})`} />
        </motion.g>
        <motion.g
          animate={prefersReduced ? undefined : { rotate: [4, -3, 4] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '86px', originY: '36px' }}
        >
          <circle cx="90" cy="29" r="18" fill={`url(#lm-head-${uid})`} stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
          <circle cx="89" cy="30" r="11" fill={`url(#lm-ear-${uid})`} />
        </motion.g>

        {/* Rounded 3D Mouse Body + Chubby Head */}
        <ellipse
          cx="60"
          cy="86"
          rx="25"
          ry="21"
          fill={`url(#lm-head-${uid})`}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.6"
        />
        <ellipse cx="60" cy="89" rx="14" ry="12" fill="rgba(255,255,255,0.45)" />

        <path
          d="M 27 59 C 27 36, 42 26, 60 26 C 78 26, 93 36, 93 59 C 93 74, 78 82, 60 82 C 42 82, 27 74, 27 59 Z"
          fill={`url(#lm-head-${uid})`}
          stroke="rgba(255,255,255,0.78)"
          strokeWidth="1.8"
        />
        <ellipse cx="46" cy="35" rx="11" ry="4" transform="rotate(-16 46 35)" fill="rgba(255,255,255,0.6)" />

        {/* Expressive Mouse Eyes */}
        {isEcstatic ? (
          <>
            <path d="M40 53 Q46 45 52 53" fill="none" stroke="#0f172a" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M68 53 Q74 45 80 53" fill="none" stroke="#0f172a" strokeWidth="3.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="46" cy="52" r="5.5" fill="#0f172a" />
            <circle cx="48" cy="49.5" r="2" fill="#ffffff" />
            <circle cx="74" cy="52" r="5.5" fill="#0f172a" />
            <circle cx="76" cy="49.5" r="2" fill="#ffffff" />
          </>
        )}

        {/* Cute Mouse Nose, Smile & Whiskers */}
        <polygon points="56,59 64,59 60,64.5" fill="#8B5CF6" />
        <path d="M 54 67 Q 60 72 66 67" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        <g stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" opacity="0.68">
          <line x1="20" y1="57" x2="34" y2="59" />
          <line x1="19" y1="64" x2="34" y2="63" />
          <line x1="100" y1="57" x2="86" y2="59" />
          <line x1="101" y1="64" x2="86" y2="63" />
        </g>

        {/* Little Front Paws */}
        <ellipse cx="45" cy="90" rx="6" ry="4.5" fill="#ffffff" opacity="0.88" />
        <ellipse cx="75" cy="90" rx="6" ry="4.5" fill="#ffffff" opacity="0.88" />
      </svg>
    </motion.div>
  );

  if (asDiv) return <div className={className}>{body}</div>;
  return (
    <button
      type="button"
      onClick={() => {
        setBouncing(true);
        window.setTimeout(() => setBouncing(false), 500);
        onTap?.();
      }}
      className={`cursor-pointer focus:outline-none ${className}`}
      aria-label={`3D Level Mouse Pet (${mood})`}
    >
      {body}
    </button>
  );
};
