import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Box,
  CalendarCheck2,
  Camera,
  FolderLock,
  Globe2,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import * as THREE from 'three';
import {
  LanguageStation,
  NeuralBrainBackdrop,
  NeuralParticles,
  NeuralPlatform,
  PlannerStation,
  VaultStation,
} from '@/components/3d/HubObjects';
import { SceneErrorBoundary } from '@/components/common/SceneErrorBoundary';
import { useAppStore } from '@/stores/useAppStore';

interface Chapter {
  id: string;
  num: string;
  tag: string;
  title: string;
  italicLine: string;
  body: string;
  meta: string[];
  camPos: [number, number, number];
  lookAt: [number, number, number];
  ctaLabel?: string;
  ctaTo?: string;
  accent: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'overview',
    num: '01',
    tag: 'NEURAL WORKSPACE',
    title: 'Smart Life',
    italicLine: 'command hub',
    body: 'One luminous 3D platform uniting adaptive goal planning, simultaneous multilingual mastery across 23 Indian languages, camera-to-PDF scanning, and encrypted private storage.',
    meta: ['REACT THREE FIBER', 'SUPABASE RLS', 'PWA READY'],
    camPos: [0, 0.7, 9.2],
    lookAt: [0, 0.25, -0.5],
    accent: 'cyan',
  },
  {
    id: 'planner',
    num: '02',
    tag: 'SMART PLANNER',
    title: 'Adaptive daily',
    italicLine: 'goal divider',
    body: 'Break a 500-page book or 45-day coding sprint into balanced daily targets using Ceiling(Remaining / Days). Finish early or skip a day — future targets recalculate instantly without moving your deadline.',
    meta: ['AUTO REDISTRIBUTION', 'CALENDAR VIEW', 'STREAK ENGINE'],
    camPos: [-3.9, 0.85, 5.2],
    lookAt: [-3.4, -0.1, 0],
    ctaLabel: 'Open Smart Planner',
    ctaTo: '/planner',
    accent: 'cyan',
  },
  {
    id: 'languages',
    num: '03',
    tag: 'LANGUAGE MATRIX',
    title: 'Six scripts,',
    italicLine: 'one glance',
    body: 'Choose up to 6 from all 22 official Indian languages plus English and learn from scratch with English captions, voice assistant, Indian script charts, progressive levels, and combo packs.',
    meta: ['23 INDIAN LANGUAGES', 'WEB SPEECH API', '100% FREE'],
    camPos: [0.3, 1.35, 4.9],
    lookAt: [0, 0.2, 0.3],
    ctaLabel: 'Launch Language Matrix',
    ctaTo: '/language',
    accent: 'purple',
  },
  {
    id: 'scanner',
    num: '04',
    tag: 'VISION SCANNER',
    title: 'Camera-to-PDF',
    italicLine: 'studio precision',
    body: 'Capture multi-page documents right from your phone or laptop camera. Apply Document Color, Grayscale, or Adaptive Black & White enhancement, rotate or reorder pages, and export crisp A4 PDFs.',
    meta: ['WEBRTC CAMERA', 'ADAPTIVE B&W', 'MULTI-PAGE A4 PDF'],
    camPos: [3.2, 1.0, 5.8],
    lookAt: [2.8, -0.1, -0.2],
    ctaLabel: 'Try Camera Scanner',
    ctaTo: '/scanner',
    accent: 'cyan',
  },
  {
    id: 'vault',
    num: '05',
    tag: 'ENCRYPTED VAULT',
    title: 'Private storage,',
    italicLine: 'zero leakage',
    body: 'Organize identity proofs, study notes, certificates, and bills inside private per-user buckets protected by Postgres Row Level Security and signed URLs — plus offline IndexedDB caching.',
    meta: ['PRIVATE BUCKETS', 'SIGNED URLS', '6 SMART FOLDERS'],
    camPos: [4.1, 0.45, 4.9],
    lookAt: [3.4, -0.15, 0],
    ctaLabel: 'Explore Document Vault',
    ctaTo: '/vault',
    accent: 'emerald',
  },
  {
    id: 'ready',
    num: '06',
    tag: 'INSTALL & SYNC',
    title: 'Designed for',
    italicLine: 'every screen',
    body: 'Smooth adaptive rendering on desktops, laptops, tablets, and smartphones with Light & Dark themes, an instant 2D Mode toggle, installable PWA shell, and real cloud sync.',
    meta: ['LIGHT & DARK THEMES', 'OFFLINE SHELL', '2D / 3D TOGGLE'],
    camPos: [0, 3.2, 10.6],
    lookAt: [0, -0.1, -1.2],
    ctaLabel: 'Launch Instant Hub',
    ctaTo: '/hub?guest=1',
    accent: 'purple',
  },
];

const HERO_BADGES = [
  { icon: Globe2, label: '23 Indian Languages', color: 'text-purple-600 dark:text-purple-300' },
  { icon: InfinityIcon, label: '100% Free Unlimited', color: 'text-emerald-600 dark:text-emerald-300' },
  { icon: Camera, label: 'A4 PDF Studio', color: 'text-sky-600 dark:text-cyan-300' },
  { icon: CalendarCheck2, label: 'Smart Goal AI Math', color: 'text-indigo-600 dark:text-indigo-300' },
];

const CameraRig: React.FC<{
  targetChapter: Chapter;
  freeOrbit: boolean;
}> = ({ targetChapter, freeOrbit }) => {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...targetChapter.camPos));
  const desiredLook = useRef(new THREE.Vector3(...targetChapter.lookAt));
  const currentLook = useRef(new THREE.Vector3(...targetChapter.lookAt));

  useEffect(() => {
    desiredPos.current.set(...targetChapter.camPos);
    desiredLook.current.set(...targetChapter.lookAt);
  }, [targetChapter]);

  useFrame((_, delta) => {
    if (freeOrbit) return;
    const t = Math.min(1, delta * 3.0);
    camera.position.lerp(desiredPos.current, t);
    currentLook.current.lerp(desiredLook.current, t);
    camera.lookAt(currentLook.current);
  });

  return null;
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const continueAsGuest = useAppStore((s) => s.continueAsGuest);

  const [loadProgress, setLoadProgress] = useState(12);
  const [stage, setStage] = useState<'loading' | 'unfolding' | 'ready'>('loading');
  const [unfoldProgress, setUnfoldProgress] = useState(0);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [freeOrbit, setFreeOrbit] = useState(false);
  const auroraRef = useRef<HTMLDivElement | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, Math.round(12 + (elapsed / 650) * 88));
      setLoadProgress(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        setStage('unfolding');
      }
    }, 45);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (stage !== 'unfolding') return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1400);
      setUnfoldProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setStage('ready');
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage]);

  // Wheel, keyboard & touch swipe chapter navigation
  useEffect(() => {
    if (stage !== 'ready' || freeOrbit || viewMode === '2d') return;
    let locked = false;

    const advance = (dir: 1 | -1) => {
      if (locked) return;
      locked = true;
      setChapterIndex((prev) => Math.max(0, Math.min(CHAPTERS.length - 1, prev + dir)));
      window.setTimeout(() => {
        locked = false;
      }, 620);
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 28) return;
      advance(e.deltaY > 0 ? 1 : -1);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') advance(1);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') advance(-1);
    };
    const onTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0]?.clientY ?? null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartY.current === null) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
      const delta = touchStartY.current - endY;
      touchStartY.current = null;
      if (Math.abs(delta) > 48) advance(delta > 0 ? 1 : -1);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [stage, freeOrbit, viewMode]);

  const activeChapter = CHAPTERS[chapterIndex];
  const isLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const fallback2D = (
    <div className={`relative min-h-dvh overflow-hidden ${isLight ? 'bg-[#e9ebee] text-zinc-900' : 'bg-[#141416] text-zinc-100'}`}>
      <img
        src="/assets/neural-brain.jpg"
        alt="Glowing blue neural network brain"
        className={`pointer-events-none fixed inset-0 h-full w-full object-cover ${isLight ? 'opacity-12' : 'opacity-32'}`}
      />
      <div className={`pointer-events-none fixed inset-0 bg-gradient-to-b ${isLight ? 'from-white/75 via-zinc-100/75 to-[#e9ebee]' : 'from-[#141416]/75 via-[#18181b]/65 to-[#141416]'}`} />
      <div className="relative z-10 mx-auto max-w-6xl px-5 pt-28 pb-20">
        <span className="font-mono-tech text-xs tracking-[0.28em] text-cyan-500">
          2D FALLBACK MODE · SMART LIFE HUB
        </span>
        <h1 className="mt-4 font-display text-4xl sm:text-6xl font-bold tracking-wide">
          Your <span className="text-gradient-neural">neural</span> command hub
        </h1>
        <p className={`mt-4 max-w-2xl text-base leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
          Adaptive goal planning, up to 6 Indian languages simultaneously, camera-to-PDF scanning, and encrypted private document storage.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              continueAsGuest();
              navigate('/hub');
            }}
            className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white"
          >
            Open Instant Hub <ArrowRight className="h-4 w-4" />
          </button>
          <Link
            to="/login"
            className="glass-panel inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
          >
            Sign In
          </Link>
        </div>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: CalendarCheck2, title: 'Smart Planner', desc: 'Auto-divides goals & recalculates targets dynamically.' },
            { icon: Globe2, title: 'Language Matrix', desc: 'Learn up to 6 Indian languages from scratch — 100% free.' },
            { icon: Camera, title: 'Camera Scanner', desc: 'Multi-page capture with adaptive B&W PDF export.' },
            { icon: FolderLock, title: 'Document Vault', desc: 'Private RLS-protected storage with folders.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass-panel rounded-2xl p-5">
              <Icon className="h-6 w-6 text-cyan-500" />
              <h2 className="mt-3 text-lg font-bold">{title}</h2>
              <p className={`mt-1.5 text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div
      onMouseMove={(e) => {
        if (!auroraRef.current) return;
        const x = Math.round((e.clientX / window.innerWidth) * 100);
        const y = Math.round((e.clientY / window.innerHeight) * 100);
        auroraRef.current.style.setProperty('--mx', `${x}%`);
        auroraRef.current.style.setProperty('--my', `${y}%`);
      }}
      className={`relative h-dvh w-full overflow-hidden select-none ${
        isLight ? 'bg-[#e9ebee] text-zinc-900' : 'bg-[#141416] text-zinc-100'
      }`}
    >
      {/* Top Minimal Editorial Header */}
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 sm:px-8 pt-safe h-16">
        <Link to="/" className="flex items-center gap-2.5 glass-panel rounded-full px-3.5 py-1.5">
          <img src="/icons/icon.svg" alt="" className="h-6 w-6 rounded-md" />
          <span className="font-display text-xs font-bold tracking-[0.16em]">
            SMART LIFE <span className="text-cyan-400">HUB</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(isLight ? 'dark' : 'light')}
            aria-label="Toggle light and dark theme"
            className="glass-panel rounded-full p-2 transition hover:border-cyan-400/50"
          >
            {isLight ? <Moon className="h-3.5 w-3.5 text-indigo-600" /> : <Sun className="h-3.5 w-3.5 text-amber-300" />}
          </button>
          <button
            type="button"
            onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
            className="glass-panel flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono-tech text-[11px] text-sky-700 dark:text-cyan-200 transition hover:border-cyan-400/50"
          >
            {viewMode === '3d' ? <Layers className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
            <span>{viewMode === '3d' ? '2D' : '3D'}</span>
          </button>
          <Link
            to={user ? '/hub' : '/login'}
            className="glass-panel rounded-full px-4 py-1.5 text-xs font-medium transition hover:border-cyan-400/50"
          >
            {user ? 'Open Hub' : 'Sign In'}
          </Link>
          {!user && (
            <button
              type="button"
              onClick={() => {
                continueAsGuest();
                navigate('/hub');
              }}
              className="btn-shimmer hidden sm:inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_24px_-6px_rgba(34,211,238,0.9)] transition hover:brightness-110"
            >
              Try Free <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main 3D Interactive Canvas OR 2D Fallback */}
      {viewMode === '2d' ? (
        <div className="h-dvh overflow-y-auto">{fallback2D}</div>
      ) : (
        <SceneErrorBoundary fallback={<div className="h-dvh overflow-y-auto">{fallback2D}</div>}>
          <div className="absolute inset-0">
            {/* Cursor-reactive luxury ambient aurora glow (CSS vars — zero React re-renders) */}
            <div
              ref={auroraRef}
              className="pointer-events-none absolute inset-0 transition-opacity duration-500"
              style={{
                ['--mx' as string]: '35%',
                ['--my' as string]: '40%',
                background: isLight
                  ? 'radial-gradient(620px circle at var(--mx) var(--my), rgba(14,165,233,0.18), rgba(168,85,247,0.10) 40%, transparent 72%)'
                  : 'radial-gradient(680px circle at var(--mx) var(--my), rgba(34,211,238,0.20), rgba(168,85,247,0.14) 38%, transparent 72%)',
              }}
            />

            <img
              src="/assets/neural-brain.jpg"
              alt=""
              className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
                isLight ? 'opacity-12 mix-blend-multiply' : 'opacity-30 mix-blend-screen'
              }`}
            />

            <Canvas
              camera={{ position: CHAPTERS[0].camPos, fov: 46 }}
              dpr={[1, 1.75]}
              gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
            >
              <color attach="background" args={[isLight ? '#e9ebee' : '#141416']} />
              <fog attach="fog" args={[isLight ? '#e9ebee' : '#141416', 10, 26]} />
              <ambientLight intensity={isLight ? 0.8 : 0.45} />
              <pointLight position={[-6, 5, 6]} intensity={2.6} color="#22d3ee" />
              <pointLight position={[6, 4, 5]} intensity={2.2} color="#a855f7" />
              <pointLight position={[0, -3, 3]} intensity={1.3} color="#3b82f6" />

              <Suspense fallback={null}>
                <NeuralBrainBackdrop
                  position={[0.6, 0.55, -4.4]}
                  scale={[13.2, 7.4, 1]}
                  opacity={isLight ? 0.55 : 0.94}
                  unfoldProgress={stage === 'loading' ? 0 : unfoldProgress}
                />
                <NeuralParticles count={300} />
                <NeuralPlatform />

                <PlannerStation
                  position={[-3.4, -0.05, 0]}
                  label="Smart Planner"
                  subtitle="Adaptive Goal Divider"
                  showLabelAlways={chapterIndex === 1 && !freeOrbit}
                  onClick={() => (user ? navigate('/planner') : setChapterIndex(1))}
                />
                <LanguageStation
                  position={[0, 0.25, 0.45]}
                  label="Language Matrix"
                  subtitle="23 Indian Languages"
                  showLabelAlways={chapterIndex === 2 && !freeOrbit}
                  onClick={() => (user ? navigate('/language') : setChapterIndex(2))}
                />
                <VaultStation
                  position={[3.4, -0.1, 0]}
                  label="Document Vault"
                  subtitle="Scanner & Encrypted Safe"
                  showLabelAlways={chapterIndex === 3 || chapterIndex === 4}
                  onClick={() => (user ? navigate('/vault') : setChapterIndex(4))}
                />
              </Suspense>

              <CameraRig targetChapter={activeChapter} freeOrbit={freeOrbit} />
              {freeOrbit && (
                <OrbitControls
                  enableDamping
                  dampingFactor={0.06}
                  minDistance={3.2}
                  maxDistance={15}
                  maxPolarAngle={Math.PI / 1.85}
                />
              )}
            </Canvas>
          </div>
        </SceneErrorBoundary>
      )}

      {/* Stage 1: Loading Screen */}
      <AnimatePresence>
        {stage === 'loading' && (
          <motion.div
            key="loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-50 grid place-items-center bg-[#141416]"
          >
            <div className="flex flex-col items-center gap-6 px-6 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-full border border-cyan-400/40 bg-cyan-500/10 shadow-[0_0_40px_-8px_rgba(34,211,238,0.75)]">
                <img src="/icons/icon.svg" alt="" className="h-9 w-9" />
              </div>
              <div className="w-64">
                <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 transition-all duration-150"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between font-mono-tech text-[11px] tracking-[0.22em] text-slate-300">
                  <span>LOADING NEURAL ENGINE</span>
                  <span className="text-cyan-300">{loadProgress}%</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stage 2: Blueprint Unfold Pill */}
      <AnimatePresence>
        {stage === 'unfolding' && (
          <motion.div
            key="unfold-pill"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-8 inset-x-0 z-40 flex justify-center px-4"
          >
            <div className="glass-panel-strong flex items-center gap-4 rounded-full px-5 py-2.5 border border-cyan-400/35">
              <span className="font-mono-tech text-[11px] tracking-[0.18em] text-cyan-300">
                {unfoldProgress < 0.5 ? '01 · NEURAL BLUEPRINT' : '02 · SYNAPSE FOLD'}
              </span>
              <div className="h-[2px] w-20 sm:w-28 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${Math.round(unfoldProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setUnfoldProgress(1);
                  setStage('ready');
                }}
                className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium hover:bg-white/20"
              >
                Skip
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stage 3: Client-Impressing Editorial Scroll Chapters Overlay */}
      {stage === 'ready' && viewMode === '3d' && !freeOrbit && (
        <>
          <div className="pointer-events-none fixed inset-y-0 left-0 z-20 flex items-center px-5 sm:px-10 lg:px-14 max-w-[min(92vw,600px)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeChapter.id}
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -18, scale: 0.98 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto"
              >
                <div className={chapterIndex === 0 ? '' : 'glass-panel-strong rounded-3xl p-6 sm:p-7'}>
                  <div className="flex items-center gap-3 font-mono-tech text-[11px] tracking-[0.24em] text-sky-700 dark:text-cyan-300/90">
                    <span className="h-px w-8 bg-gradient-to-r from-cyan-400 to-purple-400" />
                    <span>
                      {activeChapter.num} / 06 · {activeChapter.tag}
                    </span>
                  </div>

                  <h1
                    className={`mt-3 font-editorial font-bold uppercase leading-[1.08] tracking-[0.06em] ${
                      isLight ? 'text-slate-900' : 'text-white'
                    } ${
                      chapterIndex === 0
                        ? 'text-[clamp(2.25rem,1.45rem+3.4vw,4.6rem)] drop-shadow-[0_6px_28px_rgba(34,211,238,0.28)]'
                        : 'text-[clamp(1.65rem,1.2rem+1.8vw,2.75rem)]'
                    }`}
                  >
                    {activeChapter.title}
                    <br />
                    <span className="text-gradient-neural">{activeChapter.italicLine}</span>
                  </h1>

                  <p className={`mt-4 text-sm sm:text-[15px] leading-relaxed max-w-md ${isLight ? 'text-slate-700' : 'text-slate-200/90'}`}>
                    {activeChapter.body}
                  </p>

                  {/* Impressive capability strip on hero */}
                  {chapterIndex === 0 && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {HERO_BADGES.map(({ icon: Icon, label, color }) => (
                        <span
                          key={label}
                          className="glass-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
                        >
                          <Icon className={`h-3.5 w-3.5 ${color}`} />
                          <span>{label}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {chapterIndex === 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            continueAsGuest();
                            navigate('/hub');
                          }}
                          className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_0_28px_-4px_rgba(34,211,238,0.85)] transition hover:scale-[1.03]"
                        >
                          <Sparkles className="h-4 w-4" />
                          {user ? 'Enter 3D Hub' : 'Launch Hub Free'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChapterIndex(1)}
                          className="glass-panel-strong inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-medium border border-cyan-400/40 transition hover:bg-cyan-500/20"
                        >
                          Explore tour <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFreeOrbit(true)}
                          className="glass-panel inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-medium transition hover:bg-white/10"
                        >
                          <Globe2 className="h-3.5 w-3.5 text-cyan-400" />
                          Free orbit
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          to={activeChapter.ctaTo ?? '/hub?guest=1'}
                          onClick={() => {
                            if (!user) continueAsGuest();
                          }}
                          className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:brightness-110"
                        >
                          {activeChapter.ctaLabel ?? 'Open Feature'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        {chapterIndex < CHAPTERS.length - 1 && (
                          <button
                            type="button"
                            onClick={() => setChapterIndex((p) => p + 1)}
                            className="glass-panel rounded-full px-4 py-2.5 text-xs font-medium hover:bg-white/10"
                          >
                            Next chapter
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <div className={`mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tech text-[10px] tracking-[0.2em] ${isLight ? 'text-slate-600' : 'text-slate-300/80'}`}>
                    <ShieldCheck className="h-3 w-3 text-cyan-500" />
                    {activeChapter.meta.map((m, i) => (
                      <React.Fragment key={m}>
                        <span>{m}</span>
                        {i < activeChapter.meta.length - 1 && <span className="opacity-40">·</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right Vertical Chapter Capsule Rail */}
          <aside
            aria-label="Scene chapters"
            className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 glass-panel rounded-full py-3 px-2 flex flex-col items-center gap-2"
          >
            {CHAPTERS.map((ch, idx) => {
              const active = idx === chapterIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChapterIndex(idx)}
                  aria-label={`Chapter ${ch.num}: ${ch.tag}`}
                  className={`flex items-center gap-1.5 rounded-full px-1.5 py-1 font-mono-tech text-[10px] transition ${
                    active ? 'text-cyan-400 font-semibold' : 'text-slate-400 hover:text-cyan-300'
                  }`}
                >
                  <span
                    className={`h-[1.5px] transition-all ${
                      active ? 'w-4 bg-cyan-400' : 'w-1.5 bg-slate-500'
                    }`}
                  />
                  <span>{ch.num}</span>
                </button>
              );
            })}
          </aside>

          {/* Bottom-left Scroll Cue */}
          <div className="fixed bottom-6 left-5 sm:left-10 lg:left-14 z-20 flex items-center gap-2.5 font-mono-tech text-[10px] tracking-[0.26em] text-slate-400">
            <span className="h-4 w-px bg-cyan-400/70" />
            <button
              type="button"
              onClick={() => setChapterIndex((p) => (p + 1) % CHAPTERS.length)}
              className="hover:text-cyan-400 transition"
            >
              {chapterIndex < CHAPTERS.length - 1 ? 'SCROLL / SWIPE TO EXPLORE' : 'BACK TO CHAPTER 01'}
            </button>
          </div>
        </>
      )}

      {/* Free Orbit Active Pill */}
      {freeOrbit && viewMode === '3d' && (
        <div className="fixed bottom-7 inset-x-0 z-30 flex justify-center px-4">
          <div className="glass-panel-strong flex items-center gap-3 rounded-full px-5 py-2.5 border border-cyan-400/45">
            <Globe2 className="h-4 w-4 text-cyan-400" />
            <span className="text-xs">
              Drag to orbit · Scroll to zoom · Click any 3D station
            </span>
            <button
              type="button"
              onClick={() => setFreeOrbit(false)}
              className="rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30"
            >
              Exit orbit
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
