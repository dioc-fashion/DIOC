import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const remotePatterns: NonNullable<NextConfig['images']>['remotePatterns'] = [
  { protocol: 'https', hostname: 'images.unsplash.com' },
];
const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  images: { remotePatterns },
  async redirects() {
    return [
      { source: '/privacy', destination: '/policies/privacy', permanent: true },
    ];
  },
};

initOpenNextCloudflareForDev();

export default nextConfig;
