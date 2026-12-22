import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { journalPosts } from '@/lib/content';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return journalPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = journalPosts.find((entry) => entry.slug === slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/journal/${post.slug}` },
    openGraph: {
      type: 'article',
      title: `${post.title} | DIOC Journal`,
      description: post.excerpt,
      url: `/journal/${post.slug}`,
      images: [post.image],
    },
  };
}

export default async function JournalArticle({ params }: Props) {
  const { slug } = await params;
  const post = journalPosts.find((entry) => entry.slug === slug);
  if (!post) notFound();
  const related = journalPosts.filter((entry) => entry.slug !== post.slug).slice(0, 2);

  return (
    <main className="journal-article">
      <Link href="/journal" className="underlink journal-back">← Back to the journal</Link>
      <header className="journal-article-head">
        <p className="eyebrow">{post.category} · {post.date} · {post.readTime}</p>
        <h1>{post.title}</h1>
        <p className="journal-article-excerpt">{post.excerpt}</p>
      </header>
      <div className="journal-article-hero">
        <Image src={post.image} alt={post.imageAlt} fill priority sizes="(max-width: 900px) 100vw, 1100px" />
      </div>
      <div className="journal-article-body">
        {post.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <div className="journal-article-cta">
        <p>Discover pieces made with the same considered approach.</p>
        <Link href="/shop" className="primary">Explore the collection <span>→</span></Link>
      </div>
      {related.length > 0 ? (
        <section className="journal-related" aria-label="More from the journal">
          <h2>More from the journal</h2>
          <div className="journal-related-grid">
            {related.map((entry) => (
              <article key={entry.slug}>
                <p className="eyebrow">{entry.category}</p>
                <h3><Link href={`/journal/${entry.slug}`}>{entry.title}</Link></h3>
                <p>{entry.excerpt}</p>
                <Link href={`/journal/${entry.slug}`} className="underlink">Read story <span>→</span></Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
