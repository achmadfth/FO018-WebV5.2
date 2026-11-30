import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { DOMParser, XMLSerializer, onWarningStopParsing, type Document as XmlDocument, type Element as XmlElement, type Node as XmlNode } from '@xmldom/xmldom';
import { type FormData, sections, validateData } from './form';
import { ApiError } from './security';
import { runDocumentSandbox } from './storage';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML = 'http://www.w3.org/XML/1998/namespace';
const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const expandableKeys = new Set(sections.flatMap(section => section.fields.filter(field => field.kind === 'textarea').map(field => field.key)));
function isWordElement(node: XmlNode | null, localName: string): node is XmlElement {
  return node?.nodeType === 1 && (node as XmlElement).namespaceURI === W && (node as XmlElement).localName === localName;
}
function parseXml(xml: string): XmlDocument {
  const document = new DOMParser({ onError: onWarningStopParsing }).parseFromString(xml, 'application/xml');
  if (!document.documentElement) throw new Error('Invalid master OpenXML');
  return document;
}
export function formatDocumentValue(key: string, value: string | boolean): string {
  if (key.startsWith('Jadwal')) return value === true ? 'x' : '';
  if (typeof value !== 'string' || value === '') return '';
  if (['Biaya', 'Anggaran3', 'TotalAnggaran'].includes(key)) return `Rp ${BigInt(value).toLocaleString('id-ID')}`;
  if (key === 'TanggalPengesahan') {
    const [year, month, day] = value.split('-');
    return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
  }
  return value.replace(/\r\n?/g, '\n');
}

/** Replaces the original named FORMTEXT runs, not a reconstructed document. */
export async function fillDocx(input: FormData): Promise<Buffer> {
  const checked = validateData(input);
  if (!checked.data) throw new ApiError(422, 'Data dokumen tidak valid.', 'VALIDATION', checked.errors);
  const fields = checked.data.fields;
  const website = fields.LampiranWebsite;
  const [master, manifestSource] = await Promise.all([
    readFile(path.join(process.cwd(), 'assets', 'template.docx')),
    readFile(path.join(process.cwd(), 'assets', 'template-manifest.json'), 'utf8'),
  ]);
  const manifest = JSON.parse(manifestSource) as { fields: string[] };
  const expected = new Set(manifest.fields);
  const keys = Object.keys(fields);
  if (expected.size !== 193 || expected.has('LampiranWebsite') || keys.length !== expected.size + 1 || keys.some(key => key !== 'LampiranWebsite' && !expected.has(key))) throw new Error('Master manifest/model mismatch');
  const zip = await JSZip.loadAsync(master, { checkCRC32: true });
  const part = zip.file('word/document.xml');
  if (!part) throw new Error('Missing master document part');
  const document = parseXml(await part.async('string'));
  const names = Array.from(document.getElementsByTagNameNS(W, 'name'));
  const replaced = new Set<string>();
  for (const name of names) {
    const ffData = name.parentNode;
    if (!isWordElement(ffData, 'ffData')) continue;
    const key = name.getAttributeNS(W, 'val') || '';
    if (!expected.has(key) || replaced.has(key)) throw new Error('Unexpected or duplicate master field');
    const begin = ffData.parentNode;
    const run = begin?.parentNode ?? null;
    if (!isWordElement(run, 'r')) throw new Error('Unexpected master field structure');
    if (expandableKeys.has(key)) {
      let row: XmlNode | null = run.parentNode;
      while (row && !isWordElement(row, 'tr')) row = row.parentNode;
      if (isWordElement(row, 'tr')) {
        // Keep the master borders/minimum heights, but let narrative rows flow
        // across pages instead of clipping text that exceeds one printed page.
        for (const control of Array.from(row.getElementsByTagNameNS(W, 'cantSplit'))) control.parentNode?.removeChild(control);
      }
    }
    // The approved master stores each complete legacy field in one styled run.
    // Fail closed if a future master changes this invariant rather than retaining cached text.
    const fieldChars = Array.from(run.childNodes).filter(node => isWordElement(node, 'fldChar'));
    if (fieldChars.length !== 3 || fieldChars[0] !== begin) throw new Error('Unsupported master field layout');
    const instructions = Array.from(run.childNodes).filter(node => isWordElement(node, 'instrText')).map(node => node.textContent).join('');
    if (instructions.trim() !== 'FORMTEXT') throw new Error('Unexpected master field instruction');
    for (const child of Array.from(run.childNodes)) {
      if (!isWordElement(child, 'rPr')) run.removeChild(child);
    }
    const text = formatDocumentValue(key, fields[key]);
    const value = key === 'Lampiran1' && typeof website === 'string' && website !== ''
      ? (text ? `${text}\n${website}` : website)
      : text;
    const lines = value.split('\n');
    lines.forEach((line, index) => {
      if (index > 0) run.appendChild(document.createElementNS(W, 'w:br'));
      line.split('\t').forEach((text, tabIndex) => {
        if (tabIndex > 0) run.appendChild(document.createElementNS(W, 'w:tab'));
        const node = document.createElementNS(W, 'w:t');
        node.setAttributeNS(XML, 'xml:space', 'preserve');
        node.appendChild(document.createTextNode(text));
        run.appendChild(node);
      });
    });
    replaced.add(key);
  }
  if (replaced.size !== expected.size) throw new Error('Master fields are incomplete');
  zip.file('word/document.xml', new XMLSerializer().serializeToString(document));
  const settingsPart = zip.file('word/settings.xml');
  if (!settingsPart) throw new Error('Missing master settings');
  const settings = parseXml(await settingsPart.async('string'));
  for (const node of Array.from(settings.getElementsByTagNameNS(W, 'documentProtection'))) node.parentNode?.removeChild(node);
  for (const node of Array.from(settings.getElementsByTagNameNS(W, 'writeProtection'))) node.parentNode?.removeChild(node);
  let update = settings.getElementsByTagNameNS(W, 'updateFields').item(0);
  if (!update) { update = settings.createElementNS(W, 'w:updateFields'); settings.documentElement!.appendChild(update); }
  update.setAttributeNS(W, 'w:val', 'true');
  zip.file('word/settings.xml', new XMLSerializer().serializeToString(settings));
  // PAGE/NUMPAGES fields in the original footer remain dynamic; LibreOffice updates them.
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export async function renderDocuments(data: FormData, format: 'docx' | 'pdf'): Promise<Buffer> {
  const docx = await fillDocx(data);
  if (format === 'docx') return docx;
  const result = await runDocumentSandbox('render', docx);
  if (!result.bytes) throw new Error('Renderer returned no PDF');
  return result.bytes;
}
