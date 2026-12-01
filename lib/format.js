// Format angka untuk tampilan laporan (Bahasa Indonesia).
export const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function angka(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

const f = (x, d) => x.toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: 0 });

// Rupiah ringkas untuk kartu angka: Rp 19,98 miliar, Rp 7,9 juta, Rp 12 ribu
export function rupiahRingkas(n) {
  const v = Number(n || 0);
  const abs = Math.abs(v);
  if (abs >= 1e12) return `Rp ${f(v / 1e12, 2)} triliun`;
  if (abs >= 1e9) return `Rp ${f(v / 1e9, 2)} miliar`;
  if (abs >= 1e6) return `Rp ${f(v / 1e6, 1)} juta`;
  if (abs >= 1e3) return `Rp ${f(v / 1e3, 0)} ribu`;
  return `Rp ${f(v, 0)}`;
}

// Versi sangat pendek untuk label sumbu grafik: 2,5 M (miliar) / 750 jt
export function rupiahSumbu(n) {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1e9) return `${f(v / 1e9, 2)} M`;
  if (Math.abs(v) >= 1e6) return `${f(v / 1e6, 0)} jt`;
  return f(v, 0);
}

export function rupiah(n) {
  return 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
}

export function persen(n, d = 1) {
  return `${Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: 0 })}%`;
}

// Selisih dalam persen, dengan tanda (+/-). Kembalikan null kalau pembanding 0.
export function selisihPersen(sekarang, sebelum) {
  if (!sebelum) return null;
  return ((sekarang - sebelum) / sebelum) * 100;
}
