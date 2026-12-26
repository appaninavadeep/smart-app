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

const BAR_VIEW_HEIGHT = 86;
const BAR_TOP = 22; // Headroom for floating bubble above notch
const NOTCH_HALF_W = 42;
const NOTCH_DEPTH = 25;
const CORNER_R = 24;

function buildNotchPath(width: number, cx: number): string {
  const w = Math.max(width, 200);
  const h = BAR_VIEW_HEIGHT;
  const clampedC = Math.max(CORNER_R + NOTCH_HALF_W, Math.min(w - CORNER_R - NOTCH_HALF_W, cx));
  const leftEdge = clampedC - NOTCH_HALF_W;
  const rightEdge = clampedC + NOTCH_HALF_W;

  return [
    `M 0 ${BAR_TOP + CORNER_R}`,
    `Q 0 ${BAR_TOP} ${CORNER_R} ${BAR_TOP}`,
    `L ${leftEdge} ${BAR_TOP}`,
    `C ${leftEdge + 16} ${BAR_TOP}, ${clampedC - 26} ${BAR_TOP + NOTCH_DEPTH}, ${clampedC} ${BAR_TOP + NOTCH_DEPTH}`,
    `C ${clampedC + 26} ${BAR_TOP + NOTCH_DEPTH}, ${rightEdge - 16} ${BAR_TOP}, ${rightEdge} ${BAR_TOP}`,
    `L ${w - CORNER_R} ${BAR_TOP}`,
    `Q ${w} ${BAR_TOP} ${w} ${BAR_TOP + CORNER_R}`,
    `L ${w} ${h - CORNER_R}`,
    `Q ${w} ${h} ${w - CORNER_R} ${h}`,
    `L ${CORNER_R} ${h}`,
    `Q 0 ${h} 0 ${h - CORNER_R}`,
    'Z',
  ].join(' ');
}

/**
 * Curved liquid-notch bottom footer navigation bar adapted to Zenvora's Light & Dark themes.
 * Supports smooth SVG notch gliding, raised active bubble transitions, and keyboard/touch accessibility.
 */
export const FooterNavBar: React.FC<FooterNavBarProps> = ({ items, onItemNavigate }) => {
  const { pathname } = useLocation();
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [barWidth, setBarWidth] = useState(420);

  const activeIndex = useMemo(() => {
    const idx = items.findIndex((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    return idx >= 0 ? idx : 0;
  }, [items, pathname]);

  // Measure container dynamically so concave curve stays circular (1:1 aspect ratio) at all widths
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = el.getBoundingClientRect().width;
      if (next > 0) setBarWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const targetCx = useMemo(() => {
    const slotW = barWidth / Math.max(1, items.length);
    return (activeIndex + 0.5) * slotW;
  }, [barWidth, items.length, activeIndex]);

  const rawCx = useMotionValue(targetCx);
  const springCx = useSpring(rawCx, { stiffness: 320, damping: 28, mass: 0.85 });
  const bubbleOffsetY = useMotionValue(0);
  const bubbleScale = useMotionValue(1);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current || prefersReduced) {
      isFirstRenderRef.current = false;
      rawCx.jump(targetCx);
      springCx.jump(targetCx);
      if (pathRef.current) {
        pathRef.current.setAttribute('d', buildNotchPath(barWidth, targetCx));
      }
      if (bubbleRef.current) {
        bubbleRef.current.style.transform = `translate3d(${targetCx - 25}px, 0px, 0) scale(1)`;
      }
      return;
    }

    rawCx.set(targetCx);

    // Subtle tuck-and-pop arc while the liquid notch slides to the next slot
    const animY = animate(bubbleOffsetY, [0, 10, 0], {
      duration: 0.36,
      times: [0, 0.42, 1],
      ease: [0.22, 1, 0.36, 1],
    });
    const animS = animate(bubbleScale, [1, 0.86, 1.04, 1], {
      duration: 0.38,
      times: [0, 0.35, 0.78, 1],
      ease: [0.22, 1, 0.36, 1],
    });
    return () => {
      animY.stop();
      animS.stop();
    };
  }, [targetCx, barWidth, prefersReduced, rawCx, springCx, bubbleOffsetY, bubbleScale]);

  // Synchronize SVG notch path + bubble GPU transform cleanly outside React renders
  useEffect(() => {
    const syncFrame = () => {
      const cx = springCx.get();
      const y = bubbleOffsetY.get();
      const s = bubbleScale.get();
      if (pathRef.current) {
        pathRef.current.setAttribute('d', buildNotchPath(barWidth, cx));
      }
      if (bubbleRef.current) {
        bubbleRef.current.style.transform = `translate3d(${cx - 25}px, ${y}px, 0) scale(${s})`;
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
  }, [barWidth, springCx, bubbleOffsetY, bubbleScale]);

  const ActiveIcon = items[activeIndex]?.icon;
  const activeItem = items[activeIndex];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] md:bottom-3">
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
          className="zv-footer-bubble pointer-events-none absolute top-[1px] left-0 z-20 grid h-[50px] w-[50px] place-items-center rounded-full"
          style={{
            transform: `translate3d(${targetCx - 25}px, 0px, 0)`,
            willChange: 'transform',
          }}
        >
          {ActiveIcon && (
            <motion.div
              key={activeItem?.to}
              initial={prefersReduced ? false : { scale: 0.55, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="grid place-items-center"
            >
              <ActiveIcon className="h-5 w-5" strokeWidth={2.2} />
            </motion.div>
          )}
        </div>

        {/* 5 Preserved Navigation Slots */}
        <nav
          aria-label="Workspace footer navigation"
          className="relative z-10 flex h-full w-full items-end px-1 pb-2"
          style={{ paddingTop: `${BAR_TOP}px` }}
        >
          {items.map(({ to, label, icon: Icon }, idx) => {
            const isActive = idx === activeIndex;
            return (
              <NavLink
                key={to}
                to={to}
                state={{ resetHomeAt: Date.now() }}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  if (isActive) {
                    e.preventDefault();
                  }
                  onItemNavigate(to);
                }}
                style={{ WebkitTapHighlightColor: 'transparent' }}
                className={`group relative flex flex-1 min-w-0 flex-col items-center justify-end gap-0.5 rounded-2xl px-1 py-1.5 min-h-[48px] text-[10px] sm:text-[11px] font-semibold tracking-wide transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 active:scale-95 touch-manipulation ${
                  isActive
                    ? 'zv-footer-item-active'
                    : 'zv-footer-item-idle'
                }`}
              >
                {/* Icon hides cleanly inside the bar slot when promoted up into the floating bubble */}
                <span
                  className={`transition-all duration-200 ${
                    isActive
                      ? 'opacity-0 scale-50 pointer-events-none h-4'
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
