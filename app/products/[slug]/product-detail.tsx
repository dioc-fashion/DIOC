'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import type { Product } from '@/lib/catalog';
import { effectivePrice, formatKes } from '@/lib/catalog';
import { useCart } from '@/components/StoreProvider';
import { siteConfig } from '@/lib/config';

export function ProductDetail({ product }: { product: Product }) {
  const sizes = product.sizes.length ? product.sizes : ['One size'];
  const colors = product.colors.length ? product.colors : ['Default'];
  const [size, setSize] = useState(sizes[0]);
  const [color, setColor] = useState(colors[0]);
  const [qty, setQty] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const { add, wishlist, toggleWishlist } = useCart();
  const saved = wishlist.includes(product.id);
  const soldOut = product.stock <= 0 || product.available === false;
  const maxQty = soldOut ? 1 : Math.max(1, Math.floor(product.stock));
  const visibleImages = product.images.filter((src) => Boolean(src) && !failedImages[src]);
  const ask = () => window.open(
    siteConfig.whatsappLink(`Hello DIOC,\n\nI have an enquiry about: ${product.name}\nSize: ${size}\nColour: ${color}\n\nPlease let me know about availability.`),
    '_blank',
    'noopener,noreferrer',
  );

  return (
    <section className="product-detail">
      <div className="gallery" aria-label={`${product.name} product images`}>
        {visibleImages.length ? visibleImages.map((src, index) => (
          <button
            className={`gallery-slide${zoomed ? ' is-zoomed' : ''}`}
            type="button"
            aria-label={zoomed ? 'Reset product image zoom' : 'Zoom product image'}
            aria-pressed={zoomed}
            onClick={() => setZoomed((current) => !current)}
            key={src}
          >
            <Image
              src={src}
              alt={`${product.name}, view ${index + 1}`}
              fill
              priority={index === 0}
              sizes="(max-width: 800px) 100vw, 58vw"
              style={{ objectPosition: product.imagePositions?.[index] ?? '50% 50%' }}
              onError={() => setFailedImages((current) => ({ ...current, [src]: true }))}
            />
          </button>
        )) : (
          <div
            className="gallery-slide"
            style={{
              display: 'grid',
              placeItems: 'center',
              cursor: 'default',
              color: 'var(--muted)',
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            Image unavailable
          </div>
        )}
      </div>
      <div className="details">
        <p className="eyebrow">{product.category}</p>
        <h1>{product.name}</h1>
        <p className="detail-price">
          {formatKes(effectivePrice(product))}
          {product.sale && product.salePrice ? <del className="price-original">{formatKes(product.price)}</del> : null}
        </p>
        <p className="detail-copy">
          {product.description || 'A considered DIOC piece, finished with care. Message us on WhatsApp for fabric, fit and styling details.'}
        </p>
        <p className="stock">
          {soldOut
            ? 'Currently unavailable'
            : product.stock <= 3
              ? `Only ${product.stock} left in stock`
              : `${product.stock} units available`}
        </p>
        <fieldset>
          <legend>Select colour</legend>
          <div className="choice-row">
            {colors.map((option) => (
              <button type="button" className={color === option ? 'selected' : ''} onClick={() => setColor(option)} key={option}>{option}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Select size</legend>
          <div className="choice-row">
            {sizes.map((option) => (
              <button type="button" className={size === option ? 'selected' : ''} onClick={() => setSize(option)} key={option}>{option}</button>
            ))}
          </div>
        </fieldset>
        <div className="add-row">
          <div className="quantity" aria-label="Quantity">
            <button
              type="button"
              onClick={() => setQty((current) => Math.max(1, current - 1))}
              disabled={qty <= 1 || soldOut}
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span aria-live="polite">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((current) => Math.min(maxQty, current + 1))}
              disabled={qty >= maxQty || soldOut}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <button
            className="primary"
            onClick={() => add(product, size, color, Math.min(qty, maxQty))}
            disabled={soldOut}
          >
            {soldOut ? 'Sold out' : 'Add to bag'} {!soldOut ? <span>→</span> : null}
          </button>
        </div>
        <button className="secondary" onClick={ask}>WhatsApp enquiry</button>
        <button
          className={`wishlist-button${saved ? ' is-saved' : ''}`}
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={saved}
        >
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved to wishlist' : 'Save to wishlist'}
        </button>
        <details>
          <summary>Size guide</summary>
          <p>
            Our sizes follow standard body measurements. View the full <Link href="/size-guide">size guide</Link>,
            or message us on WhatsApp if you would like help choosing between sizes.
          </p>
        </details>
        <details>
          <summary>Delivery &amp; returns</summary>
          <p>
            We deliver across Kenya. Complimentary delivery applies to orders of KES 20,000 and above;
            other delivery fees are confirmed on WhatsApp before payment. Unworn items with their
            original tags can be returned or exchanged within 7 days — see our{' '}
            <Link href="/policies/shipping">shipping</Link> and <Link href="/policies/returns">returns</Link> policies.
          </p>
        </details>
        <details>
          <summary>Payment</summary>
          <p>
            Orders are confirmed personally on WhatsApp before payment. We never collect card details
            on this website. See our <Link href="/policies/payments">payment information</Link> for details.
          </p>
        </details>
      </div>
    </section>
  );
}
