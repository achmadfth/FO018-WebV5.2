'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Shell from '@/components/Shell';
import { api, message } from '@/lib/client';

export default function LoginForm({ allowSignup }: { allowSignup: boolean }) {
  const [signupSelected, setSignupSelected] = useState(false);
  const register = allowSignup && signupSelected;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') || '').trim();
    const password = String(fields.get('password') || '');
    const name = String(fields.get('name') || '').trim();
    try {
      await api(register ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email', {
        method: 'POST', body: JSON.stringify(register ? { name, email, password } : { email, password }),
        headers: { 'x-fo018-intent': 'authenticate' },
      });
      window.location.assign('/workspace');
    } catch (err) { setError(message(err)); setBusy(false); }
  }
  return <Shell><main id="main" className="auth-layout page-width">
    <section className="auth-intro"><p className="eyebrow">Ruang kerja privat</p><h1>Dokumen penelitian,<br />tersimpan untuk Anda.</h1><p>Masuk untuk melanjutkan draf, mengelola lampiran, dan menyiapkan dokumen pengajuan.</p><p className="muted">Akun hanya untuk alat bantu ini. Tidak mewakili akun atau persetujuan institusi.</p></section>
    <section className="auth-form" aria-labelledby="auth-heading"><h2 id="auth-heading">{register ? 'Buat akun' : 'Masuk'}</h2><p>{register ? 'Gunakan e-mail dan kata sandi milik Anda.' : 'Selamat datang kembali. Lanjutkan pekerjaan Anda.'}</p>
      {error && <div ref={errorRef} tabIndex={-1} className="banner error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        {register && <div className="field"><label htmlFor="name">Nama lengkap</label><input id="name" name="name" autoComplete="name" required maxLength={200} disabled={busy} /></div>}
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy} /></div>
        <div className="field"><label htmlFor="password">Kata sandi</label><input id="password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 12 : undefined} maxLength={128} disabled={busy} />{register && <p className="field-help">Gunakan 12–128 karakter. Jangan gunakan ulang kata sandi akun lain.</p>}</div>
        <button className="button full" type="submit" disabled={busy}>{busy ? 'Memproses…' : register ? 'Buat akun' : 'Masuk'}</button>
      </form>
      {allowSignup ? (
        <p className="auth-switch">{register ? 'Sudah memiliki akun?' : 'Belum memiliki akun?'} <button type="button" className="button-link" disabled={busy} onClick={() => { setSignupSelected(!register); setError(''); }}>{register ? 'Masuk' : 'Buat akun'}</button></p>
      ) : (
        <p className="auth-switch">Belum memiliki akun? Hubungi pengelola FO-018 untuk meminta akun.</p>
      )}
    </section>
  </main></Shell>;
}
