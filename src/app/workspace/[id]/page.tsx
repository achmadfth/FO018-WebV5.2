'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Editor from '@/components/Editor';
import Shell from '@/components/Shell';
import { api, ClientError, loadActiveSession, message, type Attachment, type Draft, type Session } from '@/lib/client';

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const [loaded, setLoaded] = useState<{ draft: Draft; attachments: Attachment[]; session: Session }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError('');
      try {
        const session = await loadActiveSession();
        const result = await api<{ draft: Draft; attachments: Attachment[] }>(`/api/drafts/${encodeURIComponent(id)}`);
        if (!cancelled) setLoaded({ ...result, session });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ClientError && err.status === 401) { window.location.replace('/login'); return; }
        setError(message(err));
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [id, attempt]);
  if (loaded) return <Editor key={loaded.draft.id} initial={loaded.draft} initialAttachments={loaded.attachments} initialSession={loaded.session} />;
  return <Shell><main id="main" className="page-width loading-page">{error ? <div className="banner error" role="alert"><h1>Draf belum dapat dibuka</h1><p>{error}</p><div className="row-actions"><button type="button" className="button-secondary" onClick={() => setAttempt(value => value + 1)}>Coba lagi</button><a href="/workspace">Kembali ke daftar draf</a></div></div> : <p role="status">Memuat draf penelitian…</p>}</main></Shell>;
}
