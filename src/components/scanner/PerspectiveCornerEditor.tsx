import React, { useRef, useState } from 'react';
import { Check, ScanLine, Sparkles, X } from 'lucide-react';
import type { CornerPoint } from '@/types';
import { DEFAULT_CORNERS, detectDocumentCorners } from '@/utils/imageProcessor';

interface PerspectiveCornerEditorProps {
  imageUrl: string;
  initialCorners?: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
  autoDetected?: boolean;
  onApply: (corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint]) => void;
  onCancel: () => void;
}

const LABELS = ['TL', 'TR', 'BR', 'BL'];

export const PerspectiveCornerEditor: React.FC<PerspectiveCornerEditorProps> = ({
  imageUrl,
  initialCorners,
  autoDetected = false,
  onApply,
  onCancel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [corners, setCorners] = useState<[CornerPoint, CornerPoint, CornerPoint, CornerPoint]>(
    initialCorners ?? [...DEFAULT_CORNERS]
  );
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [detectStatus, setDetectStatus] = useState<string>(
    autoDetected
      ? 'Document boundaries auto-detected. Drag any corner to fine-tune.'
      : 'Manual corner mode — drag the 4 handles onto the document corners.'
  );

  const updatePointFromClient = (clientX: number, clientY: number, idx: number) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) return;
    const nx = Math.max(0.01, Math.min(0.99, (clientX - box.left) / box.width));
    const ny = Math.max(0.01, Math.min(0.99, (clientY - box.top) / box.height));
    setCorners((prev) => {
      const next = [...prev] as [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
      next[idx] = { x: nx, y: ny };
      return next;
    });
  };

  const handleAutoDetect = async () => {
    setDetectStatus('Scanning image edges...');
    try {
      const res = await detectDocumentCorners(imageUrl);
      setCorners(res.corners);
      setDetectStatus(
        res.detected
          ? 'Detected edges updated. Drag any corner if needed.'
          : 'No crisp contrast border detected automatically — adjusted to safe manual guides.'
      );
    } catch {
      setDetectStatus('Auto-detection unavailable on this image; use manual corners.');
    }
  };

  const polyPoints = corners.map((c) => `${c.x * 100},${c.y * 100}`).join(' ');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--fg-secondary)] flex items-center gap-1.5">
          <ScanLine className="h-3.5 w-3.5 text-sky-500 dark:text-cyan-300" />
          {detectStatus}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAutoDetect}
            className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-sky-600 dark:text-cyan-300 hover:border-sky-400/50"
          >
            <Sparkles className="h-3 w-3" /> Auto-Detect
          </button>
          <button
            type="button"
            onClick={() => setCorners([...DEFAULT_CORNERS])}
            className="cam-subsurface rounded-xl px-2.5 py-1.5 text-[11px] text-[var(--fg-secondary)]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="relative flex justify-center rounded-2xl bg-slate-950/90 p-2">
        <div
          ref={containerRef}
          className="relative inline-block touch-none select-none"
          onPointerMove={(e) => {
            if (draggingIdx !== null) {
              e.preventDefault();
              updatePointFromClient(e.clientX, e.clientY, draggingIdx);
            }
          }}
          onPointerUp={() => setDraggingIdx(null)}
          onPointerCancel={() => setDraggingIdx(null)}
        >
          <img
            src={imageUrl}
            alt="Document perspective corners"
            draggable={false}
            className="max-h-[420px] w-auto rounded-lg object-contain pointer-events-none"
          />

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              points={polyPoints}
              fill="rgba(34, 211, 238, 0.14)"
              stroke="#22d3ee"
              strokeWidth="0.65"
              strokeDasharray="2 1"
            />
          </svg>

          {corners.map((c, idx) => (
            <button
              key={LABELS[idx]}
              type="button"
              aria-label={`Corner ${LABELS[idx]}`}
              onPointerDown={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                setDraggingIdx(idx);
              }}
              style={{
                left: `${c.x * 100}%`,
                top: `${c.y * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 grid h-7 w-7 cursor-grab active:cursor-grabbing place-items-center rounded-full border-2 border-white bg-cyan-500 text-[9px] font-bold text-slate-950 shadow-lg touch-none"
            >
              {LABELS[idx]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs text-[var(--fg-primary)]"
        >
          <X className="h-3.5 w-3.5" /> Cancel
        </button>
        <button
          type="button"
          onClick={() => onApply(corners)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:brightness-110"
        >
          <Check className="h-3.5 w-3.5" /> Straighten &amp; Flatten Perspective
        </button>
      </div>
    </div>
  );
};
