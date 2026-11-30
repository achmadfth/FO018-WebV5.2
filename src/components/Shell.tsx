'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { api, ClientError, message, type Session } from '@/lib/client';

export default function Shell({ children, session, beforeLeave, onLeaveCancelled, onSessionChange }: { children: ReactNode; session?: Session; beforeLeave?: () => boolean; onLeaveCancelled?: () => void; onSessionChange?: (session: Session) => void }) {
  const [error, setError] = useState('');
  const [authRequired, setAuthRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState('');
  async function refreshSession() {
    const renewed = await api<Session>('/api/session');
    onSessionChange?.(renewed);
    setAuthRequired(false);
    return renewed;
  }
  function actionFailed(err: unknown) {
    setAuthRequired(err instanceof ClientError && err.status === 401);
    setError(message(err));
  }
  async function recoverSession() {
    setBusy(true); setError('');
    try { await refreshSession(); }
    catch (err) { actionFailed(err); }
    finally { setBusy(false); }
  }
  async function signOut() {
    if (beforeLeave && !beforeLeave()) return;
    setBusy(true); setError('');
    try {
      const renewed = await refreshSession();
      await api('/api/auth/sign-out', { method: 'POST', body: '{}' }, renewed.csrfToken);
      window.location.assign('/login');
    } catch (err) { onLeaveCancelled?.(); actionFailed(err); setBusy(false); }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setPasswordBusy(true); setPasswordNotice(''); setError('');
    try {
      const renewed = await refreshSession();
      await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: String(values.get('currentPassword') || ''), newPassword: String(values.get('newPassword') || '') }) }, renewed.csrfToken);
      form.reset();
      setPasswordNotice('Kata sandi berhasil diubah. Sesi di perangkat lain telah dicabut.');
      // The auth library may rotate its cookie during a password change.
      // Publish the post-change CSRF token to the editor and its autosave ref.
      await refreshSession();
    } catch (err) { actionFailed(err); }
    finally { setPasswordBusy(false); }
  }
  return <>
    <a className="skip-link" href="#main">Langsung ke isi</a>
    <header className="site-header">
      <a className="brand" href={session ? '/workspace' : '/'} aria-label="FO-018 — halaman awal">
        {/* Original emblem, not a claim of official issuance. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpeg" alt="Lambang pada formulir sumber" width="49" height="49" />
        <span><strong>FO-018</strong><span>Pengajuan penelitian</span></span>
      </a>
      <div className="header-meta"><span>FO-018-PTI.1.2026 · Revisi 0</span><span>Berlaku sejak 24 Februari 2026</span></div>
      {session && <div className="account"><span>{session.user.name}</span><button className="button-plain" type="button" disabled={busy} onClick={signOut}>{busy ? 'Keluar…' : 'Keluar'}</button></div>}
    </header>
    {session && <details className="account-settings"><summary>Keamanan akun · ubah kata sandi</summary><form onSubmit={changePassword}><div className="field"><label htmlFor="current-password">Kata sandi saat ini</label><input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} disabled={passwordBusy} /></div><div className="field"><label htmlFor="new-password">Kata sandi baru</label><input id="new-password" name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={passwordBusy} /><p className="field-help">12–128 karakter. Sesi di perangkat lain akan dicabut.</p></div><button className="button-secondary" type="submit" disabled={passwordBusy}>{passwordBusy ? 'Mengubah…' : 'Ubah kata sandi'}</button></form>{passwordNotice && <p className="success-text" role="status">{passwordNotice}</p>}</details>}
    {error && <div className="banner error" role="alert"><p>{error}</p>{authRequired && <p><a href="/login" target="_blank" rel="noopener">Masuk di tab baru</a> · <button className="button-link" type="button" disabled={busy || passwordBusy} onClick={() => void recoverSession()}>Perbarui sesi tanpa memuat ulang halaman</button>. Setelah sesi diperbarui, ulangi tindakan Anda.</p>}</div>}
    {children}
    <footer className="site-footer">Alat bantu pengisian formulir. Bukan penerbitan atau pengesahan resmi institusi. Tanda tangan dan persetujuan dilakukan di luar aplikasi.</footer>
  </>;
}
