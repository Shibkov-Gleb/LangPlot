import type { NextConfig } from 'next';
import path from 'node:path';
const config: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  outputFileTracingRoot: path.resolve(__dirname, '../..'),
  poweredByHeader: false,
  devIndicators: false,
  experimental:
    process.env.LANGPLOT_LOW_MEMORY_BUILD === '1'
      ? { cpus: 1, webpackMemoryOptimizations: true }
      : undefined,
  images: { qualities: [75, 90] },
  transpilePackages: ['@langplot/shared'],
  async rewrites() {
    return [
      { source: '/legal', destination: '/legal.html' },
      {
        source: '/api/:path*',
        destination: `${process.env.API_ORIGIN || 'http://127.0.0.1:4000'}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};
export default config;
