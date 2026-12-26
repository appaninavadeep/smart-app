import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RefreshCw, WifiOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { StatusMode } from '@/stores/useStatusStore';

const VIDEO_ASSET_SRC = '/media/status-bird.mp4';

interface PetSpriteProps {
  className?: string;
  reducedMotion: boolean;
}

/**
 * Renders the Zenvora pet video with real-time WebGL chroma-keying so the pale
 * video backdrop becomes transparent and the live ZENVORA website background shows
 * cleanly through, while flipping orientation so the pet runs Left -> Right.
 */
const TransparentPetSprite: React.FC<PetSpriteProps> = ({
  className = '',
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
      powerPreference: 'low-power',
    });

    if (!gl) {
      setFallbackMode(true);
      return;
    }

    const vsSource = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
        // Flip X so pet faces RIGHT while moving left -> right
        v_uv = vec2(1.0 - (a_pos.x * 0.5 + 0.5), 1.0 - (a_pos.y * 0.5 + 0.5));
      }
    `;

    // Sample video background (pale blush/lavender ~ vec3(0.99, 0.91, 0.98)) and key it smoothly to alpha = 0
    // while keeping warm belly feathers (lower blue channel) & saturated greens/browns opaque.
    const fsSource = `
      precision mediump float;
      varying vec2 v_uv;
      uniform sampler2D u_tex;
      void main() {
        vec4 c = texture2D(u_tex, v_uv);
        // Distance from pale cool-pink video background; weight blue higher so warm cream feathers stay opaque
        vec3 diff = (c.rgb - vec3(0.985, 0.912, 0.980)) * vec3(1.0, 1.15, 1.65);
        float d = length(diff);
        float isPaleNeutral = smoothstep(0.82, 0.92, min(c.r, c.b)) * (1.0 - smoothstep(0.08, 0.22, abs(c.r - c.b)));
        float chromaAlpha = smoothstep(0.055, 0.145, d);
        float alpha = mix(1.0, chromaAlpha, isPaleNeutral);
        // Clean soft perimeter vignette to prevent any edge seams
        vec2 edge = abs(v_uv - 0.5) * 2.0;
        alpha *= 1.0 - smoothstep(0.86, 1.0, max(edge.x, edge.y));
        gl_FragColor = vec4(c.rgb * alpha, alpha);
      }
    `;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      setFallbackMode(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallbackMode(true);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const locPos = gl.getAttribLocation(prog, 'a_pos');
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const video = document.createElement('video');
    video.src = VIDEO_ASSET_SRC;
    video.muted = true;
    video.loop = !reducedMotion;
    video.playsInline = true;
    video.preload = 'auto';

    let disposed = false;
    let rafId = 0;

    const drawFrame = () => {
      if (disposed || video.readyState < 2) return;
      const vw = video.videoWidth || 320;
      const vh = video.videoHeight || 320;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(locPos);
      gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = () => {
      if (disposed) return;
      drawFrame();
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onReady = () => {
      if (disposed) return;
      if (reducedMotion) {
        drawFrame();
      } else {
        void video.play().catch(() => undefined);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    video.addEventListener('loadeddata', onReady);
    if (video.readyState >= 2) onReady();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      video.removeEventListener('loadeddata', onReady);
      video.pause();
      video.removeAttribute('src');
      video.load();
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [reducedMotion]);

  if (fallbackMode) {
    return (
      <video
        src={VIDEO_ASSET_SRC}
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
      className={`object-contain pointer-events-none select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.28)] ${className}`}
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
            src={VIDEO_ASSET_SRC}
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

  // Inline compact floating status (background remains transparent/integrated)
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
        {/* Left -> Right transparent pet lane */}
        <div className="zv-pet-lane h-14 sm:h-16 flex items-center">
          <div className="zv-pet-runner zv-pet-runner-inline h-14 w-14 sm:h-16 sm:w-16">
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
      transition={{ duration: prefersReduced ? 0.14 : 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-[130] flex flex-col items-center justify-center px-3 sm:px-6 py-6 bg-transparent ${className}`}
    >
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="fixed right-4 top-4 sm:right-6 sm:top-6 z-20 grid h-9 w-9 place-items-center rounded-full border border-slate-900/15 dark:border-white/20 bg-white/70 dark:bg-[#070c14]/55 text-slate-700 dark:text-slate-200 transition hover:scale-105 touch-manipulation"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {/* Floating Left -> Right Pet Flight Track over transparent website background */}
      <div className="zv-pet-lane mx-auto max-w-4xl h-28 sm:h-36 md:h-40 flex items-center">
        <div className="zv-pet-runner zv-pet-runner-fullscreen h-28 w-28 sm:h-36 sm:w-36 md:h-40 md:w-40">
          <TransparentPetSprite
            reducedMotion={prefersReduced}
            className="h-full w-full"
          />
        </div>
      </div>

      {/* Lightweight Transparent Caption & Actions (keeps >90% of viewport completely clear) */}
      <div className="mt-3 flex max-w-md flex-col items-center rounded-2xl border border-white/12 bg-[#070c14]/52 px-5 py-3 text-center shadow-lg">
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
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
