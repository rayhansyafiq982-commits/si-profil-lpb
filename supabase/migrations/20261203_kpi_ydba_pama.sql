-- =====================================================================
-- SI-PROFIL: KPI YDBA & KPI PAMA per tahun
--
-- Rumus mengikuti file "05. KPI LPB Pama Bessai Berinta" (form YDBA):
--  * Satu UMKM dihitung SEKALI per tahun per KPI, di bulan kegiatan
--    pertamanya (Master UMKM: XLOOKUP baris pertama -> bulan).
--  * Bulan kegiatan = bulan tanggal selesai (End Date Actual); bila kosong
--    dipakai tanggal kegiatan.
--  * UMKM Aktif = bulan paling awal dari Pelatihan/Pendampingan/Pemasaran/
--    Pembiayaan (Master UMKM kolom "Min Aktif").
--  * UMKM Baru = bulan tanggal bergabung (Tanggal Submit Ke Database).
--  * Mandiri / Naik Kelas = bulan tanggal approved (tabel kelas_kenaikan).
--  * Skor baris = MIN(total / target, 1,25) x bobot; QCD & transaksi online
--    = rata-rata bulan yang > 0 (input manual).
-- =====================================================================

-- 1) Tanggal selesai kegiatan (KPI memakai bulan End Date)
alter table public.program_aktivitas add column if not exists tanggal_selesai date;

-- 2) Tanggal bergabung UMKM (dasar bulan KPI UMKM Baru)
alter table public.master_umkm add column if not exists tanggal_bergabung date;
grant select (tanggal_bergabung) on public.master_umkm to authenticated;

create or replace function public.isi_tanggal_bergabung()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.tanggal_bergabung is null
     and new.tahun_masuk = extract(year from current_date)::int
     and (tg_op = 'INSERT' or old.tahun_masuk is distinct from new.tahun_masuk) then
    new.tanggal_bergabung := current_date;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_isi_tanggal_bergabung on public.master_umkm;
create trigger trg_isi_tanggal_bergabung
  before insert or update of tahun_masuk on public.master_umkm
  for each row execute function public.isi_tanggal_bergabung();

-- 3) Riwayat Naik Kelas / Mandiri (approval), satu baris per kejadian
create table if not exists public.kelas_kenaikan (
  id bigint generated always as identity primary key,
  id_umkm text not null references public.master_umkm(id_umkm) on delete cascade,
  jenis_penilai text not null check (jenis_penilai in ('YDBA', 'PAMA')),
  jenis text not null check (jenis in ('Naik Kelas', 'Mandiri')),
  kelas_baru text not null check (kelas_baru in ('Pemula', 'Madya', 'Pra Mandiri', 'Mandiri')),
  tanggal date not null,
  catatan text,
  created_at timestamptz not null default now(),
  unique (id_umkm, jenis_penilai, jenis, tanggal)
);
create index if not exists kelas_kenaikan_tanggal_idx on public.kelas_kenaikan (tanggal);

-- Kelas tahun itu ikut diperbarui saat kenaikan dicatat
create or replace function public.sinkron_kelas_dari_kenaikan()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  insert into kelas_kemandirian (id_umkm, tahun, jenis_penilai, kelas, tanggal_assessment, catatan)
  values (new.id_umkm, extract(year from new.tanggal)::int, new.jenis_penilai, new.kelas_baru, new.tanggal,
          new.jenis || ' (approved ' || to_char(new.tanggal, 'DD-MM-YYYY') || ')')
  on conflict (id_umkm, tahun, jenis_penilai) do update
    set kelas = excluded.kelas, tanggal_assessment = excluded.tanggal_assessment, catatan = excluded.catatan
    where kelas_kemandirian.tanggal_assessment is null
       or kelas_kemandirian.tanggal_assessment <= excluded.tanggal_assessment;
  return new;
end;
$$;
drop trigger if exists trg_sinkron_kelas on public.kelas_kenaikan;
create trigger trg_sinkron_kelas
  after insert on public.kelas_kenaikan
  for each row execute function public.sinkron_kelas_dari_kenaikan();

-- 4) Indikator & target KPI per tahun (2027 cukup disalin dari 2026 lalu diubah)
create table if not exists public.kpi_indikator (
  id bigint generated always as identity primary key,
  tahun int not null,
  laporan text not null check (laporan in ('YDBA', 'PAMA')),
  grup text not null default 'utama' check (grup in ('utama', 'detail')),
  urutan int not null,
  nomor text,
  kode text not null check (kode in (
    'qcd', 'transaksi_online', 'mandiri_ydba', 'mandiri_pama', 'naik_kelas_ydba', 'naik_kelas_pama',
    'umkm_baru', 'umkm_aktif', 'pelatihan', 'pendampingan', 'pemasaran', 'pembiayaan')),
  nama text not null,
  bobot numeric check (bobot is null or (bobot >= 0 and bobot <= 1)),
  target numeric not null check (target > 0),
  satuan text not null default 'UMKM',
  unique (tahun, laporan, grup, kode)
);

-- 5) Nilai bulanan yang diisi manual (QCD sektor unggulan, % transaksi online)
create table if not exists public.kpi_nilai_manual (
  tahun int not null,
  kode text not null check (kode in ('qcd', 'transaksi_online')),
  bulan int not null check (bulan between 1 and 12),
  nilai numeric not null check (nilai >= 0),
  diubah timestamptz not null default now(),
  primary key (tahun, kode, bulan)
);

-- RLS: staf baca, admin tulis (sama dengan tabel lain)
do $$
declare t text;
begin
  foreach t in array array['kelas_kenaikan', 'kpi_indikator', 'kpi_nilai_manual'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "staf baca" on public.%I', t);
    execute format('drop policy if exists "hanya admin insert" on public.%I', t);
    execute format('drop policy if exists "hanya admin update" on public.%I', t);
    execute format('drop policy if exists "hanya admin delete" on public.%I', t);
    execute format('create policy "staf baca" on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "hanya admin insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "hanya admin update" on public.%I for update to authenticated using ((select public.is_admin()))', t);
    execute format('create policy "hanya admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- 6) Rincian KPI: satu baris per UMKM yang terhitung (kode, bulan, id_umkm).
--    Jumlah per bulan = banyaknya baris; tidak mungkin dobel karena tiap UMKM
--    hanya muncul sekali per kode.
create or replace function public.kpi_rincian(p_tahun int)
returns table (kode text, bulan int, id_umkm text)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with keg as (
    select a.id_umkm, lower(a.kategori) as kode, min(coalesce(a.tanggal_selesai, a.tanggal)) as tgl
    from program_aktivitas a
    where a.kategori in ('Pelatihan', 'Pendampingan', 'Pemasaran', 'Pembiayaan')
      and extract(year from coalesce(a.tanggal_selesai, a.tanggal)) = p_tahun
    group by a.id_umkm, lower(a.kategori)
  ),
  kelas as (
    select k.id_umkm,
           case k.jenis when 'Mandiri' then 'mandiri_' else 'naik_kelas_' end || lower(k.jenis_penilai) as kode,
           min(k.tanggal) as tgl
    from kelas_kenaikan k
    where extract(year from k.tanggal) = p_tahun
    group by 1, 2
  )
  select kode, extract(month from tgl)::int, id_umkm from keg
  union all
  select 'umkm_aktif', extract(month from min(tgl))::int, id_umkm from keg group by id_umkm
  union all
  select 'umkm_baru',
         case when extract(year from coalesce(m.tanggal_bergabung, m.created_at::date)) = p_tahun
              then extract(month from coalesce(m.tanggal_bergabung, m.created_at::date))::int end,
         m.id_umkm
  from master_umkm m where m.tahun_masuk = p_tahun
  union all
  select kode, extract(month from tgl)::int, id_umkm from kelas
$$;
revoke execute on function public.kpi_rincian(int) from public, anon;
grant execute on function public.kpi_rincian(int) to authenticated;

-- 7) Link pribadi untuk UMKM yang ditambahkan lewat impor 3 Des 2026
--    (token lama terlalu pendek)
update public.master_umkm set akses_token = public.buat_akses_token()
where id_umkm in ('UMKM-371', 'UMKM-372', 'UMKM-373', 'UMKM-374', 'UMKM-375', 'UMKM-376', 'UMKM-377', 'UMKM-378');

-- 8) Target KPI 2026 (file KPI 2026)
insert into public.kpi_indikator (tahun, laporan, grup, urutan, nomor, kode, nama, bobot, target, satuan) values
  (2026, 'YDBA', 'utama', 1, '1', 'qcd',             'QCD Sektor Unggulan', 0.20, 90, '%'),
  (2026, 'YDBA', 'utama', 2, '2', 'mandiri_ydba',    'UMKM Mandiri', 0.25, 6, 'UMKM'),
  (2026, 'YDBA', 'utama', 3, '3', 'naik_kelas_ydba', 'UMKM Naik Kelas', 0.20, 17, 'UMKM'),
  (2026, 'YDBA', 'utama', 4, '4', 'umkm_baru',       'UMKM Baru', 0.10, 20, 'UMKM'),
  (2026, 'YDBA', 'utama', 5, '5', 'umkm_aktif',      'UMKM Aktif', 0.25, 135, 'UMKM'),
  (2026, 'YDBA', 'detail', 1, '5.a', 'pemasaran',    'UMKM Aktif Pemasaran', null, 80, 'UMKM'),
  (2026, 'YDBA', 'detail', 2, '5.b', 'pembiayaan',   'UMKM Aktif Pembiayaan', null, 35, 'UMKM'),
  (2026, 'YDBA', 'detail', 3, '5.c', 'pelatihan',    'UMKM Aktif Pelatihan', null, 110, 'UMKM'),
  (2026, 'YDBA', 'detail', 4, '5.d', 'pendampingan', 'UMKM Aktif Pendampingan', null, 40, 'UMKM'),
  (2026, 'PAMA', 'utama', 1, '1', 'mandiri_pama',    'UMKM Mandiri (PAMA)', 0.15, 9, 'UMKM'),
  (2026, 'PAMA', 'utama', 2, '2', 'naik_kelas_pama', 'UMKM Naik Kelas (PAMA)', 0.10, 35, 'UMKM'),
  (2026, 'PAMA', 'utama', 3, '3', 'umkm_baru',       'UMKM Baru', 0.10, 20, 'UMKM'),
  (2026, 'PAMA', 'utama', 4, '4', 'qcd',             'Target QCD Sektor Unggulan', 0.15, 90, '%'),
  (2026, 'PAMA', 'utama', 5, '5', 'pelatihan',       'UMKM Aktif Pelatihan', 0.075, 110, 'UMKM'),
  (2026, 'PAMA', 'utama', 6, '6', 'pendampingan',    'UMKM Aktif Pendampingan', 0.10, 40, 'UMKM'),
  (2026, 'PAMA', 'utama', 7, '7', 'pemasaran',       'UMKM Difasilitasi Pemasaran', 0.10, 80, 'UMKM'),
  (2026, 'PAMA', 'utama', 8, '8', 'pembiayaan',      'UMKM Difasilitasi Pembiayaan', 0.075, 35, 'UMKM'),
  (2026, 'PAMA', 'utama', 9, '9', 'transaksi_online', 'Persentase Transaksi Online', 0.15, 85, '%')
on conflict (tahun, laporan, grup, kode) do nothing;

insert into public.kpi_nilai_manual (tahun, kode, bulan, nilai) values
  (2026, 'qcd', 2, 100), (2026, 'qcd', 7, 100),
  (2026, 'transaksi_online', 1, 91.27), (2026, 'transaksi_online', 2, 90.75),
  (2026, 'transaksi_online', 3, 92.03), (2026, 'transaksi_online', 4, 89.18),
  (2026, 'transaksi_online', 5, 92.03), (2026, 'transaksi_online', 6, 92.03),
  (2026, 'transaksi_online', 7, 91.47), (2026, 'transaksi_online', 8, 90.64),
  (2026, 'transaksi_online', 9, 89.27), (2026, 'transaksi_online', 10, 90.19),
  (2026, 'transaksi_online', 11, 89.97)
on conflict (tahun, kode, bulan) do nothing;

-- 9) Tanggal selesai pendampingan 2026 (Database Pendampingan file KPI)
update public.program_aktivitas set tanggal_selesai = v.selesai::date
from (values
  ('Kemandirian UMKM', '2026-09-30'),
  ('Optimalisasi Intensif Branding & Akses Pasar Aren', '2026-09-30'),
  ('Budidaya Jahe Merah MT 2', '2026-09-30'),
  ('Sertifikasi Organik Gula Aren', '2026-10-16'),
  ('Sertifikasi Halal', '2026-10-30'),
  ('Pemutakhiran Budidaya & Pasca Panen Padi Organik (Intensifikasi)', '2026-11-18')
) v(nama, selesai)
where program_aktivitas.kategori = 'Pendampingan'
  and program_aktivitas.nama_program = v.nama
  and extract(year from program_aktivitas.tanggal) = 2026
  and program_aktivitas.tanggal_selesai is null;

-- 10) Riwayat Naik Kelas/Mandiri 2026 & tanggal bergabung UMKM Baru 2026 (file KPI)
insert into public.kelas_kenaikan(id_umkm,jenis_penilai,jenis,kelas_baru,tanggal) values
('UMKM-125','YDBA','Naik Kelas','Madya','2026-02-12'),
('UMKM-209','YDBA','Naik Kelas','Madya','2026-02-13'),
('UMKM-099','YDBA','Naik Kelas','Pra Mandiri','2026-04-22'),
('UMKM-180','YDBA','Naik Kelas','Pra Mandiri','2026-04-23'),
('UMKM-024','YDBA','Naik Kelas','Pra Mandiri','2026-04-23'),
('UMKM-178','YDBA','Naik Kelas','Pra Mandiri','2026-04-27'),
('UMKM-092','YDBA','Naik Kelas','Madya','2026-04-28'), -- di file KPI tertulis 2025-04-28 (salah ketik; dihitung KPI April 2026)
('UMKM-242','YDBA','Naik Kelas','Madya','2026-04-30'),
('UMKM-126','YDBA','Naik Kelas','Pra Mandiri','2026-07-07'),
('UMKM-243','YDBA','Naik Kelas','Madya','2026-07-07'),
('UMKM-082','YDBA','Naik Kelas','Pra Mandiri','2026-07-13'),
('UMKM-198','YDBA','Naik Kelas','Pra Mandiri','2026-07-13'),
('UMKM-174','YDBA','Naik Kelas','Madya','2026-07-15'),
('UMKM-141','YDBA','Naik Kelas','Madya','2026-07-15'),
('UMKM-202','YDBA','Naik Kelas','Madya','2026-07-15'),
('UMKM-124','YDBA','Naik Kelas','Pra Mandiri','2026-07-18'),
('UMKM-044','YDBA','Naik Kelas','Pra Mandiri','2026-08-06'),
('UMKM-153','YDBA','Naik Kelas','Pra Mandiri','2026-08-12'),
('UMKM-065','YDBA','Naik Kelas','Pra Mandiri','2026-08-13'),
('UMKM-155','PAMA','Naik Kelas','Pra Mandiri','2026-04-21'),
('UMKM-198','PAMA','Naik Kelas','Pra Mandiri','2026-04-21'),
('UMKM-082','PAMA','Naik Kelas','Pra Mandiri','2026-04-23'),
('UMKM-178','PAMA','Naik Kelas','Madya','2026-04-25'),
('UMKM-092','PAMA','Naik Kelas','Madya','2026-04-28'),
('UMKM-072','PAMA','Naik Kelas','Madya','2026-05-21'),
('UMKM-125','PAMA','Naik Kelas','Madya','2026-05-21'),
('UMKM-209','PAMA','Naik Kelas','Madya','2026-05-21'),
('UMKM-038','PAMA','Naik Kelas','Madya','2026-05-21'),
('UMKM-024','PAMA','Naik Kelas','Pra Mandiri','2026-07-29'),
('UMKM-124','PAMA','Naik Kelas','Pra Mandiri','2026-07-29'),
('UMKM-141','PAMA','Naik Kelas','Pra Mandiri','2026-07-29'),
('UMKM-202','PAMA','Naik Kelas','Pra Mandiri','2026-07-29'),
('UMKM-042','PAMA','Naik Kelas','Madya','2026-07-29'),
('UMKM-138','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-174','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-126','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-113','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-153','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-084','PAMA','Naik Kelas','Pra Mandiri','2026-07-31'),
('UMKM-245','PAMA','Naik Kelas','Madya','2026-08-13'),
('UMKM-194','PAMA','Naik Kelas','Madya','2026-08-14'),
('UMKM-268','PAMA','Naik Kelas','Madya','2026-08-14'),
('UMKM-215','PAMA','Naik Kelas','Madya','2026-08-14'),
('UMKM-063','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-014','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-022','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-065','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-243','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-059','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-120','PAMA','Naik Kelas','Madya','2026-08-20'),
('UMKM-229','PAMA','Naik Kelas','Madya','2026-08-21'),
('UMKM-241','PAMA','Naik Kelas','Madya','2026-08-21'),
('UMKM-043','PAMA','Naik Kelas','Madya','2026-08-21'),
('UMKM-244','PAMA','Naik Kelas','Madya','2026-08-21'),
('UMKM-155','YDBA','Mandiri','Mandiri','2026-04-30'),
('UMKM-206','YDBA','Mandiri','Mandiri','2026-04-30'),
('UMKM-154','YDBA','Mandiri','Mandiri','2026-06-30'),
('UMKM-167','YDBA','Mandiri','Mandiri','2026-07-31'),
('UMKM-146','YDBA','Mandiri','Mandiri','2026-08-28'),
('UMKM-047','YDBA','Mandiri','Mandiri','2026-09-25'),
('UMKM-005','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-094','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-112','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-144','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-375','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-196','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-219','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-047','PAMA','Mandiri','Mandiri','2026-09-30'),
('UMKM-126','PAMA','Mandiri','Mandiri','2026-09-30')
on conflict do nothing;

update public.master_umkm m set tanggal_bergabung = v.t::date from (values
('UMKM-242','2026-01-29'),
('UMKM-243','2026-01-29'),
('UMKM-244','2026-04-11'),
('UMKM-245','2026-04-29'),
('UMKM-246','2026-05-19'),
('UMKM-247','2026-05-19'),
('UMKM-248','2026-05-19'),
('UMKM-249','2026-05-19'),
('UMKM-250','2026-05-19'),
('UMKM-251','2026-05-19'),
('UMKM-252','2026-05-19'),
('UMKM-253','2026-05-19'),
('UMKM-254','2026-05-19'),
('UMKM-255','2026-05-19'),
('UMKM-256','2026-05-19'),
('UMKM-257','2026-05-20'),
('UMKM-258','2026-05-20'),
('UMKM-259','2026-05-20'),
('UMKM-260','2026-05-20'),
('UMKM-261','2026-05-20'),
('UMKM-262','2026-05-20'),
('UMKM-263','2026-05-20'),
('UMKM-264','2026-05-20'),
('UMKM-265','2026-05-20'),
('UMKM-213','2026-05-20'),
('UMKM-266','2026-05-20'),
('UMKM-267','2026-05-20'),
('UMKM-268','2026-05-20'),
('UMKM-269','2026-06-20'),
('UMKM-270','2026-06-20'),
('UMKM-271','2026-06-20'),
('UMKM-272','2026-06-20'),
('UMKM-273','2026-06-20'),
('UMKM-274','2026-06-20'),
('UMKM-275','2026-06-20'),
('UMKM-276','2026-06-20'),
('UMKM-277','2026-06-20'),
('UMKM-278','2026-06-20'),
('UMKM-279','2026-06-20'),
('UMKM-280','2026-06-20'),
('UMKM-281','2026-06-20'),
('UMKM-282','2026-06-20'),
('UMKM-283','2026-06-20'),
('UMKM-284','2026-07-10'),
('UMKM-290','2026-07-28'),
('UMKM-289','2026-07-28'),
('UMKM-292','2026-07-28'),
('UMKM-288','2026-07-28'),
('UMKM-358','2026-07-28'),
('UMKM-291','2026-07-28'),
('UMKM-370','2026-10-09'),
('UMKM-366','2026-10-09'),
('UMKM-361','2026-10-09'),
('UMKM-359','2026-10-09'),
('UMKM-360','2026-10-09'),
('UMKM-365','2026-10-09'),
('UMKM-378','2026-10-09'),
('UMKM-362','2026-10-09'),
('UMKM-368','2026-10-09'),
('UMKM-364','2026-10-09'),
('UMKM-369','2026-10-09'),
('UMKM-234','2026-10-09'),
('UMKM-363','2026-10-09'),
('UMKM-367','2026-10-09'),
('UMKM-012','2026-10-09')
) v(id, t) where m.id_umkm = v.id and m.tanggal_bergabung is null;
