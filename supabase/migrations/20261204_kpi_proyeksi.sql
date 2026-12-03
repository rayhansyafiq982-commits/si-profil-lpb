-- Proyeksi Progress KPI (input by LPB): rencana capaian per bulan per indikator.
-- Halaman /admin/kpi membandingkan proyeksi kumulatif dengan realisasi kumulatif.

create table if not exists public.kpi_proyeksi (
  id_indikator bigint not null references public.kpi_indikator(id) on delete cascade,
  bulan int not null check (bulan between 1 and 12),
  nilai numeric not null check (nilai >= 0),
  diubah timestamptz not null default now(),
  primary key (id_indikator, bulan)
);

-- RLS: staf baca, admin tulis (sama dengan tabel KPI lain)
alter table public.kpi_proyeksi enable row level security;
drop policy if exists "staf baca" on public.kpi_proyeksi;
drop policy if exists "hanya admin insert" on public.kpi_proyeksi;
drop policy if exists "hanya admin update" on public.kpi_proyeksi;
drop policy if exists "hanya admin delete" on public.kpi_proyeksi;
create policy "staf baca" on public.kpi_proyeksi for select to authenticated using ((select public.is_staff()));
create policy "hanya admin insert" on public.kpi_proyeksi for insert to authenticated with check ((select public.is_admin()));
create policy "hanya admin update" on public.kpi_proyeksi for update to authenticated using ((select public.is_admin()));
create policy "hanya admin delete" on public.kpi_proyeksi for delete to authenticated using ((select public.is_admin()));
revoke all on public.kpi_proyeksi from anon;

-- Seed proyeksi 2026 dari file "05. KPI LPB Pama Bessai Berinta 2026" (sheet KPI dan KPI PAMA).
-- Baris "Data Omset & TK UMKM" belum punya indikator di aplikasi, jadi tidak ikut.
insert into public.kpi_proyeksi (id_indikator, bulan, nilai)
select k.id, v.bulan, v.nilai from (values
  ('YDBA','utama','qcd',2,90),
  ('YDBA','utama','qcd',8,90),
  ('YDBA','utama','mandiri_ydba',4,2),
  ('YDBA','utama','mandiri_ydba',7,2),
  ('YDBA','utama','mandiri_ydba',10,2),
  ('YDBA','utama','naik_kelas_ydba',4,7),
  ('YDBA','utama','naik_kelas_ydba',7,7),
  ('YDBA','utama','naik_kelas_ydba',10,7),
  ('YDBA','utama','umkm_baru',4,10),
  ('YDBA','utama','umkm_baru',5,10),
  ('YDBA','utama','umkm_aktif',1,10),
  ('YDBA','utama','umkm_aktif',2,8),
  ('YDBA','utama','umkm_aktif',3,30),
  ('YDBA','utama','umkm_aktif',4,20),
  ('YDBA','utama','umkm_aktif',5,20),
  ('YDBA','utama','umkm_aktif',6,10),
  ('YDBA','utama','umkm_aktif',7,10),
  ('YDBA','utama','umkm_aktif',8,20),
  ('YDBA','utama','umkm_aktif',9,10),
  ('YDBA','utama','umkm_aktif',10,10),
  ('YDBA','detail','pemasaran',1,5),
  ('YDBA','detail','pemasaran',2,5),
  ('YDBA','detail','pemasaran',3,20),
  ('YDBA','detail','pemasaran',4,5),
  ('YDBA','detail','pemasaran',5,5),
  ('YDBA','detail','pemasaran',6,5),
  ('YDBA','detail','pemasaran',7,5),
  ('YDBA','detail','pemasaran',8,20),
  ('YDBA','detail','pemasaran',9,5),
  ('YDBA','detail','pemasaran',10,5),
  ('YDBA','detail','pemasaran',11,2),
  ('YDBA','detail','pemasaran',12,2),
  ('YDBA','detail','pembiayaan',1,3),
  ('YDBA','detail','pembiayaan',2,3),
  ('YDBA','detail','pembiayaan',3,3),
  ('YDBA','detail','pembiayaan',4,3),
  ('YDBA','detail','pembiayaan',5,3),
  ('YDBA','detail','pembiayaan',6,3),
  ('YDBA','detail','pembiayaan',7,3),
  ('YDBA','detail','pembiayaan',8,3),
  ('YDBA','detail','pembiayaan',9,3),
  ('YDBA','detail','pembiayaan',10,4),
  ('YDBA','detail','pembiayaan',11,1),
  ('YDBA','detail','pembiayaan',12,1),
  ('YDBA','detail','pelatihan',1,10),
  ('YDBA','detail','pelatihan',3,30),
  ('YDBA','detail','pelatihan',4,20),
  ('YDBA','detail','pelatihan',5,30),
  ('YDBA','detail','pelatihan',6,20),
  ('YDBA','detail','pelatihan',7,10),
  ('YDBA','detail','pendampingan',8,10),
  ('YDBA','detail','pendampingan',9,10),
  ('YDBA','detail','pendampingan',10,20),
  ('YDBA','detail','pendampingan',12,8),
  ('PAMA','utama','mandiri_pama',10,9),
  ('PAMA','utama','naik_kelas_pama',4,10),
  ('PAMA','utama','naik_kelas_pama',8,10),
  ('PAMA','utama','naik_kelas_pama',10,15),
  ('PAMA','utama','umkm_baru',4,10),
  ('PAMA','utama','umkm_baru',5,10),
  ('PAMA','utama','qcd',2,90),
  ('PAMA','utama','qcd',8,90),
  ('PAMA','utama','pelatihan',1,10),
  ('PAMA','utama','pelatihan',3,30),
  ('PAMA','utama','pelatihan',4,20),
  ('PAMA','utama','pelatihan',5,30),
  ('PAMA','utama','pelatihan',6,20),
  ('PAMA','utama','pelatihan',7,10),
  ('PAMA','utama','pendampingan',8,10),
  ('PAMA','utama','pendampingan',9,10),
  ('PAMA','utama','pendampingan',10,20),
  ('PAMA','utama','pemasaran',1,5),
  ('PAMA','utama','pemasaran',2,5),
  ('PAMA','utama','pemasaran',3,20),
  ('PAMA','utama','pemasaran',4,5),
  ('PAMA','utama','pemasaran',5,5),
  ('PAMA','utama','pemasaran',6,5),
  ('PAMA','utama','pemasaran',7,5),
  ('PAMA','utama','pemasaran',8,20),
  ('PAMA','utama','pemasaran',9,5),
  ('PAMA','utama','pemasaran',10,5),
  ('PAMA','utama','pemasaran',11,2),
  ('PAMA','utama','pemasaran',12,2),
  ('PAMA','utama','pembiayaan',1,3),
  ('PAMA','utama','pembiayaan',2,3),
  ('PAMA','utama','pembiayaan',3,3),
  ('PAMA','utama','pembiayaan',4,3),
  ('PAMA','utama','pembiayaan',5,3),
  ('PAMA','utama','pembiayaan',6,3),
  ('PAMA','utama','pembiayaan',7,3),
  ('PAMA','utama','pembiayaan',8,3),
  ('PAMA','utama','pembiayaan',9,3),
  ('PAMA','utama','pembiayaan',10,4),
  ('PAMA','utama','pembiayaan',11,1),
  ('PAMA','utama','pembiayaan',12,1),
  ('PAMA','utama','transaksi_online',1,85),
  ('PAMA','utama','transaksi_online',2,85),
  ('PAMA','utama','transaksi_online',3,85),
  ('PAMA','utama','transaksi_online',4,86),
  ('PAMA','utama','transaksi_online',5,87),
  ('PAMA','utama','transaksi_online',6,87),
  ('PAMA','utama','transaksi_online',7,87),
  ('PAMA','utama','transaksi_online',8,87),
  ('PAMA','utama','transaksi_online',9,87),
  ('PAMA','utama','transaksi_online',10,87),
  ('PAMA','utama','transaksi_online',11,87),
  ('PAMA','utama','transaksi_online',12,87)
) as v(laporan, grup, kode, bulan, nilai)
join public.kpi_indikator k on k.tahun = 2026 and k.laporan = v.laporan and k.grup = v.grup and k.kode = v.kode
on conflict (id_indikator, bulan) do update set nilai = excluded.nilai;
