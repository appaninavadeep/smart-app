import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LandingPage } from '@/pages/LandingPage';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { PwaInstallPrompt } from '@/components/common/PwaInstallPrompt';
import { BrandIntroSplash } from '@/components/common/BrandIntroSplash';
import { TopographicBackground } from '@/components/common/TopographicBackground';
import { BubbleThemeProvider } from '@/components/common/BubbleThemeProvider';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { GlobalStatusHost } from '@/components/status/GlobalStatusHost';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { registerServiceWorker } from '@/utils/notifications';

const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })));
const AuthCallback = lazy(() => import('@/pages/AuthCallback').then((m) => ({ default: m.AuthCallback })));
const Register = lazy(() => import('@/pages/Register').then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('@/pages/ResetPassword').then((m) => ({ default: m.ResetPassword })));
const Onboarding = lazy(() => import('@/pages/Onboarding').then((m) => ({ default: m.Onboarding })));
const Planner = lazy(() => import('@/pages/Planner').then((m) => ({ default: m.Planner })));
const Language = lazy(() => import('@/pages/Language').then((m) => ({ default: m.Language })));
const Scanner = lazy(() => import('@/pages/Scanner').then((m) => ({ default: m.Scanner })));
const Vault = lazy(() => import('@/pages/Vault').then((m) => ({ default: m.Vault })));
const Profile = lazy(() => import('@/pages/Profile').then((m) => ({ default: m.Profile })));
const Settings = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.Settings })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1 },
  },
});

const WORKSPACE_SECTIONS = new Set([
  '/language',
  '/planner',
  '/scanner',
  '/vault',
  '/profile',
  '/settings',
]);

const NonBlockingPetFlightWatcher: React.FC<{ introVisible: boolean }> = ({ introVisible }) => {
  const { pathname } = useLocation();
  const prevPathRef = useRef<string | null>(null);
  const triggerNavPetFlight = useStatusStore((s) => s.triggerNavPetFlight);

  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    if (!prev || prev === pathname || introVisible) return;

    const base = (p: string) => `/${p.split('/').filter(Boolean)[0] ?? ''}`;
    const prevBase = base(prev);
    const nextBase = base(pathname);

    if (
      pathname.startsWith('/auth/') ||
      pathname === '/login' ||
      pathname === '/register' ||
      pathname === '/reset-password'
    ) {
      return;
    }

    const fromLandingToSection = prevBase === '/' && nextBase !== '/';
    const fromLanguageToOther =
      prevBase === '/language' && nextBase !== '/language';
    const betweenWorkspaceSections =
      WORKSPACE_SECTIONS.has(prevBase) &&
      WORKSPACE_SECTIONS.has(nextBase) &&
      prevBase !== nextBase;
    const openingSettings = nextBase === '/settings' && prevBase !== '/settings';

    if (
      fromLandingToSection ||
      fromLanguageToOther ||
      betweenWorkspaceSections ||
      openingSettings
    ) {
      triggerNavPetFlight();
    }
  }, [pathname, introVisible, triggerNavPetFlight]);

  return null;
};

const RouteLoader: React.FC = () => {
  const hasFullscreenOp = useStatusStore((s) =>
    Object.values(s.operations).some((op) => op.mode === 'fullscreen')
  );
  // Prevent brief flicker during fast (<220ms) internal route chunk loads
  const [delayedShow, setDelayedShow] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDelayedShow(true), 220);
    return () => window.clearTimeout(id);
  }, []);

  if (hasFullscreenOp || !delayedShow) return null;
  return (
    <UniversalStatusAnimation
      variant="fullscreen"
      title="Loading Workspace"
      messages={['Preparing your Zenvora section...', 'Almost ready...']}
    />
  );
};

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-dvh place-items-center bg-[#070c14] px-4 text-white">
          <div className="max-w-md rounded-3xl border border-white/15 bg-[#0f1b31] p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#61dca3] px-5 py-2.5 text-xs font-bold text-[#070c14]"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const RouteBackground: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname === '/') return null;
  return <TopographicBackground />;
};

// Play brand intro once per fresh page load / refresh / PWA icon launch, never on internal route switches
let introPlayedThisBoot = false;

function shouldShowBrandIntroOnBoot(): boolean {
  if (introPlayedThisBoot || typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (path.startsWith('/auth/') || path === '/reset-password' || path === '/login' || path === '/register') {
    return false;
  }
  const isStandalonePwa =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return path === '/' || path === '/hub' || isStandalonePwa;
}

const AnimatedRoutes: React.FC<{ introReady: boolean }> = ({ introReady }) => {
  const location = useLocation();
  const routeKey =
    location.pathname === '/login' || location.pathname === '/register'
      ? '/auth'
      : location.pathname;

  useEffect(() => {
    if (routeKey !== '/auth') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [location.pathname, routeKey]);

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0.78, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-dvh"
    >
      <Suspense fallback={<RouteLoader />}>
        <Routes location={location}>
          <Route path="/" element={<LandingPage introReady={introReady} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <Onboarding />
              </ProtectedRoute>
            }
          />
          <Route path="/hub" element={<Navigate to="/planner" replace />} />
          <Route
            path="/planner"
            element={
              <ProtectedRoute>
                <Planner />
              </ProtectedRoute>
            }
          />
          <Route
            path="/language"
            element={
              <ProtectedRoute>
                <Language />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scanner"
            element={
              <ProtectedRoute>
                <Scanner />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vault"
            element={
              <ProtectedRoute>
                <Vault />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </motion.div>
  );
};

export function App() {
  const initAuth = useAppStore((s) => s.initAuth);
  const [showIntro, setShowIntro] = useState<boolean>(() => shouldShowBrandIntroOnBoot());

  const handleIntroComplete = useCallback(() => {
    introPlayedThisBoot = true;
    setShowIntro(false);
  }, []);

  useEffect(() => {
    void initAuth();
    void registerServiceWorker();
  }, [initAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BubbleThemeProvider>
          <BrowserRouter>
            <BrandIntroSplash visible={showIntro} onComplete={handleIntroComplete} />
            <NonBlockingPetFlightWatcher introVisible={showIntro} />
            <GlobalStatusHost suppressFullscreen={showIntro} />
            <RouteBackground />
            <div className="relative z-10 min-h-dvh">
              <AppErrorBoundary>
                <AnimatedRoutes introReady={!showIntro} />
              </AppErrorBoundary>
              <PwaInstallPrompt />
            </div>
          </BrowserRouter>
        </BubbleThemeProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

export default App;
