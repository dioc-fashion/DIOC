import Link from 'next/link';
import { policies, type Policy } from '@/lib/content';
import { siteConfig } from '@/lib/config';

export function PolicyArticle({ policy, showOtherPolicies = true }: { policy: Policy; showOtherPolicies?: boolean }) {
  const otherPolicies = Object.values(policies).filter((entry) => entry.slug !== policy.slug);

  return (
    <article>
      <header className="policy-head">
        <p className="eyebrow">{policy.eyebrow}</p>
        <h1>{policy.title}</h1>
        <p className="policy-summary">{policy.summary}</p>
        <p className="policy-meta">Last updated: {policy.updated}</p>
      </header>
      <div className="policy-body">
        {policy.sections.map((section) => (
          <section className="policy-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets ? (
              <ul>
                {section.bullets.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : null}
          </section>
        ))}
        <div className="policy-cta">
          <p>Still have a question? Our client-care team is happy to help.</p>
          <div className="policy-actions">
            <a
              className="primary"
              href={siteConfig.whatsappLink(`Hello DIOC, I have a question about your ${policy.title.toLowerCase()} policy.`)}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp DIOC <span>→</span>
            </a>
            <Link className="underlink" href="/contact">Contact us <span>→</span></Link>
          </div>
        </div>
        {showOtherPolicies && otherPolicies.length > 0 ? (
          <nav className="policy-links" aria-label="Other policies">
            <h2>Other policies</h2>
            <ul>
              {otherPolicies.map((entry) => (
                <li key={entry.slug}>
                  <Link href={`/policies/${entry.slug}`}>{entry.title} <span aria-hidden="true">→</span></Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </article>
  );
}
