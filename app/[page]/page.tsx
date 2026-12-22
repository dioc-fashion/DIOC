import type { Metadata } from 'next';
import Link from 'next/link';
import { faqs, sizeGuide } from '@/lib/content';
import { siteConfig } from '@/lib/config';

const pages = ['about', 'faq', 'size-guide'] as const;
type StaticPageSlug = (typeof pages)[number];

type Props = { params: Promise<{ page: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return pages.map((page) => ({ page }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  if (!pages.includes(page as StaticPageSlug)) return {};
  const metadata: Record<StaticPageSlug, Metadata> = {
    about: {
      title: 'About DIOC',
      description: 'Discover the DIOC point of view: considered design, precise tailoring and modern wardrobe pieces made for life in Kenya.',
      alternates: { canonical: '/about' },
    },
    faq: {
      title: 'Frequently asked questions',
      description: 'Answers about ordering, delivery, payment, sizing, returns and shopping with DIOC.',
      alternates: { canonical: '/faq' },
    },
    'size-guide': {
      title: 'Size guide',
      description: 'Body measurements and fit advice for DIOC womenswear, menswear and kidswear.',
      alternates: { canonical: '/size-guide' },
    },
  };
  return metadata[page as StaticPageSlug];
}

function AboutPage() {
  return (
    <main className="simple-page about-page">
      <p className="eyebrow">Our story</p>
      <h1>A modern house of style.</h1>
      <p className="lead">
        DIOC is a contemporary fashion house in Kenya, creating considered womenswear, menswear and
        kidswear for people who value clarity, character and longevity.
      </p>
      <div className="about-grid">
        <section>
          <h2>Considered design</h2>
          <p>
            Every piece begins with a simple question: how will it be worn? We favour clean lines,
            precise tailoring and tactile materials that feel as good as they look, from a working
            morning to a long evening.
          </p>
        </section>
        <section>
          <h2>Made for real life</h2>
          <p>
            Our edits are deliberately focused. Rather than chasing passing trends, we build a
            wardrobe of versatile foundations and distinctive pieces that move easily between
            occasions and seasons.
          </p>
        </section>
        <section>
          <h2>Personal service</h2>
          <p>
            Shopping with DIOC is a conversation. Our client-care team confirms availability, fit,
            delivery and payment personally on WhatsApp, so you always know exactly what to expect.
          </p>
        </section>
        <section>
          <h2>Rooted in Kenya</h2>
          <p>
            We are proud to curate and serve our community from Kenya, with delivery across the
            country and a commitment to thoughtful, unhurried service.
          </p>
        </section>
      </div>
      <ul className="about-values">
        <li><strong>Timeless style.</strong> Pieces chosen to remain relevant well beyond a single season.</li>
        <li><strong>Modern elegance.</strong> Refined silhouettes with an easy, contemporary spirit.</li>
        <li><strong>Quiet confidence.</strong> Clothes that hold a room without saying a word.</li>
      </ul>
      <div className="about-actions">
        <Link className="primary" href="/shop">Explore the collection <span>→</span></Link>
        <Link className="underlink" href="/journal">Read the journal <span>→</span></Link>
        <Link className="underlink" href="/contact">Contact us <span>→</span></Link>
      </div>
    </main>
  );
}

function FaqPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <main className="simple-page faq-page">
      <p className="eyebrow">Client care</p>
      <h1>Frequently asked questions.</h1>
      <p className="lead">Everything you need to know about ordering, delivery, sizing and returns at DIOC.</p>
      <div className="faq-list">
        {faqs.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
      <p className="faq-help">
        Still need help? <Link href="/contact">Send an enquiry</Link> or message our team on{' '}
        <a href={siteConfig.whatsappLink('Hello DIOC, I have a question.')} target="_blank" rel="noreferrer">WhatsApp</a>.
        You can also review our <Link href="/size-guide">size guide</Link> and{' '}
        <Link href="/policies/shipping">shipping</Link>, <Link href="/policies/returns">returns</Link> and{' '}
        <Link href="/policies/payments">payment</Link> policies.
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    </main>
  );
}

function SizeGuidePage() {
  const groups = [
    { key: 'women', title: "Women's size guide" },
    { key: 'men', title: "Men's size guide" },
    { key: 'kids', title: 'Kids size guide' },
  ] as const;

  return (
    <main className="simple-page size-guide-page">
      <p className="eyebrow">DIOC fit</p>
      <h1>Find your size.</h1>
      <p className="lead">
        Use the body measurements below as a guide. If you are between sizes or unsure about a
        particular style, our team is happy to help you choose on WhatsApp.
      </p>
      {groups.map((group) => {
        const guide = sizeGuide[group.key];
        return (
          <section className="size-guide-section" key={group.key}>
            <h2>{group.title}</h2>
            <div className="size-table-wrap">
              <table className="size-table">
                <caption>{group.title} — body measurements</caption>
                <thead>
                  <tr>
                    {guide.columns.map((column) => <th scope="col" key={column}>{column}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {guide.rows.map((row) => (
                    <tr key={row.size}>
                      <th scope="row">{row.size}</th>
                      {row.measurements.map((measurement, index) => (
                        <td key={`${row.size}-${guide.columns[index + 1]}`}>{measurement}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <section className="size-tips">
        <h2>How to measure</h2>
        <ul>
          <li><strong>Bust or chest:</strong> measure around the fullest part, keeping the tape level under your arms and across your back.</li>
          <li><strong>Waist:</strong> measure around your natural waistline, usually the narrowest part of your torso, without pulling the tape tight.</li>
          <li><strong>Hips:</strong> stand with feet together and measure around the fullest part of your hips.</li>
          <li><strong>Height for kids:</strong> measure from the top of the head to the floor without shoes, and choose the closest age range if between sizes.</li>
          <li><strong>Fit notes:</strong> measurements are body measurements, not garment measurements. Some styles are designed with a relaxed fit; check the product description or ask us for garment-specific advice.</li>
        </ul>
      </section>
      <p className="size-help">
        Need a second opinion? <a href={siteConfig.whatsappLink('Hello DIOC, I need help choosing my size.')} target="_blank" rel="noreferrer">Message us on WhatsApp</a>{' '}
        with the piece you are considering and your usual size, and we will guide you. See also our{' '}
        <Link href="/policies/returns">returns &amp; exchanges policy</Link>.
      </p>
    </main>
  );
}

export default async function StaticPage({ params }: Props) {
  const { page } = await params;
  if (!pages.includes(page as StaticPageSlug)) return null;
  switch (page as StaticPageSlug) {
    case 'about':
      return <AboutPage />;
    case 'faq':
      return <FaqPage />;
    case 'size-guide':
      return <SizeGuidePage />;
  }
}
