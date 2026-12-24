import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  Bell,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { type LanguageCode } from '@/types';
import { LanguagePicker } from '@/components/common/LanguagePicker';
import { GoogleIcon } from '@/pages/Login';
import { requestBrowserNotificationPermission } from '@/utils/notifications';

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
    dailyReminderTime: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a reminder time'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const registerUser = useAppStore((s) => s.registerUser);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const continueAsGuest = useAppStore((s) => s.continueAsGuest);
  const sendEmailOtp = useAppStore((s) => s.sendEmailOtp);
  const verifyEmailOtp = useAppStore((s) => s.verifyEmailOtp);

  const [mode, setMode] = useState<'email' | 'email-otp'>('email');
  const [selectedLangs, setSelectedLangs] = useState<LanguageCode[]>([
    'en',
    'hi',
    'kn',
    'ml',
    'ta',
    'te',
  ]);
  const [notifPref, setNotifPref] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const resetGoogleLoading = () => setGoogleLoading(false);
    window.addEventListener('pageshow', resetGoogleLoading);
    return () => window.removeEventListener('pageshow', resetGoogleLoading);
  }, []);

  useEffect(() => {
    if (!googleLoading) return;
    const timer = window.setTimeout(() => {
      setGoogleLoading(false);
      setAuthError((prev) => prev || 'Navigation to Google took too long or was blocked. Please try again.');
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [googleLoading]);

  // Email OTP signup state
  const [otpName, setOtpName] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  useEffect(() => {
    if (authInitialized && user) {
      navigate('/planner', { replace: true });
    }
  }, [authInitialized, user, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { dailyReminderTime: '08:00' },
  });

  const onSubmit = async (values: RegisterForm) => {
    setAuthError(null);
    setInfoMsg(null);
    let notificationsGranted = false;
    if (notifPref) {
      const perm = await requestBrowserNotificationPermission();
      notificationsGranted = perm === 'granted';
    }
    const res = await registerUser({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      selectedLanguages: selectedLangs,
      dailyReminderTime: values.dailyReminderTime,
      notificationsEnabled: notificationsGranted,
    });
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not create account.');
      return;
    }
    navigate('/hub', { replace: true });
  };

  const handleEmailOtpSignup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAuthError(null);
    setInfoMsg(null);
    if (otpName.trim().length < 2) {
      setAuthError('Enter your full name.');
      return;
    }
    const clean = otpEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setAuthError('Enter a valid email address.');
      return;
    }
    setOtpLoading(true);
    const res = await sendEmailOtp(clean, otpName.trim());
    setOtpLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Failed to send Email OTP.');
      return;
    }
    setOtpSent(true);
    setInfoMsg(`Verification code sent to ${clean}. Check your inbox or Spam folder.`);
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setOtpLoading(true);
    const res = await verifyEmailOtp(otpEmail, otpCode, otpName.trim(), selectedLangs);
    setOtpLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid or expired Email OTP code.');
      return;
    }
    navigate('/planner', { replace: true });
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[#020617] px-4 py-8 overflow-hidden">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25 mix-blend-screen"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#020617]/82 via-[#020617]/70 to-[#140a2a]/85" />

      <div className="relative z-10 w-full max-w-2xl glass-panel-strong rounded-3xl p-6 sm:p-8 neon-border-purple">
        <Link to="/" className="flex items-center gap-2.5 justify-center">
          <img src="/icons/icon.svg" alt="" className="h-9 w-9 rounded-xl" />
          <span className="font-display text-lg font-bold tracking-wider text-white">
            SMART LIFE <span className="text-cyan-400">HUB</span>
          </span>
        </Link>

        <div className="mt-4 text-center">
          <h1 className="font-display text-2xl font-bold text-white">Create your account</h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign up with Google, Email OTP, or Email &amp; Password &amp; pick up to 6 Indian languages
          </p>
        </div>

        {/* Google Sign-Up */}
        <button
          type="button"
          disabled={googleLoading}
          onClick={async () => {
            if (googleLoading) return;
            setAuthError(null);
            setInfoMsg(null);
            setGoogleLoading(true);
            try {
              const res = await loginWithGoogle('/planner');
              if (!res.ok) {
                setAuthError(res.error ?? 'Google sign-up failed.');
                setGoogleLoading(false);
              }
            } catch (err) {
              setAuthError(err instanceof Error ? err.message : 'Google sign-up failed.');
              setGoogleLoading(false);
            }
          }}
          className="mt-5 w-full flex items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white/10 py-2.5 text-sm font-medium text-white transition hover:bg-white/15 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
          {googleLoading ? 'Connecting to Google...' : 'Sign up with Google'}
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/60 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setAuthError(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
              mode === 'email' ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40' : 'text-slate-400'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('email-otp');
              setAuthError(null);
              setInfoMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
              mode === 'email-otp' ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40' : 'text-slate-400'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" /> Email OTP
          </button>
        </div>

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
          <form key="reg-password-form" onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1">
                  Full name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-name"
                    type="text"
                    placeholder="Aarav Nair"
                    {...register('fullName')}
                    className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                {errors.fullName && <p className="mt-1 text-xs text-rose-400">{errors.fullName.message}</p>}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    {...register('email')}
                    className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-password"
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Min 6 chars"
                    {...register('password')}
                    className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-300 mb-1">
                  Confirm password
                </label>
                <input
                  id="reg-confirm"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="Repeat password"
                  {...register('confirmPassword')}
                  className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-400">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
              <span className="block text-xs font-semibold text-slate-200 mb-2">
                Preferred Indian Languages (max 6)
              </span>
              <LanguagePicker selected={selectedLangs} onChange={setSelectedLangs} compact />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-reminder" className="block text-xs font-medium text-slate-300 mb-1">
                  Daily reminder time
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-reminder"
                    type="time"
                    {...register('dailyReminderTime')}
                    className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <label className="w-full flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 cursor-pointer hover:bg-white/10 transition">
                  <input
                    type="checkbox"
                    checked={notifPref}
                    onChange={(e) => setNotifPref(e.target.checked)}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  <Bell className="h-4 w-4 text-cyan-300 shrink-0" />
                  <span className="text-xs text-slate-200">Enable daily reminders</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 py-3 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(168,85,247,0.85)] transition hover:brightness-110 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Creating workspace...' : 'Create Account & Launch 3D Hub'}
            </button>
          </form>
        ) : !otpSent ? (
          <form key="reg-otp-send-form" onSubmit={handleEmailOtpSignup} className="mt-5 space-y-4">
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-200">
              Passwordless signup via Supabase Email OTP. We&apos;ll send a verification code to your email.
            </div>
            <div>
              <label htmlFor="otp-reg-name" className="block text-xs font-medium text-slate-300 mb-1">
                Full name
              </label>
              <input
                id="otp-reg-name"
                type="text"
                required
                value={otpName}
                onChange={(e) => setOtpName(e.target.value)}
                placeholder="Aarav Nair"
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="otp-reg-email" className="block text-xs font-medium text-slate-300 mb-1">
                Email address
              </label>
              <input
                id="otp-reg-email"
                type="email"
                autoComplete="email"
                required
                value={otpEmail}
                onChange={(e) => setOtpEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
              <span className="block text-xs font-semibold text-slate-200 mb-2">
                Preferred Indian Languages (max 6)
              </span>
              <LanguagePicker selected={selectedLangs} onChange={setSelectedLangs} compact />
            </div>
            <button
              type="submit"
              disabled={otpLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {otpLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {otpLoading ? 'Sending Email OTP...' : 'Send Email OTP'}
            </button>
          </form>
        ) : (
          <form key="reg-otp-verify-form" onSubmit={handleVerifyEmailOtp} className="mt-5 space-y-4">
            <div>
              <label htmlFor="otp-reg-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                Enter verification code from email
              </label>
              <input
                id="otp-reg-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-3 text-center font-mono-tech text-lg tracking-[0.35em] text-white"
              />
            </div>
            <button
              type="submit"
              disabled={otpLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-slate-950 disabled:opacity-60"
            >
              {otpLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {otpLoading ? 'Verifying...' : 'Verify Email OTP & Continue'}
            </button>
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={otpLoading}
                onClick={() => void handleEmailOtpSignup()}
                className="text-cyan-300 hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode('');
                  setAuthError(null);
                  setInfoMsg(null);
                }}
                className="text-slate-400 hover:text-cyan-300"
              >
                Change email address
              </button>
            </div>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-cyan-400 hover:underline">
            Sign in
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
          Skip Login &amp; Open Instant Guest Mode
        </button>
      </div>
    </div>
  );
};
