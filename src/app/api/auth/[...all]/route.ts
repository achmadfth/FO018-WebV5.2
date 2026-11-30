import { z } from 'zod';
import { auth, allowSignup } from '@/lib/auth';
import { db } from '@/lib/db';
import { ApiError, apiError, assertOrigin, audit, json, rateLimit, readJson, requireUser } from '@/lib/security';
import { authClientKey } from '@/lib/ingress';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ all: string[] }> };
const email = z.email().max(254);
const password = z.string().min(12).max(128);
const signIn = z.object({ email, password: z.string().min(1).max(128) }).strict();
const signUp = z.object({ name: z.string().trim().min(1).max(100).regex(/^[^\u0000-\u001f\u007f]*$/u), email, password }).strict();
const passwordChange = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }).strict();

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    assertOrigin(request);
    const path = (await context.params).all.join('/');
    if (!['sign-in/email', 'sign-up/email', 'sign-out', 'change-password'].includes(path)) {
      throw new ApiError(404, 'Layanan autentikasi tidak tersedia.');
    }
    if (path === 'sign-in/email' || path === 'sign-up/email') {
      if (request.headers.get('x-fo018-intent') !== 'authenticate') {
        throw new ApiError(403, 'Header autentikasi aplikasi wajib disertakan.', 'CSRF');
      }
      await rateLimit(authClientKey(request), `auth.client.${path}`, path === 'sign-in/email' ? 30 : 20, path === 'sign-in/email' ? 60 : 3600);
    }
    const input = await readJson(request, 16 * 1024);
    let body: Record<string, unknown>;
    let actor: string | undefined;
    if (path === 'sign-in/email') {
      const parsed = signIn.safeParse(input);
      if (!parsed.success) throw new ApiError(422, 'Masukkan e-mail dan kata sandi yang valid.');
      await rateLimit(parsed.data.email.toLowerCase(), 'auth.sign_in', 10, 15 * 60);
      await rateLimit('public', 'auth.capacity.sign_in', 300, 60);
      body = parsed.data;
    } else if (path === 'sign-up/email') {
      if (!allowSignup) throw new ApiError(403, 'Pendaftaran akun dinonaktifkan. Hubungi pengelola.');
      const parsed = signUp.safeParse(input);
      if (!parsed.success) throw new ApiError(422, 'Gunakan nama, e-mail valid, dan kata sandi 12–128 karakter.');
      await rateLimit(parsed.data.email.toLowerCase(), 'auth.sign_up', 5, 60 * 60);
      await rateLimit('public', 'auth.capacity.sign_up', 50, 60);
      body = parsed.data;
    } else if (path === 'change-password') {
      const { user } = await requireUser(request, true);
      actor = user.id;
      await rateLimit(user.id, 'auth.change_password', 5, 15 * 60);
      const parsed = passwordChange.safeParse(input);
      if (!parsed.success) throw new ApiError(422, 'Masukkan kata sandi saat ini dan kata sandi baru 12–128 karakter.');
      if (parsed.data.currentPassword === parsed.data.newPassword) {
        throw new ApiError(422, 'Kata sandi baru harus berbeda dari kata sandi saat ini.');
      }
      body = { ...parsed.data, revokeOtherSessions: true };
    } else {
      const { user } = await requireUser(request, true);
      actor = user.id;
      await rateLimit(user.id, 'auth.sign_out', 30, 60);
      if (!z.object({}).strict().safeParse(input).success) throw new ApiError(422, 'Permintaan keluar tidak valid.');
      body = {};
    }
    const previous = path === 'sign-in/email' || path === 'sign-up/email'
      ? await auth.api.getSession({ headers: request.headers }) : null;
    const headers = new Headers(request.headers);
    headers.delete('content-length');
    const response = await auth.handler(new Request(request.url, {
      method: 'POST', headers, body: JSON.stringify(body),
    }));
    if (!response.ok) {
      await audit(path === 'sign-in/email' ? 'auth.sign_in_failed' : 'auth.rejected', actor);
      if (response.status >= 500) throw new ApiError(500, 'Layanan autentikasi tidak tersedia. Coba lagi nanti.');
      if (response.status === 429) throw new ApiError(429, 'Terlalu banyak permintaan. Coba lagi nanti.', 'RATE_LIMIT');
      if (path === 'sign-in/email') throw new ApiError(401, 'E-mail atau kata sandi tidak sesuai.');
      if (path === 'change-password') throw new ApiError(400, 'Kata sandi saat ini tidak sesuai atau perubahan ditolak.');
      throw new ApiError(400, 'Permintaan autentikasi ditolak. Periksa data Anda.');
    }
    if (previous) await db.session.deleteMany({ where: { id: previous.session.id } });
    // Better Auth's token stays in its HttpOnly cookie, never in browser-readable JSON.
    const result: unknown = await response.json();
    let payload: unknown = { ok: true };
    if (path === 'sign-in/email' || path === 'sign-up/email') {
      const parsed = z.object({ user: z.object({ id: z.string(), name: z.string(), email: z.string() }) }).safeParse(result);
      if (!parsed.success) throw new Error('Unexpected authentication response.');
      payload = { user: parsed.data.user };
      actor = parsed.data.user.id;
    }
    await audit(path === 'sign-in/email' ? 'auth.sign_in' : path === 'sign-up/email' ? 'auth.sign_up' : path === 'change-password' ? 'auth.password_change' : 'auth.sign_out', actor);
    const output = json(payload);
    // Multiple Set-Cookie values must remain separate (never comma-joined).
    for (const cookie of response.headers.getSetCookie()) output.headers.append('Set-Cookie', cookie);
    return output;
  } catch (error) { return apiError(error); }
}

export async function GET(): Promise<Response> {
  return apiError(new ApiError(404, 'Layanan autentikasi tidak tersedia.'));
}
