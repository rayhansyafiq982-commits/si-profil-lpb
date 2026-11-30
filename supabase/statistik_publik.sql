-- Angka ringkas (agregat saja, tanpa nama, kontak, atau omzet) untuk landing page publik.
create or replace function public.statistik_publik()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with t as (select coalesce(max(tahun), extract(year from now())::int) as tahun from status_tahunan)
  select jsonb_build_object(
    'tahun', (select tahun from t),
    'total_umkm', (select count(*) from master_umkm),
    'aktif', (select count(*) from status_tahunan s, t where s.tahun = t.tahun and s.status = 'Aktif'),
    'wilayah', (select count(distinct wilayah) from master_umkm where coalesce(wilayah, '') <> ''),
    'program_total', (select count(*) from program_rencana),
    'program_selesai', (select count(*) from program_rencana where status = 'Sudah Terlaksana'),
    'program_berjalan', (select count(*) from program_rencana where status = 'Sedang Berjalan'),
    'bidang', coalesce((
      select jsonb_agg(jsonb_build_object('nama', nama, 'jumlah', jumlah) order by jumlah desc)
      from (
        select coalesce(nullif(bidang_usaha, ''), 'Lainnya') as nama, count(*) as jumlah
        from master_umkm group by 1
      ) x
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.statistik_publik() from public;
grant execute on function public.statistik_publik() to anon, authenticated;
