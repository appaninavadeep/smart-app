import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  QrCode,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import { decodeQrFromCanvas, decodeQrFromImageSource } from '@/utils/scannerTools';

interface QrScannerPanelProps {
  onClose?: () => void;
}

export const QrScannerPanel: React.FC<QrScannerPanelProps> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmUrl, setConfirmUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      window.clearTimeout(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const scanLoop = useCallback(() => {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    if (video.readyState >= 2 && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        void decodeQrFromCanvas(canvas).then((text) => {
          if (text) {
            setDecodedText(text);
            setErrorMsg(null);
            stopCamera();
          }
        });
      }
    }
    rafRef.current = window.setTimeout(scanLoop, 380);
  }, [stopCamera]);

  const startQrCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setErrorMsg(null);
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera API unavailable here. Upload a QR image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = window.setTimeout(scanLoop, 350);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Camera denied (${err.message}). Upload an image containing a QR code instead.`
          : 'Camera denied. Upload a QR image instead.'
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanning(true);
    setErrorMsg(null);
    setDecodedText(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const result = await decodeQrFromImageSource(dataUrl);
      if (result) {
        setDecodedText(result);
      } else {
        setErrorMsg('No QR code was detected in that image. Try a clearer or closer photo.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode QR image.');
    } finally {
      setScanning(false);
    }
  };

  const detectedHttpUrl = (() => {
    if (!decodedText) return null;
    try {
      const url = new URL(decodedText.trim());
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
      return null;
    }
  })();

  const copyPayload = async () => {
    if (!decodedText) return;
    await navigator.clipboard?.writeText(decodedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="cam-surface rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-cyan-300">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--fg-primary)]">
              QR Code Scanner
            </h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Scan live via camera or import an image. URLs always ask confirmation before opening.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="cam-subsurface rounded-xl px-3 py-1.5 text-xs text-[var(--fg-primary)] inline-flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
        <button
          type="button"
          onClick={() => (cameraActive ? stopCamera() : startQrCamera(facingMode))}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
            cameraActive
              ? 'bg-rose-500/15 border border-rose-500/50 text-rose-500 dark:text-rose-200'
              : 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white'
          }`}
        >
          <Camera className="h-4 w-4" /> {cameraActive ? 'Stop QR Camera' : 'Start Live QR Camera'}
        </button>
        <button
          type="button"
          disabled={scanning}
          onClick={() => fileRef.current?.click()}
          className="cam-subsurface inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)] hover:border-sky-400/50"
        >
          <Upload className="h-4 w-4 text-sky-500 dark:text-cyan-300" />
          {scanning ? 'Decoding...' : 'Import QR Image'}
        </button>
      </div>

      {cameraActive && (
        <div className="relative mx-auto max-w-md overflow-hidden rounded-2xl bg-black aspect-square">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-cyan-400/80 shadow-[inset_0_0_24px_rgba(34,211,238,0.2)]" />
          <button
            type="button"
            aria-label="Switch QR camera"
            onClick={() => {
              const next = facingMode === 'environment' ? 'user' : 'environment';
              setFacingMode(next);
              void startQrCamera(next);
            }}
            className="absolute top-3 right-3 rounded-full bg-black/60 p-2 text-white"
          >
            <SwitchCamera className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
        >
          {errorMsg}
        </div>
      )}

      {decodedText && (
        <div className="cam-subsurface rounded-2xl p-4 space-y-3 border border-emerald-400/45">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
            Decoded QR Content
          </p>
          <p className="break-all rounded-xl border border-[var(--cam-border)] bg-black/20 p-3 font-mono-tech text-xs text-[var(--fg-primary)]">
            {decodedText}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyPayload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Text'}
            </button>
            {detectedHttpUrl && (
              <button
                type="button"
                onClick={() => setConfirmUrl(detectedHttpUrl)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open URL
              </button>
            )}
          </div>
        </div>
      )}

      {confirmUrl && (
        <div className="rounded-2xl border border-sky-400/50 bg-sky-500/10 p-4 space-y-3">
          <p className="text-xs font-semibold text-[var(--fg-primary)]">
            Confirm opening external URL?
          </p>
          <p className="break-all text-[11px] font-mono-tech text-sky-600 dark:text-cyan-300">
            {confirmUrl}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                window.open(confirmUrl, '_blank', 'noopener,noreferrer');
                setConfirmUrl(null);
              }}
              className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Yes, Open Link
            </button>
            <button
              type="button"
              onClick={() => setConfirmUrl(null)}
              className="cam-subsurface rounded-xl px-3.5 py-1.5 text-xs text-[var(--fg-primary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
