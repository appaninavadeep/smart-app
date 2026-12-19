import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';

export const ForgotPassword: React.FC = () => {
  const sendPasswordReset = useAppStore((s) => s.sendPasswordReset);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ type: 'idle' | 'ok' | 'err'; msg?: string }>({ type: 'idle' });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setStatus({ type: 'err', msg: 'Please enter a valid email address.' });
      return;
    }
    const res = await sendPasswordReset(email);
    setStatus(res.ok ? { type: 'ok', msg: res.message } : { type: 'err', msg: res.error });
  };

  return (
    <div className="relative min-h-dvh grid place-items-center bg-[#020617] px-4">
      <img
        src="/assets/neural-brain.jpg"
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-22 mix-blend-screen"
      />
      <div className="relative z-10 w-full max-w-md glass-panel-strong rounded-3xl p-7 neon-border-cyan">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <h1 className="mt-4 font-display text-2xl font-bold text-white">Reset password</h1>
        <p className="mt-1 text-xs text-slate-400">
          We will send a secure recovery link to your registered email address.
        </p>

        {status.type === 'ok' && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{status.msg}</span>
          </div>
        )}
        {status.type === 'err' && (
          <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/15 p-3 text-xs text-rose-200">
            {status.msg}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition"
          >
            Send Recovery Link
          </button>
        </form>
      </div>
    </div>
  );
};
