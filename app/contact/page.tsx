import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm } from '@/components/ContactForm';
import { siteConfig } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Reach the DIOC client-care team on WhatsApp, by phone or by email for order, sizing and product assistance.',
  alternates: { canonical: '/contact' },
};

export default function Contact() {
  return (
    <main className="simple-page contact-page">
      <p className="eyebrow">Client care</p>
      <h1>How can we help?</h1>
      <p className="lead">
        For product, sizing and order questions, our WhatsApp team is the quickest way to reach us.
        You can also send an enquiry using the form below and we will get back to you.
      </p>

      <div className="contact-cards">
        <a
          className="contact-card"
          href={siteConfig.whatsappLink('Hello DIOC, I need assistance with an enquiry.')}
          target="_blank"
          rel="noreferrer"
        >
          <span className="eyebrow">WhatsApp</span>
          <strong>Chat with DIOC</strong>
          <p>Order assistance, sizing, availability and delivery questions.</p>
          <span className="underlink">Open WhatsApp <span>→</span></span>
        </a>
        <a className="contact-card" href={`tel:${siteConfig.phone}`}>
          <span className="eyebrow">Phone</span>
          <strong>{siteConfig.phoneDisplay}</strong>
          <p>Call to order or speak directly with our client-care team.</p>
          <span className="underlink">Call now <span>→</span></span>
        </a>
        {siteConfig.supportEmail ? (
          <a className="contact-card" href={`mailto:${siteConfig.supportEmail}`}>
            <span className="eyebrow">Email</span>
            <strong>{siteConfig.supportEmail}</strong>
            <p>Send us a message and we will reply as soon as we can.</p>
            <span className="underlink">Email DIOC <span>→</span></span>
          </a>
        ) : null}
      </div>

      <section className="contact-form-section" aria-labelledby="enquiry-heading">
        <h2 id="enquiry-heading">Send an enquiry</h2>
        <p>
          Complete the form and choose WhatsApp{siteConfig.supportEmail ? ' or email' : ''}. Our team will confirm
          availability, delivery and payment details personally before any order is accepted.
        </p>
        <ContactForm />
      </section>

      <p className="contact-help">
        Looking for something specific? Read our <Link href="/faq">FAQs</Link>,{' '}
        <Link href="/size-guide">size guide</Link>, <Link href="/policies/shipping">shipping</Link>,{' '}
        <Link href="/policies/returns">returns</Link> and <Link href="/policies/payments">payment</Link> information.
      </p>
    </main>
  );
}
