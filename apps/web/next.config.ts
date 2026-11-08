import type { NextConfig } from 'next';
import path from 'node:path';
const config: NextConfig = {
  // Pin one public mode in both server and browser bundles, including when no env file exists.
  env: {
    NEXT_PUBLIC_APP_MODE:
      process.env.NEXT_PUBLIC_APP_MODE === 'connected' ? 'connected' : 'preview',
  },
  logging: false,
  output: 'standalone',
  outputFileTracingRoot: path.resolve(process.cwd(), '../..'),
  transpilePackages: [
    '@edupilot/ui',
    '@edupilot/validators',
    '@edupilot/constants',
    '@edupilot/api-client',
  ],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};
export default config;
