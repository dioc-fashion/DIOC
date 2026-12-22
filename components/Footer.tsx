import Link from 'next/link';
import { siteConfig } from '@/lib/config';

export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <Link href="/" className="wordmark" aria-label="DIOC home"><span>D</span><span>I</span><span>O</span><span>C</span></Link>
        <p className="footer-tagline">{siteConfig.slogan}</p>
      </div>
      <div>
        <h3>Explore</h3>
        <Link href="/new-arrivals">New arrivals</Link>
        <Link href="/women">Women</Link>
        <Link href="/men">Men</Link>
        <Link href="/kids">Kids</Link>
        <Link href="/collections">Collections</Link>
        <Link href="/journal">Journal</Link>
        <Link href="/about">About DIOC</Link>
        <Link href="/faq">FAQ</Link>
        <Link href="/size-guide">Size guide</Link>
      </div>
      <div>
        <h3>Client care</h3>
        <Link href="/contact">Contact</Link>
        <Link href="/account">My DIOC</Link>
        <Link href="/policies/shipping">Shipping &amp; delivery</Link>
        <Link href="/policies/returns">Returns &amp; exchanges</Link>
        <Link href="/policies/payments">Payment information</Link>
        <Link href="/policies/terms">Terms &amp; conditions</Link>
        <Link href="/policies/privacy">Privacy policy</Link>
        <a href={`tel:${siteConfig.phone}`}>Call to order</a>
      </div>
      <div>
        <h3>Order assistance</h3>
        <p>Speak with our team about availability, sizing and delivery.</p>
        <a href={siteConfig.whatsappLink('Hello DIOC, I would like some assistance.')} target="_blank" rel="noreferrer">
          WhatsApp DIOC →
        </a>
        <Link href="/contact">Send an enquiry</Link>
        {siteConfig.supportEmail ? (
          <a href={`mailto:${siteConfig.supportEmail}`}>Email DIOC</a>
        ) : null}
      </div>
      <small>© {new Date().getFullYear()} DIOC. {siteConfig.slogan}</small>
    </footer>
  );
}
