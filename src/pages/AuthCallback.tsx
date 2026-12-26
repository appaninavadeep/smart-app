import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  OAUTH_NEXT_STORAGE_KEY,
  extractOAuthErrorFromUrl,
  sanitizePostAuthPath,
} from '@/services/supabase';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { SoapBubbleButton, SoapBubbleSurface } from '@/components/soap-bubble';

export const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const lastSyncError = useAppStore((s) => s.lastSyncError);
  const initAuth = useAppStore((s) => s.initAuth);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const reportNetworkFailure = useStatusStore((s) => s.reportNetworkFailure);
  const finishOperation = useStatusStore((s) => s.finishOperation);

  const [urlError] = useState<string | null>(() => extractOAuthErrorFromUrl());
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    finishOperation('google-auth');
  }, [finishOperation]);

  useEffect(() => {
    const resetRetry = () => setRetrying(false);
    window.addEventListener('pageshow', resetRetry);
    return () => window.removeEventListener('pageshow', resetRetry);
  }, []);

  useEffect(() => {
    if (!retrying) return;
    const timer = window.setTimeout(() => {
      setRetrying(false);
      setRetryError((prev) => prev || 'Navigation to Google took too long or was blocked. Please try again.');
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [retrying]);

  useEffect(() => {
    if (urlError) return;
    void initAuth();
  }, [initAuth, urlError]);

  useEffect(() => {
    if (urlError) return;
    if (!authInitialized || !user) return;

    let target = '/language';
    try {
      target = sanitizePostAuthPath(sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY));
      sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
    } catch {
      target = '/planner';
    }

    const timer = window.setTimeout(() => {
      navigate(target, { replace: true });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [authInitialized, user, urlError, navigate]);

  const displayedError =
    urlError ||
    retryError ||
    (authInitialized && !user
      ? lastSyncError || 'Google authentication did not finish or the session could not be verified. Please try again.'
      : null);

  const handleRetryGoogle = async () => {
    if (retrying) return;
    setRetryError(null);
    setRetrying(true);
    let nextPath = '/language';
    try {
      nextPath = sanitizePostAuthPath(sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY));
    } catch {
      nextPath = '/planner';
    }
    try {
      const res = await loginWithGoogle(nextPath);
      if (!res.ok) {
        if (res.error) reportNetworkFailure(res.error);
        setRetryError(res.error ?? 'Could not restart Google sign-in.');
        setRetrying(false);
      }
    } catch (err) {
      reportNetworkFailure(err);
      setRetryError(err instanceof Error ? err.message : 'Could not restart Google sign-in.');
      setRetrying(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#090d14] px-4 py-10">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-8 grayscale"
      />
      <div className="pointer-events-none fixed inset-0 bg-[#090d14]/75" />

      <SoapBubbleSurface radius={24} className="relative z-10 w-full max-w-md p-7 sm:p-9">
        <div className="relative z-10 text-center">
          <Link to="/" className="inline-flex items-center gap-2.5 justify-center">
            <img src="/icons/icon.svg" alt="Zenvora logo" className="h-8 w-8 rounded-md" />
            <span className="font-display text-lg font-bold tracking-[0.12em] text-white">
              ZEN<span className="text-cyan-400">VORA</span>
            </span>
          </Link>

          {displayedError ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-3 text-left text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <div>
                  <p className="font-semibold text-rose-100">Google sign-in could not complete</p>
                  <p className="mt-1 text-rose-200/90 leading-relaxed">{displayedError}</p>
                </div>
              </div>

              <SoapBubbleButton
                onClick={handleRetryGoogle}
                disabled={retrying}
                className="w-full h-11 text-xs font-semibold text-white"
              >
                <span className="inline-flex items-center justify-center gap-2">
                  {retrying ? (
                    <UniversalStatusAnimation variant="button" messages={['Connecting...']} />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  {retrying ? 'Connecting to Google...' : 'Retry Google Sign-In'}
                </span>
              </SoapBubbleButton>

              <Link
                to="/login"
                className="inline-flex items-center justify-center text-xs font-medium text-cyan-300 hover:underline"
              >
                Return to Login
              </Link>
            </div>
          ) : user ? (
            <div className="mt-6 flex flex-col items-center gap-3 py-4">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="text-sm font-semibold text-white">
                Signed in as {user.email || user.full_name}
              </p>
              <p className="text-xs text-slate-400">Opening your Zenvora workspace...</p>
            </div>
          ) : (
            <div className="mt-6">
              <UniversalStatusAnimation
                variant="inline"
                title="Completing Google Sign-In"
                messages={[
                  'Connecting to Google...',
                  'Verifying your account...',
                  'Establishing a secure connection...',
                  'Fetching your information...',
                  'Almost there...',
                ]}
              />
            </div>
          )}
        </div>
      </SoapBubbleSurface>
    </div>
  );
};
