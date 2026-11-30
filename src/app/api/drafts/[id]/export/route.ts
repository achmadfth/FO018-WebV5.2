import { ownedDraft } from '@/lib/drafts';
import { renderDocuments } from '@/lib/documents';
import { validateData } from '@/lib/form';
import { ApiError, apiError, audit, rateLimit, readJson, requireUser } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 150;
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const { user } = await requireUser(request, true);
    const { id } = await context.params;
    const draft = await ownedDraft(id, user.id);
    const body = await readJson(request, 1024);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(422, 'Permintaan ekspor tidak valid.');
    const input = body as Record<string, unknown>;
    if (Object.keys(input).some(key => key !== 'format' && key !== 'revision') || (input.format !== 'docx' && input.format !== 'pdf') || !Number.isSafeInteger(input.revision) || (input.revision as number) < 1) throw new ApiError(422, 'Format atau revisi ekspor tidak valid.');
    if (draft.revision !== input.revision) throw new ApiError(409, 'Draf berubah. Simpan atau muat ulang sebelum mengekspor.', 'CONFLICT');
    await rateLimit(user.id, `export.${input.format}`, input.format === 'pdf' ? 5 : 15, 60);
    const checked = validateData(draft.data);
    if (!checked.data) throw new ApiError(422, 'Data draf tidak valid untuk ekspor.', 'VALIDATION', checked.errors);
    const bytes = await renderDocuments(checked.data, input.format);
    // A save/delete during conversion must not silently return an obsolete export.
    const current = await ownedDraft(id, user.id);
    if (current.revision !== input.revision) throw new ApiError(409, 'Draf berubah selama ekspor. Coba kembali dengan revisi tersimpan.', 'CONFLICT');
    await audit(`document.export.${input.format}`, user.id, id);
    const mime = input.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    return new Response(new Uint8Array(bytes), { headers: {
      'Content-Type': mime, 'Content-Length': String(bytes.length),
      'Content-Disposition': `attachment; filename="FO018-${id}-r${draft.revision}.${input.format}"`,
      'Cache-Control': 'no-store, private', 'Pragma': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    } });
  } catch (error) { return apiError(error); }
}
