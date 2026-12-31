import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Session configuration
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_PHOTOS_PER_SESSION = 20;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB decoded image limit
const SESSION_ID_RE = /^[A-Za-z0-9_-]{4,32}$/;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

interface TransferredPhoto {
  id: string;
  name: string;
  senderName: string;
  dataUrl: string;
  width: number;
  height: number;
  uploadedAt: string;
}

interface PhoneSession {
  id: string;
  createdAt: number;
  expiresAt: number;
  connectedPhones: number;
  photos: TransferredPhoto[];
  clients: Set<Response>;
}

const sessions = new Map<string, PhoneSession>();

function generateSessionId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function sanitizeText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sendSse(res: Response, event: string, payload: unknown): void {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // Client disconnected; cleanup happens on 'close'
  }
}

function broadcast(session: PhoneSession, event: string, payload: unknown): void {
  for (const client of session.clients) {
    sendSse(client, event, payload);
  }
}

function getValidSession(rawId: string): PhoneSession | null {
  const id = rawId.trim().toUpperCase();
  if (!SESSION_ID_RE.test(id)) return null;
  const session = sessions.get(id);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    for (const client of session.clients) {
      sendSse(client, 'session:expired', { sessionId: id });
      client.end();
    }
    sessions.delete(id);
    return null;
  }
  return session;
}

// Periodically purge expired sessions so memory stays lean
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now > session.expiresAt) {
      for (const client of session.clients) {
        sendSse(client, 'session:expired', { sessionId: id });
        client.end();
      }
      sessions.delete(id);
    }
  }
}, 2 * 60 * 1000).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // JSON body parser scoped to phone-transfer endpoints
  const uploadJsonParser = express.json({ limit: '10mb' });

  // Return public APP_URL hint if configured (never exposes secrets)
  app.get('/api/phone-transfer/config', (_req: Request, res: Response) => {
    const rawUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const appUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
    res.json({ appUrl });
  });

  // Create a new isolated QR upload session
  app.post('/api/phone-transfer/session', (_req: Request, res: Response) => {
    let id = generateSessionId();
    while (sessions.has(id)) {
      id = generateSessionId();
    }
    const now = Date.now();
    const session: PhoneSession = {
      id,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      connectedPhones: 0,
      photos: [],
      clients: new Set<Response>(),
    };
    sessions.set(id, session);

    const rawUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const appUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';

    res.status(201).json({
      sessionId: id,
      expiresAt: session.expiresAt,
      sharePath: `/?phone-upload=${id}`,
      appUrl,
    });
  });

  // Check session status and list received photos (for initial sync & reconnect fallback)
  app.get('/api/phone-transfer/:sessionId/photos', (req: Request, res: Response) => {
    const session = getValidSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ exists: false, error: 'Session expired or not found.' });
      return;
    }
    res.json({
      exists: true,
      sessionId: session.id,
      expiresAt: session.expiresAt,
      connectedPhones: session.connectedPhones,
      photos: session.photos,
    });
  });

  // Customer phone pings immediately upon opening the QR upload page
  app.post('/api/phone-transfer/:sessionId/ping', (req: Request, res: Response) => {
    const session = getValidSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ error: 'Session expired or not found.' });
      return;
    }
    session.expiresAt = Math.max(session.expiresAt, Date.now() + SESSION_TTL_MS);
    session.connectedPhones += 1;
    broadcast(session, 'phone:connected', {
      connectedPhones: session.connectedPhones,
      at: new Date().toISOString(),
    });
    res.json({ ok: true, sessionId: session.id, expiresAt: session.expiresAt });
  });

  // Real-time Server-Sent Events stream for the shop owner's Photo Studio Lab
  app.get('/api/phone-transfer/:sessionId/stream', (req: Request, res: Response) => {
    const session = getValidSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ error: 'Session expired or not found.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    session.clients.add(res);
    sendSse(res, 'init', {
      sessionId: session.id,
      expiresAt: session.expiresAt,
      connectedPhones: session.connectedPhones,
      photos: session.photos,
    });

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // Closed
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      session.clients.delete(res);
    });
  });

  // Upload a photo from the customer's mobile phone to the shop owner's session
  app.post(
    '/api/phone-transfer/:sessionId/upload',
    uploadJsonParser,
    (req: Request, res: Response) => {
      const session = getValidSession(String(req.params.sessionId || ''));
      if (!session) {
        res.status(404).json({ error: 'This upload code has expired. Please scan the new QR code.' });
        return;
      }

      if (session.photos.length >= MAX_PHOTOS_PER_SESSION) {
        res.status(429).json({
          error: `Maximum ${MAX_PHOTOS_PER_SESSION} photos allowed per QR session.`,
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      if (!IMAGE_DATA_URL_RE.test(dataUrl)) {
        res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP image.' });
        return;
      }

      const base64Part = dataUrl.split(',')[1] || '';
      const approxBytes = Math.floor((base64Part.length * 3) / 4);
      if (approxBytes > MAX_IMAGE_BYTES) {
        res.status(413).json({ error: 'Image is too large. Please keep it under 6 MB.' });
        return;
      }

      const senderName = sanitizeText(body?.senderName, 'Customer', 40);
      const rawName = sanitizeText(body?.name, 'Phone Photo', 60);
      const width = Number.isFinite(Number(body?.width))
        ? Math.max(1, Math.min(8000, Math.round(Number(body?.width))))
        : 0;
      const height = Number.isFinite(Number(body?.height))
        ? Math.max(1, Math.min(8000, Math.round(Number(body?.height))))
        : 0;

      const photo: TransferredPhoto = {
        id: `MP-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name: rawName,
        senderName,
        dataUrl,
        width,
        height,
        uploadedAt: new Date().toISOString(),
      };

      session.photos.push(photo);
      session.expiresAt = Math.max(session.expiresAt, Date.now() + SESSION_TTL_MS);

      broadcast(session, 'photo:added', { photo });

      res.status(201).json({
        ok: true,
        photo: {
          id: photo.id,
          name: photo.name,
          senderName: photo.senderName,
          uploadedAt: photo.uploadedAt,
        },
      });
    }
  );

  // Close/clear a session
  app.delete('/api/phone-transfer/:sessionId', (req: Request, res: Response) => {
    const id = String(req.params.sessionId || '').trim().toUpperCase();
    const session = sessions.get(id);
    if (session) {
      for (const client of session.clients) {
        sendSse(client, 'session:expired', { sessionId: id });
        client.end();
      }
      sessions.delete(id);
    }
    res.json({ ok: true });
  });

  // Explicitly serve MediaPipe WASM & TFLite models with exact MIME types before Vite/SPA fallback
  const mediapipeDir = path.resolve(__dirname, 'public', 'mediapipe');
  if (fs.existsSync(mediapipeDir)) {
    app.use(
      '/mediapipe',
      express.static(mediapipeDir, {
        fallthrough: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.wasm')) {
            res.setHeader('Content-Type', 'application/wasm');
          } else if (filePath.endsWith('.tflite')) {
            res.setHeader('Content-Type', 'application/octet-stream');
          } else if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          }
          res.setHeader('Cache-Control', 'public, max-age=86400');
        },
      })
    );
  }

  // Mount Vite middleware in dev, or serve static dist/ in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`POS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
