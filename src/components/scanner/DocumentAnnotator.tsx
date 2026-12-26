import React, { useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Circle,
  Eraser,
  Highlighter,
  PenTool,
  Signature,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import type { CornerPoint, PageAnnotation, ScannedPage } from '@/types';
import { safeUUID } from '@/utils/safeCrypto';

type EditorTool =
  | 'pen'
  | 'highlight'
  | 'rect'
  | 'circle'
  | 'text'
  | 'note'
  | 'date'
  | 'signature';

interface DocumentAnnotatorProps {
  page: ScannedPage;
  onUpdateAnnotations: (annotations: PageAnnotation[]) => void;
  onSaveAsNewPdf: () => void;
  onDone: () => void;
}

const COLORS = ['#1F3D2B', '#8B5CF6', '#dc2626', '#C49B57', '#0C0C0C', '#F4EFE6'];

export const DocumentAnnotator: React.FC<DocumentAnnotatorProps> = ({
  page,
  onUpdateAnnotations,
  onSaveAsNewPdf,
  onDone,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const sigFileRef = useRef<HTMLInputElement>(null);

  const [tool, setTool] = useState<EditorTool>('pen');
  const [color, setColor] = useState('#1F3D2B');
  const [labelText, setLabelText] = useState('Verified');
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const [sigWidthPct, setSigWidthPct] = useState(26);
  const [showSigPad, setShowSigPad] = useState(false);

  const [drawingPen, setDrawingPen] = useState<CornerPoint[] | null>(null);
  const [dragBox, setDragBox] = useState<{ start: CornerPoint; end: CornerPoint } | null>(null);
  const [sigPadDrawing, setSigPadDrawing] = useState(false);

  const annotations = page.annotations ?? [];

  const getNormPoint = (clientX: number, clientY: number): CornerPoint => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0.5, y: 0.5 };
    return {
      x: Math.max(0.01, Math.min(0.99, (clientX - rect.left) / rect.width)),
      y: Math.max(0.01, Math.min(0.99, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNormPoint(e.clientX, e.clientY);
    if (tool === 'pen') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDrawingPen([pt]);
      return;
    }
    if (tool === 'highlight' || tool === 'rect' || tool === 'circle') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDragBox({ start: pt, end: pt });
      return;
    }
    if (tool === 'text' || tool === 'note' || tool === 'date') {
      const content =
        tool === 'date'
          ? new Date().toLocaleDateString()
          : labelText.trim() || (tool === 'note' ? 'Note' : 'Approved');
      const next: PageAnnotation = {
        id: `ann-${safeUUID()}`,
        type: tool,
        color,
        x: Math.min(0.84, pt.x),
        y: Math.min(0.92, pt.y),
        text: content,
        fontSize: 18,
      };
      onUpdateAnnotations([...annotations, next]);
      return;
    }
    if (tool === 'signature') {
      if (!sigDataUrl) {
        setShowSigPad(true);
        return;
      }
      const wNorm = sigWidthPct / 100;
      const hNorm = wNorm * 0.42;
      const next: PageAnnotation = {
        id: `ann-${safeUUID()}`,
        type: 'signature',
        x: Math.max(0.02, Math.min(0.98 - wNorm, pt.x - wNorm / 2)),
        y: Math.max(0.02, Math.min(0.98 - hNorm, pt.y - hNorm / 2)),
        width: wNorm,
        height: hNorm,
        dataUrl: sigDataUrl,
      };
      onUpdateAnnotations([...annotations, next]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNormPoint(e.clientX, e.clientY);
    if (drawingPen) {
      setDrawingPen((prev) => (prev ? [...prev, pt] : [pt]));
    } else if (dragBox) {
      setDragBox((prev) => (prev ? { ...prev, end: pt } : null));
    }
  };

  const handlePointerUp = () => {
    if (drawingPen && drawingPen.length > 1) {
      const next: PageAnnotation = {
        id: `ann-${safeUUID()}`,
        type: 'pen',
        color,
        width: 2.2,
        points: drawingPen,
      };
      onUpdateAnnotations([...annotations, next]);
    }
    setDrawingPen(null);

    if (dragBox) {
      const x = Math.min(dragBox.start.x, dragBox.end.x);
      const y = Math.min(dragBox.start.y, dragBox.end.y);
      const width = Math.abs(dragBox.end.x - dragBox.start.x);
      const height = Math.abs(dragBox.end.y - dragBox.start.y);
      if (width > 0.02 && height > 0.015) {
        const next: PageAnnotation = {
          id: `ann-${safeUUID()}`,
          type: tool === 'highlight' ? 'highlight' : tool === 'circle' ? 'circle' : 'rect',
          color: tool === 'highlight' ? '#fde047' : color,
          x,
          y,
          width,
          height,
        };
        onUpdateAnnotations([...annotations, next]);
      }
    }
    setDragBox(null);
  };

  const updateLatestSignatureSize = (nextPct: number) => {
    setSigWidthPct(nextPct);
    const revIdx = [...annotations].reverse().findIndex((a) => a.type === 'signature');
    if (revIdx < 0) return;
    const idx = annotations.length - 1 - revIdx;
    const target = annotations[idx];
    if (target.type !== 'signature') return;
    const wNorm = nextPct / 100;
    const hNorm = wNorm * 0.42;
    const copy = [...annotations];
    copy[idx] = { ...target, width: wNorm, height: hNorm };
    onUpdateAnnotations(copy);
  };

  const nudgeLatestSignature = (dx: number, dy: number) => {
    const revIdx = [...annotations].reverse().findIndex((a) => a.type === 'signature');
    if (revIdx < 0) return;
    const idx = annotations.length - 1 - revIdx;
    const target = annotations[idx];
    if (target.type !== 'signature') return;
    const copy = [...annotations];
    copy[idx] = {
      ...target,
      x: Math.max(0.01, Math.min(0.95 - target.width, target.x + dx)),
      y: Math.max(0.01, Math.min(0.95 - target.height, target.y + dy)),
    };
    onUpdateAnnotations(copy);
  };

  // Signature drawing pad helpers
  const sigPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  };

  const handleSigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSigDataUrl(reader.result as string);
      setTool('signature');
      setShowSigPad(false);
    };
    reader.readAsDataURL(file);
  };

  const hasPlacedSignature = annotations.some((a) => a.type === 'signature');

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="cam-subsurface rounded-2xl p-3 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'pen', label: 'Pen', icon: PenTool },
              { id: 'highlight', label: 'Highlight', icon: Highlighter },
              { id: 'rect', label: 'Box', icon: Square },
              { id: 'circle', label: 'Circle', icon: Circle },
              { id: 'text', label: 'Text', icon: Type },
              { id: 'note', label: 'Note', icon: StickyNote },
              { id: 'date', label: 'Date', icon: Calendar },
              { id: 'signature', label: 'Signature', icon: Signature },
            ] as Array<{ id: EditorTool; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTool(id);
                if (id === 'signature' && !sigDataUrl) setShowSigPad(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition ${
                tool === id
                  ? 'border-[#8B5CF6] bg-[#1F3D2B] text-[#F4EFE6]'
                  : 'border-transparent bg-[var(--bg-card)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cam-border)]">
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`h-5 w-5 rounded-full border-2 ${
                  color === c ? 'border-[#8B5CF6] scale-110' : 'border-[var(--border-editorial)]'
                }`}
              />
            ))}
            {(tool === 'text' || tool === 'note') && (
              <input
                type="text"
                value={labelText}
                onChange={(e) => setLabelText(e.target.value)}
                placeholder="Annotation text..."
                className="rounded-lg border border-[var(--cam-border)] px-2.5 py-1 text-xs text-[var(--fg-primary)]"
              />
            )}
            {tool === 'signature' && (
              <button
                type="button"
                onClick={() => setShowSigPad(true)}
                className="rounded-lg border border-[#1F3D2B]/40 bg-[#1F3D2B]/12 dark:border-[#62AD80]/40 dark:bg-[#1F3D2B]/45 px-2.5 py-1 text-[11px] font-semibold text-[#1F3D2B] dark:text-[#E8DCC4]"
              >
                {sigDataUrl ? 'Redraw / Upload Sig' : 'Draw / Upload Signature'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!annotations.length}
              onClick={() => onUpdateAnnotations(annotations.slice(0, -1))}
              className="cam-subsurface rounded-lg px-2.5 py-1 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
            <button
              type="button"
              disabled={!annotations.length}
              onClick={() => onUpdateAnnotations([])}
              className="cam-subsurface rounded-lg px-2.5 py-1 text-xs text-rose-500 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>

        {hasPlacedSignature && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--cam-border)] text-[11px] text-[var(--fg-secondary)]">
            <span>Signature Size: {sigWidthPct}%</span>
            <input
              type="range"
              min={12}
              max={55}
              value={sigWidthPct}
              onChange={(e) => updateLatestSignatureSize(Number(e.target.value))}
              className="w-28 accent-[#1F3D2B] dark:accent-[#8B5CF6]"
            />
            <span>Move:</span>
            <div className="flex gap-1">
              <button type="button" onClick={() => nudgeLatestSignature(-0.04, 0)} className="rounded border border-[var(--cam-border)] px-2 py-0.5">←</button>
              <button type="button" onClick={() => nudgeLatestSignature(0, -0.04)} className="rounded border border-[var(--cam-border)] px-2 py-0.5">↑</button>
              <button type="button" onClick={() => nudgeLatestSignature(0, 0.04)} className="rounded border border-[var(--cam-border)] px-2 py-0.5">↓</button>
              <button type="button" onClick={() => nudgeLatestSignature(0.04, 0)} className="rounded border border-[var(--cam-border)] px-2 py-0.5">→</button>
            </div>
          </div>
        )}
      </div>

      {/* Signature Pad Modal */}
      {showSigPad && (
        <div className="cam-subsurface rounded-2xl p-4 space-y-3 border border-[#8B5CF6]/45">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--fg-primary)]">
              Draw Signature or Upload Transparent PNG
            </p>
            <input ref={sigFileRef} type="file" accept="image/*" onChange={handleSigUpload} className="hidden" />
            <button
              type="button"
              onClick={() => sigFileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F3D2B]/40 bg-[#1F3D2B]/12 dark:border-[#62AD80]/40 dark:bg-[#1F3D2B]/45 px-2.5 py-1 text-[11px] font-semibold text-[#1F3D2B] dark:text-[#E8DCC4]"
            >
              <Upload className="h-3 w-3" /> Upload Image
            </button>
          </div>
          <canvas
            ref={sigCanvasRef}
            width={440}
            height={160}
            onPointerDown={(e) => {
              const ctx = sigCanvasRef.current?.getContext('2d');
              if (!ctx) return;
              const p = sigPt(e);
              ctx.strokeStyle = '#0C0C0C';
              ctx.lineWidth = 3.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              setSigPadDrawing(true);
            }}
            onPointerMove={(e) => {
              if (!sigPadDrawing) return;
              const ctx = sigCanvasRef.current?.getContext('2d');
              if (!ctx) return;
              const p = sigPt(e);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }}
            onPointerUp={() => setSigPadDrawing(false)}
            className="w-full max-w-[440px] rounded-xl bg-[#F4EFE6] border border-[var(--border-editorial)] touch-none cursor-crosshair"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const canvas = sigCanvasRef.current;
                if (!canvas) return;
                setSigDataUrl(canvas.toDataURL('image/png'));
                setTool('signature');
                setShowSigPad(false);
              }}
              className="zv-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" /> Use Signature (tap document to place)
            </button>
            <button
              type="button"
              onClick={() => {
                const canvas = sigCanvasRef.current;
                canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
              }}
              className="cam-subsurface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)]"
            >
              <Eraser className="h-3.5 w-3.5" /> Clear Pad
            </button>
          </div>
        </div>
      )}

      {/* Interactive Document Canvas Overlay */}
      <div className="relative flex justify-center rounded-2xl bg-[#0C0C0C] text-[#F4EFE6] p-2">
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative inline-block touch-none select-none cursor-crosshair"
        >
          <img
            src={page.processedDataUrl}
            alt="Editable scanned page"
            draggable={false}
            className="max-h-[430px] w-auto rounded-lg object-contain pointer-events-none"
          />

          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            {annotations.map((ann) => {
              if (ann.type === 'pen') {
                const pts = ann.points.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
                return (
                  <polyline
                    key={ann.id}
                    points={pts}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth="0.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              }
              if (ann.type === 'highlight') {
                return (
                  <rect
                    key={ann.id}
                    x={ann.x * 100}
                    y={ann.y * 100}
                    width={ann.width * 100}
                    height={ann.height * 100}
                    fill={ann.color}
                    fillOpacity="0.34"
                  />
                );
              }
              if (ann.type === 'rect') {
                return (
                  <rect
                    key={ann.id}
                    x={ann.x * 100}
                    y={ann.y * 100}
                    width={ann.width * 100}
                    height={ann.height * 100}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth="0.6"
                  />
                );
              }
              if (ann.type === 'circle') {
                return (
                  <ellipse
                    key={ann.id}
                    cx={(ann.x + ann.width / 2) * 100}
                    cy={(ann.y + ann.height / 2) * 100}
                    rx={(ann.width / 2) * 100}
                    ry={(ann.height / 2) * 100}
                    fill="none"
                    stroke={ann.color}
                    strokeWidth="0.6"
                  />
                );
              }
              return null;
            })}

            {drawingPen && drawingPen.length > 1 && (
              <polyline
                points={drawingPen.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth="0.65"
                strokeLinecap="round"
              />
            )}

            {dragBox && (
              <rect
                x={Math.min(dragBox.start.x, dragBox.end.x) * 100}
                y={Math.min(dragBox.start.y, dragBox.end.y) * 100}
                width={Math.abs(dragBox.end.x - dragBox.start.x) * 100}
                height={Math.abs(dragBox.end.y - dragBox.start.y) * 100}
                fill={tool === 'highlight' ? 'rgba(253, 224, 71, 0.32)' : 'none'}
                stroke={color}
                strokeWidth="0.6"
              />
            )}
          </svg>

          {annotations.map((ann) => {
            if (ann.type === 'text' || ann.type === 'date') {
              return (
                <span
                  key={ann.id}
                  style={{ left: `${ann.x * 100}%`, top: `${ann.y * 100}%`, color: ann.color }}
                  className="pointer-events-none absolute font-bold text-xs sm:text-sm drop-shadow"
                >
                  {ann.text}
                </span>
              );
            }
            if (ann.type === 'note') {
              return (
                <span
                  key={ann.id}
                  style={{ left: `${ann.x * 100}%`, top: `${ann.y * 100}%` }}
                  className="pointer-events-none absolute rounded bg-amber-200/95 border border-amber-500 px-1.5 py-0.5 text-[11px] font-semibold text-slate-900 shadow"
                >
                  {ann.text}
                </span>
              );
            }
            if (ann.type === 'signature') {
              return (
                <img
                  key={ann.id}
                  src={ann.dataUrl}
                  alt="Signature"
                  style={{
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    width: `${ann.width * 100}%`,
                    height: `${ann.height * 100}%`,
                  }}
                  className="pointer-events-none absolute object-contain"
                />
              );
            }
            return null;
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-[var(--fg-secondary)]">
          Tap/drag on the document to apply <strong>{tool}</strong>. Saving exports a new PDF without overwriting originals.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDone}
            className="cam-subsurface rounded-xl px-3.5 py-2 text-xs text-[var(--fg-primary)]"
          >
            Done Editing
          </button>
          <button
            type="button"
            onClick={onSaveAsNewPdf}
            className="zv-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Save Edited as New PDF
          </button>
        </div>
      </div>
    </div>
  );
};
