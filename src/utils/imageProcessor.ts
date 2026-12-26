import { jsPDF } from 'jspdf';
import type {
  CornerPoint,
  EnhancementMode,
  PageAnnotation,
  PdfExportOptions,
  ScannedPage,
} from '@/types';

export interface ProcessOptions {
  mode: EnhancementMode;
  rotation?: number;
  contrast?: number;   // -50 to 100
  brightness?: number; // -50 to 50
  sharpness?: number;  // 0 to 100
  sharpen?: boolean;
  denoise?: boolean;
  crop?: { x: number; y: number; width: number; height: number }; // 0..1 normalized
  quality?: number;
}

export const DEFAULT_CORNERS: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

export const DEFAULT_PDF_OPTIONS: PdfExportOptions = {
  pageSize: 'a4',
  orientation: 'auto',
  marginMm: 8,
  quality: 0.88,
  compress: true,
};

/**
 * Inspects luminance edges on a lightweight downscaled canvas to estimate the 4 corners
 * of a foreground document sheet. Never fakes success: reports `detected: false` with
 * reliable manual corner defaults if contrast edges aren't clear.
 */
export async function detectDocumentCorners(
  sourceDataUrl: string
): Promise<{
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
  detected: boolean;
}> {
  const img = await loadImage(sourceDataUrl);
  const maxS = 320;
  const scale = Math.min(1, maxS / Math.max(img.width, img.height));
  const w = Math.max(32, Math.round(img.width * scale));
  const h = Math.max(32, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { corners: [...DEFAULT_CORNERS], detected: false };

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }

  // Sobel edge magnitude & quadrant extreme corners
  const edgePts: Array<{ x: number; y: number; mag: number }> = [];
  let sumMag = 0;
  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const gx =
        -gray[(y - 1) * w + (x - 1)] +
        gray[(y - 1) * w + (x + 1)] -
        2 * gray[y * w + (x - 1)] +
        2 * gray[y * w + (x + 1)] -
        gray[(y + 1) * w + (x - 1)] +
        gray[(y + 1) * w + (x + 1)];
      const gy =
        -gray[(y - 1) * w + (x - 1)] -
        2 * gray[(y - 1) * w + x] -
        gray[(y - 1) * w + (x + 1)] +
        gray[(y + 1) * w + (x - 1)] +
        2 * gray[(y + 1) * w + x] +
        gray[(y + 1) * w + (x + 1)];
      const mag = Math.hypot(gx, gy);
      sumMag += mag;
      if (mag > 95) edgePts.push({ x, y, mag });
    }
  }

  if (edgePts.length < 24 || sumMag / Math.max(1, (w * h) / 4) < 12) {
    return { corners: [...DEFAULT_CORNERS], detected: false };
  }

  // Find extremal quad corners from strong foreground edge perimeter
  let tl = edgePts[0];
  let tr = edgePts[0];
  let br = edgePts[0];
  let bl = edgePts[0];
  let minSum = Infinity;
  let maxSum = -Infinity;
  let minDiff = Infinity; // y - x -> TR
  let maxDiff = -Infinity; // y - x -> BL

  for (const pt of edgePts) {
    const s = pt.x + pt.y;
    const d = pt.y - pt.x;
    if (s < minSum) {
      minSum = s;
      tl = pt;
    }
    if (s > maxSum) {
      maxSum = s;
      br = pt;
    }
    if (d < minDiff) {
      minDiff = d;
      tr = pt;
    }
    if (d > maxDiff) {
      maxDiff = d;
      bl = pt;
    }
  }

  const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, v));
  const corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] = [
    { x: clamp01(tl.x / w), y: clamp01(tl.y / h) },
    { x: clamp01(tr.x / w), y: clamp01(tr.y / h) },
    { x: clamp01(br.x / w), y: clamp01(br.y / h) },
    { x: clamp01(bl.x / w), y: clamp01(bl.y / h) },
  ];

  // Ensure sane non-degenerate quad area (>= 15% of frame)
  const widthTop = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y);
  const heightLeft = Math.hypot(corners[3].x - corners[0].x, corners[3].y - corners[0].y);
  if (widthTop < 0.22 || heightLeft < 0.22) {
    return { corners: [...DEFAULT_CORNERS], detected: false };
  }

  return { corners, detected: true };
}

/**
 * Solves 8x8 linear system (Ax = b) for planar perspective homography matrix.
 */
function solveHomography(
  src: [CornerPoint, CornerPoint, CornerPoint, CornerPoint],
  dstW: number,
  dstH: number
): number[] {
  const dst = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH },
  ];

  // Map destination (u,v) -> source (x,y) for inverse sampling
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const u = dst[i].x;
    const v = dst[i].y;
    const x = src[i].x;
    const y = src[i].y;
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) pivot = row;
    }
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const div = A[col][col] || 1e-9;
    for (let row = col + 1; row < n; row++) {
      const f = A[row][col] / div;
      for (let k = col; k < n; k++) A[row][k] -= f * A[col][k];
      b[row] -= f * b[col];
    }
  }

  const h = new Array<number>(9).fill(0);
  h[8] = 1;
  for (let row = n - 1; row >= 0; row--) {
    let sum = b[row];
    for (let col = row + 1; col < n; col++) sum -= A[row][col] * h[col];
    h[row] = sum / (A[row][row] || 1e-9);
  }
  return h;
}

/**
 * Warps a 4-corner quadrilateral (normalized [TL, TR, BR, BL]) into a clean upright rectangle.
 */
export async function warpPerspectiveImage(
  sourceDataUrl: string,
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint]
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(sourceDataUrl);
  const srcPts: [CornerPoint, CornerPoint, CornerPoint, CornerPoint] = [
    { x: corners[0].x * img.width, y: corners[0].y * img.height },
    { x: corners[1].x * img.width, y: corners[1].y * img.height },
    { x: corners[2].x * img.width, y: corners[2].y * img.height },
    { x: corners[3].x * img.width, y: corners[3].y * img.height },
  ];

  const topW = Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y);
  const botW = Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y);
  const leftH = Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y);
  const rightH = Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y);

  let outW = Math.max(120, Math.round(Math.max(topW, botW)));
  let outH = Math.max(120, Math.round(Math.max(leftH, rightH)));
  const maxDim = 1600;
  const downscale = Math.min(1, maxDim / Math.max(outW, outH));
  outW = Math.round(outW * downscale);
  outH = Math.round(outH * downscale);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.width;
  srcCanvas.height = img.height;
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) throw new Error('Canvas unavailable.');
  sCtx.drawImage(img, 0, 0);
  const sData = sCtx.getImageData(0, 0, img.width, img.height).data;

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = outW;
  dstCanvas.height = outH;
  const dCtx = dstCanvas.getContext('2d');
  if (!dCtx) throw new Error('Canvas unavailable.');
  const dstImg = dCtx.createImageData(outW, outH);
  const dData = dstImg.data;

  const H = solveHomography(srcPts, outW, outH);
  const sw = img.width;
  const sh = img.height;

  for (let v = 0; v < outH; v++) {
    for (let u = 0; u < outW; u++) {
      const denom = H[6] * u + H[7] * v + 1;
      const sx = (H[0] * u + H[1] * v + H[2]) / denom;
      const sy = (H[3] * u + H[4] * v + H[5]) / denom;
      const di = (v * outW + u) * 4;

      if (sx >= 0 && sx < sw - 1 && sy >= 0 && sy < sh - 1) {
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;

        dData[di] = sData[i00] * w00 + sData[i10] * w10 + sData[i01] * w01 + sData[i11] * w11;
        dData[di + 1] = sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11;
        dData[di + 2] = sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11;
        dData[di + 3] = 255;
      } else {
        dData[di] = 255;
        dData[di + 1] = 255;
        dData[di + 2] = 255;
        dData[di + 3] = 255;
      }
    }
  }

  dCtx.putImageData(dstImg, 0, 0);
  return {
    dataUrl: dstCanvas.toDataURL('image/jpeg', 0.92),
    width: outW,
    height: outH,
  };
}

/**
 * High-speed local document enhancement engine using HTML5 Canvas pixel filters.
 * Supports Original, Auto Enhance, Magic Color, Grayscale, Adaptive B&W, Lighten, Darken,
 * contrast/brightness/sharpness tuning, noise reduction, rotation, and crop.
 */
export async function processDocumentImage(
  sourceDataUrl: string,
  options: ProcessOptions
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(sourceDataUrl);
  const rotation = ((options.rotation ?? 0) % 360 + 360) % 360;

  const cx = Math.max(0, Math.min(1, options.crop?.x ?? 0)) * img.width;
  const cy = Math.max(0, Math.min(1, options.crop?.y ?? 0)) * img.height;
  const cw = Math.max(10, Math.min(img.width - cx, (options.crop?.width ?? 1) * img.width));
  const ch = Math.max(10, Math.min(img.height - cy, (options.crop?.height ?? 1) * img.height));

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

  if (options.denoise) {
    applyDenoise(ctx, canvas.width, canvas.height);
  }

  const shouldAdjust =
    options.mode !== 'original' ||
    Boolean(options.contrast) ||
    Boolean(options.brightness) ||
    Boolean(options.sharpen) ||
    (options.sharpness ?? 0) > 0;

  if (shouldAdjust) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    let contrastOffset = 0;
    let brightnessOffset = 0;
    if (options.mode === 'color') {
      contrastOffset = 28;
      brightnessOffset = 14;
    } else if (options.mode === 'auto') {
      contrastOffset = 34;
      brightnessOffset = 18;
    } else if (options.mode === 'grayscale') {
      contrastOffset = 22;
    } else if (options.mode === 'lighten') {
      contrastOffset = 10;
      brightnessOffset = 36;
    } else if (options.mode === 'darken') {
      contrastOffset = 18;
      brightnessOffset = -28;
    }

    const contrastVal = Math.max(-90, Math.min(140, (options.contrast ?? 0) + contrastOffset));
    const brightnessVal = (options.brightness ?? 0) + brightnessOffset;
    const factor = (259 * (contrastVal + 255)) / (255 * Math.max(20, 259 - contrastVal));

    if (options.mode === 'bw') {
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
        } else if (options.mode === 'color' || options.mode === 'auto') {
          const avg = (r + g + b) / 3;
          const threshold = options.mode === 'auto' ? 175 : 195;
          const lift = options.mode === 'auto' ? 0.45 : 0.35;
          if (avg > threshold) {
            r += (255 - r) * lift;
            g += (255 - g) * lift;
            b += (255 - b) * lift;
          }
          if (options.mode === 'color') {
            // Subtle saturation boost for crisp ink & stamps
            r = avg + (r - avg) * 1.18;
            g = avg + (g - avg) * 1.18;
            b = avg + (b - avg) * 1.18;
          }
        }

        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
      }
    }

    ctx.putImageData(imgData, 0, 0);

    const sharpStrength =
      options.sharpness !== undefined ? options.sharpness : options.sharpen ? 45 : 0;
    if (sharpStrength > 0 && options.mode !== 'bw') {
      applySharpen(ctx, canvas.width, canvas.height, sharpStrength / 100);
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', options.quality ?? 0.88),
    width: canvas.width,
    height: canvas.height,
  };
}

function applyDenoise(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          (s[i - w * 4 - 4 + c] +
            s[i - w * 4 + c] * 2 +
            s[i - w * 4 + 4 + c] +
            s[i - 4 + c] * 2 +
            s[i + c] * 4 +
            s[i + 4 + c] * 2 +
            s[i + w * 4 - 4 + c] +
            s[i + w * 4 + c] * 2 +
            s[i + w * 4 + 4 + c]) /
          16;
        d[i + c] = val;
      }
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(dst, 0, 0);
}

function applySharpen(ctx: CanvasRenderingContext2D, w: number, h: number, intensity = 0.45) {
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  const edgeW = 0.25 * Math.max(0.2, Math.min(1.4, intensity * 1.8));
  const centerW = 1 + edgeW * 4;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          s[i + c] * centerW -
          s[i - 4 + c] * edgeW -
          s[i + 4 + c] * edgeW -
          s[i - w * 4 + c] * edgeW -
          s[i + w * 4 + c] * edgeW;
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
 * Composites page image + all editor annotations (pen, highlight, shapes, notes, date, signatures).
 */
export async function renderAnnotatedPageDataUrl(
  page: ScannedPage,
  format: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.9
): Promise<string> {
  if (!page.annotations?.length && format === 'image/jpeg' && quality >= 0.88) {
    return page.processedDataUrl;
  }

  const img = await loadImage(page.processedDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return page.processedDataUrl;

  ctx.drawImage(img, 0, 0);
  await drawAnnotationsOnCanvas(ctx, canvas.width, canvas.height, page.annotations ?? []);
  return canvas.toDataURL(format, quality);
}

async function drawAnnotationsOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  annotations: PageAnnotation[]
) {
  for (const ann of annotations) {
    ctx.save();
    if (ann.type === 'pen' && ann.points.length > 1) {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = Math.max(2, (ann.width / 100) * Math.min(w, h) * 0.25);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ann.points[0].x * w, ann.points[0].y * h);
      for (let i = 1; i < ann.points.length; i++) {
        ctx.lineTo(ann.points[i].x * w, ann.points[i].y * h);
      }
      ctx.stroke();
    } else if (ann.type === 'highlight') {
      ctx.fillStyle = ann.color;
      ctx.globalAlpha = 0.34;
      ctx.fillRect(ann.x * w, ann.y * h, ann.width * w, ann.height * h);
    } else if (ann.type === 'rect') {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.004);
      ctx.strokeRect(ann.x * w, ann.y * h, ann.width * w, ann.height * h);
    } else if (ann.type === 'circle') {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.004);
      ctx.beginPath();
      ctx.ellipse(
        (ann.x + ann.width / 2) * w,
        (ann.y + ann.height / 2) * h,
        Math.abs((ann.width / 2) * w),
        Math.abs((ann.height / 2) * h),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    } else if (ann.type === 'text' || ann.type === 'date') {
      const px = Math.max(14, Math.round((ann.fontSize / 100) * Math.min(w, h) * 0.14));
      ctx.font = `700 ${px}px sans-serif`;
      ctx.fillStyle = ann.color;
      ctx.textBaseline = 'top';
      ctx.fillText(ann.text, ann.x * w, ann.y * h);
    } else if (ann.type === 'note') {
      const px = Math.max(12, Math.round((ann.fontSize / 100) * Math.min(w, h) * 0.12));
      ctx.font = `600 ${px}px sans-serif`;
      const padX = px * 0.55;
      const boxW = Math.max(px * 5, ctx.measureText(ann.text).width + padX * 2);
      const boxH = px * 1.75;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.94)';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.fillRect(ann.x * w, ann.y * h, boxW, boxH);
      ctx.strokeRect(ann.x * w, ann.y * h, boxW, boxH);
      ctx.fillStyle = '#1e293b';
      ctx.textBaseline = 'middle';
      ctx.fillText(ann.text, ann.x * w + padX, ann.y * h + boxH / 2);
    } else if (ann.type === 'signature') {
      try {
        const sigImg = await loadImage(ann.dataUrl);
        ctx.drawImage(sigImg, ann.x * w, ann.y * h, ann.width * w, ann.height * h);
      } catch {
        // skip unloadable signature asset
      }
    }
    ctx.restore();
  }
}

/**
 * Combines front + back ID card or Passport pages onto one neat A4 portrait image.
 */
export async function generateIdSheetDataUrl(
  frontDataUrl: string,
  backDataUrl: string | null,
  modeLabel: 'ID CARD' | 'PASSPORT'
): Promise<{ dataUrl: string; width: number; height: number }> {
  const w = 1240;
  const h = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(`${modeLabel} COPY · GENERATED LOCALLY`, 72, 76);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, 98);
  ctx.lineTo(w - 72, 98);
  ctx.stroke();

  const drawSlot = async (dataUrl: string, slotTop: number, slotMaxH: number, caption: string) => {
    const img = await loadImage(dataUrl);
    const maxW = w - 180;
    const ratio = img.width / Math.max(1, img.height);
    let rw = maxW;
    let rh = rw / ratio;
    if (rh > slotMaxH) {
      rh = slotMaxH;
      rw = rh * ratio;
    }
    const dx = (w - rw) / 2;
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(caption, dx, slotTop - 14);
    ctx.drawImage(img, dx, slotTop, rw, rh);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(dx, slotTop, rw, rh);
  };

  await drawSlot(frontDataUrl, 165, backDataUrl ? 640 : 1380, 'FRONT SIDE');
  if (backDataUrl) {
    await drawSlot(backDataUrl, 960, 640, 'BACK SIDE');
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: w, height: h };
}

/**
 * Generates a configurable PDF Blob (A4, A3, Letter, or Original; Portrait/Landscape/Auto; margins & compression).
 */
export async function generateConfiguredPdfBlob(
  pages: ScannedPage[],
  title: string,
  opts: PdfExportOptions = DEFAULT_PDF_OPTIONS
): Promise<Blob> {
  if (!pages.length) throw new Error('Add at least one page before generating a PDF.');

  const formatFor = (page: ScannedPage): string | [number, number] => {
    if (opts.pageSize === 'original') {
      // Convert px (assuming 150 DPI print baseline) to mm
      return [Math.max(50, Math.round((page.width / 150) * 25.4)), Math.max(50, Math.round((page.height / 150) * 25.4))];
    }
    return opts.pageSize;
  };

  const orientFor = (page: ScannedPage): 'portrait' | 'landscape' => {
    if (opts.orientation === 'portrait' || opts.orientation === 'landscape') return opts.orientation;
    return page.width > page.height ? 'landscape' : 'portrait';
  };

  const first = pages[0];
  const doc = new jsPDF({
    orientation: orientFor(first),
    unit: 'mm',
    format: formatFor(first),
    compress: opts.compress,
  });

  doc.setProperties({
    title,
    creator: 'ZENVORA Document Scanner',
    subject: 'Scanned Document',
  });

  for (let idx = 0; idx < pages.length; idx++) {
    const page = pages[idx];
    if (idx > 0) {
      doc.addPage(formatFor(page), orientFor(page));
    }
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = Math.max(0, Math.min(24, opts.marginMm));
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

    const compositeUrl = await renderAnnotatedPageDataUrl(page, 'image/jpeg', opts.quality);
    doc.addImage(compositeUrl, 'JPEG', offsetX, offsetY, renderW, renderH, undefined, opts.compress ? 'FAST' : 'NONE');
  }

  return doc.output('blob');
}

export async function generateA4PdfBlob(pages: ScannedPage[], title: string): Promise<Blob> {
  return generateConfiguredPdfBlob(pages, title, DEFAULT_PDF_OPTIONS);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
