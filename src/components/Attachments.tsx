'use client';

import { useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api, ClientError, message, responseError, saveBlob, type Attachment, type Session } from '@/lib/client';

export default function Attachments({ draftId, refreshSession, attachments, onChange }: { draftId: string; refreshSession: () => Promise<Session>; attachments: Attachment[]; onChange: Dispatch<SetStateAction<Attachment[]>> }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [authRequired, setAuthRequired] = useState(false);
  const [notice, setNotice] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  function actionFailed(err: unknown) {
    setAuthRequired(err instanceof ClientError && err.status === 401);
    setError(message(err));
  }
  async function upload(event: FormEvent<HTMLFormElement>, slot: number) {
    event.preventDefault(); setError(''); setNotice('');
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get('file');
    if (!(file instanceof File) || !file.size) { setError('Pilih file yang akan diunggah.'); errorRef.current?.focus(); return; }
    if (file.size > 10 * 1024 * 1024) { setError('Ukuran file maksimal 10 MiB.'); return; }
    body.set('slot', String(slot)); setBusy(`upload-${slot}`);
    try {
      const renewed = await refreshSession();
      setAuthRequired(false);
      const result = await api<{ attachment: Attachment }>(`/api/drafts/${draftId}/attachments`, { method: 'POST', body }, renewed.csrfToken);
      onChange(current => [...current, result.attachment]); form.reset(); setNotice(`“${result.attachment.name}” berhasil diunggah.`);
    } catch (err) { actionFailed(err); }
    finally { setBusy(''); }
  }
  async function remove(item: Attachment) {
    if (!window.confirm(`Hapus lampiran “${item.name}”? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(item.id); setError(''); setNotice('');
    try {
      const renewed = await refreshSession();
      setAuthRequired(false);
      await api(`/api/drafts/${draftId}/attachments/${item.id}`, { method: 'DELETE' }, renewed.csrfToken);
      onChange(current => current.filter(file => file.id !== item.id)); setNotice('Lampiran dihapus.');
    } catch (err) { actionFailed(err); }
    finally { setBusy(''); }
  }
  async function download(item: Attachment) {
    setBusy(item.id); setError('');
    try {
      const response = await fetch(`/api/drafts/${draftId}/attachments/${item.id}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw await responseError(response);
      const filename = /^attachment; filename="(lampiran-[0-9a-f-]{36}\.(?:pdf|png|jpg))"$/.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
      if (!filename) throw new ClientError('Nama berkas unduhan tidak valid.', 502);
      saveBlob(await response.blob(), filename);
    } catch (err) { actionFailed(err); }
    finally { setBusy(''); }
  }
  return <section className="attachments" aria-labelledby="attachment-heading"><h3 id="attachment-heading">File pendukung</h3>
    <p>PDF, JPEG, atau PNG; maksimal 10 MiB per file dan 10 file per draf. Server memindai dan memeriksa format sebelum menyimpan lampiran. Hasil pemindaian tidak menjamin file bebas malware.</p>
    <p className="notice">Lampiran disimpan privat dan diunduh terpisah. File tidak disisipkan ke DOCX atau PDF ekspor.</p>
    {error && <div className="banner error" role="alert" tabIndex={-1} ref={errorRef}>{error}{authRequired && <p><a href="/login" target="_blank" rel="noopener">Masuk di tab baru</a>, lalu ulangi unggah, hapus, atau unduh di halaman ini. Pilihan file dan isian lokal tidak dibuang. Sesi diperbarui sebelum unggah atau hapus.</p>}</div>}
    {notice && <p className="success-text" role="status">{notice}</p>}
    {[1, 2, 3].map(slot => <section className="attachment-slot" key={slot} aria-labelledby={`slot-${slot}`}><h4 id={`slot-${slot}`}>Lampiran {slot}</h4>
      {attachments.filter(item => item.slot === slot).length ? <ul className="file-list">{attachments.filter(item => item.slot === slot).map(item => <li key={item.id}><div><strong>{item.name}</strong><span className="muted">{(item.size / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KiB · {item.mime}</span></div><div className="row-actions"><button type="button" className="button-link" disabled={!!busy} onClick={() => void download(item)}>Unduh<span className="sr-only"> {item.name}</span></button><button type="button" className="button-link danger-text" disabled={!!busy} onClick={() => void remove(item)}>Hapus<span className="sr-only"> {item.name}</span></button></div></li>)}</ul> : <p className="muted">Belum ada file untuk lampiran ini.</p>}
      <form onSubmit={event => void upload(event, slot)} className="upload-form"><div className="field"><label htmlFor={`upload-${slot}`}>Pilih file untuk lampiran {slot}</label><input id={`upload-${slot}`} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required disabled={!!busy || attachments.length >= 10} /></div><button className="button-secondary" type="submit" disabled={!!busy || attachments.length >= 10}>{busy === `upload-${slot}` ? 'Mengunggah…' : 'Unggah'}</button></form>
    </section>)}
  </section>;
}
