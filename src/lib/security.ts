import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { auth, authOrigin, authSecret } from './auth';
import { db } from './db';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly errors?: Record<string, string>,
  ) { super(message); this.name = 'ApiError'; }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: {
    'Cache-Control': 'no-store, private',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  } });
}

export function apiError(error: unknown): Response {
  const requestId = randomUUID();
  const known = error instanceof ApiError;
  const status = known ? error.status : 500;
  // Do not serialize exception text, request URLs, headers, user data or DB errors.
  console.error(JSON.stringify({ event: 'api.error', requestId, status, category: known ? 'expected' : 'internal' }));
  const response = json({
    error: known ? error.message : 'Terjadi kesalahan server. Silakan coba lagi.',
    ...(known && error.code ? { code: error.code } : {}),
    ...(known && error.errors ? { errors: error.errors } : {}),
    requestId,
  }, status);
  response.headers.set('X-Request-ID', requestId);
  return response;
}

export function assertOrigin(request: Request): void {
  if (request.headers.get('origin') !== authOrigin || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new ApiError(403, 'Asal permintaan tidak diizinkan.', 'CSRF');
  }
}

function equalToken(received: string | null, expected: string): boolean {
  if (!received || received.length > 256) return false;
  const actual = Buffer.from(received, 'utf8');
  const target = Buffer.from(expected, 'utf8');
  return actual.length === target.length && timingSafeEqual(actual, target);
}

export async function requireUser(request: Request, mutation = false): Promise<{
  user: { id: string; name: string; email: string };
  session: { id: string };
  csrfToken: string;
}> {
  if (mutation) assertOrigin(request);
  const authenticated = await auth.api.getSession({ headers: request.headers });
  if (!authenticated) throw new ApiError(401, 'Silakan masuk terlebih dahulu.', 'UNAUTHENTICATED');
  const stored = await db.session.findUnique({ where: { id: authenticated.session.id } });
  if (!stored || stored.userId !== authenticated.user.id) {
    throw new ApiError(401, 'Sesi tidak berlaku. Silakan masuk kembali.', 'UNAUTHENTICATED');
  }
  if (mutation && !equalToken(request.headers.get('x-csrf-token'), stored.csrfToken)) {
    throw new ApiError(403, 'Token keamanan tidak valid. Muat ulang halaman.', 'CSRF');
  }
  const now = new Date();
  const idleCutoff = new Date(now.getTime() - 30 * 60 * 1000);
  const absoluteCutoff = new Date(now.getTime() - 8 * 60 * 60 * 1000);
  if (stored.expiresAt <= now || stored.createdAt <= absoluteCutoff || stored.lastActiveAt <= idleCutoff) {
    throw new ApiError(401, 'Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED');
  }
  // Only authenticated mutations may extend the idle deadline.
  if (mutation) {
    const active = await db.session.updateMany({
      where: {
        id: stored.id,
        userId: authenticated.user.id,
        expiresAt: { gt: now },
        createdAt: { gt: absoluteCutoff },
        lastActiveAt: { gt: idleCutoff },
      },
      data: { lastActiveAt: now },
    });
    if (active.count !== 1) throw new ApiError(401, 'Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED');
  }
  return {
    user: { id: authenticated.user.id, name: authenticated.user.name, email: authenticated.user.email },
    session: { id: stored.id },
    csrfToken: stored.csrfToken,
  };
}

export async function readJson(request: Request, maxBytes = 500_000): Promise<unknown> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 2 * 1024 * 1024) {
    throw new Error('Batas JSON tidak valid.');
  }
  if (!/^application\/json\s*(?:;\s*charset=utf-8\s*)?$/i.test(request.headers.get('content-type') ?? '')) {
    throw new ApiError(415, 'Gunakan Content-Type application/json.');
  }
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    throw new ApiError(413, 'Ukuran permintaan terlalu besar.');
  }
  if (!request.body) throw new ApiError(422, 'Isi JSON wajib disertakan.');
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  const deadline = Date.now() + 15_000;
  try {
    while (true) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new ApiError(408, 'Waktu penerimaan permintaan habis.');
      const timeout = Promise.withResolvers<never>();
      const timer = setTimeout(() => timeout.reject(new ApiError(408, 'Waktu penerimaan permintaan habis.')), remaining);
      const next = await Promise.race([reader.read(), timeout.promise]).finally(() => clearTimeout(timer));
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maxBytes) throw new ApiError(413, 'Ukuran permintaan terlalu besar.');
      bytes.set(next.value, size - next.value.byteLength);
    }
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size))) as unknown; }
    catch { throw new ApiError(422, 'JSON tidak valid.'); }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'Permintaan tidak dapat dibaca.');
  } finally { reader.releaseLock(); }
}

export async function rateLimit(userId: string, action: string, limit: number, windowSeconds: number): Promise<void> {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowSeconds) || windowSeconds < 1) {
    throw new Error('Konfigurasi batas permintaan tidak valid.');
  }
  const key = createHmac('sha256', authSecret).update(JSON.stringify([action, userId])).digest('hex');
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "expiresAt")
    VALUES (${key}, 1, to_timestamp((floor(extract(epoch from CURRENT_TIMESTAMP) / ${windowSeconds}) + 1) * ${windowSeconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."expiresAt" <= CURRENT_TIMESTAMP THEN 1 ELSE LEAST("RateLimitBucket"."count" + 1, ${limit + 1}) END,
      "expiresAt" = CASE WHEN "RateLimitBucket"."expiresAt" <= CURRENT_TIMESTAMP
        THEN to_timestamp((floor(extract(epoch from CURRENT_TIMESTAMP) / ${windowSeconds}) + 1) * ${windowSeconds})
        ELSE "RateLimitBucket"."expiresAt" END
    RETURNING "count"
  `;
  if (!rows[0] || rows[0].count > limit) throw new ApiError(429, 'Terlalu banyak permintaan. Coba lagi nanti.', 'RATE_LIMIT');
}

export async function audit(event: string, userId?: string, resourceId?: string): Promise<void> {
  const safeEvent = /^[a-z][a-z0-9_.-]{0,79}$/.test(event) ? event : 'audit.invalid_event';
  const pseudonym = (value: string) => createHmac('sha256', authSecret).update(value).digest('hex').slice(0, 24);
  console.info(JSON.stringify({
    event: safeEvent,
    at: new Date().toISOString(),
    ...(userId ? { actor: pseudonym(userId) } : {}),
    ...(resourceId ? { resource: pseudonym(resourceId) } : {}),
  }));
}
