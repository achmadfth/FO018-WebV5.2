import { createConnection } from 'node:net';

const DEFAULT_PORT = 33319;
const DEADLINE_MS = 10_000;
const MAX_REPLY_BYTES = 4096;
const INSTREAM = Buffer.from('zINSTREAM\0');
const END_CHUNK = Buffer.alloc(4);
const CLEAN_REPLY = Buffer.from('stream: OK\0');
const FOUND_REPLY = /^stream: [!-~](?:[ -~]*[!-~])? FOUND\0$/;

const UNAVAILABLE = 'Antivirus scanner unavailable';

function scannerPort(): number {
  const configured = process.env.FO018_CLAMD_PORT;
  if (configured === undefined) return DEFAULT_PORT;
  const port = Number(configured);
  if (!/^[0-9]{1,5}$/.test(configured) || port < 1 || port > 65535) throw new Error(UNAVAILABLE);
  return port;
}

export async function scanAttachment(bytes: Buffer): Promise<'clean' | 'infected'> {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > 0xffffffff) {
    throw new TypeError('Invalid attachment for antivirus scan');
  }

  const deadline = performance.now() + DEADLINE_MS;
  const port = scannerPort();
  const length = Buffer.allocUnsafe(4);
  length.writeUInt32BE(bytes.length);

  const { promise, resolve, reject } = Promise.withResolvers<'clean' | 'infected'>();
  const socket = createConnection({ host: '127.0.0.1', port });
  const reply = Buffer.allocUnsafe(MAX_REPLY_BYTES);
  let replyLength = 0;
  let requestWritten = false;
  let peerEnded = false;
  let settled = false;
  const timeout = setTimeout(fail, DEADLINE_MS);

  function finish(result?: 'clean' | 'infected'): void {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    socket.destroy();
    if (result) resolve(result);
    else reject(new Error(UNAVAILABLE));
  }

  function fail(): void {
    finish();
  }

  function readVerdict(): void {
    if (settled || !requestWritten || !peerEnded) return;
    if (performance.now() >= deadline) return fail();
    // A non-session reply ends at EOF. Wait for EOF to rule out extra records.
    const record = reply.subarray(0, replyLength);
    if (record.equals(CLEAN_REPLY)) finish('clean');
    else if (FOUND_REPLY.test(record.toString('latin1'))) finish('infected');
    else fail();
  }

  socket.once('error', fail);
  socket.once('close', fail);
  socket.once('connect', () => {
    // One INSTREAM chunk: TCP handles packet boundaries without copying the attachment.
    socket.cork();
    socket.write(INSTREAM);
    socket.write(length);
    socket.write(bytes);
    socket.write(END_CHUNK, (error) => {
      if (error) return fail();
      requestWritten = true;
      readVerdict();
    });
    socket.uncork();
  });
  socket.on('data', (chunk: Buffer) => {
    if (chunk.length > reply.length - replyLength) return fail();
    chunk.copy(reply, replyLength);
    replyLength += chunk.length;
  });
  socket.once('end', () => {
    peerEnded = true;
    readVerdict();
  });
  return promise;
}
