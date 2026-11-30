import Shell from '@/components/Shell';

export default function Home() {
  return <Shell><main id="main" className="landing page-width">
    <p className="eyebrow">Formulir penelitian · FO-018-PTI.1.2026</p>
    <h1>Pengajuan penelitian dan<br />proposal penelitian</h1>
    <p className="lead">Isi formulir, susun jadwal, dan siapkan dokumen penelitian dalam satu ruang kerja privat.</p>
    <a className="button" href="/login">Masuk ke ruang kerja <span aria-hidden="true">→</span></a>
    <div className="landing-details"><section><h2>Dari draf ke dokumen</h2><p>Isian disimpan ke akun Anda. Tinjau kembali, lalu unduh DOCX yang dapat diedit atau PDF hasil konversi dokumen.</p></section><section><h2>Tetap mengacu pada formulir sumber</h2><p>Struktur dan penamaan mengikuti FO-018, revisi 0, berlaku sejak 24 Februari 2026. Lampiran disimpan terpisah, bukan disisipkan ke ekspor.</p></section></div>
    <p className="notice">Kebijakan kolom wajib institusi belum dikonfirmasi. Petunjuk peninjauan di aplikasi bukan validasi kelayakan, persetujuan, atau pengesahan resmi.</p>
  </main></Shell>;
}
