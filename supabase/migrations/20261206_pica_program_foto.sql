-- PICA tahap 2:
-- 1. Kode PIC Markus Nandus disatukan jadi MD (sheet memakai MAR dan MD).
-- 2. PICA ditautkan ke daftar program resmi (program_rencana) supaya beberapa kunjungan
--    satu program bisa dirangkum jadi satu PICA utuh, walau judul di sheet berbeda-beda.
-- 3. Dokumentasi foto per PICA: tabel pica_foto + bucket Storage privat "pica-foto".

-- 1. MAR -> MD
update public.pica set pic = 'MD' where pic = 'MAR';
delete from public.tim_lpb where inisial = 'MAR';

-- 2. Tautan ke program resmi
alter table public.pica
  add column if not exists id_rencana bigint references public.program_rencana(id) on delete set null;
create index if not exists pica_id_rencana on public.pica (id_rencana);

-- Pemetaan judul program di sheet PICA -> nama program resmi AP & Budget 2026.
-- Judul yang tidak jelas padanannya ("Lomba 5R & QCC", "Pelatihan Branding & Packaging
-- (Advanced)") sengaja dibiarkan tanpa tautan; admin bisa memilihnya lewat form.
with peta(judul, resmi) as (values
  ('Expo HUT Kutim 2026', 'Expo HUT Kutim - 26'),
  ('Fasilitasi Pemasaran ALL Sektor', 'Pemasaran All Sektor'),
  ('Kemandirian UMKM', 'Kemandirian UMKM'),
  ('Optimalisasi Produksi melalui Teknik Budidaya sesuai dengan kondisi lingkungan', 'Optimalisasi produksi melalui teknik budidaya sesuai dengan kondisi alam'),
  ('Pelatihan Basic Mentality', 'Basic Mentality'),
  ('Pelatihan Budidaya Hortikultura (Tanaman Pepaya)', 'Budidaya Hortikultura'),
  ('Pelatihan Diversifikasi Produk dan Pemasaran Online', 'Diversifikasi Produk & Pemasaran Online'),
  ('Pelatihan People Management (HRD)', 'People Management'),
  ('Pelatihan QCC', 'QCC'),
  ('Pelatihan SOP Panen, Pasca Panen & Persiapan Tanam Berkelanjutan Jahe Merah', 'SOP Panen, Pasca Panen, dan Penyiapan tanam Berkelanjutan'),
  ('Pelatihan Teknologi Pengawetan Produk', 'Teknologi Pengawetan produk'),
  ('Pendampingan Budidaya Jahe Merah MT 2', 'Budidaya Jahe Merah MT 2'),
  ('Pendampingan Budidaya Jahe Merah MT 2 (Visit Ke-1)', 'Budidaya Jahe Merah MT 2'),
  ('Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)', 'Budidaya Jahe Merah MT 2'),
  ('Pendampingan Ijin Edar Beras Organik & Uji Lab', 'Perpanjangan ijin edar beras organik dan uji lab'),
  ('Pendampingan Intens Budidaya Rumput Laut', 'Intensifikasi budidaya rumput laut'),
  ('Pendampingan Optimalisasi Intensif Branding dan Akses Pasar Produk Aren', 'Optimalisasi Intensif Branding & Akses Pasar Aren'),
  ('Pendampingan Padi organik', 'Pemutakhiran Budidaya & Pasca Panen Padi Organik (Intensifikasi)'),
  ('Pendampingan Padi Organik', 'Pemutakhiran Budidaya & Pasca Panen Padi Organik (Intensifikasi)'),
  ('Pendampingan Sertifikasi Halal', 'Sertifikasi Halal'),
  ('Sertifikasi Halal', 'Sertifikasi Halal'),
  ('Pendampingan Sertifikasi Organik Aren', 'Sertifikasi Organik Gula Aren'),
  ('Pendampingan Sertifikasi Padi Organik', 'Perpanjangan sertifikasi Beras organik'),
  ('Temu Rutin', 'Temu Rutin')
)
update public.pica p
set id_rencana = r.id
from peta
join public.program_rencana r on r.nama_program = peta.resmi and r.tahun = 2026
where p.program = peta.judul and p.tahun = 2026 and p.id_rencana is null;

-- 3. Foto dokumentasi
create table if not exists public.pica_foto (
  id bigint generated always as identity primary key,
  pica_id bigint not null references public.pica(id) on delete cascade,
  path text not null unique,
  keterangan text,
  urutan int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists pica_foto_pica on public.pica_foto (pica_id);

alter table public.pica_foto enable row level security;
drop policy if exists "staf baca" on public.pica_foto;
drop policy if exists "hanya admin insert" on public.pica_foto;
drop policy if exists "hanya admin update" on public.pica_foto;
drop policy if exists "hanya admin delete" on public.pica_foto;
create policy "staf baca" on public.pica_foto for select to authenticated using ((select public.is_staff()));
create policy "hanya admin insert" on public.pica_foto for insert to authenticated with check ((select public.is_admin()));
create policy "hanya admin update" on public.pica_foto for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "hanya admin delete" on public.pica_foto for delete to authenticated using ((select public.is_admin()));
revoke all on public.pica_foto from anon;

-- Bucket privat: foto hanya bisa dilihat lewat signed URL oleh admin/viewer yang login.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pica-foto', 'pica-foto', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "pica foto staf baca" on storage.objects;
drop policy if exists "pica foto admin unggah" on storage.objects;
drop policy if exists "pica foto admin ubah" on storage.objects;
drop policy if exists "pica foto admin hapus" on storage.objects;
create policy "pica foto staf baca" on storage.objects for select to authenticated
  using (bucket_id = 'pica-foto' and (select public.is_staff()));
create policy "pica foto admin unggah" on storage.objects for insert to authenticated
  with check (bucket_id = 'pica-foto' and (select public.is_admin()));
create policy "pica foto admin ubah" on storage.objects for update to authenticated
  using (bucket_id = 'pica-foto' and (select public.is_admin()));
create policy "pica foto admin hapus" on storage.objects for delete to authenticated
  using (bucket_id = 'pica-foto' and (select public.is_admin()));
