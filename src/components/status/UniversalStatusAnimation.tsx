import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RefreshCw, WifiOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { StatusMode } from '@/stores/useStatusStore';

const VIDEO_ASSET_SRC = '/media/status-bird.mp4';

interface UniversalStatusAnimationProps {
  variant?: StatusMode;
  title?: string;
  messages: string[];
  cycleMs?: number;
  error?: string | null;
  isOffline?: boolean;
  isRestored?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

/**
 * Zenvora Universal Animated Status Indicator reusing the cute bird/leaf video asset.
 * Adapts across `fullscreen`, `inline`, and `button` modes while preserving Zenvora's
 * light/dark theme tokens and `prefers-reduced-motion` accessibility.
 */
export const UniversalStatusAnimation: React.FC<UniversalStatusAnimationProps> = ({
  variant = 'inline',
  title,
  messages,
  cycleMs = 2100,
  error = null,
  isOffline = false,
  isRestored = false,
  onRetry,
  retryLabel = 'Try Again',
  onDismiss,
  dismissLabel = 'Dismiss',
  className = '',
}) => {
  const prefersReduced = Boolean(useReducedMotion());
  const [msgIndex, setMsgIndex] = useState(0);
  const [videoReady, setVideoReady] = useState(false);

  const safeMessages = messages.length > 0 ? messages : ['Please wait...'];
  const messagesKey = safeMessages.join('|');

  useEffect(() => {
    setMsgIndex(0);
    if (safeMessages.length <= 1 || error || isRestored) return;
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % safeMessages.length);
    }, cycleMs);
    return () => window.clearInterval(id);
  }, [messagesKey, safeMessages.length, cycleMs, error, isRestored]);

  // Compact mini-badge inside buttons (zero button size distortion)
  if (variant === 'button') {
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex h-4 w-4 shrink-0 overflow-hidden rounded-full border border-white/25 bg-[#0b1428] ${className}`}
      >
        {prefersReduced ? (
          <span className="m-auto h-2 w-2 rounded-full bg-[#61dca3]" />
        ) : (
          <video
            src={VIDEO_ASSET_SRC}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
          />
        )}
      </span>
    );
  }

  const activeMessage = error || safeMessages[msgIndex % safeMessages.length];

  // Inline compact card (saving, translation, OCR, uploads, callback card)
  if (variant === 'inline') {
    return (
      <motion.div
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        role="status"
        aria-live="polite"
        className={`flex flex-col sm:flex-row items-center gap-3.5 rounded-2xl border px-4 py-3 backdrop-blur-md transition-colors ${
          error || isOffline
            ? 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-100'
            : isRestored
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
            : 'border-slate-900/10 dark:border-white/15 bg-white/80 dark:bg-[#0f1b31]/85 text-[var(--fg-primary)]'
        } ${className}`}
      >
        <div className="relative h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-[#0b1428] shadow-md">
          <video
            src={VIDEO_ASSET_SRC}
            autoPlay={!prefersReduced}
            loop
            muted
            playsInline
            preload="auto"
            onLoadedData={() => setVideoReady(true)}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-85'
            }`}
          />
          {!prefersReduced && (
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15" />
          )}
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          {title && (
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold tracking-tight">
              {isOffline && <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
              {isRestored && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
              {error && !isOffline && <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />}
              <span className="truncate">{title}</span>
            </div>
          )}

          <div className="mt-0.5 min-h-[1.25rem] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.p
                key={activeMessage}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="text-xs font-medium opacity-85 leading-snug"
              >
                {activeMessage}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-cyan-200 transition hover:bg-cyan-500/25 active:scale-95 touch-manipulation"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{retryLabel}</span>
          </button>
        )}
      </motion.div>
    );
  }

  // Fullscreen presentation (Initial Workspace Load, Google OAuth, Section Transitions, Network Failure)
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={title || activeMessage}
      data-zv-status={variant}
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReduced ? 0.14 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-[130] flex items-center justify-center px-4 py-6 bg-[#070c14]/82 backdrop-blur-md ${className}`}
    >
      <motion.div
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: prefersReduced ? 0.14 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex w-full max-w-sm sm:max-w-md flex-col items-center rounded-3xl border border-white/15 bg-[#0f1b31]/94 px-6 py-7 sm:px-8 sm:py-8 text-center shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)]"
      >
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={dismissLabel}
            className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full border border-white/12 bg-white/5 text-slate-300 transition hover:bg-white/12 hover:text-white touch-manipulation"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Cute Animated Bird + Leaves Visual Frame */}
        <div className="relative h-40 w-40 sm:h-48 sm:w-48 md:h-52 md:w-52 overflow-hidden rounded-3xl border border-white/15 bg-[#080f1e] shadow-[0_14px_38px_-10px_rgba(6,162,246,0.35)]">
          <video
            src={VIDEO_ASSET_SRC}
            autoPlay={!prefersReduced}
            loop
            muted
            playsInline
            preload="auto"
            onLoadedData={() => setVideoReady(true)}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-90'
            }`}
          />
          <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/10" />
        </div>

        {/* Status Badge */}
        {(isOffline || isRestored || error) && (
          <div
            className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide ${
              isRestored
                ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : error && !isOffline
                ? 'border border-rose-400/40 bg-rose-500/15 text-rose-200'
                : 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {isRestored ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : isOffline ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            <span>
              {isRestored
                ? 'Online Again'
                : isOffline
                ? 'No Internet Connection'
                : 'Connection Issue'}
            </span>
          </div>
        )}

        {title && (
          <h2 className="mt-4 font-display text-base sm:text-lg font-bold tracking-tight text-white">
            {title}
          </h2>
        )}

        {/* Smoothly Animated Status Text */}
        <div className="mt-2 flex min-h-[2.75rem] items-center justify-center px-2">
          <AnimatePresence mode="wait">
            <motion.p
              key={activeMessage}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -7 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="text-xs sm:text-sm font-medium text-slate-300 leading-relaxed"
            >
              {activeMessage}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Actions */}
        {(onRetry || onDismiss) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#61dca3] to-[#22d3ee] px-5 py-2 text-xs font-bold text-[#070c14] shadow-lg transition hover:brightness-110 active:scale-95 touch-manipulation"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{retryLabel}</span>
              </button>
            )}
            {onDismiss && !onRetry && (
              <button
                type="button"
                onClick={onDismiss}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/12 active:scale-95 touch-manipulation"
              >
                {dismissLabel}
              </button>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
