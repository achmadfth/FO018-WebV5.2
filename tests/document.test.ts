import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { DOMParser, type Element } from '@xmldom/xmldom';
import { emptyData, scheduleKeys } from '../src/lib/form';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
function plainRunText(run: Element): string {
  return Array.from(run.childNodes).map(node => {
    const element = node as Element;
    if (element.namespaceURI !== W) return '';
    return element.localName === 't' ? element.textContent : element.localName === 'br' ? '\n' : element.localName === 'tab' ? '\t' : '';
  }).join('');
}

async function documentAssertions(): Promise<void> {
  // Keep server-only imports inside the worker, which runs with react-server.
  // Static imports would load the same modules in the outer test process.
  const { fillDocx, formatDocumentValue } = await import('../src/lib/documents');
  const { db } = await import('../src/lib/db');
  const { draftDTO } = await import('../src/lib/drafts');
  try {
    const data = emptyData();
    const narrative = 'Baris <&> pertama\n\nParagraf kedua\tIndonesia á 😊';
    data.fields.Abstrak = narrative;
    data.fields.NIPKetua = '000012345678';
    data.fields.Anggaran3 = '1234567';
    data.fields.TotalAnggaran = '9999999';
    data.fields.TanggalPengesahan = '2026-11-09';
    const appendixInfo = 'Poster & nomor telepon penyelenggara';
    const appendixUrl = 'HTTPS://Example.test:443/seminar?poster=A&tahun=2026';
    data.fields.Lampiran1 = appendixInfo;
    data.fields.LampiranWebsite = appendixUrl;
    scheduleKeys.forEach((key, index) => { data.fields[key] = index % 2 === 0; });
    const master = await JSZip.loadAsync(await readFile(path.join(process.cwd(), 'assets/template.docx')));
    const result = await JSZip.loadAsync(await fillDocx(data), { checkCRC32: true });
    const parser = new DOMParser();
    const original = parser.parseFromString(await master.file('word/document.xml')!.async('string'), 'application/xml');
    const filled = parser.parseFromString(await result.file('word/document.xml')!.async('string'), 'application/xml');
    const beforeRuns = Array.from(original.getElementsByTagNameNS(W, 'r'));
    const afterRuns = Array.from(filled.getElementsByTagNameNS(W, 'r'));
    assert.equal(afterRuns.length, beforeRuns.length, 'Original styled runs are preserved');
    let count = 0;
    beforeRuns.forEach((run, index) => {
      const name = run.getElementsByTagNameNS(W, 'name').item(0);
      if (!name) return;
      const key = name.getAttributeNS(W, 'val')!;
      const value = key === 'TotalAnggaran' ? '1234567' : data.fields[key];
      const expectedText = key === 'Lampiran1' ? `${appendixInfo}\n${appendixUrl}` : formatDocumentValue(key, value);
      assert.equal(plainRunText(afterRuns[index]), expectedText, key);
      count++;
    });
    assert.equal(count, 193);
    assert.equal(scheduleKeys.length, 140);
    assert.equal(filled.getElementsByTagNameNS(W, 'ffData').length, 0);
    assert.ok(!Array.from(filled.getElementsByTagNameNS(W, 'instrText')).some(node => node.textContent?.includes('FORMTEXT')));
    assert.equal(filled.getElementsByTagNameNS(W, 'hyperlink').length, original.getElementsByTagNameNS(W, 'hyperlink').length);
    const relationships = 'word/_rels/document.xml.rels';
    assert.equal(await result.file(relationships)?.async('string'), await master.file(relationships)?.async('string'));
    const settings = parser.parseFromString(await result.file('word/settings.xml')!.async('string'), 'application/xml');
    assert.equal(settings.getElementsByTagNameNS(W, 'documentProtection').length, 0);
    assert.equal(settings.getElementsByTagNameNS(W, 'writeProtection').length, 0);
    assert.equal(settings.getElementsByTagNameNS(W, 'updateFields').item(0)?.getAttributeNS(W, 'val'), 'true');
    assert.equal(await result.file('word/footer1.xml')!.async('string'), await master.file('word/footer1.xml')!.async('string'), 'Dynamic PAGE/NUMPAGES footer remains intact');
    assert.deepEqual(await result.file('word/media/image1.jpeg')!.async('nodebuffer'), await master.file('word/media/image1.jpeg')!.async('nodebuffer'));
    assert.equal(formatDocumentValue('TotalAnggaran', '1234567'), 'Rp 1.234.567');
    assert.equal(formatDocumentValue('TanggalPengesahan', '2026-11-09'), '9 November 2026');
    assert.equal(formatDocumentValue('NIPKetua', '000012345678'), '000012345678');
    const appendixRunIndex = beforeRuns.findIndex(run => run.getElementsByTagNameNS(W, 'name').item(0)?.getAttributeNS(W, 'val') === 'Lampiran1');
    assert.ok(appendixRunIndex >= 0);
    const legacy = emptyData();
    delete legacy.fields.LampiranWebsite;
    legacy.fields.Lampiran1 = 'Situs yang tercatat: example.test\nTelepon 0123';
    const timestamp = new Date('2026-11-09T00:00:00Z');
    const dto = draftDTO({ id: 'draft', ownerId: 'peneliti', title: 'Draf lama', revision: 2, data: legacy, createdAt: timestamp, updatedAt: timestamp });
    assert.equal(dto.data.fields.LampiranWebsite, '');
    assert.equal(dto.data.fields.Lampiran1, legacy.fields.Lampiran1);
    assert.equal(Object.hasOwn(legacy.fields, 'LampiranWebsite'), false);
    assert.equal(draftDTO({ id: 'draft', ownerId: 'peneliti', title: 'Draf baru', revision: 3, data, createdAt: timestamp, updatedAt: timestamp }).data.fields.LampiranWebsite, appendixUrl);
    const urlOnly = emptyData();
    urlOnly.fields.LampiranWebsite = appendixUrl;
    for (const [input, expected] of [[legacy, legacy.fields.Lampiran1], [urlOnly, appendixUrl]] as const) {
      const output = await JSZip.loadAsync(await fillDocx(input));
      const xml = parser.parseFromString(await output.file('word/document.xml')!.async('string'), 'application/xml');
      assert.equal(plainRunText(xml.getElementsByTagNameNS(W, 'r').item(appendixRunIndex)!), expected);
    }
    const invalid = emptyData();
    invalid.fields.Unknown = 'unexpected';
    await assert.rejects(fillDocx(invalid), /Data dokumen tidak valid/);
  } finally { await db.$disconnect(); }
}

if (process.env.FO018_DOCUMENT_TEST_WORKER === '1') {
  void documentAssertions().catch(error => { console.error(error); process.exitCode = 1; });
} else {
  test('All 193 original fields fill without stale legacy caches; 140 schedules, Unicode, newlines, totals and template structure are preserved', () => {
    const result = spawnSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', path.join(process.cwd(), 'tests/document.test.ts')], {
      cwd: process.cwd(), timeout: 60000, encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test', FO018_DOCUMENT_TEST_WORKER: '1',
        DATABASE_URL: process.env.DATABASE_URL || 'postgresql://unused:unused@127.0.0.1:5432/unused',
        BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || 'http://127.0.0.1:3019',
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || randomBytes(48).toString('hex'),
      },
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message || 'Document worker failed');
  });
}
