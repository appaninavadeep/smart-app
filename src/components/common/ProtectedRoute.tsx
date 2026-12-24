import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/stores/useAppStore';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const continueAsGuest = useAppStore((s) => s.continueAsGuest);
  const location = useLocation();

  const wantsGuest = new URLSearchParams(location.search).get('guest') === '1';
  const hasPendingOAuth =
    location.search.includes('code=') ||
    location.hash.includes('access_token=');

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
            Opening Instant Guest Hub...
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
            Initializing Neural Hub...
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
