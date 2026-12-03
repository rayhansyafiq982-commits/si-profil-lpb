import { Plus_Jakarta_Sans, Newsreader, Fraunces, JetBrains_Mono } from 'next/font/google';
import './globals.css';

// Font disajikan dari domain situs sendiri (diunduh saat build), bukan dari Google
// saat halaman dibuka, supaya tetap tampil di jaringan lambat atau yang memblokir Google.
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-jakarta', display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--font-newsreader', display: 'swap' });
const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-fraunces', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-mono', display: 'swap' });

export const metadata = {
  title: 'SI-PROFIL — UMKM Binaan LPB',
  description: 'Sistem Informasi Profil UMKM Binaan LPB Pama Bessai Berinta',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport = {
  themeColor: '#0B3B3C',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${newsreader.variable} ${fraunces.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
