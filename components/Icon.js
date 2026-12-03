// Ikon garis sederhana (SVG), menggantikan emoji di navigasi admin.
const PATHS = {
  ringkasan: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z',
  umkm: 'M4 20v-1a5 5 0 0 1 5-5h0a5 5 0 0 1 5 5v1M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8 0a3 3 0 1 0 0-6M17 14a4 4 0 0 1 3 3.9V20',
  wilayah: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  program: 'M9 5h10M9 12h10M9 19h10M4.5 5h.01M4.5 12h.01M4.5 19h.01',
  statistik: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  keluar: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  unduh: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  cetak: 'M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7v-6Z',
  info: 'M12 16v-5m0-3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  aktif: 'M16 11l2 2 4-4M3 20v-1a6 6 0 0 1 6-6h0a6 6 0 0 1 6 6v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  tren: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  koin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm2.8-11.5A2.8 2.8 0 0 0 12 8c-1.6 0-2.8.9-2.8 2s1.2 1.7 2.8 2 2.8.9 2.8 2-1.2 2-2.8 2a2.8 2.8 0 0 1-2.8-1.5M12 6.5V8m0 8v1.5',
  toko: 'M4 9.5V20h16V9.5M3 4h18l-1.5 5.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0L3 4Zm7 16v-5h4v5',
  dompet: 'M4 7a2 2 0 0 1 2-2h12v4M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Zm12 7h.01',
  chevron: 'M9 6l6 6-6 6',
  mata: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  centang: 'M5 12.5l4.5 4.5L19 7.5',
  tambah: 'M12 5v14M5 12h14',
  hapus: 'M5 7h14M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  kembali: 'M15 6l-6 6 6 6',
  salin: 'M9 9h10v10H9V9Zm-4 6V5h10',
  kunci: 'M6 11h12v9H6v-9Zm2 0V8a4 4 0 1 1 8 0v3',
  peringatan: 'M12 9v4m0 3h.01M10.3 4.3 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z',
  simpan: 'M5 4h11l3 3v13H5V4Zm3 0v5h7V4M8 20v-6h8v6',
  tautan: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  pensil: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  telepon: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z',
  ulang: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15m0 5v-5h5',
  catatan: 'M5 5h14v10H9l-4 4V5Z',
  kamera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  silang: 'M6 6l12 12M18 6 6 18',
  daftar: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  kotak: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  bawah: 'M6 9l6 6 6-6',
  layar: 'M3 4h18v12H3V4Zm9 12v4m-4 0h8',
};

export default function Icon({ name, size = 18, strokeWidth = 1.8, style }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}
    >
      <path d={PATHS[name] || ''} />
    </svg>
  );
}
