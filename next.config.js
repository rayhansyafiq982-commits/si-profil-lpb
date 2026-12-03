/** @type {import('next').NextConfig} */
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://faqqzypzdxsttttxgbst.supabase.co';

// Header keamanan dasar (OWASP Secure Headers). CSP masih mengizinkan 'unsafe-inline'
// karena Next.js menyisipkan skrip inline; untuk CSP berbasis nonce perlu proxy.js
// + rendering dinamis di semua halaman (trade-off: halaman tidak lagi statis).
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' }, // link pribadi /f/[id]/[token] jangan bocor lewat Referer
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      // Foto dokumentasi PICA dimuat lewat signed URL Supabase Storage.
      `img-src 'self' data: blob: ${SUPABASE}`,
      `connect-src 'self' ${SUPABASE} ${SUPABASE.replace('https', 'wss')}`,
      "media-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; '),
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

module.exports = nextConfig;
