import { db } from '@/lib/db';
import { ownedDraft } from '@/lib/drafts';
import { ApiError, apiError, audit, json, rateLimit, requireUser } from '@/lib/security';
import { deleteStoredFile, MAX_ATTACHMENT_BYTES, MAX_MULTIPART_BYTES, storeAttachment, validateAttachmentBytes } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90;
type Context = { params: Promise<{ id: string }> };
// Absolute body-receive deadline, independent of hosting maxDuration or chunk activity.
const MULTIPART_RECEIVE_TIMEOUT_MS = 30_000;

function inspectMultipartEnvelope(bytes: Buffer, contentType: string): void {
  const boundary = /(?:^|;)\s*boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  const value = boundary?.[1] || boundary?.[2];
  if (!value || !/^[0-9A-Za-z'()+_,./:=?-]{1,70}$/.test(value)) throw new ApiError(400, 'Batas multipart tidak valid.');
  const marker = Buffer.from(`--${value}`);
  const nextMarker = Buffer.from(`\r\n--${value}`);
  let offset = 0;
  let parts = 0;
  while (offset < bytes.length) {
    if (!bytes.subarray(offset, offset + marker.length).equals(marker)) throw new ApiError(400, 'Format multipart tidak valid.');
    offset += marker.length;
    if (bytes.subarray(offset, offset + 2).toString() === '--') {
      const remaining = bytes.subarray(offset + 2).toString();
      if (remaining !== '' && remaining !== '\r\n') throw new ApiError(400, 'Akhir multipart tidak valid.');
      return;
    }
    if (++parts > 2 || bytes.subarray(offset, offset + 2).toString() !== '\r\n') throw new ApiError(422, 'Unggah tepat satu berkas dan satu nomor lampiran.');
    const headerEnd = bytes.indexOf('\r\n\r\n', offset + 2);
    if (headerEnd < 0 || headerEnd - offset > 8192) throw new ApiError(400, 'Header unggahan tidak valid.');
    const headers = bytes.subarray(offset + 2, headerEnd).toString('utf8');
    if (/filename\*\s*=/i.test(headers)) throw new ApiError(422, 'Nama berkas tidak didukung.');
    const filename = /(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|([^;\r\n]*))/im.exec(headers);
    const rawName = filename?.[1] ?? filename?.[2];
    if (rawName !== undefined && (/[\\/\u0000-\u001f\u007f]/.test(rawName) || rawName === '.' || rawName === '..')) throw new ApiError(422, 'Nama berkas tidak boleh berisi jalur direktori.');
    const next = bytes.indexOf(nextMarker, headerEnd + 4);
    if (next < 0) throw new ApiError(400, 'Multipart tidak lengkap.');
    offset = next + 2;
  }
  throw new ApiError(400, 'Multipart tidak lengkap.');
}

async function boundedMultipart(request: Request): Promise<FormData> {
  const contentType = request.headers.get('content-type') || '';
  if (!/^multipart\/form-data\s*;/i.test(contentType) || contentType.length > 256) throw new ApiError(415, 'Gunakan unggahan multipart.');
  const claimed = request.headers.get('content-length');
  if (claimed && (!/^\d+$/.test(claimed) || Number(claimed) > MAX_MULTIPART_BYTES)) throw new ApiError(413, 'Ukuran permintaan unggahan terlalu besar.');
  if (!request.body) throw new ApiError(400, 'Berkas belum dipilih.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const deadline = Date.now() + MULTIPART_RECEIVE_TIMEOUT_MS;
  const interrupted = Promise.withResolvers<never>();
  const timeoutError = new ApiError(408, 'Waktu unggahan habis. Silakan coba kembali.');
  const cancel = (error: ApiError) => {
    interrupted.reject(error);
    // Do not let an uncooperative stream's cancellation delay the response.
    void reader.cancel(error).catch(() => undefined);
  };
  const onAbort = () => cancel(new ApiError(408, 'Unggahan terputus. Silakan coba kembali.'));
  const timer = setTimeout(() => cancel(timeoutError), MULTIPART_RECEIVE_TIMEOUT_MS);
  request.signal.addEventListener('abort', onAbort, { once: true });
  try {
    if (request.signal.aborted) throw new ApiError(408, 'Unggahan terputus. Silakan coba kembali.');
    while (true) {
      if (Date.now() >= deadline) throw timeoutError;
      // One timer for the entire receive, never an idle timeout reset per chunk.
      // Promise.race observes read rejection even when interruption wins.
      const { done, value } = await Promise.race([reader.read(), interrupted.promise]);
      if (request.signal.aborted) throw new ApiError(408, 'Unggahan terputus. Silakan coba kembali.');
      if (Date.now() >= deadline) throw timeoutError;
      if (done) break;
      length += value.byteLength;
      if (length > MAX_MULTIPART_BYTES) throw new ApiError(413, 'Ukuran permintaan unggahan terlalu besar.');
      chunks.push(value);
    }
  } catch (error) {
    chunks.length = 0;
    void reader.cancel(error).catch(() => undefined);
    throw error;
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks, length);
  chunks.length = 0;
  inspectMultipartEnvelope(bytes, contentType);
  try {
    // Native multipart parsing happens only after a hard streaming byte bound.
    return await new Response(bytes, { headers: { 'Content-Type': contentType } }).formData();
  } catch { throw new ApiError(400, 'Format unggahan tidak valid.'); }
}

export async function POST(request: Request, context: Context): Promise<Response> {
  let storedKey: string | undefined;
  let committed = false;
  try {
    const { user } = await requireUser(request, true);
    const { id } = await context.params;
    const draft = await ownedDraft(id, user.id);
    await rateLimit(user.id, 'attachment.upload', 20, 3600);
    const body = await boundedMultipart(request);
    if (Array.from(body.keys()).some(key => key !== 'file' && key !== 'slot') || body.getAll('file').length !== 1 || body.getAll('slot').length !== 1) throw new ApiError(422, 'Unggah tepat satu berkas dan satu nomor lampiran.');
    const file = body.get('file');
    const slot = body.get('slot');
    if (!(file instanceof File) || typeof slot !== 'string' || !/^[123]$/.test(slot)) throw new ApiError(422, 'Berkas dan nomor lampiran (1–3) wajib diisi.');
    if (/[\\/\u0000-\u001f\u007f]/.test(file.name) || file.name === '.' || file.name === '..') throw new ApiError(422, 'Nama berkas tidak boleh berisi jalur direktori.');
    if (!file.size || file.size > MAX_ATTACHMENT_BYTES) throw new ApiError(413, 'Ukuran berkas maksimal 10 MiB.');
    const { bytes, mime } = await validateAttachmentBytes(Buffer.from(await file.arrayBuffer()), file.type);
    const name = file.name.trim().slice(0, 180) || 'lampiran';
    const attachment = await db.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Draft" WHERE "id" = ${draft.id}::uuid AND "ownerId" = ${user.id} FOR UPDATE`;
      if (!rows.length) throw new ApiError(404, 'Draf tidak ditemukan.');
      const draftId = rows[0].id;
      if (await tx.attachment.count({ where: { draftId } }) >= 10) throw new ApiError(422, 'Maksimal 10 berkas lampiran per draf.');
      storedKey = await storeAttachment(draftId, bytes);
      const created = await tx.attachment.create({ data: { draftId, slot: Number(slot), name, storageKey: storedKey, size: bytes.length, mime, v5Verified: true } });
      await tx.storedFileCleanupJob.delete({ where: { storageKey: storedKey } });
      return created;
    }, { maxWait: 5000, timeout: 15000 });
    committed = true;
    await audit('attachment.upload', user.id, attachment.id);
    return json({ attachment: { id: attachment.id, slot: attachment.slot, name: attachment.name, size: attachment.size, mime: attachment.mime, createdAt: attachment.createdAt.toISOString() } }, 201);
  } catch (error) {
    if (storedKey && !committed) {
      try {
        await deleteStoredFile(storedKey);
        await db.storedFileCleanupJob.deleteMany({ where: { storageKey: storedKey } });
      } catch {
        // The provisional cleanup job remains durable if storage is unavailable.
        await audit('storage.cleanup_retry');
      }
    }
    return apiError(error);
  }
}
