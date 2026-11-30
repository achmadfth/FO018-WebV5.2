import { db } from '@/lib/db';
import { ownedDraft } from '@/lib/drafts';
import { ApiError, apiError, audit, json, rateLimit, requireUser } from '@/lib/security';
import { deleteStoredFile, readStoredFile } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string; attachmentId: string }> };
function checkAttachmentId(id: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new ApiError(404, 'Lampiran tidak ditemukan.');
}

export async function GET(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request);
    const { id, attachmentId } = await context.params;
    await ownedDraft(id, user.id);
    checkAttachmentId(attachmentId);
    await rateLimit(user.id, 'attachment.download', 120, 60);
    const file = await db.attachment.findFirst({ where: { id: attachmentId, draftId: id } });
    if (!file) throw new ApiError(404, 'Lampiran tidak ditemukan.');
    if (!file.v5Verified) throw new ApiError(409, 'Lampiran lama belum diperiksa. Hapus dan unggah kembali.', 'FILE_NOT_VERIFIED');
    const bytes = await readStoredFile(file.storageKey);
    await audit('attachment.download', user.id, file.id);
    const extension = file.mime === 'application/pdf' ? 'pdf' : file.mime === 'image/png' ? 'png' : 'jpg';
    return new Response(new Uint8Array(bytes), { headers: {
      'Content-Type': file.mime, 'Content-Length': String(bytes.length),
      'Content-Disposition': `attachment; filename="lampiran-${file.id}.${extension}"`,
      'Cache-Control': 'no-store, private', 'Pragma': 'no-cache', 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    } });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request, true);
    const { id, attachmentId } = await context.params;
    await ownedDraft(id, user.id);
    checkAttachmentId(attachmentId);
    await rateLimit(user.id, 'attachment.delete', 60, 60);
    const storageKey = await db.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Draft" WHERE "id" = ${id}::uuid AND "ownerId" = ${user.id} FOR UPDATE`;
      if (!rows.length) throw new ApiError(404, 'Draf tidak ditemukan.');
      const file = await tx.attachment.findFirst({ where: { id: attachmentId, draftId: id } });
      if (!file) throw new ApiError(404, 'Lampiran tidak ditemukan.');
      await tx.storedFileCleanupJob.upsert({ where: { storageKey: file.storageKey }, create: { storageKey: file.storageKey }, update: {} });
      await tx.attachment.delete({ where: { id: attachmentId } });
      return file.storageKey;
    });
    try {
      await deleteStoredFile(storageKey);
      await db.storedFileCleanupJob.deleteMany({ where: { storageKey } });
    } catch { await audit('storage.cleanup_retry', user.id, attachmentId); }
    await audit('attachment.delete', user.id, attachmentId);
    return json({ ok: true });
  } catch (error) { return apiError(error); }
}
