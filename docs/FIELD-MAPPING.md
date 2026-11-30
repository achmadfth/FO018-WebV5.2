# Pemetaan field FO-018

Master: `assets/template.docx`. Seluruh 193 field tercakup: 53 field bagian dan 140 sel jadwal. Nomor halaman bukan input pengguna. File lampiran disimpan terpisah.

`LampiranWebsite` adalah input URL HTTP(S) opsional (maksimal 2.048 karakter), bukan field OpenXML baru. URL ditulis sebagai teks biasa di `Lampiran1`, pada baris baru jika keterangan juga terisi.

| Bagian | Field OpenXML | Label website | Tipe |
|---|---|---|---|
| Identitas dokumen | `NomorAgenda` | Nomor Agenda | text |
| Tim pelaksana | `NamaKetua` | Nama Lengkap | text |
| Tim pelaksana | `JabatanKetua` | Jabatan | text |
| Tim pelaksana | `NIPKetua` | NIP | text |
| Tim pelaksana | `Prodi` | Prodi/Bidang Minat | text |
| Tim pelaksana | `KelompokKeilmuan` | Kelompok Keilmuan | text |
| Tim pelaksana | `Telepon` | Telp/HP | text |
| Tim pelaksana | `Email` | E-mail | email |
| Tim pelaksana | `Anggota1_1` | Anggota 1 — Nama dan Gelar Akademik | text |
| Tim pelaksana | `Anggota1_2` | Anggota 1 — NIP / NPM | text |
| Tim pelaksana | `Anggota1_3` | Anggota 1 — Bidang Ilmu / Kelas | text |
| Tim pelaksana | `Anggota2_1` | Anggota 2 — Nama dan Gelar Akademik | text |
| Tim pelaksana | `Anggota2_2` | Anggota 2 — NIP / NPM | text |
| Tim pelaksana | `Anggota2_3` | Anggota 2 — Bidang Ilmu / Kelas | text |
| Tim pelaksana | `Anggota3_1` | Anggota 3 — Nama dan Gelar Akademik | text |
| Tim pelaksana | `Anggota3_2` | Anggota 3 — NIP / NPM | text |
| Tim pelaksana | `Anggota3_3` | Anggota 3 — Bidang Ilmu / Kelas | text |
| Rincian penelitian | `Judul` | Tema/Judul Penelitian | textarea |
| Rincian penelitian | `Lama` | Lama Penelitian (dalam minggu) | integer |
| Rincian penelitian | `Biaya` | Biaya Penelitian (dalam rupiah) | money |
| Rincian penelitian | `Jenis` | Jenis Penelitian (dasar/terapan) | select |
| Rincian penelitian | `CPL` | CPL Program Studi Terkait | textarea |
| Rincian penelitian | `TemaRIP` | Tema RIP Terkait | text |
| Rincian penelitian | `Mitra` | Mitra Penelitian | text |
| Rincian penelitian | `Adopsi` | Potensi Adopsi Luaran | textarea |
| Luaran dan sarana | `Luaran1_1` | Target output (luaran) 1 — Nama/Jenis output | text |
| Luaran dan sarana | `Luaran1_2` | Luaran 1 — Jumlah | integer |
| Luaran dan sarana | `Luaran2_1` | Target output (luaran) 2 — Nama/Jenis output | text |
| Luaran dan sarana | `Luaran2_2` | Luaran 2 — Jumlah | integer |
| Luaran dan sarana | `Sarana1_1` | Sarana/Prasarana 1 — Nama Sarana/Prasarana | text |
| Luaran dan sarana | `Sarana1_2` | Sarana/Prasarana 1 — Jumlah | integer |
| Luaran dan sarana | `Sarana2_1` | Sarana/Prasarana 2 — Nama Sarana/Prasarana | text |
| Luaran dan sarana | `Sarana2_2` | Sarana/Prasarana 2 — Jumlah | integer |
| Substansi penelitian | `Abstrak` | ABSTRAK | textarea |
| Substansi penelitian | `Pendahuluan1` | 1.1. Latar Belakang | textarea |
| Substansi penelitian | `Pendahuluan2` | 1.2. Perumusan Masalah | textarea |
| Substansi penelitian | `Pendahuluan3` | 1.3. Tujuan Penelitian | textarea |
| Substansi penelitian | `Pendahuluan4` | 1.4. Urgensi (Keutamaan) Penelitian | textarea |
| Substansi penelitian | `StudiPustaka` | BAB II. STUDI PUSTAKA | textarea |
| Substansi penelitian | `MetodePenelitian` | BAB III. METODE PENELITIAN | textarea |
| Pembiayaan dan pustaka | `Anggaran1` | Deskripsi | text |
| Pembiayaan dan pustaka | `Anggaran2` | Rincian | textarea |
| Pembiayaan dan pustaka | `Anggaran3` | Biaya (rupiah) | money |
| Pembiayaan dan pustaka | `TotalAnggaran` | Jumlah (dihitung otomatis) | money (derived) |
| Pembiayaan dan pustaka | `DaftarPustaka` | DAFTAR PUSTAKA | textarea |
| Pengesahan | `Kota` | Tempat | text |
| Pengesahan | `TanggalPengesahan` | Tanggal | date |
| Pengesahan | `NamaKaprodi` | Mengetahui, Ketua Program Studi | text |
| Pengesahan | `NamaPelaksana` | Pelaksana | text |
| Pengesahan | `NamaKepalaPPM` | Menyetujui, Kepala Pusat PPM | text |
| Lampiran | `Lampiran1` | 1. Keterangan poster / nomor telepon penyelenggara seminar atau konferensi | textarea |
| Lampiran | `Lampiran2` | 2. | textarea |
| Lampiran | `Lampiran3` | 3. Abstrak atau Full Paper (jika sudah ada) | textarea |
| Jadwal penelitian | `Jadwal1_1` | Pengajuan Usulan Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal1_2` | Pengajuan Usulan Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal1_3` | Pengajuan Usulan Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal1_4` | Pengajuan Usulan Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal1_5` | Pengajuan Usulan Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal1_6` | Pengajuan Usulan Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal1_7` | Pengajuan Usulan Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal1_8` | Pengajuan Usulan Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal1_9` | Pengajuan Usulan Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal1_10` | Pengajuan Usulan Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal1_11` | Pengajuan Usulan Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal1_12` | Pengajuan Usulan Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal1_13` | Pengajuan Usulan Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal1_14` | Pengajuan Usulan Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal2_1` | Seleksi Usulan Penelitian (Presentasi) — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal2_2` | Seleksi Usulan Penelitian (Presentasi) — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal2_3` | Seleksi Usulan Penelitian (Presentasi) — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal2_4` | Seleksi Usulan Penelitian (Presentasi) — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal2_5` | Seleksi Usulan Penelitian (Presentasi) — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal2_6` | Seleksi Usulan Penelitian (Presentasi) — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal2_7` | Seleksi Usulan Penelitian (Presentasi) — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal2_8` | Seleksi Usulan Penelitian (Presentasi) — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal2_9` | Seleksi Usulan Penelitian (Presentasi) — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal2_10` | Seleksi Usulan Penelitian (Presentasi) — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal2_11` | Seleksi Usulan Penelitian (Presentasi) — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal2_12` | Seleksi Usulan Penelitian (Presentasi) — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal2_13` | Seleksi Usulan Penelitian (Presentasi) — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal2_14` | Seleksi Usulan Penelitian (Presentasi) — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal3_1` | Keputusan Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal3_2` | Keputusan Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal3_3` | Keputusan Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal3_4` | Keputusan Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal3_5` | Keputusan Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal3_6` | Keputusan Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal3_7` | Keputusan Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal3_8` | Keputusan Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal3_9` | Keputusan Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal3_10` | Keputusan Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal3_11` | Keputusan Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal3_12` | Keputusan Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal3_13` | Keputusan Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal3_14` | Keputusan Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal4_1` | Penandatanganan Kontrak Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal4_2` | Penandatanganan Kontrak Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal4_3` | Penandatanganan Kontrak Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal4_4` | Penandatanganan Kontrak Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal4_5` | Penandatanganan Kontrak Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal4_6` | Penandatanganan Kontrak Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal4_7` | Penandatanganan Kontrak Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal4_8` | Penandatanganan Kontrak Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal4_9` | Penandatanganan Kontrak Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal4_10` | Penandatanganan Kontrak Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal4_11` | Penandatanganan Kontrak Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal4_12` | Penandatanganan Kontrak Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal4_13` | Penandatanganan Kontrak Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal4_14` | Penandatanganan Kontrak Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal5_1` | Pelaksanaan Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal5_2` | Pelaksanaan Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal5_3` | Pelaksanaan Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal5_4` | Pelaksanaan Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal5_5` | Pelaksanaan Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal5_6` | Pelaksanaan Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal5_7` | Pelaksanaan Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal5_8` | Pelaksanaan Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal5_9` | Pelaksanaan Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal5_10` | Pelaksanaan Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal5_11` | Pelaksanaan Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal5_12` | Pelaksanaan Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal5_13` | Pelaksanaan Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal5_14` | Pelaksanaan Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal6_1` | Laporan Kemajuan — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal6_2` | Laporan Kemajuan — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal6_3` | Laporan Kemajuan — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal6_4` | Laporan Kemajuan — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal6_5` | Laporan Kemajuan — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal6_6` | Laporan Kemajuan — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal6_7` | Laporan Kemajuan — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal6_8` | Laporan Kemajuan — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal6_9` | Laporan Kemajuan — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal6_10` | Laporan Kemajuan — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal6_11` | Laporan Kemajuan — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal6_12` | Laporan Kemajuan — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal6_13` | Laporan Kemajuan — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal6_14` | Laporan Kemajuan — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal7_1` | Pemantauan Pelaksanaan Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal7_2` | Pemantauan Pelaksanaan Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal7_3` | Pemantauan Pelaksanaan Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal7_4` | Pemantauan Pelaksanaan Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal7_5` | Pemantauan Pelaksanaan Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal7_6` | Pemantauan Pelaksanaan Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal7_7` | Pemantauan Pelaksanaan Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal7_8` | Pemantauan Pelaksanaan Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal7_9` | Pemantauan Pelaksanaan Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal7_10` | Pemantauan Pelaksanaan Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal7_11` | Pemantauan Pelaksanaan Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal7_12` | Pemantauan Pelaksanaan Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal7_13` | Pemantauan Pelaksanaan Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal7_14` | Pemantauan Pelaksanaan Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal8_1` | Laporan Hasil Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal8_2` | Laporan Hasil Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal8_3` | Laporan Hasil Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal8_4` | Laporan Hasil Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal8_5` | Laporan Hasil Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal8_6` | Laporan Hasil Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal8_7` | Laporan Hasil Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal8_8` | Laporan Hasil Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal8_9` | Laporan Hasil Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal8_10` | Laporan Hasil Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal8_11` | Laporan Hasil Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal8_12` | Laporan Hasil Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal8_13` | Laporan Hasil Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal8_14` | Laporan Hasil Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal9_1` | Seminar Hasil Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal9_2` | Seminar Hasil Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal9_3` | Seminar Hasil Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal9_4` | Seminar Hasil Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal9_5` | Seminar Hasil Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal9_6` | Seminar Hasil Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal9_7` | Seminar Hasil Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal9_8` | Seminar Hasil Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal9_9` | Seminar Hasil Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal9_10` | Seminar Hasil Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal9_11` | Seminar Hasil Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal9_12` | Seminar Hasil Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal9_13` | Seminar Hasil Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal9_14` | Seminar Hasil Penelitian — minggu 46-48 | checkbox |
| Jadwal penelitian | `Jadwal10_1` | Publikasi Hasil Penelitian — minggu 1 | checkbox |
| Jadwal penelitian | `Jadwal10_2` | Publikasi Hasil Penelitian — minggu 2 | checkbox |
| Jadwal penelitian | `Jadwal10_3` | Publikasi Hasil Penelitian — minggu 3 | checkbox |
| Jadwal penelitian | `Jadwal10_4` | Publikasi Hasil Penelitian — minggu 4 | checkbox |
| Jadwal penelitian | `Jadwal10_5` | Publikasi Hasil Penelitian — minggu 5-12 | checkbox |
| Jadwal penelitian | `Jadwal10_6` | Publikasi Hasil Penelitian — minggu 13 | checkbox |
| Jadwal penelitian | `Jadwal10_7` | Publikasi Hasil Penelitian — minggu 14 | checkbox |
| Jadwal penelitian | `Jadwal10_8` | Publikasi Hasil Penelitian — minggu 15-19 | checkbox |
| Jadwal penelitian | `Jadwal10_9` | Publikasi Hasil Penelitian — minggu 22-22 | checkbox |
| Jadwal penelitian | `Jadwal10_10` | Publikasi Hasil Penelitian — minggu 23-24 | checkbox |
| Jadwal penelitian | `Jadwal10_11` | Publikasi Hasil Penelitian — minggu 25-37 | checkbox |
| Jadwal penelitian | `Jadwal10_12` | Publikasi Hasil Penelitian — minggu 38-40 | checkbox |
| Jadwal penelitian | `Jadwal10_13` | Publikasi Hasil Penelitian — minggu 40-46 | checkbox |
| Jadwal penelitian | `Jadwal10_14` | Publikasi Hasil Penelitian — minggu 46-48 | checkbox |
