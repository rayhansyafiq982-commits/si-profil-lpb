// Supabase (PostgREST) membatasi satu permintaan maksimal 1.000 baris.
// Tabel seperti omzet_bulanan dan program_aktivitas sudah melewati batas itu,
// jadi ambil per halaman sampai habis.
// Pemakaian: await fetchAll(() => supabase.from('omzet_bulanan').select('...').order('id'))
export async function fetchAll(buildQuery, pageSize = 1000) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}
