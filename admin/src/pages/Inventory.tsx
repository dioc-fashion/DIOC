import { useEffect, useState } from 'react';
import { Minus, Plus, RefreshCw } from 'lucide-react';
import { api, formatDate } from '../api';
import type { InventoryRecord, Product } from '../types';

type Props = { refreshKey: number };
type AdjustResponse = { product: Product; publish?: { attempted: boolean; ok: boolean; message: string } };

export function Inventory({ refreshKey }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [log, setLog] = useState<InventoryRecord[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');
  const [adjustments, setAdjustments] = useState<Record<string, { delta: string; reason: string }>>({});

  async function load() {
    setError('');
    try {
      const [nextProducts, nextLog] = await Promise.all([
        api<Product[]>('/api/products'),
        api<InventoryRecord[]>('/api/inventory'),
      ]);
      setProducts(nextProducts.filter((product) => product.status !== 'archived'));
      setLog(nextLog);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  useEffect(() => { void load(); }, [refreshKey]);

  async function adjust(product: Product) {
    const entry = adjustments[product.id] || { delta: '', reason: '' };
    const delta = Number(entry.delta);
    if (!Number.isInteger(delta) || delta === 0) {
      setError('Enter a non-zero whole-number stock change.');
      return;
    }
    if (!entry.reason.trim()) {
      setError('Add a reason for the stock adjustment.');
      return;
    }
    setBusyId(product.id);
    setError('');
    setNotice('');
    try {
      const result = await api<AdjustResponse>(`/api/products/${product.id}/stock`, {
        method: 'POST',
        body: JSON.stringify({ delta, reason: entry.reason.trim() }),
      });
      setAdjustments((current) => ({ ...current, [product.id]: { delta: '', reason: '' } }));
      await load();
      setNotice(result.publish?.attempted ? result.publish.message : `${product.name}: stock updated to ${result.product.stock}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyId('');
    }
  }

  function updateAdjustment(id: string, key: 'delta' | 'reason', value: string) {
    setAdjustments((current) => ({
      ...current,
      [id]: { ...(current[id] || { delta: '', reason: '' }), [key]: value },
    }));
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Stock control</p>
          <h1>Inventory</h1>
          <p>Adjust quantities and keep a local record of every stock movement.</p>
        </div>
        <button className="secondary" type="button" onClick={() => void load()}><RefreshCw size={15} /> Refresh</button>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success" role="status">{notice}</div>}

      <section className="panel table-panel">
        <div className="panel-heading"><div><p className="eyebrow">Current stock</p><h2>Adjust a piece</h2></div></div>
        {products.length ? (
          <div className="inventory-list">
            {products.map((product) => {
              const entry = adjustments[product.id] || { delta: '', reason: '' };
              return (
                <div className="inventory-row" key={product.id}>
                  <div className="product-cell">
                    <div className="product-thumb">
                      {product.images[0]?.url ? <img src={product.images[0].url} alt="" /> : <span>DIOC</span>}
                    </div>
                    <div>
                      <strong>{product.name}</strong>
                      <small>{product.sku} · {product.category}</small>
                    </div>
                  </div>
                  <div className="stock-now"><small>On hand</small><strong className={product.stock <= 3 ? 'stock-low' : ''}>{product.stock}</strong></div>
                  <div className="adjust-controls">
                    <button type="button" className="icon-button" onClick={() => updateAdjustment(product.id, 'delta', String((Number(entry.delta) || 0) - 1))} aria-label="Decrease"><Minus size={14} /></button>
                    <input type="number" step="1" value={entry.delta} onChange={(event) => updateAdjustment(product.id, 'delta', event.target.value)} placeholder="±" aria-label={`Stock change for ${product.name}`} />
                    <button type="button" className="icon-button" onClick={() => updateAdjustment(product.id, 'delta', String((Number(entry.delta) || 0) + 1))} aria-label="Increase"><Plus size={14} /></button>
                    <input className="reason-input" value={entry.reason} onChange={(event) => updateAdjustment(product.id, 'reason', event.target.value)} placeholder="Reason (e.g. delivery received)" aria-label={`Reason for ${product.name}`} />
                    <button className="primary small" type="button" disabled={busyId === product.id} onClick={() => void adjust(product)}>{busyId === product.id ? 'Saving…' : 'Apply'}</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : <p className="empty-copy">No active products yet.</p>}
      </section>

      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">History</p><h2>Stock movements</h2></div></div>
        {log.length ? (
          <ul className="activity-list">
            {log.slice(0, 50).map((item) => (
              <li key={item.id}>
                <span className={`activity-dot ${item.change > 0 ? 'positive' : 'negative'}`} />
                <div>
                  <strong>{item.productName} <em className={item.change > 0 ? 'positive' : 'negative'}>{item.change > 0 ? '+' : ''}{item.change}</em></strong>
                  <small>{item.reason} · now {item.stockAfter} · {formatDate(item.createdAt)}</small>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="empty-copy">Stock adjustments will be recorded here.</p>}
      </section>
    </div>
  );
}
