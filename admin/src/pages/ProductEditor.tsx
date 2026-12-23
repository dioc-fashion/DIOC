import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import { ImagePlus, Save, Trash2, X } from 'lucide-react';
import { api, formatKes, readFileAsDataUrl } from '../api';
import type { Product, ProductImage, ProductInput } from '../types';

type Props = {
  product: Product | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
};

const EMPTY: ProductInput = {
  name: '',
  description: '',
  sku: '',
  category: '',
  collection: '',
  targetAudience: 'women',
  price: 0,
  previousPrice: null,
  stock: 0,
  sizes: '',
  colours: '',
  tags: '',
  featured: false,
  isNew: true,
  isSale: false,
  status: 'draft',
  images: [],
};

function toInput(product: Product): ProductInput {
  return {
    id: product.id,
    name: product.name,
    description: product.description || '',
    sku: product.sku || '',
    category: product.category || '',
    collection: product.collection || '',
    targetAudience: product.targetAudience || 'unisex',
    price: product.price,
    previousPrice: product.previousPrice,
    stock: product.stock,
    sizes: product.sizes || '',
    colours: product.colours || '',
    tags: product.tags || '',
    featured: Boolean(product.featured),
    isNew: Boolean(product.isNew),
    isSale: Boolean(product.isSale),
    status: product.status || 'draft',
    images: (product.images || []).map((image) => ({
      id: image.id,
      fileName: image.fileName,
      mimeType: image.mimeType,
      size: image.size,
      url: image.url,
    })),
  };
}

export function ProductEditor({ product, onCancel, onSaved }: Props) {
  const [form, setForm] = useState<ProductInput>(() => (product ? toInput(product) : { ...EMPTY, images: [] }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const title = product ? 'Edit product' : 'Add product';
  const canSave = useMemo(() => form.name.trim().length > 0 && form.category.trim().length > 0 && !saving, [form.name, form.category, saving]);

  function update<K extends keyof ProductInput>(key: K, value: ProductInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function addImages(event: ChangeEvent<HTMLInputElement>) {
    setError('');
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    const remaining = 12 - form.images.length;
    if (remaining <= 0) {
      setError('A product can have at most 12 images.');
      return;
    }
    const accepted = files.slice(0, remaining);
    if (files.length > remaining) setError(`Only ${remaining} more image(s) could be added.`);
    const additions: ProductImage[] = [];
    for (const file of accepted) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError(`${file.name} is not a JPEG, PNG or WebP image.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} is larger than 10 MB.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        additions.push({ name: file.name, mimeType: file.type, dataUrl });
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      }
    }
    if (additions.length) update('images', [...form.images, ...additions]);
  }

  function removeImage(index: number) {
    update('images', form.images.filter((_, imageIndex) => imageIndex !== index));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      const payload: ProductInput = {
        ...form,
        price: Number(form.price),
        previousPrice: form.isSale ? Number(form.previousPrice) : null,
        stock: Number(form.stock),
        images: form.images.map((image) => image.id ? { id: image.id, mimeType: image.mimeType } : { name: image.name, mimeType: image.mimeType, dataUrl: image.dataUrl }),
      };
      const result = await api<{ product: Product; publish: { attempted: boolean; ok: boolean; message: string } }>('/api/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const message = result.publish?.attempted
        ? `"${result.product.name}" saved. ${result.publish.message}`
        : `"${result.product.name}" saved.`;
      onSaved(message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1>{title}</h1>
          <p>Published products appear on the storefront after you publish the catalogue.</p>
        </div>
        <button className="secondary" type="button" onClick={onCancel}><X size={15} /> Cancel</button>
      </header>

      {error && <div className="notice error" role="alert">{error}</div>}

      <form className="editor-layout" onSubmit={submit}>
        <div className="page-stack">
          <section className="panel form-panel">
            <div className="panel-heading"><div><p className="eyebrow">Details</p><h2>The piece</h2></div></div>
            <div className="field-grid">
              <label className="field span-2">Product name
                <input required value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. The Aria Linen Dress" />
              </label>
              <label className="field">Category
                <input required value={form.category} onChange={(event) => update('category', event.target.value)} placeholder="Dresses" />
              </label>
              <label className="field">Collection
                <input value={form.collection} onChange={(event) => update('collection', event.target.value)} placeholder="default-women" />
              </label>
              <label className="field">Audience
                <select value={form.targetAudience} onChange={(event) => update('targetAudience', event.target.value)}>
                  <option value="women">Women</option>
                  <option value="men">Men</option>
                  <option value="boys">Boys</option>
                  <option value="girls">Girls</option>
                  <option value="unisex_kids">Unisex kids</option>
                  <option value="unisex">Unisex</option>
                </select>
              </label>
              <label className="field">SKU
                <input value={form.sku} onChange={(event) => update('sku', event.target.value)} placeholder="Auto-generated if blank" />
              </label>
              <label className="field span-2">Description
                <textarea rows={6} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Fabric, fit, styling notes and care…" />
              </label>
            </div>
          </section>

          <section className="panel form-panel">
            <div className="panel-heading"><div><p className="eyebrow">Pricing & stock</p><h2>Commercial details</h2></div></div>
            <div className="field-grid">
              <label className="field">Current price ({form.isSale ? 'sale price' : 'price'})
                <input required type="number" min="0" step="1" value={form.price} onChange={(event) => update('price', Number(event.target.value))} />
              </label>
              <label className="field">Stock quantity
                <input required type="number" min="0" step="1" value={form.stock} onChange={(event) => update('stock', Number(event.target.value))} />
              </label>
              <label className="field check-field"><input type="checkbox" checked={form.isSale} onChange={(event) => { const checked = event.target.checked; update('isSale', checked); if (!checked) update('previousPrice', null); }} /> On sale</label>
              <label className="field check-field"><input type="checkbox" checked={form.featured} onChange={(event) => update('featured', event.target.checked)} /> Featured</label>
              <label className="field check-field"><input type="checkbox" checked={form.isNew} onChange={(event) => update('isNew', event.target.checked)} /> New arrival</label>
              {form.isSale ? (
                <label className="field">Previous price
                  <input required type="number" min="0" step="1" value={form.previousPrice ?? ''} onChange={(event) => update('previousPrice', event.target.value === '' ? null : Number(event.target.value))} />
                </label>
              ) : null}
              <label className="field">Sizes
                <input value={form.sizes} onChange={(event) => update('sizes', event.target.value)} placeholder="XS, S, M, L" />
              </label>
              <label className="field">Colours
                <input value={form.colours} onChange={(event) => update('colours', event.target.value)} placeholder="Ivory, Noir" />
              </label>
              <label className="field">Tags
                <input value={form.tags} onChange={(event) => update('tags', event.target.value)} placeholder="linen, occasion" />
              </label>
            </div>
            {form.isSale && Number(form.previousPrice) > 0 ? (
              <p className="field-hint">Storefront will show {formatKes(Number(form.price))} reduced from {formatKes(Number(form.previousPrice))}.</p>
            ) : null}
          </section>

          <section className="panel form-panel">
            <div className="panel-heading"><div><p className="eyebrow">Photography</p><h2>Product images</h2></div></div>
            <div className="image-grid">
              {form.images.map((image, index) => (
                <div className="image-card" key={image.id || `${image.name}-${index}`}>
                  <img src={image.dataUrl || image.url} alt={image.name || `Product image ${index + 1}`} />
                  <button type="button" className="image-remove" onClick={() => removeImage(index)} aria-label="Remove image"><Trash2 size={14} /></button>
                </div>
              ))}
              {form.images.length < 12 ? (
                <label className="image-upload">
                  <ImagePlus size={22} />
                  <span>Add images</span>
                  <small>JPEG, PNG or WebP · up to 10 MB each</small>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => void addImages(event)} />
                </label>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="page-stack">
          <section className="panel form-panel sticky-panel">
            <div className="panel-heading"><div><p className="eyebrow">Visibility</p><h2>Publication</h2></div></div>
            <label className="field">Status
              <select value={form.status} onChange={(event) => update('status', event.target.value)}>
                <option value="draft">Draft — private</option>
                <option value="published">Published — include in snapshot</option>
                <option value="archived">Archived — hidden</option>
              </select>
            </label>
            <p className="field-hint">Published items are included in the next catalogue publication. Draft and archived items stay private.</p>
            <button className="primary full" type="submit" disabled={!canSave}><Save size={16} /> {saving ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button>
            <button className="secondary full" type="button" onClick={onCancel}>Cancel</button>
          </section>
        </aside>
      </form>
    </div>
  );
}
