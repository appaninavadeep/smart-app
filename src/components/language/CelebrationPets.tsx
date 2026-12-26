import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Volume2 } from 'lucide-react';

export type PerformanceTier = 'flawless' | 'great' | 'good' | 'practice';

export function getPerformanceTier(scorePct: number): PerformanceTier {
  if (scorePct >= 95) return 'flawless';
  if (scorePct >= 80) return 'great';
  if (scorePct >= 60) return 'good';
  return 'practice';
}

interface StageCompletePetProps {
  unitNumber: number;
  stageNumber: number;
  isQuizStage: boolean;
  correctAnswers: number;
  totalQuestions: number;
  spokenCount: number;
  scorePct: number;
  onReplaySound?: () => void;
}

/**
 * Animated Stage-Completion Companion Pet (Sparkling Emerald Owl/Starling inspired by the
 * reference celebration video). Replaces the Jellyfish pet upon finishing all 10 lessons of a Stage,
 * reacting dynamically with expression and dialogue tailored to the user's correct answers.
 */
export const StageCompletePet: React.FC<StageCompletePetProps> = ({
  unitNumber,
  stageNumber,
  isQuizStage,
  correctAnswers,
  totalQuestions,
  spokenCount,
  scorePct,
  onReplaySound,
}) => {
  const prefersReduced = useReducedMotion();
  const [pulseHop, setPulseHop] = useState(false);
  const effectivePct = isQuizStage
    ? scorePct
    : Math.min(100, 70 + Math.min(30, spokenCount * 6));
  const tier = getPerformanceTier(effectivePct);

  const reactionCopy = (() => {
    if (isQuizStage) {
      if (correctAnswers >= totalQuestions) {
        return {
          headline: '0 mistakes!',
          sub: 'Who gave you permission to be flawless?',
          badge: 'PERFECT LESSON',
          accent: '#1F3D2B',
        };
      }
      if (tier === 'great') {
        return {
          headline: `${correctAnswers}/${totalQuestions} Nailed!`,
          sub: 'Sharp ear and quick recall — almost flawless!',
          badge: 'EXCELLENT QUIZ',
          accent: '#8B5CF6',
        };
      }
      if (tier === 'good') {
        return {
          headline: `${correctAnswers}/${totalQuestions} Correct!`,
          sub: 'Nice momentum — one more spin will lock every word in.',
          badge: 'GOOD PROGRESS',
          accent: '#295039',
        };
      }
      return {
        headline: `${correctAnswers}/${totalQuestions} Warmed Up!`,
        sub: 'Every miss teaches your ear — peek at Stages 1–4 and soar next try!',
        badge: 'KEEP GROWING',
        accent: '#6D28D9',
      };
    }

    if (spokenCount >= 6) {
      return {
        headline: '10/10 Voice Mastered!',
        sub: `You listened & spoke ${spokenCount} times — pure pronunciation gold!`,
        badge: `UNIT ${unitNumber} · STAGE ${stageNumber} CLEAR`,
        accent: '#1F3D2B',
      };
    }
    if (spokenCount >= 2) {
      return {
        headline: 'All 10 Lessons Done!',
        sub: `Nice work clearing Stage ${stageNumber}! Try listening to even more scripts next stage.`,
        badge: `UNIT ${unitNumber} · STAGE ${stageNumber} CLEAR`,
        accent: '#8B5CF6',
      };
    }
    return {
      headline: '10/10 Stage Complete!',
      sub: 'Tip: tap Speak on cards next stage so your ear remembers faster!',
      badge: `UNIT ${unitNumber} · STAGE ${stageNumber} CLEAR`,
      accent: '#295039',
    };
  })();

  const bodyFill =
    tier === 'flawless'
      ? '#1F3D2B'
      : tier === 'great'
      ? '#295039'
      : tier === 'good'
      ? '#345E44'
      : '#264433';

  return (
    <div className="relative flex flex-col items-center text-center space-y-3">
      {/* Subtle botanical & lavender sheen behind the ceramic Owl */}
      <div className="relative w-full max-w-[260px] py-3 flex items-center justify-center overflow-hidden rounded-3xl">
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            animate={{ x: [-16, 16, -16], opacity: [0.18, 0.34, 0.18] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(115deg, transparent 15%, rgba(139,92,246,0.16) 34%, transparent 48%, rgba(31,61,43,0.18) 66%, transparent 80%)',
            }}
          />
        )}

        <motion.button
          type="button"
          onClick={() => {
            if (!prefersReduced) {
              setPulseHop(true);
              window.setTimeout(() => setPulseHop(false), 550);
            }
            onReplaySound?.();
          }}
          aria-label="Replay celebration animation and sound"
          animate={
            prefersReduced
              ? undefined
              : pulseHop
              ? { y: [0, -22, 0], scale: [1, 1.14, 0.96, 1], rotate: [-6, 6, 0] }
              : tier === 'flawless'
              ? { y: [0, -14, 0], rotate: [-2, 2, -2], scale: [1, 1.05, 1] }
              : { y: [0, -8, 0], scale: [1, 1.02, 1] }
          }
          transition={
            pulseHop
              ? { duration: 0.5, ease: 'easeOut' }
              : { duration: tier === 'flawless' ? 1.4 : 2.1, repeat: Infinity, ease: 'easeInOut' }
          }
          className="relative z-10 cursor-pointer rounded-full focus-visible:outline-none"
        >
          <svg
            viewBox="0 0 180 170"
            width={156}
            height={148}
            aria-label={`Celebration Botanical Owl Pet (${tier}): ${reactionCopy.headline}`}
            className="overflow-visible drop-shadow-[0_12px_24px_rgba(12,12,12,0.28)]"
          >
            {/* Sparkles orbiting pet */}
            <motion.text
              x="16"
              y="38"
              fontSize="18"
              fill="#8B5CF6"
              animate={prefersReduced ? undefined : { opacity: [0.45, 1, 0.45], y: [38, 30, 38] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              ✦
            </motion.text>
            <motion.text
              x="148"
              y="44"
              fontSize="17"
              fill="#C49B57"
              animate={prefersReduced ? undefined : { opacity: [0.5, 1, 0.5], y: [44, 34, 44] }}
              transition={{ duration: 1.8, repeat: Infinity, delay: 0.3 }}
            >
              ★
            </motion.text>
            <motion.text
              x="24"
              y="132"
              fontSize="14"
              fill="#8B5CF6"
              animate={prefersReduced ? undefined : { opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.7, repeat: Infinity, delay: 0.5 }}
            >
              ✦
            </motion.text>

            {/* Flapping Left & Right Wings */}
            <motion.path
              d="M 38 78 Q 10 92 28 118 Q 48 112 52 94 Z"
              fill="#162C1E"
              animate={prefersReduced ? undefined : { rotate: [-14, 16, -14] }}
              transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '48px 90px' }}
            />
            <motion.path
              d="M 142 78 Q 170 92 152 118 Q 132 112 128 94 Z"
              fill="#162C1E"
              animate={prefersReduced ? undefined : { rotate: [14, -16, 14] }}
              transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '132px 90px' }}
            />

            {/* Plump Owl Silhouette */}
            <ellipse cx="90" cy="92" rx="52" ry="50" fill={bodyFill} stroke="#E8DCC4" strokeWidth="1.5" strokeOpacity="0.45" />
            {/* Ear tufts */}
            <path d="M 46 56 Q 40 34 62 46 Z" fill={bodyFill} />
            <path d="M 134 56 Q 140 34 118 46 Z" fill={bodyFill} />
            {/* Sand Beige belly */}
            <ellipse cx="90" cy="112" rx="33" ry="25" fill="#E8DCC4" opacity="0.92" />

            {/* Expressive Eyes based on performance */}
            <circle cx="68" cy="74" r="17" fill="#FAF6EE" />
            <circle cx="112" cy="74" r="17" fill="#FAF6EE" />
            {tier === 'flawless' ? (
              <>
                {/* Star-struck pupils */}
                <circle cx="69" cy="74" r="7" fill="#0f172a" />
                <circle cx="111" cy="74" r="7" fill="#0f172a" />
                <circle cx="72" cy="71" r="2.6" fill="#ffffff" />
                <circle cx="114" cy="71" r="2.6" fill="#ffffff" />
              </>
            ) : tier === 'great' ? (
              <>
                <circle cx="69" cy="73" r="8" fill="#0f172a" />
                <circle cx="111" cy="73" r="8" fill="#0f172a" />
                <circle cx="72" cy="70" r="2.5" fill="#ffffff" />
                <circle cx="114" cy="70" r="2.5" fill="#ffffff" />
              </>
            ) : (
              <>
                <circle cx="69" cy="76" r="7.5" fill="#0f172a" />
                <circle cx="111" cy="76" r="7.5" fill="#0f172a" />
                <circle cx="71" cy="73" r="2.2" fill="#ffffff" />
                <circle cx="113" cy="73" r="2.2" fill="#ffffff" />
              </>
            )}

            {/* Beak & Jaw-Drop Celebration Mouth (matching reference video!) */}
            {tier === 'flawless' ? (
              <>
                <polygon points="84,84 96,84 90,94" fill="#f59e0b" />
                <ellipse cx="90" cy="108" rx="8" ry="18" fill="#dc2626" stroke="#f59e0b" strokeWidth="2.5" />
                <ellipse cx="90" cy="117" rx="5.5" ry="6" fill="#fb7185" />
              </>
            ) : tier === 'great' || tier === 'good' ? (
              <>
                <polygon points="83,84 97,84 90,95" fill="#f59e0b" />
                <path d="M 80 96 Q 90 107 100 96" fill="none" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" />
              </>
            ) : (
              <>
                <polygon points="84,85 96,85 90,94" fill="#f59e0b" />
                <path d="M 83 99 Q 90 102 97 99" fill="none" stroke="#14532d" strokeWidth="3" strokeLinecap="round" />
              </>
            )}

            {/* Little dancing orange feet */}
            <motion.ellipse
              cx="68"
              cy="144"
              rx="10"
              ry="5"
              fill="#f59e0b"
              animate={prefersReduced ? undefined : { y: [0, -4, 0] }}
              transition={{ duration: 0.7, repeat: Infinity }}
            />
            <motion.ellipse
              cx="112"
              cy="144"
              rx="10"
              ry="5"
              fill="#f59e0b"
              animate={prefersReduced ? undefined : { y: [-4, 0, -4] }}
              transition={{ duration: 0.7, repeat: Infinity }}
            />
          </svg>
        </motion.button>
      </div>

      <div className="inline-flex items-center gap-2">
        <span
          className="rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]"
          style={{
            backgroundColor: reactionCopy.accent,
            borderColor: '#E8DCC4',
            color: '#F4EFE6',
          }}
        >
          {reactionCopy.badge}
        </span>
        {onReplaySound && (
          <button
            type="button"
            onClick={() => {
              if (!prefersReduced) {
                setPulseHop(true);
                window.setTimeout(() => setPulseHop(false), 550);
              }
              onReplaySound();
            }}
            aria-label="Replay Win Sound"
            className="zv-btn-secondary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold"
          >
            <Volume2 className="h-3 w-3 text-[#8B5CF6]" /> Win Sound
          </button>
        )}
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--fg-primary)]">
        {reactionCopy.headline}
      </h1>
      <p className="text-xs sm:text-sm text-[var(--fg-secondary)] max-w-sm">
        {reactionCopy.sub}
      </p>
    </div>
  );
};

interface UnitGrandPetProps {
  unitNumber: number;
  unitTopic: string;
  overallUnitPct: number;
  stagesCleared: number;
  onReplaySound?: () => void;
}

/**
 * Distinct Crowned Golden Astro-Fox Mascot unlocked ONLY when all 5 Stages of a Unit are completed!
 * Completely different design and animation from both the Jellyfish and the Stage Emerald Owl.
 */
export const UnitGrandPet: React.FC<UnitGrandPetProps> = ({
  unitNumber,
  unitTopic,
  overallUnitPct,
  stagesCleared,
  onReplaySound,
}) => {
  const prefersReduced = useReducedMotion();
  const [foxHop, setFoxHop] = useState(false);
  const tier = getPerformanceTier(overallUnitPct);

  const unitSpeech = (() => {
    if (tier === 'flawless') {
      return {
        title: `Unit ${unitNumber} Grand Master!`,
        sub: `${overallUnitPct}% across all ${stagesCleared} stages of "${unitTopic}"! Truly legendary precision!`,
        rank: 'GOLD CROWN · S-RANK',
        accent: '#1F3D2B',
      };
    }
    if (tier === 'great') {
      return {
        title: `Unit ${unitNumber} Conquered!`,
        sub: `${overallUnitPct}% unit average across all 5 stages — "${unitTopic}" is yours!`,
        rank: 'AMETHYST · A-RANK',
        accent: '#8B5CF6',
      };
    }
    return {
      title: `Unit ${unitNumber} Complete!`,
      sub: `${stagesCleared}/5 stages cleared (${overallUnitPct}% unit average). Revisit the Stage 5 Quiz anytime for S-Rank!`,
      rank: 'STAR VOYAGER · UNIT CLEAR',
      accent: '#295039',
    };
  })();

  return (
    <div className="relative flex flex-col items-center text-center space-y-3">
      <div className="relative py-2 flex items-center justify-center">
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute h-44 w-44 rounded-full border border-dashed border-[#8B5CF6]/45"
          />
        )}

        <motion.button
          type="button"
          onClick={() => {
            if (!prefersReduced) {
              setFoxHop(true);
              window.setTimeout(() => setFoxHop(false), 560);
            }
            onReplaySound?.();
          }}
          aria-label="Replay unit victory animation and sound"
          animate={
            prefersReduced
              ? undefined
              : foxHop
              ? { y: [0, -22, 0], scale: [1, 1.14, 0.96, 1], rotate: [-5, 5, 0] }
              : { y: [0, -8, 0], scale: [1, 1.03, 1] }
          }
          transition={
            foxHop
              ? { duration: 0.5, ease: 'easeOut' }
              : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
          }
          className="relative z-10 cursor-pointer rounded-full focus-visible:outline-none"
        >
          <svg
            viewBox="0 0 200 185"
            width={168}
            height={156}
            aria-label={`Grand Unit Companion Sovereign Fox (${tier}): ${unitSpeech.title}`}
            className="overflow-visible drop-shadow-[0_12px_26px_rgba(12,12,12,0.28)]"
          >
            <defs>
              <linearGradient id="fox-fur" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1F3D2B" />
                <stop offset="100%" stopColor="#0C0C0C" />
              </linearGradient>
              <linearGradient id="fox-tail" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1F3D2B" />
                <stop offset="68%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#E8DCC4" />
              </linearGradient>
            </defs>

            {/* Floating Burnished Crown above head */}
            <motion.g
              animate={prefersReduced ? undefined : { y: [-3, 3, -3] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <polygon
                points="74,34 82,12 94,25 100,8 106,25 118,12 126,34"
                fill="#E8DCC4"
                stroke="#C49B57"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="100" cy="24" r="3.8" fill="#8B5CF6" />
            </motion.g>

            {/* Wagging Luminous Comet Tail */}
            <motion.path
              d="M 134 142 Q 186 130 176 82 Q 160 74 148 98 Q 138 118 128 134 Z"
              fill="url(#fox-tail)"
              animate={prefersReduced ? undefined : { rotate: [-8, 12, -8] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '132px 138px' }}
            />

            {/* Sitting Fox Body */}
            <ellipse cx="100" cy="134" rx="38" ry="34" fill="url(#fox-fur)" />
            <ellipse cx="100" cy="138" rx="22" ry="26" fill="#E8DCC4" />

            {/* Large Fox Ears */}
            <polygon points="58,74 44,30 82,58" fill="#1F3D2B" />
            <polygon points="60,68 52,40 76,58" fill="#8B5CF6" fillOpacity="0.55" />
            <polygon points="142,74 156,30 118,58" fill="#1F3D2B" />
            <polygon points="140,68 148,40 124,58" fill="#8B5CF6" fillOpacity="0.55" />

            {/* Fox Head */}
            <ellipse cx="100" cy="84" rx="44" ry="36" fill="url(#fox-fur)" />
            {/* Cheek Sand Beige fur */}
            <path d="M 56 88 Q 76 116 100 116 Q 124 116 144 88 Q 126 98 100 96 Q 74 98 56 88 Z" fill="#FAF6EE" />

            {/* Subtle Amethyst Cheeks */}
            <ellipse cx="70" cy="96" rx="8" ry="4.5" fill="#8B5CF6" opacity="0.32" />
            <ellipse cx="130" cy="96" rx="8" ry="4.5" fill="#8B5CF6" opacity="0.32" />

            {/* Expressive Eyes reacting to overall 5-stage unit average */}
            {tier === 'flawless' ? (
              <>
                <path d="M 73 82 Q 81 73 89 82" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
                <path d="M 111 82 Q 119 73 127 82" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="81" cy="80" r="8" fill="#1e293b" />
                <circle cx="119" cy="80" r="8" fill="#1e293b" />
                <circle cx="84" cy="77" r="2.8" fill="#ffffff" />
                <circle cx="122" cy="77" r="2.8" fill="#ffffff" />
              </>
            )}

            {/* Cute black fox nose + dynamic smile */}
            <ellipse cx="100" cy="96" rx="5.5" ry="4" fill="#0f172a" />
            <path
              d={tier === 'practice' ? 'M 92 104 Q 100 107 108 104' : 'M 89 102 Q 100 113 111 102'}
              fill="none"
              stroke="#0f172a"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </motion.button>
      </div>

      <div className="inline-flex items-center gap-2">
        <span
          className="rounded-full border px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]"
          style={{
            backgroundColor: unitSpeech.accent,
            borderColor: '#E8DCC4',
            color: '#F4EFE6',
          }}
        >
          {unitSpeech.rank}
        </span>
        {onReplaySound && (
          <button
            type="button"
            onClick={() => {
              if (!prefersReduced) {
                setFoxHop(true);
                window.setTimeout(() => setFoxHop(false), 560);
              }
              onReplaySound();
            }}
            aria-label="Replay Win Sound"
            className="zv-btn-secondary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold"
          >
            <Volume2 className="h-3 w-3 text-[#8B5CF6]" /> Win Sound
          </button>
        )}
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--fg-primary)]">
        {unitSpeech.title}
      </h1>
      <p className="text-xs sm:text-sm text-[var(--fg-secondary)] max-w-md">
        {unitSpeech.sub}
      </p>
    </div>
  );
};
