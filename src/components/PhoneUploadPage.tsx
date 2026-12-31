import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';

interface QueuedPhonePhoto {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  status: 'ready' | 'uploading' | 'sent' | 'error';
  errorMsg?: string;
}

interface PhoneUploadPageProps {
  sessionId: string;
}

/**
 * Downscales massive phone camera images (12–50MP) to max 1600px on the long edge
 * so uploads complete quickly over customer mobile data while staying sharp for prints.
 */
async function compressImageFile(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  name: string;
}> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported image format.'));
    el.src = rawDataUrl;
  });

  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      name: file.name.replace(/\.[^.]+$/, '') || 'Photo',
    };
  }

  // White background prevents transparent PNGs turning black in JPEG encoding
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedUrl = canvas.toDataURL('image/jpeg', 0.88);
  return {
    dataUrl: compressedUrl,
    width: targetW,
    height: targetH,
    name: file.name.replace(/\.[^.]+$/, '') || 'Photo',
  };
}

export function PhoneUploadPage({ sessionId }: PhoneUploadPageProps) {
  const cleanCode = sessionId.trim().toUpperCase();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [sessionState, setSessionState] = useState<'checking' | 'connected' | 'expired'>('checking');
  const [senderName, setSenderName] = useState('');
  const [queue, setQueue] = useState<QueuedPhonePhoto[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sentTotal, setSentTotal] = useState(0);
  const [pageError, setPageError] = useState<string | null>(null);

  const verifyAndConnect = useCallback(async () => {
    setSessionState('checking');
    setPageError(null);
    try {
      const res = await fetch(`/api/phone-transfer/${encodeURIComponent(cleanCode)}/ping`, {
        method: 'POST',
      });
      if (!res.ok) {
        setSessionState('expired');
        return;
      }
      setSessionState('connected');
    } catch {
      setSessionState('expired');
      setPageError('Could not reach the shop counter. Please check mobile data and retry.');
    }
  }, [cleanCode]);

  useEffect(() => {
    void verifyAndConnect();
  }, [verifyAndConnect]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPageError(null);
    const added: QueuedPhonePhoto[] = [];

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const compressed = await compressImageFile(file);
        added.push({
          id: `Q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: compressed.name,
          dataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          status: 'ready',
        });
      } catch {
        setPageError('One of the selected files could not be loaded.');
      }
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
    }
  };

  const handleRemove = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSendAll = async () => {
    const pending = queue.filter((p) => p.status === 'ready' || p.status === 'error');
    if (pending.length === 0) return;

    setIsSending(true);
    setPageError(null);
    let successCount = 0;

    for (const item of pending) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', errorMsg: undefined } : q))
      );

      try {
        const res = await fetch(`/api/phone-transfer/${encodeURIComponent(cleanCode)}/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: item.name,
            senderName: senderName.trim() || 'Customer',
            dataUrl: item.dataUrl,
            width: item.width,
            height: item.height,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          if (res.status === 404) {
            setSessionState('expired');
          }
          throw new Error(payload.error || 'Upload failed. Please try again.');
        }

        successCount += 1;
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'sent', errorMsg: undefined } : q))
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error. Retry.';
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'error', errorMsg: msg } : q))
        );
        setPageError(msg);
      }
    }

    if (successCount > 0) {
      setSentTotal((prev) => prev + successCount);
    }
    setIsSending(false);
  };

  const pendingCount = queue.filter((q) => q.status === 'ready' || q.status === 'error').length;
  const allDone = queue.length > 0 && pendingCount === 0 && !isSending;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0b132b] via-[#0f172a] to-[#0b1120] px-4 py-6 text-slate-100">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        {/* Brand Header */}
        <header className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-blue-500/30">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-white">
                Send Photo to Shop
              </h1>
              <p className="text-xs text-slate-300">Photo Studio Lab • Mobile Upload</p>
            </div>
          </div>

          <div className="rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-center">
            <p className="text-[9px] font-semibold uppercase tracking-wider text-sky-300">Code</p>
            <p className="font-mono text-xs font-bold text-white">{cleanCode}</p>
          </div>
        </header>

        {/* Connection Status Banner */}
        {sessionState === 'checking' && (
          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            Connecting to shop counter…
          </div>
        )}

        {sessionState === 'expired' && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
            <h2 className="mt-2 text-base font-bold text-white">QR Code Expired</h2>
            <p className="mt-1 text-xs leading-relaxed text-rose-200/90">
              {pageError || 'Ask the shop owner to tap “From Phone” again and scan the new QR code.'}
            </p>
            <button
              type="button"
              onClick={verifyAndConnect}
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        )}

        {sessionState === 'connected' && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 font-semibold text-emerald-300">
                <Wifi className="h-4 w-4" />
                Connected to shop computer
              </span>
              {sentTotal > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-200">
                  {sentTotal} sent
                </span>
              )}
            </div>

            {/* Optional Name */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <label className="block text-xs font-semibold text-slate-200">
                Your Name (Optional)
                <input
                  type="text"
                  maxLength={40}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Enter your name so the shop knows it's yours"
                  className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 text-sm text-white placeholder-slate-400 outline-none focus:border-sky-400"
                />
              </label>

              {/* Big Mobile Pickers */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 px-3 py-5 text-white shadow-lg shadow-blue-600/30 active:scale-[0.98]"
                >
                  <Camera className="h-7 w-7" />
                  <span className="text-sm font-bold">Take Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/15 px-3 py-5 text-sky-100 active:scale-[0.98]"
                >
                  <ImagePlus className="h-7 w-7 text-sky-300" />
                  <span className="text-sm font-bold">Choose Gallery</span>
                </button>
              </div>
              <p className="mt-2.5 text-center text-[11px] text-slate-400">
                Works on mobile data (4G/5G) or Wi-Fi • Photos auto-compress for fast upload
              </p>
            </div>

            {pageError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{pageError}</span>
              </div>
            )}

            {/* Selected Photo Queue */}
            {queue.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Selected Photos ({queue.length})
                  </p>
                  {!isSending && (
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="text-[11px] font-semibold text-slate-400 hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="relative overflow-hidden rounded-xl border border-white/15 bg-slate-900"
                    >
                      <img
                        src={item.dataUrl}
                        alt={item.name}
                        className="aspect-[3/4] w-full object-cover"
                      />

                      {/* Status overlays */}
                      {item.status === 'uploading' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65">
                          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                        </div>
                      )}
                      {item.status === 'sent' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-emerald-950/55">
                          <CheckCircle2 className="h-7 w-7 text-emerald-400" />
                        </div>
                      )}
                      {item.status === 'error' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-rose-950/65">
                          <AlertCircle className="h-7 w-7 text-rose-400" />
                        </div>
                      )}

                      {item.status !== 'uploading' && (
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label="Remove photo"
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/85 text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {allDone ? (
                  <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-center">
                    <div className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-300">
                      <CheckCircle2 className="h-5 w-5" />
                      Sent to Photo Studio Lab!
                    </div>
                    <p className="mt-1 text-[11px] text-emerald-100/80">
                      Your photos are now visible on the shop owner&apos;s screen.
                    </p>
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Send More Photos
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSending || pendingCount === 0}
                    onClick={handleSendAll}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 disabled:opacity-60"
                  >
                    {isSending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending to shop…
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Send {pendingCount} Photo{pendingCount > 1 ? 's' : ''} to Shop
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
