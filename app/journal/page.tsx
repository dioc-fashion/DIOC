import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { journalPosts } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Journal',
  description: 'Style notes, wardrobe ideas and stories from the DIOC atelier.',
  alternates: { canonical: '/journal' },
};

export default function Journal() {
  return (
    <main className="catalogue">
      <p className="eyebrow">DIOC Journal</p>
      <h1>Notes on a<br /><em>considered life.</em></h1>
      <div className="story-grid">
        {journalPosts.map((post) => (
          <article className="story" key={post.slug}>
            <Link href={`/journal/${post.slug}`} className="story-image" aria-label={post.title}>
              <Image
                src={post.image}
                alt={post.imageAlt}
                width={1100}
                height={825}
                sizes="(max-width: 800px) 90vw, 30vw"
              />
            </Link>
            <p className="eyebrow">{post.category} · {post.readTime}</p>
            <h2><Link href={`/journal/${post.slug}`}>{post.title}</Link></h2>
            <p>{post.excerpt}</p>
            <Link className="underlink" href={`/journal/${post.slug}`}>Read story <span>→</span></Link>
          </article>
        ))}
      </div>
    </main>
  );
}
