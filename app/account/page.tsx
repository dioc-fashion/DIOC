import { siteConfig } from '@/lib/config';

export default function Account() {
  return (
    <main className="simple-page">
      <p className="eyebrow">My DIOC</p>
      <h1>Private client care.</h1>
      <div className="auth-card">
        <h2>Shop with a personal touch</h2>
        <p>DIOC uses WhatsApp for orders and client care. No account is required to browse or place an enquiry.</p>
        <a className="primary" href={siteConfig.whatsappLink('Hello DIOC, I would like some assistance with my account or order.')} target="_blank" rel="noreferrer">
          Contact DIOC on WhatsApp
        </a>
      </div>
    </main>
  );
}
