import React, { useEffect, useRef } from 'react';
import { TopographicFlow } from '@/components/topographic-flow';

const GRADIENT_COLORS = ['#05070c', '#090d14', '#101622', '#1c2536', '#2c3a52'] as const;

export const TopographicBackground: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const getHost = () => wrapperRef.current?.querySelector<HTMLElement>('.topographic-flow') ?? null;

    const forwardPointer = (type: 'pointermove' | 'pointerdown') => (e: PointerEvent) => {
      const host = getHost();
      if (!host) return;
      host.dispatchEvent(
        new PointerEvent(type, {
          clientX: e.clientX,
          clientY: e.clientY,
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          bubbles: false,
          cancelable: false,
        }),
      );
    };

    const forwardLeave = () => {
      const host = getHost();
      if (!host) return;
      host.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false, cancelable: false }));
    };

    const onMove = forwardPointer('pointermove');
    const onDown = forwardPointer('pointerdown');

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointercancel', forwardLeave, { passive: true });
    window.addEventListener('blur', forwardLeave, { passive: true });
    document.addEventListener('pointerleave', forwardLeave, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointercancel', forwardLeave);
      window.removeEventListener('blur', forwardLeave);
      document.removeEventListener('pointerleave', forwardLeave);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#090d14]"
    >
      <TopographicFlow
        animateEntrance
        height="100%"
        scale={480}
        density={5}
        speed={0.8}
        distortion={2.4}
        lineWidth={1}
        opacity={0.18}
        dashLength={7}
        dashGap={8}
        seed={42}
        paused={false}
        hover={0.6}
        hoverRadius={200}
        hoverFollow={0.16}
        hoverFade={0.8}
        hoverEffect="rings"
        backgroundColor="#090d14"
        gradientColors={GRADIENT_COLORS}
        gradientDiffusion={0.5}
        grain={0.55}
        lineColor="#8a95a8"
        accentColor="#a2b0c6"
        lineStyle="mixed"
      />
      <div className="topo-dot-grid" />
    </div>
  );
};
