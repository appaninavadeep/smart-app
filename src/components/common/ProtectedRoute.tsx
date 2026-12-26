import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/stores/useAppStore';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';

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
      <UniversalStatusAnimation
        variant="fullscreen"
        title="Opening Workspace"
        messages={[
          'Preparing your Zenvora workspace...',
          'Establishing a secure session...',
          'Almost there...',
        ]}
      />
    );
  }

  if (!authInitialized || (!user && hasPendingOAuth)) {
    return (
      <UniversalStatusAnimation
        variant="fullscreen"
        title={hasPendingOAuth ? 'Completing Google Sign-In' : 'Restoring Session'}
        messages={
          hasPendingOAuth
            ? [
                'Connecting to Google...',
                'Verifying your account...',
                'Establishing a secure connection...',
                'Completing authentication...',
              ]
            : ['Fetching your information...', 'Verifying your session...', 'Almost there...']
        }
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
