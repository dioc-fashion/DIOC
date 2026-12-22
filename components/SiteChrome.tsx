'use client';

import { usePathname } from 'next/navigation';
import { CartDrawer } from '@/components/CartDrawer';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { PageTransition } from '@/components/animation/PageTransition';
import { ScrollProgress } from '@/components/animation/ScrollProgress';
import { siteConfig } from '@/lib/config';

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return children;

  return (
    <>
      <div className="announcement">
        <span>Complimentary delivery on orders of KES 20,000 and above</span>
        <span className="announcement-separator" aria-hidden="true">·</span>
        <span>Kenyan orders only</span>
      </div>
      <Header />
      <ScrollProgress />
      <PageTransition>{children}</PageTransition>
      {pathname === '/' && (
        <a
          className="whatsapp"
          href={siteConfig.whatsappLink('Hello DIOC, I would like some assistance.')}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with DIOC on WhatsApp"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M12.04 2a9.9 9.9 0 0 0-8.48 15.01L2.25 22l5.12-1.34A9.95 9.95 0 1 0 12.04 2Zm0 18.1a8.17 8.17 0 0 1-4.17-1.14l-.3-.18-3.04.8.81-2.96-.2-.31A8.18 8.18 0 1 1 12.04 20.1Zm4.49-6.12c-.25-.13-1.48-.73-1.71-.81-.23-.09-.4-.13-.57.13-.17.25-.65.81-.8.98-.15.17-.3.19-.56.06-.25-.13-1.07-.39-2.04-1.24-.75-.67-1.25-1.5-1.4-1.75-.15-.25-.02-.39.11-.52.11-.11.25-.3.38-.44.12-.15.16-.25.25-.42.08-.17.04-.32-.02-.44-.07-.13-.57-1.36-.78-1.86-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.32-.23.25-.88.86-.88 2.1 0 1.23.9 2.42 1.03 2.59.13.17 1.77 2.7 4.29 3.79.6.26 1.07.42 1.44.54.61.19 1.16.16 1.59.1.49-.07 1.48-.61 1.69-1.19.21-.59.21-1.09.15-1.19-.07-.1-.23-.16-.49-.29Z" />
          </svg>
          <span>Chat with us</span>
        </a>
      )}
      <Footer />
      <CartDrawer />
    </>
  );
}
