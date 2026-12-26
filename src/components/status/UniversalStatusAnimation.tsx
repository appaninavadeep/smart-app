import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RefreshCw, WifiOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { StatusMode } from '@/stores/useStatusStore';

const VIDEO_ASSET_SRC = '/media/status-bird.mp4';

// In-memory Blob cache so the pet plays at 0ms even while completely offline
let cachedVideoObjectUrl: string | null = null;
let videoPreloadPromise: Promise<string> | null = null;

export function preloadPetVideo(): Promise<string> {
  if (cachedVideoObjectUrl) return Promise.resolve(cachedVideoObjectUrl);
  if (videoPreloadPromise) return videoPreloadPromise;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(VIDEO_ASSET_SRC);
  }
  videoPreloadPromise = fetch(VIDEO_ASSET_SRC)
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => {
      if (blob) {
        cachedVideoObjectUrl = URL.createObjectURL(blob);
        return cachedVideoObjectUrl;
      }
      return VIDEO_ASSET_SRC;
    })
    .catch(() => VIDEO_ASSET_SRC);
  return videoPreloadPromise;
}

interface PetSpriteProps {
  className?: string;
  reducedMotion: boolean;
}

/**
 * Renders the Zenvora pet video via fast 2D Canvas chroma-keying so the pale
 * video backdrop becomes 100% transparent over the live ZENVORA website background,
 * mirrored horizontally so the frog rider & bird trot smoothly Left -> Right.
 */
export const TransparentPetSprite: React.FC<PetSpriteProps> = ({
  className = '',
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      setFallbackMode(true);
      return;
    }

    let disposed = false;
    let rafId = 0;
    const video = document.createElement('video');
    video.muted = true;
    video.loop = !reducedMotion;
    video.playsInline = true;
    video.preload = 'auto';

    const drawKeyedFrame = () => {
      if (disposed || video.readyState < 2) return;
      const vw = video.videoWidth || 450;
      const vh = video.videoHeight || 394;
      // Keep canvas crisp & light (~240px wide) for ultra-fast <1ms mobile chroma-key
      const targetW = Math.min(260, vw);
      const targetH = Math.max(1, Math.round((vh / vw) * targetW));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.clearRect(0, 0, targetW, targetH);
      // Mirror horizontally so the frog & turkey face RIGHT while moving Left -> Right
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, targetW, targetH);
      ctx.restore();

      try {
        const frame = ctx.getImageData(0, 0, targetW, targetH);
        const px = frame.data;
        // Sample background color dynamically from top-left pixel (4, 4)
        const sampleOffset = (4 * targetW + 4) * 4;
        const bgR = px[sampleOffset] ?? 252;
        const bgG = px[sampleOffset + 1] ?? 232;
        const bgB = px[sampleOffset + 2] ?? 250;

        // Only chroma-key when corner pixel actually represents the bright video background
        if (bgR > 195 && bgG > 180 && bgB > 195) {
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i];
            const g = px[i + 1];
            const b = px[i + 2];
            // Weighted color difference preserves pure white frog eyes/collar & warm belly feathers
            const diff =
              Math.abs(r - bgR) +
              Math.abs(g - bgG) * 1.45 +
              Math.abs(b - bgB) * 1.35;
            if (diff < 28) {
              px[i + 3] = 0;
            } else if (diff < 52) {
              px[i + 3] = Math.round(((diff - 28) / 24) * 255);
            }
          }
          ctx.putImageData(frame, 0, 0);
        }
      } catch {
        // Ignore readback failures
      }
    };

    const tick = () => {
      if (disposed) return;
      drawKeyedFrame();
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onReady = () => {
      if (disposed) return;
      drawKeyedFrame();
      if (!reducedMotion) {
        void video.play().catch(() => undefined);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tryStart = () => {
      if (disposed || video.readyState < 2) return;
      onReady();
    };

    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', tryStart);

    if (cachedVideoObjectUrl) {
      video.src = cachedVideoObjectUrl;
      video.load();
      tryStart();
    } else {
      void preloadPetVideo().then((src) => {
        if (disposed) return;
        video.src = src;
        video.load();
        tryStart();
      });
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', tryStart);
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [reducedMotion]);

  if (fallbackMode) {
    return (
      <video
        src={cachedVideoObjectUrl || VIDEO_ASSET_SRC}
        autoPlay={!reducedMotion}
        loop
        muted
        playsInline
        preload="auto"
        className={`object-contain pointer-events-none select-none ${className}`}
        style={{
          transform: 'scaleX(-1)',
          WebkitMaskImage:
            'radial-gradient(ellipse 68% 68% at 50% 50%, #000 54%, transparent 92%)',
          maskImage:
            'radial-gradient(ellipse 68% 68% at 50% 50%, #000 54%, transparent 92%)',
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`object-contain pointer-events-none select-none drop-shadow-[0_10px_22px_rgba(0,0,0,0.28)] ${className}`}
    />
  );
};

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
 * Zenvora Universal Animated Status Indicator reusing the cute bird/frog video asset.
 * Keeps the website background 100% visible behind the left-to-right animated pet.
 */
export const UniversalStatusAnimation: React.FC<UniversalStatusAnimationProps> = ({
  variant = 'inline',
  title,
  messages,
  cycleMs = 2000,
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
        className={`relative inline-flex h-4 w-4 shrink-0 overflow-hidden rounded-full ${className}`}
      >
        {prefersReduced ? (
          <span className="m-auto h-2 w-2 rounded-full bg-[#61dca3]" />
        ) : (
          <video
            src={cachedVideoObjectUrl || VIDEO_ASSET_SRC}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
        )}
      </span>
    );
  }

  const activeMessage = error || safeMessages[msgIndex % safeMessages.length];

  // Inline transparent left-to-right status strip
  if (variant === 'inline') {
    return (
      <motion.div
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        role="status"
        aria-live="polite"
        data-zv-status={variant}
        className={`flex flex-col gap-2 rounded-2xl border px-4 py-3 bg-transparent transition-colors ${
          error || isOffline
            ? 'border-amber-400/40 text-amber-800 dark:text-amber-100'
            : isRestored
            ? 'border-emerald-400/40 text-emerald-800 dark:text-emerald-100'
            : 'border-slate-900/12 dark:border-white/14 text-[var(--fg-primary)]'
        } ${className}`}
      >
        <div className="zv-pet-lane h-16 sm:h-20 flex items-center">
          <div className="zv-pet-runner zv-pet-runner-inline h-16 w-16 sm:h-20 sm:w-20">
            <TransparentPetSprite
              reducedMotion={prefersReduced}
              className="h-full w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            {title && (
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-tight">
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
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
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
        </div>
      </motion.div>
    );
  }

  // Fullscreen transparent presentation (keeps Zenvora website background clearly visible)
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={title || activeMessage}
      data-zv-status={variant}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReduced ? 0.14 : 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-[130] flex flex-col items-center justify-center px-3 sm:px-6 py-6 bg-transparent ${className}`}
    >
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="fixed right-4 top-4 sm:right-6 sm:top-6 z-20 grid h-9 w-9 place-items-center rounded-full border border-slate-900/15 dark:border-white/20 bg-white/75 dark:bg-[#070c14]/65 text-slate-700 dark:text-slate-200 transition hover:scale-105 touch-manipulation"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {/* Floating Left -> Right Pet Flight Track (2s loop) */}
      <div className="zv-pet-lane mx-auto max-w-4xl h-32 sm:h-40 md:h-44 flex items-center">
        <div className="zv-pet-runner zv-pet-runner-fullscreen h-32 w-32 sm:h-40 sm:w-40 md:h-44 md:w-44">
          <TransparentPetSprite
            reducedMotion={prefersReduced}
            className="h-full w-full"
          />
        </div>
      </div>

      {/* Lightweight Translucent Caption Strip */}
      <div className="mt-3 flex max-w-md flex-col items-center rounded-2xl border border-white/12 bg-[#070c14]/55 px-5 py-3 text-center shadow-lg">
        {(isOffline || isRestored || error) && (
          <div
            className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-wide ${
              isRestored
                ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : error && !isOffline
                ? 'border border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border border-amber-400/50 bg-amber-500/15 text-amber-200'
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
                ? 'Connection Restored'
                : isOffline
                ? 'No Internet Connection'
                : 'Reconnecting...'}
            </span>
          </div>
        )}

        {title && (
          <h2 className="font-display text-base sm:text-xl font-bold tracking-tight text-white">
            {title}
          </h2>
        )}

        <div className="mt-1 flex min-h-[2.2rem] items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={activeMessage}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="text-xs sm:text-sm font-medium text-slate-200 leading-relaxed"
            >
              {activeMessage}
            </motion.p>
          </AnimatePresence>
        </div>

        {(onRetry || onDismiss) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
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
                className="inline-flex min-h-[38px] items-center rounded-xl border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95 touch-manipulation"
              >
                {dismissLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
