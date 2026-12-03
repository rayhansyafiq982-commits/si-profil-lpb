// Ikon landing page sebagai SVG (dulu memakai font Material Symbols).
// Font ikon ~3 MB sering gagal dimuat di koneksi lambat sehingga yang tampil
// malah tulisan "expand_more", "school", dst. SVG ini ikut di kode, jadi selalu muncul.
// Ukuran mengikuti font-size (1em) dan warna mengikuti `color`, sama seperti font ikon lama.
const PATHS = {
  arrow_back: 'M19 12H5M11 18l-6-6 6-6',
  arrow_forward: 'M5 12h14M13 6l6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  login: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H3',
  account_balance: 'M3 10h18L12 4 3 10Zm2 0v8m4-8v8m6-8v8m4-8v8M3 20h18',
  phishing: 'M15 7v6a5 5 0 0 1-10 0V9l3 3M15 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  expand_more: 'M6 9l6 6 6-6',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14m0 3h.01',
  how_to_reg: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21v-1a6 6 0 0 1 9-5.2M15 18l2 2 4-4',
  info: 'M12 16v-5m0-3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  photo_camera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  school: 'M2 9l10-5 10 5-10 5L2 9Zm4 2v5c2 2 10 2 12 0v-5M22 9v6',
  task_alt: 'M21 12a9 9 0 1 1-4.5-7.8M8 12l3 3 9-9',
  support_agent: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H5a1 1 0 0 1-1-1v-4Zm16 0h-3v5h2a1 1 0 0 0 1-1v-4ZM17 19c0 1.5-2 2.5-5 2.5',
  storefront: 'M4 9.5V20h16V9.5M3 4h18l-1.5 5.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0L3 4Zm7 16v-5h4v5',
  account_balance_wallet: 'M4 7a2 2 0 0 1 2-2h12v4M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Zm12 7h.01',
};

export default function Ms({ name, className = '', style, strokeWidth = 1.9 }) {
  return (
    <svg
      className={`ms ${className}`} viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={style}
    >
      <path d={PATHS[name] || ''} />
    </svg>
  );
}
