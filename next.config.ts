import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // better-sqlite3 and argon2 are native modules and must not be bundled.
  serverExternalPackages: ['better-sqlite3', 'argon2', '@prisma/adapter-better-sqlite3'],

  // NFR-3.x: baseline security headers. Attachments are served download-only
  // (FR-5.6), which the Content-Disposition header on the attachment route
  // enforces in Unit 2.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ];
  },
};

export default nextConfig;
