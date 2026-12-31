import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  AlertTriangle,
  Brush,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eraser,
  Eye,
  FolderOpen,
  Grid,
  Hand,
  Maximize2,
  Minus,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  RotateCw,
  ScanFace,
  Sparkles,
  SunMedium,
  Trash2,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PhoneConnectModal, type IncomingPhonePhoto } from './PhoneConnectModal';
import {
  applyPortraitMask,
  computePortraitMask,
  type SegmentationMaskData,
} from '../../../lib/portraitBgRemoval';

type StudioTool = 'move' | 'eraser' | 'heal' | 'brush' | 'restore' | 'dodge';
type AutoRetouchPreset = 'light' | 'natural' | 'strong';
type BeautifyPreset = 'studio' | 'warm' | 'crisp' | 'classic' | 'bw';
type SheetId = 'a4' | '4x6' | '5x7' | '6x8';
type OrientationMode = 'auto' | 'portrait' | 'landscape';
type PreviewTab = 'layout' | 'border' | 'label';
type CropPresetId = 'india' | 'us' | 'pan' | 'stamp' | 'id' | 'custom';

interface CropPreset {
  id: CropPresetId;
  label: string;
  widthMm: number;
  heightMm: number;
}

interface SheetPreset {
  id: SheetId;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
}

interface PhotoItem {
  id: string;
  name: string;
  originalSrc: string;
  naturalW: number;
  naturalH: number;
  workingSrc: string;
  bgRemoved: boolean;
  maskData?: SegmentationMaskData;
  undoStack: string[];
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  selected: boolean;
  cornerColor: string;
}

const CROP_PRESETS: CropPreset[] = [
  { id: 'india', label: 'India Passport (35 × 45 mm)', widthMm: 35, heightMm: 45 },
  { id: 'us', label: 'US Visa / Passport (2 × 2 in)', widthMm: 50.8, heightMm: 50.8 },
  { id: 'pan', label: 'PAN Card (25 × 35 mm)', widthMm: 25, heightMm: 35 },
  { id: 'stamp', label: 'Stamp Size (20 × 25 mm)', widthMm: 20, heightMm: 25 },
  { id: 'id', label: 'ID Card Portrait (30 × 40 mm)', widthMm: 30, heightMm: 40 },
  { id: 'custom', label: 'Custom Size (mm)', widthMm: 35, heightMm: 45 },
];

const SHEET_PRESETS: SheetPreset[] = [
  { id: 'a4', label: 'A4 Sheet (210 × 297 mm)', shortLabel: 'A4 Sheet (210 × 297...)', widthMm: 210, heightMm: 297 },
  { id: '4x6', label: '4×6 Photo Paper (102 × 152 mm)', shortLabel: '4×6 in (102 × 152...)', widthMm: 101.6, heightMm: 152.4 },
  { id: '5x7', label: '5×7 Photo Paper (127 × 178 mm)', shortLabel: '5×7 in (127 × 178...)', widthMm: 127, heightMm: 177.8 },
  { id: '6x8', label: '6×8 Photo Paper (152 × 203 mm)', shortLabel: '6×8 in (152 × 203...)', widthMm: 152.4, heightMm: 203.2 },
];

const BG_SWATCHES = [
  { color: '#ffffff', label: 'White' },
  { color: '#38bdf8', label: 'Sky Blue' },
  { color: '#14b8a6', label: 'Teal' },
  { color: '#2563eb', label: 'Royal Blue' },
  { color: '#4f46e5', label: 'Indigo' },
  { color: '#84cc16', label: 'Lime' },
  { color: '#10b981', label: 'Emerald' },
  { color: '#ef4444', label: 'Red' },
  { color: '#ec4899', label: 'Pink' },
  { color: '#8b5cf6', label: 'Violet' },
];

const BEAUTIFY_PRESETS: Record<
  BeautifyPreset,
  { label: string; brightness: number; contrast: number; saturation: number; warmth: number; grayscale?: boolean }
> = {
  studio: { label: 'Studio', brightness: 6, contrast: 8, saturation: 6, warmth: 0 },
  warm: { label: 'Warm', brightness: 5, contrast: 4, saturation: 12, warmth: 18 },
  crisp: { label: 'Crisp', brightness: 2, contrast: 18, saturation: 10, warmth: -4 },
  classic: { label: 'Classic', brightness: 0, contrast: 6, saturation: -14, warmth: 8 },
  bw: { label: 'B&W', brightness: 4, contrast: 16, saturation: -100, warmth: 0, grayscale: true },
};

const TOOL_HINTS: Record<StudioTool, { title: string; detail: string }> = {
  move: { title: 'Pan and reposition portrait on canvas', detail: 'Click & drag to pan • Scroll to zoom' },
  eraser: { title: 'Erase remaining background pixels', detail: 'Drag over unwanted edges to reveal backdrop' },
  heal: { title: 'Soften blemishes & rough skin spots', detail: 'Lightly dab areas to smooth tone' },
  brush: { title: 'Paint selected background colour', detail: 'Drag around hair or shoulders to clean edges' },
  restore: { title: 'Restore original image pixels', detail: 'Paint back areas removed by mistake' },
  dodge: { title: 'Brighten shadows gently (Dodge)', detail: 'Drag over dark areas to lift exposure' },
};

function createPlaceholderPortraitDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="720" viewBox="0 0 560 720">
    <rect width="560" height="720" fill="#ffffff" fill-opacity="0"/>
    <path d="M90 720 C90 545 170 495 280 495 C390 495 470 545 470 720 Z" fill="#182338"/>
    <path d="M236 495 L280 610 L324 495 Z" fill="#f8fafc"/>
    <polygon points="280,536 266,558 280,582 294,558" fill="#e11d48"/>
    <polygon points="270,572 290,572 297,685 280,710 263,685" fill="#dc2626"/>
    <rect x="244" y="428" width="72" height="86" rx="18" fill="#fde3c4"/>
    <ellipse cx="164" cy="316" rx="18" ry="30" fill="#f9d5ae"/>
    <ellipse cx="396" cy="316" rx="18" ry="30" fill="#f9d5ae"/>
    <ellipse cx="280" cy="306" rx="116" ry="148" fill="#fee7ca"/>
    <path d="M168 260 C166 154 226 118 280 118 C340 118 394 156 392 262 C360 228 202 228 168 260 Z" fill="#1d1b18"/>
    <path d="M204 282 Q232 272 254 280" stroke="#2c2420" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M306 280 Q328 272 356 282" stroke="#2c2420" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="232" cy="308" rx="10" ry="7" fill="#334155"/>
    <ellipse cx="328" cy="308" rx="10" ry="7" fill="#334155"/>
    <path d="M280 318 L274 358 Q280 364 286 358" stroke="#e4b78a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M244 392 Q280 418 316 392" stroke="#a3a8b5" stroke-width="5" fill="none" stroke-linecap="round"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const PLACEHOLDER_PORTRAIT = createPlaceholderPortraitDataUrl();

function makePhotoId(): string {
  return `PH-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sampleCornerColor(img: HTMLImageElement): string {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 40;
  const ctx = c.getContext('2d');
  if (!ctx) return '#ffffff';
  ctx.drawImage(img, 0, 0, 40, 40);
  const pts = [
    [2, 2],
    [37, 2],
    [2, 18],
    [37, 18],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [x, y] of pts) {
    const d = ctx.getImageData(x, y, 1, 1).data;
    r += d[0];
    g += d[1];
    b += d[2];
  }
  return rgbToHex(r / pts.length, g / pts.length, b / pts.length);
}

function buildFilterString(opts: {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  beautify: BeautifyPreset;
  skinSmooth: number;
}): string {
  const b = 100 + opts.brightness;
  const c = 100 + opts.contrast;
  const s = Math.max(0, 100 + opts.saturation);
  const sepia = opts.warmth > 0 ? opts.warmth * 0.65 : 0;
  const hue = opts.warmth < 0 ? opts.warmth * 0.25 : 0;
  const gs = BEAUTIFY_PRESETS[opts.beautify].grayscale ? 100 : 0;
  const softContrast = opts.skinSmooth > 0 ? 100 - opts.skinSmooth * 0.08 : 100;
  return `brightness(${b}%) contrast(${(c * softContrast) / 100}%) saturate(${s}%) sepia(${sepia}%) hue-rotate(${hue}deg) grayscale(${gs}%)`;
}

function computeImagePlacement(
  imgW: number,
  imgH: number,
  canvasW: number,
  canvasH: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
  rotation: number
) {
  const isRotated = rotation % 180 !== 0;
  const effW = isRotated ? imgH : imgW;
  const effH = isRotated ? imgW : imgH;
  const coverScale = Math.max(canvasW / effW, canvasH / effH);
  const drawW = imgW * coverScale * zoom;
  const drawH = imgH * coverScale * zoom;
  return {
    drawW,
    drawH,
    centerX: canvasW / 2 + offsetX,
    centerY: canvasH / 2 + offsetY,
  };
}

export function PhotoStudioWorkstation() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Loaded image object cache for instant smooth panning & brush strokes
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activePaintLayerRef = useRef<HTMLCanvasElement | null>(null);
  const originalLayerRef = useRef<HTMLImageElement | null>(null);
  const isPointerDownRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const didStrokeModifyRef = useRef(false);

  // Photo queue
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);

  // Accordion states
  const [openPhotoSec, setOpenPhotoSec] = useState(true);
  const [openEnhanceSec, setOpenEnhanceSec] = useState(true);
  const [openMoreEnhance, setOpenMoreEnhance] = useState(false);
  const [openCropSec, setOpenCropSec] = useState(false);

  // Background & Crop
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [keepOriginalBg, setKeepOriginalBg] = useState(false);
  const [maskThreshold, setMaskThreshold] = useState(50);
  const [maskFeather, setMaskFeather] = useState(14);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [cropPresetId, setCropPresetId] = useState<CropPresetId>('india');
  const [customWidthMm, setCustomWidthMm] = useState(35);
  const [customHeightMm, setCustomHeightMm] = useState(45);

  // Enhance sliders — start clean & neutral so bright/outdoor faces stay faithful
  const [retouchPreset, setRetouchPreset] = useState<AutoRetouchPreset | null>(null);
  const [beautify, setBeautify] = useState<BeautifyPreset>('studio');
  const [skinSmooth, setSkinSmooth] = useState(0);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [warmth, setWarmth] = useState(0);

  // Stage / Tool options
  const [activeTool, setActiveTool] = useState<StudioTool>('move');
  const [showOriginal, setShowOriginal] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [viewZoom, setViewZoom] = useState(1);
  const [brushSize, setBrushSize] = useState(18);
  const [brushHardness, setBrushHardness] = useState(75);
  const [brushOpacity, setBrushOpacity] = useState(100);

  // Print preview settings
  const [sheetId, setSheetId] = useState<SheetId>('a4');
  const [copies, setCopies] = useState(3);
  const [columns, setColumns] = useState(3);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('layout');
  const [orientation, setOrientation] = useState<OrientationMode>('auto');
  const [fillSheet, setFillSheet] = useState(false);
  const [gapMm, setGapMm] = useState(3);
  const [marginMm, setMarginMm] = useState(8);
  const [previewZoom, setPreviewZoom] = useState(1);

  // Border & Label
  const [showBorder, setShowBorder] = useState(true);
  const [borderWidthMm, setBorderWidthMm] = useState(0.3);
  const [borderColor, setBorderColor] = useState('#111827');
  const [showLabel, setShowLabel] = useState(false);
  const [labelText, setLabelText] = useState('');
  const [includeDate, setIncludeDate] = useState(true);

  // Print & Export state
  const [printSheetUrl, setPrintSheetUrl] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [renderedThumbUrls, setRenderedThumbUrls] = useState<Record<string, string>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [phoneConnectOpen, setPhoneConnectOpen] = useState(false);

  const activePhoto = useMemo(
    () => photos.find((p) => p.id === activePhotoId) ?? photos[0] ?? null,
    [photos, activePhotoId]
  );

  const selectedPhotos = useMemo(() => photos.filter((p) => p.selected), [photos]);

  const cropSize = useMemo(() => {
    if (cropPresetId === 'custom') {
      return {
        widthMm: Math.max(15, Math.min(120, customWidthMm || 35)),
        heightMm: Math.max(15, Math.min(150, customHeightMm || 45)),
      };
    }
    const found = CROP_PRESETS.find((c) => c.id === cropPresetId) ?? CROP_PRESETS[0];
    return { widthMm: found.widthMm, heightMm: found.heightMm };
  }, [cropPresetId, customWidthMm, customHeightMm]);

  const sheetPreset = useMemo(
    () => SHEET_PRESETS.find((s) => s.id === sheetId) ?? SHEET_PRESETS[0],
    [sheetId]
  );

  // Effective sheet dimensions honoring Orientation
  const sheetDims = useMemo(() => {
    const { widthMm, heightMm } = sheetPreset;
    const isLandscape =
      orientation === 'landscape' ||
      (orientation === 'auto' && columns * (cropSize.widthMm + gapMm) > Math.min(widthMm, heightMm) - marginMm * 2);
    return isLandscape
      ? { widthMm: Math.max(widthMm, heightMm), heightMm: Math.min(widthMm, heightMm), isLandscape: true }
      : { widthMm: Math.min(widthMm, heightMm), heightMm: Math.max(widthMm, heightMm), isLandscape: false };
  }, [sheetPreset, orientation, columns, cropSize.widthMm, gapMm, marginMm]);

  // Grid capacity calculation
  const labelExtraMm = showLabel ? 5.5 : 0;
  const tileW = cropSize.widthMm;
  const tileH = cropSize.heightMm + labelExtraMm;
  const usableW = Math.max(10, sheetDims.widthMm - marginMm * 2);
  const usableH = Math.max(10, sheetDims.heightMm - marginMm * 2);
  const maxColsOnSheet = Math.max(1, Math.floor((usableW + gapMm) / (tileW + gapMm)));
  const maxRowsOnSheet = Math.max(1, Math.floor((usableH + gapMm) / (tileH + gapMm)));
  const maxCapacity = maxColsOnSheet * maxRowsOnSheet;
  const effectiveCopies = fillSheet ? maxCapacity : Math.max(1, copies);
  const effectiveCols = fillSheet ? maxColsOnSheet : Math.max(1, Math.min(columns, maxColsOnSheet));
  const fittingCount = Math.min(effectiveCopies, maxCapacity);

  // Internal canvas resolution (proportional to passport aspect ratio)
  const canvasDims = useMemo(() => {
    const baseH = 540;
    const ratio = cropSize.widthMm / cropSize.heightMm;
    return { w: Math.round(baseH * ratio), h: baseH };
  }, [cropSize.widthMm, cropSize.heightMm]);

  const filterCss = useMemo(
    () =>
      buildFilterString({
        brightness,
        contrast,
        saturation,
        warmth,
        beautify,
        skinSmooth,
      }),
    [brightness, contrast, saturation, warmth, beautify, skinSmooth]
  );

  const flashNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const getCachedImage = useCallback(async (src: string): Promise<HTMLImageElement> => {
    const existing = imgCacheRef.current.get(src);
    if (existing && existing.complete) return existing;
    const loaded = await loadImage(src);
    imgCacheRef.current.set(src, loaded);
    return loaded;
  }, []);

  // Load files into multi-photo queue
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: PhotoItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const img = await loadImage(dataUrl);
      const cornerColor = sampleCornerColor(img);
      added.push({
        id: makePhotoId(),
        name: file.name.replace(/\.[^.]+$/, '') || 'Photo',
        originalSrc: dataUrl,
        naturalW: img.naturalWidth,
        naturalH: img.naturalHeight,
        workingSrc: dataUrl,
        bgRemoved: false,
        undoStack: [],
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        selected: true,
        cornerColor,
      });
      imgCacheRef.current.set(dataUrl, img);
    }
    if (added.length === 0) return;
    setPhotos((prev) => [...prev, ...added]);
    setActivePhotoId(added[0].id);
    setKeepOriginalBg(false);
    flashNotice(`Added ${added.length} photo${added.length > 1 ? 's' : ''}`);
  };

  // Receive photos uploaded live from customer's phone via QR Connect
  const handleIncomingPhonePhoto = useCallback(
    async (incoming: IncomingPhonePhoto) => {
      try {
        const img = await loadImage(incoming.dataUrl);
        const cornerColor = sampleCornerColor(img);
        imgCacheRef.current.set(incoming.dataUrl, img);

        const newItem: PhotoItem = {
          id: incoming.id,
          name: incoming.senderName ? `${incoming.senderName} - ${incoming.name}` : incoming.name,
          originalSrc: incoming.dataUrl,
          naturalW: img.naturalWidth || incoming.width,
          naturalH: img.naturalHeight || incoming.height,
          workingSrc: incoming.dataUrl,
          bgRemoved: false,
          undoStack: [],
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          rotation: 0,
          selected: true,
          cornerColor,
        };

        setPhotos((prev) => {
          if (prev.some((p) => p.id === newItem.id)) return prev;
          return [...prev, newItem];
        });
        setActivePhotoId(newItem.id);
        setKeepOriginalBg(false);
        flashNotice(`Received photo from ${incoming.senderName || 'Phone'}`);
      } catch {
        flashNotice('Could not load received phone photo');
      }
    },
    [flashNotice]
  );

  // Sync offscreen paint layer whenever active photo or workingSrc changes
  useEffect(() => {
    let cancelled = false;
    const syncLayers = async () => {
      const targetSrc = activePhoto ? activePhoto.workingSrc : PLACEHOLDER_PORTRAIT;
      const origSrc = activePhoto ? activePhoto.originalSrc : PLACEHOLDER_PORTRAIT;
      const [workingImg, origImg] = await Promise.all([getCachedImage(targetSrc), getCachedImage(origSrc)]);
      if (cancelled) return;
      const off = document.createElement('canvas');
      off.width = workingImg.naturalWidth || 560;
      off.height = workingImg.naturalHeight || 720;
      const octx = off.getContext('2d');
      if (octx) {
        octx.drawImage(workingImg, 0, 0, off.width, off.height);
      }
      activePaintLayerRef.current = off;
      originalLayerRef.current = origImg;
      setRenderTick((t) => t + 1);
    };
    void syncLayers();
    return () => {
      cancelled = true;
    };
  }, [activePhoto?.id, activePhoto?.workingSrc, activePhoto?.originalSrc, getCachedImage]);

  // Draw the live central studio canvas
  const drawMainCanvas = useCallback(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { w, h } = canvasDims;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Background fill (skip when comparing original or keep-original on an opaque image)
    if (showOriginal || keepOriginalBg) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    } else if (bgColor === 'transparent') {
      const sq = 16;
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#e2e8f0' : '#cbd5e1';
          ctx.fillRect(x, y, sq, sq);
        }
      }
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
    }

    const layer = showOriginal ? originalLayerRef.current : activePaintLayerRef.current;
    if (!layer) return;

    const lw = layer instanceof HTMLImageElement ? layer.naturalWidth || 560 : layer.width;
    const lh = layer instanceof HTMLImageElement ? layer.naturalHeight || 720 : layer.height;
    const zoom = activePhoto?.zoom ?? 1;
    const offsetX = activePhoto?.offsetX ?? 0;
    const offsetY = activePhoto?.offsetY ?? 0;
    const rotation = activePhoto?.rotation ?? 0;
    const { drawW, drawH, centerX, centerY } = computeImagePlacement(lw, lh, w, h, zoom, offsetX, offsetY, rotation);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((rotation * Math.PI) / 180);
    if (!showOriginal) {
      ctx.filter = filterCss;
    }
    ctx.drawImage(layer, -drawW / 2, -drawH / 2, drawW, drawH);

    // Subtle skin smooth soft-glow overlay when slider > 0
    if (!showOriginal && skinSmooth > 0 && activePhoto) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.26, skinSmooth / 340);
      ctx.filter = `${filterCss} blur(${(skinSmooth / 40).toFixed(1)}px)`;
      ctx.drawImage(layer, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
    ctx.restore();
  }, [activePhoto, bgColor, canvasDims, filterCss, keepOriginalBg, showOriginal, skinSmooth]);

  useEffect(() => {
    drawMainCanvas();
  }, [drawMainCanvas, renderTick]);

  // Render crisp composite thumbnail for each selected photo so thumbnails & Print Preview stay accurate
  useEffect(() => {
    let cancelled = false;
    const renderComposite = async (photo: PhotoItem | null): Promise<string> => {
      const targetW = Math.round(240 * (cropSize.widthMm / cropSize.heightMm));
      const targetH = 240;
      const c = document.createElement('canvas');
      c.width = targetW;
      c.height = targetH;
      const ctx = c.getContext('2d');
      if (!ctx) return PLACEHOLDER_PORTRAIT;

      if (!keepOriginalBg && bgColor !== 'transparent') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, targetW, targetH);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }

      const img = await getCachedImage(photo ? photo.workingSrc : PLACEHOLDER_PORTRAIT);
      const iw = img.naturalWidth || 560;
      const ih = img.naturalHeight || 720;
      const scaleFactor = targetH / canvasDims.h;
      const { drawW, drawH, centerX, centerY } = computeImagePlacement(
        iw,
        ih,
        targetW,
        targetH,
        photo?.zoom ?? 1,
        (photo?.offsetX ?? 0) * scaleFactor,
        (photo?.offsetY ?? 0) * scaleFactor,
        photo?.rotation ?? 0
      );
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(((photo?.rotation ?? 0) * Math.PI) / 180);
      ctx.filter = filterCss;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
      return c.toDataURL('image/png');
    };

    const run = async () => {
      const next: Record<string, string> = {};
      if (photos.length === 0) {
        next.__placeholder__ = await renderComposite(null);
      } else {
        for (const p of photos) {
          next[p.id] = await renderComposite(p);
        }
      }
      if (!cancelled) setRenderedThumbUrls(next);
    };
    const timer = window.setTimeout(run, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [photos, bgColor, keepOriginalBg, filterCss, cropSize.widthMm, cropSize.heightMm, canvasDims.h, getCachedImage, renderTick]);

  // Helper to update active photo fields
  const updateActivePhoto = useCallback(
    (updater: (p: PhotoItem) => PhotoItem) => {
      if (!activePhoto) return;
      setPhotos((prev) => prev.map((p) => (p.id === activePhoto.id ? updater(p) : p)));
    },
    [activePhoto]
  );

  // Convert pointer coordinates from screen to layer bitmap space
  const screenToLayerCoords = (clientX: number, clientY: number) => {
    const canvas = mainCanvasRef.current;
    const layer = activePaintLayerRef.current;
    if (!canvas || !layer) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * canvasDims.w;
    const cy = ((clientY - rect.top) / rect.height) * canvasDims.h;

    const zoom = activePhoto?.zoom ?? 1;
    const offsetX = activePhoto?.offsetX ?? 0;
    const offsetY = activePhoto?.offsetY ?? 0;
    const rotation = activePhoto?.rotation ?? 0;
    const { drawW, drawH, centerX, centerY } = computeImagePlacement(
      layer.width,
      layer.height,
      canvasDims.w,
      canvasDims.h,
      zoom,
      offsetX,
      offsetY,
      rotation
    );

    const dx = cx - centerX;
    const dy = cy - centerY;
    const rad = (-rotation * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
    const lx = (rx / drawW + 0.5) * layer.width;
    const ly = (ry / drawH + 0.5) * layer.height;
    const pxScale = layer.width / drawW;
    return { lx, ly, pxScale };
  };

  // Apply real brush stroke onto offscreen paint layer
  const applyBrushAt = (clientX: number, clientY: number) => {
    const layer = activePaintLayerRef.current;
    const orig = originalLayerRef.current;
    if (!layer || !activePhoto || activeTool === 'move') return;
    const pt = screenToLayerCoords(clientX, clientY);
    if (!pt) return;
    const ctx = layer.getContext('2d');
    if (!ctx) return;

    const radius = Math.max(2, (brushSize / 2) * pt.pxScale * 1.4);
    const opacity = brushOpacity / 100;
    const hardness = Math.max(0.05, brushHardness / 100);

    ctx.save();
    if (activeTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(pt.lx, pt.ly, radius * hardness * 0.7, pt.lx, pt.ly, radius);
      grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeTool === 'brush') {
      ctx.globalCompositeOperation = 'source-over';
      const fillCol = bgColor === 'transparent' ? '#ffffff' : bgColor;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeTool === 'restore' && orig) {
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = opacity;
      ctx.drawImage(orig, 0, 0, layer.width, layer.height);
    } else if (activeTool === 'dodge') {
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(pt.lx, pt.ly, 0, pt.lx, pt.ly, radius);
      grad.addColorStop(0, `rgba(255,255,255,${opacity * 0.08})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeTool === 'heal') {
      // Soft skin tone blur/blend dab inside circular clip
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = Math.min(0.45, opacity * 0.45);
      ctx.filter = `blur(${Math.max(2, radius * 0.25).toFixed(1)}px)`;
      ctx.drawImage(layer, 0, 0);
    }
    ctx.restore();
    didStrokeModifyRef.current = true;
    drawMainCanvas();
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activePhoto) return;
    isPointerDownRef.current = true;
    didStrokeModifyRef.current = false;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);

    if (activeTool !== 'move' && !showOriginal) {
      const layer = activePaintLayerRef.current;
      if (layer) {
        // Snapshot current workingSrc for Undo before first dab
        const snapshot = activePhoto.workingSrc;
        updateActivePhoto((p) => ({
          ...p,
          undoStack: [...p.undoStack.slice(-11), snapshot],
        }));
      }
      applyBrushAt(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDownRef.current || !lastPointerRef.current || !activePhoto) return;
    if (activeTool === 'move') {
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      const rect = mainCanvasRef.current?.getBoundingClientRect();
      const factor = rect ? canvasDims.w / rect.width : 1;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      updateActivePhoto((p) => ({
        ...p,
        offsetX: p.offsetX + dx * factor,
        offsetY: p.offsetY + dy * factor,
      }));
    } else if (!showOriginal) {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      applyBrushAt(e.clientX, e.clientY);
    }
  };

  const handlePointerUp = () => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    lastPointerRef.current = null;
    if (didStrokeModifyRef.current && activePaintLayerRef.current && activePhoto) {
      const updatedUrl = activePaintLayerRef.current.toDataURL('image/png');
      didStrokeModifyRef.current = false;
      updateActivePhoto((p) => ({ ...p, workingSrc: updatedUrl }));
    }
  };

  const handleWheelZoom = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!activePhoto) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    updateActivePhoto((p) => ({
      ...p,
      zoom: Math.max(0.4, Math.min(4, Number((p.zoom + delta).toFixed(2)))),
    }));
  };

  // Actions — Neural Portrait Segmentation (protects face, skin highlights & clothing)
  const applyCachedMask = useCallback(
    async (target: PhotoItem, thresholdPct: number, featherPct: number) => {
      if (!target.maskData) return;
      const result = await applyPortraitMask(target.originalSrc, target.maskData, {
        threshold: thresholdPct / 100,
        feather: featherPct / 100,
        defringe: 0.5,
      });
      setPhotos((list) =>
        list.map((p) => (p.id === target.id ? { ...p, workingSrc: result, bgRemoved: true } : p))
      );
    },
    []
  );

  const handleAutoRemoveBg = async () => {
    if (!activePhoto) {
      flashNotice('Open a photo first to remove its background');
      return;
    }
    setIsRemovingBg(true);
    try {
      const maskData = activePhoto.maskData ?? (await computePortraitMask(activePhoto.originalSrc));
      const result = await applyPortraitMask(activePhoto.originalSrc, maskData, {
        threshold: maskThreshold / 100,
        feather: maskFeather / 100,
        defringe: 0.5,
      });
      const prev = activePhoto.workingSrc;
      setPhotos((list) =>
        list.map((p) =>
          p.id === activePhoto.id
            ? {
                ...p,
                workingSrc: result,
                bgRemoved: true,
                maskData,
                undoStack: [...p.undoStack.slice(-11), prev],
              }
            : p
        )
      );
      setKeepOriginalBg(false);
      flashNotice('Background removed — face preserved');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Background removal failed. Please retry.';
      flashNotice(msg);
    } finally {
      setIsRemovingBg(false);
    }
  };

  // Re-apply cached AI mask instantaneously when user adjusts Edge Tightness or Softness
  useEffect(() => {
    if (!activePhoto?.bgRemoved || !activePhoto.maskData) return;
    const timer = window.setTimeout(() => {
      void applyCachedMask(activePhoto, maskThreshold, maskFeather);
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maskThreshold, maskFeather]);

  const handleUndo = () => {
    if (!activePhoto || activePhoto.undoStack.length === 0) return;
    const prev = activePhoto.undoStack[activePhoto.undoStack.length - 1];
    updateActivePhoto((p) => ({
      ...p,
      workingSrc: prev,
      undoStack: p.undoStack.slice(0, -1),
    }));
    flashNotice('Undid last stroke');
  };

  const handleResetPhotoEdits = () => {
    if (!activePhoto) return;
    updateActivePhoto((p) => ({
      ...p,
      workingSrc: p.originalSrc,
      bgRemoved: false,
      undoStack: [...p.undoStack.slice(-11), p.workingSrc],
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    }));
    flashNotice('Photo reset to original');
  };

  const applyRetouchPreset = (preset: AutoRetouchPreset) => {
    setRetouchPreset(preset);
    if (preset === 'light') {
      setSkinSmooth(15);
      setBrightness(4);
      setContrast(4);
      setSaturation(2);
    } else if (preset === 'natural') {
      setSkinSmooth(30);
      setBrightness(6);
      setContrast(8);
      setSaturation(6);
    } else {
      setSkinSmooth(52);
      setBrightness(11);
      setContrast(14);
      setSaturation(10);
    }
  };

  const applyBeautifyPreset = (preset: BeautifyPreset) => {
    setBeautify(preset);
    const cfg = BEAUTIFY_PRESETS[preset];
    setBrightness(cfg.brightness);
    setContrast(cfg.contrast);
    setSaturation(cfg.saturation);
    setWarmth(cfg.warmth);
  };

  const handleAutoFit = () => {
    setViewZoom(1);
    if (activePhoto) {
      updateActivePhoto((p) => ({ ...p, zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 }));
    }
  };

  const handleRotate = () => {
    if (!activePhoto) return;
    updateActivePhoto((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }));
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePhotoId === id) {
        setActivePhotoId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    const allSelected = photos.length > 0 && photos.every((p) => p.selected);
    setPhotos((prev) => prev.map((p) => ({ ...p, selected: !allSelected })));
  };

  const handleClearAll = () => {
    setPhotos([]);
    setActivePhotoId(null);
    setRenderedThumbUrls({});
  };

  // Build high-resolution printable / downloadable sheet on offscreen canvas
  const buildCompositeSheet = useCallback(async (): Promise<string> => {
    // 150 DPI keeps file fast & ultra-crisp for browser print/PNG (A4 ≈ 1240×1754)
    const dpi = 200;
    const mmToPx = (mm: number) => (mm / 25.4) * dpi;
    const sheetW = Math.round(mmToPx(sheetDims.widthMm));
    const sheetH = Math.round(mmToPx(sheetDims.heightMm));

    const canvas = document.createElement('canvas');
    canvas.width = sheetW;
    canvas.height = sheetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheetW, sheetH);

    const sourceList: (PhotoItem | null)[] = selectedPhotos.length > 0 ? selectedPhotos : [null];
    const tW = mmToPx(tileW);
    const tH = mmToPx(cropSize.heightMm);
    const gapPx = mmToPx(gapMm);
    const marginPx = mmToPx(marginMm);
    const labelPx = mmToPx(labelExtraMm);
    const todayStr = new Date().toLocaleDateString('en-IN');

    // Cache pre-rendered individual tile canvases
    const tileCache = new Map<string, HTMLCanvasElement>();
    for (const p of sourceList) {
      const key = p ? p.id : '__placeholder__';
      const tc = document.createElement('canvas');
      tc.width = Math.round(tW);
      tc.height = Math.round(tH);
      const tctx = tc.getContext('2d');
      if (!tctx) continue;

      if (!keepOriginalBg && bgColor !== 'transparent') {
        tctx.fillStyle = bgColor;
      } else {
        tctx.fillStyle = '#ffffff';
      }
      tctx.fillRect(0, 0, tc.width, tc.height);

      const img = await getCachedImage(p ? p.workingSrc : PLACEHOLDER_PORTRAIT);
      const iw = img.naturalWidth || 560;
      const ih = img.naturalHeight || 720;
      const scaleFactor = tc.height / canvasDims.h;
      const { drawW, drawH, centerX, centerY } = computeImagePlacement(
        iw,
        ih,
        tc.width,
        tc.height,
        p?.zoom ?? 1,
        (p?.offsetX ?? 0) * scaleFactor,
        (p?.offsetY ?? 0) * scaleFactor,
        p?.rotation ?? 0
      );
      tctx.save();
      tctx.translate(centerX, centerY);
      tctx.rotate(((p?.rotation ?? 0) * Math.PI) / 180);
      tctx.filter = filterCss;
      tctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      tctx.restore();
      tileCache.set(key, tc);
    }

    const total = fittingCount;
    const cols = effectiveCols;
    const rows = Math.ceil(total / cols);
    const gridW = cols * tW + (cols - 1) * gapPx;
    const startX = Math.max(marginPx, (sheetW - gridW) / 2);
    const startY = marginPx;

    for (let i = 0; i < total; i++) {
      const row = Math.floor(i / cols);
      if (row >= rows) break;
      const col = i % cols;
      const x = startX + col * (tW + gapPx);
      const y = startY + row * (tH + labelPx + gapPx);
      if (y + tH > sheetH - marginPx + 2) break;

      const srcItem = sourceList[i % sourceList.length];
      const tile = tileCache.get(srcItem ? srcItem.id : '__placeholder__');
      if (tile) {
        ctx.drawImage(tile, x, y, tW, tH);
      }

      if (showBorder && borderWidthMm > 0) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = Math.max(1, mmToPx(borderWidthMm));
        ctx.strokeRect(x, y, tW, tH);
      }

      if (showLabel) {
        const caption = [labelText.trim() || srcItem?.name || '', includeDate ? todayStr : '']
          .filter(Boolean)
          .join(' • ');
        if (caption) {
          ctx.fillStyle = '#111827';
          ctx.font = `600 ${Math.round(mmToPx(2.3))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(caption, x + tW / 2, y + tH + mmToPx(3.6), tW - 4);
        }
      }
    }

    return canvas.toDataURL('image/png');
  }, [
    sheetDims,
    selectedPhotos,
    tileW,
    cropSize.heightMm,
    gapMm,
    marginMm,
    labelExtraMm,
    keepOriginalBg,
    bgColor,
    getCachedImage,
    canvasDims.h,
    filterCss,
    fittingCount,
    effectiveCols,
    showBorder,
    borderWidthMm,
    borderColor,
    showLabel,
    labelText,
    includeDate,
  ]);

  const handleSaveSheetPng = async () => {
    setExporting(true);
    try {
      const url = await buildCompositeSheet();
      if (!url) return;
      const a = document.createElement('a');
      a.href = url;
      a.download = `passport-sheet-${sheetId}-${fittingCount}pcs.png`;
      a.click();
      flashNotice(`Saved ${sheetPreset.id.toUpperCase()} PNG sheet`);
    } finally {
      setExporting(false);
    }
  };

  const handleExportSinglePng = async () => {
    const srcThumb = activePhoto ? renderedThumbUrls[activePhoto.id] : renderedThumbUrls.__placeholder__;
    if (!srcThumb) return;
    setExporting(true);
    try {
      // Render crisp 300 DPI single passport PNG
      const dpi = 300;
      const w = Math.round((cropSize.widthMm / 25.4) * dpi);
      const h = Math.round((cropSize.heightMm / 25.4) * dpi);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      if (!keepOriginalBg && bgColor !== 'transparent') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }

      const img = await getCachedImage(activePhoto ? activePhoto.workingSrc : PLACEHOLDER_PORTRAIT);
      const iw = img.naturalWidth || 560;
      const ih = img.naturalHeight || 720;
      const scaleFactor = h / canvasDims.h;
      const { drawW, drawH, centerX, centerY } = computeImagePlacement(
        iw,
        ih,
        w,
        h,
        activePhoto?.zoom ?? 1,
        (activePhoto?.offsetX ?? 0) * scaleFactor,
        (activePhoto?.offsetY ?? 0) * scaleFactor,
        activePhoto?.rotation ?? 0
      );
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(((activePhoto?.rotation ?? 0) * Math.PI) / 180);
      ctx.filter = filterCss;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `${activePhoto?.name || 'passport-photo'}-${Math.round(cropSize.widthMm)}x${Math.round(cropSize.heightMm)}mm.png`;
      a.click();
      flashNotice('Exported single passport photo');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintSheet = async () => {
    setExporting(true);
    try {
      const url = await buildCompositeSheet();
      setPrintSheetUrl(url);
      window.setTimeout(() => {
        window.print();
      }, 150);
    } finally {
      setExporting(false);
    }
  };

  // Quality badge assessment
  const qualityStatus = useMemo(() => {
    if (!activePhoto) return { ok: true, text: 'Sample preview — open a photo to start' };
    const minSide = Math.min(activePhoto.naturalW, activePhoto.naturalH);
    if (minSide < 350) return { ok: false, text: 'Low resolution photo — print may look soft' };
    return { ok: true, text: 'Photo quality looks good' };
  }, [activePhoto]);

  // Mini preview photo list cycled onto sheet
  const previewTiles = useMemo(() => {
    const srcList: { id: string; url: string; name: string }[] =
      selectedPhotos.length > 0
        ? selectedPhotos.map((p) => ({
            id: p.id,
            url: renderedThumbUrls[p.id] || p.workingSrc,
            name: p.name,
          }))
        : [{ id: '__placeholder__', url: renderedThumbUrls.__placeholder__ || PLACEHOLDER_PORTRAIT, name: 'Sample' }];
    return Array.from({ length: fittingCount }, (_, i) => srcList[i % srcList.length]);
  }, [selectedPhotos, renderedThumbUrls, fittingCount]);

  const activeZoomPercent = Math.round((activePhoto?.zoom ?? 1) * viewZoom * 100);
  const sheetAspectRatio = sheetDims.widthMm / sheetDims.heightMm;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-[#081022] dark:text-slate-100 lg:flex-row">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* ==================== LEFT PANEL: CONTROLS ==================== */}
      <aside className="flex w-full shrink-0 flex-col gap-2.5 overflow-y-auto border-b border-slate-200 bg-white p-3 dark:border-[#1a2748] dark:bg-[#0c1428] lg:w-[272px] lg:border-b-0 lg:border-r">
        {/* Photo Section */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-[#1e2c52] dark:bg-[#101930]">
          <button
            type="button"
            onClick={() => setOpenPhotoSec((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            <span className="flex items-center gap-1.5">
              {openPhotoSec ? <ChevronDown className="h-3.5 w-3.5 text-blue-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
              Photo
            </span>
          </button>

          {openPhotoSec && (
            <div className="space-y-2.5 border-t border-slate-200 px-3 pb-3 pt-2.5 dark:border-[#1d2b4f]">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-2 text-[11px] font-semibold text-white shadow-sm hover:bg-[#1d4ed8]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Open Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneConnectOpen(true)}
                  title="Scan QR code so customer can send photos from their phone"
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#3b82f6] px-2 text-[11px] font-semibold text-white shadow-sm hover:bg-[#2563eb]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  From Phone
                </button>
              </div>

              <button
                type="button"
                disabled={isRemovingBg}
                onClick={handleAutoRemoveBg}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-blue-400/50 bg-blue-500/10 px-2.5 text-[11px] font-semibold text-blue-600 transition-colors hover:bg-blue-500/20 disabled:opacity-60 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {isRemovingBg ? 'Removing background…' : 'Remove Background (Auto)'}
              </button>

              {activePhoto?.bgRemoved && activePhoto.maskData && (
                <div className="space-y-2 rounded-lg border border-blue-200/70 bg-blue-50/60 p-2 dark:border-blue-500/25 dark:bg-blue-950/20">
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      <span>Edge Tightness</span>
                      <span className="font-mono">{maskThreshold}%</span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={80}
                      value={maskThreshold}
                      onChange={(e) => setMaskThreshold(Number(e.target.value))}
                      className="h-1.5 w-full accent-blue-500"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      <span>Edge Softness</span>
                      <span className="font-mono">{maskFeather}%</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={30}
                      value={maskFeather}
                      onChange={(e) => setMaskFeather(Number(e.target.value))}
                      className="h-1.5 w-full accent-sky-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <p className="mb-1.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  Background Colour
                </p>
                <div className="grid grid-cols-6 gap-1.5">
                  {BG_SWATCHES.map((sw) => {
                    const active = !keepOriginalBg && bgColor === sw.color;
                    return (
                      <button
                        key={sw.color}
                        type="button"
                        title={sw.label}
                        onClick={() => {
                          setKeepOriginalBg(false);
                          setBgColor(sw.color);
                        }}
                        style={{ backgroundColor: sw.color }}
                        className={`h-7 w-7 rounded-full border transition-transform hover:scale-105 ${
                          active
                            ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-white dark:ring-offset-[#101930] border-sky-400'
                            : 'border-slate-300 dark:border-white/25'
                        }`}
                      />
                    );
                  })}
                  <button
                    type="button"
                    title="Transparent checkerboard"
                    onClick={() => {
                      setKeepOriginalBg(false);
                      setBgColor('transparent');
                    }}
                    className={`h-7 w-7 overflow-hidden rounded-full border bg-[conic-gradient(#cbd5e1_90deg,#f8fafc_90deg_180deg,#cbd5e1_180deg_270deg,#f8fafc_270deg)] bg-[length:10px_10px] transition-transform hover:scale-105 ${
                      !keepOriginalBg && bgColor === 'transparent'
                        ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-white dark:ring-offset-[#101930] border-sky-400'
                        : 'border-slate-300 dark:border-white/25'
                    }`}
                  />
                  <label
                    title="Custom background color"
                    className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-[conic-gradient(#ef4444,#eab308,#22c55e,#06b6d4,#3b82f6,#a855f7,#ef4444)] transition-transform hover:scale-105 dark:border-white/25"
                  >
                    <input
                      type="color"
                      value={bgColor === 'transparent' ? '#ffffff' : bgColor}
                      onChange={(e) => {
                        setKeepOriginalBg(false);
                        setBgColor(e.target.value);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (activePhoto) {
                      setKeepOriginalBg(false);
                      setBgColor(activePhoto.cornerColor);
                    }
                  }}
                  className="h-7 rounded-md border border-slate-300 bg-white px-2 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200 dark:hover:bg-[#1b294f]"
                >
                  Closest to original
                </button>
                <button
                  type="button"
                  onClick={() => setKeepOriginalBg((v) => !v)}
                  className={`h-7 rounded-md border px-2 text-[10px] font-medium transition-colors ${
                    keepOriginalBg
                      ? 'border-blue-500 bg-blue-500/15 text-blue-600 dark:text-blue-300'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200 dark:hover:bg-[#1b294f]'
                  }`}
                >
                  Keep original
                </button>
              </div>

              <button
                type="button"
                onClick={handleAutoFit}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-blue-400/50 bg-blue-500/5 text-[11px] font-semibold text-blue-600 hover:bg-blue-500/15 dark:border-blue-500/40 dark:text-blue-300"
              >
                <ScanFace className="h-3.5 w-3.5" />
                Auto Fit Crop &amp; Zoom
              </button>
            </div>
          )}
        </section>

        {/* Enhance Section */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-[#1e2c52] dark:bg-[#101930]">
          <button
            type="button"
            onClick={() => setOpenEnhanceSec((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            <span className="flex items-center gap-1.5">
              {openEnhanceSec ? <ChevronDown className="h-3.5 w-3.5 text-blue-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
              Enhance
            </span>
          </button>

          {openEnhanceSec && (
            <div className="space-y-3 border-t border-slate-200 px-3 pb-3 pt-2.5 dark:border-[#1d2b4f]">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Auto Retouch
                </p>
                <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-[#24345c] dark:bg-[#0c1428]">
                  {(['light', 'natural', 'strong'] as AutoRetouchPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => applyRetouchPreset(p)}
                      className={`h-7 text-[11px] font-semibold capitalize transition-colors ${
                        retouchPreset === p
                          ? 'bg-[#2563eb] text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#162241]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Beautify
                </p>
                <select
                  value={beautify}
                  onChange={(e) => applyBeautifyPreset(e.target.value as BeautifyPreset)}
                  className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium outline-none focus:border-blue-500 dark:border-[#24345c] dark:bg-[#0c1428] dark:text-slate-100"
                >
                  {(Object.keys(BEAUTIFY_PRESETS) as BeautifyPreset[]).map((key) => (
                    <option key={key} value={key}>
                      {BEAUTIFY_PRESETS[key].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Skin Smooth */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Skin Smooth</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-slate-500 dark:text-slate-400">{skinSmooth}%</span>
                    <button
                      type="button"
                      onClick={() => setSkinSmooth(0)}
                      title="Reset Skin Smooth"
                      className="text-slate-400 hover:text-blue-400"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={skinSmooth}
                  onChange={(e) => setSkinSmooth(Number(e.target.value))}
                  className="h-1.5 w-full accent-sky-400"
                />
              </div>

              {/* Brightness */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Brightness</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-slate-500 dark:text-slate-400">{brightness > 0 ? `+${brightness}` : brightness}%</span>
                    <button
                      type="button"
                      onClick={() => setBrightness(0)}
                      title="Reset Brightness"
                      className="text-slate-400 hover:text-blue-400"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="h-1.5 w-full accent-sky-400"
                />
              </div>

              {/* Contrast */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Contrast</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-slate-500 dark:text-slate-400">{contrast > 0 ? `+${contrast}` : contrast}%</span>
                    <button
                      type="button"
                      onClick={() => setContrast(0)}
                      title="Reset Contrast"
                      className="text-slate-400 hover:text-blue-400"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="h-1.5 w-full accent-sky-400"
                />
              </div>

              <button
                type="button"
                onClick={() => setOpenMoreEnhance((v) => !v)}
                className="flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-blue-400 dark:text-slate-400"
              >
                {openMoreEnhance ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                More (Saturation, Warmth)
              </button>

              {openMoreEnhance && (
                <div className="space-y-2.5 border-t border-slate-200 pt-2 dark:border-[#1d2b4f]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="font-medium text-slate-700 dark:text-slate-200">Saturation</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">{saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={saturation}
                      onChange={(e) => setSaturation(Number(e.target.value))}
                      className="h-1.5 w-full accent-sky-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="font-medium text-slate-700 dark:text-slate-200">Warmth</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">{warmth}%</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={warmth}
                      onChange={(e) => setWarmth(Number(e.target.value))}
                      className="h-1.5 w-full accent-sky-400"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Crop & Frame Section */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-[#1e2c52] dark:bg-[#101930]">
          <button
            type="button"
            onClick={() => setOpenCropSec((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            <span className="flex items-center gap-1.5">
              {openCropSec ? <ChevronDown className="h-3.5 w-3.5 text-blue-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
              Crop &amp; Frame
            </span>
            <span className="font-mono text-[10px] font-medium text-slate-400">
              {Math.round(cropSize.widthMm)}×{Math.round(cropSize.heightMm)}mm
            </span>
          </button>

          {openCropSec && (
            <div className="space-y-2.5 border-t border-slate-200 px-3 pb-3 pt-2.5 dark:border-[#1d2b4f]">
              <select
                value={cropPresetId}
                onChange={(e) => setCropPresetId(e.target.value as CropPresetId)}
                className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium outline-none focus:border-blue-500 dark:border-[#24345c] dark:bg-[#0c1428] dark:text-slate-100"
              >
                {CROP_PRESETS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              {cropPresetId === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Width (mm)
                    <input
                      type="number"
                      min={15}
                      max={120}
                      value={customWidthMm}
                      onChange={(e) => setCustomWidthMm(Number(e.target.value) || 35)}
                      className="mt-0.5 h-7 w-full rounded-md border border-slate-300 bg-white px-2 font-mono text-xs dark:border-[#24345c] dark:bg-[#0c1428]"
                    />
                  </label>
                  <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Height (mm)
                    <input
                      type="number"
                      min={15}
                      max={150}
                      value={customHeightMm}
                      onChange={(e) => setCustomHeightMm(Number(e.target.value) || 45)}
                      className="mt-0.5 h-7 w-full rounded-md border border-slate-300 bg-white px-2 font-mono text-xs dark:border-[#24345c] dark:bg-[#0c1428]"
                    />
                  </label>
                </div>
              )}

              <button
                type="button"
                onClick={handleResetPhotoEdits}
                disabled={!activePhoto}
                className="inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white text-[10px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Crop, Rotate &amp; Mask
              </button>
            </div>
          )}
        </section>
      </aside>

      {/* ==================== CENTER PANEL: CANVAS WORKSPACE ==================== */}
      <main className="flex min-h-[480px] min-w-0 flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-[#081022]">
        {/* Top Canvas Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/80 px-3 py-2 dark:border-[#1a2748] dark:bg-[#0b1326]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTool('move')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all ${
                activeTool === 'move'
                  ? 'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white shadow-sm shadow-blue-500/30'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Move
            </button>

            <button
              type="button"
              onClick={() => setShowOriginal((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                showOriginal
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Original
            </button>

            <div className="mx-0.5 hidden h-5 w-px bg-slate-200 dark:bg-[#1e2c52] sm:block" />

            <button
              type="button"
              onClick={handleAutoFit}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200"
            >
              <Maximize2 className="h-3 w-3" />
              Fit
            </button>
            <button
              type="button"
              onClick={() => {
                if (activePhoto) {
                  updateActivePhoto((p) => ({ ...p, zoom: Math.min(4, Number((p.zoom + 0.15).toFixed(2))) }));
                } else {
                  setViewZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))));
                }
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              Zoom In
            </button>
            <button
              type="button"
              onClick={() => {
                if (activePhoto) {
                  updateActivePhoto((p) => ({ ...p, zoom: Math.max(0.4, Number((p.zoom - 0.15).toFixed(2))) }));
                } else {
                  setViewZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))));
                }
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200"
            >
              <ZoomOut className="h-3.5 w-3.5" />
              Zoom Out
            </button>
            <button
              type="button"
              onClick={() => {
                setViewZoom(1);
                if (activePhoto) updateActivePhoto((p) => ({ ...p, zoom: 1, offsetX: 0, offsetY: 0 }));
              }}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200"
            >
              1:1
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                showGuides
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-300'
              }`}
            >
              <ScanFace className="h-3.5 w-3.5" />
              Guides
            </button>
            <button
              type="button"
              onClick={handleRotate}
              disabled={!activePhoto}
              title="Rotate 90° clockwise"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-200"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Canvas Stage + Right Thumbnail Rail */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Stage */}
          <div
            ref={stageRef}
            onWheel={handleWheelZoom}
            className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-6"
          >
            {statusNotice && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full border border-sky-400/40 bg-slate-900/90 px-3.5 py-1 text-[11px] font-semibold text-sky-200 shadow-lg backdrop-blur">
                {statusNotice}
              </div>
            )}

            <div
              style={{
                aspectRatio: `${cropSize.widthMm} / ${cropSize.heightMm}`,
                transform: `scale(${viewZoom})`,
              }}
              className="relative h-full max-h-[430px] max-w-full overflow-hidden rounded-sm shadow-[0_22px_55px_-14px_rgba(0,0,0,0.6)] ring-1 ring-slate-300/60 transition-transform duration-150 dark:ring-white/15"
            >
              <canvas
                ref={mainCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`h-full w-full touch-none ${
                  activeTool === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                }`}
              />

              {/* Crisp Passport Alignment Guide Overlay */}
              {showGuides && (
                <svg
                  viewBox="0 0 350 450"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {/* Center vertical guide */}
                  <line x1="175" y1="62" x2="175" y2="390" stroke="#e2e8f0" strokeWidth="1.4" strokeDasharray="4 4" opacity="0.65" />

                  {/* Crown (Top) */}
                  <line x1="78" y1="68" x2="272" y2="68" stroke="#0ea5e9" strokeWidth="1.8" strokeDasharray="5 4" />
                  <text x="175" y="61" textAnchor="middle" fill="#0284c7" fontSize="11" fontWeight="700">
                    Crown (Top)
                  </text>

                  {/* Face Oval */}
                  <ellipse
                    cx="175"
                    cy="208"
                    rx="90"
                    ry="134"
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth="2.1"
                    strokeDasharray="6 4"
                  />

                  {/* Eye Level */}
                  <line x1="68" y1="184" x2="282" y2="184" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 4" />
                  <text x="175" y="177" textAnchor="middle" fill="#d97706" fontSize="11" fontWeight="700">
                    Eye Level
                  </text>

                  {/* Chin */}
                  <line x1="94" y1="336" x2="256" y2="336" stroke="#10b981" strokeWidth="1.8" strokeDasharray="5 4" />
                  <text x="175" y="352" textAnchor="middle" fill="#059669" fontSize="11" fontWeight="700">
                    Chin
                  </text>
                </svg>
              )}

              {showOriginal && (
                <span className="pointer-events-none absolute left-2 top-2 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  ORIGINAL
                </span>
              )}
            </div>

            {/* Bottom-right Zoom Badge */}
            <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-slate-300 bg-white/90 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 shadow-sm dark:border-[#24345c] dark:bg-[#111b35]/90 dark:text-slate-200">
              {activeZoomPercent}%
            </div>
          </div>

          {/* Right Thumbnail Queue Strip */}
          <div className="flex w-[96px] shrink-0 flex-col border-l border-slate-200 bg-white/70 p-2 dark:border-[#1a2748] dark:bg-[#0a1226]">
            <p className="mb-2 text-center text-[10px] font-medium leading-tight text-slate-500 dark:text-slate-400">
              {photos.length === 0
                ? 'Sample\n1 of 1'
                : `Photo ${selectedPhotos.length} of ${photos.length} selected`}
            </p>

            <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
              {photos.length === 0 ? (
                <div className="relative overflow-hidden rounded-lg border-2 border-sky-400 bg-white p-0.5 shadow-sm">
                  <img
                    src={renderedThumbUrls.__placeholder__ || PLACEHOLDER_PORTRAIT}
                    alt="Sample preview"
                    className="aspect-[35/45] w-full rounded-[5px] object-cover"
                  />
                </div>
              ) : (
                photos.map((p) => {
                  const isActive = activePhoto?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`group relative overflow-hidden rounded-lg border-2 bg-white p-0.5 transition-all ${
                        isActive ? 'border-sky-400 shadow-md shadow-sky-500/20' : 'border-slate-300 dark:border-[#24345c]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePhotoId(p.id)}
                        className="block w-full"
                        title={p.name}
                      >
                        <img
                          src={renderedThumbUrls[p.id] || p.workingSrc}
                          alt={p.name}
                          className="aspect-[35/45] w-full rounded-[5px] object-cover"
                        />
                      </button>

                      {/* Print Selection Toggle */}
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) =>
                            prev.map((item) => (item.id === p.id ? { ...item, selected: !item.selected } : item))
                          )
                        }
                        title={p.selected ? 'Exclude from sheet' : 'Include on sheet'}
                        className={`absolute bottom-1 left-1 flex h-4 w-4 items-center justify-center rounded border ${
                          p.selected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-400 bg-white/90 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </button>

                      {/* Delete Photo */}
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-rose-600"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-2 space-y-1.5">
              <button
                type="button"
                onClick={handleSelectAll}
                disabled={photos.length === 0}
                className="h-6 w-full rounded-md border border-slate-300 bg-white text-[10px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200"
              >
                {photos.length > 0 && photos.every((p) => p.selected) ? 'Deselect all' : 'Select all'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-10 w-full flex-col items-center justify-center rounded-md border border-slate-300 bg-white text-[10px] font-semibold leading-tight text-slate-700 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200 dark:hover:bg-[#1c2b50]"
              >
                <Plus className="h-3 w-3" />
                Add Photo
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={photos.length === 0}
                className="inline-flex h-6 w-full items-center justify-center gap-1 rounded-md border border-slate-300 bg-white text-[10px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-rose-400"
              >
                <Trash2 className="h-2.5 w-2.5" />
                Clear all
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Tool Options Dock */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1a2748] dark:bg-[#0c1428]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                Tool Options
              </span>
              <button
                type="button"
                disabled={!activePhoto || activePhoto.undoStack.length === 0}
                onClick={handleUndo}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  setBrushSize(18);
                  setBrushHardness(75);
                  setBrushOpacity(100);
                  setActiveTool('move');
                }}
                className="inline-flex h-6 items-center rounded-md border border-slate-300 bg-slate-50 px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200"
              >
                Reset Tool
              </button>
            </div>

            <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              {activeTool === 'dodge' ? 'Dodge / Brighten' : activeTool}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[175px_1fr]">
            {/* Tool Selector Column */}
            <div className="grid grid-cols-5 gap-1 sm:grid-cols-1">
              {(
                [
                  { id: 'eraser', label: 'Eraser', icon: Eraser },
                  { id: 'heal', label: 'Heal', icon: Sparkles },
                  { id: 'brush', label: 'Brush', icon: Brush },
                  { id: 'restore', label: 'Restore', icon: RotateCcw },
                  { id: 'dodge', label: 'Dodge', icon: SunMedium },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTool(activeTool === id ? 'move' : id)}
                  className={`flex h-7 items-center justify-center gap-1.5 rounded-md border px-2 text-[11px] font-medium transition-colors sm:justify-start ${
                    activeTool === id
                      ? 'border-blue-500 bg-blue-500/15 text-blue-600 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#223157] dark:bg-[#111b35] dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            {/* Sliders + Context Hint */}
            <div className="flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <div className="grid grid-cols-[62px_1fr_42px] items-center gap-2 text-[10px]">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Size</span>
                  <input
                    type="range"
                    min={4}
                    max={80}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="h-1.5 w-full accent-sky-400"
                  />
                  <span className="text-right font-mono text-slate-500 dark:text-slate-400">{brushSize} px</span>
                </div>
                <div className="grid grid-cols-[62px_1fr_42px] items-center gap-2 text-[10px]">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Hardness</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={brushHardness}
                    onChange={(e) => setBrushHardness(Number(e.target.value))}
                    className="h-1.5 w-full accent-sky-400"
                  />
                  <span className="text-right font-mono text-slate-500 dark:text-slate-400">{brushHardness} %</span>
                </div>
                <div className="grid grid-cols-[62px_1fr_42px] items-center gap-2 text-[10px]">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Opacity</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={brushOpacity}
                    onChange={(e) => setBrushOpacity(Number(e.target.value))}
                    className="h-1.5 w-full accent-sky-400"
                  />
                  <span className="text-right font-mono text-slate-500 dark:text-slate-400">{brushOpacity} %</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px]">
                <span className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  {TOOL_HINTS[activeTool].title}
                </span>
                <span className="text-slate-600 dark:text-slate-400">{TOOL_HINTS[activeTool].detail}</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== RIGHT PANEL: PRINT PREVIEW ==================== */}
      <aside className="flex w-full shrink-0 flex-col gap-2.5 overflow-y-auto border-t border-slate-200 bg-white p-3 dark:border-[#1a2748] dark:bg-[#0c1428] lg:w-[296px] lg:border-l lg:border-t-0">
        {/* Header + Sheet Selector */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-xs font-bold text-slate-800 dark:text-slate-100">
            Print Preview
          </span>
          <select
            value={sheetId}
            onChange={(e) => setSheetId(e.target.value as SheetId)}
            aria-label="Paper sheet size"
            className="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 text-[11px] font-medium outline-none focus:border-blue-500 dark:border-[#24345c] dark:bg-[#111b35] dark:text-slate-100"
          >
            {SHEET_PRESETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFillSheet((v) => !v)}
            title={`Auto-fill full sheet (${maxCapacity} fit)`}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              fillSheet
                ? 'border-blue-500 bg-blue-500/20 text-blue-500'
                : 'border-slate-300 bg-slate-50 text-sky-600 dark:border-[#24345c] dark:bg-[#111b35] dark:text-sky-400'
            }`}
          >
            <Grid className="h-4 w-4" />
          </button>
        </div>

        {/* Copies & Columns Steppers */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Copies
            </p>
            <div className="flex h-8 items-center overflow-hidden rounded-lg border border-slate-300 bg-slate-50 dark:border-[#24345c] dark:bg-[#101930]">
              <button
                type="button"
                disabled={fillSheet}
                onClick={() => setCopies((c) => Math.max(1, c - 1))}
                aria-label="Decrease copies"
                className="flex h-full w-8 items-center justify-center hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-[#1b294d]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <input
                type="number"
                min={1}
                max={maxCapacity}
                disabled={fillSheet}
                value={effectiveCopies}
                onChange={(e) => setCopies(Math.max(1, Math.min(maxCapacity, Number(e.target.value) || 1)))}
                className="h-full w-full bg-transparent text-center font-mono text-xs font-bold outline-none disabled:opacity-60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <button
                type="button"
                disabled={fillSheet}
                onClick={() => setCopies((c) => Math.min(maxCapacity, c + 1))}
                aria-label="Increase copies"
                className="flex h-full w-8 items-center justify-center hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-[#1b294d]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Columns
            </p>
            <div className="flex h-8 items-center overflow-hidden rounded-lg border border-slate-300 bg-slate-50 dark:border-[#24345c] dark:bg-[#101930]">
              <button
                type="button"
                disabled={fillSheet}
                onClick={() => setColumns((c) => Math.max(1, c - 1))}
                aria-label="Decrease columns"
                className="flex h-full w-8 items-center justify-center hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-[#1b294d]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <input
                type="number"
                min={1}
                max={maxColsOnSheet}
                disabled={fillSheet}
                value={effectiveCols}
                onChange={(e) => setColumns(Math.max(1, Math.min(maxColsOnSheet, Number(e.target.value) || 1)))}
                className="h-full w-full bg-transparent text-center font-mono text-xs font-bold outline-none disabled:opacity-60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <button
                type="button"
                disabled={fillSheet}
                onClick={() => setColumns((c) => Math.min(maxColsOnSheet, c + 1))}
                aria-label="Increase columns"
                className="flex h-full w-8 items-center justify-center hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-[#1b294d]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Live Miniature Sheet Preview */}
        <div className="relative flex min-h-[270px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-slate-300/70 p-2.5 dark:border-[#223157] dark:bg-[#4b5870]/60">
          <div
            style={{
              aspectRatio: `${sheetAspectRatio}`,
              padding: `${(marginMm / sheetDims.widthMm) * 100}%`,
              transform: `scale(${previewZoom})`,
            }}
            className="flex h-full max-h-[300px] max-w-full flex-col justify-start overflow-hidden bg-white shadow-xl transition-transform"
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, ${((cropSize.widthMm / sheetDims.widthMm) * 100).toFixed(2)}%))`,
                gap: `${((gapMm / sheetDims.widthMm) * 100).toFixed(2)}%`,
                justifyContent: 'center',
                alignContent: 'start',
              }}
            >
              {previewTiles.map((tile, idx) => (
                <div key={`${tile.id}-${idx}`} className="flex flex-col items-center">
                  <img
                    src={tile.url}
                    alt={tile.name}
                    style={{
                      aspectRatio: `${cropSize.widthMm} / ${cropSize.heightMm}`,
                      border: showBorder ? `${Math.max(0.5, borderWidthMm * 2)}px solid ${borderColor}` : 'none',
                    }}
                    className="w-full object-cover"
                  />
                  {showLabel && (
                    <span className="mt-0.5 max-w-full truncate text-[5px] font-semibold leading-none text-slate-800">
                      {[labelText.trim() || tile.name, includeDate ? new Date().toLocaleDateString('en-IN') : '']
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Preview Zoom Pill */}
          <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="px-1 hover:text-sky-300"
            >
              −
            </button>
            <button type="button" onClick={() => setPreviewZoom(1)} className="px-1 hover:text-sky-300">
              Fit
            </button>
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              className="px-1 hover:text-sky-300"
            >
              +
            </button>
          </div>
        </div>

        {/* Layout / Border / Label Tabs */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-[#1e2c52] dark:bg-[#101930]">
          <div className="mb-2.5 grid grid-cols-3 gap-1">
            {(['layout', 'border', 'label'] as PreviewTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPreviewTab(t)}
                className={`h-7 rounded-md border text-[11px] font-semibold capitalize transition-colors ${
                  previewTab === t
                    ? 'border-sky-400 bg-sky-500/20 text-sky-600 dark:text-sky-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {previewTab === 'layout' && (
            <div className="space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-500 dark:text-slate-400">Orientation</span>
                <div className="flex items-center gap-2">
                  {(['auto', 'portrait', 'landscape'] as OrientationMode[]).map((o) => (
                    <label key={o} className="flex cursor-pointer items-center gap-1 text-[10px] capitalize">
                      <input
                        type="radio"
                        name="sheet-orientation"
                        checked={orientation === o}
                        onChange={() => setOrientation(o)}
                        className="accent-sky-500"
                      />
                      {o}
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={fillSheet}
                  onChange={(e) => setFillSheet(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-blue-600"
                />
                Fill the whole sheet (best fit)
              </label>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <label className="text-[10px] text-slate-500 dark:text-slate-400">
                  Gap ({gapMm}mm)
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={gapMm}
                    onChange={(e) => setGapMm(Number(e.target.value))}
                    className="mt-0.5 h-1.5 w-full accent-sky-400"
                  />
                </label>
                <label className="text-[10px] text-slate-500 dark:text-slate-400">
                  Margin ({marginMm}mm)
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={1}
                    value={marginMm}
                    onChange={(e) => setMarginMm(Number(e.target.value))}
                    className="mt-0.5 h-1.5 w-full accent-sky-400"
                  />
                </label>
              </div>
            </div>
          )}

          {previewTab === 'border' && (
            <div className="space-y-2 text-[11px]">
              <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showBorder}
                  onChange={(e) => setShowBorder(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-blue-600"
                />
                Show cut border around photos
              </label>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Thickness</span>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.1}
                  value={borderWidthMm}
                  onChange={(e) => setBorderWidthMm(Number(e.target.value))}
                  className="h-1.5 w-32 accent-sky-400"
                />
                <span className="font-mono text-[10px]">{borderWidthMm.toFixed(1)}mm</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Color</span>
                {['#111827', '#64748b', '#94a3b8', '#2563eb'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setBorderColor(col)}
                    style={{ backgroundColor: col }}
                    className={`h-5 w-5 rounded-full border ${
                      borderColor === col ? 'ring-2 ring-sky-400 border-white' : 'border-slate-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {previewTab === 'label' && (
            <div className="space-y-2 text-[11px]">
              <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showLabel}
                  onChange={(e) => setShowLabel(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-blue-600"
                />
                Stamp name / date caption
              </label>
              <input
                type="text"
                value={labelText}
                onChange={(e) => setLabelText(e.target.value)}
                placeholder="Customer / Student name…"
                className="h-7 w-full rounded-md border border-slate-300 bg-white px-2 text-[11px] outline-none focus:border-blue-500 dark:border-[#24345c] dark:bg-[#0c1428]"
              />
              <label className="flex cursor-pointer items-center gap-2 text-[10px] text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeDate}
                  onChange={(e) => setIncludeDate(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-blue-600"
                />
                Include today&apos;s date ({new Date().toLocaleDateString('en-IN')})
              </label>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handlePrintSheet}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-xs font-bold text-white shadow-sm shadow-blue-600/30 hover:bg-[#1d4ed8] disabled:opacity-60"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleSaveSheetPng}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-[#25355e] dark:bg-[#131e3a] dark:text-slate-100 dark:hover:bg-[#1b294f]"
          >
            <Download className="h-3.5 w-3.5" />
            Save PNG
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportSinglePng}
            title="Export single passport photo PNG"
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-[#25355e] dark:bg-[#131e3a] dark:text-slate-100 dark:hover:bg-[#1b294f]"
          >
            1×
          </button>
        </div>

        {/* Capacity & Quality Footer */}
        <div className="space-y-0.5 text-right text-[10px]">
          <p className="font-mono text-slate-500 dark:text-slate-400">
            {fittingCount} of {maxCapacity} fit on the sheet
          </p>
          <p
            className={`inline-flex items-center justify-end gap-1 font-medium ${
              qualityStatus.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {qualityStatus.ok ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <AlertTriangle className="h-3 w-3" />
            )}
            {qualityStatus.text}
          </p>
        </div>
      </aside>

      {/* Print-Only Exact-Scale Passport Sheet */}
      {printSheetUrl && (
        <div className="print-only flex items-start justify-center bg-white p-0">
          <img
            src={printSheetUrl}
            alt="Printable Passport Sheet"
            style={{
              width: `${sheetDims.widthMm}mm`,
              height: `${sheetDims.heightMm}mm`,
              display: 'block',
            }}
          />
        </div>
      )}

      {/* QR Phone Connect Modal */}
      <PhoneConnectModal
        open={phoneConnectOpen}
        onClose={() => setPhoneConnectOpen(false)}
        onPhotoReceived={(photo) => {
          void handleIncomingPhonePhoto(photo);
        }}
        onFallbackLocalCamera={() => cameraInputRef.current?.click()}
      />
    </div>
  );
}
