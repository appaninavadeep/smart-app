import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LandingPage } from '@/pages/LandingPage';
import { Login } from '@/pages/Login';
import { AuthCallback } from '@/pages/AuthCallback';
import { Register } from '@/pages/Register';
import { ForgotPassword } from '@/pages/ForgotPassword';
import { ResetPassword } from '@/pages/ResetPassword';
import { Onboarding } from '@/pages/Onboarding';
import { Hub } from '@/pages/Hub';
import { Planner } from '@/pages/Planner';
import { Language } from '@/pages/Language';
import { Scanner } from '@/pages/Scanner';
import { Vault } from '@/pages/Vault';
import { Profile } from '@/pages/Profile';
import { Settings } from '@/pages/Settings';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { PwaInstallPrompt } from '@/components/common/PwaInstallPrompt';
import { TopographicBackground } from '@/components/common/TopographicBackground';
import { BubbleThemeProvider } from '@/components/common/BubbleThemeProvider';
import { useAppStore } from '@/stores/useAppStore';
import { registerServiceWorker } from '@/utils/notifications';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1 },
  },
});

const RouteBackground: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname === '/') return null;
  return <TopographicBackground />;
};

const AnimatedRoutes: React.FC = () => {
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
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="min-h-dvh"
      >
        <Routes location={location}>
          <Route path="/" element={<LandingPage />} />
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
      </motion.div>
    </AnimatePresence>
  );
};

export function App() {
  const initAuth = useAppStore((s) => s.initAuth);

  useEffect(() => {
    void initAuth();
    void registerServiceWorker();
  }, [initAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BubbleThemeProvider>
          <BrowserRouter>
            <RouteBackground />
            <div className="relative z-10 min-h-dvh">
              <AnimatedRoutes />
              <PwaInstallPrompt />
            </div>
          </BrowserRouter>
        </BubbleThemeProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

export default App;
