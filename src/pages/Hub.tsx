import React, { Suspense, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  ArrowRight,
  CalendarCheck2,
  Camera,
  Flame,
  FolderLock,
  Globe2,
  RotateCcw,
} from 'lucide-react';
import * as THREE from 'three';
import { AppShell } from '@/components/navigation/AppShell';
import {
  LanguageStation,
  NeuralBrainBackdrop,
  NeuralParticles,
  NeuralPlatform,
  PlannerStation,
  VaultStation,
} from '@/components/3d/HubObjects';
import { SceneErrorBoundary } from '@/components/common/SceneErrorBoundary';
import { SoapBubbleSurface } from '@/components/soap-bubble';
import { useAppStore } from '@/stores/useAppStore';
import { computeStreak, todayKey } from '@/utils/planner';

type FocusTarget = 'home' | 'planner' | 'language' | 'vault';

const CAMERA_TARGETS: Record<FocusTarget, { pos: [number, number, number]; look: [number, number, number] }> = {
  home: { pos: [0, 1.3, 9.2], look: [0, 0.1, 0] },
  planner: { pos: [-3.4, 0.4, 3.6], look: [-3.4, 0, 0] },
  language: { pos: [0, 0.5, 3.8], look: [0, 0.25, 0.4] },
  vault: { pos: [3.4, 0.4, 3.6], look: [3.4, -0.1, 0] },
};

const HubCamera: React.FC<{ focus: FocusTarget }> = ({ focus }) => {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...CAMERA_TARGETS.home.pos));
  const targetLook = useRef(new THREE.Vector3(...CAMERA_TARGETS.home.look));
  const currentLook = useRef(new THREE.Vector3(...CAMERA_TARGETS.home.look));

  useFrame((_, delta) => {
    const cfg = CAMERA_TARGETS[focus];
    targetPos.current.set(...cfg.pos);
    targetLook.current.set(...cfg.look);
    const step = Math.min(1, delta * 3.8);
    camera.position.lerp(targetPos.current, step);
    currentLook.current.lerp(targetLook.current, step);
    camera.lookAt(currentLook.current);
  });

  return null;
};

export const Hub: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const viewMode = useAppStore((s) => s.viewMode);
  const goals = useAppStore((s) => s.goals);
  const dailyTasks = useAppStore((s) => s.dailyTasks);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const documents = useAppStore((s) => s.documents);

  const [focus, setFocus] = useState<FocusTarget>('home');
  const today = todayKey();
  const todayTasks = dailyTasks.filter((t) => t.task_date === today && t.target_amount > 0);
  const activeGoals = goals.filter((g) => g.status === 'active').length;
  const streak = computeStreak(dailyTasks, today);

  const zoomAndOpen = (target: FocusTarget, route: string) => {
    setFocus(target);
    window.setTimeout(() => navigate(route), 580);
  };

  const quickCards = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Link to="/planner" className="group block">
        <SoapBubbleSurface radius={18} interactive={0.3} className="p-4 h-full transition group-hover:-translate-y-0.5">
          <div className="relative z-10 flex items-center justify-between">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-cyan-300" />
          </div>
          <p className="relative z-10 mt-3 font-display text-sm font-semibold text-white">Smart Planner</p>
          <p className="relative z-10 mt-0.5 text-xs text-slate-400">
            {activeGoals} active goal{activeGoals === 1 ? '' : 's'} · {todayTasks.length} today
          </p>
        </SoapBubbleSurface>
      </Link>

      <Link to="/language" className="group block">
        <SoapBubbleSurface radius={18} interactive={0.3} className="p-4 h-full transition group-hover:-translate-y-0.5">
          <div className="relative z-10 flex items-center justify-between">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-purple-500/15 text-purple-300">
              <Globe2 className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-purple-300" />
          </div>
          <p className="relative z-10 mt-3 font-display text-sm font-semibold text-white">Language Matrix</p>
          <p className="relative z-10 mt-0.5 text-xs text-slate-400">
            {learnedWords.length} words learned · {user?.selected_languages.length ?? 4} langs
          </p>
        </SoapBubbleSurface>
      </Link>

      <Link to="/scanner" className="group block">
        <SoapBubbleSurface radius={18} interactive={0.3} className="p-4 h-full transition group-hover:-translate-y-0.5">
          <div className="relative z-10 flex items-center justify-between">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-500/15 text-blue-300">
              <Camera className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-300" />
          </div>
          <p className="relative z-10 mt-3 font-display text-sm font-semibold text-white">Camera Scanner</p>
          <p className="relative z-10 mt-0.5 text-xs text-slate-400">Scan &amp; export crisp A4 PDFs</p>
        </SoapBubbleSurface>
      </Link>

      <Link to="/vault" className="group block">
        <SoapBubbleSurface radius={18} interactive={0.3} className="p-4 h-full transition group-hover:-translate-y-0.5">
          <div className="relative z-10 flex items-center justify-between">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <FolderLock className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
          </div>
          <p className="relative z-10 mt-3 font-display text-sm font-semibold text-white">Document Vault</p>
          <p className="relative z-10 mt-0.5 text-xs text-slate-400">
            {documents.length} private file{documents.length === 1 ? '' : 's'} stored
          </p>
        </SoapBubbleSurface>
      </Link>
    </div>
  );

  const hub2DFallback = (
    <div className="relative min-h-dvh px-4 sm:px-6 pt-24 pb-28">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20 mix-blend-screen"
      />
      <div className="relative z-10 mx-auto max-w-6xl space-y-6">
        <div className="glass-panel-strong rounded-3xl p-6 sm:p-8">
          <p className="font-mono-tech text-xs tracking-[0.22em] text-cyan-300">2D COMMAND CENTER</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
            Welcome back, <span className="text-gradient-neural">{user?.full_name.split(' ')[0] ?? 'Explorer'}</span>
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            You have {todayTasks.length} active daily target(s) and a {streak}-day streak. Switch to 3D mode in the top bar anytime.
          </p>
        </div>
        {quickCards}
      </div>
    </div>
  );

  return (
    <AppShell fullBleed>
      {viewMode === '2d' ? (
        hub2DFallback
      ) : (
        <SceneErrorBoundary fallback={hub2DFallback}>
          <div className="relative h-dvh w-full overflow-hidden bg-[#020617]">
            <img
              src="/assets/neural-brain.jpg"
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-screen"
            />
            <Canvas
              camera={{ position: CAMERA_TARGETS.home.pos, fov: 46 }}
              dpr={[1, 1.75]}
              gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
            >
              <color attach="background" args={['#020617']} />
              <fog attach="fog" args={['#020617', 11, 26]} />
              <ambientLight intensity={0.48} />
              <pointLight position={[-6, 5, 6]} intensity={2.4} color="#22d3ee" />
              <pointLight position={[6, 4, 5]} intensity={2.2} color="#a855f7" />
              <pointLight position={[0, -3, 4]} intensity={1.1} color="#10b981" />

              <Suspense fallback={null}>
                <NeuralBrainBackdrop position={[0, 0.85, -4.6]} scale={[12.5, 7, 1]} opacity={0.62} />
                <NeuralParticles count={240} />
                <NeuralPlatform />

                <PlannerStation
                  position={[-3.4, 0, 0]}
                  label="Smart Planner"
                  subtitle="Click to zoom & open"
                  showLabelAlways
                  onClick={() => zoomAndOpen('planner', '/planner')}
                />
                <LanguageStation
                  position={[0, 0.28, 0.45]}
                  label="Language Matrix"
                  subtitle="EN · ಕನ್ನಡ · മലയാളം · हिन्दी"
                  showLabelAlways
                  onClick={() => zoomAndOpen('language', '/language')}
                />
                <VaultStation
                  position={[3.4, -0.05, 0]}
                  label="Document Vault"
                  subtitle="Scanner & Safe Storage"
                  showLabelAlways
                  onClick={() => zoomAndOpen('vault', '/vault')}
                />
              </Suspense>

              <HubCamera focus={focus} />
              {focus === 'home' && (
                <OrbitControls
                  enablePan={false}
                  enableDamping
                  dampingFactor={0.05}
                  minDistance={5.2}
                  maxDistance={13.5}
                  maxPolarAngle={Math.PI / 1.9}
                />
              )}
            </Canvas>

            {/* Top-left greeting HUD */}
            <div className="pointer-events-none fixed left-4 top-20 z-20 sm:left-6 max-w-sm">
              <div className="pointer-events-auto glass-panel rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-cyan-300 font-mono-tech">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  <span>{streak}-DAY STREAK</span>
                </div>
                <h1 className="mt-1 font-display text-lg font-bold text-white">
                  Welcome, {user?.full_name.split(' ')[0] ?? 'Explorer'}
                </h1>
                <p className="text-[11px] text-slate-300">
                  Click any floating 3D object to zoom in and open its workspace.
                </p>
                {focus !== 'home' && (
                  <button
                    type="button"
                    onClick={() => setFocus('home')}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-white/20"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset camera
                  </button>
                )}
              </div>
            </div>

            {/* Bottom floating dock */}
            <div className="fixed inset-x-0 bottom-20 md:bottom-6 z-20 mx-auto max-w-5xl px-4">
              {quickCards}
            </div>
          </div>
        </SceneErrorBoundary>
      )}
    </AppShell>
  );
};
