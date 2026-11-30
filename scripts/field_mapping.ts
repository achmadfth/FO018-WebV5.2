import {readFile,writeFile} from 'node:fs/promises';
import {sections,weeks,activities,scheduleKeys} from '../src/lib/form';
const website=sections.find(s=>s.id==='lampiran')?.fields.find(f=>f.key==='LampiranWebsite');
if(!website)throw new Error('Missing appendix website input.');
const additionalInput={formField:website.key,label:website.label,type:website.kind,maxLength:website.maxLength,optional:true};
const rows=sections.flatMap(s=>s.fields.filter(f=>f.key!==website.key).map(f=>({
 websiteSection:s.title,openXmlField:f.key,label:f.label,type:f.kind,maxLength:f.maxLength,readOnly:f.key==='TotalAnggaran',
 exportRule:f.key==='Lampiran1'?'Teks biasa; keterangan diikuti URL pada baris baru jika keduanya terisi, tanpa tautan':f.kind==='money'?'Integer rupiah, format tampilan Indonesia':f.kind==='date'?'Date-only, dd bulan yyyy':'Plain text; paragraf dipertahankan',
 ...(f.key==='Lampiran1'?{additionalInput}:{}),
})));
for(let r=0;r<activities.length;r++)for(let c=0;c<weeks.length;c++)rows.push({websiteSection:'Jadwal penelitian',openXmlField:`Jadwal${r+1}_${c+1}`,label:`${activities[r].label} — minggu ${weeks[c]}`,type:'checkbox' as never,maxLength:1,readOnly:false,exportRule:'true → x; false → kosong'});
const manifest=JSON.parse(await readFile('assets/template-manifest.json','utf8'));
if(JSON.stringify([...manifest.fields].sort())!==JSON.stringify(rows.map(r=>r.openXmlField).sort()))throw new Error('Field mapping differs from master.');
await writeFile('docs/FIELD-MAPPING.json',JSON.stringify({master:'assets/template.docx',count:rows.length,scheduleCount:scheduleKeys.length,metadata:{code:'FO-018-PTI.1.2026',effectiveDate:'24 Februari 2026',revision:0,pages:'PAGE/NUMPAGES rendered by document engine'},fields:rows},null,2));
const intro=`Master: \`assets/template.docx\`. Seluruh 193 field tercakup: 53 field bagian dan 140 sel jadwal. Nomor halaman bukan input pengguna. File lampiran disimpan terpisah.

\`${additionalInput.formField}\` adalah input URL HTTP(S) opsional (maksimal ${additionalInput.maxLength.toLocaleString('id-ID')} karakter), bukan field OpenXML baru. URL ditulis sebagai teks biasa di \`Lampiran1\`, pada baris baru jika keterangan juga terisi.`;
await writeFile('docs/FIELD-MAPPING.md','# Pemetaan field FO-018\n\n'+intro+'\n\n| Bagian | Field OpenXML | Label website | Tipe |\n|---|---|---|---|\n'+rows.map(r=>`| ${r.websiteSection} | \`${r.openXmlField}\` | ${r.label.replaceAll('|','/')} | ${r.type}${r.readOnly?' (derived)':''} |`).join('\n')+'\n');
console.log('Documented',rows.length,'exact master field mappings.');
