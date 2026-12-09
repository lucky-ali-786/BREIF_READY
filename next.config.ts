import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: [
    '**.run.app',
    '**.googleusercontent.com',
    '**.google.com',
    '**.vercel.app',
    'localhost',
    '127.0.0.1',
  ],
  serverExternalPackages: ['imapflow', 'mailparser', 'nodemailer'],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
