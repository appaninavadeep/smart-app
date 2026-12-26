import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CalendarCheck2,
  Camera,
  Clock,
  Eye,
  EyeOff,
  FolderLock,
  Globe2,
  Home,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { FullscreenMenu } from '@/components/navigation/FullscreenMenu';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';
import { UniversalStatusAnimation } from '@/components/status/UniversalStatusAnimation';
import { extractOAuthErrorFromUrl, isSupabaseConfigured } from '@/services/supabase';
import { LanguagePicker } from '@/components/common/LanguagePicker';
import { requestBrowserNotificationPermission } from '@/utils/notifications';
import { type LanguageCode } from '@/types';
import { AuthPreviewPanel } from './AuthPreviewPanel';

const REMEMBER_EMAIL_KEY = 'slh-remembered-email';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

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

export const AuthGoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

function getInitialRememberedEmail(): { email: string; remember: boolean } {
  try {
    const saved = localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
    return { email: saved, remember: Boolean(saved) };
  } catch {
    return { email: '', remember: false };
  }
}

interface AuthExperienceProps {
  initialMode: 'login' | 'signup';
}

export const AuthExperience: React.FC<AuthExperienceProps> = ({ initialMode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppStore((s) => s.user);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const resolvedLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: light)').matches);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const loginUser = useAppStore((s) => s.loginUser);
  const registerUser = useAppStore((s) => s.registerUser);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const sendEmailOtp = useAppStore((s) => s.sendEmailOtp);
  const verifyEmailOtp = useAppStore((s) => s.verifyEmailOtp);

  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialMode);
  const [subMode, setSubMode] = useState<'email' | 'email-otp'>('email');
  const [showPwd, setShowPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getInitialRememberedEmail().remember);

  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const skipAutoRedirectRef = useRef(false);

  // Email OTP state (shared cleanly across Login and Sign Up)
  const [otpName, setOtpName] = useState('');
  const [otpEmail, setOtpEmail] = useState(() => getInitialRememberedEmail().email);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // Sign up language & notification preferences
  const [selectedLangs, setSelectedLangs] = useState<LanguageCode[]>([
    'en',
    'hi',
    'kn',
    'ml',
    'ta',
    'te',
  ]);
  const [notifPref, setNotifPref] = useState(true);

  const locState = location.state as { from?: string; allowAuthSwitch?: boolean } | null;
  const from = locState?.from || '/language';
  const allowAuthSwitch = Boolean(locState?.allowAuthSwitch);

  useEffect(() => {
    setAuthMode(initialMode);
    setAuthError(null);
    setInfoMsg(null);
    setOtpSent(false);
    setOtpCode('');
  }, [initialMode]);

  useEffect(() => {
    if (skipAutoRedirectRef.current || allowAuthSwitch) return;
    if (authInitialized && user) {
      navigate(from, { replace: true });
    }
  }, [authInitialized, user, from, navigate, allowAuthSwitch]);

  useEffect(() => {
    const errMsg = extractOAuthErrorFromUrl();
    if (errMsg) setAuthError(errMsg);
  }, []);

  useEffect(() => {
    const resetGoogleLoading = () => setGoogleLoading(false);
    window.addEventListener('pageshow', resetGoogleLoading);
    return () => window.removeEventListener('pageshow', resetGoogleLoading);
  }, []);

  const startOperation = useStatusStore((s) => s.startOperation);
  const finishOperation = useStatusStore((s) => s.finishOperation);
  const reportNetworkFailure = useStatusStore((s) => s.reportNetworkFailure);

  useEffect(() => {
    const resetRetry = () => {
      setGoogleLoading(false);
      finishOperation('google-auth');
    };
    window.addEventListener('pageshow', resetRetry);
    return () => {
      window.removeEventListener('pageshow', resetRetry);
      finishOperation('google-auth');
    };
  }, [finishOperation]);

  useEffect(() => {
    if (!googleLoading) return;
    const timer = window.setTimeout(() => {
      setGoogleLoading(false);
      finishOperation('google-auth');
      setAuthError((prev) => prev || 'Navigation to Google took too long or was blocked. Please try again.');
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [googleLoading, finishOperation]);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: getInitialRememberedEmail().email, password: '' },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { dailyReminderTime: '08:00' },
  });

  const switchMode = (next: 'login' | 'signup') => {
    if (next === authMode) return;
    setAuthMode(next);
    setAuthError(null);
    setInfoMsg(null);
    setOtpSent(false);
    setOtpCode('');
    navigate(next === 'login' ? '/login' : '/register', {
      state: location.state,
    });
  };

  const openModuleRoute = (to: string) => {
    if (!user || user.id === 'guest-local') {
      navigate('/login', { state: { from: to } });
      return;
    }
    skipAutoRedirectRef.current = true;
    navigate(to);
  };

  const handleLoginSubmit = async (values: LoginForm) => {
    setAuthError(null);
    setInfoMsg(null);
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, values.email.trim());
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }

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

  const handleRegisterSubmit = async (values: RegisterForm) => {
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
    navigate(from, { replace: true });
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAuthError(null);
    setInfoMsg(null);
    if (authMode === 'signup' && otpName.trim().length < 2) {
      setAuthError('Enter your full name.');
      return;
    }
    const clean = otpEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setAuthError('Enter a valid email address.');
      return;
    }
    setOtpLoading(true);
    const res = await sendEmailOtp(clean, authMode === 'signup' ? otpName.trim() : undefined);
    setOtpLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Failed to send Email OTP.');
      return;
    }
    setOtpSent(true);
    setInfoMsg(`Verification code sent to ${clean}. Check your inbox or Spam folder.`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setOtpLoading(true);
    const res = await verifyEmailOtp(
      otpEmail,
      otpCode,
      authMode === 'signup' ? otpName.trim() : undefined,
      authMode === 'signup' ? selectedLangs : undefined
    );
    setOtpLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid or expired Email OTP code.');
      return;
    }
    navigate(from, { replace: true });
  };

  const handleGoogleAuth = async () => {
    if (googleLoading) return;
    setAuthError(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    startOperation({
      key: 'google-auth',
      mode: 'fullscreen',
      category: 'auth',
      title: 'Google Authentication',
      messages: [
        'Connecting to Google...',
        'Verifying your account...',
        'Establishing a secure connection...',
        'Almost there...',
      ],
      onRetry: () => {
        setGoogleLoading(false);
        finishOperation('google-auth');
        void handleGoogleAuth();
      },
      onDismiss: () => {
        setGoogleLoading(false);
        finishOperation('google-auth');
      },
    });
    try {
      const res = await loginWithGoogle(from);
      if (!res.ok) {
        finishOperation('google-auth');
        if (res.error) reportNetworkFailure(res.error);
        setAuthError(res.error ?? 'Google authentication failed.');
        setGoogleLoading(false);
      }
    } catch (err) {
      finishOperation('google-auth');
      reportNetworkFailure(err);
      setAuthError(err instanceof Error ? err.message : 'Google authentication failed.');
      setGoogleLoading(false);
    }
  };

  // Live fields driving the interactive right-hand floating profile preview
  const liveFullName =
    authMode === 'signup'
      ? subMode === 'email-otp'
        ? otpName
        : registerForm.watch('fullName') ?? ''
      : '';
  const liveEmail =
    subMode === 'email-otp'
      ? otpEmail
      : authMode === 'login'
      ? loginForm.watch('email') ?? ''
      : registerForm.watch('email') ?? '';

  return (
    <div className="relative min-h-dvh w-full bg-[var(--bg-base)]/88 text-[var(--fg-primary)] overflow-x-clip flex flex-col">
      {/* Persistent Top Editorial Navigation Bar on Login / Sign Up */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-editorial)] bg-[var(--bg-base)]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link to="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
            <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-md" />
            <span className="font-display text-xs sm:text-sm font-semibold tracking-[0.14em] text-[var(--fg-primary)]">
              ZEN<span className="text-[#1F3D2B] dark:text-[#E8DCC4]">VORA</span>
            </span>
          </Link>

          <nav aria-label="Authentication navigation" className="hidden md:flex items-center gap-1.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--fg-secondary)] transition hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--fg-primary)]"
            >
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            {[
              { to: '/language', label: 'Languages', icon: Globe2 },
              { to: '/planner', label: 'Planner', icon: CalendarCheck2 },
              { to: '/scanner', label: 'Scanner', icon: Camera },
              { to: '/vault', label: 'Vault', icon: FolderLock },
            ].map(({ to, label, icon: Icon }) => (
              <button
                key={to}
                type="button"
                onClick={() => openModuleRoute(to)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--fg-secondary)] transition hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--fg-primary)]"
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(resolvedLight ? 'dark' : 'light')}
              aria-label={resolvedLight ? 'Switch to Obsidian Dark theme' : 'Switch to Sand Beige Light theme'}
              className="slh-mobile-target inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)] text-[var(--fg-secondary)] transition hover:border-[#1F3D2B] hover:text-[var(--fg-primary)] touch-manipulation"
            >
              {resolvedLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => switchMode(authMode === 'login' ? 'signup' : 'login')}
              className="slh-mobile-target inline-flex items-center rounded-lg border border-[var(--border-editorial)] bg-[var(--bg-card)] px-3 sm:px-3.5 py-2 text-xs font-semibold text-[var(--fg-primary)] transition hover:border-[#1F3D2B] hover:bg-[#1F3D2B] hover:text-[#F4EFE6] touch-manipulation"
            >
              {authMode === 'login' ? 'Sign up' : 'Log in'}
            </button>
            <FullscreenMenu />
          </div>
        </div>
      </header>

      <div className="relative z-10 my-auto w-full px-3.5 sm:px-6 lg:px-10 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-6 lg:gap-8 items-stretch">
        {/* ==================== LEFT SECTION: AUTHENTICATION PANEL ==================== */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center"
        >
          <div className="zv-surface w-full rounded-2xl p-5 sm:p-8 shadow-xl">
            <div>
              {/* Top Brand Row */}
              <div className="flex items-center justify-between gap-2">
                <Link to="/" className="inline-flex items-center gap-2.5 min-h-[36px]">
                  <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-md" />
                  <span className="font-display text-sm sm:text-base font-semibold tracking-[0.12em] text-[var(--fg-primary)]">
                    ZEN<span className="text-[#1F3D2B] dark:text-[#E8DCC4]">VORA</span>
                  </span>
                </Link>
                <Link
                  to="/"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Home
                </Link>
              </div>

              {/* Heading */}
              <div className="mt-5">
                <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[var(--fg-primary)]">
                  {authMode === 'login' ? 'Welcome back' : 'Create your account'}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[var(--fg-secondary)]">
                  {authMode === 'login'
                    ? 'Sign in with Email Password, Email OTP, or Google.'
                    : 'Set up your profile, Indian languages, and daily goals.'}
                </p>
              </div>

              {/* Primary Log in / Sign up Mode Tabs */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mt-5 grid grid-cols-2 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-1"
              >
                {(['login', 'signup'] as const).map((tabKey) => {
                  const active = authMode === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => switchMode(tabKey)}
                      className={`slh-mobile-target relative rounded-lg py-2 text-xs font-semibold transition-colors ${
                        active ? 'text-[#F4EFE6]' : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-tab-indicator"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#1F3D2B] shadow-[inset_0_-2px_0_#8B5CF6]"
                        />
                      )}
                      <span className="relative z-10">
                        {tabKey === 'login' ? 'Log in' : 'Sign up'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Google OAuth Button */}
              <button
                type="button"
                disabled={googleLoading}
                onClick={handleGoogleAuth}
                className="zv-btn-secondary mt-4 w-full h-11 rounded-xl text-xs font-semibold flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                {googleLoading ? (
                  <UniversalStatusAnimation variant="button" messages={['Connecting...']} />
                ) : (
                  <AuthGoogleIcon />
                )}
                <span>
                  {googleLoading
                    ? 'Connecting to Google...'
                    : authMode === 'login'
                    ? 'Continue with Google'
                    : 'Sign up with Google'}
                </span>
              </button>

              <div className="my-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-secondary)]">
                <div className="h-px flex-1 bg-[var(--border-editorial)]" />
                <span>or use email</span>
                <div className="h-px flex-1 bg-[var(--border-editorial)]" />
              </div>

              {/* Password vs Email OTP Sub-Mode Toggle */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSubMode('email');
                    setAuthError(null);
                    setInfoMsg(null);
                  }}
                  className={`slh-mobile-target flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    subMode === 'email'
                      ? 'bg-[var(--bg-card)] text-[var(--fg-primary)] border border-[var(--border-editorial)] shadow-xs'
                      : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" /> Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubMode('email-otp');
                    setAuthError(null);
                    setInfoMsg(null);
                  }}
                  className={`slh-mobile-target flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    subMode === 'email-otp'
                      ? 'bg-[var(--bg-card)] text-[var(--fg-primary)] border border-[var(--border-editorial)] shadow-xs'
                      : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" /> Email OTP
                </button>
              </div>

              {!isSupabaseConfigured && (
                <div className="mt-3.5 rounded-xl border border-amber-600/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
                  <strong>Local Mode Active:</strong> Configure Supabase in <code>.env</code> for cloud sync, Google &amp; Email OTP.
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#1F3D2B]/40 bg-[#1F3D2B]/15 px-3.5 py-2.5 text-xs text-[#1F3D2B] dark:text-[#E8DCC4]"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#1F3D2B] dark:text-[#62AD80]" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/45 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Animated Form Body */}
              <AnimatePresence mode="wait" initial={false}>
                {subMode === 'email-otp' ? (
                  !otpSent ? (
                    <motion.form
                      key={`otp-send-${authMode}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      onSubmit={handleSendOtp}
                      className="mt-4 space-y-3.5"
                    >
                      {authMode === 'signup' && (
                        <div>
                          <label htmlFor="otp-auth-name" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
                            Full name
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                            <input
                              id="otp-auth-name"
                              name="fullName"
                              type="text"
                              autoComplete="name"
                              required
                              value={otpName}
                              onChange={(e) => setOtpName(e.target.value)}
                              placeholder="Aarav Nair"
                              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label htmlFor="otp-auth-email" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
                          Email address
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                          <input
                            id="otp-auth-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            required
                            value={otpEmail}
                            onChange={(e) => setOtpEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                          />
                        </div>
                      </div>

                      {authMode === 'signup' && (
                        <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3">
                          <span className="block text-xs font-semibold text-[var(--fg-primary)] mb-2">
                            Preferred Indian Languages (max 6)
                          </span>
                          <LanguagePicker selected={selectedLangs} onChange={setSelectedLangs} compact />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={otpLoading}
                        className="zv-btn-primary slh-mobile-target w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-semibold disabled:opacity-60"
                      >
                        {otpLoading && <UniversalStatusAnimation variant="button" messages={['Sending...']} />}
                        {otpLoading ? 'Sending Email OTP...' : 'Send Email OTP'}
                      </button>
                    </motion.form>
                  ) : (
                    <motion.form
                      key={`otp-verify-${authMode}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      onSubmit={handleVerifyOtp}
                      className="mt-4 space-y-3.5"
                    >
                      <div>
                        <label htmlFor="otp-auth-code" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
                          Enter verification code sent to {otpEmail}
                        </label>
                        <input
                          id="otp-auth-code"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="123456"
                          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] px-3.5 py-3 text-center font-mono-tech text-lg tracking-[0.35em] text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={otpLoading}
                        className="zv-btn-primary slh-mobile-target w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-semibold disabled:opacity-60"
                      >
                        {otpLoading && <UniversalStatusAnimation variant="button" messages={['Verifying...']} />}
                        {otpLoading ? 'Verifying...' : authMode === 'login' ? 'Verify & Sign In' : 'Verify & Create Account'}
                      </button>
                      <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                        <button
                          type="button"
                          disabled={otpLoading}
                          onClick={() => void handleSendOtp()}
                          className="text-[#1F3D2B] dark:text-[#8B5CF6] font-medium hover:underline disabled:opacity-50"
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
                          className="text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                        >
                          Change email address
                        </button>
                      </div>
                    </motion.form>
                  )
                ) : authMode === 'login' ? (
                  <motion.form
                    key="password-login-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
                    className="mt-4 space-y-3.5"
                    noValidate
                  >
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="you@example.com"
                          aria-invalid={Boolean(loginForm.formState.errors.email)}
                          {...loginForm.register('email')}
                          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </div>
                      {loginForm.formState.errors.email && (
                        <p className="mt-1 text-xs text-rose-500">{loginForm.formState.errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="login-password" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1.5">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                        <input
                          id="login-password"
                          type={showPwd ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="••••••••"
                          aria-invalid={Boolean(loginForm.formState.errors.password)}
                          {...loginForm.register('password')}
                          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-11 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          aria-pressed={showPwd}
                          aria-label={showPwd ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-lg text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                        >
                          {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {loginForm.formState.errors.password && (
                        <p className="mt-1 text-xs text-rose-500">{loginForm.formState.errors.password.message}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                        />
                        <span>Remember me</span>
                      </label>
                      <Link to="/forgot-password" className="text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline font-medium">
                        Forgot password?
                      </Link>
                    </div>

                    <button
                      type="submit"
                      disabled={loginForm.formState.isSubmitting}
                      className="zv-btn-primary slh-mobile-target w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-semibold disabled:opacity-60"
                    >
                      {loginForm.formState.isSubmitting ? (
                        <UniversalStatusAnimation variant="button" messages={['Signing in...']} />
                      ) : (
                        <Sparkles className="h-4 w-4 text-[#E8DCC4]" />
                      )}
                      {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In with Email'}
                    </button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="password-signup-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    onSubmit={registerForm.handleSubmit(handleRegisterSubmit)}
                    className="mt-4 space-y-3.5"
                    noValidate
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-name" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">
                          Full name
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                          <input
                            id="reg-name"
                            type="text"
                            autoComplete="name"
                            placeholder="Aarav Nair"
                            aria-invalid={Boolean(registerForm.formState.errors.fullName)}
                            {...registerForm.register('fullName')}
                            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                          />
                        </div>
                        {registerForm.formState.errors.fullName && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.fullName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="reg-email" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">
                          Email address
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                          <input
                            id="reg-email"
                            type="email"
                            autoComplete="email"
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            placeholder="you@example.com"
                            aria-invalid={Boolean(registerForm.formState.errors.email)}
                            {...registerForm.register('email')}
                            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                          />
                        </div>
                        {registerForm.formState.errors.email && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.email.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-password" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                          <input
                            id="reg-password"
                            type={showPwd ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Min 6 chars"
                            aria-invalid={Boolean(registerForm.formState.errors.password)}
                            {...registerForm.register('password')}
                            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-10 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPwd((v) => !v)}
                            aria-pressed={showPwd}
                            aria-label={showPwd ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-lg text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                          >
                            {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {registerForm.formState.errors.password && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="reg-confirm" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">
                          Confirm password
                        </label>
                        <input
                          id="reg-confirm"
                          type={showPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          aria-invalid={Boolean(registerForm.formState.errors.confirmPassword)}
                          {...registerForm.register('confirmPassword')}
                          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 px-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
                        />
                        {registerForm.formState.errors.confirmPassword && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] p-3">
                      <span className="block text-xs font-semibold text-[var(--fg-primary)] mb-2">
                        Preferred Indian Languages (max 6)
                      </span>
                      <LanguagePicker selected={selectedLangs} onChange={setSelectedLangs} compact />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-reminder" className="block text-xs font-medium text-[var(--fg-secondary)] mb-1">
                          Daily reminder time
                        </label>
                        <div className="relative">
                          <Clock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
                          <input
                            id="reg-reminder"
                            type="time"
                            {...registerForm.register('dailyReminderTime')}
                            className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3 text-sm text-[var(--fg-primary)] focus:border-[#8B5CF6] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-end">
                        <label className="w-full flex items-center gap-2.5 rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-subcard)] px-3.5 py-2.5 cursor-pointer hover:border-[#1F3D2B] transition">
                          <input
                            type="checkbox"
                            checked={notifPref}
                            onChange={(e) => setNotifPref(e.target.checked)}
                            className="h-4 w-4 accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                          />
                          <Bell className="h-4 w-4 text-[#1F3D2B] dark:text-[#8B5CF6] shrink-0" />
                          <span className="text-xs text-[var(--fg-primary)]">Daily reminders</span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={registerForm.formState.isSubmitting}
                      className="zv-btn-primary slh-mobile-target w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-semibold disabled:opacity-60"
                    >
                      {registerForm.formState.isSubmitting && (
                        <UniversalStatusAnimation variant="button" messages={['Creating...']} />
                      )}
                      {registerForm.formState.isSubmitting ? 'Creating workspace...' : 'Create Account'}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Mode Switch Link */}
              <p className="mt-5 text-center text-xs text-[var(--fg-secondary)]">
                {authMode === 'login' ? (
                  <>
                    New to Zenvora?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline"
                    >
                      Log in
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </motion.div>

        {/* ==================== RIGHT SECTION: INTERACTIVE FLOATING PREVIEW ==================== */}
        <AuthPreviewPanel
          mode={authMode}
          subMode={subMode}
          fullName={liveFullName}
          email={liveEmail}
          selectedLangCount={selectedLangs.length}
        />
        </div>
      </div>
    </div>
  );
};
