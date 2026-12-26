import React, { useMemo } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  CalendarCheck2,
  Camera,
  CheckCircle2,
  FolderLock,
  Globe2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface AuthPreviewPanelProps {
  mode: 'login' | 'signup';
  subMode: 'email' | 'email-otp';
  fullName: string;
  email: string;
  selectedLangCount: number;
}

function deriveInitials(fullName: string, email: string): string {
  const cleanName = fullName.trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanEmail = email.trim();
  if (cleanEmail) {
    return cleanEmail.slice(0, 2).toUpperCase();
  }
  return 'SL';
}

function deriveHandle(fullName: string, email: string): string {
  const emailUser = email.trim().split('@')[0];
  if (emailUser) {
    return `@${emailUser.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'explorer'}`;
  }
  const nameSlug = fullName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
  return `@${nameSlug || 'smartlife.member'}`;
}

export const AuthPreviewPanel: React.FC<AuthPreviewPanelProps> = ({
  mode,
  subMode,
  fullName,
  email,
  selectedLangCount,
}) => {
  const prefersReduced = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 120, damping: 20 });
  const smoothY = useSpring(rawY, { stiffness: 120, damping: 20 });

  const cardShiftX = useTransform(smoothX, [-1, 1], [-8, 8]);
  const cardShiftY = useTransform(smoothY, [-1, 1], [-6, 6]);
  const badgeShiftX = useTransform(smoothX, [-1, 1], [14, -14]);
  const badgeShiftY = useTransform(smoothY, [-1, 1], [10, -10]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawX.set(Math.max(-1, Math.min(1, nx)));
    rawY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const initials = useMemo(() => deriveInitials(fullName, email), [fullName, email]);
  const displayName =
    fullName.trim() ||
    (email.trim() ? email.trim().split('@')[0] : mode === 'signup' ? 'New Explorer' : 'Smart Explorer');
  const displayHandle = useMemo(() => deriveHandle(fullName, email), [fullName, email]);

  const floatAnim = (delay: number, yAmp = 7) =>
    prefersReduced
      ? undefined
      : {
          y: [-yAmp, yAmp, -yAmp],
          transition: {
            duration: 5.5 + delay,
            repeat: Infinity,
            ease: 'easeInOut' as const,
            delay,
          },
        };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
      className="relative hidden md:flex flex-col items-center justify-center min-h-[520px] lg:min-h-[620px] rounded-3xl border border-[rgba(83,93,125,0.32)] bg-[#0b1428]/78 p-6 lg:p-10 overflow-hidden select-none shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
    >
      {/* Subtle website-matched ambient radial glows (Emerald + Cyan + Navy — no pink/purple) */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-35"
        style={{ background: 'radial-gradient(circle, rgba(97,220,163,0.38), transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full blur-3xl opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.35), transparent 70%)' }}
      />
      <div className="topo-dot-grid opacity-25" />

      {/* Top Status Row */}
      <div className="relative z-20 mb-6 flex w-full items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#61dca3]/35 bg-[#0f1b31]/90 px-3 py-1 text-[11px] font-semibold text-[#e6ebf2]">
          <span className="h-2 w-2 rounded-full bg-[#61dca3] animate-pulse" />
          Live preview
        </span>
        <span className="rounded-full border border-[rgba(83,93,125,0.38)] bg-[#0f1b31]/90 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#b3b8d4]">
          {subMode === 'email-otp'
            ? 'Passwordless OTP'
            : mode === 'signup'
            ? 'New Workspace'
            : 'Supabase Sync'}
        </span>
      </div>

      {/* Interactive Stage: Floating Peripheral Cards + Central Profile Card */}
      <div className="relative z-10 flex w-full max-w-lg flex-1 items-center justify-center py-6">
        {/* Top-Left Floating Card — Language Matrix */}
        <motion.div
          style={prefersReduced ? undefined : { x: badgeShiftX, y: badgeShiftY }}
          animate={floatAnim(0.2, 6)}
          whileHover={prefersReduced ? undefined : { y: -4, scale: 1.03 }}
          className="hidden lg:flex absolute -left-2 top-3 z-20 w-48 flex-col gap-1.5 rounded-2xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/95 p-3.5 shadow-xl transition-colors hover:border-[#61dca3]/55"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#61dca3]">
              <Globe2 className="h-3.5 w-3.5" /> Language Matrix
            </span>
          </div>
          <p className="text-xs font-semibold text-white">తెలుగు · हिन्दी · ಕನ್ನಡ</p>
          <p className="text-[10px] text-[#b3b8d4]">20+ languages &amp; HD voice</p>
        </motion.div>

        {/* Top-Right Floating Card — Adaptive Planner */}
        <motion.div
          style={prefersReduced ? undefined : { x: badgeShiftX, y: badgeShiftY }}
          animate={floatAnim(1.1, 7)}
          whileHover={prefersReduced ? undefined : { y: -4, scale: 1.03 }}
          className="hidden lg:flex absolute -right-2 top-6 z-20 w-48 flex-col gap-1.5 rounded-2xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/95 p-3.5 shadow-xl transition-colors hover:border-cyan-400/55"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarCheck2 className="h-3.5 w-3.5" /> Smart Planner
            </span>
            <span>85%</span>
          </div>
          <p className="text-xs font-semibold text-white">Daily Focus Goal</p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[85%] rounded-full bg-gradient-to-r from-[#61dca3] to-cyan-400" />
          </div>
        </motion.div>

        {/* Central Floating Profile Card */}
        <motion.div
          style={prefersReduced ? undefined : { x: cardShiftX, y: cardShiftY }}
          animate={floatAnim(0.6, 5)}
          whileHover={prefersReduced ? undefined : { scale: 1.015 }}
          transition={{ duration: 0.25 }}
          className="relative z-10 w-full max-w-[330px] rounded-3xl border border-[rgba(122,162,212,0.35)] bg-gradient-to-b from-[#132340]/95 to-[#0b1428]/98 p-6 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.8)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#61dca3]/15 border border-[#61dca3]/35 px-2.5 py-0.5 text-[10px] font-semibold text-[#61dca3]">
              <Sparkles className="h-3 w-3" />
              {mode === 'signup' ? 'Profile Draft' : 'Member Card'}
            </span>
            <span className="text-[10px] font-mono-tech text-[#b3b8d4]">v2.0 Cloud</span>
          </div>

          {/* Live Avatar + Name + Handle */}
          <div className="mt-5 flex items-center gap-3.5">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#61dca3] to-[#22d3ee] text-lg font-display font-bold text-[#070c14] shadow-[0_8px_24px_-6px_rgba(97,220,163,0.6)]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-base font-bold text-white">
                  {displayName}
                </p>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#61dca3]" />
              </div>
              <p className="truncate font-mono-tech text-xs text-cyan-300/90">
                {displayHandle}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#b3b8d4]">
                {email.trim() || 'your.email@smartlife.app'}
              </p>
            </div>
          </div>

          {/* 3 Live Workspace Metrics */}
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-[rgba(83,93,125,0.3)] bg-[#070c14]/55 p-3 text-center">
            <div>
              <p className="font-display text-base font-bold text-white">
                {selectedLangCount}/6
              </p>
              <p className="text-[10px] uppercase tracking-wider text-[#b3b8d4]">Langs</p>
            </div>
            <div className="border-x border-[rgba(83,93,125,0.28)]">
              <p className="font-display text-base font-bold text-[#61dca3]">4</p>
              <p className="text-[10px] uppercase tracking-wider text-[#b3b8d4]">Modules</p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-cyan-300">∞</p>
              <p className="text-[10px] uppercase tracking-wider text-[#b3b8d4]">Levels</p>
            </div>
          </div>

          {/* Live Status Bar */}
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[rgba(83,93,125,0.25)] bg-white/[0.03] px-3 py-2 text-[11px] text-[#b3b8d4]">
            <span className="inline-flex items-center gap-1.5 text-white font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-[#61dca3]" />
              {mode === 'signup' ? 'Builds live as you type' : 'Session synced via Supabase'}
            </span>
          </div>
        </motion.div>

        {/* Bottom-Left Floating Card — Camera Scanner */}
        <motion.div
          style={prefersReduced ? undefined : { x: badgeShiftX, y: badgeShiftY }}
          animate={floatAnim(1.7, 6)}
          whileHover={prefersReduced ? undefined : { y: -4, scale: 1.03 }}
          className="hidden lg:flex absolute -left-2 bottom-4 z-20 w-44 items-center gap-2.5 rounded-2xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/95 p-3 shadow-xl transition-colors hover:border-[#61dca3]/55"
        >
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan-500/15 text-cyan-300">
            <Camera className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">Camera Studio</p>
            <p className="truncate text-[10px] text-[#b3b8d4]">Crisp A4 PDF Export</p>
          </div>
        </motion.div>

        {/* Bottom-Right Floating Card — Document Vault */}
        <motion.div
          style={prefersReduced ? undefined : { x: badgeShiftX, y: badgeShiftY }}
          animate={floatAnim(2.2, 6)}
          whileHover={prefersReduced ? undefined : { y: -4, scale: 1.03 }}
          className="hidden lg:flex absolute -right-2 bottom-3 z-20 w-44 items-center gap-2.5 rounded-2xl border border-[rgba(83,93,125,0.4)] bg-[#0f1b31]/95 p-3 shadow-xl transition-colors hover:border-cyan-400/55"
        >
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#61dca3]/15 text-[#61dca3]">
            <FolderLock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">Document Vault</p>
            <p className="truncate text-[10px] text-[#b3b8d4]">Private Cloud Folders</p>
          </div>
        </motion.div>
      </div>

      {/* Bottom Tagline */}
      <p className="relative z-20 mt-4 text-center text-xs text-[#b3b8d4] max-w-sm">
        Organise daily goals, learn 20+ languages with HD voices, scan A4 PDFs, and store private files in one workspace.
      </p>
    </div>
  );
};
