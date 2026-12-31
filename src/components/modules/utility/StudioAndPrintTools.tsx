import { useEffect, useRef, useState } from 'react';
import { Download, Printer, RotateCw, Upload } from 'lucide-react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import type { Settings } from '../../../types/pos';
import { formatINR } from '../../../lib/format';

/* -------------------- 1. Photo Studio Lab (Passport Sheet) -------------------- */
export function PhotoStudioTool() {
  const [imgUrl, setImgUrl] = useState<string>('');
  const [count, setCount] = useState(8);
  const [brightness, setBrightness] = useState(105);
  const [contrast, setContrast] = useState(105);
  const [border, setBorder] = useState(true);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    setImgUrl(URL.createObjectURL(file));
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="pro-card space-y-4 p-5 lg:col-span-4">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition-colors hover:border-blue-500 dark:border-slate-700 dark:bg-slate-900">
          <Upload className="h-6 w-6 text-blue-600 dark:text-sky-400" />
          <span className="mt-2 text-xs font-bold text-slate-800 dark:text-white">
            Upload Passport Photo
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">JPG, PNG, WebP</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>

        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Copies on Sheet
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            {[4, 6, 8, 12, 16, 24].map((n) => (
              <option key={n} value={n}>
                {n} Passport Photos
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Brightness: {brightness}%
          <input
            type="range"
            min={60}
            max={160}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            className="mt-1 w-full"
          />
        </label>

        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Contrast: {contrast}%
          <input
            type="range"
            min={60}
            max={160}
            value={contrast}
            onChange={(e) => setContrast(Number(e.target.value))}
            className="mt-1 w-full"
          />
        </label>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={border}
            onChange={(e) => setBorder(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          Add crisp cutting border
        </label>

        <button
          type="button"
          disabled={!imgUrl}
          onClick={() => window.print()}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-xs font-bold text-white disabled:opacity-50"
        >
          <Printer className="h-4 w-4" />
          Print Photo Sheet ({count})
        </button>
      </div>

      <div className="pro-card p-5 lg:col-span-8">
        <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          Print Sheet Preview (35×45mm Ratio)
        </h3>
        {imgUrl ? (
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-white p-4 shadow-inner sm:grid-cols-4">
            {Array.from({ length: count }).map((_, idx) => (
              <div
                key={idx}
                className={`aspect-[35/45] overflow-hidden bg-white ${
                  border ? 'border border-slate-800 p-0.5' : ''
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Passport preview ${idx + 1}`}
                  style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center rounded-xl bg-slate-100 text-sm text-slate-500 dark:bg-slate-900">
            Upload a portrait photo to build a ready-to-print sheet.
          </div>
        )}
      </div>

      {imgUrl && (
        <div className="print-only print-a4-sheet bg-white p-6">
          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: count }).map((_, idx) => (
              <div
                key={idx}
                className={`aspect-[35/45] overflow-hidden bg-white ${
                  border ? 'border border-black p-[1px]' : ''
                }`}
              >
                <img
                  src={imgUrl}
                  alt=""
                  style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------- 2. ID Print Studio (PVC Front + Back) -------------------- */
export function IdPrintStudioTool() {
  const [frontUrl, setFrontUrl] = useState('');
  const [backUrl, setBackUrl] = useState('');
  const [grayscale, setGrayscale] = useState(false);

  const pickFile = (setter: (url: string) => void, prev: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (prev) URL.revokeObjectURL(prev);
    setter(URL.createObjectURL(file));
  };

  return (
    <div className="space-y-5">
      <div className="pro-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-900">
          <Upload className="h-5 w-5 text-indigo-600" />
          <span className="mt-1.5 text-xs font-bold">{frontUrl ? 'Replace Front Side' : 'Upload ID Front Side'}</span>
          <input type="file" accept="image/*" onChange={pickFile(setFrontUrl, frontUrl)} className="hidden" />
        </label>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-900">
          <Upload className="h-5 w-5 text-indigo-600" />
          <span className="mt-1.5 text-xs font-bold">{backUrl ? 'Replace Back Side' : 'Upload ID Back Side'}</span>
          <input type="file" accept="image/*" onChange={pickFile(setBackUrl, backUrl)} className="hidden" />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={grayscale}
              onChange={(e) => setGrayscale(e.target.checked)}
              className="h-4 w-4"
            />
            Black & White Photocopy Mode
          </label>
          <button
            type="button"
            disabled={!frontUrl && !backUrl}
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Standard ID Sheet (85.6×54mm)
          </button>
        </div>
      </div>

      <div className="pro-card p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="aspect-[85.6/54] overflow-hidden rounded-xl border border-dashed border-slate-400 bg-white flex items-center justify-center">
            {frontUrl ? (
              <img
                src={frontUrl}
                alt="ID Front"
                style={{ filter: grayscale ? 'grayscale(100%) contrast(120%)' : undefined }}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-slate-400">Front Side (85.6×54mm)</span>
            )}
          </div>
          <div className="aspect-[85.6/54] overflow-hidden rounded-xl border border-dashed border-slate-400 bg-white flex items-center justify-center">
            {backUrl ? (
              <img
                src={backUrl}
                alt="ID Back"
                style={{ filter: grayscale ? 'grayscale(100%) contrast(120%)' : undefined }}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-slate-400">Back Side (85.6×54mm)</span>
            )}
          </div>
        </div>
      </div>

      {(frontUrl || backUrl) && (
        <div className="print-only print-a4-sheet bg-white p-8">
          <div style={{ display: 'flex', gap: '12mm', justifyContent: 'center' }}>
            {frontUrl && (
              <div style={{ width: '85.6mm', height: '54mm', border: '1px dashed #333', overflow: 'hidden' }}>
                <img
                  src={frontUrl}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: grayscale ? 'grayscale(100%) contrast(120%)' : undefined,
                  }}
                />
              </div>
            )}
            {backUrl && (
              <div style={{ width: '85.6mm', height: '54mm', border: '1px dashed #333', overflow: 'hidden' }}>
                <img
                  src={backUrl}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: grayscale ? 'grayscale(100%) contrast(120%)' : undefined,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------- 3. Photo & Sign Resizer (KB Compressor) -------------------- */
export function PhotoSignResizerTool() {
  const [srcUrl, setSrcUrl] = useState('');
  const [width, setWidth] = useState(200);
  const [height, setHeight] = useState(230);
  const [targetKb, setTargetKb] = useState(50);
  const [outputUrl, setOutputUrl] = useState('');
  const [outputKb, setOutputKb] = useState<number | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (srcUrl) URL.revokeObjectURL(srcUrl);
    setSrcUrl(URL.createObjectURL(file));
    setOutputUrl('');
    setOutputKb(null);
  };

  const applyPreset = (w: number, h: number, kb: number) => {
    setWidth(w);
    setHeight(h);
    setTargetKb(kb);
  };

  const compress = () => {
    if (!srcUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(20, width);
      canvas.height = Math.max(20, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let q = 0.92;
      let dataUrl = canvas.toDataURL('image/jpeg', q);
      let approxBytes = Math.round((dataUrl.length * 3) / 4);
      while (approxBytes / 1024 > targetKb && q > 0.12) {
        q -= 0.06;
        dataUrl = canvas.toDataURL('image/jpeg', q);
        approxBytes = Math.round((dataUrl.length * 3) / 4);
      }
      setOutputUrl(dataUrl);
      setOutputKb(Number((approxBytes / 1024).toFixed(1)));
    };
    img.src = srcUrl;
  };

  return (
    <div className="pro-card max-w-3xl space-y-4 p-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => applyPreset(200, 230, 50)}
          className="rounded-full bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"
        >
          Passport (200×230 · 50KB)
        </button>
        <button
          type="button"
          onClick={() => applyPreset(140, 60, 20)}
          className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
        >
          Signature (140×60 · 20KB)
        </button>
        <button
          type="button"
          onClick={() => applyPreset(300, 300, 100)}
          className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
        >
          PAN / Square (300×300 · 100KB)
        </button>
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-slate-900">
        <Upload className="h-5 w-5 text-violet-600" />
        <span className="mt-1.5 text-xs font-bold">
          {srcUrl ? 'Change Source Image' : 'Upload Photo or Signature'}
        </span>
        <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
      </label>

      <div className="grid grid-cols-3 gap-3">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Width (px)
          <input
            type="number"
            value={width}
            onChange={(e) => setWidth(Number(e.target.value) || 200)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Height (px)
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(Number(e.target.value) || 230)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Max Size (KB)
          <input
            type="number"
            value={targetKb}
            onChange={(e) => setTargetKb(Number(e.target.value) || 50)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
      </div>

      <button
        type="button"
        disabled={!srcUrl}
        onClick={compress}
        className="h-10 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 px-5 text-xs font-bold text-white disabled:opacity-50"
      >
        Resize & Compress
      </button>

      {outputUrl && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/70">
          <div className="flex items-center gap-4">
            <img src={outputUrl} alt="Resized output" className="max-h-24 rounded-lg border border-slate-300 bg-white" />
            <div className="text-xs">
              <p className="font-bold text-slate-900 dark:text-white">
                {width} × {height} px
              </p>
              <p className="font-mono text-emerald-600 dark:text-emerald-400">
                Final size: {outputKb} KB (JPEG)
              </p>
            </div>
          </div>
          <a
            href={outputUrl}
            download={`resized-${width}x${height}.jpg`}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Download JPG
          </a>
        </div>
      )}
    </div>
  );
}

/* -------------------- 4. Smart Document Scanner -------------------- */
export function DocumentScannerTool() {
  const [srcUrl, setSrcUrl] = useState('');
  const [mode, setMode] = useState<'magic' | 'bw' | 'gray' | 'orig'>('magic');
  const [rotate, setRotate] = useState(0);

  const filterCss =
    mode === 'bw'
      ? 'grayscale(100%) contrast(210%) brightness(115%)'
      : mode === 'magic'
        ? 'contrast(135%) saturate(125%) brightness(108%)'
        : mode === 'gray'
          ? 'grayscale(100%) contrast(120%)'
          : 'none';

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (srcUrl) URL.revokeObjectURL(srcUrl);
    setSrcUrl(URL.createObjectURL(file));
    setRotate(0);
  };

  return (
    <div className="pro-card space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700">
          <Upload className="h-4 w-4" />
          Upload / Capture Document
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>

        {(['magic', 'bw', 'gray', 'orig'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`h-9 rounded-xl px-3 text-xs font-bold capitalize ${
              mode === m
                ? 'bg-[#11183C] text-white dark:bg-sky-500'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {m === 'bw' ? 'Crisp B&W' : m === 'magic' ? 'Magic Color' : m === 'gray' ? 'Grayscale' : 'Original'}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setRotate((r) => (r + 90) % 360)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-bold dark:border-slate-700"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Rotate
        </button>

        <button
          type="button"
          disabled={!srcUrl}
          onClick={() => window.print()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white disabled:opacity-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Scan
        </button>
      </div>

      {srcUrl ? (
        <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-900">
          <img
            src={srcUrl}
            alt="Scanned document preview"
            style={{ filter: filterCss, transform: `rotate(${rotate}deg)` }}
            className="max-h-[420px] rounded-lg bg-white shadow-lg transition-transform"
          />
        </div>
      ) : (
        <div className="flex h-56 items-center justify-center rounded-2xl bg-slate-100 text-sm text-slate-500 dark:bg-slate-900">
          Upload any document photo to enhance contrast and print cleanly.
        </div>
      )}

      {srcUrl && (
        <div className="print-only print-a4-sheet bg-white p-4 text-center">
          <img
            src={srcUrl}
            alt=""
            style={{
              maxWidth: '100%',
              maxHeight: '260mm',
              filter: filterCss,
              transform: `rotate(${rotate}deg)`,
              margin: '0 auto',
            }}
          />
        </div>
      )}
    </div>
  );
}

/* -------------------- 5. PDF & JPEG Converter -------------------- */
export function PdfJpegConverterTool() {
  const [files, setFiles] = useState<{ name: string; url: string }[]>([]);
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useState(false);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    setFiles(list.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })));
  };

  const downloadPdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      for (let i = 0; i < files.length; i += 1) {
        if (i > 0) pdf.addPage();
        const img = new Image();
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.src = files[i].url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', quality / 100);
        const ratio = Math.min(190 / img.naturalWidth, 277 / img.naturalHeight);
        const w = img.naturalWidth * ratio;
        const h = img.naturalHeight * ratio;
        pdf.addImage(dataUrl, 'JPEG', (210 - w) / 2, (297 - h) / 2, w, h);
      }
      pdf.save(`converted-images-${Date.now()}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const downloadJpeg = (file: { name: string; url: string }) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/jpeg', quality / 100);
      a.download = `${file.name.replace(/\.[^.]+$/, '')}.jpg`;
      a.click();
    };
    img.src = file.url;
  };

  return (
    <div className="pro-card max-w-3xl space-y-4 p-5">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-orange-500 dark:border-slate-700 dark:bg-slate-900">
        <Upload className="h-6 w-6 text-orange-500" />
        <span className="mt-2 text-xs font-bold">Select One or Multiple Images</span>
        <span className="mt-0.5 text-[11px] text-slate-500">Bundle into PDF or convert to JPEG</span>
        <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
      </label>

      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
        JPEG Quality: {quality}%
        <input
          type="range"
          min={30}
          max={100}
          value={quality}
          onChange={(e) => setQuality(Number(e.target.value))}
          className="mt-1 w-full"
        />
      </label>

      {files.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {files.map((f, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                <img src={f.url} alt={f.name} className="h-24 w-full rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => downloadJpeg(f)}
                  className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-white"
                >
                  <Download className="h-3 w-3" />
                  Save JPG
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={downloadPdf}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 text-xs font-bold text-white disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {busy ? 'Generating PDF...' : `Download Combined PDF (${files.length} pages)`}
          </button>
        </>
      )}
    </div>
  );
}

/* -------------------- 6. Shop Pay (Real Scannable UPI QR) -------------------- */
export function ShopPayTool({ settings }: { settings: Settings }) {
  const [upiId, setUpiId] = useState(() => localStorage.getItem('pos_upi_id') || 'shop@upi');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('Shop Payment');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('pos_upi_id', upiId);
    } catch {
      // noop
    }
    const params = new URLSearchParams({
      pa: upiId.trim(),
      pn: settings.shopName || 'POS Shop',
      cu: 'INR',
    });
    if (Number(amount) > 0) params.set('am', String(Number(amount)));
    if (note.trim()) params.set('tn', note.trim());

    QRCode.toDataURL(`upi://pay?${params.toString()}`, {
      width: 300,
      margin: 2,
      color: { dark: '#0B122E', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [upiId, amount, note, settings.shopName]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="pro-card space-y-4 p-5 lg:col-span-6">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Dynamic UPI Counter QR
        </h3>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Shop UPI ID
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="merchant@okicici"
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Fixed Amount (₹) — optional
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Leave empty for any amount"
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          Payment Note
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-4 text-xs font-bold text-white"
          >
            <Printer className="h-4 w-4" />
            Print Counter Standee
          </button>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download="shop-pay-upi-qr.png"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold dark:border-slate-700"
            >
              <Download className="h-4 w-4" />
              Save QR PNG
            </a>
          )}
        </div>
      </div>

      <div className="pro-card flex flex-col items-center justify-center p-6 text-center lg:col-span-6">
        <div className="rounded-3xl bg-white p-5 shadow-lg ring-1 ring-slate-200">
          <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
            Scan & Pay via Any UPI App
          </p>
          <p className="mt-1 text-base font-extrabold text-slate-900">{settings.shopName}</p>
          {qrDataUrl && <img src={qrDataUrl} alt="UPI QR Code" className="mx-auto my-3 h-52 w-52" />}
          {Number(amount) > 0 && (
            <p className="font-mono text-lg font-extrabold text-emerald-600">
              {formatINR(Number(amount), true)}
            </p>
          )}
          <p className="font-mono text-xs text-slate-500">{upiId}</p>
        </div>
      </div>

      <div className="print-only print-a4-sheet bg-white p-10 text-center text-black">
        <h1 className="text-3xl font-extrabold">{settings.shopName}</h1>
        <p className="mt-2 text-lg font-bold">Scan & Pay with Any UPI App</p>
        {qrDataUrl && <img src={qrDataUrl} alt="" style={{ width: '280px', height: '280px', margin: '20px auto' }} />}
        {Number(amount) > 0 && <p className="font-mono text-2xl font-bold">{formatINR(Number(amount), true)}</p>}
        <p className="font-mono text-base">{upiId}</p>
      </div>
    </div>
  );
}

/* -------------------- 7. Direct Print Kiosk -------------------- */
export function DirectPrintKioskTool() {
  const [imgUrl, setImgUrl] = useState('');
  const [textContent, setTextContent] = useState('');
  const [mode, setMode] = useState<'image' | 'text'>('image');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    setImgUrl(URL.createObjectURL(file));
  };

  return (
    <div className="pro-card max-w-3xl space-y-4 p-5">
      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode('image')}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${mode === 'image' ? 'bg-pink-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}
        >
          Print Image
        </button>
        <button
          type="button"
          onClick={() => setMode('text')}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${mode === 'text' ? 'bg-pink-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}
        >
          Quick Notice / Text
        </button>
      </div>

      {mode === 'image' ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-900">
          <Upload className="h-6 w-6 text-pink-600" />
          <span className="mt-2 text-xs font-bold">
            {imgUrl ? 'Replace File to Print' : 'Choose Image for Instant Print'}
          </span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      ) : (
        <textarea
          rows={6}
          value={textContent}
          onChange={(e) => setTextContent(e.target.value)}
          placeholder="Type any notice, application, or counter message to print immediately..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
      )}

      <button
        type="button"
        disabled={mode === 'image' ? !imgUrl : !textContent.trim()}
        onClick={() => window.print()}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 px-5 text-xs font-bold text-white disabled:opacity-50"
      >
        <Printer className="h-4 w-4" />
        Send to Printer
      </button>

      <div className="print-only print-a4-sheet bg-white p-6 text-black">
        {mode === 'image' && imgUrl ? (
          <img src={imgUrl} alt="" style={{ maxWidth: '100%', maxHeight: '265mm', margin: '0 auto' }} />
        ) : (
          <div style={{ whiteSpace: 'pre-wrap', fontSize: '15pt', lineHeight: 1.6 }}>{textContent}</div>
        )}
      </div>
    </div>
  );
}

/* -------------------- 8. Practical Front Page Builder -------------------- */
export function PracticalFrontPageTool() {
  const [institution, setInstitution] = useState('Midnapore College');
  const [title, setTitle] = useState('LAB PRACTICAL NOTEBOOK');
  const [subject, setSubject] = useState('Computer Science');
  const [studentName, setStudentName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [regNo, setRegNo] = useState('');
  const [semester, setSemester] = useState('Semester IV');
  const [session, setSession] = useState('2026-27');
  const [teacher, setTeacher] = useState('');
  const [borderStyle, setBorderStyle] = useState<'double' | 'solid' | 'dashed'>('double');

  const sheetRef = useRef<HTMLDivElement | null>(null);

  const renderPage = () => (
    <div
      style={{
        border: `6px ${borderStyle} #11183C`,
        padding: '32px',
        background: '#ffffff',
        color: '#11183C',
        textAlign: 'center',
        minHeight: '420px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <h2 style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '0.04em' }}>
          {institution || 'INSTITUTION NAME'}
        </h2>
        <p style={{ marginTop: '6px', fontSize: '13px', fontWeight: 600, color: '#475569' }}>
          Session: {session}
        </p>
      </div>

      <div style={{ margin: '24px 0' }}>
        <div style={{ display: 'inline-block', borderTop: '2px solid #11183C', borderBottom: '2px solid #11183C', padding: '10px 24px', fontSize: '18px', fontWeight: 800 }}>
          {title}
        </div>
        <p style={{ marginTop: '14px', fontSize: '16px', fontWeight: 700 }}>
          Subject: {subject}
        </p>
      </div>

      <div style={{ textAlign: 'left', margin: '0 auto', width: '100%', maxWidth: '340px', fontSize: '14px', lineHeight: 1.9 }}>
        <div><b>Name:</b> {studentName || '_______________________'}</div>
        <div><b>Roll No:</b> {rollNo || '_______________________'}</div>
        <div><b>Registration No:</b> {regNo || '________________'}</div>
        <div><b>Semester / Class:</b> {semester || '_______________'}</div>
        {teacher && <div><b>Submitted To:</b> {teacher}</div>}
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="pro-card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            School / College Name
            <input type="text" value={institution} onChange={(e) => setInstitution(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="sm:col-span-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            Cover Heading
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Subject
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Session
            <input type="text" value={session} onChange={(e) => setSession(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="sm:col-span-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            Student Name
            <input type="text" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Roll No
            <input type="text" value={rollNo} onChange={(e) => setRollNo(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Reg No
            <input type="text" value={regNo} onChange={(e) => setRegNo(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Semester / Class
            <input type="text" value={semester} onChange={(e) => setSemester(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Submitted To
            <input type="text" value={teacher} onChange={(e) => setTeacher(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="sm:col-span-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            Border Style
            <select value={borderStyle} onChange={(e) => setBorderStyle(e.target.value as 'double' | 'solid' | 'dashed')} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              <option value="double">Classic Double Border</option>
              <option value="solid">Modern Solid Border</option>
              <option value="dashed">Clean Dashed Border</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] text-xs font-bold text-white"
        >
          <Printer className="h-4 w-4" />
          Print Front Page (A4)
        </button>
      </div>

      <div ref={sheetRef} className="pro-card p-5 lg:col-span-7">
        {renderPage()}
      </div>

      <div className="print-only print-a4-sheet bg-white p-6">
        {renderPage()}
      </div>
    </div>
  );
}
