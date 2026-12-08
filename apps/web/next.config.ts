import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

// Loads src/i18n/request.ts, the language of each request.
export default createNextIntlPlugin()(nextConfig);
