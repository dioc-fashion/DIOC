import { ChangeEvent, useEffect, useState } from 'react';
import { Download, ExternalLink, FileUp, GitBranch, Globe, RefreshCw, Send, UploadCloud } from 'lucide-react';
import { api, formatDate } from '../api';
import type { PublishingJob } from '../types';

type Props = { cloud: boolean; onOpenSettings: () => void };
type PublishingData = {
  settings: { websiteRepository: string; storefrontUrl: string; autoPublish: boolean };
  jobs: PublishingJob[];
};

export function Publishing({ cloud, onOpenSettings }: Props) {
  const [data, setData] = useState<PublishingData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [importing, setImporting] = useState(false);

  async function load() {
    setError('');
    try {
      setData(await api<PublishingData>('/api/publishing'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  useEffect(() => { void load(); }, []);

  async function publish(mode: 'prepare' | 'push') {
    setBusy(mode);
    setError('');
    setNotice('');
    try {
      const result = await api<{ job: PublishingJob; exportPath: string }>('/api/publishing', {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      setNotice(result.job.message);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      await load();
    } finally {
      setBusy('');
    }
  }

  async function importExport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setError('');
    setNotice('');
    try {
      const catalog = JSON.parse(await file.text());
      const result = await api<{ imported: number; skipped: number }>('/api/publishing/import', {
        method: 'POST',
        body: JSON.stringify({ catalog }),
      });
      setNotice(`Imported ${result.imported} product(s). Skipped ${result.skipped} duplicate or invalid item(s).`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setImporting(false);
    }
  }

  if (!data && !error) return <div className="loading-panel">Loading publishing desk…</div>;

  const repo = data?.settings.websiteRepository || '';
  const storefrontUrl = data?.settings.storefrontUrl || '';
  const canPublish = cloud || Boolean(repo);

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Storefront</p>
          <h1>Publishing desk</h1>
          <p>{cloud
            ? 'Publish the catalogue to the live storefront. Publishing writes the catalogue snapshot and images directly to Cloudflare; changes usually appear on the website within a minute.'
            : 'Prepare the static catalogue snapshot, or publish it: the snapshot is committed and pushed, then the storefront is built and deployed to Cloudflare Workers automatically.'}</p>
        </div>
        <button className="secondary" type="button" onClick={() => void load()}><RefreshCw size={15} /> Refresh</button>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success" role="status">{notice}</div>}

      <section className="panel publish-panel">
        {cloud ? (
          <div className="publish-repo">
            <div className="stat-icon"><Globe size={18} /></div>
            <div>
              <p className="eyebrow">Live catalogue</p>
              <strong>Cloudflare-hosted storefront</strong>
              <small>{data?.settings.autoPublish ? 'Automatic publishing is on — product changes publish to Cloudflare automatically.' : 'Automatic publishing is off — publish manually from this desk.'}</small>
            </div>
            <button className="secondary" type="button" onClick={onOpenSettings}>Settings</button>
          </div>
        ) : (
          <div className="publish-repo">
            <div className="stat-icon"><GitBranch size={18} /></div>
            <div>
              <p className="eyebrow">Website repository</p>
              <strong>{repo || 'Not configured'}</strong>
              <small>{data?.settings.autoPublish ? 'Automatic publishing is on — product changes commit and push to this checkout.' : 'Automatic publishing is off — publish manually from this desk.'}</small>
            </div>
            <button className="secondary" type="button" onClick={onOpenSettings}>Change in settings</button>
          </div>
        )}
        {storefrontUrl ? (
          <div className="publish-live">
            <Globe size={15} />
            <span>Live website:</span>
            <a href={storefrontUrl} target="_blank" rel="noreferrer">{storefrontUrl} <ExternalLink size={12} /></a>
          </div>
        ) : null}
        <div className="publish-actions">
          <button className="secondary" type="button" disabled={!canPublish || Boolean(busy)} onClick={() => void publish('prepare')}>
            <UploadCloud size={16} /> {busy === 'prepare' ? (cloud ? 'Validating…' : 'Preparing…') : (cloud ? 'Validate catalogue' : 'Prepare snapshot only')}
          </button>
          <button className="primary" type="button" disabled={!canPublish || Boolean(busy)} onClick={() => void publish('push')}>
            <Send size={16} /> {busy === 'push' ? (cloud ? 'Publishing…' : 'Building & deploying… this can take a few minutes') : (cloud ? 'Publish to live storefront' : 'Publish & deploy to Cloudflare')}
          </button>
        </div>
        <p className="field-hint">{cloud
          ? 'Publishing writes the catalogue and images to Cloudflare KV for the Cloudflare-hosted storefront; Cloudflare usually propagates changes to visitors within a minute. This admin never stores GitHub or Cloudflare tokens.'
          : <>The repository must be a clean Git checkout containing <code>admin/publish-local-catalog.mjs</code>. Only generated catalogue files and images are committed. Publishing runs <code>npm run cf:deploy</code> (OpenNext build + Wrangler deploy) in that checkout, so this PC needs an authenticated Wrangler login.</>}</p>
      </section>

      <div className="two-column">
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">Export</p><h2>Portable catalogue</h2></div><Download size={18} /></div>
          <p className="panel-copy">Download a full JSON export (including image data) for backup or transfer to another admin workspace.</p>
          <a className="secondary button-link" href="/api/export" download="dioc-products-export.json"><Download size={15} /> Download export JSON</a>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">Import</p><h2>Bring in a catalogue</h2></div><FileUp size={18} /></div>
          <p className="panel-copy">Import a DIOC catalogue export JSON. Existing product IDs are skipped so nothing is overwritten.</p>
          <label className="secondary button-link upload-button">
            <FileUp size={15} /> {importing ? 'Importing…' : 'Choose export JSON'}
            <input type="file" accept="application/json,.json" disabled={importing} onChange={(event) => void importExport(event)} />
          </label>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">History</p><h2>Publishing jobs</h2></div></div>
        {data?.jobs.length ? (
          <ul className="job-list">
            {data.jobs.map((job) => (
              <li key={job.id}>
                <span className={`badge ${job.status}`}>{job.status}</span>
                <div>
                  <strong>{job.mode === 'push' ? (cloud ? 'Publish to live storefront' : 'Publish to storefront') : (cloud ? 'Validate catalogue' : 'Prepare snapshot')}</strong>
                  <p>{job.message}</p>
                  <small>{formatDate(job.createdAt)}{job.commitHash ? ` · ${job.commitHash.slice(0, 8)}` : ''}{job.cloudflareVersionId ? ` · CF ${job.cloudflareVersionId.slice(0, 8)}` : ''}{job.catalogVersion ? ` · v ${job.catalogVersion.slice(0, 8)}` : ''}</small>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="empty-copy">No publishing jobs yet. Publish the catalogue to see it recorded here.</p>}
      </section>
    </div>
  );
}
