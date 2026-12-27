import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

export interface FooterNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface FooterNavBarProps {
  items: FooterNavItem[];
  onItemNavigate: (to: string) => void;
}

const BAR_VIEW_HEIGHT = 88;
const BAR_TOP = 24; // Headroom above top bar border for raised bubble
const MAX_CORNER_R = 22;

function getMetrics(barWidth: number) {
  const isCompact = barWidth < 360;
  return {
    bubbleSize: isCompact ? 44 : 48,
    notchHalfW: isCompact ? 31 : 36,
    notchDepth: isCompact ? 24 : 26,
  };
}

function buildNotchPath(width: number, cx: number): string {
  const w = Math.max(width, 200);
  const h = BAR_VIEW_HEIGHT;
  const { notchHalfW, notchDepth } = getMetrics(w);
  const minEdgeInset = 6;
  const clampedC = Math.max(minEdgeInset + notchHalfW, Math.min(w - minEdgeInset - notchHalfW, cx));
  const leftEdge = clampedC - notchHalfW;
  const rightEdge = clampedC + notchHalfW;

  // Dynamically adapt outer top corner radii so 1st & last slots stay dead-centered inside the notch
  const leftCornerR = Math.min(MAX_CORNER_R, Math.max(6, leftEdge));
  const rightCornerR = Math.min(MAX_CORNER_R, Math.max(6, w - rightEdge));
  const curveCtrl = Math.round(notchHalfW * 0.62);
  const shoulderCtrl = Math.round(notchHalfW * 0.38);

  return [
    `M 0 ${BAR_TOP + leftCornerR}`,
    `Q 0 ${BAR_TOP} ${leftCornerR} ${BAR_TOP}`,
    `L ${leftEdge} ${BAR_TOP}`,
    `C ${leftEdge + shoulderCtrl} ${BAR_TOP}, ${clampedC - curveCtrl} ${BAR_TOP + notchDepth}, ${clampedC} ${BAR_TOP + notchDepth}`,
    `C ${clampedC + curveCtrl} ${BAR_TOP + notchDepth}, ${rightEdge - shoulderCtrl} ${BAR_TOP}, ${rightEdge} ${BAR_TOP}`,
    `L ${w - rightCornerR} ${BAR_TOP}`,
    `Q ${w} ${BAR_TOP} ${w} ${BAR_TOP + rightCornerR}`,
    `L ${w} ${h - MAX_CORNER_R}`,
    `Q ${w} ${h} ${w - MAX_CORNER_R} ${h}`,
    `L ${MAX_CORNER_R} ${h}`,
    `Q 0 ${h} 0 ${h - MAX_CORNER_R}`,
    'Z',
  ].join(' ');
}

/**
 * Curved liquid-notch bottom footer navigation bar adapted to Zenvora's Light & Dark themes.
 * Uses actual rendered slot centers so the 1st through last icons stay perfectly centered
 * inside the concave notch at every viewport width (320px to 1920px+).
 */
export const FooterNavBar: React.FC<FooterNavBarProps> = ({ items, onItemNavigate }) => {
  const { pathname } = useLocation();
  const prefersReduced = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const pathRef = useRef<SVGPathElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [barWidth, setBarWidth] = useState(420);
  const [measuredCx, setMeasuredCx] = useState<number | null>(null);

  const activeIndex = useMemo(() => {
    const idx = items.findIndex((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    return idx >= 0 ? idx : 0;
  }, [items, pathname]);

  const { bubbleSize } = useMemo(() => getMetrics(barWidth), [barWidth]);

  // Dynamically measure container width AND exact DOM center of the active nav item
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const nextW = el.getBoundingClientRect().width;
      if (nextW > 0) setBarWidth(nextW);
      const activeEl = slotRefs.current[activeIndex];
      if (activeEl) {
        const nextCx = activeEl.offsetLeft + activeEl.offsetWidth / 2;
        if (nextCx > 0) setMeasuredCx(nextCx);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex, items.length]);

  const fallbackCx = useMemo(() => {
    const navPad = barWidth < 360 ? 12 : 16;
    const trackW = Math.max(160, barWidth - navPad * 2);
    const slotW = trackW / Math.max(1, items.length);
    return navPad + (activeIndex + 0.5) * slotW;
  }, [barWidth, items.length, activeIndex]);

  const targetCx = measuredCx ?? fallbackCx;

  const rawCx = useMotionValue(targetCx);
  const springCx = useSpring(rawCx, { stiffness: 340, damping: 30, mass: 0.8 });
  const bubbleOffsetY = useMotionValue(0);
  const bubbleScale = useMotionValue(1);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    const halfBubble = bubbleSize / 2;
    if (isFirstRenderRef.current || prefersReduced) {
      isFirstRenderRef.current = false;
      rawCx.jump(targetCx);
      springCx.jump(targetCx);
      if (pathRef.current) {
        pathRef.current.setAttribute('d', buildNotchPath(barWidth, targetCx));
      }
      if (bubbleRef.current) {
        bubbleRef.current.style.transform = `translate3d(${targetCx - halfBubble}px, 0px, 0) scale(1)`;
      }
      return;
    }

    rawCx.set(targetCx);

    const animY = animate(bubbleOffsetY, [0, 8, 0], {
      duration: 0.34,
      times: [0, 0.42, 1],
      ease: [0.22, 1, 0.36, 1],
    });
    const animS = animate(bubbleScale, [1, 0.88, 1.03, 1], {
      duration: 0.36,
      times: [0, 0.35, 0.78, 1],
      ease: [0.22, 1, 0.36, 1],
    });
    return () => {
      animY.stop();
      animS.stop();
    };
  }, [targetCx, barWidth, bubbleSize, prefersReduced, rawCx, springCx, bubbleOffsetY, bubbleScale]);

  // Synchronize SVG notch path + bubble GPU transform cleanly outside React renders
  useEffect(() => {
    const halfBubble = bubbleSize / 2;
    const syncFrame = () => {
      const cx = springCx.get();
      const y = bubbleOffsetY.get();
      const s = bubbleScale.get();
      if (pathRef.current) {
        pathRef.current.setAttribute('d', buildNotchPath(barWidth, cx));
      }
      if (bubbleRef.current) {
        bubbleRef.current.style.transform = `translate3d(${cx - halfBubble}px, ${y}px, 0) scale(${s})`;
      }
    };
    syncFrame();
    const u1 = springCx.on('change', syncFrame);
    const u2 = bubbleOffsetY.on('change', syncFrame);
    const u3 = bubbleScale.on('change', syncFrame);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [barWidth, bubbleSize, springCx, bubbleOffsetY, bubbleScale]);

  const ActiveIcon = items[activeIndex]?.icon;
  const activeItem = items[activeIndex];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-2 sm:px-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] md:bottom-3">
      <div
        ref={containerRef}
        className="zv-footer-shell pointer-events-auto relative w-full max-w-[440px]"
        style={{ height: `${BAR_VIEW_HEIGHT}px` }}
      >
        {/* Curved Liquid-Notch Bar Surface */}
        <svg
          width={barWidth}
          height={BAR_VIEW_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_VIEW_HEIGHT}`}
          className="zv-footer-svg pointer-events-none absolute inset-0 block h-full w-full"
          aria-hidden="true"
        >
          <path
            ref={pathRef}
            d={buildNotchPath(barWidth, targetCx)}
            className="zv-footer-path"
            strokeWidth="1.25"
          />
        </svg>

        {/* Raised Floating Active Circle Bubble */}
        <div
          ref={bubbleRef}
          aria-hidden="true"
          className="zv-footer-bubble pointer-events-none absolute top-[1px] left-0 z-20 grid place-items-center rounded-full"
          style={{
            width: `${bubbleSize}px`,
            height: `${bubbleSize}px`,
            transform: `translate3d(${targetCx - bubbleSize / 2}px, 0px, 0)`,
            willChange: 'transform',
          }}
        >
          {ActiveIcon && (
            <motion.div
              key={activeItem?.to}
              initial={prefersReduced ? false : { scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="grid place-items-center"
            >
              <ActiveIcon className="h-[19px] w-[19px] sm:h-5 sm:w-5" strokeWidth={2.2} />
            </motion.div>
          )}
        </div>

        {/* 5 Preserved Navigation Slots */}
        <nav
          aria-label="Workspace footer navigation"
          className="relative z-10 flex h-full w-full items-end px-3 sm:px-4 pb-2"
          style={{ paddingTop: `${BAR_TOP}px` }}
        >
          {items.map(({ to, label, icon: Icon }, idx) => {
            const isActive = idx === activeIndex;
            return (
              <NavLink
                key={to}
                ref={(el) => {
                  slotRefs.current[idx] = el;
                }}
                to={to}
                state={{ resetHomeAt: Date.now() }}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  // Delay opening the target section until the centered 2s Left->Right pet flight finishes
                  e.preventDefault();
                  onItemNavigate(to);
                }}
                style={{ WebkitTapHighlightColor: 'transparent' }}
                className={`group relative flex flex-1 min-w-0 flex-col items-center justify-end gap-0.5 rounded-2xl px-0.5 py-1.5 min-h-[48px] text-[9.5px] min-[360px]:text-[10px] sm:text-[11px] font-semibold tracking-tight sm:tracking-wide transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] active:scale-95 touch-manipulation ${
                  isActive
                    ? 'zv-footer-item-active'
                    : 'zv-footer-item-idle'
                }`}
              >
                {/* Icon hides cleanly inside the bar slot when promoted up into the floating bubble */}
                <span
                  aria-hidden={isActive}
                  className={`transition-all duration-200 ${
                    isActive
                      ? 'opacity-0 scale-0 pointer-events-none h-4'
                      : 'opacity-80 group-hover:opacity-100 group-hover:-translate-y-0.5 group-hover:scale-110 h-4'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <span
                  className={`truncate max-w-full transition-all duration-200 ${
                    isActive
                      ? 'font-bold opacity-100 translate-y-0'
                      : 'opacity-70 group-hover:opacity-100'
                  }`}
                >
                  {label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
