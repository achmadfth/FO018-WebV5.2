import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Socket } from 'node:net';
import test, { type TestContext } from 'node:test';
import { scanAttachment } from '../src/lib/antivirus';

const attachment = Buffer.from([0x25, 0x00, 0x0a, 0xff, 0x80]);
const expectedRequest = Buffer.from('7a494e53545245414d00' + '00000005' + '25000aff80' + '00000000', 'hex');
const unavailable = /^Error: Antivirus scanner unavailable$/;

function setPort(t: TestContext, port: string): void {
  const original = process.env.FO018_CLAMD_PORT;
  process.env.FO018_CLAMD_PORT = port;
  t.after(() => {
    if (original === undefined) delete process.env.FO018_CLAMD_PORT;
    else process.env.FO018_CLAMD_PORT = original;
  });
}

async function listen(t: TestContext, reply: (socket: Socket) => void): Promise<{ request: Promise<Buffer> }> {
  const sockets = new Set<Socket>();
  const { promise: request, resolve: receive } = Promise.withResolvers<Buffer>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.once('close', () => sockets.delete(socket));
    const chunks: Buffer[] = [];
    let received = 0;
    function onData(chunk: Buffer): void {
      chunks.push(chunk);
      received += chunk.length;
      if (received < expectedRequest.length) return;
      socket.off('data', onData);
      receive(Buffer.concat(chunks, received));
      reply(socket);
    }
    socket.on('data', onData);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    for (const socket of sockets) socket.destroy();
    await server[Symbol.asyncDispose]();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  setPort(t, String(address.port));
  return { request };
}

test('writes a complete clamd INSTREAM request and accepts the exact clean reply', async (t) => {
  const { request } = await listen(t, (socket) => {
    socket.write('stream: ', () => { socket.end('OK\0'); });
  });
  assert.equal(await scanAttachment(attachment), 'clean');
  assert.deepEqual(await request, expectedRequest);
});

test('distinguishes a clamd detection from scanner unavailability', async (t) => {
  await listen(t, (socket) => socket.end('stream: Test-Signature FOUND\0'));
  assert.equal(await scanAttachment(attachment), 'infected');
});

for (const [label, reply] of [
  ['no reply', ''],
  ['daemon error', 'INSTREAM size limit exceeded. ERROR\0'],
  ['unframed reply', 'stream: OK'],
  ['wrong terminator', 'stream: OK\n'],
  ['extra record', 'stream: OK\0stream: Other FOUND\0'],
  ['malformed detection', 'stream:  FOUND\0'],
  ['overlong reply', 'x'.repeat(4097)],
]) {
  test(`fails closed on ${label}`, async (t) => {
    await listen(t, (socket) => socket.end(reply));
    await assert.rejects(scanAttachment(attachment), unavailable);
  });
}

test('reports connection refusal as scanner unavailability', async (t) => {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  await server[Symbol.asyncDispose]();
  assert.ok(address && typeof address === 'object');
  setPort(t, String(address.port));
  await assert.rejects(scanAttachment(attachment), unavailable);
});

test('enforces an absolute deadline even when the scanner does not close', async (t) => {
  const { request } = await listen(t, (socket) => { socket.write('stream: OK\0'); });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const rejected = assert.rejects(scanAttachment(attachment), unavailable);
  await request;
  t.mock.timers.tick(12_000);
  await rejected;
});

test('rejects an invalid configured port instead of defaulting', async (t) => {
  setPort(t, '33319.0');
  await assert.rejects(scanAttachment(attachment), unavailable);
});

test('rejects an empty attachment', async () => {
  await assert.rejects(scanAttachment(Buffer.alloc(0)), TypeError);
});
