import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Crop as CropIcon,
  Download,
  FilePlus2,
  Flashlight,
  FolderUp,
  RotateCw,
  Sliders,
  SwitchCamera,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/navigation/AppShell';
import { useAppStore } from '@/stores/useAppStore';
import type { EnhancementMode, ScannedPage } from '@/types';
import { formatBytes, generateA4PdfBlob, processDocumentImage } from '@/utils/imageProcessor';
import { safeUUID } from '@/utils/safeCrypto';

const ENHANCE_MODES: Array<{ id: EnhancementMode; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'color', label: 'Document Color' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'Black & White' },
];

export const Scanner: React.FC = () => {
  const navigate = useNavigate();
  const folders = useAppStore((s) => s.folders);
  const uploadDocument = useAppStore((s) => s.uploadDocument);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // Manual Crop state
  const [cropping, setCropping] = useState(false);
  const [crop, setCrop] = useState<Crop>({ unit: '%', x: 5, y: 5, width: 90, height: 90 });

  // Export state
  const [docTitle, setDocTitle] = useState(`Scan-${new Date().toISOString().slice(0, 10)}`);
  const [targetFolderId, setTargetFolderId] = useState<string>(folders[1]?.id ?? folders[0]?.id ?? '');

  useEffect(() => {
    const onSectionHome = (e: Event) => {
      const detail = (e as CustomEvent<{ to?: string }>).detail;
      if (detail?.to === '/scanner') {
        setCropping(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('slh:section-home', onSectionHome);
    return () => window.removeEventListener('slh:section-home', onSectionHome);
  }, []);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      stopCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is not supported on this browser/origin. Use HTTPS or upload images below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorchSupported(Boolean(caps.torch));
        setCameraActive(true);
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Camera access denied or unavailable (${err.message}). You can still upload images directly.`
            : 'Camera access denied. Use image upload instead.'
        );
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => () => stopCamera(), [stopCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const addDataUrlPage = async (dataUrl: string, mode: EnhancementMode = 'color') => {
    setProcessing(true);
    try {
      const processed = await processDocumentImage(dataUrl, { mode, rotation: 0 });
      const newPage: ScannedPage = {
        id: `page-${safeUUID()}`,
        originalDataUrl: dataUrl,
        processedDataUrl: processed.dataUrl,
        mode,
        rotation: 0,
        contrast: 0,
        brightness: 0,
        sharpen: mode !== 'original',
        width: processed.width,
        height: processed.height,
        timestamp: new Date().toISOString(),
      };
      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
    } finally {
      setProcessing(false);
    }
  };

  const captureFrame = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    await addDataUrlPage(canvas.toDataURL('image/jpeg', 0.92), 'color');
    setStatusMsg('Page captured & enhanced with Document Color mode.');
    window.setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      await addDataUrlPage(dataUrl, 'color');
    }
    e.target.value = '';
  };

  const reprocessActive = async (patch: Partial<ScannedPage>, customCrop?: { x: number; y: number; width: number; height: number }) => {
    if (!activePage) return;
    const next = { ...activePage, ...patch };
    setProcessing(true);
    try {
      const result = await processDocumentImage(next.originalDataUrl, {
        mode: next.mode,
        rotation: next.rotation,
        contrast: next.contrast,
        brightness: next.brightness,
        sharpen: next.sharpen,
        crop: customCrop,
      });
      setPages((prev) =>
        prev.map((p) =>
          p.id === next.id
            ? {
                ...next,
                originalDataUrl: customCrop ? result.dataUrl : next.originalDataUrl,
                processedDataUrl: result.dataUrl,
                width: result.width,
                height: result.height,
              }
            : p
        )
      );
    } finally {
      setProcessing(false);
    }
  };

  const movePage = (index: number, dir: -1 | 1) => {
    setPages((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const deletePage = (id: string) => {
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePageId === id) setActivePageId(next[0]?.id ?? null);
      return next;
    });
  };

  const exportPdf = async (saveToVault: boolean) => {
    if (!pages.length) return;
    setProcessing(true);
    try {
      const title = docTitle.trim() || `Scan-${new Date().toISOString().slice(0, 10)}`;
      const blob = await generateA4PdfBlob(pages, title);
      if (saveToVault) {
        await uploadDocument({
          title,
          folderId: targetFolderId || folders[0]?.id || null,
          blob,
          mimeType: 'application/pdf',
          pageCount: pages.length,
          source: 'scanner',
        });
        setStatusMsg(`Saved "${title}.pdf" (${formatBytes(blob.size)}) to Document Vault!`);
        window.setTimeout(() => navigate('/vault'), 900);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.replace(/\s+/g, '_')}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMsg(`Downloaded A4 PDF (${formatBytes(blob.size)}).`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <AppShell fullBleed>
      <div className="min-h-dvh theme-camera pt-22 pb-24 md:pb-12 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-[11px] tracking-[0.22em] text-sky-600 dark:text-cyan-300">
                CAMERA-TO-PDF STUDIO
              </p>
              <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[var(--fg-primary)]">
                Document Scanner
              </h1>
              <p className="mt-1 text-sm text-[var(--fg-secondary)]">
              Capture multiple pages, apply Document Color / Grayscale / Adaptive B&amp;W filters, crop &amp; export crisp A4 PDFs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="cam-surface inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-sky-400/50"
            >
              <Upload className="h-4 w-4 text-sky-600 dark:text-cyan-300" />
              Import Images
            </button>
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : startCamera(facingMode))}
              className={`btn-shimmer inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                cameraActive
                  ? 'bg-rose-500/15 border border-rose-500/50 text-rose-700 dark:text-rose-200'
                  : 'bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 text-white shadow-[0_0_20px_-6px_rgba(14,165,233,0.75)]'
              }`}
            >
              <Camera className="h-4 w-4" />
              {cameraActive ? 'Stop Camera' : 'Open Camera'}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="cam-surface rounded-xl border border-sky-400/45 px-4 py-2.5 text-xs font-medium text-sky-700 dark:text-cyan-200">
            {statusMsg}
          </div>
        )}
        {cameraError && (
          <div className="cam-surface rounded-xl border border-amber-500/45 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
            {cameraError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: Live Camera OR Active Page Editor */}
          <div className="lg:col-span-2 cam-surface rounded-3xl p-4 sm:p-5 space-y-4">
            {cameraActive ? (
              <div className="relative overflow-hidden rounded-2xl bg-black aspect-[4/3]">
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                {/* Document Alignment Guide */}
                <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-cyan-400/70">
                  <div className="animate-scanline absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_16px_#22d3ee]" />
                </div>
                <div className="absolute top-3 right-3 flex gap-2">
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={toggleTorch}
                      aria-label="Toggle flashlight"
                      className={`rounded-full p-2.5 backdrop-blur ${
                        torchOn ? 'bg-amber-400 text-slate-950' : 'bg-black/60 text-white'
                      }`}
                    >
                      <Flashlight className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Switch camera"
                    onClick={() => {
                      const next = facingMode === 'environment' ? 'user' : 'environment';
                      setFacingMode(next);
                      startCamera(next);
                    }}
                    className="rounded-full bg-black/60 p-2.5 text-white backdrop-blur"
                  >
                    <SwitchCamera className="h-4 w-4" />
                  </button>
                </div>
                <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4">
                  <span className="rounded-full bg-black/70 px-3 py-1 font-mono-tech text-xs text-cyan-300">
                    {pages.length} PAGE{pages.length === 1 ? '' : 'S'}
                  </span>
                  <button
                    type="button"
                    onClick={captureFrame}
                    disabled={processing}
                    aria-label="Capture page"
                    className="h-16 w-16 rounded-full border-4 border-white bg-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.85)] transition active:scale-95"
                  />
                </div>
              </div>
            ) : activePage ? (
              <div className="space-y-4">
                <div className="relative flex items-center justify-center overflow-hidden rounded-2xl bg-slate-200/70 dark:bg-slate-950/90 p-3 min-h-[340px]">
                  {cropping ? (
                    <ReactCrop crop={crop} onChange={(c) => setCrop(c)}>
                      <img
                        src={activePage.originalDataUrl}
                        alt="Crop target"
                        className="max-h-[420px] w-auto object-contain"
                      />
                    </ReactCrop>
                  ) : (
                    <img
                      src={activePage.processedDataUrl}
                      alt="Enhanced scanned page"
                      className="max-h-[440px] w-auto rounded-lg shadow-2xl object-contain"
                    />
                  )}
                  {processing && (
                    <div className="absolute inset-0 grid place-items-center bg-black/55 backdrop-blur-xs">
                      <span className="font-mono-tech text-xs text-cyan-300">PROCESSING...</span>
                    </div>
                  )}
                </div>

                {/* Enhancement Mode Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {ENHANCE_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => reprocessActive({ mode: m.id, sharpen: m.id !== 'original' })}
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition ${
                          activePage.mode === m.id
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-cyan-200'
                            : 'cam-subsurface text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => reprocessActive({ rotation: (activePage.rotation + 90) % 360 })}
                      className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1"
                    >
                      <RotateCw className="h-3.5 w-3.5" /> Rotate
                    </button>
                    {!cropping ? (
                      <button
                        type="button"
                        onClick={() => setCropping(true)}
                        className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1"
                      >
                        <CropIcon className="h-3.5 w-3.5" /> Crop
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            if (crop.width > 5 && crop.height > 5) {
                              await reprocessActive(
                                { rotation: 0 },
                                {
                                  x: crop.x / 100,
                                  y: crop.y / 100,
                                  width: crop.width / 100,
                                  height: crop.height / 100,
                                }
                              );
                            }
                            setCropping(false);
                          }}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 inline-flex items-center gap-1"
                        >
                          <Check className="h-3.5 w-3.5" /> Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => setCropping(false)}
                          className="rounded-xl cam-subsurface px-2.5 py-1.5 text-xs text-[var(--fg-primary)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Contrast / Sharpness fine-tuning */}
                <div className="flex flex-wrap items-center gap-5 rounded-xl cam-subsurface px-4 py-2.5 text-xs">
                  <label className="flex items-center gap-2 text-[var(--fg-secondary)] flex-1 min-w-[160px]">
                    <Sliders className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                    <span>Contrast</span>
                    <input
                      type="range"
                      min={-30}
                      max={60}
                      value={activePage.contrast}
                      onChange={(e) => reprocessActive({ contrast: Number(e.target.value) })}
                      className="flex-1 accent-sky-500"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[var(--fg-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activePage.sharpen}
                      onChange={(e) => reprocessActive({ sharpen: e.target.checked })}
                      className="accent-sky-500"
                    />
                    Sharpen text
                  </label>
                </div>
              </div>
            ) : (
              <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--cam-border)] bg-sky-50/70 dark:bg-slate-950/40 min-h-[340px] p-8 text-center">
                <div className="max-w-sm space-y-3">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-cyan-300">
                    <FilePlus2 className="h-7 w-7" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">Ready to Scan</h2>
                  <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
                    Start your live camera or import existing photos of notes, receipts, or certificates. All image enhancement and PDF assembly run privately inside your browser.
                  </p>
                  <div className="flex justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Launch Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl cam-subsurface px-4 py-2 text-xs text-[var(--fg-primary)]"
                    >
                      Import Photo
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Multi-Page Queue & PDF Export */}
          <div className="cam-surface rounded-3xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--fg-primary)]">
                Captured Pages ({pages.length})
              </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-medium text-sky-600 dark:text-cyan-300 hover:underline"
              >
                + Add page
              </button>
            </div>

            {pages.length === 0 ? (
              <p className="text-xs text-[var(--fg-secondary)] py-6 text-center">
                Your scanned pages will appear here for reordering and A4 PDF export.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      stopCamera();
                      setActivePageId(p.id);
                    }}
                    className={`group relative cursor-pointer overflow-hidden rounded-xl border p-1 transition ${
                      activePage?.id === p.id
                        ? 'border-sky-500 bg-sky-500/15'
                        : 'cam-subsurface'
                    }`}
                  >
                    <img
                      src={p.processedDataUrl}
                      alt={`Page ${idx + 1}`}
                      className="aspect-[3/4] w-full rounded-lg object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 font-mono-tech text-[10px] text-white">
                      {idx + 1}
                    </span>
                    <div className="mt-1 flex items-center justify-between px-1">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          aria-label="Move left"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, -1);
                          }}
                          className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move right"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, 1);
                          }}
                          className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete page"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePage(p.id);
                        }}
                        className="rounded p-0.5 text-[var(--fg-secondary)] hover:text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-auto space-y-3 pt-4 border-t border-[var(--cam-border)]">
              <div>
                <label className="block text-[11px] text-[var(--fg-secondary)] mb-1">PDF document name</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/60 px-3 py-2 text-xs text-[var(--fg-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--fg-secondary)] mb-1">Vault folder</label>
                <select
                  value={targetFolderId}
                  onChange={(e) => setTargetFolderId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--cam-border)] bg-white dark:bg-slate-950/80 px-3 py-2 text-xs text-[var(--fg-primary)]"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={!pages.length || processing}
                onClick={() => exportPdf(true)}
                className="btn-shimmer w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 py-2.5 text-xs font-semibold text-white disabled:opacity-45"
              >
                <FolderUp className="h-4 w-4" /> Save A4 PDF to Vault
              </button>
              <button
                type="button"
                disabled={!pages.length || processing}
                onClick={() => exportPdf(false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl cam-subsurface py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-sky-400/50 disabled:opacity-45"
              >
                <Download className="h-4 w-4" /> Download A4 PDF
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </AppShell>
  );
};
