export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dioc-storefront.dominicnjoroge079.workers.dev';

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'dominicnjoroge079@gmail.com';

export const siteConfig = {
  name: 'DIOC',
  slogan: 'TIMELESS STYLE. MODERN ELEGANCE.',
  description: 'DIOC is a premium contemporary fashion house in Kenya, offering considered womenswear, menswear and kidswear with personal WhatsApp ordering.',
  phone: '+254753672051',
  phoneDisplay: '+254 753 672 051',
  whatsappNumber: '254753672051',
  supportEmail,
  freeDeliveryThreshold: 20000,
  whatsappLink(message: string) {
    return `https://wa.me/${this.whatsappNumber}?text=${encodeURIComponent(message)}`;
  },
  mailtoLink(subject: string, body: string) {
    return `mailto:${this.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  },
};
