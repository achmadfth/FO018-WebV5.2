# Kebijakan penanganan berkas FO018-WebV5

## Penerimaan dan pemrosesan

- Satu berkas per permintaan multipart, maksimum 10 MiB (10.485.760 byte) per berkas dan 10 berkas per draf. Batas request adalah 10.551.296 byte pada Caddy dan aplikasi, termasuk metadata multipart. Server membatasi byte aktual dan waktu penerimaan, lalu memeriksa ukuran berkas sebelum meneruskannya ke pemindai atau parser.
- Allowlist lampiran: PDF (`.pdf`, `application/pdf`), PNG (`.png`, `image/png`), dan JPEG (`.jpg`/`.jpeg`, `image/jpeg`). Ekstensi hanya informasi bagi pengguna; keputusan server berdasarkan signature, kesesuaian MIME yang dinyatakan bila spesifik, dan parser terisolasi. Nama asli hanya label.
- PDF perlu lulus pemeriksaan QPDF dan pikepdf; PDF terenkripsi, struktur rusak, dan fitur aktif yang dilarang ditolak. PNG/JPEG perlu lulus validasi struktur dan decode penuh. Renderer menolak gambar animasi, membatasi 12.000 piksel per sisi dan 25 juta piksel total, mempertahankan orientasi, dan menyimpan hasil encode ulang maksimal 10 MiB. Metadata tambahan input tidak disalin.
- Jalur unggah tidak menerima arsip umum maupun DOCX/XLSX. DOCX yang dihasilkan server dari templat terkelola dapat dibaca oleh konverter PDF; sebelum menjalankan konverter, worker membatasi paket internal ke 128 entri dan 32 MiB setelah dekompresi, selain batas masukan terkompresi 10 MiB.

## Pemindaian, penolakan, dan akses

- Aplikasi menunggu hasil ClamAV lokal pada data masukan sebelum parser dan publikasi. Hanya verdict bersih yang melanjutkan proses. Hasil deteksi ditolak (422); scanner tidak tersedia, melampaui tenggat, atau responsnya tidak sah menyebabkan 503. Pada kegagalan tersebut, tidak ada lampiran yang dibuat, disajikan, atau disimpan permanen oleh aplikasi. Berkas yang gagal diproses setelah masuk antrean privat tidak dipublikasikan; direktori pekerjaan temporer dibersihkan.
- Untuk instalasi yang mengimpor basis data lama, migrasi menandai rekaman yang sudah ada sebagai belum diperiksa. Rute unduhan memblokirnya. Pemilik dapat menghapus rekaman lama dan mengunggah ulang salinan tepercaya. Jangan mengubah kolom verifikasi secara manual untuk membuka akses.
- Simpan lampiran pada direktori privat tanpa pemetaan HTTP, di luar `public`, terpisah dari antrean renderer. Direktori dan leluhurnya harus dikendalikan akun layanan/operator, bukan direktori yang dapat ditulis pengguna lain atau diarahkan melalui junction publik. Path storage memakai UUID, bukan nama unggahan.
- Unduhan melalui rute pemilik draf dengan `Content-Disposition: attachment`, nama ASCII yang dihasilkan dari UUID lampiran dan tipe terverifikasi, `X-Content-Type-Options: nosniff`, dan `Cache-Control: no-store, private`. Nama asli bukan sumber nama simpan atau nama header. Lampiran tidak disisipkan ke ekspor.

## Operasi

Jaga endpoint ClamAV hanya di loopback, basis signature persisten, dan pembaruan FreshClam aktif. Amati usia signature serta kegagalan 503 pada log; jangan mengaktifkan jalur yang melewati pemindai. Naikkan versi ClamAV dan renderer sesuai kebijakan patch. Pemindaian mengurangi risiko malware dikenal; hasil bersih bukan jaminan bahwa berkas aman.
