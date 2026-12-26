import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { WeekDaySlot } from '@/utils/streak';

interface DaysStreakModalProps {
  previousStreak: number;
  newStreak: number;
  weekStrip: WeekDaySlot[];
  onContinue: () => void;
}

/**
 * Fullscreen animated Days Streak celebration modeled cleanly after the reference video:
 * 1) Dark minimal arena with swirling pink-coral flame eruption & sparkle burst
 * 2) Ignited gradient flame morphing into crisp day streak roll-up
 * 3) Flaming pink/coral 7-day calendar pill (Tu..Mo) + motivational line + CONTINUE CTA
 */
export const DaysStreakModal: React.FC<DaysStreakModalProps> = ({
  previousStreak,
  newStreak,
  weekStrip,
  onContinue,
}) => {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<'spark' | 'ignite' | 'settle'>(
    prefersReduced ? 'settle' : 'spark'
  );
  const [displayNum, setDisplayNum] = useState(
    prefersReduced ? newStreak : previousStreak
  );

  useEffect(() => {
    if (prefersReduced) {
      setPhase('settle');
      setDisplayNum(newStreak);
      return;
    }
    const t1 = window.setTimeout(() => {
      setPhase('ignite');
      setDisplayNum(newStreak);
    }, 520);
    const t2 = window.setTimeout(() => {
      setPhase('settle');
    }, 1100);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [newStreak, prefersReduced]);

  // Compute contiguous trailing streak run ending at today inside the 7-day strip
  const streakRunIndexes: number[] = [];
  for (let i = 0; i < weekStrip.length; i++) {
    if (weekStrip[i].completed) streakRunIndexes.push(i);
  }
  const hasContiguousPill = streakRunIndexes.length > 0;
  const pillStartIdx = hasContiguousPill ? streakRunIndexes[0] : -1;
  const pillEndIdx = hasContiguousPill ? streakRunIndexes[streakRunIndexes.length - 1] : -1;

  const captionCopy =
    newStreak >= 30
      ? 'Legendary streak! Pure daily mastery.'
      : newStreak >= 7
      ? 'What a streak! Keep it going every day.'
      : newStreak >= 2
      ? 'Momentum locked! Keep the flame burning daily.'
      : 'Day 1 ignited! Come back tomorrow to grow your streak.';

  const modal = (
    <motion.div
      data-days-streak-modal="true"
      aria-label={`${newStreak} day streak celebration`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-[#0b0e14]/96 px-5 py-8 backdrop-blur-md select-none"
    >
      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        {/* Swirling Pink/Coral Flame Burst Particle Ribbon (Reference 0:00–0:01) */}
        {phase !== 'settle' && !prefersReduced && (
          <motion.svg
            viewBox="0 0 220 220"
            className="pointer-events-none absolute -top-10 h-56 w-56 overflow-visible"
            initial={{ scale: 0.5, opacity: 0.9, rotate: -25 }}
            animate={{ scale: 1.25, opacity: 0, rotate: 35 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            aria-hidden="true"
          >
            <path
              d="M 48 128 C 36 68, 92 26, 148 56 C 180 74, 174 136, 134 148"
              fill="none"
              stroke="#ff6ec7"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx="52" cy="70" r="4" fill="#ff7eb6" />
            <circle cx="174" cy="94" r="5" fill="#ff4d6d" />
            <circle cx="120" cy="36" r="3.5" fill="#fda4af" />
          </motion.svg>
        )}

        {/* Ignited Gradient Flame Icon */}
        <motion.div
          animate={
            prefersReduced
              ? undefined
              : phase === 'ignite'
              ? { scale: [0.65, 1.26, 0.98], y: [8, -14, 0] }
              : phase === 'settle'
              ? { y: [0, -5, 0], scale: [1, 1.04, 1] }
              : { scale: 0.72, opacity: 0.55 }
          }
          transition={
            phase === 'settle'
              ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
          }
          className="relative grid place-items-center"
        >
          <svg
            viewBox="0 0 120 140"
            width={106}
            height={122}
            className="overflow-visible drop-shadow-[0_0_24px_rgba(255,77,109,0.55)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="streak-flame-grad" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={phase === 'spark' ? '#374151' : '#ff7ae5'} />
                <stop offset="48%" stopColor={phase === 'spark' ? '#374151' : '#ff5564'} />
                <stop offset="100%" stopColor={phase === 'spark' ? '#1f2937' : '#ff2e4c'} />
              </linearGradient>
            </defs>
            {/* Outer Flame */}
            <path
              d="M 60 12 C 62 34, 96 52, 96 86 C 96 109, 80 126, 60 126 C 40 126, 24 109, 24 86 C 24 62, 42 44, 46 28 C 52 38, 56 36, 60 12 Z"
              fill="url(#streak-flame-grad)"
            />
            {/* Bright White Inner Drop */}
            <motion.path
              d="M 60 66 C 68 78, 74 86, 74 96 C 74 106, 68 113, 60 113 C 52 113, 46 106, 46 96 C 46 86, 52 78, 60 66 Z"
              fill={phase === 'spark' ? '#4b5563' : '#fff8f9'}
              animate={prefersReduced ? undefined : { scaleY: [1, 1.07, 1] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '60px 104px' }}
            />
          </svg>
        </motion.div>

        {/* Big Bold Fiery Coral Number Roll-up */}
        <div className="mt-1 flex flex-col items-center">
          <AnimatePresence mode="popLayout">
            <motion.span
              key={displayNum}
              initial={prefersReduced ? false : { y: 18, opacity: 0, scale: 0.85 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -18, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-7xl font-black leading-none tracking-tight"
              style={{ color: phase === 'spark' ? '#3f4754' : '#ff4757' }}
            >
              {displayNum}
            </motion.span>
          </AnimatePresence>
          <span
            className="mt-1.5 font-display text-2xl font-extrabold tracking-tight transition-colors duration-300"
            style={{ color: phase === 'spark' ? '#64748b' : '#ff4757' }}
          >
            day streak
          </span>
        </div>

        {/* 7-Day Rolling Calendar Strip with Ignited Coral-Pink Flame Pill */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: phase === 'settle' ? 1 : 0.25, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mt-7 w-full rounded-2xl border border-white/10 bg-[#121620] px-3 py-4 shadow-xl"
        >
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-extrabold text-slate-400 mb-2">
            {weekStrip.map((slot) => (
              <span
                key={slot.dateKey}
                className={slot.isToday ? 'text-white' : ''}
              >
                {slot.label}
              </span>
            ))}
          </div>

          <div className="relative grid grid-cols-7 items-center gap-1 py-1">
            {/* Continuous coral-pink fire capsule behind active checked days */}
            {hasContiguousPill && (
              <motion.div
                initial={prefersReduced ? false : { scaleX: 0 }}
                animate={{ scaleX: phase === 'settle' ? 1 : 0.2 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  left: `${(pillStartIdx / 7) * 100}%`,
                  width: `${((pillEndIdx - pillStartIdx + 1) / 7) * 100}%`,
                  transformOrigin: 'left center',
                  background: 'linear-gradient(90deg, #ff3b5c 0%, #ff5c8a 55%, #ff85c0 100%)',
                }}
                className="pointer-events-none absolute inset-y-0 rounded-full shadow-[0_0_16px_rgba(255,64,105,0.45)]"
              />
            )}

            {weekStrip.map((slot) => (
              <div key={slot.dateKey} className="relative z-10 flex justify-center">
                {slot.completed ? (
                  <motion.span
                    initial={prefersReduced ? false : { scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 16 }}
                    className="grid h-7 w-7 place-items-center rounded-full bg-white text-[#ff2e4c] shadow-sm"
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </motion.span>
                ) : (
                  <span
                    className={`h-7 w-7 rounded-full border ${
                      slot.isToday
                        ? 'border-rose-400/70 bg-rose-500/20'
                        : 'border-white/10 bg-[#1e2430]'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </motion.div>

        <motion.p
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: phase === 'settle' ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          className="mt-5 text-sm font-semibold text-white/85"
        >
          {captionCopy}
        </motion.p>

        {/* Signature Sky-Blue 3D CONTINUE CTA matching uploaded video */}
        <motion.button
          type="button"
          onClick={onContinue}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="mt-6 w-full rounded-2xl border-b-4 border-[#117eb3] bg-[#1cb0f6] py-3.5 text-sm font-extrabold uppercase tracking-wider text-[#07111e] transition active:translate-y-0.5 hover:brightness-110"
        >
          Continue
        </motion.button>
      </div>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
