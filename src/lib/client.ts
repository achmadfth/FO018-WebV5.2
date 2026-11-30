import type { FormData as DraftData } from './form';

export type Session = { user: { id: string; name: string; email: string }; csrfToken: string };
export type Draft = { id: string; title: string; revision: number; data: DraftData; updatedAt: string };
export type Attachment = { id: string; slot: 1 | 2 | 3; name: string; size: number; mime: string; createdAt: string };
export class ClientError extends Error {
  constructor(message: string, public status: number, public code?: string, public errors: Record<string, string> = {}, public requestId?: string) { super(message); }
}
export async function responseError(response: Response): Promise<ClientError> {
  const payload = await response.json().catch(() => ({})) as { error?: string; code?: string; errors?: Record<string, string>; requestId?: string };
  const authMessages: Record<string, string> = {
    INVALID_EMAIL_OR_PASSWORD: 'E-mail atau kata sandi tidak sesuai.',
    USER_ALREADY_EXISTS: 'E-mail ini sudah terdaftar. Silakan masuk.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'E-mail ini sudah terdaftar. Silakan masuk.',
    PASSWORD_TOO_SHORT: 'Kata sandi harus terdiri dari setidaknya 12 karakter.',
    PASSWORD_TOO_LONG: 'Kata sandi maksimal 128 karakter.',
    INVALID_PASSWORD: 'Kata sandi saat ini tidak sesuai.',
    TOO_MANY_REQUESTS: 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.',
  };
  return new ClientError(payload.error || (payload.code && authMessages[payload.code]) || `Permintaan gagal (${response.status}). Silakan coba lagi.`, response.status, payload.code, payload.errors, payload.requestId);
}
export async function api<T>(path: string, options: RequestInit = {}, csrfToken?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (csrfToken) headers.set('x-csrf-token', csrfToken);
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw await responseError(response);
  return response.json() as Promise<T>;
}

export async function loadActiveSession(): Promise<Session> {
  const session = await api<Session>('/api/session');
  return api<Session>('/api/session', { method: 'POST' }, session.csrfToken);
}
export function message(error: unknown): string {
  if (error instanceof ClientError) return `${error.message}${error.requestId ? ` Referensi: ${error.requestId}` : ''}`;
  return 'Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.';
}
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
