'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { computeTotal, validateData, type FieldValue, type FormData } from '@/lib/form';
import { api, ClientError, message, type Draft } from '@/lib/client';

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'invalid' | 'failed' | 'conflict';
export function useDraft(initial: Draft, token: string) {
  const [data, setData] = useState(initial.data);
  const [generation, setGeneration] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState(initial.updatedAt);
  const dataRef = useRef(initial.data);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const revision = useRef(initial.revision);
  const conflict = useRef(false);
  const tokenRef = useRef(token);
  const saving = useRef<Promise<boolean> | null>(null);
  const leaving = useRef(false);
  const paused = useRef(false);
  useEffect(() => { tokenRef.current = token; }, [token]);

  // Export owns the pause until its persisted revision has finished rendering.
  // Only its explicit flush may write while paused; debounce callbacks may not.
  const flush = useCallback((freshToken?: string, whilePaused = false): Promise<boolean> => {
    if (freshToken) tokenRef.current = freshToken;
    if (paused.current && !whilePaused) return Promise.resolve(false);
    if (conflict.current) return Promise.resolve(false);
    if (saving.current) return saving.current;
    const write = async () => {
      while ((!paused.current || whilePaused) && savedVersion.current < version.current) {
        const snapshot = dataRef.current;
        const snapshotVersion = version.current;
        const checked = validateData(snapshot);
        if (!checked.data) {
          setErrors(checked.errors); setStatus('invalid');
          setError('Isian belum dapat disimpan. Perbaiki kesalahan yang ditandai; perubahan tetap ada di halaman ini.');
          return false;
        }
        setStatus('saving'); setError(''); setErrors({});
        try {
          const result = await api<{ draft: Draft }>(`/api/drafts/${initial.id}`, {
            method: 'PUT', body: JSON.stringify({ revision: revision.current, data: checked.data }),
          }, tokenRef.current);
          revision.current = result.draft.revision;
          savedVersion.current = snapshotVersion;
          setSavedAt(result.draft.updatedAt);
          if (version.current === snapshotVersion) {
            dataRef.current = result.draft.data; setData(result.draft.data); setDirty(false);
          }
        } catch (err) {
          if (err instanceof ClientError && err.status === 409) {
            conflict.current = true; setStatus('conflict');
            setError('Draf telah berubah di tempat lain. Penyimpanan dihentikan agar perubahan Anda tidak menimpa versi lain. Salin isian Anda, lalu muat versi server secara eksplisit.');
          } else {
            setStatus(err instanceof ClientError && err.status === 422 ? 'invalid' : 'failed');
            if (err instanceof ClientError) setErrors(err.errors);
            setError(err instanceof ClientError && err.status === 401 ? 'Sesi berakhir. Isian Anda tetap di halaman ini. Masuk lagi di tab baru, lalu pilih Coba simpan lagi.' : message(err));
          }
          return false;
        }
      }
      if (paused.current && !whilePaused && savedVersion.current < version.current) return false;
      setStatus('saved'); setError('');
      return true;
    };
    const pending = write();
    saving.current = pending;
    void pending.finally(() => { if (saving.current === pending) saving.current = null; });
    return pending;
  }, [initial.id]);

  useEffect(() => {
    if (!generation) return;
    const timer = window.setTimeout(() => { void flush(); }, 900);
    return () => window.clearTimeout(timer);
  }, [generation, flush]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (version.current > savedVersion.current && !leaving.current) { event.preventDefault(); event.returnValue = ''; }
    };
    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element).closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download') || anchor.href.startsWith('blob:')) return;
      const destination = new URL(anchor.href, location.href);
      if (destination.pathname === location.pathname && destination.search === location.search && destination.hash) return;
      if (version.current > savedVersion.current) {
        if (!window.confirm('Ada perubahan yang belum tersimpan. Tinggalkan halaman dan buang perubahan lokal?')) event.preventDefault();
        else leaving.current = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', navigate);
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', navigate); };
  }, []);

  function change(key: string, value: FieldValue) {
    const next = { fields: { ...dataRef.current.fields, [key]: value } };
    next.fields.TotalAnggaran = computeTotal(next);
    dataRef.current = next; version.current += 1;
    setData(next); setGeneration(current => current + 1); setDirty(true);
    setErrors(current => { const remaining = { ...current }; delete remaining[key]; return remaining; });
    if (!conflict.current && !saving.current) setStatus('pending');
  }
  function replace(draft: Draft) {
    dataRef.current = draft.data; revision.current = draft.revision;
    version.current += 1; savedVersion.current = version.current;
    conflict.current = false; setData(draft.data); setDirty(false); setStatus('saved'); setError(''); setErrors({}); setSavedAt(draft.updatedAt);
  }
  function beforeLeave() {
    if (version.current > savedVersion.current && !window.confirm('Ada perubahan yang belum tersimpan. Keluar dan buang perubahan lokal?')) return false;
    leaving.current = true;
    return true;
  }
  async function pauseSave() {
    paused.current = true;
    if (saving.current) await saving.current;
    if (!conflict.current && savedVersion.current < version.current) setStatus('pending');
  }
  function resumeSave() {
    paused.current = false;
    // A debounce may have expired during a reload/export. Re-arm it once for
    // retained edits instead of waiting for the user to type another character.
    if (!conflict.current && savedVersion.current < version.current) setGeneration(current => current + 1);
  }
  function markConflict() {
    conflict.current = true; setStatus('conflict');
    setError('Revisi server berbeda. Salin isian lokal bila diperlukan, lalu muat versi server. Penyimpanan dihentikan agar tidak menimpa perubahan lain.');
  }
  return { data, dirty, status, error, errors, savedAt, revision, change, flush, replace, beforeLeave, setErrors, pauseSave, markConflict, resumeSave, setToken: (freshToken: string) => { tokenRef.current = freshToken; }, cancelLeave: () => { leaving.current = false; }, snapshot: () => dataRef.current };
}
