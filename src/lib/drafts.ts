import type { Draft as DraftRecord, Prisma } from '@prisma/client';
import type { FormData } from './form';
import { db } from './db';
import { ApiError, audit } from './security';
import { deleteStoredFile, removeDraftFiles } from './storage';

export type { DraftRecord };
export type DraftDTO = { id: string; title: string; revision: number; data: FormData; updatedAt: string };

export async function ownedDraft(id: string, userId: string): Promise<DraftRecord> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(404, 'Draf tidak ditemukan.');
  }
  const record = await db.draft.findFirst({ where: { id, ownerId: userId } });
  if (!record) throw new ApiError(404, 'Draf tidak ditemukan.');
  return record;
}

export function draftDTO(record: DraftRecord): DraftDTO {
  const data = record.data as unknown as FormData;
  return {
    id: record.id,
    title: record.title,
    revision: record.revision,
    data: Object.hasOwn(data.fields, 'LampiranWebsite') ? data : { fields: { ...data.fields, LampiranWebsite: '' } },
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function jsonData(data: FormData): Prisma.InputJsonValue {
  return data as unknown as Prisma.InputJsonValue;
}

// Tombstones survive DB deletion and process crashes; no filesystem paths enter logs.
// Request-triggered cleanup is bounded, and failed jobs remain available for retry.
export async function retryFileCleanup(draftId?: string): Promise<void> {
  const pending = await db.fileCleanupJob.findMany({
    ...(draftId ? { where: { draftId } } : {}),
    orderBy: { createdAt: 'asc' },
    take: 5,
  });
  for (const job of pending) {
    try {
      await removeDraftFiles(job.draftId);
      await db.fileCleanupJob.deleteMany({ where: { draftId: job.draftId } });
      await audit('storage.cleanup', undefined, job.draftId);
    } catch {
      await audit('storage.cleanup_retry', undefined, job.draftId);
    }
  }
  // Uploads register cleanup before writing; leave active uploads a five-minute grace.
  const files = await db.storedFileCleanupJob.findMany({
    where: { createdAt: { lte: new Date(Date.now() - 5 * 60 * 1000) } },
    orderBy: { createdAt: 'asc' },
    take: 5,
  });
  for (const file of files) {
    try {
      await deleteStoredFile(file.storageKey);
      await db.storedFileCleanupJob.deleteMany({ where: { storageKey: file.storageKey } });
      await audit('storage.file_cleanup');
    } catch {
      await audit('storage.file_cleanup_retry');
    }
  }
}
