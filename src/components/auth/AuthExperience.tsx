import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  Bell,
  CalendarCheck2,
  Camera,
  ChevronDown,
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
  SlidersHorizontal,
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

const INPUT_CLASS =
  'w-full rounded-xl border border-[var(--border-editorial)] bg-[#E8DCC4]/65 dark:bg-[#0C0C0C]/75 py-2.5 pl-10 pr-3.5 text-base md:text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] transition-colors focus:border-[#1F3D2B] dark:focus:border-[#8B5CF6] focus:bg-[#FAF6EE] dark:focus:bg-[#141414] focus:outline-none min-h-[44px]';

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
  const [showPrefs, setShowPrefs] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getInitialRememberedEmail().remember);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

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
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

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
    useStatusStore.getState().runPetGateNavigation(() => {
      if (!user || user.id === 'guest-local') {
        navigate('/login', { state: { from: to } });
        return;
      }
      skipAutoRedirectRef.current = true;
      navigate(to);
    });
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

    startOperation({
      key: 'auth-login',
      mode: 'fullscreen',
      category: 'auth',
      silent: true,
      title: 'Signing In',
      messages: ['Verifying credentials...'],
    });
    const res = await loginUser(values.email, values.password);
    finishOperation('auth-login');
    if (!res.ok) {
      const msg = res.error ?? 'Sign in failed.';
      setAuthError(
        msg.toLowerCase().includes('invalid login credentials')
          ? 'Incorrect email or password. If you forgot your password, click "Forgot password?" below (and open only the newest recovery email).'
          : msg
      );
      return;
    }
    useStatusStore.getState().runPetGateNavigation(() => {
      navigate(from, { replace: true });
    });
  };

  const handleRegisterSubmit = async (values: RegisterForm) => {
    setAuthError(null);
    setInfoMsg(null);
    let notificationsGranted = false;
    if (notifPref) {
      const perm = await requestBrowserNotificationPermission();
      notificationsGranted = perm === 'granted';
    }
    startOperation({
      key: 'auth-register',
      mode: 'fullscreen',
      category: 'auth',
      silent: true,
      title: 'Creating Account',
      messages: ['Setting up account...'],
    });
    const res = await registerUser({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      selectedLanguages: selectedLangs,
      dailyReminderTime: values.dailyReminderTime,
      notificationsEnabled: notificationsGranted,
    });
    finishOperation('auth-register');
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not create account.');
      return;
    }
    useStatusStore.getState().runPetGateNavigation(() => {
      navigate(from, { replace: true });
    });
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
    startOperation({
      key: 'auth-otp-send',
      mode: 'fullscreen',
      category: 'auth',
      silent: true,
      title: 'Sending Email OTP',
      messages: ['Sending verification code...'],
    });
    const res = await sendEmailOtp(clean, authMode === 'signup' ? otpName.trim() : undefined);
    finishOperation('auth-otp-send');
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
    startOperation({
      key: 'auth-otp-verify',
      mode: 'fullscreen',
      category: 'auth',
      silent: true,
      title: 'Verifying Code',
      messages: ['Signing you in...'],
    });
    const res = await verifyEmailOtp(
      otpEmail,
      otpCode,
      authMode === 'signup' ? otpName.trim() : undefined,
      authMode === 'signup' ? selectedLangs : undefined
    );
    finishOperation('auth-otp-verify');
    setOtpLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid or expired Email OTP code.');
      return;
    }
    useStatusStore.getState().runPetGateNavigation(() => {
      navigate(from, { replace: true });
    });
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
      silent: true,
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

  const renderFeedbackBanner = () => (
    <>
      {!isSupabaseConfigured && (
        <div className="mb-3 rounded-xl border border-amber-600/35 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
          <strong>Local Mode:</strong> Configure Supabase in <code>.env</code> for cloud sync, Google &amp; Email OTP.
        </div>
      )}
      {infoMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex items-start gap-2 rounded-xl border border-[#1F3D2B]/35 bg-[#1F3D2B]/10 px-3 py-2 text-xs text-[#1F3D2B] dark:text-[#E8DCC4]"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F3D2B] dark:text-[#62AD80]" />
          <span>{infoMsg}</span>
        </div>
      )}
      {authError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
          <span>{authError}</span>
        </div>
      )}
    </>
  );

  const renderSocialRow = (mode: 'login' | 'signup') => (
    <>
      <div className="my-4 flex items-center gap-3 text-[11px] text-[#7A7468] dark:text-[#968E80]">
        <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
        <span>Or</span>
        <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={googleLoading}
          onClick={handleGoogleAuth}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-editorial)] bg-[#FAF5EB]/85 dark:bg-[#1B1B1B]/90 px-3 text-xs font-medium text-[var(--fg-primary)] shadow-2xs transition hover:border-[#1F3D2B]/55 hover:bg-[#E8DCC4]/60 dark:hover:bg-[#242424] disabled:opacity-60 touch-manipulation"
        >
          {googleLoading ? (
            <UniversalStatusAnimation variant="button" messages={['...']} />
          ) : (
            <AuthGoogleIcon />
          )}
          <span>Google</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubMode((m) => (m === 'email' ? 'email-otp' : 'email'));
            setAuthError(null);
            setInfoMsg(null);
            setOtpSent(false);
          }}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium shadow-2xs transition touch-manipulation ${
            subMode === 'email-otp'
              ? 'border-[#1F3D2B] bg-[#1F3D2B]/14 text-[#1F3D2B] dark:border-[#8B5CF6] dark:bg-[#8B5CF6]/18 dark:text-[#E8DCC4]'
              : 'border-[var(--border-editorial)] bg-[#FAF5EB]/85 dark:bg-[#1B1B1B]/90 text-[var(--fg-primary)] hover:border-[#1F3D2B]/55 hover:bg-[#E8DCC4]/60 dark:hover:bg-[#242424]'
          }`}
        >
          {subMode === 'email-otp' ? (
            <>
              <Lock className="h-3.5 w-3.5" />
              <span>Password</span>
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5" />
              <span>Email OTP</span>
            </>
          )}
        </button>
      </div>

      <p className="mt-4 text-center text-xs text-[#6B655B] dark:text-[#A39A8B]">
        {mode === 'login' ? (
          <>
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className="font-semibold text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline"
            >
              Sign up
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
              Login
            </button>
          </>
        )}
      </p>
    </>
  );

  const renderOtpBlock = (mode: 'login' | 'signup') =>
    !otpSent ? (
      <form onSubmit={handleSendOtp} className="space-y-3.5">
        {mode === 'signup' && (
          <div>
            <label htmlFor={`otp-name-${mode}`} className="mb-1.5 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
              Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
              <input
                id={`otp-name-${mode}`}
                name="fullName"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                value={otpName}
                onChange={(e) => setOtpName(e.target.value)}
                placeholder="Aarav Nair"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor={`otp-email-${mode}`} className="mb-1.5 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
            <input
              id={`otp-email-${mode}`}
              name="email"
              type="email"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              required
              value={otpEmail}
              onChange={(e) => setOtpEmail(e.target.value)}
              placeholder="hello@example.com"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={otpLoading}
          className="zv-btn-primary h-11 w-full rounded-xl text-xs font-semibold uppercase tracking-[0.12em] shadow-sm disabled:opacity-60 flex items-center justify-center gap-2 touch-manipulation"
        >
          {otpLoading && <UniversalStatusAnimation variant="button" messages={['Sending...']} />}
          {otpLoading ? 'Sending OTP...' : 'Send Email OTP'}
        </button>
      </form>
    ) : (
      <form onSubmit={handleVerifyOtp} className="space-y-3.5">
        <div>
          <label htmlFor={`otp-code-${mode}`} className="mb-1.5 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
            Verification code sent to {otpEmail}
          </label>
          <input
            id={`otp-code-${mode}`}
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            enterKeyHint="done"
            maxLength={8}
            required
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="h-12 w-full rounded-xl border border-[var(--border-editorial)] bg-[#E8DCC4]/65 dark:bg-[#0C0C0C]/75 px-3.5 text-center font-mono-tech text-lg tracking-[0.35em] text-[var(--fg-primary)] focus:border-[#1F3D2B] dark:focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={otpLoading}
          className="zv-btn-primary h-11 w-full rounded-xl text-xs font-semibold uppercase tracking-[0.12em] shadow-sm disabled:opacity-60 flex items-center justify-center gap-2 touch-manipulation"
        >
          {otpLoading && <UniversalStatusAnimation variant="button" messages={['Verifying...']} />}
          {otpLoading ? 'Verifying...' : mode === 'login' ? 'Verify & Login' : 'Verify & Sign Up'}
        </button>
        <div className="flex items-center justify-between text-xs pt-0.5">
          <button
            type="button"
            disabled={otpLoading}
            onClick={() => void handleSendOtp()}
            className="font-medium text-[#1F3D2B] dark:text-[#8B5CF6] hover:underline disabled:opacity-50"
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
            className="text-[#6B655B] dark:text-[#A39A8B] hover:text-[#0C0C0C] dark:hover:text-white"
          >
            Change email
          </button>
        </div>
      </form>
    );

  const loginHidden = authMode !== 'login';
  const signupHidden = authMode !== 'signup';

  return (
    <div className="relative min-h-dvh w-full bg-transparent text-[var(--fg-primary)] overflow-x-clip flex flex-col">
      {/* Preserved Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-editorial)] bg-[var(--bg-base)]/72 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link
            to="/"
            state={{ showLanding: true }}
            onClick={(e) => {
              e.preventDefault();
              useStatusStore.getState().runPetGateNavigation(() => {
                navigate('/', { state: { showLanding: true } });
              });
            }}
            className="inline-flex items-center gap-2.5 min-h-[44px]"
          >
            <img src="/icons/icon.svg" alt="Zenvora logo" className="h-7 w-7 rounded-md" />
            <span className="font-display text-xs sm:text-sm font-semibold tracking-[0.14em] text-[var(--fg-primary)]">
              ZEN<span className="text-[#1F3D2B] dark:text-[#E8DCC4]">VORA</span>
            </span>
          </Link>

          <nav aria-label="Authentication navigation" className="hidden md:flex items-center gap-1.5">
            <Link
              to="/"
              state={{ showLanding: true }}
              onClick={(e) => {
                e.preventDefault();
                useStatusStore.getState().runPetGateNavigation(() => {
                  navigate('/', { state: { showLanding: true } });
                });
              }}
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
              {authMode === 'login' ? 'Sign up' : 'Login'}
            </button>
            <FullscreenMenu />
          </div>
        </div>
      </header>

      {/* ==================== CENTERED SPLIT-SCREEN AUTH CONTAINER ==================== */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-3.5 sm:px-6 lg:px-10 py-6 sm:py-10">
        <div
          data-auth-mode={authMode}
          className="relative w-full max-w-[940px] overflow-hidden rounded-[24px] md:rounded-[28px] border border-[var(--border-editorial)] bg-[#F3EBDC]/90 dark:bg-[#141414]/88 backdrop-blur-xl shadow-[0_28px_72px_-20px_rgba(12,12,12,0.28)]"
        >
          {/* SLIDING MOUNTAIN PANEL: Top Banner on Mobile, Horizontally Sliding Half Overlay on Desktop */}
          <div
            data-auth-slider="mountain"
            className={`zv-auth-slider relative h-44 sm:h-48 w-full md:absolute md:inset-y-0 md:left-0 md:z-20 md:h-auto md:w-1/2 md:p-2.5 ${
              authMode === 'login' ? 'md:translate-x-full' : 'md:translate-x-0'
            }`}
          >
            <div className="relative h-full w-full overflow-hidden md:rounded-[22px] bg-[#101C16] ring-1 ring-inset ring-[#E8DCC4]/20 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.5)]">
              <img
                src="/images/auth-mountains.jpg"
                alt=""
                aria-hidden="true"
                decoding="async"
                fetchPriority="high"
                className={`zv-auth-bg-pan absolute inset-0 h-full w-full object-cover object-center ${
                  authMode === 'login'
                    ? 'scale-[1.06] md:-translate-x-2'
                    : 'scale-[1.06] md:translate-x-2'
                }`}
              />
              {/* Botanical Forest + Obsidian Scrim matching Zenvora Palette */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-[#0E1812]/48 via-[#122219]/46 to-[#0C0C0C]/85"
              />

              {/* Login State Copy inside Mountain Panel ("Hello there" -> Sign Up) */}
              <div
                inert={authMode !== 'login'}
                aria-hidden={authMode !== 'login'}
                className={`zv-auth-overlay-copy absolute inset-0 flex flex-col items-center justify-center px-6 sm:px-9 text-center text-white ${
                  authMode === 'login'
                    ? 'opacity-100 translate-x-0 pointer-events-auto'
                    : 'opacity-0 translate-x-6 pointer-events-none'
                }`}
              >
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Hello there
                </h2>
                <p className="mt-2 max-w-[260px] text-xs sm:text-sm leading-relaxed text-white/85">
                  Begin your Zenvora journey across languages, daily planning, and private scans.
                </p>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="mt-5 inline-flex h-10 min-w-[136px] items-center justify-center rounded-full border border-white/65 bg-white/10 px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-xs transition hover:bg-white hover:text-[#0C0C0C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white touch-manipulation"
                >
                  Sign Up
                </button>
              </div>

              {/* Sign-Up State Copy inside Mountain Panel ("Welcome back" -> Login) */}
              <div
                inert={authMode !== 'signup'}
                aria-hidden={authMode !== 'signup'}
                className={`zv-auth-overlay-copy absolute inset-0 flex flex-col items-center justify-center px-6 sm:px-9 text-center text-white ${
                  authMode === 'signup'
                    ? 'opacity-100 translate-x-0 pointer-events-auto'
                    : 'opacity-0 -translate-x-6 pointer-events-none'
                }`}
              >
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Welcome back
                </h2>
                <p className="mt-2 max-w-[260px] text-xs sm:text-sm leading-relaxed text-white/85">
                  Sign in to review your learning streak, daily focus targets, and encrypted vault.
                </p>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mt-5 inline-flex h-10 min-w-[136px] items-center justify-center rounded-full border border-white/65 bg-white/10 px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-xs transition hover:bg-white hover:text-[#0C0C0C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white touch-manipulation"
                >
                  Login
                </button>
              </div>
            </div>
          </div>

          {/* TWO-COLUMN UNDERLAY FORMS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 md:min-h-[600px]">
            {/* ==================== LEFT PANEL: LOGIN ==================== */}
            <section
              aria-labelledby="auth-login-heading"
              inert={loginHidden && isDesktop}
              aria-hidden={loginHidden && isDesktop}
              className={`zv-auth-pane flex-col justify-center px-5 py-6 sm:px-9 sm:py-8 md:px-10 md:py-10 ${
                authMode === 'login'
                  ? 'flex zv-auth-mobile-slide opacity-100 translate-x-0 pointer-events-auto'
                  : 'hidden md:flex md:opacity-0 md:-translate-x-6 pointer-events-none'
              }`}
            >
              <div className="mx-auto w-full max-w-[340px]">
                <h1
                  id="auth-login-heading"
                  className="text-center font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#111111] dark:text-[#F4EFE6]"
                >
                  Login
                </h1>

                <div className="mt-5">{renderFeedbackBanner()}</div>

                {subMode === 'email-otp' ? (
                  renderOtpBlock('login')
                ) : (
                  <form
                    onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
                    className="space-y-4"
                    noValidate
                  >
                    <div>
                      <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="username"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          enterKeyHint="next"
                          required
                          placeholder="hello@example.com"
                          aria-invalid={Boolean(loginForm.formState.errors.email)}
                          {...loginForm.register('email')}
                          className={INPUT_CLASS}
                        />
                      </div>
                      {loginForm.formState.errors.email && (
                        <p className="mt-1 text-xs text-rose-500">{loginForm.formState.errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
                        <input
                          id="login-password"
                          type={showPwd ? 'text' : 'password'}
                          autoComplete="current-password"
                          enterKeyHint="done"
                          required
                          placeholder="••••••••"
                          aria-invalid={Boolean(loginForm.formState.errors.password)}
                          {...loginForm.register('password')}
                          className={`${INPUT_CLASS} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          aria-pressed={showPwd}
                          aria-label={showPwd ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#6B655B] hover:text-[#0C0C0C] dark:text-[#A39A8B] dark:hover:text-white"
                        >
                          {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {loginForm.formState.errors.password && (
                        <p className="mt-1 text-xs text-rose-500">{loginForm.formState.errors.password.message}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[#5B564C] dark:text-[#B5AC9D] hover:text-[#0C0C0C] dark:hover:text-white">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                        />
                        <span>Remember me</span>
                      </label>
                      <Link
                        to="/forgot-password"
                        onClick={(e) => {
                          e.preventDefault();
                          useStatusStore.getState().runPetGateNavigation(() => navigate('/forgot-password'));
                        }}
                        className="font-medium text-[#5B564C] dark:text-[#B5AC9D] hover:text-[#1F3D2B] dark:hover:text-white hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>

                    <button
                      type="submit"
                      disabled={loginForm.formState.isSubmitting}
                      className="zv-btn-primary h-11 w-full rounded-xl text-xs font-semibold uppercase tracking-[0.14em] shadow-sm disabled:opacity-60 flex items-center justify-center gap-2 touch-manipulation"
                    >
                      {loginForm.formState.isSubmitting && (
                        <UniversalStatusAnimation variant="button" messages={['Logging in...']} />
                      )}
                      {loginForm.formState.isSubmitting ? 'Logging in...' : 'Login'}
                    </button>
                  </form>
                )}

                {renderSocialRow('login')}
              </div>
            </section>

            {/* ==================== RIGHT PANEL: SIGN UP ==================== */}
            <section
              aria-labelledby="auth-signup-heading"
              inert={signupHidden && isDesktop}
              aria-hidden={signupHidden && isDesktop}
              className={`zv-auth-pane flex-col justify-center px-5 py-6 sm:px-9 sm:py-8 md:px-10 md:py-10 ${
                authMode === 'signup'
                  ? 'flex zv-auth-mobile-slide opacity-100 translate-x-0 pointer-events-auto'
                  : 'hidden md:flex md:opacity-0 md:translate-x-6 pointer-events-none'
              }`}
            >
              <div className="mx-auto w-full max-w-[350px]">
                <h1
                  id="auth-signup-heading"
                  className="text-center font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#111111] dark:text-[#F4EFE6]"
                >
                  Sign Up
                </h1>

                <div className="mt-4">{renderFeedbackBanner()}</div>

                {subMode === 'email-otp' ? (
                  renderOtpBlock('signup')
                ) : (
                  <form
                    onSubmit={registerForm.handleSubmit(handleRegisterSubmit)}
                    className="space-y-3"
                    noValidate
                  >
                    <div>
                      <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                        Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
                        <input
                          id="reg-name"
                          type="text"
                          autoComplete="name"
                          enterKeyHint="next"
                          required
                          placeholder="Aarav Nair"
                          aria-invalid={Boolean(registerForm.formState.errors.fullName)}
                          {...registerForm.register('fullName')}
                          className={INPUT_CLASS}
                        />
                      </div>
                      {registerForm.formState.errors.fullName && (
                        <p className="mt-1 text-xs text-rose-500">
                          {registerForm.formState.errors.fullName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
                        <input
                          id="reg-email"
                          type="email"
                          autoComplete="username"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          enterKeyHint="next"
                          required
                          placeholder="hello@example.com"
                          aria-invalid={Boolean(registerForm.formState.errors.email)}
                          {...registerForm.register('email')}
                          className={INPUT_CLASS}
                        />
                      </div>
                      {registerForm.formState.errors.email && (
                        <p className="mt-1 text-xs text-rose-500">
                          {registerForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7468]" />
                          <input
                            id="reg-password"
                            type={showPwd ? 'text' : 'password'}
                            autoComplete="new-password"
                            enterKeyHint="next"
                            required
                            placeholder="••••••••"
                            aria-invalid={Boolean(registerForm.formState.errors.password)}
                            {...registerForm.register('password')}
                            className={`${INPUT_CLASS} pr-9`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPwd((v) => !v)}
                            aria-pressed={showPwd}
                            aria-label={showPwd ? 'Hide password' : 'Show password'}
                            className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#6B655B] hover:text-[#0C0C0C] dark:text-[#A39A8B] dark:hover:text-white"
                          >
                            {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        {registerForm.formState.errors.password && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="reg-confirm" className="mb-1 block text-xs font-medium text-[#3F3D38] dark:text-[#C5BDB0]">
                          Confirm
                        </label>
                        <input
                          id="reg-confirm"
                          type={showPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          enterKeyHint="done"
                          required
                          placeholder="••••••••"
                          aria-invalid={Boolean(registerForm.formState.errors.confirmPassword)}
                          {...registerForm.register('confirmPassword')}
                          className="w-full rounded-xl border border-[var(--border-editorial)] bg-[#E8DCC4]/65 dark:bg-[#0C0C0C]/75 py-2.5 px-3.5 text-base md:text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] transition-colors focus:border-[#1F3D2B] dark:focus:border-[#8B5CF6] focus:bg-[#FAF6EE] dark:focus:bg-[#141414] focus:outline-none min-h-[44px]"
                        />
                        {registerForm.formState.errors.confirmPassword && (
                          <p className="mt-1 text-xs text-rose-500">
                            {registerForm.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Sleek Collapsible Languages & Reminder Drawer */}
                    <div className="rounded-xl border border-[var(--border-editorial)] bg-[#E8DCC4]/55 dark:bg-[#0C0C0C]/60">
                      <button
                        type="button"
                        aria-expanded={showPrefs}
                        onClick={() => setShowPrefs((v) => !v)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-medium text-[#4B473F] dark:text-[#B5AC9D] hover:text-[#0C0C0C] dark:hover:text-white"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#8B5CF6]" />
                          Languages ({selectedLangs.length}) &amp; {registerForm.watch('dailyReminderTime')} reminder
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${showPrefs ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {showPrefs && (
                        <div className="border-t border-black/10 dark:border-white/10 p-3 space-y-2.5">
                          <LanguagePicker selected={selectedLangs} onChange={setSelectedLangs} compact />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label htmlFor="reg-reminder" className="mb-1 block text-[11px] text-[#5B564C] dark:text-[#A39A8B]">
                                Reminder time
                              </label>
                              <div className="relative">
                                <Clock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A7468]" />
                                <input
                                  id="reg-reminder"
                                  type="time"
                                  {...registerForm.register('dailyReminderTime')}
                                  className="w-full rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#141414] py-1.5 pl-8 pr-2 text-xs text-[#0C0C0C] dark:text-[#F4EFE6] focus:border-[#1F3D2B] focus:outline-none"
                                />
                              </div>
                            </div>
                            <label className="mt-4 flex items-center gap-2 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#141414] px-2.5 py-1.5 cursor-pointer text-[11px] text-[#111111] dark:text-[#E8DCC4]">
                              <input
                                type="checkbox"
                                checked={notifPref}
                                onChange={(e) => setNotifPref(e.target.checked)}
                                className="h-3.5 w-3.5 accent-[#1F3D2B] dark:accent-[#8B5CF6]"
                              />
                              <Bell className="h-3.5 w-3.5 text-[#1F3D2B] dark:text-[#8B5CF6] shrink-0" />
                              <span>Alerts</span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={registerForm.formState.isSubmitting}
                      className="zv-btn-primary h-11 w-full rounded-xl text-xs font-semibold uppercase tracking-[0.14em] shadow-sm disabled:opacity-60 flex items-center justify-center gap-2 touch-manipulation"
                    >
                      {registerForm.formState.isSubmitting && (
                        <UniversalStatusAnimation variant="button" messages={['Creating...']} />
                      )}
                      {registerForm.formState.isSubmitting ? 'Creating account...' : 'Sign Up'}
                    </button>
                  </form>
                )}

                {renderSocialRow('signup')}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
