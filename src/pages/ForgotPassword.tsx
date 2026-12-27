import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { useStatusStore } from '@/stores/useStatusStore';

export const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const sendPasswordReset = useAppStore((s) => s.sendPasswordReset);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ type: 'idle' | 'ok' | 'err'; msg?: string }>({ type: 'idle' });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setStatus({ type: 'err', msg: 'Please enter a valid email address.' });
      return;
    }
    useStatusStore.getState().startOperation({
      key: 'forgot-password',
      mode: 'fullscreen',
      category: 'auth',
      title: 'Sending recovery link',
      silent: true,
      messages: ['Sending recovery email...'],
    });
    const res = await sendPasswordReset(email);
    useStatusStore.getState().finishOperation('forgot-password');
    setStatus(res.ok ? { type: 'ok', msg: res.message } : { type: 'err', msg: res.error });
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[var(--bg-base)] px-4">
      <div className="relative z-10 w-full max-w-md zv-surface rounded-2xl p-7 shadow-xl">
        <Link
          to="/login"
          onClick={(e) => {
            e.preventDefault();
            useStatusStore.getState().runPetGateNavigation(() => navigate('/login'));
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F3D2B] dark:text-[#E8DCC4] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <h1 className="mt-4 font-display text-2xl font-bold text-[var(--fg-primary)]">Reset password</h1>
        <p className="mt-1 text-xs text-[var(--fg-secondary)]">
          We will send a secure recovery link to your registered email address.
        </p>

        {status.type === 'ok' && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#1F3D2B]/35 bg-[#1F3D2B]/15 p-3 text-xs text-[#1F3D2B] dark:text-[#E8DCC4]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{status.msg}</span>
          </div>
        )}
        {status.type === 'err' && (
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/12 p-3 text-xs text-rose-700 dark:text-rose-200">
            {status.msg}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-secondary)]" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[var(--border-editorial)] bg-[var(--bg-base)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-placeholder)] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="zv-btn-primary w-full rounded-xl py-2.5 text-sm font-semibold"
          >
            Send Recovery Link
          </button>
        </form>
      </div>
    </div>
  );
};
