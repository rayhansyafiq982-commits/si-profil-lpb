-- =====================================================================
-- SI-PROFIL: baca data hanya untuk staf (defense in depth, OWASP A01)
--
-- Sebelumnya semua tabel memakai policy "login baca" USING (true):
-- akun login APA PUN bisa membaca data UMKM (nama, no HP, omzet), termasuk
-- akun hasil sign up publik bila "Allow new users to sign up" aktif.
-- Sekarang baca hanya boleh untuk user yang punya baris di public.profiles
-- dengan role 'admin' atau 'viewer'. Akun baru TIDAK otomatis dapat profil
-- (tidak ada trigger di auth.users), jadi harus ditambahkan admin.
--
-- Menambah staf baru: buat user di Authentication -> Users, lalu jalankan
--   insert into public.profiles (id, nama, role)
--   values ('<uuid user>', '<nama>', 'viewer');  -- atau 'admin'
-- =====================================================================

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role in ('admin', 'viewer')
  );
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'aset_modal', 'kelas_kemandirian', 'kemasan', 'legalitas', 'log_perubahan',
    'master_umkm', 'omzet_bulanan', 'pemasaran_bulanan', 'produk',
    'program_aktivitas', 'program_rencana', 'status_tahunan', 'tenaga_kerja_bulanan'
  ] loop
    execute format('drop policy if exists "login baca" on public.%I', t);
    execute format('drop policy if exists "staf baca" on public.%I', t);
    -- (select ...) supaya is_staff() dievaluasi sekali per query, bukan per baris
    execute format(
      'create policy "staf baca" on public.%I for select to authenticated using ((select public.is_staff()))', t);
  end loop;
end $$;

-- Profil hanya diubah lewat dashboard/SQL oleh pemilik project, bukan oleh user sendiri
-- (RLS sudah menolak karena tidak ada policy tulis; ini lapisan tambahan).
revoke insert, update, delete on public.profiles from anon, authenticated;
