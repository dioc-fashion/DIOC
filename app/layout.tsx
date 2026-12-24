import type { Metadata } from 'next';
import './globals.css';
import './premium.css';
import { SiteChrome } from '@/components/SiteChrome';
import { StoreProvider } from '@/components/StoreProvider';
import { siteConfig, siteUrl } from '@/lib/config';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#171715',
};

export const metadata: Metadata = {
  title: { default: `${siteConfig.name} | Timeless Style. Modern Elegance.`, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  metadataBase: new URL(siteUrl),
  applicationName: siteConfig.name,
  keywords: ['DIOC', 'Kenyan fashion', "women's fashion", "men's fashion", 'kidswear', 'Nairobi boutique', 'online fashion Kenya'],
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/favicon.ico',
  },
  manifest: '/site.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: siteConfig.name,
  },
  formatDetection: { telephone: true },
  openGraph: {
    type: 'website',
    locale: 'en_KE',
    siteName: siteConfig.name,
    title: `${siteConfig.name} | Timeless Style. Modern Elegance.`,
    description: siteConfig.description,
    url: siteUrl,
    images: [{ url: '/og-dioc.png', alt: `${siteConfig.name} ? ${siteConfig.slogan}` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${siteConfig.name} | Timeless Style. Modern Elegance.`,
    description: siteConfig.description,
    images: ['/og-dioc.png'],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <StoreProvider>
          <SiteChrome>{children}</SiteChrome>
        </StoreProvider>
      </body>
    </html>
  );
}
