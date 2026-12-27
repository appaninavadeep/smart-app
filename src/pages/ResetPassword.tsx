import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { supabase } from '@/services/supabase';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';

export const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const updatePassword = useAppStore((s) => s.updatePassword);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('error_description=')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      setError(
        decodeURIComponent(params.get('error_description') || 'This reset link is invalid or has expired.')
      );
      setHasSession(false);
      return;
    }

    if (!supabase) {
      setHasSession(false);
      setError('Supabase is not configured.');
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    useStatusStore.getState().startOperation({
      key: 'reset-password',
      mode: 'fullscreen',
      category: 'auth',
      title: 'Updating password',
      silent: true,
      messages: ['Updating password...'],
    });
    const res = await updatePassword(password);
    useStatusStore.getState().finishOperation('reset-password');
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not update password.');
      return;
    }
    setDone(true);
    window.setTimeout(
      () => useStatusStore.getState().runPetGateNavigation(() => navigate('/language', { replace: true })),
      1400
    );
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[var(--bg-base)] px-4 py-10">
      <div className="relative z-10 w-full max-w-md zv-surface rounded-2xl p-7 shadow-xl space-y-5">
        <div>
          <span className="font-mono-tech text-[11px] font-semibold tracking-[0.22em] text-[#1F3D2B] dark:text-[#62AD80]">
            ACCOUNT RECOVERY
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[var(--fg-primary)]">Set a new password</h1>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Choose a strong password for your Zenvora account.
          </p>
        </div>

        {done ? (
          <div className="flex items-start gap-2 rounded-xl border border-[#1F3D2B]/40 bg-[#1F3D2B]/15 p-3.5 text-xs text-[#1F3D2B] dark:text-[#E8DCC4]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Password updated! Opening your Language Matrix...</span>
          </div>
        ) : hasSession === false ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/12 p-3.5 text-xs text-rose-700 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {error || 'This password reset link is expired or already used. Please request a fresh one (only click the newest email!).'}
              </span>
            </div>
            <Link
              to="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                useStatusStore.getState().runPetGateNavigation(() => navigate('/forgot-password'));
              }}
              className="zv-btn-primary block w-full text-center rounded-xl py-2.5 text-xs font-semibold"
            >
              Request New Reset Link
            </Link>
            <Link
              to="/login"
              onClick={(e) => {
                e.preventDefault();
                useStatusStore.getState().runPetGateNavigation(() => navigate('/login'));
              }}
              className="block text-center text-xs text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-700 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">New password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-10 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">Confirm new password</label>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 px-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || hasSession === null}
              className="zv-btn-primary w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading && <UniversalStatusAnimation variant="button" messages={['Updating...']} />}
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
