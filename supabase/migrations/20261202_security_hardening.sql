-- =====================================================================
-- SI-PROFIL: hardening keamanan (OWASP A01 Broken Access Control / IDOR,
-- A04 Insecure Design, A07 Identification & Authentication Failures)
-- Jalankan di Supabase SQL Editor (project si-profil-lpb) SETELAH kode
-- branch security/owasp-hardening ter-deploy, karena kolom akses_token
-- tidak lagi bisa dibaca langsung lewat select('*').
-- =====================================================================

begin;

-- 1) Fungsi lookup HANYA-TOKEN tidak dipakai aplikasi dan jadi "oracle"
--    brute force: cukup tebak 8 karakter hex (2^32) tanpa perlu tahu id_umkm,
--    dengan 307 target sekaligus. Hapus.
drop function if exists public.get_umkm_id_by_token(text);
drop function if exists public.umkm_update_profil(text, text, text, text, text, text, text);

-- 2) Fungsi maintenance sekali-pakai (DELETE) jangan bisa dipanggil lewat API.
revoke execute on function public.batalkan_tebakan_hadrah()              from public, anon, authenticated;
revoke execute on function public.bersihkan_duplikat_program_aktivitas() from public, anon, authenticated;
revoke execute on function public.buang_dobel_pendampingan_baru()        from public, anon, authenticated;
revoke execute on function public.hapus_placeholder_pelatihan_kpi_2026() from public, anon, authenticated;

-- 3) Token link pribadi: role "viewer" (Tim CSR) dan user login lain tidak
--    boleh membaca akses_token -> kalau bisa, viewer bisa menulis data UMKM
--    lewat submit_umkm_mandiri (eskalasi hak). Cabut SELECT kolom itu.
revoke select on public.master_umkm from authenticated;
grant select (id_umkm, nama_pemilik, nama_umkm, no_hp, daerah, wilayah, tahun_masuk,
              bidang_usaha, spesialisasi, produk_unggulan, created_at, updated_at,
              link_dibagikan_tanggal, link_dibagikan_oleh)
  on public.master_umkm to authenticated;
-- Hak tulis yang tidak dipakai klien (RLS tetap jadi pengaman utama):
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

create or replace function public.get_akses_token(p_id_umkm text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengambil link pribadi' using errcode = '42501';
  end if;
  return (select akses_token from master_umkm where id_umkm = p_id_umkm);
end;
$$;
revoke execute on function public.get_akses_token(text) from public, anon;
grant execute on function public.get_akses_token(text) to authenticated;

-- 4) Token baru: 128-bit dari CSPRNG (bukan md5(random()) 32-bit).
create extension if not exists pgcrypto with schema extensions;

create or replace function public.buat_akses_token()
returns text
language sql
volatile
set search_path = ''
as $$ select encode(extensions.gen_random_bytes(16), 'hex') $$;
revoke execute on function public.buat_akses_token() from public, anon, authenticated;

-- 5) Pembatasan pendaftaran publik (anti spam/bot) + validasi panjang input.
create table if not exists public.rate_limit_daftar (
  id bigserial primary key,
  dibuat timestamptz not null default now()
);
alter table public.rate_limit_daftar enable row level security; -- tanpa policy = tertutup untuk API

create or replace function public.submit_umkm_mandiri(
  p_id_umkm text, p_token text, p_is_baru boolean, p_profil jsonb, p_legalitas jsonb,
  p_produk jsonb, p_kemasan jsonb, p_pelatihan jsonb, p_omzet jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_id text;
  v_token text;
  v_tahun_ini int := extract(year from now())::int;
  v_bulan_ini int := extract(month from now())::int;
  v_next_num int;
  v_key text;
begin
  -- Validasi ukuran input (cegah payload raksasa / data sampah)
  if p_profil is null or jsonb_typeof(p_profil) <> 'object' then
    raise exception 'Data profil tidak valid' using errcode = '22023';
  end if;
  foreach v_key in array array['nama_umkm','nama_pemilik','no_hp','daerah','wilayah','bidang_usaha','spesialisasi','produk_unggulan'] loop
    if length(coalesce(p_profil->>v_key, '')) > 300 then
      raise exception 'Isian % terlalu panjang', v_key using errcode = '22001';
    end if;
  end loop;
  if jsonb_array_length(coalesce(p_produk, '[]'::jsonb)) > 50
     or jsonb_array_length(coalesce(p_kemasan, '[]'::jsonb)) > 50
     or jsonb_array_length(coalesce(p_pelatihan, '[]'::jsonb)) > 50
     or jsonb_array_length(coalesce(p_legalitas->'chips', '[]'::jsonb)) > 20 then
    raise exception 'Jumlah isian terlalu banyak' using errcode = '22023';
  end if;

  if p_is_baru then
    if trim(coalesce(p_profil->>'nama_umkm', '')) = '' then
      raise exception 'Nama UMKM wajib diisi' using errcode = '22023';
    end if;
    -- Maks 30 pendaftaran baru per jam (global). Sesuaikan bila perlu.
    if (select count(*) from rate_limit_daftar where dibuat > now() - interval '1 hour') >= 30 then
      raise exception 'Terlalu banyak pendaftaran. Coba lagi nanti.' using errcode = '54000';
    end if;
    insert into rate_limit_daftar default values;
    delete from rate_limit_daftar where dibuat < now() - interval '1 day';

    -- Kunci agar dua pendaftaran bersamaan tidak dapat id_umkm yang sama
    perform pg_advisory_xact_lock(hashtext('master_umkm_id_seq'));
    select coalesce(max(substring(id_umkm from 'UMKM-(\d+)')::int), 0) + 1
      into v_next_num from master_umkm where id_umkm ~ '^UMKM-\d+$';
    v_id := 'UMKM-' || lpad(v_next_num::text, 3, '0');
    v_token := public.buat_akses_token();

    insert into master_umkm (
      id_umkm, nama_umkm, nama_pemilik, no_hp, daerah, wilayah,
      tahun_masuk, bidang_usaha, spesialisasi, produk_unggulan, akses_token
    ) values (
      v_id,
      p_profil->>'nama_umkm', p_profil->>'nama_pemilik', p_profil->>'no_hp',
      p_profil->>'daerah', p_profil->>'wilayah',
      nullif(p_profil->>'tahun_masuk','')::int,
      p_profil->>'bidang_usaha', p_profil->>'spesialisasi', p_profil->>'produk_unggulan',
      v_token
    );

    insert into log_perubahan (id_umkm, aksi, detail)
    values (v_id, 'Daftar Baru', 'UMKM baru: ' || coalesce(p_profil->>'nama_umkm',''));
  else
    select id_umkm, akses_token into v_id, v_token
      from master_umkm where id_umkm = p_id_umkm and akses_token = p_token;

    if v_id is null then
      raise exception 'Token akses tidak valid atau sudah tidak berlaku';
    end if;

    update master_umkm set
      nama_umkm = p_profil->>'nama_umkm',
      nama_pemilik = p_profil->>'nama_pemilik',
      no_hp = p_profil->>'no_hp',
      daerah = p_profil->>'daerah',
      wilayah = p_profil->>'wilayah',
      tahun_masuk = nullif(p_profil->>'tahun_masuk','')::int,
      bidang_usaha = p_profil->>'bidang_usaha',
      spesialisasi = p_profil->>'spesialisasi',
      produk_unggulan = p_profil->>'produk_unggulan',
      updated_at = now()
    where id_umkm = v_id;

    insert into log_perubahan (id_umkm, aksi, detail)
    values (v_id, 'Update Data', 'Profil diperbarui via link pribadi');
  end if;

  delete from legalitas where id_umkm = v_id;
  if jsonb_array_length(coalesce(p_legalitas->'chips', '[]'::jsonb)) > 0 then
    insert into legalitas (id_umkm, jenis_legalitas, catatan)
    select v_id, left(chip, 100), left(nullif(p_legalitas->>'catatan', ''), 500)
    from jsonb_array_elements_text(p_legalitas->'chips') as chip;
  elsif nullif(p_legalitas->>'catatan', '') is not null then
    insert into legalitas (id_umkm, jenis_legalitas, catatan)
    values (v_id, null, left(p_legalitas->>'catatan', 500));
  end if;

  delete from produk where id_umkm = v_id;
  insert into produk (id_umkm, nama_produk, kategori, varian)
  select v_id, left(item->>'nama_produk', 200), left(item->>'kategori', 100), left(item->>'varian', 200)
  from jsonb_array_elements(coalesce(p_produk, '[]'::jsonb)) as item
  where trim(coalesce(item->>'nama_produk','')) <> '';

  delete from kemasan where id_umkm = v_id;
  insert into kemasan (id_umkm, jenis_kemasan, ukuran)
  select v_id, left(item->>'jenis_kemasan', 200), left(item->>'ukuran', 100)
  from jsonb_array_elements(coalesce(p_kemasan, '[]'::jsonb)) as item
  where trim(coalesce(item->>'jenis_kemasan','')) <> '';

  if p_is_baru and p_pelatihan is not null then
    insert into program_aktivitas (id_umkm, kategori, nama_program, tahun, sumber)
    select v_id, 'Pelatihan', left(trim(val), 200), v_tahun_ini, 'UMKM'
    from jsonb_array_elements_text(p_pelatihan) as val
    where trim(val) <> '';
  end if;

  if not p_is_baru and p_omzet is not null then
    insert into omzet_bulanan (id_umkm, tahun, bulan, omzet, profit)
    values (v_id, v_tahun_ini, v_bulan_ini,
      nullif(p_omzet->>'omzet','')::numeric, nullif(p_omzet->>'profit','')::numeric)
    on conflict (id_umkm, tahun, bulan)
    do update set omzet = excluded.omzet, profit = excluded.profit;

    insert into log_perubahan (id_umkm, aksi, detail)
    values (v_id, 'Input Omzet', v_bulan_ini || '/' || v_tahun_ini || ': Rp' || coalesce(p_omzet->>'omzet','0'));
  end if;

  return jsonb_build_object('id_umkm', v_id, 'akses_token', v_token);
end;
$function$;

commit;

-- =====================================================================
-- 6) OPSIONAL — rotasi token lama (8 hex = 32-bit, bisa di-brute force).
--    PERHATIAN: semua link & QR/kartu yang sudah dicetak/dibagikan akan
--    MATI. Fasilitator harus membagikan ulang link lewat dashboard.
--    Jalankan terpisah setelah ada keputusan:
--
-- update public.master_umkm set akses_token = public.buat_akses_token(), link_dibagikan_tanggal = null;
-- =====================================================================
