import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { playGhostTapSound } from '@/utils/speech';

type AgentExpression = 'curious' | 'happy' | 'surprised' | 'wink' | 'sleepy' | 'excited';
type TransitionStyle = 'glide' | 'bounce' | 'float' | 'dash';

const EXPRESSIONS: AgentExpression[] = [
  'curious',
  'happy',
  'surprised',
  'wink',
  'sleepy',
  'excited',
];

const TRANSITIONS: TransitionStyle[] = ['glide', 'bounce', 'float', 'dash'];

const WHISPERS: Record<AgentExpression, string[]> = {
  curious: ['Ooh, what unit today?', 'Try Unit 10 Sentences!', 'Pick a glowing circle!'],
  happy: ['Yay! Keep going!', 'You’re doing awesome!', 'Ready to speak!'],
  surprised: ['Whoa, infinite units!', 'Every topic has a pet!', 'New words await!'],
  wink: ['Psst… tap Stage 5 for quiz!', 'Daily practice = fluency!', 'Got your back!'],
  sleepy: ['Floating peacefully…', 'Smooth & calm learning…', 'Just drifting by~'],
  excited: ['Let’s explore together!', 'Woohoo! Speak aloud!', 'Master every script!'],
};

function getSafeBounds() {
  if (typeof window === 'undefined') {
    return { minX: 40, maxX: 280, minY: 110, maxY: 460 };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isDesktopWithSidebar = vw >= 1024;
  const minX = isDesktopWithSidebar ? 260 : 18;
  const maxX = Math.max(minX + 40, vw - 120);
  const minY = 96;
  const maxY = Math.max(minY + 60, vh - 165);
  return { minX, maxX, minY, maxY };
}

function pickNextSpot(prevX: number, prevY: number) {
  const { minX, maxX, minY, maxY } = getSafeBounds();
  // Ensure noticeable movement distance so each hop looks genuinely playful
  for (let attempt = 0; attempt < 6; attempt++) {
    const x = Math.round(minX + Math.random() * (maxX - minX));
    const y = Math.round(minY + Math.random() * (maxY - minY));
    if (Math.hypot(x - prevX, y - prevY) >= 75 || attempt === 5) {
      return { x, y };
    }
  }
  return { x: minX + 40, y: minY + 80 };
}

function buildMotionTransition(style: TransitionStyle) {
  switch (style) {
    case 'bounce':
      return {
        type: 'spring' as const,
        stiffness: 58,
        damping: 11,
        mass: 0.9,
      };
    case 'dash':
      return {
        duration: 1.15,
        ease: [0.22, 1, 0.36, 1] as const,
      };
    case 'float':
      return {
        duration: 3.1,
        ease: 'easeInOut' as const,
      };
    case 'glide':
    default:
      return {
        duration: 2.3,
        ease: [0.4, 0, 0.2, 1] as const,
      };
  }
}

interface FloatingHomeAgentProps {
  onInteract?: () => void;
}

/**
 * Randomly roaming Pastel-Mint Ghost/Wisp Agent modeled after the reference animated GIF,
 * rendered exclusively on the Language Matrix Home road with smooth random movement,
 * varied motion physics transitions, and cycling facial expressions.
 */
export const FloatingHomeAgent: React.FC<FloatingHomeAgentProps> = ({ onInteract }) => {
  const uid = useId().replace(/:/g, '');
  const prefersReduced = useReducedMotion();

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const { maxX, minY } = getSafeBounds();
    return { x: Math.round(maxX - 24), y: Math.round(minY + 34) };
  });
  const [tiltDeg, setTiltDeg] = useState(0);
  const [expression, setExpression] = useState<AgentExpression>('curious');
  const [transitionStyle, setTransitionStyle] = useState<TransitionStyle>('glide');
  const [blinking, setBlinking] = useState(false);
  const [whisper, setWhisper] = useState<string | null>(null);
  const [hopPulse, setHopPulse] = useState(false);
  const posRef = useRef(pos);
  posRef.current = pos;

  // Natural eye blink
  useEffect(() => {
    if (prefersReduced) return;
    const id = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 150);
    }, 3200);
    return () => window.clearInterval(id);
  }, [prefersReduced]);

  // Random roaming loop across the Language Matrix home page with varied transitions & expressions
  useEffect(() => {
    if (prefersReduced) return;

    let timer: number | null = null;
    const scheduleNext = () => {
      const delay = 2600 + Math.floor(Math.random() * 1800);
      timer = window.setTimeout(() => {
        const cur = posRef.current;
        const next = pickNextSpot(cur.x, cur.y);
        const dx = next.x - cur.x;
        setTiltDeg(dx < -15 ? -10 : dx > 15 ? 10 : 0);
        setPos(next);
        setTransitionStyle(TRANSITIONS[Math.floor(Math.random() * TRANSITIONS.length)]);
        setExpression((prev) => {
          const others = EXPRESSIONS.filter((e) => e !== prev);
          return others[Math.floor(Math.random() * others.length)];
        });
        scheduleNext();
      }, delay);
    };

    // Quick initial hop after mount so motion begins immediately
    const initialKick = window.setTimeout(() => {
      const cur = posRef.current;
      const next = pickNextSpot(cur.x, cur.y);
      setTiltDeg(next.x < cur.x ? -9 : 9);
      setPos(next);
      setTransitionStyle('bounce');
      setExpression('happy');
      scheduleNext();
    }, 900);

    const onResize = () => {
      const { minX, maxX, minY, maxY } = getSafeBounds();
      setPos((p) => ({
        x: Math.max(minX, Math.min(maxX, p.x)),
        y: Math.max(minY, Math.min(maxY, p.y)),
      }));
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.clearTimeout(initialKick);
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [prefersReduced]);

  const handleTap = () => {
    playGhostTapSound();
    const nextExp = EXPRESSIONS[(EXPRESSIONS.indexOf(expression) + 1) % EXPRESSIONS.length];
    const pool = WHISPERS[nextExp];
    const nextMsg = pool[Math.floor(Math.random() * pool.length)];
    setExpression(nextExp);
    setWhisper(nextMsg);
    if (!prefersReduced) {
      const next = pickNextSpot(pos.x, pos.y);
      setTiltDeg(next.x < pos.x ? -12 : 12);
      setTransitionStyle('bounce');
      setPos(next);
      setHopPulse(true);
      window.setTimeout(() => setHopPulse(false), 520);
    }
    window.setTimeout(() => {
      setWhisper((cur) => (cur === nextMsg ? null : cur));
    }, 2800);
    onInteract?.();
  };

  const bodyGradId = `wisp-${uid}-body`;
  const mistGradId = `wisp-${uid}-mist`;
  const glowBlurId = `wisp-${uid}-blur`;

  const agentNode = (
    <motion.div
      data-floating-home-agent="true"
      aria-label={`Animated roaming agent (${expression}, ${transitionStyle})`}
      initial={false}
      animate={{
        left: pos.x,
        top: pos.y,
        rotate: prefersReduced ? 0 : tiltDeg,
      }}
      transition={buildMotionTransition(transitionStyle)}
      className="pointer-events-none fixed z-30 flex flex-col items-center select-none"
      style={{ willChange: 'left, top, transform' }}
    >
      <AnimatePresence>
        {whisper && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.92 }}
            className="mb-1 whitespace-nowrap rounded-full border border-[#8B5CF6]/55 bg-[#0C0C0C]/92 px-3 py-1 text-[11px] font-bold text-[#F4EFE6] shadow-lg backdrop-blur-xs"
          >
            {whisper}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={handleTap}
        aria-label={`Tap roaming animated mascot (${expression})`}
        animate={
          prefersReduced
            ? undefined
            : hopPulse
            ? { y: [0, -16, 0], scale: [1, 1.14, 0.95, 1] }
            : {
                y: [0, -8, 0],
                scaleX: expression === 'excited' ? [1, 1.05, 0.96, 1] : [1, 1.02, 0.98, 1],
                scaleY: expression === 'excited' ? [1, 0.95, 1.05, 1] : [1, 0.98, 1.02, 1],
              }
        }
        transition={
          hopPulse
            ? { duration: 0.45, ease: 'easeOut' }
            : { duration: expression === 'sleepy' ? 3.2 : 2.1, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-auto relative grid h-[88px] w-[88px] sm:h-[98px] sm:w-[98px] place-items-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] touch-manipulation"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        {/* Editorial Porcelain Ivory & Forest/Purple Ghost Mascot — High Contrast on Sand Beige (#E8DCC4) & Obsidian (#0C0C0C) */}
        <svg
          viewBox="0 0 140 150"
          className="h-[80px] w-[76px] sm:h-[92px] sm:w-[86px] overflow-visible drop-shadow-[0_10px_18px_rgba(31,61,43,0.28)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={bodyGradId} x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#FAF6EE" />
              <stop offset="72%" stopColor="#F3EBDC" />
              <stop offset="100%" stopColor="#DDD0B4" />
            </linearGradient>

            <linearGradient id={mistGradId} x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="rgba(139, 92, 246, 0.58)" />
              <stop offset="60%" stopColor="rgba(31, 61, 43, 0.28)" />
              <stop offset="100%" stopColor="rgba(31, 61, 43, 0)" />
            </linearGradient>

            <filter id={glowBlurId} x="-35%" y="-25%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>

          {/* Soft Electric-Purple + Forest Mist Trail at Bottom Hem */}
          <motion.path
            d="M 42 94 Q 52 126 60 112 Q 70 132 80 112 Q 90 126 98 94 L 98 112 Q 86 144 70 138 Q 54 144 42 112 Z"
            fill={`url(#${mistGradId})`}
            filter={`url(#${glowBlurId})`}
            animate={
              prefersReduced
                ? undefined
                : { opacity: [0.6, 0.92, 0.6], y: [0, 3, 0] }
            }
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Little Outstretched Left & Right Arms with Crisp Forest Ink Border */}
          <motion.ellipse
            cx="33"
            cy="79"
            rx="10.5"
            ry="6.5"
            fill="#FAF6EE"
            stroke="#1F3D2B"
            strokeWidth="2.2"
            animate={
              prefersReduced
                ? undefined
                : expression === 'excited' || expression === 'happy'
                ? { rotate: [-14, 18, -14], y: [0, -3, 0] }
                : { rotate: [-5, 6, -5] }
            }
            transition={{ duration: expression === 'excited' ? 0.8 : 2.1, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '42px 79px' }}
          />
          <motion.ellipse
            cx="107"
            cy="79"
            rx="10.5"
            ry="6.5"
            fill="#FAF6EE"
            stroke="#1F3D2B"
            strokeWidth="2.2"
            animate={
              prefersReduced
                ? undefined
                : expression === 'excited' || expression === 'happy'
                ? { rotate: [14, -18, 14], y: [0, -3, 0] }
                : { rotate: [5, -6, 5] }
            }
            transition={{ duration: expression === 'excited' ? 0.8 : 2.1, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '98px 79px' }}
          />

          {/* Porcelain Cream Body + Botanical Forest Ink Rim */}
          <path
            d="M 41 64 C 41 37, 99 37, 99 64 L 99 102 C 99 108, 91 114, 85 107 C 79 100, 74 114, 69 114 C 64 114, 60 100, 54 107 C 48 114, 41 108, 41 102 Z"
            fill={`url(#${bodyGradId})`}
            stroke="#1F3D2B"
            strokeWidth="2.6"
          />

          {/* Soft Violet Blush Cheeks */}
          <circle cx="54" cy="70" r="3.6" fill="#8B5CF6" opacity="0.34" />
          <circle cx="86" cy="70" r="3.6" fill="#8B5CF6" opacity="0.34" />

          {/* Tiny Crisp Obsidian Eyes — Dynamically Expressive */}
          {blinking ? (
            <>
              <line x1="59" y1="62" x2="64.5" y2="62" stroke="#0C0C0C" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="75.5" y1="62" x2="81" y2="62" stroke="#0C0C0C" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : expression === 'wink' ? (
            <>
              <circle cx="62" cy="62" r="2.5" fill="#0C0C0C" />
              <path d="M 75 63 Q 78 58.5 81 63" fill="none" stroke="#0C0C0C" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : expression === 'sleepy' ? (
            <>
              <path d="M 59 62 Q 62 65 65 62" fill="none" stroke="#0C0C0C" strokeWidth="2" strokeLinecap="round" />
              <path d="M 75 62 Q 78 65 81 62" fill="none" stroke="#0C0C0C" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : expression === 'excited' ? (
            <>
              <text x="61.5" y="65" textAnchor="middle" fill="#8B5CF6" fontSize="9.5" fontWeight="bold">★</text>
              <text x="78.5" y="65" textAnchor="middle" fill="#8B5CF6" fontSize="9.5" fontWeight="bold">★</text>
            </>
          ) : expression === 'surprised' ? (
            <>
              <circle cx="62" cy="61" r="3.1" fill="#0C0C0C" />
              <circle cx="78" cy="61" r="3.1" fill="#0C0C0C" />
              <circle cx="63" cy="60" r="0.9" fill="#ffffff" />
              <circle cx="79" cy="60" r="0.9" fill="#ffffff" />
            </>
          ) : (
            <>
              <circle cx="62" cy="62" r="2.5" fill="#0C0C0C" />
              <circle cx="78" cy="62" r="2.5" fill="#0C0C0C" />
            </>
          )}

          {/* Expressive Forest/Purple Mouth */}
          {expression === 'happy' ? (
            <path d="M 65.5 68.5 Q 70 74.5 74.5 68.5 Z" fill="#1F3D2B" />
          ) : expression === 'excited' ? (
            <ellipse cx="70" cy="70.5" rx="4.2" ry="5" fill="#8B5CF6" />
          ) : expression === 'sleepy' ? (
            <circle cx="70" cy="70" r="2.3" fill="#1F3D2B" />
          ) : expression === 'wink' ? (
            <path d="M 66 69 Q 70 73 74 68.5" fill="none" stroke="#1F3D2B" strokeWidth="2.4" strokeLinecap="round" />
          ) : expression === 'surprised' ? (
            <ellipse cx="70" cy="70" rx="4.2" ry="5" fill="#1F3D2B" />
          ) : (
            <ellipse cx="70" cy="69.5" rx="3.4" ry="4.2" fill="#1F3D2B" />
          )}

          {(expression === 'excited' || expression === 'happy') && !prefersReduced && (
            <>
              <motion.text
                x="28"
                y="45"
                fontSize="11"
                fill="#8B5CF6"
                animate={{ opacity: [0.35, 1, 0.35], y: [45, 39, 45] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              >
                ✦
              </motion.text>
              <motion.text
                x="105"
                y="43"
                fontSize="10"
                fill="#1F3D2B"
                animate={{ opacity: [0.4, 1, 0.4], y: [43, 37, 43] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: 0.3 }}
              >
                ✦
              </motion.text>
            </>
          )}
        </svg>
      </motion.button>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(agentNode, document.body) : agentNode;
};
