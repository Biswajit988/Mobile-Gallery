// Cloudflare Worker + Durable Object backend for POS Management Plus
// Handles real-time QR Phone Connect (/api/phone-transfer/*) over mobile data
// while serving the built Vite SPA (./dist) via the ASSETS binding.

const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_PHOTOS_PER_SESSION = 20;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB decoded limit
const SESSION_ID_RE = /^[A-Za-z0-9_-]{4,32}$/;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function generateSessionId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function sanitizeText(raw, fallback, maxLen) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function encodeSse(event, payload) {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

export class PhoneSessionDO {
  constructor(state) {
    this.state = state;
    this.clients = new Set();
    this.loaded = false;
    this.meta = null;
  }

  async ensureLoaded() {
    if (this.loaded) return;
    this.meta = (await this.state.storage.get('session')) || null;
    this.loaded = true;
  }

  isExpired() {
    return !this.meta || Date.now() > this.meta.expiresAt;
  }

  broadcast(event, payload) {
    const chunk = encodeSse(event, payload);
    for (const controller of this.clients) {
      try {
        controller.enqueue(chunk);
      } catch {
        this.clients.delete(controller);
      }
    }
  }

  async alarm() {
    this.broadcast('session:expired', { sessionId: this.meta?.id || '' });
    for (const controller of this.clients) {
      try {
        controller.close();
      } catch {
        // Already closed
      }
    }
    this.clients.clear();
    this.meta = null;
    await this.state.storage.deleteAll();
  }

  async fetch(request) {
    await this.ensureLoaded();
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    const action = parts[3] || ''; // /api/phone-transfer/:sessionId/:action

    // Create / initialize session
    if (request.method === 'POST' && action === 'init') {
      const id = parts[2].toUpperCase();
      const now = Date.now();
      this.meta = {
        id,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        connectedPhones: 0,
        photos: [],
      };
      await this.state.storage.put('session', this.meta);
      await this.state.storage.setAlarm(this.meta.expiresAt);
      return json(
        {
          sessionId: id,
          expiresAt: this.meta.expiresAt,
          sharePath: `/?phone-upload=${id}`,
          appUrl: url.origin,
        },
        201
      );
    }

    // Close / delete session
    if (request.method === 'DELETE' && !action) {
      await this.alarm();
      return json({ ok: true });
    }

    if (this.isExpired()) {
      return json(
        { exists: false, error: 'This upload code has expired. Please scan the new QR code.' },
        404
      );
    }

    // GET /photos — sync list for shop owner
    if (request.method === 'GET' && action === 'photos') {
      return json({
        exists: true,
        sessionId: this.meta.id,
        expiresAt: this.meta.expiresAt,
        connectedPhones: this.meta.connectedPhones,
        photos: this.meta.photos,
      });
    }

    // POST /ping — customer mobile connected
    if (request.method === 'POST' && action === 'ping') {
      this.meta.connectedPhones += 1;
      this.meta.expiresAt = Math.max(this.meta.expiresAt, Date.now() + SESSION_TTL_MS);
      await this.state.storage.put('session', this.meta);
      await this.state.storage.setAlarm(this.meta.expiresAt);
      this.broadcast('phone:connected', {
        connectedPhones: this.meta.connectedPhones,
        at: new Date().toISOString(),
      });
      return json({ ok: true, sessionId: this.meta.id, expiresAt: this.meta.expiresAt });
    }

    // POST /upload — customer uploads photo from phone
    if (request.method === 'POST' && action === 'upload') {
      if (this.meta.photos.length >= MAX_PHOTOS_PER_SESSION) {
        return json({ error: `Maximum ${MAX_PHOTOS_PER_SESSION} photos allowed per QR session.` }, 429);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid upload payload.' }, 400);
      }

      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      if (!IMAGE_DATA_URL_RE.test(dataUrl)) {
        return json({ error: 'Please upload a valid JPG, PNG, or WebP image.' }, 400);
      }

      const base64Part = dataUrl.split(',')[1] || '';
      const approxBytes = Math.floor((base64Part.length * 3) / 4);
      if (approxBytes > MAX_IMAGE_BYTES) {
        return json({ error: 'Image is too large. Please keep it under 6 MB.' }, 413);
      }

      const photo = {
        id: `MP-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        name: sanitizeText(body?.name, 'Phone Photo', 60),
        senderName: sanitizeText(body?.senderName, 'Customer', 40),
        dataUrl,
        width: Number.isFinite(Number(body?.width))
          ? Math.max(1, Math.min(8000, Math.round(Number(body?.width))))
          : 0,
        height: Number.isFinite(Number(body?.height))
          ? Math.max(1, Math.min(8000, Math.round(Number(body?.height))))
          : 0,
        uploadedAt: new Date().toISOString(),
      };

      this.meta.photos.push(photo);
      this.meta.expiresAt = Math.max(this.meta.expiresAt, Date.now() + SESSION_TTL_MS);
      await this.state.storage.put('session', this.meta);
      await this.state.storage.setAlarm(this.meta.expiresAt);

      this.broadcast('photo:added', { photo });

      return json(
        {
          ok: true,
          photo: {
            id: photo.id,
            name: photo.name,
            senderName: photo.senderName,
            uploadedAt: photo.uploadedAt,
          },
        },
        201
      );
    }

    // GET /stream — Server-Sent Events live updates for shop owner
    if (request.method === 'GET' && action === 'stream') {
      const encoder = new TextEncoder();
      let streamController;
      let heartbeat;

      const stream = new ReadableStream({
        start: (controller) => {
          streamController = controller;
          this.clients.add(controller);
          controller.enqueue(
            encodeSse('init', {
              sessionId: this.meta.id,
              expiresAt: this.meta.expiresAt,
              connectedPhones: this.meta.connectedPhones,
              photos: this.meta.photos,
            })
          );
          heartbeat = setInterval(() => {
            try {
              controller.enqueue(encoder.encode(': ping\n\n'));
            } catch {
              clearInterval(heartbeat);
              this.clients.delete(controller);
            }
          }, 20000);
        },
        cancel: () => {
          if (heartbeat) clearInterval(heartbeat);
          if (streamController) this.clients.delete(streamController);
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    return json({ error: 'Not found' }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Handle real-time Phone Connect API routes via Durable Objects
    if (url.pathname.startsWith('/api/phone-transfer')) {
      if (request.method === 'GET' && url.pathname === '/api/phone-transfer/config') {
        return json({ appUrl: url.origin });
      }

      if (request.method === 'POST' && url.pathname === '/api/phone-transfer/session') {
        const sessionId = generateSessionId();
        const id = env.PHONE_SESSIONS.idFromName(sessionId);
        const stub = env.PHONE_SESSIONS.get(id);
        return stub.fetch(
          new Request(`${url.origin}/api/phone-transfer/${sessionId}/init`, { method: 'POST' })
        );
      }

      const match = url.pathname.match(/^\/api\/phone-transfer\/([^/]+)(\/.*)?$/);
      if (match) {
        const sessionId = decodeURIComponent(match[1]).trim().toUpperCase();
        if (!SESSION_ID_RE.test(sessionId)) {
          return json({ error: 'Invalid session ID.' }, 400);
        }
        const id = env.PHONE_SESSIONS.idFromName(sessionId);
        const stub = env.PHONE_SESSIONS.get(id);
        return stub.fetch(request);
      }

      return json({ error: 'Not found' }, 404);
    }

    // Serve static SPA assets (and SPA index fallback) from ./dist
    return env.ASSETS.fetch(request);
  },
};
