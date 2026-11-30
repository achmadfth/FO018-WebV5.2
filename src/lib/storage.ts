import 'server-only';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { scanAttachment } from './antivirus';
import { db } from './db';
import { ApiError } from './security';

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_MULTIPART_BYTES = MAX_ATTACHMENT_BYTES + 64 * 1024;
// Storage paths accept only canonical lowercase UUIDs returned by the database.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ROOT = path.resolve(process.env.PRIVATE_STORAGE_DIR || path.join(process.cwd(), '.private'));
const PUBLIC = path.resolve(process.cwd(), 'public');
const relativeToPublic = path.relative(PUBLIC, ROOT);
if ((!path.isAbsolute(relativeToPublic) && relativeToPublic !== '..' && !relativeToPublic.startsWith('..' + path.sep)) || ROOT === path.parse(ROOT).root) {
  throw new Error('PRIVATE_STORAGE_DIR must be a private application directory outside public.');
}
function draftDirectory(draftId: string): string {
  if (!UUID.test(draftId)) throw new ApiError(404, 'Dokumen tidak ditemukan.');
  return path.join(ROOT, draftId);
}
function storedPath(key: string): string {
  const parts = key.split('/');
  if (parts.length !== 2 || !parts.every(value => UUID.test(value))) throw new Error('Invalid private storage key');
  return path.join(draftDirectory(parts[0]), parts[1]);
}
export async function storeAttachment(draftId: string, bytes: Buffer): Promise<string> {
  const directory = draftDirectory(draftId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const key = `${draftId}/${randomUUID()}`;
  // The caller removes this provisional job atomically with publishing metadata.
  // Failed/partial writes and process crashes leave a durable cleanup obligation.
  await db.storedFileCleanupJob.create({ data: { storageKey: key } });
  await writeFile(storedPath(key), bytes, { flag: 'wx', mode: 0o600 });
  return key;
}
export async function readStoredFile(key: string): Promise<Buffer> {
  const file = storedPath(key);
  try {
    const info = await stat(file);
    if (!info.isFile() || info.size > MAX_ATTACHMENT_BYTES) throw new Error('Invalid stored attachment');
    return await readFile(file);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') throw new ApiError(404, 'Berkas lampiran tidak ditemukan.');
    throw error;
  }
}
export async function deleteStoredFile(key: string): Promise<void> {
  await rm(storedPath(key), { force: true });
}
export async function removeDraftFiles(draftId: string): Promise<void> {
  await rm(draftDirectory(draftId), { recursive: true, force: true });
}

const QUEUE = path.resolve(process.env.RENDER_QUEUE_DIR || '.renderer-jobs');
function contains(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
}
if ([ROOT, PUBLIC].some(directory => contains(directory, QUEUE) || contains(QUEUE, directory))) {
  throw new Error('RENDER_QUEUE_DIR must be separate from private storage and public assets.');
}

const validationJobs = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpeg',
} as const;
type AttachmentMime = keyof typeof validationJobs;
type SandboxResult = { bytes?: Buffer };

async function waitForResult(job: string, timeoutMs: number): Promise<string> {
  const result = path.join(job, 'result');
  const deadline = performance.now() + timeoutMs;
  while (performance.now() < deadline) {
    try {
      const info = await lstat(result);
      if (!info.isFile() || info.size > 16) throw new Error('Invalid renderer result');
      return await readFile(result, 'utf8');
    } catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    await delay(150);
  }
  throw new ApiError(503, 'Pemrosesan berkas melampaui batas waktu.', 'RENDER_UNAVAILABLE');
}
/** One database advisory lock bounds expensive parser/render jobs across all app workers. */
export async function runDocumentSandbox(mode: 'validate' | 'render', bytes: Buffer, mime?: AttachmentMime): Promise<SandboxResult> {
  const request = mode === 'render' ? 'render' : mime && validationJobs[mime];
  if (!request) throw new Error('Invalid renderer request');
  return db.$transaction(async tx => {
    const locks = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(18018, 1) AS locked`;
    if (!locks[0]?.locked) throw new ApiError(429, 'Pemrosesan berkas sedang sibuk. Silakan coba kembali.', 'RENDER_BUSY');
    if (mode === 'validate') {
      const verdict = await scanAttachment(bytes).catch(() => {
        throw new ApiError(503, 'Pemindai lampiran tidak tersedia. Coba unggah kembali nanti.', 'SCAN_UNAVAILABLE');
      });
      if (verdict !== 'clean') throw new ApiError(422, 'Lampiran ditolak oleh pemindai keamanan.', 'FILE_REJECTED');
    }
    await mkdir(QUEUE, { recursive: true, mode: 0o700 });
    // Crash leftovers are older than every enforced worker deadline. The DB lock
    // guarantees no other live app worker is concurrently preparing a job here.
    let removed = 0;
    for (const entry of await readdir(QUEUE, { withFileTypes: true })) {
      if (!entry.isDirectory() || !/^job-[A-Za-z0-9]{6}$/.test(entry.name)) continue;
      const old = path.join(QUEUE, entry.name);
      if (Date.now() - (await stat(old)).mtimeMs > 10 * 60 * 1000) {
        await rm(old, { recursive: true, force: true });
        if (++removed >= 20) break;
      }
    }
    const job = await mkdtemp(path.join(QUEUE, 'job-'));
    try {
      // Publish the marker only after the entire input is on disk.
      await writeFile(path.join(job, 'input'), bytes, { mode: 0o600, flag: 'wx' });
      const pending = path.join(job, 'pending');
      await writeFile(pending, request, { mode: 0o600, flag: 'wx' });
      await rename(pending, path.join(job, 'request'));
      const result = await waitForResult(job, mode === 'render' ? 115000 : 40000);
      if (mode === 'validate' && result === 'invalid') {
        throw new ApiError(422, 'Berkas rusak, tidak didukung, terenkripsi, atau mengandung konten aktif.', 'INVALID_FILE');
      }
      if (result !== 'ok') throw new Error('Renderer failed');
      if (mode === 'validate' && mime === 'application/pdf') return {};
      const rendering = mode === 'render';
      const output = path.join(job, rendering ? 'output.pdf' : 'output.image');
      const maximum = rendering ? 50 * 1024 * 1024 : MAX_ATTACHMENT_BYTES;
      const info = await lstat(output);
      if (!info.isFile() || info.size < 8 || info.size > maximum) throw new Error('Invalid renderer output size');
      const resultBytes = await readFile(output);
      if (signatureMime(resultBytes) !== (rendering ? 'application/pdf' : mime)) throw new Error('Invalid renderer output type');
      return { bytes: resultBytes };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(503, 'Layanan pemrosesan berkas tidak tersedia.', 'RENDER_UNAVAILABLE');
    } finally {
      await rm(job, { recursive: true, force: true });
    }
  }, { maxWait: 5000, timeout: 135000 });
}

function signatureMime(bytes: Buffer): AttachmentMime | undefined {
  if (bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) return 'application/pdf';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
}

export async function validateAttachmentBytes(input: Buffer, declaredMime: string): Promise<{ mime: AttachmentMime; bytes: Buffer }> {
  if (!input.length || input.length > MAX_ATTACHMENT_BYTES) throw new ApiError(413, 'Ukuran berkas maksimal 10 MiB.');
  const mime = signatureMime(input);
  if (!mime) throw new ApiError(415, 'Hanya PDF, JPEG, dan PNG yang didukung.');
  if (declaredMime && declaredMime !== mime && declaredMime !== 'application/octet-stream') {
    throw new ApiError(415, 'Jenis berkas tidak cocok dengan isi berkas.');
  }
  const result = await runDocumentSandbox('validate', input, mime);
  if (mime === 'application/pdf') return { mime, bytes: input };
  if (!result.bytes) throw new Error('Renderer returned no normalized image');
  return { mime, bytes: result.bytes };
}
