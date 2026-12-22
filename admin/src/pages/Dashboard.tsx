import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, FileEdit, PackageCheck, Radio, TriangleAlert } from 'lucide-react';
import { api, formatDate } from '../api';
import type { DashboardData } from '../types';

type Props = {
  onNavigate: (page: 'Products' | 'Add Product' | 'Publishing' | 'Inventory') => void;
};

export function Dashboard({ onNavigate }: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardData>('/api/dashboard').then(setData).catch((reason) => setError(reason.message));
  }, []);

  if (error) return <div className="notice error" role="alert">{error}</div>;
  if (!data) return <div className="loading-panel">Loading overview…</div>;

  const cards = [
    { label: 'Total products', value: data.totalProducts, note: `${data.draftProducts} draft`, icon: Boxes },
    { label: 'Published online', value: data.publishedProducts, note: 'Visible in the storefront snapshot', icon: PackageCheck },
    { label: 'Units in stock', value: data.totalStock, note: `${data.inventoryEvents} stock events`, icon: Radio },
    { label: 'Low stock', value: data.lowStock, note: 'Needs attention', icon: TriangleAlert },
  ];

  return (
    <div className="page-stack">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">DIOC Studio</p>
          <h1>Good to see you.</h1>
          <p className="hero-copy">Manage the collection, update stock and publish a fresh catalogue snapshot to the storefront.</p>
        </div>
        <div className="hero-actions">
          <button className="primary" type="button" onClick={() => onNavigate('Add Product')}>Add a product</button>
          <button className="ghost-light" type="button" onClick={() => onNavigate('Publishing')}>Publishing desk</button>
        </div>
      </section>

      <section className="stat-grid" aria-label="Store overview">
        {cards.map(({ label, value, note, icon: Icon }) => (
          <article className="stat-card" key={label}>
            <div className="stat-icon"><Icon size={18} /></div>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>

      <div className="two-column">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Latest activity</p>
              <h2>What changed</h2>
            </div>
            <FileEdit size={18} />
          </div>
          {data.recentActivity.length ? (
            <ul className="activity-list">
              {data.recentActivity.map((item) => (
                <li key={item.id}>
                  <span className="activity-dot" />
                  <div>
                    <strong>{item.action}</strong>
                    <small>{formatDate(item.createdAt)} · {item.entityType}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-copy">Your catalogue activity will appear here as you work.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Storefront</p>
              <h2>Publishing status</h2>
            </div>
            <ArrowUpRight size={18} />
          </div>
          {data.lastPublishingJob ? (
            <div className="publish-summary">
              <span className={`badge ${data.lastPublishingJob.status}`}>{data.lastPublishingJob.status}</span>
              <p>{data.lastPublishingJob.message}</p>
              <small>{formatDate(data.lastPublishingJob.createdAt)}</small>
              <button className="secondary" type="button" onClick={() => onNavigate('Publishing')}>Open publishing desk</button>
            </div>
          ) : (
            <div className="publish-summary">
              <p className="empty-copy">No catalogue snapshot has been prepared from this workspace yet.</p>
              <button className="secondary" type="button" onClick={() => onNavigate('Publishing')}>Open publishing desk</button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
