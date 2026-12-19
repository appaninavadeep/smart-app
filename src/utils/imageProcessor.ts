import { jsPDF } from 'jspdf';
import type { EnhancementMode, ScannedPage } from '@/types';

export interface ProcessOptions {
  mode: EnhancementMode;
  rotation?: number;
  contrast?: number;   // -50 to 100
  brightness?: number; // -50 to 50
  sharpen?: boolean;
  crop?: { x: number; y: number; width: number; height: number }; // 0..1 normalized
}

/**
 * High-speed local document enhancement engine using HTML5 Canvas pixel filters.
 * Supports Original, Document Color (white-balance boost), Grayscale, and Black & White adaptive thresholding.
 */
export async function processDocumentImage(
  sourceDataUrl: string,
  options: ProcessOptions
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(sourceDataUrl);
  const rotation = ((options.rotation ?? 0) % 360 + 360) % 360;

  // Apply normalized crop first
  const cx = Math.max(0, Math.min(1, options.crop?.x ?? 0)) * img.width;
  const cy = Math.max(0, Math.min(1, options.crop?.y ?? 0)) * img.height;
  const cw = Math.max(10, Math.min(img.width - cx, (options.crop?.width ?? 1) * img.width));
  const ch = Math.max(10, Math.min(img.height - cy, (options.crop?.height ?? 1) * img.height));

  // Cap processing dimension at 1800px for crisp A4 PDFs + smooth mobile speed
  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(cw, ch));
  const drawW = Math.round(cw * scale);
  const drawH = Math.round(ch * scale);

  const canvas = document.createElement('canvas');
  const isRotatedSide = rotation === 90 || rotation === 270;
  canvas.width = isRotatedSide ? drawH : drawW;
  canvas.height = isRotatedSide ? drawW : drawH;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, cx, cy, cw, ch, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (options.mode !== 'original' || options.contrast || options.brightness || options.sharpen) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    const contrastVal = (options.contrast ?? 0) + (options.mode === 'color' ? 28 : options.mode === 'grayscale' ? 22 : 0);
    const brightnessVal = (options.brightness ?? 0) + (options.mode === 'color' ? 14 : 0);
    const factor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));

    if (options.mode === 'bw') {
      // Compute integral luminance for fast adaptive thresholding (Sauvola-inspired local mean)
      const w = canvas.width;
      const h = canvas.height;
      const gray = new Uint8ClampedArray(w * h);
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        gray[p] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      }

      const blockSize = Math.max(15, Math.round(Math.min(w, h) / 28));
      const half = Math.floor(blockSize / 2);
      const integral = new Float64Array((w + 1) * (h + 1));

      for (let y = 0; y < h; y++) {
        let rowSum = 0;
        for (let x = 0; x < w; x++) {
          rowSum += gray[y * w + x];
          integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
        }
      }

      const bias = 12 - (options.contrast ?? 0) * 0.12;
      for (let y = 0; y < h; y++) {
        const y1 = Math.max(0, y - half);
        const y2 = Math.min(h - 1, y + half);
        for (let x = 0; x < w; x++) {
          const x1 = Math.max(0, x - half);
          const x2 = Math.min(w - 1, x + half);
          const count = (x2 - x1 + 1) * (y2 - y1 + 1);
          const sum =
            integral[(y2 + 1) * (w + 1) + (x2 + 1)] -
            integral[y1 * (w + 1) + (x2 + 1)] -
            integral[(y2 + 1) * (w + 1) + x1] +
            integral[y1 * (w + 1) + x1];
          const mean = sum / count;
          const idx = (y * w + x) * 4;
          const val = gray[y * w + x] + brightnessVal < mean - bias ? 18 : 255;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
        }
      }
    } else {
      for (let i = 0; i < data.length; i += 4) {
        let r = factor * (data[i] - 128) + 128 + brightnessVal;
        let g = factor * (data[i + 1] - 128) + 128 + brightnessVal;
        let b = factor * (data[i + 2] - 128) + 128 + brightnessVal;

        if (options.mode === 'grayscale') {
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          r = g = b = luma;
        } else if (options.mode === 'color') {
          // Mild document paper whitening for highlights
          const avg = (r + g + b) / 3;
          if (avg > 195) {
            r += (255 - r) * 0.35;
            g += (255 - g) * 0.35;
            b += (255 - b) * 0.35;
          }
        }

        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (options.sharpen && options.mode !== 'bw') {
      applySharpen(ctx, canvas.width, canvas.height);
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    width: canvas.width,
    height: canvas.height,
  };
}

function applySharpen(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  // Mild unsharp mask kernel
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          s[i + c] * 1.6 -
          s[i - 4 + c] * 0.15 -
          s[i + 4 + c] * 0.15 -
          s[i - w * 4 + c] * 0.15 -
          s[i + w * 4 + c] * 0.15;
        d[i + c] = Math.max(0, Math.min(255, val));
      }
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(dst, 0, 0);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load captured image.'));
    img.src = src;
  });
}

/**
 * Generates a clean, properly oriented A4 PDF Blob from one or more scanned pages.
 */
export async function generateA4PdfBlob(pages: ScannedPage[], title: string): Promise<Blob> {
  if (!pages.length) throw new Error('Add at least one page before generating a PDF.');

  const first = pages[0];
  const isFirstLandscape = first.width > first.height;
  const doc = new jsPDF({
    orientation: isFirstLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.setProperties({
    title,
    creator: 'SMART LIFE HUB Document Scanner',
    subject: 'Scanned Document',
  });

  pages.forEach((page, idx) => {
    const landscape = page.width > page.height;
    if (idx > 0) {
      doc.addPage('a4', landscape ? 'landscape' : 'portrait');
    }
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 8;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;

    const imgRatio = page.width / Math.max(1, page.height);
    let renderW = availW;
    let renderH = renderW / imgRatio;
    if (renderH > availH) {
      renderH = availH;
      renderW = renderH * imgRatio;
    }
    const offsetX = (pageW - renderW) / 2;
    const offsetY = (pageH - renderH) / 2;

    doc.addImage(page.processedDataUrl, 'JPEG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
  });

  return doc.output('blob');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
