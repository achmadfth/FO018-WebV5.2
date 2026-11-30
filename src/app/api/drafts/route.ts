import { z } from 'zod';
import { db } from '@/lib/db';
import { emptyData } from '@/lib/form';
import { draftDTO, jsonData, retryFileCleanup } from '@/lib/drafts';
import { ApiError, apiError, audit, json, rateLimit, readJson, requireUser } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const createSchema = z.object({
  title: z.string().trim().min(1).max(160).regex(/^[^\u0000-\u001f\u007f]*$/u).optional(),
}).strict();

export async function GET(request: Request): Promise<Response> {
  try {
    const { user } = await requireUser(request);
    await rateLimit(user.id, 'draft.list', 60, 60);
    await retryFileCleanup();
    const records = await db.draft.findMany({ where: { ownerId: user.id }, orderBy: { updatedAt: 'desc' } });
    return json({ drafts: records.map(draftDTO) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const { user } = await requireUser(request, true);
    await rateLimit(user.id, 'draft.create', 20, 60 * 60);
    const parsed = createSchema.safeParse(await readJson(request, 4096));
    if (!parsed.success) throw new ApiError(422, 'Judul draf tidak valid.', undefined, { title: 'Gunakan judul 1–160 karakter tanpa karakter kontrol.' });
    await retryFileCleanup();
    const record = await db.draft.create({ data: {
      ownerId: user.id,
      title: parsed.data.title ?? 'Draf penelitian',
      data: jsonData(emptyData()),
    } });
    await audit('draft.create', user.id, record.id);
    return json({ draft: draftDTO(record) }, 201);
  } catch (error) { return apiError(error); }
}
