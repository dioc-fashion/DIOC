'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { motion } from 'motion/react';
import type { Product } from '@/lib/catalog';
import { effectivePrice, formatKes } from '@/lib/catalog';
import { useCart } from './StoreProvider';
import { staggerItem } from '@/components/animation/variants';

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { wishlist, toggleWishlist } = useCart();
  const saved = wishlist.includes(product.id);
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);
  const primarySrc = product.images[0];
  const secondarySrc = product.images[1];
  const soldOut = product.stock <= 0 || product.available === false;
  const badge = soldOut ? 'Sold out' : product.sale && product.salePrice ? 'Sale' : product.new ? 'New' : null;

  return (
    <motion.article className="product-card" variants={staggerItem}>
      <Link href={`/products/${product.slug}`} className="product-photo">
        {primarySrc && !primaryFailed ? (
          <Image
            src={primarySrc}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 800px) 48vw, (max-width: 1200px) 25vw, 22vw"
            style={{ objectPosition: product.imagePositions?.[0] ?? '50% 50%' }}
            onError={() => setPrimaryFailed(true)}
          />
        ) : (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              padding: 16,
              textAlign: 'center',
              color: 'var(--muted)',
              fontFamily: 'var(--mono)',
              fontSize: 10,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            {product.name}
          </span>
        )}
        {secondarySrc && !secondaryFailed && !primaryFailed && (
          <Image
            src={secondarySrc}
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 800px) 48vw, (max-width: 1200px) 25vw, 22vw"
            className="product-photo-secondary"
            style={{ objectPosition: product.imagePositions?.[1] ?? '50% 50%' }}
            onError={() => setSecondaryFailed(true)}
          />
        )}
        {badge && <span className="pill">{badge}</span>}
      </Link>
      <div className="product-info">
        <div>
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
          <p>{product.category}</p>
        </div>
        <motion.button
          type="button"
          className={`product-wishlist${saved ? ' is-saved' : ''}`}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name}`}
          aria-pressed={saved}
          onClick={() => toggleWishlist(product.id)}
          whileTap={{ scale: 0.88 }}
        >
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
        </motion.button>
      </div>
      <strong className="price">
        {formatKes(effectivePrice(product))}
        {product.sale && product.salePrice ? <del className="price-original">{formatKes(product.price)}</del> : null}
      </strong>
    </motion.article>
  );
}
