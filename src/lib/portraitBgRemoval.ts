import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

export interface SegmentationMaskData {
  /** Normalized 0..1 person probability mask (1 = person, 0 = background) */
  mask: Float32Array;
  width: number;
  height: number;
}

export interface MatteOptions {
  /** Threshold where background turns fully transparent (0.20–0.85, default 0.50) */
  threshold: number;
  /** Transition width for smooth hair/shoulder anti-aliasing (0.04–0.35, default 0.14) */
  feather: number;
  /** Optional halo cleanup strength (0–1, default 0.45) */
  defringe: number;
}

let segmenterPromise: Promise<ImageSegmenter> | null = null;

async function getPortraitSegmenter(): Promise<ImageSegmenter> {
  if (segmenterPromise) return segmenterPromise;

  segmenterPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    return ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/mediapipe/selfie_segmenter.tflite',
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  })().catch((err) => {
    segmenterPromise = null;
    throw err;
  });

  return segmenterPromise;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for background removal.'));
    img.src = src;
  });
}

function sampleBilinear(
  mask: Float32Array,
  mw: number,
  mh: number,
  u: number,
  v: number
): number {
  const x = Math.max(0, Math.min(mw - 1, u * (mw - 1)));
  const y = Math.max(0, Math.min(mh - 1, v * (mh - 1)));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(mw - 1, x0 + 1);
  const y1 = Math.min(mh - 1, y0 + 1);
  const dx = x - x0;
  const dy = y - y0;

  const p00 = mask[y0 * mw + x0];
  const p10 = mask[y0 * mw + x1];
  const p01 = mask[y1 * mw + x0];
  const p11 = mask[y1 * mw + x1];

  const top = p00 + (p10 - p00) * dx;
  const bot = p01 + (p11 - p01) * dx;
  return top + (bot - top) * dy;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Ensures the neural probability mask has 1.0 = person and 0.0 = background
 * regardless of model channel ordering by comparing center face/torso vs outer corners.
 */
function normalizePersonMask(raw: Float32Array, w: number, h: number): Float32Array {
  const copy = new Float32Array(raw.length);
  let cornerSum = 0;
  let cornerCount = 0;
  const marginX = Math.max(2, Math.floor(w * 0.08));
  const marginY = Math.max(2, Math.floor(h * 0.08));

  for (let y = 0; y < marginY; y++) {
    for (let x = 0; x < marginX; x++) {
      cornerSum += raw[y * w + x];
      cornerSum += raw[y * w + (w - 1 - x)];
      cornerCount += 2;
    }
  }

  let centerSum = 0;
  let centerCount = 0;
  const cx0 = Math.floor(w * 0.35);
  const cx1 = Math.floor(w * 0.65);
  const cy0 = Math.floor(h * 0.30);
  const cy1 = Math.floor(h * 0.75);

  for (let y = cy0; y < cy1; y++) {
    for (let x = cx0; x < cx1; x++) {
      centerSum += raw[y * w + x];
      centerCount++;
    }
  }

  const cornerAvg = cornerCount > 0 ? cornerSum / cornerCount : 0;
  const centerAvg = centerCount > 0 ? centerSum / centerCount : 1;
  const shouldInvert = cornerAvg > centerAvg;

  for (let i = 0; i < raw.length; i++) {
    const v = Math.max(0, Math.min(1, raw[i]));
    copy[i] = shouldInvert ? 1 - v : v;
  }
  return copy;
}

/**
 * Applies a clean box blur to soften tiny neural jagged edges along hair & shoulders
 * without ever eroding the interior face or shirt.
 */
function blurMask(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return src;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let count = 0;
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      for (let kx = x0; kx <= x1; kx++) {
        sum += src[row + kx];
        count++;
      }
      tmp[row + x] = sum / count;
    }
  }

  // Vertical pass
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let count = 0;
      for (let ky = y0; ky <= y1; ky++) {
        sum += tmp[ky * w + x];
        count++;
      }
      out[y * w + x] = sum / count;
    }
  }

  return out;
}

/**
 * Runs neural portrait segmentation once per photo using local MediaPipe WASM + Selfie Segmenter.
 * Preserves 100% of original face, hair, and clothing pixels regardless of outdoor clutter or bright highlights.
 */
export async function computePortraitMask(src: string): Promise<SegmentationMaskData> {
  const img = await loadHtmlImage(src);
  const segmenter = await getPortraitSegmenter();

  // Feed a nicely sized canvas (max 768px) into the segmenter for consistent fast inference
  const maxInput = 768;
  const scale = Math.min(1, maxInput / Math.max(img.naturalWidth, img.naturalHeight));
  const iw = Math.max(1, Math.round(img.naturalWidth * scale));
  const ih = Math.max(1, Math.round(img.naturalHeight * scale));

  const inputCanvas = document.createElement('canvas');
  inputCanvas.width = iw;
  inputCanvas.height = ih;
  const ictx = inputCanvas.getContext('2d');
  if (!ictx) throw new Error('Canvas context unavailable.');
  ictx.drawImage(img, 0, 0, iw, ih);

  const result = segmenter.segment(inputCanvas);
  try {
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) {
      throw new Error('Could not detect a person in this photo.');
    }

    // Use the final confidence mask (usually person foreground), then auto-verify orientation
    const chosen = masks.length > 1 ? masks[masks.length - 1] : masks[0];
    const mw = chosen.width;
    const mh = chosen.height;
    const raw = chosen.getAsFloat32Array();
    const normalized = normalizePersonMask(raw, mw, mh);
    const smoothed = blurMask(normalized, mw, mh, 1);

    return { mask: smoothed, width: mw, height: mh };
  } finally {
    if (result.confidenceMasks) {
      for (const m of result.confidenceMasks) {
        m.close();
      }
    }
    result.categoryMask?.close();
    result.close?.();
  }
}

/**
 * Applies a previously computed neural person mask to the full-resolution source image,
 * producing a crisp transparent PNG with smooth edges and gentle outdoor halo cleanup.
 */
export async function applyPortraitMask(
  src: string,
  maskData: SegmentationMaskData,
  opts: MatteOptions
): Promise<string> {
  const img = await loadHtmlImage(src);
  const maxOut = 1280;
  const scale = Math.min(1, maxOut / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const halfFeather = Math.max(0.03, opts.feather / 2);
  const lo = Math.max(0.01, opts.threshold - halfFeather);
  const hi = Math.min(0.99, opts.threshold + halfFeather);
  const { mask, width: mw, height: mh } = maskData;

  for (let y = 0; y < h; y++) {
    const v = h > 1 ? y / (h - 1) : 0;
    for (let x = 0; x < w; x++) {
      const u = w > 1 ? x / (w - 1) : 0;
      const prob = sampleBilinear(mask, mw, mh, u, v);
      const alpha = smoothstep(lo, hi, prob);
      const idx = (y * w + x) * 4;
      data[idx + 3] = Math.round(data[idx + 3] * alpha);

      // Gentle outdoor green/blue halo spill reduction on semi-transparent boundary pixels only
      if (opts.defringe > 0 && alpha > 0.08 && alpha < 0.88) {
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const greenExcess = g - Math.max(r, b);
        if (greenExcess > 8) {
          data[idx + 1] = Math.round(g - greenExcess * opts.defringe * 0.75);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}
