import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { isSupabaseConfigured } from '@/services/supabase';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const loginUser = useAppStore((s) => s.loginUser);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const continueAsGuest = useAppStore((s) => s.continueAsGuest);
  const sendPhoneOtp = useAppStore((s) => s.sendPhoneOtp);
  const verifyPhoneOtp = useAppStore((s) => s.verifyPhoneOtp);

  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [showPwd, setShowPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNum, setPhoneNum] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/hub';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setAuthError(null);
    setInfoMsg(null);
    const res = await loginUser(values.email, values.password);
    if (!res.ok) {
      const msg = res.error ?? 'Sign in failed.';
      setAuthError(
        msg.toLowerCase().includes('invalid login credentials')
          ? 'Incorrect email or password. If you forgot your password, click "Forgot password?" below (and open only the newest recovery email).'
          : msg
      );
      return;
    }
    navigate(from, { replace: true });
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setInfoMsg(null);
    const digits = phoneNum.replace(/\D/g, '');
    if (digits.length < 8) {
      setAuthError('Enter a valid phone number.');
      return;
    }
    setPhoneLoading(true);
    const res = await sendPhoneOtp(`${countryCode}${digits}`);
    setPhoneLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Failed to send OTP.');
      return;
    }
    setOtpSent(true);
    setInfoMsg(`OTP sent to ${countryCode}${digits}. Enter the 6-digit SMS code below.`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const digits = phoneNum.replace(/\D/g, '');
    setPhoneLoading(true);
    const res = await verifyPhoneOtp(`${countryCode}${digits}`, otpCode);
    setPhoneLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid or expired OTP.');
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

        <div className="mt-5 text-center">
          <h1 className="font-display text-2xl font-bold text-white">Welcome back</h1>
          <p className="mt-1 text-xs text-slate-400">Sign in with Email, Phone OTP, or Google</p>
        </div>

        {/* Google Account Sign-In */}
        <button
          type="button"
          onClick={async () => {
            setAuthError(null);
            const res = await loginWithGoogle();
            if (!res.ok) setAuthError(res.error ?? 'Google sign-in failed.');
          }}
          className="mt-5 w-full flex items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white/10 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
        >
          <GoogleIcon />
          Continue with Google
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        {/* Email / Phone Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/60 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setAuthError(null);
              setInfoMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'email' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Email
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('phone');
              setAuthError(null);
              setInfoMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'phone' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Phone className="h-3.5 w-3.5" /> Phone OTP
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-200">
            <strong>Local Mode Active:</strong> Configure Supabase in <code>.env</code> for cloud sync, Google &amp; Phone OTP.
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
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

        {mode === 'email' ? (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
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
              {isSubmitting ? 'Signing in...' : 'Sign In with Email'}
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Mobile number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-2.5 text-sm text-white"
                >
                  <option value="+91">+91 (IN)</option>
                  <option value="+1">+1 (US)</option>
                  <option value="+44">+44 (UK)</option>
                  <option value="+971">+971 (AE)</option>
                </select>
                <input
                  type="tel"
                  required
                  value={phoneNum}
                  onChange={(e) => setPhoneNum(e.target.value)}
                  placeholder="9876543210"
                  className="flex-1 min-w-0 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={phoneLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {phoneLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send SMS OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Enter 6-digit OTP
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-3 text-center font-mono-tech text-lg tracking-[0.35em] text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={phoneLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-slate-950 disabled:opacity-60"
            >
              {phoneLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify &amp; Sign In
            </button>
            <button
              type="button"
              onClick={() => setOtpSent(false)}
              className="w-full text-xs text-slate-400 hover:text-cyan-300"
            >
              Change phone number
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-400">
          New to Smart Life Hub?{' '}
          <Link to="/register" className="font-semibold text-cyan-400 hover:underline">
            Create an account
          </Link>
        </p>

        <button
          type="button"
          onClick={() => {
            continueAsGuest();
            navigate('/hub', { replace: true });
          }}
          className="mt-3 w-full rounded-xl border border-emerald-400/35 bg-emerald-500/10 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
        >
          Continue as Guest (No Login / Instant Access)
        </button>
      </div>
    </div>
  );
};
