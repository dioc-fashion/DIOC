import { FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../api';
import type { Settings } from '../types';

export function SettingsPage({ cloud }: { cloud: boolean }) {
  const [form, setForm] = useState<Settings | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Settings>('/api/settings').then(setForm).catch((reason) => setError(reason.message));
  }, []);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await api<Settings>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(saved);
      setNotice('Settings saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  }

  if (!form) return error ? <div className="notice error" role="alert">{error}</div> : <div className="loading-panel">Loading settings…</div>;

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Settings</h1>
          <p>{cloud ? 'Store details, security preferences and live storefront publishing.' : 'Store details, security preferences and the website repository used for publishing.'}</p>
        </div>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success" role="status">{notice}</div>}

      <form className="page-stack" onSubmit={submit}>
        <section className="panel form-panel">
          <div className="panel-heading"><div><p className="eyebrow">Identity</p><h2>Store details</h2></div></div>
          <div className="field-grid">
            <label className="field">Store name
              <input required value={form.storeName} onChange={(event) => update('storeName', event.target.value)} />
            </label>
            <label className="field">Currency
              <input value={form.currency} onChange={(event) => update('currency', event.target.value)} placeholder="KES" />
            </label>
            <label className="field">Store phone
              <input value={form.storePhone} onChange={(event) => update('storePhone', event.target.value)} />
            </label>
            <label className="field">Store email
              <input type="email" value={form.storeEmail} onChange={(event) => update('storeEmail', event.target.value)} />
            </label>
            <label className="field">Low-stock threshold
              <input type="number" min="0" max="10000" step="1" value={form.lowStockThreshold} onChange={(event) => update('lowStockThreshold', Number(event.target.value))} />
            </label>
            <label className="field">Auto-lock after (minutes)
              <input type="number" min="1" max="1440" step="1" value={form.lockTimeoutMinutes} onChange={(event) => update('lockTimeoutMinutes', Number(event.target.value))} />
            </label>
          </div>
        </section>

        <section className="panel form-panel">
          <div className="panel-heading"><div><p className="eyebrow">Storefront</p><h2>Website publishing</h2></div></div>
          <div className="field-grid">
            {!cloud && (
              <label className="field span-2">Website repository path
                <input value={form.websiteRepository} onChange={(event) => update('websiteRepository', event.target.value)} placeholder="C:\path\to\dioc-website-checkout" />
              </label>
            )}
            <label className="field span-2">Public storefront URL
              <input value={form.storefrontUrl} onChange={(event) => update('storefrontUrl', event.target.value)} placeholder="https://dioc-storefront.dominicnjoroge079.workers.dev" />
            </label>
            <label className="field check-field span-2">
              <input type="checkbox" checked={form.autoPublish} onChange={(event) => update('autoPublish', event.target.checked)} />
              {cloud ? 'Automatically publish to the live storefront after product, stock or archive changes' : 'Automatically publish and deploy after product, stock or archive changes (takes a few minutes per change)'}
            </label>
          </div>
          <p className="field-hint">{cloud
            ? 'Publishing writes the catalogue snapshot and images directly to Cloudflare KV for the live storefront; changes usually appear within a minute. This admin never stores Cloudflare or GitHub tokens.'
            : <>The checkout must have a clean working tree, an <code>origin</code> remote and <code>admin/publish-local-catalog.mjs</code>. Publishing pushes the snapshot to Git and runs <code>npm run cf:deploy</code> there, deploying the live storefront to Cloudflare Workers. Git and Wrangler credentials stay in your system configuration — this app never stores Cloudflare or GitHub tokens.</>}</p>
        </section>

        <div><button className="primary" type="submit" disabled={saving}><Save size={16} /> {saving ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </div>
  );
}
