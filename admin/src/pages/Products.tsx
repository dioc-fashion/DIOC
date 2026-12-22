import { useEffect, useMemo, useState } from 'react';
import { Archive, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { api, formatKes } from '../api';
import type { Product } from '../types';

type Props = {
  refreshKey: number;
  onAdd: () => void;
  onEdit: (product: Product) => void;
};

type DeleteResponse = { publish?: { attempted: boolean; ok: boolean; message: string } };

export function Products({ refreshKey, onAdd, onEdit }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setProducts(await api<Product[]>('/api/products'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [refreshKey]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products.filter((product) => {
      if (status !== 'all' && product.status !== status) return false;
      if (!needle) return true;
      return [product.name, product.sku, product.category, product.collection, product.targetAudience]
        .some((value) => String(value || '').toLowerCase().includes(needle));
    });
  }, [products, query, status]);

  async function archive(product: Product) {
    if (!window.confirm(`Archive "${product.name}"? It will be removed from the next published snapshot.`)) return;
    setError('');
    setNotice('');
    try {
      const result = await api<DeleteResponse>(`/api/products/${product.id}`, { method: 'DELETE' });
      await load();
      setNotice(result.publish?.attempted ? result.publish.message : `"${product.name}" archived.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function remove(product: Product) {
    if (!window.confirm(`Permanently delete "${product.name}" and its images? This cannot be undone.`)) return;
    setError('');
    setNotice('');
    try {
      const result = await api<DeleteResponse>(`/api/products/${product.id}?permanent=1`, { method: 'DELETE' });
      await load();
      setNotice(result.publish?.attempted ? result.publish.message : `"${product.name}" deleted.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1>Products</h1>
          <p>Create, edit and publish the pieces that appear on the DIOC storefront.</p>
        </div>
        <button className="primary" type="button" onClick={onAdd}><Plus size={16} /> Add product</button>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success" role="status">{notice}</div>}

      <section className="panel table-panel">
        <div className="table-tools">
          <label className="search-field">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, SKU, category…" aria-label="Search products" />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          <span className="result-count">{filtered.length} of {products.length}</span>
        </div>

        {loading ? (
          <div className="loading-panel">Loading products…</div>
        ) : filtered.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Piece</th>
                  <th>Status</th>
                  <th>Audience</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="product-cell">
                        <div className="product-thumb">
                          {product.images[0]?.url ? <img src={product.images[0].url} alt="" /> : <span>DIOC</span>}
                        </div>
                        <div>
                          <strong>{product.name}</strong>
                          <small>{product.sku} · {product.category}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge ${product.status}`}>{product.status}</span></td>
                    <td>{product.targetAudience.replace('_', ' ')}</td>
                    <td>
                      <div className="price-cell">
                        <strong>{formatKes(product.price)}</strong>
                        {product.isSale && product.previousPrice ? <small>{formatKes(product.previousPrice)}</small> : null}
                      </div>
                    </td>
                    <td><span className={product.stock <= 3 ? 'stock-low' : ''}>{product.stock}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-button" type="button" onClick={() => onEdit(product)} aria-label={`Edit ${product.name}`} title="Edit"><Edit3 size={15} /></button>
                        {product.status === 'archived' ? (
                          <button className="icon-button danger" type="button" onClick={() => void remove(product)} aria-label={`Delete ${product.name}`} title="Delete permanently"><Trash2 size={15} /></button>
                        ) : (
                          <button className="icon-button" type="button" onClick={() => void archive(product)} aria-label={`Archive ${product.name}`} title="Archive"><Archive size={15} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <p>{products.length ? 'No products match these filters.' : 'Your catalogue is empty. Add the first DIOC piece to begin.'}</p>
            {!products.length && <button className="secondary" type="button" onClick={onAdd}><Plus size={15} /> Add product</button>}
          </div>
        )}
      </section>
    </div>
  );
}
