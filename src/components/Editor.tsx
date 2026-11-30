'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Shell from './Shell';
import Attachments from './Attachments';
import { useDraft } from './useDraft';
import { activities, computeTotal, reviewData, sections, validateData, weeks, type FieldSpec } from '@/lib/form';
import { api, ClientError, formatDate, message, responseError, saveBlob, type Attachment, type Draft, type Session } from '@/lib/client';

const originalTitles: Record<string, string> = { tim: '1. Tim Pelaksana', substansi: 'SUBSTANSI PENELITIAN', jadwal: 'BAB IV. JADWAL PENELITIAN', pembiayaan: 'BAB V. PEMBIAYAAN', lampiran: 'Lampiran' };
const sourceLabels: Record<string, string> = { Judul: '2. Tema/Judul Penelitian', Lama: '3. Lama Penelitian (dalam minggu)', Biaya: '4. Biaya Penelitian (dalam rupiah)', Jenis: '5. Jenis Penelitian (dasar/terapan)', CPL: '6. CPL Program Studi Terkait', TemaRIP: '7. Tema RIP Terkait', Mitra: '8. Mitra Penelitian', Adopsi: '9. Potensi Adopsi Luaran' };
const statuses = { saved: 'Tersimpan', pending: 'Perubahan belum tersimpan', saving: 'Menyimpan…', invalid: 'Periksa isian', failed: 'Gagal menyimpan', conflict: 'Konflik versi' };

export default function Editor({ initial, initialAttachments, initialSession }: { initial: Draft; initialAttachments: Attachment[]; initialSession: Session }) {
  const [session, setSession] = useState(initialSession);
  const draft = useDraft(initial, session.csrfToken);
  const [active, setActive] = useState(sections[0].id);
  const [attachments, setAttachments] = useState(initialAttachments);
  const [actionError, setActionError] = useState('');
  const [authRequired, setAuthRequired] = useState(false);
  const [exportRevision, setExportRevision] = useState<number>();
  const [pdfRevision, setPdfRevision] = useState<number>();
  const [busy, setBusy] = useState('');
  const [copy, setCopy] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfBlob, setPdfBlob] = useState<Blob>();
  const [focusKey, setFocusKey] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sectionRef = useRef<HTMLHeadingElement>(null);
  const pdfUrlRef = useRef('');
  const current = sections.find(section => section.id === active);
  const hints = reviewData(draft.data);
  const allErrors = Object.entries(draft.errors);

  useEffect(() => {
    if (focusKey) { document.getElementById(`field-${focusKey}`)?.focus(); setFocusKey(''); }
  }, [active, focusKey]);
  useEffect(() => () => { if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current); }, []);
  useEffect(() => { if (pdfUrl) dialogRef.current?.showModal(); }, [pdfUrl]);

  function goToSection(id: string) {
    setActive(id);
    requestAnimationFrame(() => { sectionRef.current?.focus(); sectionRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' }); });
  }
  function goToField(key: string) {
    const section = sections.find(item => item.fields.some(field => field.key === key));
    setActive(section?.id || (key.startsWith('Jadwal') ? 'jadwal' : 'identitas'));
    setFocusKey(key);
  }
  function updateSession(renewed: Session) {
    draft.setToken(renewed.csrfToken);
    setSession(renewed);
    setAuthRequired(false);
  }
  async function refreshSession() {
    const renewed = await api<Session>('/api/session');
    updateSession(renewed);
    return renewed;
  }
  function actionFailed(err: unknown) {
    if (err instanceof ClientError && err.status === 401) setAuthRequired(true);
    setActionError(message(err));
  }
  async function retrySave() {
    setActionError(''); setBusy('save');
    try {
      const renewed = await refreshSession();
      if (!(await draft.flush(renewed.csrfToken))) requestAnimationFrame(() => document.getElementById('error-summary')?.focus());
    } catch (err) { actionFailed(err); }
    finally { setBusy(''); }
  }
  async function loadServer() {
    if (draft.dirty && !window.confirm('Buang perubahan lokal dan muat versi server? Salin isian Anda terlebih dahulu bila diperlukan.')) return;
    setBusy('reload'); setActionError('');
    const localSnapshot = draft.snapshot();
    try {
      await draft.pauseSave();
      await refreshSession();
      const latest = await api<{ draft: Draft; attachments: Attachment[] }>(`/api/drafts/${initial.id}`);
      if (draft.snapshot() !== localSnapshot && !window.confirm('Isian lokal berubah selama pemuatan. Tetap buang perubahan tersebut dan gunakan versi server?')) return;
      draft.replace(latest.draft); setAttachments(latest.attachments); setCopy('');
    } catch (err) { actionFailed(err); }
    finally { draft.resumeSave(); setBusy(''); }
  }
  async function exportDocument(format: 'docx' | 'pdf', preview = false) {
    setBusy(preview ? 'preview' : format); setActionError(''); setExportRevision(undefined);
    try {
      await draft.pauseSave();
      const renewed = await refreshSession();
      if (!(await draft.flush(renewed.csrfToken, true))) {
        setActionError('Ekspor belum dilakukan karena draf belum tersimpan. Perbaiki isian atau selesaikan konflik terlebih dahulu.');
        requestAnimationFrame(() => document.getElementById('error-summary')?.focus());
        return;
      }
      const snapshotRevision = draft.revision.current;
      setExportRevision(snapshotRevision);
      const response = await fetch(`/api/drafts/${initial.id}/export`, {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-csrf-token': renewed.csrfToken },
        body: JSON.stringify({ format, revision: snapshotRevision }),
      });
      if (!response.ok) throw await responseError(response);
      const expected = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      if (!response.headers.get('content-type')?.toLowerCase().startsWith(expected)) throw new Error('unexpected format');
      const blob = await response.blob();
      if (!blob.size) throw new Error('empty export');
      const signature = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
      if (format === 'pdf' ? String.fromCharCode(...signature) !== '%PDF-' : signature[0] !== 0x50 || signature[1] !== 0x4b || signature[2] !== 3 || signature[3] !== 4) throw new Error('unexpected format');
      if (preview) {
        if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
        const url = URL.createObjectURL(blob); pdfUrlRef.current = url;
        setPdfRevision(snapshotRevision); setPdfBlob(blob); setPdfUrl(url);
      } else saveBlob(blob, `FO-018-${initial.id.slice(0, 8)}.${format}`);
    } catch (err) {
      if (err instanceof ClientError && err.status === 409) draft.markConflict();
      if (err instanceof ClientError && err.status === 401) setAuthRequired(true);
      setActionError(err instanceof Error && (err.message === 'unexpected format' || err.message === 'empty export') ? 'Server tidak mengirim dokumen yang valid. Pratinjau tidak dibuka.' : message(err));
    }
    finally { draft.resumeSave(); setBusy(''); }
  }
  function closePreview() {
    dialogRef.current?.close();
    if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    pdfUrlRef.current = ''; setPdfUrl(''); setPdfBlob(undefined); setPdfRevision(undefined);
  }
  function field(spec: FieldSpec) {
    const value = draft.data.fields[spec.key];
    const error = draft.errors[spec.key];
    const id = `field-${spec.key}`;
    const helpId = `${id}-help`;
    const isUrl = spec.kind === 'url';
    const described = [error ? `${id}-error` : '', isUrl || spec.kind === 'money' || spec.kind === 'integer' || spec.kind === 'date' ? helpId : ''].filter(Boolean).join(' ') || undefined;
    const common = { id, name: spec.key, 'aria-invalid': !!error, 'aria-describedby': described };
    return <div className={`field ${isUrl || spec.kind === 'textarea' ? 'field-wide' : ''}`} key={spec.key}>
      <label htmlFor={id}>{sourceLabels[spec.key] || spec.label}</label>
      {spec.key === 'TotalAnggaran' ? <><output id={id} className="derived-total" tabIndex={0}>{computeTotal(draft.data) ? `Rp ${BigInt(computeTotal(draft.data)).toLocaleString('id-ID')}` : '—'}</output><p className="field-help">Dihitung otomatis dari rincian biaya. Tidak dapat diubah langsung.</p></>
        : spec.kind === 'textarea' ? <textarea {...common} rows={spec.maxLength >= 30000 ? 10 : 4} maxLength={spec.maxLength} value={String(value ?? '')} onChange={event => draft.change(spec.key, event.target.value)} />
        : spec.kind === 'select' ? <select {...common} value={String(value ?? '')} onChange={event => draft.change(spec.key, event.target.value)}><option value="">Belum dipilih</option>{spec.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>
        : <input {...common} type={spec.kind === 'date' ? 'date' : 'text'} inputMode={isUrl ? 'url' : spec.kind === 'integer' || spec.kind === 'money' ? 'numeric' : spec.kind === 'email' ? 'email' : undefined} autoCapitalize={isUrl ? 'none' : undefined} spellCheck={isUrl ? false : undefined} maxLength={spec.maxLength} value={String(value ?? '')} onChange={event => draft.change(spec.key, event.target.value)} />}
      {spec.kind === 'money' && spec.key !== 'TotalAnggaran' && <p id={helpId} className="field-help">Rupiah bulat, tanpa titik atau koma; maksimal 15 digit.</p>}
      {spec.kind === 'integer' && <p id={helpId} className="field-help">Bilangan bulat; boleh dikosongkan selama menyusun draf.</p>}
      {spec.kind === 'date' && <p id={helpId} className="field-help">Tanggal kalender, tanpa waktu.</p>}
      {isUrl && <p id={helpId} className="field-help">Gunakan URL lengkap, misalnya https://example.test/seminar. Alamat dicetak sebagai teks biasa, bukan tautan.</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>;
  }
  return <Shell session={session} onSessionChange={updateSession} beforeLeave={draft.beforeLeave} onLeaveCancelled={draft.cancelLeave}><main id="main" className="editor-page">
    <div className="editor-top"><a href="/workspace" className="back-link">← Semua draf</a><div className="editor-title"><div><p className="eyebrow">Formulir pengajuan penelitian dan proposal penelitian</p><h1>{initial.title}</h1></div><div className={`save-state state-${draft.status}`} role="status" aria-live="polite"><strong>{statuses[draft.status]}</strong><span>{draft.status === 'saved' ? formatDate(draft.savedAt) : 'Isian lokal tetap dipertahankan'}</span></div></div>
      <div className="editor-toolbar"><button className="button-secondary" type="button" onClick={() => void retrySave()} disabled={!!busy || draft.status === 'conflict' || draft.status === 'saving' || !draft.dirty}>{busy === 'save' ? 'Menyimpan…' : draft.status === 'failed' ? 'Coba simpan lagi' : 'Simpan sekarang'}</button><button className="button-link" type="button" onClick={() => { draft.setErrors(validateData(draft.snapshot()).errors); goToSection('review'); }}>Tinjau isian</button><span className="toolbar-spacer" /><button className="button-secondary" type="button" disabled={!!busy || draft.status === 'conflict'} onClick={() => void exportDocument('pdf', true)}>{busy === 'preview' ? 'Menyiapkan PDF…' : 'Pratinjau PDF'}</button><button className="button-secondary" type="button" disabled={!!busy || draft.status === 'conflict'} onClick={() => void exportDocument('docx')}>{busy === 'docx' ? 'Mengekspor…' : 'Unduh DOCX'}</button><button className="button" type="button" disabled={!!busy || draft.status === 'conflict'} onClick={() => void exportDocument('pdf')}>{busy === 'pdf' ? 'Mengekspor…' : 'Unduh PDF'}</button></div>
    </div>
    {(busy === 'preview' || busy === 'pdf' || busy === 'docx') && <p className="notice" role="status">{exportRevision === undefined ? 'Menyimpan isian sebelum mengambil snapshot ekspor.' : `Menyiapkan dokumen dari snapshot tersimpan revisi ${exportRevision}.`} Anda tetap dapat mengedit. Perubahan setelah snapshot tidak masuk dokumen ini dan akan disimpan otomatis setelah ekspor selesai.</p>}
    {(authRequired || draft.status === 'failed') && <div className="banner error" role="alert"><p>Jika sesi berakhir, masuk di tab baru tanpa menutup halaman ini. Isian lokal tetap dipertahankan. Setelah masuk, perbarui sesi lalu ulangi ekspor atau tindakan lampiran.</p><a href="/login" target="_blank" rel="noopener">Masuk di tab baru</a> · <button className="button-link" type="button" disabled={!!busy} onClick={() => void retrySave()}>Perbarui sesi dan simpan perubahan</button></div>}
    {(draft.error || actionError) && <div className="banner error" role="alert"><p>{draft.error}</p>{actionError && <p>{actionError}</p>}{(draft.dirty || draft.status === 'conflict') && <div className="row-actions"><button className="button-link" type="button" onClick={() => setCopy(JSON.stringify(draft.snapshot(), null, 2))}>Salin / unduh isian lokal</button><button type="button" className="button-link" disabled={!!busy || draft.status === 'saving'} onClick={() => void loadServer()}>Muat versi server</button></div>}</div>}
    {copy && <section className="copy-panel" aria-labelledby="copy-heading"><h2 id="copy-heading">Simpan salinan isian lokal</h2><p>Salinan JSON ini untuk menyelamatkan isian; bukan dokumen pengajuan. Tidak ada impor otomatis. Setelah memuat versi server, gabungkan perubahan secara manual.</p><label htmlFor="local-copy">Isian lokal (JSON)</label><textarea id="local-copy" readOnly value={copy} rows={8} onFocus={event => event.currentTarget.select()} /><div className="row-actions"><button type="button" className="button-secondary" onClick={() => saveBlob(new Blob([copy], { type: 'application/json' }), `FO-018-isian-lokal-${initial.id.slice(0, 8)}.json`)}>Unduh salinan JSON</button><button type="button" className="button-link" onClick={() => setCopy('')}>Tutup salinan</button></div></section>}
    {allErrors.length > 0 && <div id="error-summary" tabIndex={-1} className="banner error error-summary" role="alert"><h2>Perbaiki isian berikut</h2><ul>{allErrors.map(([key, text]) => <li key={key}>{key === '_form' ? text : <button className="button-link" type="button" onClick={() => goToField(key)}>{sections.flatMap(section => section.fields).find(spec => spec.key === key)?.label || key}: {text}</button>}</li>)}</ul></div>}
    <div className="editor-layout"><aside className="section-sidebar"><nav aria-label="Bagian formulir"><p className="eyebrow">Isi formulir</p>{sections.map((section, index) => <button type="button" key={section.id} aria-current={active === section.id ? 'step' : undefined} onClick={() => goToSection(section.id)}><span>{String(index + 1).padStart(2, '0')}</span>{section.title}</button>)}<button type="button" aria-current={active === 'review' ? 'step' : undefined} onClick={() => goToSection('review')}><span aria-hidden="true">✓</span>Tinjauan & ekspor</button></nav><p className="sidebar-note">FO-018-PTI.1.2026<br />Revisi 0 · 24 Februari 2026</p></aside>
      <div className="editor-content"><div className="mobile-section"><label htmlFor="section-select">Bagian formulir</label><select id="section-select" value={active} onChange={event => goToSection(event.target.value)}>{sections.map(section => <option key={section.id} value={section.id}>{section.title}</option>)}<option value="review">Tinjauan & ekspor</option></select></div>
        <section className="form-section" aria-labelledby="section-heading"><h2 id="section-heading" ref={sectionRef} tabIndex={-1}>{active === 'review' ? 'Tinjauan & ekspor' : originalTitles[active] || current?.title}</h2>
          {current?.description && <p className="section-description">{current.description}</p>}
          {active === 'identitas' && <div className="source-meta"><strong>FORMULIR PENGAJUAN PENELITIAN DAN PROPOSAL PENELITIAN</strong><dl><div><dt>Kode</dt><dd>FO-018-PTI.1.2026</dd></div><div><dt>Berlaku sejak</dt><dd>24 Februari 2026</dd></div><div><dt>Revisi</dt><dd>0</dd></div></dl><p>Templat sumber: 5 halaman. Panjang dokumen ekspor dapat berubah mengikuti isi. Teks, nomor, dan rentang minggu sumber dipertahankan, termasuk rentang yang tampak tidak berurutan; periksa kebijakan institusi sebelum pengajuan.</p></div>}
          <div className="field-grid">{current?.fields.map(spec => <Fragment key={spec.key}>{spec.key === 'NamaKetua' && <h3 className="field-wide subsection-title">1.1 Ketua Tim</h3>}{spec.key === 'Anggota1_1' && <h3 className="field-wide subsection-title">1.2 Anggota Tim</h3>}{spec.key === 'Luaran1_1' && <h3 className="field-wide subsection-title">10. Target output (luaran) Penelitian</h3>}{spec.key === 'Sarana1_1' && <h3 className="field-wide subsection-title">11. Sarana/Prasarana Penelitian yang dibutuhkan</h3>}{spec.key === 'Pendahuluan1' && <h3 className="field-wide subsection-title">BAB I. PENDAHULUAN</h3>}{field(spec)}</Fragment>)}</div>
          {active === 'jadwal' && <><p id="schedule-help" className="field-help">Centang minggu pelaksanaan untuk tiap kegiatan. Geser tabel ke samping untuk melihat semua minggu. Penamaan dan rentang minggu mengikuti sumber, termasuk “22-22”.</p><div className="schedule-scroll" role="region" aria-label="Tabel jadwal penelitian, dapat digeser mendatar" tabIndex={0}><table className="schedule" aria-describedby="schedule-help"><caption>Waktu / Minggu</caption><thead><tr><th scope="col">Kegiatan</th>{weeks.map((week, index) => <th scope="col" key={index}>{week}</th>)}</tr></thead><tbody>{activities.map((activity, row) => <Fragment key={activity.label}>{(row === 0 || activity.group !== activities[row - 1].group) && <tr className="schedule-group"><th colSpan={15} scope="rowgroup">{activity.group}</th></tr>}<tr><th scope="row">{row + 1}. {activity.label}</th>{weeks.map((week, column) => { const key = `Jadwal${row + 1}_${column + 1}`; return <td key={key}><input id={`field-${key}`} type="checkbox" checked={draft.data.fields[key] === true} aria-label={`${activity.label}, minggu ${week}`} aria-invalid={!!draft.errors[key]} onChange={event => draft.change(key, event.target.checked)} /></td>; })}</tr></Fragment>)}</tbody></table></div></>}
          {active === 'lampiran' && <Attachments draftId={initial.id} refreshSession={refreshSession} attachments={attachments} onChange={setAttachments} />}
          {active === 'review' && <div className="review"><p className="notice">Kebijakan kolom wajib institusi belum dikonfirmasi. Pengingat di bawah bukan persyaratan resmi. Draf tidak lengkap tetap dapat diekspor jika format isi valid.</p><h3>Pengingat isi</h3>{hints.length ? <ul>{hints.map(hint => <li key={hint.key}><button className="button-link" type="button" onClick={() => goToField(hint.key)}>{hint.message}</button></li>)}</ul> : <p>Tidak ada pengingat isi dari pemeriksaan aplikasi. Tetap periksa substansi dan persyaratan institusi.</p>}<h3>Anggaran</h3><dl className="review-budget"><div><dt>Biaya Penelitian</dt><dd>{typeof draft.data.fields.Biaya === 'string' && /^\d+$/.test(draft.data.fields.Biaya) ? `Rp ${BigInt(draft.data.fields.Biaya).toLocaleString('id-ID')}` : 'Belum diisi / belum valid'}</dd></div><div><dt>Jumlah rincian anggaran</dt><dd>{computeTotal(draft.data) ? `Rp ${BigInt(computeTotal(draft.data)).toLocaleString('id-ID')}` : 'Belum diisi / belum valid'}</dd></div></dl><h3>Sebelum menggunakan dokumen</h3><ul><li>Periksa penamaan, NIP / NPM, isi penelitian, dan jadwal asli.</li><li>DOCX mempertahankan struktur templat dan dapat diedit; PDF berasal dari konversi DOCX yang terisi.</li><li>File lampiran tidak disisipkan ke ekspor; unduh dan sertakan secara terpisah.</li><li>Penandatanganan dan persetujuan dilakukan di luar aplikasi.</li></ul><p>Ekspor selalu menggunakan revisi yang telah tersimpan di server. Pembuatan PDF dapat memerlukan waktu.</p><button className="button-secondary" type="button" disabled={!!busy || draft.status === 'conflict'} onClick={() => void exportDocument('pdf', true)}>Buka pratinjau PDF</button></div>}
        </section>
        <nav className="section-pagination" aria-label="Pindah bagian"><button type="button" className="button-link" disabled={active === sections[0].id} onClick={() => { const index = sections.findIndex(section => section.id === active); goToSection(active === 'review' ? sections[sections.length - 1].id : sections[index - 1].id); }}>← Bagian sebelumnya</button><button type="button" className="button-secondary" disabled={active === 'review'} onClick={() => { const index = sections.findIndex(section => section.id === active); goToSection(index === sections.length - 1 ? 'review' : sections[index + 1].id); }}>Bagian berikutnya →</button></nav>
      </div>
    </div>
    <dialog ref={dialogRef} className="pdf-dialog" onCancel={closePreview} onClose={() => { if (pdfUrlRef.current) closePreview(); }} aria-labelledby="pdf-heading"><div className="dialog-heading"><h2 id="pdf-heading">Pratinjau PDF hasil ekspor</h2><button type="button" className="button-secondary" onClick={closePreview} autoFocus>Tutup pratinjau</button></div><p>Snapshot draf tersimpan revisi {pdfRevision}. Perubahan setelah snapshot tidak masuk PDF ini; tutup pratinjau dan buat ekspor baru untuk menyertakannya. Jika penampil PDF tidak tersedia, unduh untuk membukanya.</p>{pdfUrl && <iframe src={pdfUrl} title={`Dokumen FO-018 snapshot revisi ${pdfRevision}`} />}<button type="button" className="button" onClick={() => { if (pdfBlob) saveBlob(pdfBlob, `FO-018-${initial.id.slice(0, 8)}.pdf`); }}>Unduh PDF ini</button></dialog>
  </main></Shell>;
}
