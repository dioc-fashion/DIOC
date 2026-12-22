import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, formatDate } from '../api';
import type { Activity } from '../types';

export function ActivityPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      setItems(await api<Activity[]>('/api/activity'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Audit trail</p>
          <h1>Activity</h1>
          <p>A local record of catalogue edits, stock changes, publishing and security events.</p>
        </div>
        <button className="secondary" type="button" onClick={() => void load()}><RefreshCw size={15} /> Refresh</button>
      </header>
      {error && <div className="notice error" role="alert">{error}</div>}
      <section className="panel">
        {items.length ? (
          <ul className="activity-list activity-full">
            {items.map((item) => (
              <li key={item.id}>
                <span className="activity-dot" />
                <div>
                  <strong>{item.action}</strong>
                  <small>{formatDate(item.createdAt)} · {item.entityType}{Object.keys(item.details || {}).length ? ` · ${JSON.stringify(item.details)}` : ''}</small>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="empty-copy">No activity recorded yet.</p>}
      </section>
    </div>
  );
}
