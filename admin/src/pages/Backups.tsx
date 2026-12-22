import { FormEvent, useEffect, useState } from 'react';
import { ArchiveRestore, DatabaseBackup, LockKeyhole, RefreshCw } from 'lucide-react';
import { api, formatBytes, formatDate } from '../api';
import type { Backup } from '../types';

type Props = { onRestored: () => void };

export function Backups({ onRestored }: Props) {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [passphrase, setPassphrase] = useState('');
  const [restoreTarget, setRestoreTarget] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setError('');
    try {
      setBackups(await api<Backup[]>('/api/backups'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  useEffect(() => { void load(); }, []);

  async function createBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('create');
    setError('');
    setNotice('');
    try {
      const result = await api<{ fileName: string }>('/api/backups', {
        method: 'POST',
        body: JSON.stringify({ passphrase }),
      });
      setPassphrase('');
      setNotice(`Encrypted backup created: ${result.fileName}. Keep the passphrase safe — it cannot be recovered.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy('');
    }
  }

  async function restore() {
    if (!restoreTarget) return;
    if (!window.confirm('Restore this backup? Current local products and images will be replaced and you will need to sign in again.')) return;
    setBusy('restore');
    setError('');
    setNotice('');
    try {
      await api(`/api/backups/${encodeURIComponent(restoreTarget)}/restore`, {
        method: 'POST',
        body: JSON.stringify({ passphrase: restorePassphrase }),
      });
      onRestored();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Safety</p>
          <h1>Backups</h1>
          <p>Create encrypted local backups and restore the catalogue to a previous point in time.</p>
        </div>
        <button className="secondary" type="button" onClick={() => void load()}><RefreshCw size={15} /> Refresh</button>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success" role="status">{notice}</div>}

      <div className="two-column">
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">New backup</p><h2>Encrypt a snapshot</h2></div><DatabaseBackup size={18} /></div>
          <form className="stack-form" onSubmit={createBackup}>
            <label className="field">Backup passphrase
              <input required type="password" minLength={8} autoComplete="new-password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} placeholder="At least 8 characters" />
            </label>
            <p className="field-hint">AES-256-GCM encryption. The passphrase is never stored, so you need it to restore.</p>
            <button className="primary" type="submit" disabled={busy === 'create' || passphrase.length < 8}><LockKeyhole size={15} /> {busy === 'create' ? 'Encrypting…' : 'Create encrypted backup'}</button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">Restore</p><h2>Choose a backup</h2></div><ArchiveRestore size={18} /></div>
          {restoreTarget ? (
            <div className="stack-form">
              <p className="panel-copy">Restoring <strong>{restoreTarget}</strong> will replace local data and sign you out.</p>
              <label className="field">Backup passphrase
                <input type="password" value={restorePassphrase} onChange={(event) => setRestorePassphrase(event.target.value)} placeholder="Enter the backup passphrase" />
              </label>
              <div className="button-row">
                <button className="primary" type="button" disabled={busy === 'restore' || !restorePassphrase} onClick={() => void restore()}>{busy === 'restore' ? 'Restoring…' : 'Restore backup'}</button>
                <button className="secondary" type="button" onClick={() => { setRestoreTarget(''); setRestorePassphrase(''); }}>Cancel</button>
              </div>
            </div>
          ) : <p className="empty-copy">Select a backup from the list below to restore it.</p>}
        </section>
      </div>

      <section className="panel table-panel">
        <div className="panel-heading"><div><p className="eyebrow">Local files</p><h2>Saved backups</h2></div></div>
        {backups.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>File</th><th>Created</th><th>Size</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {backups.map((backup) => (
                  <tr key={backup.fileName}>
                    <td><strong>{backup.fileName}</strong></td>
                    <td>{formatDate(backup.createdAt)}</td>
                    <td>{formatBytes(backup.size)}</td>
                    <td><button className="secondary small" type="button" onClick={() => { setRestoreTarget(backup.fileName); setRestorePassphrase(''); setError(''); setNotice(''); }}>Restore</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state"><p>No backups yet. Create your first encrypted backup.</p></div>}
      </section>
    </div>
  );
}
