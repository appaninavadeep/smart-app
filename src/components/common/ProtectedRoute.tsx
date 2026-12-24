import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/stores/useAppStore';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const continueAsGuest = useAppStore((s) => s.continueAsGuest);
  const location = useLocation();
  const [oauthWaitExpired, setOauthWaitExpired] = useState(false);

  const wantsGuest = new URLSearchParams(location.search).get('guest') === '1';
  const hasPendingOAuth =
    typeof window !== 'undefined' &&
    !oauthWaitExpired &&
    (window.location.search.includes('code=') ||
      window.location.hash.includes('access_token='));

  useEffect(() => {
    if (!hasPendingOAuth || user) return;
    const timer = window.setTimeout(() => setOauthWaitExpired(true), 4000);
    return () => window.clearTimeout(timer);
  }, [hasPendingOAuth, user]);

  useEffect(() => {
    if (wantsGuest && !user) {
      continueAsGuest();
    }
  }, [wantsGuest, user, continueAsGuest]);

  if (wantsGuest && !user) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--bg-base)] text-[var(--fg-primary)]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-2 border-cyan-400/20 border-t-cyan-400 animate-spin" />
          <p className="font-mono-tech text-xs tracking-[0.25em] text-cyan-300 uppercase">
            Opening Workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!authInitialized || (!user && hasPendingOAuth)) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--bg-base)] text-[var(--fg-primary)]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-2 border-cyan-400/20 border-t-cyan-400 animate-spin" />
          <p className="font-mono-tech text-xs tracking-[0.25em] text-cyan-300 uppercase">
            Signing you in...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
