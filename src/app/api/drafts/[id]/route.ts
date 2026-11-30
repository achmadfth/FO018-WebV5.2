import { z } from 'zod';
import { db } from '@/lib/db';
import { validateData } from '@/lib/form';
import { draftDTO, jsonData, ownedDraft, retryFileCleanup } from '@/lib/drafts';
import { ApiError, apiError, audit, json, rateLimit, readJson, requireUser } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };
const updateSchema = z.object({ revision: z.number().int().min(1).max(2147483646), data: z.unknown() }).strict();

export async function GET(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request);
    await rateLimit(user.id, 'draft.read', 120, 60);
    const { id } = await context.params;
    const record = await ownedDraft(id, user.id);
    const attachments = await db.attachment.findMany({
      where: { draftId: record.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, slot: true, name: true, size: true, mime: true, createdAt: true },
    });
    return json({ draft: draftDTO(record), attachments: attachments.map(item => ({ ...item, createdAt: item.createdAt.toISOString() })) });
  } catch (error) { return apiError(error); }
}

export async function PUT(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request, true);
    await rateLimit(user.id, 'draft.save', 120, 60);
    const { id } = await context.params;
    await ownedDraft(id, user.id);
    const parsed = updateSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(422, 'Data draf tidak valid.', undefined, { _form: 'Sertakan revision bilangan bulat dan data formulir yang valid.' });
    const validated = validateData(parsed.data.data);
    if (!validated.data) throw new ApiError(422, 'Periksa data formulir.', undefined, validated.errors);
    const data = validated.data;
    const record = await db.$transaction(async transaction => {
      const result = await transaction.draft.updateMany({
        where: { id, ownerId: user.id, revision: parsed.data.revision },
        data: { data: jsonData(data), revision: { increment: 1 } },
      });
      if (result.count !== 1) {
        const exists = await transaction.draft.findFirst({ where: { id, ownerId: user.id }, select: { id: true } });
        if (!exists) throw new ApiError(404, 'Draf tidak ditemukan.');
        throw new ApiError(409, 'Draf telah berubah. Muat ulang sebelum menyimpan kembali.', 'CONFLICT');
      }
      const updated = await transaction.draft.findUnique({ where: { id } });
      if (!updated) throw new ApiError(404, 'Draf tidak ditemukan.');
      return updated;
    });
    await audit('draft.save', user.id, id);
    return json({ draft: draftDTO(record) });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request, true);
    await rateLimit(user.id, 'draft.delete', 30, 60);
    const { id } = await context.params;
    await ownedDraft(id, user.id);
    await db.$transaction(async transaction => {
      const locked = await transaction.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Draft" WHERE "id" = ${id}::uuid AND "ownerId" = ${user.id} FOR UPDATE
      `;
      if (!locked.length) throw new ApiError(404, 'Draf tidak ditemukan.');
      await transaction.fileCleanupJob.upsert({ where: { draftId: id }, create: { draftId: id }, update: {} });
      await transaction.draft.delete({ where: { id } });
    });
    await audit('draft.delete', user.id, id);
    await retryFileCleanup(id);
    return json({ ok: true });
  } catch (error) { return apiError(error); }
}
