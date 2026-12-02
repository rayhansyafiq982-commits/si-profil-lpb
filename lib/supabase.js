import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Kolom master_umkm yang boleh dibaca role login biasa. akses_token SENGAJA tidak ada di sini:
// kolom itu dicabut hak SELECT-nya (lihat supabase/migrations/20261202_security_hardening.sql)
// dan hanya bisa diambil admin lewat RPC get_akses_token().
export const UMKM_KOLOM = 'id_umkm, nama_pemilik, nama_umkm, no_hp, daerah, wilayah, tahun_masuk, bidang_usaha, spesialisasi, produk_unggulan, created_at, updated_at, link_dibagikan_tanggal, link_dibagikan_oleh';

// Ambil token link pribadi satu UMKM. Hanya berhasil untuk role admin (dicek di database).
export async function ambilAksesToken(id_umkm) {
  const { data, error } = await supabase.rpc('get_akses_token', { p_id_umkm: id_umkm });
  if (error) return null;
  return data || null;
}

export const KELAS_OPSI = ['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'];
export const LEGALITAS_OPSI = ['PIRT', 'Halal', 'BPOM', 'NIB', 'Belum ada'];
export const KATEGORI_PROGRAM = ['Pelatihan', 'Pendampingan', 'Pemasaran', 'Pembiayaan'];

// Generate ID UMKM baru berikutnya, format UMKM-001, UMKM-002, dst.
export async function generateNextUmkmId() {
  const { data, error } = await supabase
    .from('master_umkm')
    .select('id_umkm')
    .order('id_umkm', { ascending: false })
    .limit(1);
  if (error || !data || data.length === 0) return 'UMKM-001';
  const lastNum = parseInt(data[0].id_umkm.split('-')[1], 10);
  const nextNum = lastNum + 1;
  return `UMKM-${String(nextNum).padStart(3, '0')}`;
}

export async function catatLog(id_umkm, aksi, detail) {
  await supabase.from('log_perubahan').insert({ id_umkm, aksi, detail });
}
