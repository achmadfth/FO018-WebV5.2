# FO-018 — ruang kerja pengajuan penelitian

Aplikasi pengisian privat FO-018-PTI.1.2026, dengan draf per akun, autosave berversi, lampiran terpisah, serta ekspor DOCX dari `assets/template.docx` dan PDF hasil render. **Bukan** sistem persetujuan/tanda tangan institusi atau sertifikasi OWASP.

## Persyaratan

Node.js 24+, npm, Docker Desktop/Engine dan Compose dengan RAM yang memadai untuk ClamAV (container dibatasi 4 GiB). PostgreSQL, LibreOffice, dan ClamAV berjalan melalui Docker. Python 3 dengan PyMuPDF hanya diperlukan untuk alat dokumentasi. Jangan gunakan proposal asli pada instalasi uji.

## Menjalankan lokal

```sh
npm ci
node scripts/bootstrap.mjs
docker compose up -d --build --wait database renderer scanner
npm run db:generate
npm run db:migrate
npm run dev
```

Buka `http://127.0.0.1:3025`. Bootstrap membuat antrean privat dan `.env` dengan kredensial acak. Di Unix, jalankan Node dan bootstrap sebagai akun non-root yang sama agar UID/GID renderer dapat mengakses antrean. Proyek Compose `fo018-web-v5` memakai port database `55425` dan port scanner `33319` di loopback. Gunakan profil browser terpisah jika V3 dan V5 dibuka bersamaan karena cookie tidak dipisahkan menurut port. Renderer yang berhenti memblokir unggah dan ekspor PDF; scanner yang berhenti memblokir unggah baru. Ekspor DOCX tidak membutuhkan kedua layanan tersebut.

## Alur pengguna

1. Buat akun, masuk, lalu buat draf baru (boleh tanpa data). Pilih bagian formulir di sidebar desktop atau pemilih bagian di ponsel.
2. Isi teks, tanggal, rincian biaya, dan centang jadwal. NIP/NPM dan nomor telepon tetap teks sehingga nol awal tidak hilang. Kolom narasi menerima beberapa paragraf. Total rincian biaya dihitung server; beda dengan estimasi biaya penelitian ditampilkan sebagai peringatan, tidak diubah diam-diam.
3. Tunggu status **Tersimpan** sebelum menutup halaman. Status **Gagal menyimpan** mempertahankan isian di halaman dan menawarkan coba lagi. **Konflik versi** terjadi bila tab/perangkat lain menyimpan revisi lebih baru: salin/unduh isian lokal bila perlu, lalu muat versi server; tidak ada penggabungan otomatis.
4. **Tinjau isian** untuk melihat kelengkapan dan kesalahan yang dapat difokuskan. Draf yang belum lengkap tetap dapat diekspor; tinjauan bukan persetujuan institusi.
5. Lampiran PDF/JPEG/PNG maksimal 10 MiB per berkas, maksimal 10 per draf. Lampiran dipindai, divalidasi, disimpan privat, dan tidak disisipkan ke ekspor. PNG/JPEG dikodekan ulang; nama asli tetap tampil sebagai label, sedangkan unduhan memakai nama yang dibuat server. Unggah hanya berkas yang boleh Anda proses.
   Alamat website opsional diisikan terpisah dari poster atau nomor telepon. Hanya URL absolut HTTP(S) diterima; pada ekspor alamat dimasukkan sebagai teks ke slot `Lampiran1` master, bukan sebagai tautan aktif.
6. **Pratinjau PDF**, **Unduh DOCX**, atau **Unduh PDF** menggunakan snapshot revisi tersimpan. Perubahan setelah snapshot tidak muncul sampai ekspor baru. Tinjau berkas sebelum menyerahkan ke institusi. Ruang tanda tangan pada dokumen bukan tanda tangan elektronik.

## Pemeriksaan

```sh
npm run typecheck
npm test
npm run build
npm run smoke
python scripts/asvs_matrix.py
npx tsx scripts/field_mapping.ts
```

`npm run build` dan `npm start` memakai konfigurasi produksi. Tetapkan `BETTER_AUTH_URL` ke origin HTTPS dan `FO018_PROXY_SECRET` acak minimal 32 karakter sebelum menjalankannya; konfigurasi HTTP yang dibuat bootstrap hanya untuk `npm run dev`.

`npm run smoke` menggunakan database dan renderer yang sedang berjalan; membuat dua akun penguji dengan kredensial acak dan draf sintetis. Artefak hasilnya ada di `artifacts/` (jangan dipublikasikan bila berisi data nyata). `docs/FIELD-MAPPING.md` dan JSON-nya memetakan input ke 193 field OpenXML. `docs/ASVS-VERIFICATION.md`, CSV, dan JSON mencatat status per persyaratan; `docs/ARCHITECTURE.md` memuat boundary dan keputusan produk. PDF sumber ASVS adalah referensi pengguna, bukan berkas yang perlu disalin ke repo.

## File handling V5

Lihat [kebijakan penanganan berkas](docs/FILE-HANDLING-POLICY.md) untuk allowlist, ambang, kegagalan pemindaian, dan prosedur lampiran dari instalasi lama. Untuk verifikasi terarah, jalankan `npx tsx --test tests/antivirus.test.ts tests/document.test.ts`; uji scanner aktual membutuhkan layanan Compose `scanner`. Laporan Pertemuan 6 mencatat pemeriksaan runtime dan batas buktinya. Matriks ASVS lama dalam `docs/` adalah rekaman historis, bukan status V5.

## Perubahan keamanan V3

- Respons `/api` memakai CSP `sandbox`; unduhan lampiran dan ekspor tetap dikirim sebagai `attachment`. Halaman aplikasi mempertahankan CSP berbasis nonce.
- API melayani frontend dari origin yang sama; tidak ada izin CORS lintas origin. Masuk dan daftar memerlukan JSON serta `X-FO018-Intent: authenticate`. Mutasi sesi, akun, draf, dan lampiran tetap memerlukan origin tepercaya dan token CSRF terikat sesi.
- `GET /api/session` membaca sesi dan token CSRF tanpa memperpanjang sesi. `POST /api/session` dengan token memperbarui aktivitas. Ruang kerja menjalankan POST saat dibuka; mutasi berautentikasi juga memperbarui aktivitas. Batas idle 30 menit dan absolut 8 jam tetap berlaku.
- Di produksi, Caddy menerbitkan satu header HSTS `max-age=31536000; includeSubDomains` pada HTTPS. HTTP mengarahkan halaman ke HTTPS dengan 308; permintaan API pada HTTP berhenti di ingress dengan 426. Proxy pengganti wajib menyediakan kebijakan yang sama.

## Deployment

Jalankan Node di loopback (`3025`), sebagai akun tanpa akses Docker dan tanpa mount socket Docker. `RENDER_QUEUE_DIR` wajib privat, terpisah dari storage lampiran dan aset publik. Cocokkan `RENDER_UID`/`RENDER_GID` dengan akun Node pada host Unix. Perlakukan akses tulis ke antrean sebagai akses administratif. Port ClamAV juga hanya untuk loopback; protokol ClamAV TCP tidak mengautentikasi klien.

Gunakan TLS dan origin `BETTER_AUTH_URL` yang sama dengan origin browser; contoh edge ada di `deploy/Caddyfile`. Gunakan `BETTER_AUTH_SECRET` acak, nonaktifkan pendaftaran bila tidak diizinkan, dan samakan `FO018_PROXY_SECRET` pada edge serta aplikasi. Jangan gunakan kredensial lokal atau peran DB superuser pada runtime produksi. Gunakan akun migrasi terpisah, kebijakan retensi, backup terenkripsi, pemantauan, dan pembaruan image renderer.

Dengan `AUTH_ALLOW_SIGNUP=false`, halaman masuk mengarahkan pengguna yang belum memiliki akun ke pengelola, dan API tetap menolak pendaftaran mandiri.

Pengujian lokal tidak mencakup seluruh ASVS L2 atau deployment produksi. Kontrol lain, termasuk MFA dan pemeriksaan sandi bocor, berada di luar lingkup perubahan ini.
