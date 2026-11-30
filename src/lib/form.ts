import { z } from 'zod';
export type FieldValue = string | boolean;
export type FormData = { fields: Record<string, FieldValue> };
export type FieldSpec = { key: string; label: string; kind: 'text'|'textarea'|'email'|'url'|'integer'|'money'|'date'|'select'; options?: string[]; maxLength: number };
export type Section = {id:string;title:string;description?:string;fields:FieldSpec[]};
const f=(key:string,label:string,kind:FieldSpec['kind']='text',maxLength=300,options?:string[]):FieldSpec=>({key,label,kind,maxLength,...(options?{options}:{})});
export const weeks=['1','2','3','4','5-12','13','14','15-19','22-22','23-24','25-37','38-40','40-46','46-48'];
export const activities=[
 {label:'Pengajuan Usulan Penelitian',group:'Persiapan Penelitian'},
 {label:'Seleksi Usulan Penelitian (Presentasi)',group:'Persiapan Penelitian'},
 {label:'Keputusan Penelitian',group:'Persiapan Penelitian'},
 {label:'Penandatanganan Kontrak Penelitian',group:'Persiapan Penelitian'},
 {label:'Pelaksanaan Penelitian',group:'Pelaksanaan Penelitian'},
 {label:'Laporan Kemajuan',group:'Pelaksanaan Penelitian'},
 {label:'Pemantauan Pelaksanaan Penelitian',group:'Pelaksanaan Penelitian'},
 {label:'Laporan Hasil Penelitian',group:'Pelaksanaan Penelitian'},
 {label:'Seminar Hasil Penelitian',group:'Pasca Penelitian'},
 {label:'Publikasi Hasil Penelitian',group:'Pasca Penelitian'},
];
export const sections:Section[]=[
 {id:'identitas',title:'Identitas dokumen',fields:[f('NomorAgenda','Nomor Agenda')]},
 {id:'tim',title:'Tim pelaksana',fields:[f('NamaKetua','Nama Lengkap'),f('JabatanKetua','Jabatan'),f('NIPKetua','NIP'),f('Prodi','Prodi/Bidang Minat'),f('KelompokKeilmuan','Kelompok Keilmuan'),f('Telepon','Telp/HP','text',60),f('Email','E-mail','email',254),...Array.from({length:3},(_,i)=>[f(`Anggota${i+1}_1`,`Anggota ${i+1} — Nama dan Gelar Akademik`),f(`Anggota${i+1}_2`,`Anggota ${i+1} — NIP / NPM`),f(`Anggota${i+1}_3`,`Anggota ${i+1} — Bidang Ilmu / Kelas`)]).flat()]},
 {id:'rincian',title:'Rincian penelitian',fields:[f('Judul','Tema/Judul Penelitian','textarea',1500),f('Lama','Lama Penelitian (dalam minggu)','integer',4),f('Biaya','Biaya Penelitian (dalam rupiah)','money',15),f('Jenis','Jenis Penelitian (dasar/terapan)','select',7,['Dasar','Terapan']),f('CPL','CPL Program Studi Terkait','textarea',5000),f('TemaRIP','Tema RIP Terkait'),f('Mitra','Mitra Penelitian'),f('Adopsi','Potensi Adopsi Luaran','textarea',5000)]},
 {id:'luaran',title:'Luaran dan sarana',fields:[...['Luaran','Sarana'].flatMap(prefix=>Array.from({length:2},(_,i)=>[f(`${prefix}${i+1}_1`,`${prefix==='Luaran'?'Target output (luaran)':'Sarana/Prasarana'} ${i+1} — ${prefix==='Luaran'?'Nama/Jenis output':'Nama Sarana/Prasarana'}`,'text',1000),f(`${prefix}${i+1}_2`,`${prefix==='Luaran'?'Luaran':'Sarana/Prasarana'} ${i+1} — Jumlah`,'integer',7)]).flat())]},
 {id:'substansi',title:'Substansi penelitian',fields:[f('Abstrak','ABSTRAK','textarea',30000),f('Pendahuluan1','1.1. Latar Belakang','textarea',30000),f('Pendahuluan2','1.2. Perumusan Masalah','textarea',30000),f('Pendahuluan3','1.3. Tujuan Penelitian','textarea',30000),f('Pendahuluan4','1.4. Urgensi (Keutamaan) Penelitian','textarea',30000),f('StudiPustaka','BAB II. STUDI PUSTAKA','textarea',30000),f('MetodePenelitian','BAB III. METODE PENELITIAN','textarea',30000)]},
 {id:'jadwal',title:'Jadwal penelitian',description:'BAB IV. JADWAL PENELITIAN. Jadwal penelitian dibuat dalam bentuk tabulasi yang mencakup persiapan penelitian, pelaksanaan, dan pasca penelitian dengan acuan seperti berikut :',fields:[]},
 {id:'pembiayaan',title:'Pembiayaan dan pustaka',description:'BAB V. PEMBIAYAAN. Pembiayaan penelitian dengan rincian anggaran sebagai berikut:',fields:[f('Anggaran1','Deskripsi','text',2000),f('Anggaran2','Rincian','textarea',5000),f('Anggaran3','Biaya (rupiah)','money',15),f('TotalAnggaran','Jumlah (dihitung otomatis)','money',15),f('DaftarPustaka','DAFTAR PUSTAKA','textarea',30000)]},
 {id:'pengesahan',title:'Pengesahan',description:'Ruang pengesahan disiapkan untuk penandatanganan di luar aplikasi; pengisian bukan persetujuan resmi.',fields:[f('Kota','Tempat'),f('TanggalPengesahan','Tanggal','date',10),f('NamaKaprodi','Mengetahui, Ketua Program Studi'),f('NamaPelaksana','Pelaksana'),f('NamaKepalaPPM','Menyetujui, Kepala Pusat PPM')]},
 {id:'lampiran',title:'Lampiran',description:'File disimpan privat sebagai lampiran terpisah; tidak otomatis disisipkan ke dokumen ekspor.',fields:[f('Lampiran1','1. Keterangan poster / nomor telepon penyelenggara seminar atau konferensi','textarea',5000),f('LampiranWebsite','Alamat situs web penyelenggara (opsional)','url',2048),f('Lampiran2','2.','textarea',5000),f('Lampiran3','3. Abstrak atau Full Paper (jika sudah ada)','textarea',5000)]},
];
export const scheduleKeys=activities.flatMap((_,i)=>weeks.map((_,j)=>`Jadwal${i+1}_${j+1}`));
const specs=sections.flatMap(s=>s.fields);
export function emptyData():FormData {return {fields:Object.fromEntries([...specs.map(s=>[s.key,'']),...scheduleKeys.map(k=>[k,false])])};}

const httpAuthority = /^https?:\/\/(\[[0-9a-f:.]+\]|[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)*\.?)(?::[0-9]+)?(?=[/?#]|$)/iu;
const unsafeUrlCharacters = /[\s\p{White_Space}\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}\\<>"`{}^|]|%(?![0-9a-f]{2})/iu;

function isHttpWebsite(value: string): boolean {
  if (value === '') return true;
  if (unsafeUrlCharacters.test(value)) return false;
  const host = httpAuthority.exec(value)?.[1];
  if (!host) return false;
  try {
    const { hostname } = new URL(value);
    // WHATWG accepts shorthand, octal and hex IPv4. Require dotted decimal.
    return !/^[0-9.]+$/.test(hostname) || host === hostname;
  } catch {
    return false;
  }
}

const shape:Record<string,z.ZodType>={};
for(const spec of specs){
 let schema=z.string().max(spec.maxLength,`Maksimal ${spec.maxLength.toLocaleString('id-ID')} karakter.`).refine(v=>!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(v),'Karakter kontrol tidak diizinkan.');
 if(spec.kind==='email') schema=schema.refine(v=>v===''||z.email().safeParse(v).success,'Masukkan alamat e-mail yang valid.');
 if(spec.kind==='url') schema=schema.refine(isHttpWebsite,'Gunakan URL lengkap yang diawali http:// atau https://, tanpa spasi atau kredensial.');
 if(spec.kind==='integer') schema=schema.refine(v=>v===''||(/^[0-9]+$/.test(v)&&BigInt(v)<=BigInt(spec.key==='Lama'?5200:1000000)),'Gunakan bilangan bulat 0–'+(spec.key==='Lama'?'5200 minggu.':'1000000.'));
 if(spec.kind==='money') schema=schema.refine(v=>v===''||/^[0-9]{1,15}$/.test(v),'Gunakan rupiah bulat tanpa titik atau koma, maksimal 15 digit.');
 if(spec.kind==='select') schema=schema.refine(v=>v===''||spec.options!.includes(v),'Pilih nilai yang tersedia.');
 if(spec.kind==='date') schema=schema.refine(v=>{if(v==='')return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(`${v}T12:00:00Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;},'Gunakan tanggal kalender yang valid.');
 shape[spec.key]=spec.key==='LampiranWebsite'?schema.default(''):schema;
}
for(const key of scheduleKeys) shape[key]=z.boolean();
export const formSchema=z.object({fields:z.strictObject(shape)}).strict().superRefine((d,ctx)=>{
 const size=Object.values(d.fields).reduce<number>((n,v)=>n+(typeof v==='string'?v.length:0),0);
 if(size>200000) ctx.addIssue({code:'custom',path:['fields'],message:'Total teks maksimal 200.000 karakter.'});
});
export function computeTotal(data:FormData):string { const v=data.fields.Anggaran3;return typeof v==='string'&&/^\d{1,15}$/.test(v)?BigInt(v).toString():''; }
export function validateData(input:unknown):{data?:FormData;errors:Record<string,string>} {
 const parsed=formSchema.safeParse(input);
 if(!parsed.success) return {errors:Object.fromEntries(parsed.error.issues.map(e=>[String(e.path[1]??'_form'),e.message]))};
 const data=parsed.data as FormData;
 data.fields.TotalAnggaran=computeTotal(data);
 return {data,errors:{}};
}
export function reviewData(data:FormData):{key:string;message:string;section:string}[]{
 const hints:{key:string;message:string;section:string}[]=[];
 // Readiness hints, not institutional mandatory fields; incomplete exports remain allowed.
 for(const key of ['Judul','NamaKetua','Abstrak','MetodePenelitian']) {
  const section=sections.find(s=>s.fields.some(f=>f.key===key))!;
  const spec=section.fields.find(f=>f.key===key)!;
  if(!data.fields[key]) hints.push({key,message:`${spec.label} belum diisi.`,section:section.id});
 }
 const declared=data.fields.Biaya;const total=computeTotal(data);
 if(typeof declared==='string'&&/^\d+$/.test(declared)&&total!==''&&BigInt(declared)!==BigInt(total)) hints.push({key:'Biaya',message:'Biaya Penelitian berbeda dari jumlah rincian anggaran. Periksa kedua nilai; tidak diubah otomatis.',section:'rincian'});
 return hints;
}
