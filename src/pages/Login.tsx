import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { isGoogleAuthEnabled, isSupabaseConfigured } from '@/services/supabase';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const loginUser = useAppStore((s) => s.loginUser);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const [showPwd, setShowPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from || '/hub';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setAuthError(null);
    const res = await loginUser(values.email, values.password);
    if (!res.ok) {
      setAuthError(res.error ?? 'Sign in failed.');
      return;
    }
    navigate(from, { replace: true });
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[#020617] px-4 py-10 overflow-hidden">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-28 mix-blend-screen"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#020617]/80 via-[#020617]/65 to-[#0b112e]/90" />

      <div className="relative z-10 w-full max-w-md glass-panel-strong rounded-3xl p-7 sm:p-9 neon-border-cyan">
        <Link to="/" className="flex items-center gap-2.5 justify-center">
          <img src="/icons/icon.svg" alt="" className="h-9 w-9 rounded-xl" />
          <span className="font-display text-lg font-bold tracking-wider text-white">
            SMART LIFE <span className="text-cyan-400">HUB</span>
          </span>
        </Link>

        <div className="mt-6 text-center">
          <h1 className="font-display text-2xl font-bold text-white">Welcome back</h1>
          <p className="mt-1 text-xs text-slate-400">Sign in to access your 3D workspace</p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-200">
            <strong>Local Mode Active:</strong> Configure <code>VITE_SUPABASE_URL</code> &amp;{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> for cloud sync. Accounts created here persist securely on this device using SHA-256 hashing.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register('email')}
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs text-cyan-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="login-password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(34,211,238,0.85)] transition hover:brightness-110 disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {isGoogleAuthEnabled && (
          <button
            type="button"
            onClick={async () => {
              const res = await loginWithGoogle();
              if (!res.ok) setAuthError(res.error ?? 'Google login failed.');
            }}
            className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
          >
            Continue with Google
          </button>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          New to Smart Life Hub?{' '}
          <Link to="/register" className="font-semibold text-cyan-400 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};
