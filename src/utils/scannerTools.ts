import type { PdfExportOptions, ScannedPage } from '@/types';
import { DEFAULT_PDF_OPTIONS, renderAnnotatedPageDataUrl } from './imageProcessor';

export interface OcrLanguageOption {
  code: string;
  label: string;
}

export const OCR_LANGUAGES: OcrLanguageOption[] = [
  { code: 'eng', label: 'English' },
  { code: 'hin', label: 'Hindi (हिन्दी)' },
  { code: 'kan', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'tel', label: 'Telugu (తెలుగు)' },
  { code: 'mal', label: 'Malayalam (മലയാളം)' },
  { code: 'eng+hin', label: 'English + Hindi' },
  { code: 'eng+kan', label: 'English + Kannada' },
  { code: 'eng+tel', label: 'English + Telugu' },
  { code: 'eng+mal', label: 'English + Malayalam' },
];

/**
 * Lazy-loaded browser-side OCR using Tesseract.js Web Workers.
 * Keeps private documents inside the browser with progress reporting.
 */
export async function runOcrOnImage(
  imageDataUrl: string,
  lang = 'eng',
  onProgress?: (pct: number, status: string) => void
): Promise<string> {
  onProgress?.(5, 'Loading OCR engine...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(lang, 1, {
    logger: (m: { status?: string; progress?: number }) => {
      if (typeof m.progress === 'number') {
        onProgress?.(Math.min(99, Math.round(m.progress * 100)), m.status ?? 'Recognizing...');
      }
    },
  });
  try {
    const { data } = await worker.recognize(imageDataUrl);
    onProgress?.(100, 'Complete');
    return (data.text ?? '').trim();
  } finally {
    await worker.terminate();
  }
}

/**
 * Imports an existing PDF into Scanner page image data URLs + extracts embedded text if present.
 */
export async function importPdfPagesAndText(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<{
  pages: Array<{ dataUrl: string; width: number; height: number }>;
  extractedText: string;
}> {
  const [pdfjsLib, workerUrlMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const total = Math.min(pdf.numPages, 30);
  const pages: Array<{ dataUrl: string; width: number; height: number }> = [];
  const textBlocks: string[] = [];

  for (let p = 1; p <= total; p++) {
    onProgress?.(p, total);
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.65 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      pages.push({
        dataUrl: canvas.toDataURL('image/jpeg', 0.9),
        width: canvas.width,
        height: canvas.height,
      });
    }

    try {
      const content = await page.getTextContent();
      const lineStr = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (lineStr) textBlocks.push(`--- Page ${p} ---\n${lineStr}`);
    } catch {
      // Ignore PDFs without selectable text layers; user can run Tesseract OCR on rendered pages.
    }
  }

  return { pages, extractedText: textBlocks.join('\n\n') };
}

/**
 * Generates an annotated/signed PDF directly via pdf-lib (supporting A4, A3, Letter, Original & compression).
 */
export async function generateAnnotatedPdfWithPdfLib(
  pages: ScannedPage[],
  title: string,
  opts: PdfExportOptions = DEFAULT_PDF_OPTIONS
): Promise<Blob> {
  if (!pages.length) throw new Error('No pages to export.');
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(title);
  pdfDoc.setCreator('Zenvora Document Scanner');

  const sizePoints = (page: ScannedPage): [number, number] => {
    let wPt = 595.28;
    let hPt = 841.89;
    if (opts.pageSize === 'a3') {
      wPt = 841.89;
      hPt = 1190.55;
    } else if (opts.pageSize === 'letter') {
      wPt = 612;
      hPt = 792;
    } else if (opts.pageSize === 'original') {
      wPt = (page.width / 150) * 72;
      hPt = (page.height / 150) * 72;
    }
    const wantLandscape =
      opts.orientation === 'landscape' ||
      (opts.orientation === 'auto' && page.width > page.height);
    return wantLandscape && wPt < hPt
      ? [hPt, wPt]
      : !wantLandscape && wPt > hPt
      ? [hPt, wPt]
      : [wPt, hPt];
  };

  for (const page of pages) {
    const [pW, pH] = sizePoints(page);
    const pdfPage = pdfDoc.addPage([pW, pH]);
    const compositeUrl = await renderAnnotatedPageDataUrl(page, 'image/jpeg', opts.quality);
    const base64 = compositeUrl.split(',')[1] ?? '';
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const embedded = await pdfDoc.embedJpg(bytes);

    const marginPt = Math.max(0, Math.min(24, opts.marginMm)) * 2.83465;
    const availW = pW - marginPt * 2;
    const availH = pH - marginPt * 2;
    const ratio = embedded.width / Math.max(1, embedded.height);
    let drawW = availW;
    let drawH = drawW / ratio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * ratio;
    }
    pdfPage.drawImage(embedded, {
      x: (pW - drawW) / 2,
      y: (pH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: opts.compress });
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

/**
 * Decodes QR code from an HTMLCanvasElement or ImageData using native BarcodeDetector
 * when supported, or lazy-loaded jsQR across all browsers (Firefox, Safari, Chrome).
 */
export async function decodeQrFromCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  // Prefer native BarcodeDetector when available
  const Detector = (window as unknown as {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => {
      detect: (src: HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
    };
  }).BarcodeDetector;

  if (Detector) {
    try {
      const detector = new Detector({ formats: ['qr_code'] });
      const results = await detector.detect(canvas);
      const val = results.find((r) => Boolean(r.rawValue))?.rawValue;
      if (val) return val;
    } catch {
      // Fall back to jsQR cleanly
    }
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import('jsqr');
  const code = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code?.data ?? null;
}

export async function decodeQrFromImageSource(src: string): Promise<string | null> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load QR image.'));
    el.src = src;
  });
  const maxDim = 1200;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(64, Math.round(img.width * scale));
  canvas.height = Math.max(64, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return decodeQrFromCanvas(canvas);
}

/* -------------------------------------------------------------------------- */
/* SHA-256 PIN LOCK FOR PRIVATE SCANNER VAULT DOCUMENTS                       */
/* -------------------------------------------------------------------------- */
const PIN_STORAGE_KEY = 'slh_scanner_pin_sha256';
const PIN_SALT = 'slh::vault::pin::v1';

async function sha256Hex(input: string): Promise<string> {
  if (crypto?.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic non-plaintext digest when subtle is unavailable on insecure http origin
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

export function hasScannerPin(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function setScannerPin(pin: string): Promise<void> {
  const clean = pin.trim();
  if (clean.length < 4) throw new Error('PIN must be at least 4 digits/characters.');
  const hash = await sha256Hex(`${PIN_SALT}:${clean}`);
  localStorage.setItem(PIN_STORAGE_KEY, hash);
}

export async function verifyScannerPin(pin: string): Promise<boolean> {
  const stored = localStorage.getItem(PIN_STORAGE_KEY);
  if (!stored) return true;
  const hash = await sha256Hex(`${PIN_SALT}:${pin.trim()}`);
  return hash === stored;
}

export function clearScannerPin(): void {
  localStorage.removeItem(PIN_STORAGE_KEY);
}
