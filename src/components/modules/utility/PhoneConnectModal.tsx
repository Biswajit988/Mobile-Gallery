import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';

export interface IncomingPhonePhoto {
  id: string;
  name: string;
  senderName: string;
  dataUrl: string;
  width: number;
  height: number;
  uploadedAt: string;
}

interface PhoneConnectModalProps {
  open: boolean;
  onClose: () => void;
  onPhotoReceived: (photo: IncomingPhonePhoto) => void;
  onFallbackLocalCamera: () => void;
}

function resolvePublicBaseUrl(serverAppUrl: string): string {
  const origin = window.location.origin.replace(/\/+$/, '');
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(origin);
  if (isLocal && serverAppUrl) {
    return serverAppUrl.replace(/\/+$/, '');
  }
  return origin;
}

export function PhoneConnectModal({
  open,
  onClose,
  onPhotoReceived,
  onFallbackLocalCamera,
}: PhoneConnectModalProps) {
  const [sessionId, setSessionId] = useState<string>('');
  const [shareUrl, setShareUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedPhones, setConnectedPhones] = useState(0);
  const [receivedPhotos, setReceivedPhotos] = useState<IncomingPhonePhoto[]>([]);
  const [copied, setCopied] = useState(false);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const onPhotoReceivedRef = useRef(onPhotoReceived);
  onPhotoReceivedRef.current = onPhotoReceived;

  const ingestPhoto = useCallback((photo: IncomingPhonePhoto) => {
    if (!photo?.id || seenIdsRef.current.has(photo.id)) return;
    seenIdsRef.current.add(photo.id);
    setReceivedPhotos((prev) => [photo, ...prev]);
    onPhotoReceivedRef.current(photo);
  }, []);

  const createSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    setConnectedPhones(0);
    setReceivedPhotos([]);
    setQrDataUrl('');
    seenIdsRef.current.clear();

    try {
      const res = await fetch('/api/phone-transfer/session', { method: 'POST' });
      if (!res.ok) {
        throw new Error('Could not start Phone Connect session.');
      }
      const data = (await res.json()) as {
        sessionId: string;
        sharePath: string;
        appUrl?: string;
      };
      const base = resolvePublicBaseUrl(data.appUrl || '');
      const fullUrl = `${base}${data.sharePath}`;
      const qr = await QRCode.toDataURL(fullUrl, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f172a', light: '#ffffff' },
      });

      setSessionId(data.sessionId);
      setShareUrl(fullUrl);
      setQrDataUrl(qr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Create session whenever modal opens
  useEffect(() => {
    if (!open) return;
    void createSession();
  }, [open, createSession]);

  // Subscribe to real-time SSE stream + fallback polling for maximum reliability over proxies
  useEffect(() => {
    if (!open || !sessionId) return;

    const es = new EventSource(`/api/phone-transfer/${encodeURIComponent(sessionId)}/stream`);

    es.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent<string>).data) as {
          connectedPhones?: number;
          photos?: IncomingPhonePhoto[];
        };
        if (typeof data.connectedPhones === 'number') {
          setConnectedPhones(data.connectedPhones);
        }
        if (Array.isArray(data.photos)) {
          for (const p of data.photos) ingestPhoto(p);
        }
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('phone:connected', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent<string>).data) as {
          connectedPhones?: number;
        };
        setConnectedPhones((prev) => Math.max(prev + 1, data.connectedPhones ?? 1));
      } catch {
        setConnectedPhones((prev) => prev + 1);
      }
    });

    es.addEventListener('photo:added', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent<string>).data) as {
          photo?: IncomingPhonePhoto;
        };
        if (data.photo) ingestPhoto(data.photo);
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('session:expired', () => {
      setError('Session expired. Click “New QR” to generate a fresh code.');
    });

    // Safety poll every 4s in case any mobile proxy buffers SSE
    const pollId = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/phone-transfer/${encodeURIComponent(sessionId)}/photos`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          connectedPhones?: number;
          photos?: IncomingPhonePhoto[];
        };
        if (typeof data.connectedPhones === 'number' && data.connectedPhones > 0) {
          setConnectedPhones((prev) => Math.max(prev, data.connectedPhones ?? 0));
        }
        if (Array.isArray(data.photos)) {
          for (const p of data.photos) ingestPhoto(p);
        }
      } catch {
        // Silent retry next tick
      }
    }, 4000);

    return () => {
      es.close();
      window.clearInterval(pollId);
    };
  }, [open, sessionId, ingestPhoto]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Phone Connect QR Upload"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#1e2c52] dark:bg-[#0c1428]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-[#1a2644]">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-sky-400">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Phone Connect — Customer QR Upload
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Customer scans this QR on their own mobile data or Wi-Fi to send photos directly
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Phone Connect"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 sm:grid-cols-[248px_1fr]">
          {/* Left: QR Card */}
          <div className="flex flex-col items-center">
            <div className="flex h-[228px] w-[228px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-inner dark:border-slate-700">
              {loading ? (
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Scan to upload photo from phone"
                  className="h-full w-full rounded-lg object-contain"
                />
              ) : (
                <div className="text-center text-xs text-slate-500">
                  {error || 'QR unavailable'}
                </div>
              )}
            </div>

            {sessionId && (
              <div className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1f2e52] dark:bg-[#111b35]">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Session Code
                </span>
                <span className="font-mono text-sm font-extrabold tracking-widest text-blue-600 dark:text-sky-400">
                  {sessionId}
                </span>
              </div>
            )}

            <div className="mt-2.5 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!shareUrl}
                onClick={handleCopyLink}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={createSession}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                New QR
              </button>
            </div>
          </div>

          {/* Right: Live Status & Received Photos */}
          <div className="flex min-w-0 flex-col gap-3">
            {/* Live Connection Pill */}
            <div
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                connectedPhones > 0 || receivedPhotos.length > 0
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span className="flex items-center gap-2">
                {connectedPhones > 0 || receivedPhotos.length > 0 ? (
                  <>
                    <Wifi className="h-4 w-4" />
                    Phone connected! Ready to receive
                  </>
                ) : (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                    Waiting for customer to scan QR…
                  </>
                )}
              </span>
              {receivedPhotos.length > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {receivedPhotos.length}
                </span>
              )}
            </div>

            {error && (
              <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}

            {/* Quick 3-step instructions or received grid */}
            <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#1e2c52] dark:bg-[#101930]">
              {receivedPhotos.length === 0 ? (
                <div className="space-y-2.5 py-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    How Customer Sends Photo
                  </p>
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                      1
                    </span>
                    <span>Customer opens their phone camera or QR scanner and scans the code.</span>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                      2
                    </span>
                    <span>They tap <strong>Take Photo</strong> or <strong>Choose Gallery</strong> using their own mobile data (4G/5G) or Wi-Fi.</span>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                      3
                    </span>
                    <span>Photos appear automatically in Photo Studio Lab ready for retouch &amp; print.</span>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Received in Photo Studio Lab
                  </p>
                  <div className="grid max-h-[180px] grid-cols-3 gap-2 overflow-y-auto pr-1">
                    {receivedPhotos.map((p) => (
                      <div
                        key={p.id}
                        className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#24345c] dark:bg-[#0c1428]"
                      >
                        <img
                          src={p.dataUrl}
                          alt={p.name}
                          className="aspect-[3/4] w-full object-cover"
                        />
                        <div className="px-1.5 py-1">
                          <p className="truncate text-[10px] font-semibold text-slate-800 dark:text-slate-100">
                            {p.senderName}
                          </p>
                          <p className="truncate text-[9px] text-slate-400">
                            {new Date(p.uploadedAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackLocalCamera();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-[#24345c] dark:bg-[#131e3a] dark:text-slate-300"
              >
                <Camera className="h-3.5 w-3.5" />
                Use This Device Camera
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#1d4ed8]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {receivedPhotos.length > 0 ? 'Edit Photos in Lab' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
