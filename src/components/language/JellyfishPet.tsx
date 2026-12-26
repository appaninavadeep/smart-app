import React, { useEffect, useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type PetMood =
  | 'curious'
  | 'encouraging'
  | 'happy'
  | 'ecstatic'
  | 'waiting'
  | 'welcoming'
  | 'delighted'
  | 'warm'
  | 'focused'
  | 'adventurous'
  | 'serene'
  | 'energetic'
  | 'proud'
  | 'excited';

export type PetMotionStyle = 'float' | 'hop' | 'sway' | 'pulse' | 'glide';

export interface PetThemePalette {
  id: string;
  accent: string;
  skirt: string;
  bellTop: string;
  bellMid: string;
  bellBottom: string;
  rim: string;
  tentacleTop: string;
  tentacleBottom: string;
  auraInner: string;
  auraOuter: string;
  brow: string;
  blush: string;
}

export const PET_TOPIC_THEMES: PetThemePalette[] = [
  {
    // 1. Emerald Mint (Greetings / Welcoming)
    id: 'mint',
    accent: '#58cc02',
    skirt: '#3d8f01',
    bellTop: '#ecfccb',
    bellMid: '#86efac',
    bellBottom: '#22c55e',
    rim: '#4ade80',
    tentacleTop: '#86efac',
    tentacleBottom: '#16a34a',
    auraInner: 'rgba(134, 239, 172, 0.55)',
    auraOuter: 'rgba(34, 197, 94, 0.18)',
    brow: '#166534',
    blush: 'rgba(244, 114, 182, 0.48)',
  },
  {
    // 2. Tangerine Amber (Food & Kitchen / Delighted)
    id: 'amber',
    accent: '#ff9600',
    skirt: '#c26c00',
    bellTop: '#fef3c7',
    bellMid: '#fcd34d',
    bellBottom: '#f59e0b',
    rim: '#fbbf24',
    tentacleTop: '#fde68a',
    tentacleBottom: '#d97706',
    auraInner: 'rgba(253, 224, 71, 0.52)',
    auraOuter: 'rgba(245, 158, 11, 0.18)',
    brow: '#92400e',
    blush: 'rgba(249, 115, 22, 0.48)',
  },
  {
    // 3. Rose Sakura (Family & People / Warm)
    id: 'rose',
    accent: '#ec4899',
    skirt: '#be185d',
    bellTop: '#fce7f3',
    bellMid: '#f9a8d4',
    bellBottom: '#ec4899',
    rim: '#f472b6',
    tentacleTop: '#fbcfe8',
    tentacleBottom: '#db2777',
    auraInner: 'rgba(249, 168, 212, 0.55)',
    auraOuter: 'rgba(236, 72, 153, 0.18)',
    brow: '#831843',
    blush: 'rgba(244, 63, 94, 0.5)',
  },
  {
    // 4. Electric Indigo (Numbers & Time / Focused)
    id: 'indigo',
    accent: '#6366f1',
    skirt: '#4338ca',
    bellTop: '#e0e7ff',
    bellMid: '#a5b4fc',
    bellBottom: '#6366f1',
    rim: '#818cf8',
    tentacleTop: '#c7d2fe',
    tentacleBottom: '#4f46e5',
    auraInner: 'rgba(165, 180, 252, 0.55)',
    auraOuter: 'rgba(99, 102, 241, 0.2)',
    brow: '#312e81',
    blush: 'rgba(192, 132, 252, 0.45)',
  },
  {
    // 5. Bioluminescent Cyan (Home & Objects / Curious)
    id: 'cyan',
    accent: '#22d3ee',
    skirt: '#0b879c',
    bellTop: '#eff6ff',
    bellMid: '#bae6fd',
    bellBottom: '#22d3ee',
    rim: '#38bdf8',
    tentacleTop: '#7dd3fc',
    tentacleBottom: '#0284c7',
    auraInner: 'rgba(165, 243, 252, 0.55)',
    auraOuter: 'rgba(56, 189, 248, 0.2)',
    brow: '#0369a1',
    blush: 'rgba(244, 114, 182, 0.45)',
  },
  {
    // 6. Sky Azure (Travel & Places / Adventurous)
    id: 'sky',
    accent: '#1cb0f6',
    skirt: '#117eb3',
    bellTop: '#e0f2fe',
    bellMid: '#7dd3fc',
    bellBottom: '#0ea5e9',
    rim: '#38bdf8',
    tentacleTop: '#bae6fd',
    tentacleBottom: '#0369a1',
    auraInner: 'rgba(125, 211, 252, 0.55)',
    auraOuter: 'rgba(14, 165, 233, 0.2)',
    brow: '#0c4a6e',
    blush: 'rgba(251, 146, 60, 0.4)',
  },
  {
    // 7. Reef Teal (Nature & Weather / Serene)
    id: 'teal',
    accent: '#10b981',
    skirt: '#047857',
    bellTop: '#ccfbf1',
    bellMid: '#5eead4',
    bellBottom: '#14b8a6',
    rim: '#2dd4bf',
    tentacleTop: '#99f6e4',
    tentacleBottom: '#0f766e',
    auraInner: 'rgba(94, 234, 212, 0.55)',
    auraOuter: 'rgba(20, 184, 166, 0.2)',
    brow: '#134e4a',
    blush: 'rgba(244, 114, 182, 0.42)',
  },
  {
    // 8. Coral Crimson (Body, Health & Mindset / Energetic)
    id: 'coral',
    accent: '#f43f5e',
    skirt: '#be123c',
    bellTop: '#ffe4e6',
    bellMid: '#fda4af',
    bellBottom: '#f43f5e',
    rim: '#fb7185',
    tentacleTop: '#fecdd3',
    tentacleBottom: '#e11d48',
    auraInner: 'rgba(253, 164, 175, 0.55)',
    auraOuter: 'rgba(244, 63, 94, 0.2)',
    brow: '#881337',
    blush: 'rgba(251, 191, 36, 0.42)',
  },
  {
    // 9. Amethyst Violet (Study, Work & Fluency / Proud)
    id: 'violet',
    accent: '#a855f7',
    skirt: '#7e22ce',
    bellTop: '#f3e8ff',
    bellMid: '#d8b4fe',
    bellBottom: '#a855f7',
    rim: '#c084fc',
    tentacleTop: '#e9d5ff',
    tentacleBottom: '#7e22ce',
    auraInner: 'rgba(216, 180, 254, 0.55)',
    auraOuter: 'rgba(168, 85, 247, 0.2)',
    brow: '#4c1d95',
    blush: 'rgba(244, 114, 182, 0.45)',
  },
  {
    // 10. Gold Solar (Mastery / Excited)
    id: 'gold',
    accent: '#eab308',
    skirt: '#a16207',
    bellTop: '#fef9c3',
    bellMid: '#fde047',
    bellBottom: '#eab308',
    rim: '#facc15',
    tentacleTop: '#fef08a',
    tentacleBottom: '#ca8a04',
    auraInner: 'rgba(254, 240, 138, 0.58)',
    auraOuter: 'rgba(234, 179, 8, 0.2)',
    brow: '#713f12',
    blush: 'rgba(244, 63, 94, 0.42)',
  },
];

export const PET_TOPIC_EXPRESSIONS: PetMood[] = [
  'welcoming',
  'delighted',
  'warm',
  'focused',
  'curious',
  'adventurous',
  'serene',
  'energetic',
  'proud',
  'excited',
];

export const PET_TOPIC_MOTIONS: PetMotionStyle[] = [
  'float',
  'hop',
  'sway',
  'pulse',
  'glide',
];

interface JellyfishPetProps {
  mood: PetMood;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  caption?: string;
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

export const PET_DEFAULT_CAPTION: Record<PetMood, string> = {
  curious: 'Ready to explore this topic!',
  encouraging: 'Keep flowing! You are doing great!',
  happy: 'Woohoo! Stage complete!',
  ecstatic: 'Unstoppable fluency streak!',
  waiting: 'Locked ahead — keep climbing!',
  welcoming: 'Welcome! Tap a Unit to begin!',
  delighted: 'Yum! Delicious new vocabulary!',
  warm: 'Family & warmth — let’s speak together!',
  focused: 'Sharp mind! Mastering time & numbers!',
  adventurous: 'Pack your curiosity — let’s travel!',
  serene: 'Calm focus across nature & scripts!',
  energetic: 'Full energy! Keep your streak bright!',
  proud: 'Building mastery step by step!',
  excited: 'Sentence power unlocked!',
};

function getMotionAnimation(style: PetMotionStyle, bouncing: boolean, mood: PetMood) {
  if (bouncing) {
    return {
      animate: { y: [0, -11, 0], scaleX: [1, 0.92, 1.07, 1], scaleY: [1, 1.09, 0.94, 1] },
      transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] as const },
    };
  }
  const speedBoost = mood === 'ecstatic' || mood === 'excited' || mood === 'energetic' ? 0.72 : 1;
  switch (style) {
    case 'hop':
      return {
        animate: { y: [0, -9, 0], scaleY: [1, 1.05, 0.95, 1] },
        transition: { duration: 1.9 * speedBoost, repeat: Infinity, ease: 'easeInOut' as const },
      };
    case 'sway':
      return {
        animate: { rotate: [-7, 7, -7], y: [0, -4, 0] },
        transition: { duration: 2.6 * speedBoost, repeat: Infinity, ease: 'easeInOut' as const },
      };
    case 'pulse':
      return {
        animate: { scale: [1, 1.07, 0.97, 1], y: [0, -5, 0] },
        transition: { duration: 2.2 * speedBoost, repeat: Infinity, ease: 'easeInOut' as const },
      };
    case 'glide':
      return {
        animate: { x: [-4, 4, -4], y: [0, -6, 0] },
        transition: { duration: 2.5 * speedBoost, repeat: Infinity, ease: 'easeInOut' as const },
      };
    case 'float':
    default:
      return {
        animate: { y: [0, -6, 0], scaleX: [1, 1.04, 0.96, 1], scaleY: [1, 0.96, 1.04, 1] },
        transition: { duration: 2.6 * speedBoost, repeat: Infinity, ease: 'easeInOut' as const },
      };
  }
}

export const JellyfishPet: React.FC<JellyfishPetProps> = ({
  mood,
  size = 'md',
  caption,
  palette = PET_TOPIC_THEMES[4], // default cyan
  motionStyle = 'float',
  asDiv = false,
  onTap,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const prefersReduced = useReducedMotion();
  const [blinking, setBlinking] = useState(false);
  const [bouncing, setBouncing] = useState(false);
  const px = SIZE_MAP[size];

  useEffect(() => {
    if (prefersReduced || mood === 'happy' || mood === 'ecstatic' || mood === 'delighted') return;
    const interval = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 150);
    }, 3400);
    return () => window.clearInterval(interval);
  }, [prefersReduced, mood]);

  const handleClick = () => {
    if (!prefersReduced) {
      setBouncing(true);
      window.setTimeout(() => setBouncing(false), 500);
    }
    onTap?.();
  };

  const tiltDeg =
    mood === 'curious'
      ? -7
      : mood === 'waiting'
      ? 6
      : mood === 'adventurous'
      ? -5
      : mood === 'proud'
      ? 4
      : 0;

  const displayCaption = caption ?? PET_DEFAULT_CAPTION[mood];
  const motionSpec = getMotionAnimation(motionStyle, bouncing, mood);

  const auraId = `jf-${uid}-aura`;
  const bellId = `jf-${uid}-bell`;
  const beamId = `jf-${uid}-beam`;
  const tentacleId = `jf-${uid}-tent`;
  const blushId = `jf-${uid}-blush`;

  const svgContent = (
    <svg
      viewBox="0 0 160 170"
      width={px}
      height={px}
      className="overflow-visible"
      style={{ filter: `drop-shadow(0 0 12px ${palette.auraInner})` }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor={palette.auraInner} />
          <stop offset="55%" stopColor={palette.auraOuter} />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>

        <radialGradient id={bellId} cx="38%" cy="26%" r="74%">
          <stop offset="0%" stopColor={palette.bellTop} />
          <stop offset="48%" stopColor={palette.bellMid} />
          <stop offset="86%" stopColor={palette.bellBottom} />
          <stop offset="100%" stopColor={palette.skirt} />
        </radialGradient>

        <linearGradient id={beamId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={palette.auraInner} />
          <stop offset="65%" stopColor={palette.auraOuter} />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </linearGradient>

        <linearGradient id={tentacleId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.tentacleTop} />
          <stop offset="100%" stopColor={palette.tentacleBottom} />
        </linearGradient>

        <radialGradient id={blushId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={palette.blush} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      <circle cx="80" cy="70" r="66" fill={`url(#${auraId})`} />
      <motion.polygon
        points="46,96 114,96 140,162 20,162"
        fill={`url(#${beamId})`}
        animate={prefersReduced ? undefined : { opacity: [0.45, 0.8, 0.45] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      />

      <g transform={`rotate(${tiltDeg} 80 76)`}>
        {/* 4 Fluid Swaying Tentacles */}
        <motion.path
          d="M 56 96 Q 42 122 50 144"
          fill="none"
          stroke={`url(#${tentacleId})`}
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
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M 72 98 Q 88 126 70 156"
          fill="none"
          stroke={`url(#${tentacleId})`}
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
          transition={{ duration: 2.7, repeat: Infinity, ease: 'easeInOut', delay: 0.25 }}
        />
        <motion.path
          d="M 89 98 Q 71 128 92 156"
          fill="none"
          stroke={`url(#${tentacleId})`}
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
          transition={{ duration: 2.7, repeat: Infinity, ease: 'easeInOut', delay: 0.1 }}
        />
        <motion.path
          d="M 105 95 Q 119 118 112 138"
          fill="none"
          stroke={`url(#${tentacleId})`}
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
          transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
        />

        {/* Bell Underside Rim & Body */}
        <ellipse cx="80" cy="94" rx="40" ry="11" fill={palette.rim} opacity="0.62" />
        <path
          d="M 38 78 C 36 40, 56 24, 80 24 C 104 24, 124 40, 122 78 C 122 92, 108 98, 80 98 C 52 98, 38 92, 38 78 Z"
          fill={`url(#${bellId})`}
        />

        {/* Soft Gloss Highlights */}
        <ellipse cx="95" cy="44" rx="14" ry="9" transform="rotate(24 95 44)" fill="#ffffff" opacity="0.48" />
        <ellipse cx="64" cy="40" rx="8" ry="4" transform="rotate(-20 64 40)" fill="#ffffff" opacity="0.32" />

        {/* Topic Blush */}
        <circle cx="52" cy="80" r="8.5" fill={`url(#${blushId})`} />
        <circle cx="108" cy="80" r="8.5" fill={`url(#${blushId})`} />

        {/* Topic-Driven Facial Eyes */}
        {mood === 'happy' || mood === 'delighted' || mood === 'serene' ? (
          <>
            <ellipse cx="70" cy="70" rx="10" ry="11" fill="#ffffff" />
            <ellipse cx="92" cy="70" rx="10" ry="11" fill="#ffffff" />
            <path d="M 64 72 Q 70 63 76 72" fill="none" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 86 72 Q 92 63 98 72" fill="none" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
          </>
        ) : mood === 'ecstatic' || mood === 'excited' || mood === 'adventurous' ? (
          <>
            <ellipse cx="70" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <ellipse cx="92" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <text x="70" y="75" textAnchor="middle" fill={palette.skirt} fontSize="14" fontWeight="bold">★</text>
            <text x="92" y="75" textAnchor="middle" fill={palette.skirt} fontSize="14" fontWeight="bold">★</text>
          </>
        ) : mood === 'warm' ? (
          <>
            <ellipse cx="70" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <ellipse cx="92" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <text x="70" y="75" textAnchor="middle" fill="#e11d48" fontSize="13" fontWeight="bold">♥</text>
            <text x="92" y="75" textAnchor="middle" fill="#e11d48" fontSize="13" fontWeight="bold">♥</text>
          </>
        ) : blinking ? (
          <>
            <ellipse cx="70" cy="70" rx="10" ry="11" fill="#ffffff" />
            <ellipse cx="92" cy="70" rx="10" ry="11" fill="#ffffff" />
            <line x1="63" y1="70" x2="77" y2="70" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="85" y1="70" x2="99" y2="70" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="70" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <ellipse cx="92" cy="70" rx="10.5" ry="11.5" fill="#ffffff" />
            <circle
              cx={mood === 'curious' ? 72 : mood === 'waiting' ? 70 : mood === 'focused' ? 71.5 : 71}
              cy={mood === 'waiting' ? 73 : 70.5}
              r="6.2"
              fill="#0f172a"
            />
            <circle
              cx={mood === 'curious' ? 94 : mood === 'waiting' ? 92 : mood === 'focused' ? 93.5 : 93}
              cy={mood === 'waiting' ? 73 : 70.5}
              r="6.2"
              fill="#0f172a"
            />
            <circle cx="73.5" cy="68" r="2" fill="#ffffff" />
            <circle cx="95.5" cy="68" r="2" fill="#ffffff" />
          </>
        )}

        {/* Cute Mouth matching Expression */}
        {mood === 'delighted' || mood === 'excited' || mood === 'ecstatic' ? (
          <path d="M 74 84 Q 81 93 88 84 Z" fill="#e11d48" stroke="#0f172a" strokeWidth="1.6" />
        ) : mood === 'curious' ? (
          <circle cx="81" cy="86" r="3" fill="#0f172a" />
        ) : mood === 'waiting' ? (
          <path d="M 76 87 Q 81 85 86 87" fill="none" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
        ) : (
          <path d="M 74 84 Q 81 91 88 84" fill="none" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
        )}

        {/* Expression Eyebrows */}
        <rect
          x="61"
          y={mood === 'encouraging' || mood === 'ecstatic' || mood === 'excited' ? 50 : mood === 'waiting' ? 55 : 53}
          width="15"
          height="4.2"
          rx="2"
          fill={palette.brow}
          transform={
            mood === 'curious'
              ? 'rotate(-10 68 55)'
              : mood === 'focused' || mood === 'proud'
              ? 'rotate(6 68 55)'
              : mood === 'waiting'
              ? 'rotate(10 68 57)'
              : 'rotate(-7 68 52)'
          }
        />
        <rect
          x="85"
          y={mood === 'encouraging' || mood === 'ecstatic' || mood === 'excited' ? 50 : mood === 'waiting' ? 55 : 53}
          width="15"
          height="4.2"
          rx="2"
          fill={palette.brow}
          transform={
            mood === 'curious'
              ? 'rotate(4 92 55)'
              : mood === 'focused' || mood === 'proud'
              ? 'rotate(-6 92 55)'
              : mood === 'waiting'
              ? 'rotate(-10 92 57)'
              : 'rotate(7 92 52)'
          }
        />
      </g>
    </svg>
  );

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {(mood === 'happy' || mood === 'ecstatic' || mood === 'excited' || mood === 'proud') && !prefersReduced && (
        <div className="pointer-events-none absolute -top-2 inset-x-0 flex justify-between px-1 z-20">
          <motion.span
            animate={{ y: [-2, -7, -2], opacity: [0.65, 1, 0.65], scale: [0.9, 1.15, 0.9] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="text-xs drop-shadow"
            style={{ color: palette.accent }}
          >
            ✦
          </motion.span>
          <motion.span
            animate={{ y: [-3, -8, -3], opacity: [0.6, 1, 0.6], scale: [1, 1.2, 1] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
            className="text-amber-300 text-xs drop-shadow"
          >
            ★
          </motion.span>
        </div>
      )}

      {asDiv ? (
        <motion.div
          animate={prefersReduced ? undefined : motionSpec.animate}
          transition={motionSpec.transition}
          className="relative grid place-items-center pointer-events-none"
          style={{ width: px, height: px }}
        >
          {svgContent}
        </motion.div>
      ) : (
        <motion.button
          type="button"
          onClick={handleClick}
          aria-label={`Glowing Jellyfish pet (${mood}): ${displayCaption}`}
          animate={prefersReduced ? undefined : motionSpec.animate}
          transition={motionSpec.transition}
          className="relative grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer touch-manipulation"
          style={{ width: px, height: px, WebkitTapHighlightColor: 'transparent' }}
        >
          {svgContent}
        </motion.button>
      )}

      {caption !== '' && (
        <div className="mt-1.5 max-w-[230px] rounded-full border border-cyan-400/35 bg-[#0b1428]/90 px-3 py-1 text-center text-[11px] font-semibold text-[#e6ebf2] shadow-sm">
          {displayCaption}
        </div>
      )}
    </div>
  );
};
