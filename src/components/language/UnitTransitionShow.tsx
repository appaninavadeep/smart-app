import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Crown, Sparkles, Volume2 } from 'lucide-react';
import type { CurriculumUnit } from '@/data/levels';
import { playUnitTransitionSound, stopUnitTransitionSound } from '@/utils/speech';

const DURATION_MS = 5000;

interface UnitTransitionShowProps {
  completedUnit: CurriculumUnit;
  nextUnit: CurriculumUnit;
  overallUnitPct: number;
  onComplete: () => void;
}

/**
 * 5-second theatrical Unit-Completion & Next-Unit Transition Show inspired by the
 * spotlight-curtain dancing chibi bear/hamster cub in the uploaded reference video.
 */
export const UnitTransitionShow: React.FC<UnitTransitionShowProps> = ({
  completedUnit,
  nextUnit,
  overallUnitPct,
  onComplete,
}) => {
  const prefersReduced = useReducedMotion();
  const [beat, setBeat] = useState<0 | 1 | 2>(0);
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    playUnitTransitionSound(true);
    const b1 = window.setTimeout(() => setBeat(1), 1600);
    const b2 = window.setTimeout(() => setBeat(2), 3300);

    const start = performance.now();
    const tick = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const rem = Math.max(0, Math.ceil((DURATION_MS - elapsed) / 1000));
      setSecondsLeft(rem);
    }, 200);

    const finishTimer = window.setTimeout(() => {
      onComplete();
    }, DURATION_MS);

    return () => {
      window.clearTimeout(b1);
      window.clearTimeout(b2);
      window.clearInterval(tick);
      window.clearTimeout(finishTimer);
      stopUnitTransitionSound();
    };
  }, [onComplete]);

  const confettiPieces = [
    { x: -120, y: -70, c: '#fde047', d: 0 },
    { x: 115, y: -80, c: '#22d3ee', d: 0.12 },
    { x: -85, y: -110, c: '#58cc02', d: 0.2 },
    { x: 85, y: -115, c: '#f472b6', d: 0.28 },
    { x: -135, y: 15, c: '#a855f7', d: 0.16 },
    { x: 135, y: 10, c: '#fb923c', d: 0.24 },
  ];

  const modal = (
    <motion.div
      data-unit-transition-show="true"
      aria-label={`Completed Unit ${completedUnit.unit}, moving to Unit ${nextUnit.unit}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-[#060911]/95 px-4 py-6 backdrop-blur-md select-none"
    >
      {/* Draped Theatre Curtains & Overhead Stage Spotlight matching reference video */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 62% at 50% 42%, rgba(254, 240, 138, 0.18), rgba(15, 23, 42, 0.72) 62%, rgba(4, 7, 13, 0.98) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-32 opacity-40"
        style={{
          background:
            'repeating-linear-gradient(90deg, rgba(148,163,184,0.16) 0px, rgba(15,23,42,0.5) 14px, rgba(100,116,139,0.2) 28px)',
          maskImage: 'linear-gradient(to right, black, transparent)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-32 opacity-40"
        style={{
          background:
            'repeating-linear-gradient(270deg, rgba(148,163,184,0.16) 0px, rgba(15,23,42,0.5) 14px, rgba(100,116,139,0.2) 28px)',
          maskImage: 'linear-gradient(to left, black, transparent)',
        }}
      />

      {/* Top Skip & 5s Timer Ring */}
      <div className="relative z-10 mb-3 flex w-full max-w-lg items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
          <Crown className="h-3.5 w-3.5 text-amber-300" /> Unit Victory · {overallUnitPct}% Avg
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => playUnitTransitionSound()}
            aria-label="Replay Unit Transition Sound"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-400/25"
          >
            <Volume2 className="h-3.5 w-3.5" /> Sound
          </button>
          <button
            type="button"
            onClick={onComplete}
            className="rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-1 text-[11px] font-bold text-white/85 hover:bg-white/15"
          >
            Skip ({secondsLeft}s) →
          </button>
        </div>
      </div>

      {/* Dancing Fluffy Spotlight Cub Stage Performer */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Bursting Confetti Sparkles */}
        {!prefersReduced &&
          confettiPieces.map((p, i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
              animate={{
                x: [0, p.x * 0.7, p.x],
                y: [0, p.y - 16, p.y + 10],
                scale: [0, 1.25, 0.8],
                opacity: [0, 1, 0],
                rotate: [0, 180, 360],
              }}
              transition={{ duration: 2.2, repeat: Infinity, delay: p.d, ease: 'easeOut' }}
              className="pointer-events-none absolute top-24 text-lg font-bold"
              style={{ color: p.c }}
            >
              ✦
            </motion.span>
          ))}

        {/* Choreographed 3-Beat Fluffy Cub SVG Dancer */}
        <motion.div
          role="button"
          tabIndex={0}
          aria-label="Tap dancing cub to replay transition fanfare"
          onClick={() => playUnitTransitionSound()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              playUnitTransitionSound();
            }
          }}
          animate={
            prefersReduced
              ? undefined
              : beat === 0
              ? { y: [0, -10, 0], rotate: [-4, 4, -4] }
              : beat === 1
              ? { y: [0, -16, 0, -10, 0], scale: [1, 1.05, 0.96, 1.04, 1], rotate: [-6, 6, -6] }
              : { y: [0, -20, 0], scale: [1, 1.08, 1], rotate: [0, -5, 5, 0] }
          }
          transition={{ duration: beat === 1 ? 1.1 : 1.35, repeat: Infinity, ease: 'easeInOut' }}
          className="relative cursor-pointer focus:outline-none"
        >
          {/* Stage Floor Spotlight Ellipse */}
          <div
            aria-hidden="true"
            className="mx-auto absolute -bottom-2 left-1/2 -translate-x-1/2 h-7 w-40 rounded-full blur-md"
            style={{ background: 'radial-gradient(circle, rgba(254,240,138,0.45), transparent 70%)' }}
          />
          <svg
            viewBox="0 0 200 205"
            width={190}
            height={195}
            aria-label="Dancing Fluffy Cub Performer celebrating Unit Completion"
            className="relative z-10 overflow-visible drop-shadow-[0_14px_30px_rgba(251,191,36,0.3)]"
          >
            <defs>
              <radialGradient id="cub-fur" cx="42%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="55%" stopColor="#e7cfa8" />
                <stop offset="100%" stopColor="#c49a6c" />
              </radialGradient>
              <radialGradient id="cub-belly" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#fffbeb" />
                <stop offset="100%" stopColor="#f3dec0" />
              </radialGradient>
            </defs>

            {/* Cute Round Fluffy Ears */}
            <circle cx="62" cy="46" r="16" fill="url(#cub-fur)" />
            <circle cx="62" cy="47" r="8.5" fill="#d97757" opacity="0.55" />
            <circle cx="138" cy="46" r="16" fill="url(#cub-fur)" />
            <circle cx="138" cy="47" r="8.5" fill="#d97757" opacity="0.55" />

            {/* Bouncing Left Arm (Waves up & across!) */}
            <motion.ellipse
              cx="45"
              cy="112"
              rx="22"
              ry="12"
              fill="url(#cub-fur)"
              animate={
                prefersReduced
                  ? undefined
                  : beat === 0
                  ? { rotate: [-42, -10, -42], y: [-6, 0, -6] }
                  : beat === 1
                  ? { rotate: [25, -45, 25], y: [-4, -12, -4] }
                  : { rotate: [-55, -25, -55], y: [-12, -4, -12] }
              }
              transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '60px 112px' }}
            />

            {/* Bouncing Right Arm */}
            <motion.ellipse
              cx="155"
              cy="112"
              rx="22"
              ry="12"
              fill="url(#cub-fur)"
              animate={
                prefersReduced
                  ? undefined
                  : beat === 0
                  ? { rotate: [35, 10, 35], y: [0, -6, 0] }
                  : beat === 1
                  ? { rotate: [-20, 48, -20], y: [-12, -4, -12] }
                  : { rotate: [55, 25, 55], y: [-12, -4, -12] }
              }
              transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '140px 112px' }}
            />

            {/* Little Dancing Feet */}
            <motion.ellipse
              cx="76"
              cy="184"
              rx="14"
              ry="8"
              fill="#b08457"
              animate={prefersReduced ? undefined : { y: [0, -7, 0] }}
              transition={{ duration: 0.45, repeat: Infinity }}
            />
            <motion.ellipse
              cx="124"
              cy="184"
              rx="14"
              ry="8"
              fill="#b08457"
              animate={prefersReduced ? undefined : { y: [-7, 0, -7] }}
              transition={{ duration: 0.45, repeat: Infinity }}
            />

            {/* Chubby Round Pear-Shaped Body */}
            <path
              d="M 50 130 C 48 166, 66 184, 100 184 C 134 184, 152 166, 150 130 C 148 100, 144 40, 100 40 C 56 40, 52 100, 50 130 Z"
              fill="url(#cub-fur)"
            />
            <ellipse cx="100" cy="142" rx="34" ry="32" fill="url(#cub-belly)" opacity="0.88" />

            {/* Soft Rosy Chubby Cheeks */}
            <ellipse cx="69" cy="96" rx="9" ry="5.5" fill="#fb7185" opacity="0.45" />
            <ellipse cx="131" cy="96" rx="9" ry="5.5" fill="#fb7185" opacity="0.45" />

            {/* Big Expressive Eyes shifting across the 3 dance beats! */}
            {beat === 1 ? (
              <>
                <path d="M 73 84 Q 82 74 91 84" fill="none" stroke="#1e1b18" strokeWidth="4" strokeLinecap="round" />
                <path d="M 109 84 Q 118 74 127 84" fill="none" stroke="#1e1b18" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="82" cy="83" r="8.5" fill="#1e1b18" />
                <circle cx="118" cy="83" r="8.5" fill="#1e1b18" />
                <circle cx="85" cy="79.5" r="3" fill="#ffffff" />
                <circle cx="121" cy="79.5" r="3" fill="#ffffff" />
              </>
            )}

            {/* Cute Tiny Nose & Singing/Smiling Dance Mouth */}
            <ellipse cx="100" cy="92" rx="4.5" ry="3.2" fill="#292524" />
            {beat === 0 ? (
              <path d="M 92 99 Q 100 107 108 99" fill="none" stroke="#292524" strokeWidth="2.8" strokeLinecap="round" />
            ) : (
              <ellipse cx="100" cy="103" rx="6.5" ry="7.8" fill="#7f1d1d" stroke="#292524" strokeWidth="1.5" />
            )}
          </svg>
        </motion.div>
      </div>

      {/* Unit Completed -> Next Unit Animated Bridge Card */}
      <div className="relative z-10 mt-3 w-full max-w-lg rounded-3xl border border-white/15 bg-white/[0.06] p-5 text-center backdrop-blur-md shadow-2xl space-y-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={beat}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
              {beat === 0
                ? 'All 5 Stages Complete!'
                : beat === 1
                ? 'Celebrating Your Mastery!'
                : `Launching Unit ${nextUnit.unit}!`}
            </p>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white">
              Unit {completedUnit.unit} Completed — Advancing to Unit {nextUnit.unit}!
            </h2>
          </motion.div>
        </AnimatePresence>

        {/* Visual Journey Connector: Unit X ✓ ━━▶ Unit X+1 ★ */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
          <div
            className="rounded-2xl border px-3 py-2.5 text-left"
            style={{
              borderColor: `${completedUnit.accent}80`,
              backgroundColor: `${completedUnit.accent}18`,
            }}
          >
            <p className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Unit {completedUnit.unit} Done
            </p>
            <p className="mt-0.5 text-xs font-bold text-white truncate">{completedUnit.topic}</p>
          </div>

          <motion.div
            animate={prefersReduced ? undefined : { x: [0, 5, 0] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-cyan-300"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.div>

          <div
            className="rounded-2xl border px-3 py-2.5 text-left"
            style={{
              borderColor: `${nextUnit.accent}85`,
              backgroundColor: `${nextUnit.accent}22`,
            }}
          >
            <p
              className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase"
              style={{ color: nextUnit.accent }}
            >
              <Sparkles className="h-3.5 w-3.5" /> Unit {nextUnit.unit} Next
            </p>
            <p className="mt-0.5 text-xs font-bold text-white truncate">{nextUnit.topic}</p>
          </div>
        </div>

        {/* Smooth 5-Second Animated Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: DURATION_MS / 1000, ease: 'linear' }}
              className="h-full rounded-full"
              style={{
                background: `linear-gradient(90deg, ${completedUnit.accent}, #22d3ee, ${nextUnit.accent})`,
              }}
            />
          </div>
          <p className="text-[10px] font-mono-tech text-white/65">
            Entering Unit {nextUnit.unit} in {secondsLeft}s…
          </p>
        </div>
      </div>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
