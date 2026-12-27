import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const startOperation = useStatusStore((s) => s.startOperation);
  const finishOperation = useStatusStore((s) => s.finishOperation);
  const location = useLocation();
  const [oauthWaitExpired, setOauthWaitExpired] = useState(false);

  const hasPendingOAuth =
    typeof window !== 'undefined' &&
    !oauthWaitExpired &&
    (window.location.search.includes('code=') ||
      window.location.hash.includes('access_token='));

  const isWaitingForAuth = !authInitialized || (!user && hasPendingOAuth);

  useEffect(() => {
    if (!hasPendingOAuth || user) return;
    const timer = window.setTimeout(() => setOauthWaitExpired(true), 4000);
    return () => window.clearTimeout(timer);
  }, [hasPendingOAuth, user]);

  useEffect(() => {
    if (!isWaitingForAuth) {
      finishOperation('auth-session');
      return;
    }
    startOperation({
      key: 'auth-session',
      mode: 'fullscreen',
      category: 'auth',
      silent: true,
      title: hasPendingOAuth ? 'Completing Sign-In' : 'Checking Session',
      messages: ['Almost there...'],
    });
    return () => {
      finishOperation('auth-session');
    };
  }, [isWaitingForAuth, hasPendingOAuth, startOperation, finishOperation]);

  if (isWaitingForAuth) {
    return <div className="min-h-dvh bg-transparent" />;
  }

  if (!user || user.id === 'guest-local') {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
