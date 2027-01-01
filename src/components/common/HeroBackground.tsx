import React, { useEffect, useRef } from 'react';

interface HeroBackgroundProps {
  /** Optional ref to the interactive hero container to track cursor/clicks without blocking buttons */
  containerRef?: React.RefObject<HTMLElement | null>;
}

// Indian languages alphabet matrix: Telugu, Hindi, Kannada, Tamil, Malayalam, Bengali/Assamese, Gujarati, Punjabi, Odia, Urdu + English
const CHARS = Array.from(
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ' +
  'అఆఇఈఉఊఎఏఐఒఓకఖగఘచజటడతదధనపబభమయరలవశసహ' +
  'अआइईउऊएऐओऔकखगघचजटडतदधनपबभमयरलवशसह' +
  'ಅಆಇಈಉಊಎಏಐಒಓಕಖಗಘಚಜಟಡತದಧನಪಬಭಮಯರಲವಶಸಹ' +
  'அஆஇஈஉஊஎஏஐஒஓகசடதநபமயரலவழளறன' +
  'അആഇഈഉഊഎഏഐഒഓകഖഗഘചജടഡതദധനപബഭമയരലവശസഹ' +
  'অআইঈউঊএঐওঔকখগঘচজটডতদধনপবভমযরলশসহ' +
  'અઆઇઈઉઊએઐઓઔકખગઘચજટડતદધનપબભમયરલવશસહ' +
  'ਅਆਇਈਉਊਏਐਓਔਕਖਗਘਚਜਟਡਤਦਧਨਪਬਭਮਯਰਲਵਸਹ' +
  'ଅଆଇଈଉଊଏଐଓଔକଖଗଘଚଜଟଡତଦଧନପବଭମଯରଲଶସହ' +
  'ابپتٹجچحخدڈرزژسشصضطظعغفقکگلمنوہی'
);
// ZENVORA Editorial Wave Matrix Palette:
// - Dark (Obsidian #0C0C0C): Luminous Sand Champagne #F4EFE6 + Emerald Sage #62AD80 + Warm Gold #E2C692 + Electric Violet #A78BFA
// - Light (Sand Beige #E8DCC4): Rich Forest Green #173524 + Deep Obsidian #1B1915 + Emerald #26593C + Royal Violet #7C3AED
const DARK_PALETTE = ['#F4EFE6', '#62AD80', '#E2C692', '#A78BFA'] as const;
const LIGHT_PALETTE = ['#173524', '#1E1B16', '#26593C', '#7C3AED'] as const;

const TARGET_FPS = 30;
const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;
const GLITCH_INTERVAL_MS = 70;
const GLITCH_FRACTION = 0.04;
const MAX_DPR = 1.5;

interface Cell {
  char: string;
  colorIndex: number;
  targetColorIndex: number;
  colorMix: number;
}

function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const DARK_RGB = DARK_PALETTE.map(parseHex);
const LIGHT_RGB = LIGHT_PALETTE.map(parseHex);

function randomChar(): string {
  return CHARS[Math.floor(Math.random() * CHARS.length)];
}

function isLightModeActive(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('light');
}

/**
 * Single-canvas editorial glyph field adapted to Sand Beige (#E8DCC4) Light & Obsidian Black (#0C0C0C) Dark themes.
 */
export const HeroBackground: React.FC<HeroBackgroundProps> = ({ containerRef }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const eventTarget: HTMLElement | Window = containerRef?.current ?? window;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let lightMode = isLightModeActive();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let cellW = 16;
    let cellH = 22;
    let fontSize = 14;
    let cells: Cell[] = [];

    // Pointer state (relative to canvas CSS pixels)
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = 0;
    let targetPointerActive = 0;

    // Single soft click ripple
    let rippleX = 0;
    let rippleY = 0;
    let rippleStartSec = -99;

    // Visibility / lifecycle
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let disposed = false;
    let rafId = 0;
    let lastFrameMs = 0;
    let lastGlitchMs = 0;

    // Bake static film grain tile once (zero per-frame noise cost)
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 128;
    grainCanvas.height = 128;
    const gCtx = grainCanvas.getContext('2d');
    let grainPattern: CanvasPattern | null = null;
    if (gCtx) {
      const imgData = gCtx.createImageData(128, 128);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() > 0.5 ? 255 : 0;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = Math.floor(Math.random() * 14); // subtle static grain
      }
      gCtx.putImageData(imgData, 0, 0);
      grainPattern = ctx.createPattern(grainCanvas, 'repeat');
    }

    const initGrid = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(1, Math.floor(rect?.height ?? window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Comfortable cell spacing so Indic, Arabic & Latin alphabets stay razor-sharp
      const isMobile = width < 640;
      cellW = isMobile ? 28 : 26;
      cellH = isMobile ? 32 : 30;
      fontSize = isMobile ? 16 : 17;

      cols = Math.ceil(width / cellW) + 1;
      rows = Math.ceil(height / cellH) + 1;
      const total = cols * rows;
      cells = new Array(total);
      for (let i = 0; i < total; i++) {
        // Weight away from purple (index 3) so electric purple stays a selective ~10% accent
        const r = Math.random();
        const ci = r < 0.5 ? 0 : r < 0.8 ? 1 : r < 0.92 ? 2 : 3;
        cells[i] = {
          char: randomChar(),
          colorIndex: ci,
          targetColorIndex: ci,
          colorMix: 1,
        };
      }
    };

    const runGlitchTick = () => {
      const total = cells.length;
      if (total === 0) return;
      const count = Math.max(1, Math.floor(total * GLITCH_FRACTION));
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(Math.random() * total);
        const cell = cells[idx];
        cell.char = randomChar();
        cell.colorIndex = cell.targetColorIndex;
        const r = Math.random();
        cell.targetColorIndex = r < 0.5 ? 0 : r < 0.8 ? 1 : r < 0.92 ? 2 : 3;
        cell.colorMix = 0;
      }
      for (let i = 0; i < total; i++) {
        const cell = cells[i];
        if (cell.colorMix < 1) {
          cell.colorMix = Math.min(1, cell.colorMix + 0.25);
        }
      }
    };

    const drawFrame = (timeSec: number) => {
      ctx.fillStyle = lightMode ? '#E8DCC4' : '#0C0C0C';
      ctx.fillRect(0, 0, width, height);

      // Subtle dual-tone editorial ambient wash (Forest Green & Electric Purple) for depth
      const topLeftGlow = ctx.createRadialGradient(
        width * 0.16,
        height * 0.18,
        0,
        width * 0.16,
        height * 0.18,
        Math.max(width, height) * 0.55
      );
      if (lightMode) {
        topLeftGlow.addColorStop(0, 'rgba(31, 61, 43, 0.10)');
        topLeftGlow.addColorStop(1, 'rgba(31, 61, 43, 0)');
      } else {
        topLeftGlow.addColorStop(0, 'rgba(98, 173, 128, 0.13)');
        topLeftGlow.addColorStop(1, 'rgba(98, 173, 128, 0)');
      }
      ctx.fillStyle = topLeftGlow;
      ctx.fillRect(0, 0, width, height);

      const bottomRightGlow = ctx.createRadialGradient(
        width * 0.84,
        height * 0.82,
        0,
        width * 0.84,
        height * 0.82,
        Math.max(width, height) * 0.52
      );
      if (lightMode) {
        bottomRightGlow.addColorStop(0, 'rgba(124, 58, 237, 0.08)');
        bottomRightGlow.addColorStop(1, 'rgba(124, 58, 237, 0)');
      } else {
        bottomRightGlow.addColorStop(0, 'rgba(139, 92, 246, 0.14)');
        bottomRightGlow.addColorStop(1, 'rgba(139, 92, 246, 0)');
      }
      ctx.fillStyle = bottomRightGlow;
      ctx.fillRect(0, 0, width, height);

      const paletteRgb = lightMode ? LIGHT_RGB : DARK_RGB;

      ctx.font = `600 ${fontSize}px "Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Tamil", "Noto Sans Malayalam", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Arabic", "Noto Sans JP", "JetBrains Mono", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const rippleAge = timeSec - rippleStartSec;
      const rippleActive = rippleAge >= 0 && rippleAge < 2.2;
      const rippleRadius = rippleAge * Math.min(width, height) * 0.42;
      const rippleFade = rippleActive ? Math.exp(-rippleAge * 1.45) : 0;

      pointerActive += (targetPointerActive - pointerActive) * 0.08;

      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let r = 0; r < rows; r++) {
        const baseY = r * cellH + cellH * 0.5;
        const ny = baseY / height;

        for (let c = 0; c < cols; c++) {
          const baseX = c * cellW + cellW * 0.5;
          const nx = baseX / width;

          const w1 = Math.sin(nx * 5.2 + timeSec * 0.48 + Math.cos(ny * 2.4 - timeSec * 0.22) * 0.65);
          const w2 = Math.sin(nx * 3.1 - ny * 2.8 - timeSec * 0.34);
          const w3 = Math.cos((nx * 2.4 + ny * 3.6) + timeSec * 0.27);
          const waveSum = w1 * 0.48 + w2 * 0.32 + w3 * 0.2;

          const crest = Math.max(0, Math.min(1, waveSum * 0.5 + 0.5));
          const crestSharp = crest * crest * (3 - 2 * crest);

          let offsetY = -crestSharp * 9;
          let boost = 0;

          if (pointerActive > 0.01) {
            const dx = baseX - pointerX;
            const dy = baseY - pointerY;
            const distSq = dx * dx + dy * dy;
            const radius = width < 640 ? 120 : 185;
            if (distSq < radius * radius) {
              const falloff = Math.exp(-distSq / (radius * radius * 0.38)) * pointerActive;
              offsetY -= falloff * 10;
              boost += falloff * 0.42;
            }
          }

          if (rippleActive) {
            const dx = baseX - rippleX;
            const dy = baseY - rippleY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const band = dist - rippleRadius;
            const ring = Math.exp(-(band * band) / (46 * 46)) * rippleFade;
            offsetY -= ring * 9;
            boost += ring * 0.45;
          }

          const baseAlpha = lightMode ? 0.17 : 0.19;
          const peakScale = lightMode ? 0.42 : 0.46;
          const alpha = Math.max(baseAlpha, Math.min(0.86, baseAlpha + crestSharp * peakScale + boost));

          const cell = cells[r * cols + c];
          const cA = paletteRgb[cell.colorIndex];
          const cB = paletteRgb[cell.targetColorIndex];
          const m = cell.colorMix;

          const rr = Math.round(cA[0] + (cB[0] - cA[0]) * m);
          const gg = Math.round(cA[1] + (cB[1] - cA[1]) * m);
          const bb = Math.round(cA[2] + (cB[2] - cA[2]) * m);

          if (!lightMode && (crestSharp > 0.72 || boost > 0.18)) {
            ctx.shadowColor = `rgba(${rr},${gg},${bb},0.45)`;
            ctx.shadowBlur = 7;
          } else {
            ctx.shadowBlur = 0;
          }

          ctx.fillStyle = `rgba(${rr},${gg},${bb},${alpha.toFixed(3)})`;
          ctx.fillText(cell.char, baseX, baseY + offsetY);
        }
      }
      ctx.shadowBlur = 0;

      // Restrained center scrim directly behind hero typography so glyphs stay vivid around it
      const centerGrad = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.04,
        cx,
        cy,
        Math.min(width, height) * 0.48
      );
      if (lightMode) {
        centerGrad.addColorStop(0, 'rgba(232, 220, 196, 0.72)');
        centerGrad.addColorStop(0.5, 'rgba(232, 220, 196, 0.28)');
        centerGrad.addColorStop(1, 'rgba(232, 220, 196, 0)');
      } else {
        centerGrad.addColorStop(0, 'rgba(12, 12, 12, 0.68)');
        centerGrad.addColorStop(0.5, 'rgba(12, 12, 12, 0.24)');
        centerGrad.addColorStop(1, 'rgba(12, 12, 12, 0)');
      }
      ctx.fillStyle = centerGrad;
      ctx.fillRect(0, 0, width, height);

      const vig = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.36,
        cx,
        cy,
        Math.max(width, height) * 0.88
      );
      if (lightMode) {
        vig.addColorStop(0, 'rgba(232, 220, 196, 0)');
        vig.addColorStop(1, 'rgba(218, 203, 174, 0.34)');
      } else {
        vig.addColorStop(0, 'rgba(12, 12, 12, 0)');
        vig.addColorStop(1, 'rgba(12, 12, 12, 0.42)');
      }
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      if (grainPattern) {
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      if (reducedMotion || !isVisible || !isTabVisible) {
        rafId = 0;
        return;
      }

      rafId = requestAnimationFrame(tick);

      if (nowMs - lastFrameMs < FRAME_INTERVAL_MS) return;
      lastFrameMs = nowMs;

      if (nowMs - lastGlitchMs >= GLITCH_INTERVAL_MS) {
        runGlitchTick();
        lastGlitchMs = nowMs;
      }

      drawFrame(nowMs / 1000);
    };

    const startLoop = () => {
      if (disposed || reducedMotion || !isVisible || !isTabVisible || rafId) return;
      lastFrameMs = performance.now();
      lastGlitchMs = lastFrameMs;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onPointerMove = (e: Event) => {
      const pe = e as PointerEvent;
      const rect = canvas.getBoundingClientRect();
      pointerX = pe.clientX - rect.left;
      pointerY = pe.clientY - rect.top;
      targetPointerActive = 1;
    };

    const onPointerLeave = () => {
      targetPointerActive = 0;
    };

    const onPointerDown = (e: Event) => {
      const pe = e as PointerEvent;
      const rect = canvas.getBoundingClientRect();
      rippleX = pe.clientX - rect.left;
      rippleY = pe.clientY - rect.top;
      rippleStartSec = performance.now() / 1000;
      targetPointerActive = 1;
    };

    const onResize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      const nextW = Math.max(1, Math.floor(rect?.width ?? window.innerWidth));
      const nextH = Math.max(1, Math.floor(rect?.height ?? window.innerHeight));
      // Ignore small address-bar hide/show height jitter on mobile portrait scrolls
      if (nextW === width && Math.abs(nextH - height) < 120) return;
      initGrid();
      drawFrame(performance.now() / 1000);
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame(0);
      } else {
        startLoop();
      }
    };

    initGrid();
    drawFrame(0);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = entry ? entry.isIntersecting : true;
          if (isVisible) startLoop();
          else stopLoop();
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    eventTarget.addEventListener('pointermove', onPointerMove, { passive: true });
    eventTarget.addEventListener('pointerdown', onPointerDown, { passive: true });
    eventTarget.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery.addEventListener?.('change', onMotionChange);

    const themeObserver = new MutationObserver(() => {
      lightMode = isLightModeActive();
      drawFrame(performance.now() / 1000);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    if (!reducedMotion) {
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      observer?.disconnect();
      themeObserver.disconnect();
      eventTarget.removeEventListener('pointermove', onPointerMove);
      eventTarget.removeEventListener('pointerdown', onPointerDown);
      eventTarget.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener?.('change', onMotionChange);
    };
  }, [containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full block"
    />
  );
};
