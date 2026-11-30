'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Shell from '@/components/Shell';
import { api, ClientError, formatDate, loadActiveSession, message, type Draft, type Session } from '@/lib/client';

export default function Workspace() {
  const [session, setSession] = useState<Session>();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [title, setTitle] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  async function load() {
    setLoading(true); setError('');
    try {
      const authenticated = await loadActiveSession();
      setSession(authenticated);
      const result = await api<{ drafts: Draft[] }>('/api/drafts');
      setDrafts(result.drafts);
    } catch (err) {
      if (err instanceof ClientError && err.status === 401) { window.location.replace('/login'); return; }
      setError(message(err));
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  async function create(event: FormEvent) {
    event.preventDefault(); if (!session) return;
    setBusy('create'); setError('');
    try {
      const result = await api<{ draft: Draft }>('/api/drafts', { method: 'POST', body: JSON.stringify({ title: title.trim() || undefined }) }, session.csrfToken);
      window.location.assign(`/workspace/${result.draft.id}`);
    } catch (err) { setError(message(err)); setBusy(''); }
  }
  async function remove(draft: Draft) {
    if (!session || !window.confirm(`Hapus draf “${draft.title}” beserta seluruh lampirannya? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(draft.id); setError('');
    try {
      await api(`/api/drafts/${draft.id}`, { method: 'DELETE' }, session.csrfToken);
      setDrafts(current => current.filter(item => item.id !== draft.id));
    } catch (err) { setError(message(err)); }
    finally { setBusy(''); }
  }
  return <Shell session={session} onSessionChange={setSession}><main id="main" className="page-width workspace">
    <div className="page-heading"><div><p className="eyebrow">Ruang kerja</p><h1>Draf penelitian</h1><p>Hanya Anda yang dapat mengakses draf dan lampiran di akun ini.</p></div><span className="document-code">FO-018 / Revisi 0</span></div>
    {error && <div ref={errorRef} tabIndex={-1} className="banner error" role="alert">{error} <button className="button-link" type="button" onClick={() => void load()}>Muat ulang daftar</button>{!session && <> · <a href="/login">Masuk</a></>}</div>}
    <section className="new-draft" aria-labelledby="new-title"><h2 id="new-title">Mulai draf baru</h2><form onSubmit={create}><div className="field"><label htmlFor="draft-title">Nama draf <span className="muted">(opsional)</span></label><input id="draft-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={200} placeholder="Contoh: Usulan penelitian semester genap" disabled={!!busy || !session} /><p className="field-help">Nama ini untuk daftar kerja, bukan kolom judul penelitian pada formulir.</p></div><button className="button" disabled={!!busy || !session} type="submit">{busy === 'create' ? 'Membuat…' : '+ Buat draf'}</button></form></section>
    <section className="draft-list" aria-labelledby="drafts-heading"><h2 id="drafts-heading">Draf tersimpan</h2>
      {loading ? <p role="status">Memuat draf…</p> : drafts.length === 0 ? <div className="empty-state"><h3>Belum ada draf</h3><p>Buat draf pertama Anda melalui formulir di atas.</p></div> : <ul>{drafts.map(draft => <li key={draft.id}><div><a className="draft-title" href={`/workspace/${draft.id}`}>{draft.title}</a><p className="muted">Diperbarui {formatDate(draft.updatedAt)} · Revisi simpan {draft.revision}</p></div><div className="row-actions"><a className="button-secondary" href={`/workspace/${draft.id}`}>Buka<span className="sr-only"> {draft.title}</span></a><button type="button" className="button-link danger-text" disabled={!!busy} onClick={() => void remove(draft)}>{busy === draft.id ? 'Menghapus…' : 'Hapus'}<span className="sr-only"> {draft.title}</span></button></div></li>)}</ul>}
    </section>
    <p className="notice">Draf tidak dikirim ke institusi melalui aplikasi ini. Pastikan isi dan persyaratan pengajuan diperiksa sebelum digunakan.</p>
  </main></Shell>;
}
