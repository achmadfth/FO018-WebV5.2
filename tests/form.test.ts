import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyData,validateData,computeTotal,reviewData } from '../src/lib/form';
test('identifiers, Unicode, punctuation and multiline remain intact',()=>{
 const d=emptyData();d.fields.NIPKetua='0012345';d.fields.Telepon='081234';d.fields.NamaKetua="Dr. D’Ángelo 李";d.fields.Abstrak='Baris pertama\nBaris kedua';
 const result=validateData(d);assert.deepEqual(result.errors,{});assert.deepEqual(result.data!.fields,d.fields);
});
test('invalid calendar dates fail safely; leap day is checked',()=>{
 const d=emptyData();for(const date of ['2026-13-01','2026-02-30','2025-02-29']){d.fields.TanggalPengesahan=date;assert.ok(validateData(d).errors.TanggalPengesahan);}
 d.fields.TanggalPengesahan='2028-02-29';assert.deepEqual(validateData(d).errors,{});
});
test('money is exact and total cannot be forged by client',()=>{
 const d=emptyData();d.fields.Anggaran3='999999999999999';d.fields.TotalAnggaran='1';d.fields.Biaya='999999999999998';
 const v=validateData(d);assert.equal(v.data!.fields.TotalAnggaran,'999999999999999');assert.equal(computeTotal(v.data!),'999999999999999');assert.ok(reviewData(v.data!).some(i=>i.key==='Biaya'));
 for(const value of ['1.50','-1','1e6','1000000000000000']){d.fields.Anggaran3=value;assert.ok(validateData(d).errors.Anggaran3);}
});
test('unknown field injection and wrong schedule types rejected',()=>{
 const d=emptyData();d.fields.ownerId='other-user';assert.ok(Object.keys(validateData(d).errors).length);delete d.fields.ownerId;
 d.fields.Jadwal1_1='x';assert.ok(validateData(d).errors.Jadwal1_1);
});
test('draft may be incomplete but cannot contain XML-invalid controls',()=>{
 assert.ok(validateData(emptyData()).data);const d=emptyData();d.fields.NamaKetua='Valid\u0000name';assert.ok(validateData(d).errors.NamaKetua);
});
test('the optional appendix URL accepts absolute HTTP(S) without rewriting its value', () => {
 const d = emptyData();
 assert.equal(d.fields.LampiranWebsite, '');
 for (const url of ['', 'http://example.test', 'HTTPS://Example.test:443/a%20b?q=A&B=C#Bagian', 'https://münchen.example.test/seminar', 'http://192.0.2.25:8080', 'https://[2001:db8::1]/']) {
  d.fields.LampiranWebsite = url;
  assert.equal(validateData(d).data?.fields.LampiranWebsite, url);
 }
});

test('the appendix URL rejects ambiguous or non-HTTP(S) input', () => {
 const d = emptyData();
 for (const value of [
  false, 'example.test', '//example.test', 'ftp://example.test', 'https:example.test',
  'https:///example.test', 'https://', 'https://example.test:', 'https://example.test:65536',
  'https://user@example.test', 'https://example.test\\seminar', 'https://%65xample.test',
  'https://192.0.2', 'https://example.test/a%q', ' https://example.test', 'https://example.test ',
  'https://example.test/satu dua', 'https://example.test/\tb', 'https://example.test/\nb',
  'https://example.test/\u0085b', 'https://example.test/\u200Bb', 'https://example.test/' + 'a'.repeat(2048),
 ]) {
  d.fields.LampiranWebsite = value;
  assert.ok(validateData(d).errors.LampiranWebsite, JSON.stringify(value));
 }
});

test('a missing appendix URL defaults to empty without interpreting the legacy text', () => {
 const d = emptyData();
 delete d.fields.LampiranWebsite;
 d.fields.Lampiran1 = 'Catatan: example.test\nTelepon 0123';
 const result = validateData(d);
 assert.deepEqual(result.errors, {});
 assert.deepEqual(result.data?.fields, { ...d.fields, LampiranWebsite: '' });
 assert.equal(Object.hasOwn(d.fields, 'LampiranWebsite'), false);
});
