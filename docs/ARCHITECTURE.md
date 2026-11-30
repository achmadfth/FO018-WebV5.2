# FO-018 — arsitektur dan keputusan

## Cakupan
Workspace pengisian FO-018-PTI.1.2026. Bukan sistem persetujuan penelitian resmi, bukan tanda tangan elektronik, tidak memanggil LLM atau analytics eksternal. Logo dari master digunakan hanya sebagai identitas dokumen acuan. Dokumen ekspor harus diperiksa pemilik sebelum diajukan.

## Aliran data dan trust boundary
Browser tidak dipercaya → Next.js API (autentikasi, origin/CSRF, schema, ownership, batas request) → Prisma/PostgreSQL (akun, sesi, draft versi, metadata lampiran, rate limit) dan direktori file privat. Ekspor membaca snapshot draft tersimpan → manipulasi OpenXML master → kontainer converter sementara tanpa network dengan satu direktori kerja → bytes dokumen → unduhan privat pemilik. File lampiran diunggah ke parser terisolasi sebelum disimpan; tidak dimasukkan ke DOCX/PDF otomatis.

Tidak ada API key statis sebagai session, akses publik ke direktori file, token sesi di localStorage, atau proposal di URL. UUID bukan kontrol akses. Seluruh operasi harus memeriksa hubungan draft–pengguna termasuk unduh, hapus lampiran, dan ekspor.

## Model dokumen
`assets/template.docx` adalah master kosong asli dengan193 legacy form fields. `assets/template-manifest.json` adalah pemetaan sumber; `src/lib/form.ts` mendefinisikan input dan label. Identitas tetap: FO-018-PTI.1.2026, berlaku24Februari2026, revisi0. PAGE/NUMPAGES bukan field client. `TotalAnggaran` dihitung ulang di server dari satu baris anggaran sumber; tiga anggota, dua luaran, dua sarana, sepuluh kegiatan dan14kolom minggu dipertahankan. Rentang minggu tidak diperbaiki karena itu mengubah dokumen acuan.

## Kebijakan produk, bukan aturan institusi
- Draft dan ekspor boleh belum lengkap. Judul, ketua, abstrak, metode diberi petunjuk kesiapan, bukan kewajiban institusional yang dikarang.
- Data yang tidak valid ditolak. Semua 193 key master harus ada; `LampiranWebsite` adalah satu-satunya key tambahan dan boleh tidak disertakan. Key lain, termasuk `ownerId`, ditolak.
- Batas request JSON500.000bytes, total teks200.000karakter. Narasi utama maksimal30.000karakter per field; batas lain disertakan dalam FieldSpec. Batas melindungi layanan dan renderer, bukan ketentuan akademik.
- Minggu penelitian0–5200; jumlah0–1.000.000. Nilai kosong berbeda dari0. NIP/NPM dan telepon string, tidak dinormalisasi menjadi number.
- Rupiah bulat nonnegatif maksimal15digit. Aritmetika BigInt/representasi string eksak. Total berbeda dengan Biaya Penelitian menjadi peringatan, bukan koreksi otomatis.
- Tanggal date-only ISO YYYY-MM-DD; tidak dikonversi ke tanggal lokal browser. Teks tetap Unicode dan plain text; tidak ada editor HTML.
- PUT memakai revision dengan update atomik. Konflik409 menghentikan autosave; tidak last-write-wins tanpa pemberitahuan. Autosave tidak menyimpan narasi di browser storage.
- Lampiran hanya PDF/JPEG/PNG,10MiB per file dan maksimum10file per draft. Label slot2 tidak diberi nama resmi baru. Lampiran terpisah, bukan janji penyisipan.
- `Lampiran1` menyimpan keterangan poster atau nomor telepon sebagai teks biasa. Kolom `LampiranWebsite` dapat kosong atau berisi URL absolut `http://` atau `https://` maksimal 2.048 karakter. Validasi menolak spasi, karakter kontrol, kredensial dan bentuk alamat yang harus ditafsirkan ulang oleh parser; nilai yang lolos disimpan tanpa normalisasi. Aplikasi tidak membuka URL itu dan tidak membuat hyperlink. Ekspor menggunakan slot `Lampiran1` yang sama: keterangan diikuti satu baris baru dan URL bila keduanya terisi; satu nilai saja ditulis tanpa pemisah.
- Draf lama tanpa `LampiranWebsite` dibaca dengan URL kosong. Isi `Lampiran1` lama tidak dipindai atau dipindahkan, dan normalisasi respons API tidak mengubah revisi atau data tersimpan.

## Autentikasi dan sesi
Better Auth dengan email/password dan adapter Prisma. Registrasi hanya jika AUTH_ALLOW_SIGNUP=true; default contoh konfigurasi false. Bootstrap lokal mengaktifkannya supaya pemilik dapat membuat akun sendiri; tidak ada akun/password bersama.
Kata sandi 12–128 karakter tanpa trimming. Sesi berlaku paling lama 8 jam dengan batas idle 30 menit. Pembacaan memeriksa kedua batas tanpa menulis aktivitas; hanya mutasi dengan origin dan token CSRF valid yang dapat memperbarui aktivitas. Klien membuat POST aktivitas saat masuk ke ruang kerja atau editor. Sesi yang sudah kedaluwarsa ditolak; retensi baris kedaluwarsa ditangani sebagai kebijakan operasional. Keluar mencabut sesi; penggantian kata sandi membutuhkan kata sandi saat ini dan meminta pencabutan sesi lain.
HTTP hanya untuk loopback pengembangan. Di produksi, browser mengakses satu origin HTTPS melalui Caddy dengan cookie beratribut Secure dan berprefiks `__Secure-`. Caddy menjadi sumber tunggal HSTS serta menolak API pada koneksi HTTP. API tidak memublikasikan izin CORS lintas origin. Masuk dan daftar memerlukan origin tepercaya, JSON, dan header `X-FO018-Intent: authenticate`; mutasi sesi aktif memerlukan token CSRF yang terikat pada sesi.

## Retensi, akses, dan penghapusan
Tujuan data adalah penyusunan dokumen milik pengguna. Tidak ada pembacaan antar-akun atau berbagi publik. Draft disimpan sampai pemilik menghapusnya. Penghapusan harus menghapus metadata dan file dengan mekanisme retry/tombstone bila filesystem sementara gagal. File konversi sementara dibersihkan setelah berhasil/gagal; cleanup transaksi OS mati mendadak perlu prosedur operasi. Operator penyimpanan/database tetap mempunyai akses infrastruktur dan harus diatur oleh kebijakan institusi.
Tidak mengklaim kebijakan retensi backup terimplementasi di aplikasi. Jadwal backup/purge, enkripsi media, penghapusan akun dan hak subjek data adalah tanggung jawab deployment yang perlu ditetapkan. Jangan memakai data penelitian sebenarnya pada host bersama yang belum dinilai.

## Renderer dan deployment
Di V2, Node mengirim satu pekerjaan pada satu waktu ke direktori antrean privat, menggunakan advisory lock PostgreSQL. Tidak ada Docker CLI/socket atau peluncuran proses dari kode runtime web. Renderer yang dimulai operator hanya me-mount antrean tersebut, bukan storage lampiran. Renderer berjalan tanpa jaringan, root filesystem read-only, UID non-root, tanpa capability, dengan batas waktu, CPU, memori, dan PID. Setiap pekerjaan memperoleh scratch directory dan profil LibreOffice baru; worker memanggil LibreOffice dengan argumen tetap di dalam container. Renderer tetap merupakan batas kepercayaan: container persisten tidak memberi isolasi antarkontainer per pekerjaan seperti V1. Patch renderer dan pantau statusnya sebagai bagian operasi.
Tidak ada klaim antivirus; validasi struktur/active content bukan pengganti scanning malware. Bila institusi mensyaratkan antivirus, deployment harus mengintegrasikan scanner nyata dan karantina, bukan melewati pemeriksaan.
Compose lokal menginisialisasi peran `fo018` sebagai pemilik database/superuser bootstrap PostgreSQL; ini **bukan** identitas runtime produksi. Buat peran migrasi dan peran aplikasi terpisah dengan hak minimum, lalu ganti `DATABASE_URL` runtime sebelum deployment. Keberhasilan smoke lokal tidak memverifikasi privilege produksi atau keberhasilan konfigurasi Caddy.

## Logging
Event keamanan saja: jenis event, identifier akun/resource dan correlation ID; bukan proposal, password, token, atau file. Rate limit tidak mempercayai forwarded-IP arbitrary. DB dan filesystem tidak boleh dipublikasikan. Kredensial contoh hanya placeholder; bootstrap menghasilkan secret acak lokal, tidak dipaketkan.

## Assurance
Target pemeriksaan ASVS5.0.0L1/L2 bukan sertifikasi. Semua345requirement dari PDF pengguna diekstrak ke asvs-source.json dengan SHA256. Matriks mencatat PASS/FAIL/NOT APPLICABLE/NOT VERIFIED dan bukti spesifik. Kontrol deployment yang belum dijalankan tidak boleh dianggap lulus hanya karena didokumentasikan.
