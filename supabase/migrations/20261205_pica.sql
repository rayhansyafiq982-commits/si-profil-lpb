-- PICA (Problem Identification & Corrective Action) per program per bulan.
-- Sumber awal: sheet "PICA" di spreadsheet "LPB 2026 (Recap)". Dipakai untuk review bulanan.

create table if not exists public.tim_lpb (
  inisial text primary key,
  nama text not null,
  jabatan text,
  aktif boolean not null default true
);

create table if not exists public.pica (
  id bigint generated always as identity primary key,
  tahun int not null check (tahun between 2020 and 2100),
  bulan int check (bulan between 1 and 12),          -- kosong = rekap beberapa bulan
  periode_teks text,                                  -- mis. "Jan-Oktober" untuk rekap
  program text not null check (length(trim(program)) > 0),
  pic text references public.tim_lpb(inisial) on update cascade,
  status text not null default 'Working on it' check (status in ('Working on it', 'Done', 'Stuck')),
  topik text,
  lokasi text,
  peserta text,
  tanggal_kegiatan text,
  hasil text,
  problem text,
  corrective_action text,
  sisa_budget numeric check (sisa_budget >= 0),
  catatan_budget text,
  lampiran_url text check (lampiran_url is null or lampiran_url ~* '^https?://'),
  urutan int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pica_tahun_bulan on public.pica (tahun, bulan);

-- RLS: staf baca, admin tulis (sama dengan tabel lain)
do $$
declare t text;
begin
  foreach t in array array['tim_lpb', 'pica'] loop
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

-- Tim LPB (sheet DATA TIM). MAR dan MD dipakai bergantian untuk Markus Nandus di sheet PICA.
insert into public.tim_lpb (inisial, nama, jabatan) values
  ('RM', 'Rifki Maulana', 'Koordinator'),
  ('MN', 'Muhammad Nurhan', 'Fasilitator'),
  ('MD', 'Markus Nandus', 'Fasilitator'),
  ('MAR', 'Markus Nandus', 'Fasilitator'),
  ('RS', 'Raihan Syafiq', 'Fasilitator'),
  ('NS', 'Nurmita Sari', 'Admin')
on conflict (inisial) do nothing;

-- Data PICA 2026 dari sheet (urutan = nomor baris di sheet).
insert into public.pica (tahun, bulan, periode_teks, program, pic, status, topik, lokasi, peserta, tanggal_kegiatan,
  hasil, problem, corrective_action, sisa_budget, catatan_budget, urutan) values
  (2026, 1, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 Jan 2026$q$, $q$1, Fasilitasi Pemasaran UMKM Mini Gallery
2, Fasilitasi pemasaran Retail Modern Era Mart
3, Fasilitasi Galery Sepinggan Balikpapan

Result :
1, Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 19 Transaksi dengan total Rp,4,285,000 ,-
2, Terlaksana Pemasara Retail Modern Era Mart sebanyak 15 Transaksi dengan total Rp,7,564,500
3, Terlaksana pemasaran Galery Sepinggan sebanyak 17 Transaksi dengan total 9,465,000

YTD : Rp, 21,314,500$q$, $q$Produk UMKM belum masuk marketplace Shopee PAMA HO$q$, $q$Koordinasi dengan PAMA HO terkait sample produk dan sistem jual beli kedepannya$q$, 12450000, null, 3),
  (2026, 1, null, $q$Temu Rutin$q$, $q$MN$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 31 Januari 2026$q$, $q$kegiatan :
1, Sosialisasi sistem coretex ke UMKM mitra LPB Pabeta  

Result :
1, Terlaksana, 19 Januari 2026 bertempat di aula kantor pajak bontang dengan total 20 UMKM 
2, UMKM memahami sistem coretex, UMKM melakukan aktivasi akun coretex, UMKM bisa melapor pajak melalui coretex$q$, $q$Beberapa UMKM belum bisa menerapkan sistem pajak melalui coretax$q$, $q$melakukan pembaharuan NPWP usaha UMKM$q$, 1149866, null, 4),
  (2026, 1, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 31 Januari 2026$q$, $q$kegiatan :
1, Pendampingan Intens Budidaya Rumput Laut Visit ke-1 
- pendataan umkm baru 
- kunjungan ke lokasi budidaya umkm 
- pemberian jirigen sebagai alat budidaya rumput laut 
- kelengkapan data panen rumput laut 

Result :
1, Terlaksana, pendampingan visit ke-1 terkait pendataan UMKM baru, update biodata UMKM dan data luasan serta omset UMKM, Pemberian jirigen dan kunjungan ke lokasi budidaya rumput laut , progress rumput laut posisi tanam 7 hari$q$, $q$Beberapa UMKM belum memiliki pencatatan hasil omset dan perhitungan HPP produk mereka$q$, $q$Memberikan form pencatatan omset dan perhitungan HPP pada pendampingan visit ke-2 di bulan Februari 2026$q$, 5828400, null, 5),
  (2026, 1, null, $q$Pelatihan QCC$q$, $q$RS$q$, $q$Working on it$q$, $q$Pelatihan QCC$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB, Dept, Head CSR Pama Indo Bp, Yasser Pramana, Instruktur Agung Sungkowo & 14 UMKM (7 UMKM Offline & 7 UMKM Online)$q$, $q$29 Januari 2026$q$, $q$kegiatan :
1, In Class Training (Pengenalan QCC)
2, Pengenalan (7 Tools & 8 Steps)
3, Pembahasan Contoh QCC secara sederhana
4, Sosialisasi perlombaan QCC

Result :
1,  1, Peningkatan Pengetahuan Peserta dengan kenaikan poin post test (33 Poin)
2, CSI Pelatihan : 4 ; CSI Instruktur : 4$q$, $q$Budget Belum terserap sepenuhnya$q$, $q$Budget Akan dialokasikan kepada Peserta Lomba QCC sebanyak 4 UMKM maksimal tanggal 9 Februari 2026$q$, 2291500, null, 6),
  (2026, 1, null, $q$Pendampingan Padi organik$q$, $q$MAR$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budiday dan Pasca Panen Padi Organik (Intensifikasi)$q$, $q$Desa Danau Redan$q$, $q$Team LPB, CSR Pama Indo, Staf Desa Danau Redan, PPL Kutim, Babinsa Danau Redan  Instruktur &  UMKM Padi Organik$q$, $q$1-31 Januari 2026$q$, $q$kegiatan :
1,  Pendampingan Visit 1: Pengolahan Lahan dan Pemurnian Benih Padi/Uji Bernas
2, Pendampingan Visit 2 : Tanam Bersama Padi Organik,

Result :
1,  Terlaksana Melakukan Pendampigan Visit 1, Terkait pengolahan lahan dan uji Bernas sesuai SOP Budidaya Padi Organik 
2, Terlaksana Melakukann Pendampingan Visit 2, Terkait Tanam Bersama Pad Organik dengan metode tanam benih lagsung (Tabela), dilahan kelompok tani Tunas Harapan Dengan Luas 3,8 Ha, Desa Danau Redan,$q$, null, null, null, $q$Budget Proses Pencairan$q$, 7),
  (2026, 2, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-28 Feb 2026$q$, $q$1, Fasilitasi Pemasaran UMKM Mini Gallery
2, Fasilitasi Galery Sepinggan Balikpapan
3, Fasilitasi Pemasaran Snack Meeting PAMA 
4, Fasilitasi Pemasaran Beras Organik ke Instansi Pemerintah Kutim

Result :
1, Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 19 Transaksi dengan total Rp,5,525,000 ,-
2, Terlaksana pemasaran Galery Sepinggan sebanyak 17 Transaksi dengan total 2,880,000
3, Terlaksana pemasaran Snack Meeting PAMA sebanyak 17 Transaksi dengan total 2,951,000
4, Terlaksana pemasaran Beras Organik ke Instansi Pemerintah Kutim sebanyak 3 Transaksi dengan total 15,000,000
5, Terlaksana pemasaran Gelar Pangan Murah Kota Bontang sebanyak 7 Transaksi dengan total 337,000

YTD : Rp, 45,130,500$q$, $q$Beberapa UMKM produk UMKM belum masuk di Toko Retail Modern Era Fresh$q$, $q$Melakukan koordinasi dengan manajemen Era Mart untuk pengajuan produk baru$q$, 11795000, null, 8),
  (2026, 2, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 28 Februari 2026$q$, $q$kegiatan :
1, Pendampingan Intens Budidaya Rumput Laut Visit ke-2 
- Pengisian data produktivitas UMKM 
- Update HPP produk rumput laut UMKM  
- Kunjungan ke lokasi budidaya rumput laut 3 UMKM  
- Sharing kendala yang dihadapi bersama UMKM 

Result :
1, Terlaksana, pendampingan visit ke-2 terkait  Pengisian data produktivitas UMKM,Update HPP produk rumput laut UMKM,Kunjungan ke lokasi budidaya rumput laut 3 UMKM Bapak Yusriadi, Muslimin dan Leo dan Sharing kendala yang dihadapi bersama UMKM berupa keadaaan fasilitas yang kurang baik berupa tali dan pelampung$q$, $q$Beberapa UMKM belum mengisi HPP mereka dikarenakan tidak berada di Tihi-Tihi$q$, $q$Akan di lengkapi data HPP di pertemuan selanjutnya$q$, 5828400, null, 9),
  (2026, 2, null, $q$Temu Rutin$q$, $q$MN$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 28 Februari 2026$q$, $q$kegiatan :
1, Sosialisasi suplay kebutuhan parsel dan pembukaan stand takjil event ramadhan 2026 di depan kantor LPB 

Result :
1, Terlaksana, 12 Februari 2026 bertempat Kantor LPB Pabeta dengan total 23 UMKM 
2, UMKM mensuply produk mereka untuk parsel ramadhan dan UMKM membuka lapak di depan kantor LPB Pabeta di setiap sorenya$q$, $q$Tidak semua UMKM kuliner bisa di fasilitasi parsel dikarenakan jenis produk dan perizinan yang belum terpenuhi$q$, $q$UMKM yang tidak bisa supply produk di parsel di arahkan untuk mengisi produk di stand atau lapak yang disiapkan di depan kantor LPB Pabeta Selama Bulan Ramadhan$q$, 1149866, null, 10),
  (2026, 2, null, $q$Pendampingan Padi organik$q$, $q$MAR$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik (Intensifikasi)$q$, $q$Desa Teluk Pandan & Desa Danau Redan$q$, $q$Team LPB, CSR Pama Indo, Staf, PPL Kutim, Babinsa Danau Redan , Instruktur &  UMKM Padi Organik$q$, $q$1-28 Februari 2026$q$, $q$kegiatan :
1,  Panen Bersama Padi Organik di Lahan Wisata Sawah Desa Teluk Pandan
2, Pendampingan Visit 3: Identifikasi Hama Pada Tanaman Padi, Penyemprotan Pupuk Organik Cair (MOL Rebung dan MOL Bonggol Pisang)

Result :
1,  Terlaksana Melakukan Panen Bersama diLahan Wisata Sawah Desa Teluk Pandan Dengan Produktivitas Varietas Inpari 32 5,1 ton/Ha, Mentik Susu 4,6 ton/Ha dan Padi Hitam 4,9 ton/Ha Dengan Luas Lahan 1,4 Ha,
2, Terlaksana Melakukan Pendampingan Visit 3, Dengan Melakukan Identifikasi Hama Pada Tanaman Padi, Penyemprotan Pupuk Organik Cair (MOL Rebung dan MOL Bonggol Pisang), Serta Melakukan pengendalian Hama Ulat Pada Tanaman Padi Dengan Luas 3,8 Ha,$q$, $q$1, Terlambat Melakukan Pengendalian Hama Ulat Pada Tanaman Padi$q$, $q$1, Melakukan Monitoring Tanaman Padi Lebih Intensif dan Melakukan Pengendalian Hama Ulat,$q$, 8060000, null, 11),
  (2026, 2, null, $q$Pendampingan Sertifikasi Halal$q$, $q$RS$q$, $q$Working on it$q$, $q$Fasilitasi Halal (BPJPH)$q$, $q$Kota Bontang$q$, $q$Team LPB, Handrini Rahayuningtyas (Instruktur)$q$, $q$25 Februari 2026$q$, $q$kegiatan :
1, Pembelian Kuota Halal sebanyak 20 Paket 
2, Perpanjangan Kode Halal di Tahun 2025
3, Pendampingan sertifikasi halal 1 UMKM Moeda Karya Nusantara

Result :
1, Terlaksana Pembelian kuota halal sebanyak 20 UMKM,
2, Terlaksana Perpanjangan Kode Halal Tahun 2025 Sampai Bulan Juni 2026, Kuota Halal yang dimiliki LPB Berjumlah 39 Kuota Halal di Tahun 2026,
3, Terbuat Akun Sihalal 1 UMKM Moeda Karya Nusantara
4, Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal,
5, Terlaksana proses input data di akun sihalal$q$, null, null, null, null, 12),
  (2026, 3, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 Mar 2026$q$, $q$1, Fasilitasi Pemasaran UMKM Mini Gallery
2, Fasilitasi Galery Sepinggan Balikpapan
3, Fasilitasi Pemasaran Koprasi Pamandiri 
4, Fasilitasi Era Fresh Toko Retail Modern 
5, Fasilitasi Parsel Ramadhan 1447 H / 2026 M 
6, Fasilitasi Temu Rutin UMKM 

Result :
1, Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 18 Transaksi dengan total Rp,3,084,000 ,-
2, Terlaksana pemasaran Galery Sepinggan sebanyak 5 Transaksi dengan total 1,520,000
3, Terlaksana pemasaran Koprasi Pamandiri  sebanyak 2 Transaksi dengan total 1,080,000
4, Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak 7 Transaksi dengan total 5,150,000
5, Terlaksana pemasaran Parsel Ramadhan 1447 H / 2026 M  sebanyak 34 Transaksi dengan total 17,214,000
6, Terlaksana pemasaran Temu Rutin sebanyak 1 Transaksi dengan total 500,000

YTD : Rp, 73,378,500$q$, $q$UMKM produk frozeen belum memiliki tempat pemasaran di mini galery lpb pabeta$q$, $q$Melakukan pencarian freezer box untuk produk froozen UMKM mitra LPB Pabeta$q$, 11230000, null, 13),
  (2026, 4, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-30 April 2026$q$, $q$Kegiatan :
1, Fasilitasi Pemasaran UMKM Mini Gallery
2, Fasilitasi Pemasaran Koprasi Pamandiri 
3, Fasilitasi Era Fresh Toko Retail Modern 
4, Fasilitasi Pemasaran PAMA HO
5, Pelatihan Legalitas Usaha HKI & NIB 
6, Pelatihan Teknologi Pengawetan Produk 

Result :
1, Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 45 Transaksi dengan total Rp, 5,624,000,-
2, Terlaksana pemasaran Koprasi Pamandiri  sebanyak 2 Transaksi dengan total Rp, 1,620,000,-
3, Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak 2 Transaksi dengan total 7,212,000
4, Terlaksana pemasaran Pemasaran PAMA HO  sebanyak 1 Transaksi dengan total 2,245,000
5, Terlaksana pemasaranLegalitas Usaha HKI & NIB  sebanyak 2 Transaksi dengan total Rp, 1,855,000,-
6, Terlaksana pemasaran Teknologi Pengawetan Produk sebanyak 2 Transaksi dengan total Rp, 2,470,000,-

YTD : Rp, 94,944,500$q$, $q$Beberapa UMKM belum masuk di toko retail modern era fresh$q$, $q$Koordinasi dengan pihak era fresh untuk sample produk yang akan di sortir oleh manajemen era mart di Samarinda$q$, 5773433, null, 14),
  (2026, 4, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 30 April 2026$q$, $q$kegiatan :
1, Pendampingan Intens Budidaya Rumput Laut Visit ke-4
- Pembuatan peta lahan budidaya rumput laut   
- Kunjungan ke lokasi budidaya rumput laut 2 UMKM  
- Sharing proses penjemuran yang baik dan benar  

Result :
1, Terlaksana, pendampingan visit ke-4 terkait  :
- Pembuatan peta lahan bersama UMKM Bpk Yusriadi dan bapak adhy  
- Kunjungan ke lokasi petani sebanyak 2 UMKM (Bpk Yusriadi dan Sahli N ) 
- Panen rumput laut sebanyak 270 Kg (kering) nominal Rp, 4,320,000 
- Kendala yang dihadapi serangan ikan kecil (bawis dan baronang) sehingga petani harus segera memanen rumput laut yang sudah masuk usia 45 hari$q$, $q$Beberapa UMKM tidak dapat dikunjungi dikarenakan ada urusan keluarga di darat (Kota Bontang)$q$, $q$Melakukan kunjungan dan menjadwalkannya di periode Mei 2026 melalui koordinasi dengan Bpk RT Tihi-Tihi$q$, 12505000, null, 15),
  (2026, 4, null, $q$Pendampingan Budidaya Jahe Merah MT 2 (Visit Ke-1)$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2 ( Visit Ke-1)$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB & Petani Jahe Merah$q$, $q$29 April 2026$q$, $q$Kegiatan :
1, Monitoring perkembangan jahe merah di 4 UMKM 
2, Diskusi bersama petani jahe 
3, Kunjungan ke 4 Lokasi Lahan Jahe Merah 

Result :
1, Terlaksana, Pendampingan Jahe Merah Visit Ke-1, sebanyak 4 UMKM berlokasi di Desa Suka Rahmat Kec,Teluk Pandan, Kutai Timur, 
2, Update perkembangan monitoring Jahe Merah :
a, Bpk Ponidi yang mana sudah dilakukan pemanenan dengan luas lahan 200 m2 sebanyak 25 Kg 
b, Bpk Sukamto dengan luas 300 m2 dengan usia tanam sekitar 3 bulan yang mana pada usia ini tanaman jahe membutuhkan pencegahan serangan jamur
c, Bpk Parakasih dengan luas lahan 300 m2 kondisi saat ini sudah mencapai usia 8 bulan dan waktu panen perkiraan 2 bulan lagi dengan perkembangan setengah dari populasi tanaman diserang oleh jamur layu pusarium solusinya Adalah melakukan pembenahan tanah agar mengurangi dampak dari serangan jamur layu pusarium
d, Bpk Nasruddin dengan luas lahan 300 m2 dengan umur tanaman sekitar 4 bulan dengan kondisi tanaman tidak ada serangan apapun hal ini dikarenakan Bapak Nasruddin intens melakukan perawatan baik dalam penyediaan pupuk maupun oabt-obatan tanaman,$q$, $q$beberapa UMKM mengalami serangan virus di tanaman jahe merahnya$q$, $q$Melakukan penyediaan pupuk kompos dan obat obatan untuk pengendalian serangan virus di tanaman jahe merah$q$, 5550000, null, 16),
  (2026, 4, null, $q$Pendampingan Sertifikasi Halal$q$, $q$RS$q$, $q$Working on it$q$, $q$Fasilitasi Halal (BPJPH)$q$, $q$Kota Bontang$q$, $q$Team LPB, Handrini Rahayuningtyas (Instruktur)$q$, $q$25 April 2026$q$, $q$kegiatan :
1, Pendampingan sertifikasi halal 2 UMKM Oma Eza & Pempek Bu Yoppi

Result :
1, Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal,
2, Terlaksana proses input data di akun sihalal
3, UMKM yang telah difasilitasi Halal (4 UMKM):
a, Moeda Karya Nusantara
b, 2Nay
c, Oma Eza
d, Pempek Bu Yoppi$q$, null, null, 3780000, null, 17),
  (2026, 4, null, $q$Temu Rutin$q$, $q$NS$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 30 April 2026$q$, $q$kegiatan :
1, Sosialisasi Terkait Standar Produk dan ketetuan Mini Galeri LPB PAMA

Result :
1, Terlaksana, 18 April 2026 bertempat Kantor LPB Pabeta dengan total 18 UMKM 
2, Sosialisasi Terkait Standar dn ketentuan produk mini galeri lpb pama, dan pembukaan fasilitasi  penitipan produk froozen di mini galery lpb pabeta 
3, Sosialisasi Terkait Sertifikasi Halal
4, Penympaian informasi mengenai peringatan Hut YDBA ke-46 dan rencana pelaksanaan nobar  di kantor lpb,serta pembuatan vidio ucapan Hut YDBA$q$, null, null, 1448661, null, 18),
  (2026, 4, null, $q$Pelatihan Teknologi Pengawetan Produk$q$, $q$MD$q$, $q$Done$q$, $q$Teknologi Pengawetan Produk$q$, $q$Gedung Indominco Learning Center$q$, $q$Instruktur, Team CSR Pama Indo, Manajemen PT IMM, Kepala Desa Santan Tengah & Team LPB$q$, $q$29 Apr 2026$q$, $q$Kegiatan :
1, Pengolahan Pangan
2, Kebijakan Pengawasan Pangan
3, Bahan Tambahan Pangan
4, Sosialisasi Perizinan BPOM

Result :
1, Terlaksana pelatihan Teknologi Pengawetan Produk pada tanggal 29 April 2026 dengan jumlah 18 UMKM berlokasi di Gedung Indominco Learning Center, Santan Tengah dengan narasumber Ibu Marheni dan Ibu Karolina dengan materi (Pengolahan Pangan, Kebijakan Pengawasan Pangan, Bahan Tambahan Pangan dan Perizinan BPOM)   

CSI kegiatan   : 3,71
CSI Materi      : 3,67
CSI Fasilitas   : 3,64
CSI Instruktur : 3,74$q$, $q$Beberapa UMKM Belum Bisa Hadir di Pelatihan Teknologi Pengawetan Produk Karena Ada Kegiatan Posyandu$q$, $q$Akan dilakukan koordinasi bagi UMKM yang belum hadir, dan membagikan informasi dan materi pelatihan, agar mereka bisa belajar secara mandiri$q$, 710000, null, 19),
  (2026, 4, null, $q$Pendampingan Padi Organik$q$, null, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Suka Damai & Desa Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$1 - 31 April 2026$q$, $q$kegiatan :
1, Monitoring Lahan dan Perkembangan Pertumbuhan Padi Organik
    - Pengamatan Pertumbuhan tanaman Padi Organik
    - Monitoring Hama dan Penyakit
    - Diskusi Terkait Sistem Pengairan Lahan Padi Organik
Result :
1, Terlaksana, Pendampingan Padi Organik dilahan kelompok Tani Tunas Harapan Desa Danau Redan, menunjukan adanya serangan hama ulat dan wereng yang menyebabkan daun menguning serta bulir padi menjadi putih dan tidak berisi, serangan ini terjadi pada fase generatif, sehingga pengendalian hama tidak dapat dilakukan secara optimal, kondisi tersebut berpotesi menyebabkann gagal panen,
2, Terlaksana Pendampingan Padi Organik di Lahan Bapak Syahrani dan Bapak Kondo Desa Teluk Pandan, Dengan Usia Padi +1 bulan, dan saat ini belum ada tanda-tanda munculnya hama, namun saat ini mengalami kekeringan pada lahan padi organik,
3, Monitoring Lahan Wisata Sawah Desa Teluk Pandan dan Lahan Bapak Amin Desa Suka Damai, Saat Ini Lahannya Belum di tanami Padi Karena musim kemarau,$q$, $q$1, Tanaman Padi Organik di Desa Danau Redan, Terserang Hama Ulat, Wereng dan Kekeringan dilahan padi organik
2, Lahan Tanaman Padi Organik Bapak Syahrani dan Bapak Kondo Mengalami Kekeringan Karena Musim Kemarau,
3, Lahan Bapak Amin dan Agrowisata Belum Melakukan Pengfolahan Lahan Karena Musim Kemarau Yang Berkepanjangan,$q$, $q$1, Melakukan diskusi dengan petani padi organik Desa Danaur Redan Terkait pengendalian hama yaang terserang hama dan melakukan pengendalian, serta diskusi strategi pengembangan padi organik musim tanam kedua,
2, Melakukan diskusi dengan petani padi organik desa teluk pandan terakit sistem pengearian dimusim kemaraur, agar bisa menggunakan mesin sedot air secara mandiri,$q$, 5675667, null, 20),
  (2026, 5, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-30 Juni 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern

Result :
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 43 Transaksi dengan total Rp, 3,441,000,-
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak 7 Transaksi dengan total 3,207,000

YTD : Rp, 347,127,500$q$, $q$Produk UMKM Baru ada yang belum diserap oleh mini galery lpb$q$, $q$Koordinasi dengan UMKM Baru terkait kelengkapan administrasi dan perizinan agar dapat di pasarkan di mini galery lpb$q$, 4289593, null, 21),
  (2026, 5, null, $q$Pelatihan Basic Mentality$q$, $q$MN$q$, $q$Done$q$, $q$Pelatihan Basic Mentality$q$, $q$Aula Beras Basah, Kantor Bea Cukai Bontang Jl,Pelabuhan Tanjung Laut$q$, $q$Instruktur (M,Agil Muharom) , Team CSR Pama Indo & Team LPB$q$, $q$11-12 Mei 2026$q$, $q$Kegiatan :
1, Focus pada pelanggan
2, Custumer delight diharapkan ada tetapi tidak ada tidak di harapkan ada tetapi malah ada
3, Value innovation pada produk,nilai tambah apa yang bisa diberikan kepada produk kita
4, Fokus pada PDCA
5, SIPOC
6, Fokus pada Kerjasama
7, Fokus pada pelanggan

Result :
1, Terlaksana Pelatihan Basic Mentality pada tanggal 11 - 12 Mei 2026 dengan jumlah 28 UMKM berlokasi di Aula Beras Basah Kantor Bea Cukai Bontang dengan narasumber Bapak M,Agil Muharom dengan materi : (Focus pada pelanggan,Custumer delight diharapkan ada tetapi tidak ada tidak di harapkan ada tetapi malah ada,Value innovation pada produk,nilai tambah apa yang bisa diberikan kepada produk kita,Fokus pada PDCA,SIPOC,Fokus pada Kerjasama dan Fokus pada pelanggan)

CSI kegiatan   : 3,80
CSI Materi      : 3,79
CSI Fasilitas   : 3,80
CSI Instruktur : 3,82$q$, null, null, 84800, null, 22),
  (2026, 5, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 31 Mei 2026$q$, $q$kegiatan :
1, Pendampingan Intens Budidaya Rumput Laut Visit ke-5
- Pembuatan peta lahan budidaya rumput laut   
- Kunjungan ke lokasi budidaya rumput laut 1 UMKM  
- Sharing proses penjemuran yang baik dan benar  

Result :
1, Terlaksana, pendampingan visit ke-5 terkait  :  
- Kunjungan ke lokasi petani sebanyak 1 UMKM (Adhy Murthy) bersama Bapak Agil (YDBA) 
- Kunjungan ke penjemuran bpk yusriadi bersama Bapak Agil (YDBA) terkait sistem penjemuran yang baik dan benar 
- Kendala yang dihadapi serangan ikan kecil (bawis,baronang dan penyu) sehingga petani harus segera memanen rumput laut yang sudah masuk usia 45 hari 
- Sharing sistem penjualan melalui tengkulak yang berada di tihi-tihi$q$, $q$Beberapa UMKM lahannya tidak masuk di peta lahan$q$, $q$koordinasi dengan umkm dan membuat revisi peta lahan UMKM tihi-tihi$q$, 78400, null, 23),
  (2026, 5, null, $q$Pelatihan SOP Panen, Pasca Panen & Persiapan Tanam Berkelanjutan Jahe Merah$q$, $q$RS$q$, $q$Done$q$, $q$Pelatihan SOP Panen, Pasca Panen & Persiapaan Tanam Berkelanjutan Jahe Merah$q$, $q$Balai Kebun Polmas 1$q$, $q$Instruktur (Hartanto), Team CSR Pama Indo & Team LPB$q$, $q$15 - 16 Mei 2026$q$, $q$Kegiatan :
1, Teknik Pemanenan & Penanganan Awal
2, Standar Pasca Panen (Sorting & Grading)
3, Penyimpanan Hasil Panen pada lubang untuk masa dormansi
4, Kunjungan & Evaluasi Lapangan ke 4 Petani Jahe Merah yang telah melakukan Demplot

Result :
1, Terlaksana Pelatihan SOP Panen, Pasca Panen & Persiapaan Tanam Berkelanjutan Jahe Merah pada tanggal 15 - 16 Mei 2026 dengan jumlah 10 Petani berlokasi di Balai Kebun Polmas 1 dengan narasumber Bapak Hartanto dengan materi (Teknik Pemanenan & Penanganan Awal, Standar Pasca Panen (Sorting & Grading), Penyimpanan Hasil Panen pada lubang untuk masa dormansi) dan melakukan Praktek,  
2, Terbuat Rencana Tindak Lanjut (RTL) dari Kunjungan Evaluasi Lapangan sebagai bahan perbaikan pada proses Budidaya Petani yang telah melakukan demplot Jahe Merah,

CSI kegiatan   : 3,66
CSI Materi      : 3,70
CSI Fasilitas   : 3,43
CSI Instruktur : 3,85$q$, $q$1 Petani (Bapak Ponidi) mengalami panen prematur dikarenakan kesulitan menangani layu fusarium dan kondisi cuaca ekstrim$q$, $q$Penggunaan POC serta perbanyakan untuk masing masing petani pada tahap awal masa tumbuh Jahe Merah  1-4 Bulan, dan membuat jadwal pemupukan bersama, dan laporan setiap 2 minggu sekali untuk memantau pertumbuhan jahe merah$q$, null, null, 24),
  (2026, 5, null, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB & Petani Jahe Merah$q$, $q$14 Mei 2026$q$, $q$Kegiatan :
1, Drop Benih Jahe Merah sebanyak 60 KG
2, Drop Fungisida dan juga bahan pembuatan POC (M-88, Ragi Tempe, Kotoran Hewan Sapi) untuk pemupukan pada budidaya jahe merah 
3, Mendata Petani yang melakukan demplot Jahe Merah sebanyak 10 Orang Petani 
4, Diskusi dengan petani jahe Merah

Result :
1, Terlaksana Drop Benih Jahe Merah sebanyak 60 Kg 
2, Terlaksana Drop Fungisida dan juga bahan pembuatan POC (M-88, Ragi Tempe, Kotoran Hewan Sapi) untuk pemupukan pada budidaya jahe merah 
3, Petani yang akan melakukan demplot Jahe Merah yaitu :
a, M, Sugianto
b, Imbar
c, Sukamto
d, Rauf Hakim
e, Parakkasi
f, Usman
g, Bernardus Ponidi
h, Nasruddin - PTN
i, Abdul Rais
j, Aji Amir
4, Hasil diskusi bersama petani :
a, Perlakuan benih untuk tanah yang sudah siap tanam bisa di rendam kedalam fungisida/tricoderma kemudian langsung di tanam,
b, Untuk lahan petani yang belum siap harus membuat lubang dormansi agar daya tahan dan daya simpan jahe merah bisa terjaga,$q$, null, null, null, null, 25),
  (2026, 5, null, $q$Temu Rutin$q$, $q$MD$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 30 Mei 2026$q$, $q$kegiatan :
1, HUT YDBA yang ke 46 Tahun
2, Sosialisasi Terkait Halal
3, Sosialisasi Terkait Pelatihan Basic Mantality
4, Sosialisasi Terkait  Koperasi

Result :
1, Terlaksana, 05 Mei 2026 bertempat Kantor LPB Pabeta dengan total 27 UMKM 
2, Sosialisasi Terkait Persyaratan Pendampingan Halal
3, Sosialisasi Terkait Kegiatan Pelatihan Basic Mentality
4, Sosialisasi Terkait Pembiayan dan RAT Tahun Buku 2025 oleh Manajer Koperasi KSPPS$q$, null, null, 1048661, null, 26),
  (2026, 5, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan & Desa Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$1 - 30 Mei 2026$q$, $q$kegiatan :
1, Diskusi Terkait Strategi Pengolahan Lahan dan Pembuatan Pupuk Organik
2, Pembuatan Pupuk Kompos
3, Monitoring Pertumbuhan Padi Organik di Lahan Bapak Syahrani
Result :
1, Terlaksana, Diskusi Terkait Strategi Pengolahan Lahan Padi Organik dengan melakukan peminjaman alat traktor dari petani lain,
2, Terlaksana Pembuatan Pupuk Kompos Sebanyak 1,2 ton, Sebagai Penunjang Pertumbuhan Budidaya Padi Organik
3, Terlaksana Monitoring Pertumbuhan Padi Organik dilahan Bapak Syahrani dan Bapak Kondo, Dengan Varietas yang ditanam Mentik susu dan ketan, Pertumbuhan merata dengan usia tanaman 2 bulan,$q$, $q$sebagian petani padi organik tidak memiliki benih mentik susu karena musim panen sebelumnya padi mentik susu dikonsumsi semua dan juga ada petani baru,$q$, $q$Tim LPB memfasilitasi untuk koordinasi dengan petani lain yang memiliki benih mentih susu, dengan sistem pinjam$q$, 4092667, null, 27),
  (2026, 6, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-30 Juni 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern

Result :
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak 43 Transaksi dengan total Rp, 3,441,000,-
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak 7 Transaksi dengan total 3,207,000

YTD : Rp, 347,127,500$q$, $q$Produk UMKM Baru ada yang belum diserap oleh mini galery lpb$q$, $q$Koordinasi dengan UMKM Baru terkait kelengkapan administrasi dan perizinan agar dapat di pasarkan di mini galery lpb$q$, 4289593, null, 28),
  (2026, 6, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$14 Juni 2026$q$, $q$kegiatan :
1. Pendampingan Intens Budidaya Rumput Laut Visit ke-6
- Kunjungan ke lokasi budidaya rumput laut bersama manajemen PT PAMA dan PT IMM  

Result :
1. Terlaksana, pendampingan visit ke-6 terkait  :  
- Kunjungan ke lokasi rumput laut, simulasi pembibitan dan melihat lokasi penjemuran rumput laut yang dihadiri sebanyak 10 UMKM bersama Manajemen PT PAMA & PT IMM, Lurah Bonles dan DKP3 Perikanan Bontang .
- Memberikan penyerahan bantuan sarana dan prasarana kegiatan di tihi-tihi (jirigen dan tali)$q$, $q$beberapa lokasi diserang hama penyu$q$, $q$koordinasi dengan umkm terkait lokasi yang diserang hama dengan solusi melakukan panen dengan cepat di lahan yang terserang penyu$q$, 8146800, null, 29),
  (2026, 3, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 31 Maret 2026$q$, $q$kegiatan :
1, Pendampingan Intens Budidaya Rumput Laut Visit ke-3 
- Update data omset per maret 2026 sebanyak 12 UMKM yaitu 
- Pembuatan peta lahan budidaya rumput laut   
- Kunjungan ke lokasi budidaya rumput laut 3 UMKM  
- Sharing kendala yang dihadapi bersama UMKM 

Result :
1, Terlaksana, pendampingan visit ke-3 terkait  :
-Update data omset per maret 2026 sebanyak 12 UMKM Yaitu 87,728,000 dengan rata-rata omset 7,310,667 
- Pembuatan peta lahan budidaya rumput laut di canva 
- Kunjungan ke lokasi petani sebanyak 3 UMKM (Bpk Adhy Murty, Arbain, Rahman)
- Kendala yang dihadapi serangan penyu dari titik atas atau lokasi lahan di atas dekar kompeyor indominco$q$, $q$Beberapa UMKM belum mengisi Omset dan mengisi peta lahan mereka dikarenakan tidak berada di Tihi-Tihi$q$, $q$Akan di lengkapi data omset dan peta lahan di pertemuan selanjutnya$q$, 13680000, null, 30),
  (2026, 3, null, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2 ( Tahap 1)$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB & Petani Jahe Merah$q$, $q$1 - 31 Maret 2026$q$, $q$Kegiatan :
1, Pengajuan Proposal Pendampingan Budidaya Jahe Merah MT 2

Result :
1, Terlaksana Pengajuan Proposal Pendampingan Budidaya Jahe Merah MT 2, dan akan dilaksanakan Visit 1 pada tanggal 22 April 2026$q$, null, null, null, null, 31),
  (2026, 3, null, $q$Temu Rutin$q$, $q$NS$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 30 April 2026$q$, $q$kegiatan :
1, Sosialisasi Terkait Standar Produk dan Ketentuan Mini Galeri LPB Pama,

Result :
1, Terlaksana, 18 April 2026 bertempat Kantor LPB Pabeta dengan total 18 UMKM 
2, Sosialisasi  terkait standar dan ketentuan di mini galery lpb pabeta 
3, Sosialisasi terkait sertifikasi halal
4,$q$, $q$Beberapa UMKM tidak dapat hadir pada kegiatan kali ini$q$, null, 1778161, null, 32),
  (2026, 3, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Suka Damai & Desa Danau Redan$q$, $q$Team LPB & UMKM All Sektor$q$, $q$1 - 31 Maret 2026$q$, $q$kegiatan :
1, Monitoring Lahan dan Perkembangan Pertumbuhan Padi Organik
    - Pengamatan Pertumbuhan tanaman Padi Organik
    - Monitoring Hama dan Penyakit
    - Kondisi Tanah Pada Lahan Padi Organik
    - Sistem Pengairan
    - Penerapan Input Organik
Result :
1, Terlaksana, Monitoring Lahan dan Pertumbuhan Padi Organik,
  - Hasil pengamatan menunjukkan jumlah anakan berkisar 32–45 anakan per rumpun dengan tinggi tanaman 60–100 cm, Pertumbuhan tanaman tidak merata yang disebabkan oleh serangan hama ulat,”
- Kondisi tanah pada sebagian lahan padi organik terpantau kering, sehingga kelembapan tanah kurang mendukung pertumbuhan tanaman, Sistem pengairan belum berjalan optimal,”
- Penerapan input organik pada lahan padi telah dilakukan melalui penggunaan pupuk organik, pestisida nabati, serta bahan alami lainnya guna meningkatkan kesuburan tanah dan mendukung pertumbuhan tanaman secara berkelanjutan,”$q$, $q$1, Sebagian padi Organik masih terserang hama ulat,
2, Sebagian Lahan Belum Melakukan Pengendalian Gulma
3, Sebagian Lahan padi organik dalam kondisi kering sehingga kelembaban tanah belum merata di seluruh area,$q$, $q$1, Melakukan pengendalian hama secara rutin
2, Melakukan Pengendalian Gulma menggunakan alat gasrok 
3, Melakukan penyedotan air sebagai langkah untuk mengatasi kondisi lahan yang kering dan memastikan ketersediaan air bagi tannaman padi, sehingga kebutuhan pengaira dapat terpenuhi,$q$, 5916667, null, 33),
  (2026, 3, null, $q$Lomba 5R & QCC$q$, $q$MD$q$, $q$Working on it$q$, $q$kompetisi 5R & QCC Tahun 2026$q$, null, $q$Team LPB & UMKM Bianaan LPB Pama Bessai Berinta$q$, $q$Januari-Mei 2026$q$, $q$Kegiatan :
1, Melakukan Pendampingan Registetrasi UMKM dalam Melakukan Kompetisi 5R & QCC
2, Melakukan Pendampingan UMKM dalam Penerapan 5R di Dapur Produksi dan Materi QCC
3, Melakukan Pendampingan Coaching 5R dan QCC,

Rsult:
1, Terlaksana dan Terdaftar 5 UMKM dalam mengikuti Kompetisi 5R dan QCC diantaranya :
     - Ibu Nur Jumiati   ( 5R dan QCC)
     - Ibu Mistini            (QCC)
     - Ibu Sumainah      (QCC)
     - Ibu Eka Putri        (QCC)
     - Bapak Nasrudin  (5R)
2, Terlaksana dan Tersubmit Video 5R dan Materi QCC, sehingga 3 UMKM Lolos Ke tahap coaching,
      - Ibu Nur Jumiati (QCC dan 5R)
      - Ibu Eka Putri (QCC)
      - Bapak Nasrudin (5R)
3, Telah terlaksana kegiatan pendampingan coaching 5R dan QCC serta pengumpulan materi perbaikan, sehingga 1 UMKM berhasil lolos ke tahap finalis 
    - Ibu Nur Jumiati (QCC)$q$, null, null, null, null, 34),
  (2026, 6, null, $q$Pendampingan Padi Organik$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$29 Juni 2026$q$, $q$kegiatan :
1, Panen padi organik lahan bpk syahrani desa teluk pandan kutim  
2, Pelaksanaan proses ubinan di lahan bpk kondo dan pak syahrani
3, Pengolahan lahan di wisata sawah 
Result :
1. Melaksanakan Panen padi organik di lahan bpk syahrani desa teluk pandan kutim pada 28 Juni 2026 alhasil  
2. Pelaksanaan proses ubinan di lahan bpk kondo dan pak syahrani pada 29 Juni 2026 bersama Badan Pusat Statistik Kutim (Bpk Rani)
3. Terlaksana, pengolahan lahan di wisata sawah dan estimasi penanaman di awal juli 2026$q$, $q$pada lahan wisata sawah belum dilakukan penanaman dikarenakan bibit belum sesuai umur tanam dan di estimasikan di tanam pada minggu pertama di awal Juli 2026$q$, $q$Melakukan koordinasi secara intens terkait perkembangan benih agar sesuai umur tanam dan bisa melaksanakan tanam serentak di wisata sawah$q$, 3309667, null, 35),
  (2026, 6, null, $q$Kemandirian UMKM$q$, $q$MN$q$, $q$Working on it$q$, $q$Kemandirian UMKM$q$, $q$Kota Bontang$q$, $q$Instruktur, Team LPB & UMKM Kuliner$q$, $q$30 Juni 2026$q$, $q$kegiatan :
1. Aspek Produksi 
2. Aspek Pemasaran 
3. Aspek Keuangan 
Result :
1. Proses Produksi sudah terdata dan siap di asessment 
2. Proses Pemasaran sudah terdata dan siap di asessment 
3. Proses keuangan sudah terdata dan siap di asessment 
jadwal asessment di tanggal 30 Juni 2026 pada pukul 14.00 WITA bersama asessor Bapak Sutarjo dan di dampingi oleh tim YDBA mb Adhelia dan Mas Justin$q$, $q$Proses aseesment di tanggal 30 Juni 2026$q$, $q$Koordinasi terkait Link Zoom dengan YDBA Mas Kevin dan Mb Adhel$q$, 735000, null, 36),
  (2026, 6, null, $q$Pendampingan Sertifikasi Halal$q$, $q$RS$q$, $q$Working on it$q$, $q$Fasilitasi Halal (BPJPH)$q$, $q$Kota Bontang$q$, $q$Team LPB, Handrini Rahayuningtyas (Instruktur)$q$, $q$17 Juni 2026$q$, $q$kegiatan :
1. Pendampingan sertifikasi halal 3 UMKM (Serasan Sekate, Kletak Kletik & Dapur Istri Mang Sur)

Result :
1. Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal.
2. Terlaksana proses input data di akun sihalal
3. UMKM yang telah difasilitasi Halal (8 UMKM):
a. Moeda Karya Nusantara
b. 2Nay
c. Oma Eza
d. Pempek Bu Yoppi
e. Serasan Sekate
f. Kletak Kletik
g. Dapur Istri Mang Sur$q$, null, null, 3244700, null, 37),
  (2026, 6, null, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB & Petani Jahe Merah$q$, $q$Juni 2026$q$, $q$Kegiatan :
1. Diskusi dengan petani Jahe Merah
2. Sosialisasi Fasilitasi Pembiayaan di LKM KSPPS Berkah Sejahtera
3. Panen Jahe Merah Pak Parakkasi Bibit awal 18 Kg dengan hasil Panen 50 Kg di umur 6 Bulan
4. Pembahasan terkait Panen Raya Simbolis Petani Jahe Merah bersama pihak CSR di Bulan Juli dengan kondisi tanaman berumur 7 Bulan (merupakan fase terbaik Tanaman Jahe) dimana percobaan Pak Nasruddin panen 3 rumpun mencapai 2,1 Kg (1 Rumpun seberat 719 Gr) dan beliau memiliki 50 Rumpun. Estimasi hasil Panen Pak Nasruddin sejumlah 39 Kg. Bibit awal yang diterima sejumlah 7 Kg.

Result :
1. Terlaksana Diskusi dengan Petani Jahe Merah masih pada proses pengolahan lahan dan akan melakukan penanaman bibit pada Bulan Juli
2. Terlaksana melakukan sosialisasi Fasilitasi Pembiayaan dengan pendaftaran anggota Koperasi sejumlah 6 Orang dan Proses Pengajuan Pembiayaan sebanyak 2 Orang
3. Melakukan pemasaran hasil panen jahe merah kepada UMKM Dapur Jamu Ibu sebanyak 28,5 Kg dengan harga per kilo Rp. 32.000. Total Rp. 912.000$q$, null, null, 488400, null, 38),
  (2026, 6, null, $q$Pelatihan Budidaya Hortikultura (Tanaman Pepaya)$q$, $q$RS$q$, $q$Done$q$, $q$Pelatihan Budidaya Hortikultura (Tanaman Pepaya)$q$, $q$Gedung BPU Desa Martadinata$q$, $q$Instruktur (Bambang Tridaryono), PT. East-West Seed Indonesia & Team LPB$q$, $q$20 Juni 2026$q$, $q$Kegiatan :
1. Pemberian Materi Instruktur : 
a. Pengenalan Karakteristik Tanaman Pepaya
b. Persemaian Tanaman Pepaya
c. Teknis Budidaya Tanaman Pepaya (Pengolahan Tanah Sampai Pengendalian Hama & Penyakit)
d. Teknis Perbanyakan dengan metode Cangkok Pepaya
2. Praktek di lapangan :
a. Identifikasi terkait spesifikasi lahan untuk tanaman Pepaya
b. Pengukuran kandungan tanah (Ph, NPK, Moisture, Fertility) menggunakan alat Soil Detector
c. Praktek melakukan Cangkok Pepaya
3. Diskusi metode Demplot tanaman Pepaya dengan Petani

Result :
1. Terlaksana Pemberian Materi oleh Instruktur yaitu : 
a. Pengenalan Karakteristik Tanaman Pepaya
b. Persemaian Tanaman Pepaya
c. Teknis Budidaya Tanaman Pepaya (Pengolahan Tanah Sampai Pengendalian Hama & Penyakit)
d. Teknis Perbanyakan dengan metode Cangkok Pepaya
2. Terlaksana Praktek bersama Instruktur di lapangan :
a. Identifikasi terkait spesifikasi lahan untuk tanaman Pepaya
b. Pengukuran kandungan tanah (Ph, NPK, Moisture, Fertility) menggunakan alat Soil Detector
c. Praktek melakukan Cangkok Pepaya
3. Terlaksana Diskusi metode Demplot tanaman Pepaya dengan Petani yaitu sistem per Petani mendapatkan Bibit yang telah disemaikan oleh Instruktur. Bibit yang disemaikan terdapat 2 Jenis Varietas yaitu 3 bungkus Pepaya Lovena F1 Cap Panah Merah, dan Pepaya California Bintang Asia.

CSI kegiatan   :3,50 
CSI Materi      : 3,63
CSI Fasilitas   : 3,48
CSI Instruktur : 3,50$q$, null, null, 1000, null, 39),
  (2026, 7, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 Juli 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern

Result : sebanyak 69 UMKM sudah terfasilitasi
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp 5.235.000
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak Rp 9.058.000

YTD : Rp 362.850.500$q$, $q$Beberapa produk UMKM Baru belum masuk di toko retail modern$q$, $q$Melakukan koordinasi dengan UMKM dan membantu terkait kemasan dan perizinan produknya$q$, 104379, null, 40),
  (2026, 7, null, $q$Sertifikasi Halal$q$, $q$MN$q$, $q$Working on it$q$, $q$Sertifikasi Halal$q$, $q$Kantor LPB Pabeta$q$, $q$Ibu Handrini Rahayuningtyas  & Team LPB$q$, $q$1-31 Juli 2026$q$, $q$Kegiatan :
1. Pendampingan sertifikasi halal 2 UMKM Haderah & Mekar Mandiri
Result :
1. Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal.
2. Terlaksana proses input data di akun sihalal
3. UMKM yang telah difasilitasi Halal (10 UMKM):
a. Moeda Karya Nusantara
b. 2Nay
c. Oma Eza
d. Pempek Bu Yoppi
e. Mekar Mandiri
f. Haderah
g. kletak-kletik
h. dapur istri mang sur 
i. Serasan Sekate 
j. Tn. Fisher$q$, $q$10 UMKM belum difasilitasi halal$q$, $q$melakukan koordinasi umkm yang ingin membuat atau memperpanjang halal nya dan mengisi di google form yang sudah di siapkan oleh tim LPB Pabeta dan dilakukan monitoring terkait kelengkapan berkas yang mana nanti akan di kunjungin 5 UMKM setiap bulannya$q$, 3244700, null, 41),
  (2026, 7, null, $q$Kemandirian UMKM$q$, $q$MN$q$, $q$Working on it$q$, $q$Kemandirian UMKM$q$, $q$Kantor LPB Pabeta$q$, $q$Sutarjo, Adit YDBA & Team LPB$q$, $q$1-31 Juli 2026$q$, $q$Kegiatan :
1. Kemandirian UMKM 
Result :
1. Terlaksana proses asessment kemandirian bersama bpk sutarjo via zoom 
2. terlaksana genba di rumah produksi rumah madu kelulut santan 
3. UMKM yang sudah di asessment kemandirian sebanyak 4 UMKM Kuliner 
4. Sumirah,Rejeki 3 Anak, Raja Olah, Rumah Madu Kelulut Santan$q$, $q$2 UMKM belum di asessment kemandirian$q$, $q$melakukan koordinasi dengan UMKM dan mengatur jadwal 1 umkm per bulan yang akan di asessment kemandirian bersama dengan YDBA$q$, 735000, null, 42),
  (2026, 7, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$23 Juli 2026$q$, $q$kegiatan :
1. Pendampingan Intens Budidaya Rumput Laut Visit ke-7
- Kunjungan ke lokasi budidaya rumput laut 

Result :
1. Terlaksana, pendampingan visit ke-7 terkait : 
- Kunjungan ke lokasi rumput laut bapak Sahli N, Adi, arbain (terkena hama lapa-lapa akibat cuaca yang tidak menentu) 
- Memberikan penyerahan bantuan sarana dan prasarana kegiatan di tihi-tihi (jirigen dan tali)$q$, $q$Rumput laut kurang produktif dikarenakan kondisi alam yang buruk$q$, $q$menunggu angin selatan berganti dalam 14 hari kemudian akan dilanjutkan menurunkan bibit rumput laut oleh petani$q$, 7496400, null, 43),
  (2026, 7, null, $q$Pelatihan Branding & Packaging (Advanced)$q$, $q$RM$q$, $q$Done$q$, $q$Pelatihan Branding & Packaging (Advanced)$q$, $q$Ruang serbaguna DIspopar kota bontang$q$, $q$Eko Mashudi (Kepala dispopar kota bontang), Candra Winata (Instruktur), CSR Pama Indo, LPB Pabeta$q$, $q$Juli 2026$q$, $q$Kegiatan:
Hari-1
Penyampaian Materi Pelatihan Meliputi :
1. Mindset
2. Model bisnis & Inovasi
3. Konten & Story Telling
4. Selling System
5. Legalitas & Action Plan
Hari-2
Penyampaian Materi Pelatihan Meliputi :
1. Fondasi Strategis kemasan & Brand DNA
2. Material & Supply Chain
3. Strategi Omnichannel & Kemasan sebagai marketing
4. Risk Management & Budgeting
5. Framework audit kemasan

Result :
Terlaksana Kegiatan pelatihan dan pengisian workbook yang bisa menjadi guidence umkm terkait pengembangan bisnisnya.

CSI kegiatan    : 3,76
CSI Materi        : 3,93
CSI Fasilitas    : 3,62
CSI Instruktur  : 3,82$q$, null, null, 0, null, 44),
  (2026, 7, null, $q$Pelatihan Diversifikasi Produk dan Pemasaran Online$q$, $q$MD$q$, $q$Done$q$, $q$Pelatihan Diversifikasi Produk dan Pemasaran Online$q$, $q$Gedung Indominco Learning Center Desa Santan Tengah, Kec. Marangkayu, Kab. Kutai Kartanegara$q$, $q$Instruktur Jajang Wahid Rahman dan Henny Nurhayati (Co Founder Rajal Olah), Team CSR Pama Indo & Team LPB$q$, $q$28 Juli 2026$q$, $q$Kegiatan:
1. Pemberi Materi Instruktur
a. Pengalengan Buah Dengan Metode Boil Pack
b. Keunggulan Pengalengan Buah Dengan Metode Boil Pack
c.Larutan dan Alat serta bahan Yang di Gunakan Dalam Pengalengan Buah Dengan Metode Boil Pack
d.Tahapan Proses Pengalengan Buah Dengan Metode Boil Pack
e.Faktor Penentuan Keberhasilan dan Penyimpanan
2. Materi Pemasaran Online
a. Memanfaatkan Teknologi Kecerdasan Buatan Untuk Promosi
3. Praktek
a. Proses Pengalengan Buah Nenas Dengan Metode Boil Pack
b. Praktek Penggunaan AI Untuk Promosi Produk
Result :
1. Terlaksana Pemberian Materi Kegiatan Pelatihan Diversifikasi Produk dan Pemasaran Online Oleh Instruktur:
a. Pengalengan Buah Dengan Metode Boil Pack
b. Keunggulan Pengalengan Buah Dengan Metode Boil Pack
c. Larutan dan Alat serta bahan Yang di Gunakan Dalam Pengalengan Buah Dengan Metode Boil Pack
d. Tahapan Proses Pengalengan Buah Dengan Metode Boil Pack
e. Faktor Penentuan Keberhasilan dan Penyimpanan
f. Memanfaatkan Teknologi Kecerdasan Buatan Untuk Promosi
2. Terlaksana Melakukan Praktek Bersama Instruktur:
a. Proses Pengalengan Buah Nenas Dengan Metode Boil Pack
b. Praktek Penggunaan AI Untuk Promosi Produk

CSI kegiatan   :3,86
CSI Materi      : 3,86
CSI Fasilitas   : 3,85
CSI Instruktur : 3,87$q$, $q$18 UMKM mengikuti kegiatan pelatihan, 
semantara itu, beberapa UMKM Lainnya belum 
dapat berpatisipasi karena ada kegiatan.$q$, $q$Melakukan koordinasi dengan UMKM yang belum
 dapat berpartisipasi dan mengirim materi pelatihan 
bagi UMKM yang belum dapat berpartisipasi agar bisa 
belajar secara mandiri serta LPB juga siap untuk mendapingi.$q$, 0, null, 45),
  (2026, 7, null, $q$Temu Rutin$q$, $q$MD$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$17 Juli 2026$q$, $q$kegiatan :
1. Sosialisasi Toko Oleh-Oleh Mitra LPB Pama Bessai Berinta
2, Sosialisasi Pemanfaatan Penggunaan AI
3, Praktik Sederhana Penggunaan AI Dalam Pengembangan Bisnis

Result :
1. Terlaksana Melakukan Sosialisasi Tokoh Oleh-Oleh (Kartika Mart) Bagi UMKM B4inaan LPB Pama Bessai Berinta
2. Terlaksana Sosialisasi Penggunaan AI Untuk Promosi Produk
3. Terlaksana Praktik Sederhana Penggunaan AI
4. 19 UMKM berhasil memanfaatkan AI sebagai media promosi$q$, $q$Sebagian UMKM belum terbiasa(Unfamiliar) dengan aplikasi ai dan belum paham fitur dasar untuk  membuat visual foto produk digital.$q$, $q$Memberikan asistensi langsung di lokasi (hand on guidance)  bimbingan saat sesi berlangsung,serta membagikan materi dan panduan praktis penggunaan AI  ke grup whatsapp mitra umkm setelah kegiatan selesai untuk acuan belajar mandiri di rumah.$q$, 720161, null, 46),
  (2026, 7, null, $q$Pendampingan Ijin Edar Beras Organik & Uji Lab$q$, $q$MD$q$, $q$Done$q$, $q$Pendampingan Ijin Edar Beras Organik dan Uji Lab$q$, $q$Ruangan Beras Organik$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$17 Juli 2026$q$, $q$kegiatan :
1. Pengecekan Administrasi  
2. Pengecekan  Ruangan Produksi Beras Organik Sesuai Dengan SOP 
3. Pengambilan Sampel Beras Organik
4. Pengiriman Beras Organik Ke Lab Mutuagung Lestari.Tbk Kota Bogor
Result :
1. Terlaksana Melakukan Pengecekan Administrasi Borneo Organik Sehat Sejahter (BOSS)
2. Terlaksana  Melakukan Pengecekan Ruangan Pengemasan Beras Oragnik Sesuai Dengan SOP
3. Terlaksana Pengambilan Sampel Beras Organik Yakni Beras Merah Sebanyak 1 Kg
4. Terlaksana Pengiriman Sampel Beras Merah Organik Sebanyak 1 Kg Pada Hari Selasa 21 Juli 2026 Ke Lab Mutuagung Lestari.Tbk Kota Bogor$q$, $q$Data perizinan pada sistem OSS masih terdaftar
 sebagai perorangan,sehingga belum sesuai
 dengan kondisi usaha. Selain itu, nama usaha
 pada OSS masih belum menggunakan
 nama perusahaan$q$, $q$Perlu dilakukan perubahan status menjadi non-perorangan
 serta pembaruan nama usaha menjadi BOSS (Borneo Organik
 Sehat Sejahtera) agar sesuai dengan legalitas dan identitas
 usaha.$q$, 8159700, null, 47),
  (2026, 7, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan$q$, $q$Instruktur, CSR PAMA, CSR IMM, Dinas Kutim, Kepala Desa Teluk Pandan, PPL Teluk Pandan, Siswa SD dan SMP Teluk Pandan Team LPB & UMKM Padi Organik$q$, $q$20 Juli 2026$q$, $q$kegiatan :
1. Instalasi Mesin Pompa air Untuk Mendukung Budidaya Padi Organik
2. Pengolahan  Lahan Tahap Kedua 
3. Tanam Padi Organik.
Result :
1. Terlaksana Melakukan Instalasi Mesin Pompa Air Untuk Mendukung Proses Budidaya Padi Organik.
2. Terlaksana Pengolahan Lahan Tahap Kedua di Lahan Wisata Sawah Teluk Pandan.
3. Terlaksana kegiatan tanam padi organik bersama siswa SD dan SMP Teluk Pandan serta para pemangku kepentingan (stakeholder) di lahan seluas 1,8 hektare. Varietas padi yang ditanam meliputi Mentik Susu, Inpari 32, dan padi hitam. Kegiatan ini bertujuan memberikan edukasi kepada para siswa tentang budidaya padi organik sejak dini serta menumbuhkan kepedulian terhadap pertanian dan ketahanan pangan.$q$, $q$UMKM Padi Organik Desa Suka Damai dan Danau 
Redan Belum Melakukan Pengolahan Lahan, 
karena Musim Kemarau.$q$, $q$Tim LPB tetap Melakukan Pendampingan untuk memastikan 
UMKM tetap melakukan budidaya padi Organik$q$, 3309667, null, 48),
  (2026, 7, null, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB & Petani Jahe Merah$q$, $q$Juli 2026$q$, $q$Kegiatan :
1. Monitoring dan kunjungan lapang penanaman Jahe Merah pada lahan Petani yang telah selesai olah lahan
2. Membuat & mengajukan Proposal kegiatan Panen Jahe Merah kepada Pihak CSR PAMA Indo
3. Fasilitasi Pembiayaan Petani Jahe Merah dalam mendukung proses budidaya ke Koperasi KSPPS Berkah Sejahtera

Result :
1. Sebanyak 8 Orang Petani (Pak Nasruddin, Pak Arif, Pak Rauf, Pak Parakkasi, Pak Imbar, Pak Sukamto, Pak Sugianto, Pak Ponidi) telah melakukan Penanaman pada Lahan yang telah siap, 2 Orang Petani (Pak Usman, Pak Rais) masih menyiapkan lahan dan bibit Jahe disimpan dalam lubang dormansi
2. Proposal kegiatan Panen Jahe Merah sudah di ajukan ke Pihak CSR PAMA INDO dan telah di acc oleh Pak Yasser, dan tinggal menunggu pencairan budget kegiatan.
3. Terfasilitasi 3 orang Petani dalam Pembiayaan yaitu :
a. Pak Usman
b. Pak Rais
c. Pak Parakkasi$q$, $q$2 dari 10 petani binaan (Pak Usman & Pak Rais) belum melakukan penanaman; bibit masih disimpan di lubang dormansi. Karena baru saja membuka lahan baru$q$, $q$Pendampingan intensif & percepatan olah lahan untuk kedua petani, target tanam selesai di awal bulan berikutnya (Agustus 2026)$q$, 488400, null, 49),
  (2026, 8, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 Agustus 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern

Result : sebanyak 75 UMKM sudah terfasilitasi
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp 3.694.000
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak Rp 3.690.550
3. Terlaksana pemasaran sepinggan balikpapan sebanyak Rp. 1.960.000
4. Terlaksana pemasaran koprasi pamandiri sebanyak Rp. 1.820.000

YTD : Rp 374.615.050$q$, $q$Beberapa produk UMKM Baru belum masuk di toko retail modern$q$, $q$Melakukan koordinasi dengan UMKM dan membantu terkait kemasan dan perizinan produknya$q$, 104379, null, 50),
  (2026, 8, null, $q$Sertifikasi Halal$q$, $q$MN$q$, $q$Working on it$q$, $q$Sertifikasi Halal$q$, $q$Kantor LPB Pabeta$q$, $q$Ibu Dewi Setia Lestari  & Team LPB$q$, $q$1-31 Agustus 2026$q$, $q$Kegiatan :
1. Pendampingan sertifikasi halal 3 UMKM (Warung 3 R, Rizky Bahara, & Dapur Mabkyu Retno)
Result :
1. Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal.
2. Terlaksana proses input data di akun sihalal
3. UMKM yang telah difasilitasi Halal (13 UMKM):
a. Moeda Karya Nusantara
b. 2Nay
c. Oma Eza
d. Pempek Bu Yoppi
e. Mekar Mandiri
f. Haderah
g. kletak-kletik
h. dapur istri mang sur 
i. Serasan Sekate 
j. Tn. Fisher 
k. Warung 3 R
l. Risky Bahara
m. Dapur Mbakyu Retno$q$, $q$7 UMKM belum difasilitasi halal$q$, $q$melakukan koordinasi umkm yang ingin membuat atau memperpanjang halal nya dan mengisi di google form yang sudah di siapkan oleh tim LPB Pabeta dan dilakukan monitoring terkait kelengkapan berkas yang mana nanti akan di kunjungin 5 UMKM setiap bulannya$q$, 61700, null, 51),
  (2026, 8, null, $q$Kemandirian UMKM$q$, $q$MN$q$, $q$Working on it$q$, $q$Kemandirian UMKM$q$, $q$Rumah UMKM Pempek Yuk Unie Bontang$q$, $q$Sutarjo, Adit YDBA & Team LPB$q$, $q$28 Agustus 2026$q$, $q$Kegiatan :
1. Kemandirian UMKM 
Result :
1. Terlaksana proses asessment kemandirian bersama bpk sutarjo via zoom 
2. terlaksana genba di rumah produksi Pempek Yuk Unie Bontang 
3. UMKM yang sudah di asessment kemandirian sebanyak 5 UMKM Kuliner 
4. Sumirah,Rejeki 3 Anak, Raja Olah, Rumah Madu Kelulut Santan dan Pempek Yuk Unie$q$, $q$1 UMKM belum di asessment kemandirian$q$, $q$melakukan koordinasi dengan UMKM dan mengatur jadwal 1 umkm per bulan yang akan di asessment kemandirian bersama dengan YDBA$q$, 0, null, 52),
  (2026, 8, null, $q$Temu Rutin$q$, $q$MD$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$19 Agustus 2026$q$, $q$kegiatan :
1. Sosialisasi Siprofil 
2, Sosialisasi Pemanfaatan Penggunaan AI

Result :
1. Terlaksana Melakukan Sosialisasi Penggunaan Siprofil bagi UMKM Binaan, agar UMKM lebih mudah dalam mengupdate Omzet tiap bulannya 
2.Terlaksana Praktik Sederhana Penggunaan AI, 15 UMKM berhasil memanfaatkan AI sebagai media promosi$q$, $q$Belum seluruh UMKM Binaan melakukan pembaruan data Omzet melalui S-Profil karena masih terdapat UMKM yang belum memahami cara penggunaan dan pengisian S-Profil.$q$, $q$Tim LPB Melakukan koordinasi melalu grup mitra terkait penggunaan S-Profil.$q$, 1149866, null, 53),
  (2026, 8, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$27 Agustus 2026$q$, $q$kegiatan :
1. Pendampingan Intens Budidaya Rumput Laut Visit ke-8
- Kunjungan ke lokasi budidaya rumput laut 

Result :
1. Terlaksana, pendampingan visit ke-8 terkait : 
- Kunjungan ke lokasi rumput laut bapak muslimin dan bapak indra ( bibit rumput laut terhitung sedikit) 
- Sharing Knowladge terkait produk turunan yang berdaya tahan lama bersama owner Raja Olah ke UMKM Tihi-Tihi 
- Pemesanan produk rumput laut putih untuk umkm kuliner di kota bontang$q$, $q$Bibit rumput laut dalam ketersediaan yang kurang cukup untuk petani$q$, $q$melakukan pembibitan 2 hingga 4 kali lagi agar bisa memenuhi semua jalur petani diperkiraan hingga akhir agustus 2026$q$, 5828400, null, 54),
  (2026, 8, null, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB, Petani Jahe Merah, Instruktur Pak Hartanto$q$, $q$Agustus 2026$q$, $q$Kegiatan :
1. Panen Perdana Bersama Jahe Merah di lahan Kelompok Tani Hutan (KTH) Karya Bersama Polmas milik Pak Nasruddin, dihadiri oleh PT Indominco Mandiri, CSR PAMA Indo, Perangkat Desa, PPL Kehutanan, dan UMKM Dapur Jamu Ibu, sekaligus penandatanganan MoU jual beli hasil panen
2. Seremonial penyerahan bantuan bibit Jahe Merah dari PT Pamapersada Nusantara Site Indo kepada petani KTH Karya Bersama Polmas
3. Pendampingan Monitoring lahan demplot Jahe Merah bersama Instruktur Pak Hartanto (praktisi asal Tapin, Kalimantan Selatan) didampingi Tim LPB PAMA Bessai Berinta

Result :
1. Panen Perdana Bersama telah terlaksana pada tanggal 10 Agustus 2026 di lahan Pak Nasruddin, dihadiri oleh Bapak Agung (PT Indominco Mandiri), Bapak Sandi Chrisma Wardhana (CSR PAMA Indo), perwakilan Perangkat Desa, dan Ibu Endang Mustinah (PPL Kehutanan). Telah dilaksanakan penandatanganan MoU antara petani binaan LPB dengan UMKM Dapur Jamu Ibu selaku mitra yang siap menyerap hasil panen Jahe Merah
2. Terserahkan bantuan bibit Jahe Merah sebanyak 135 Kg dari PT Pamapersada Nusantara Site Indo kepada petani KTH Karya Bersama Polmas guna mendukung keberlanjutan budidaya pada musim tanam berikutnya
3. Kegiatan monitoring lahan telah terlaksana pada tanggal 30 Agustus 2026, dengan mengunjungi 10 (sepuluh) titik lahan demplot Jahe Merah milik petani, guna melihat perkembangan tanaman serta memberikan arahan teknis budidaya sesuai standar pada saat pelatihan$q$, $q$Berdasarkan hasil monitoring lahan bersama Instruktur Pak Hartanto, ditemukan bahwa pada musim kemarau kelembaban tanah pada lahan Jahe Merah menurun, sehingga rimpang yang telah ditanam berisiko mengalami gembos (kopong/tidak padat) apabila tidak segera ditangani$q$, $q$1. Petani disarankan untuk memberikan mulsa alang-alang di sekitar tanaman guna menjaga kelembaban tanah dan mengurangi penguapan air akibat cuaca kemarau
2. Petani disarankan untuk meningkatkan interval/frekuensi penyiraman selama musim kemarau, agar kondisi tanah tetap lembab dan pertumbuhan rimpang Jahe Merah tetap optimal$q$, 0, null, 55),
  (2026, 8, null, $q$Pendampingan Optimalisasi Intensif Branding dan Akses Pasar Produk Aren$q$, $q$RS$q$, $q$Working on it$q$, $q$Pendampingan Optimalisasi Intensif Branding dan Akses Pasar Produk Aren (Toko Pusat Oleh-Oleh Kandolo)$q$, $q$Desa Kandolo$q$, $q$Team LPB, Petani Jahe Merah, Instruktur Pak Hartanto$q$, $q$Agustus 2026$q$, $q$Kegiatan :
1. Pembersihan bangunan, rak, dan etalase Rumah Pajang, dilaksanakan pada tanggal 15 Agustus 2026
2. Perbaikan plafon bangunan yang sebelumnya bocor oleh Bapak Jabir, dilaksanakan pada tanggal 30 Agustus 2026
3. Pengecatan garis list interior (kombinasi warna teal dan emas), pemasangan spanduk, dan backdrop identitas "Pusat Oleh-Oleh Kandolo", dilaksanakan pada tanggal 26 Agustus 2026

Result :
1. Bangunan Rumah Pajang bersih dan tertata, rak dan etalase siap digunakan untuk display produk
2. Plafon telah diperbaiki dan tidak lagi bocor, kondisi bangunan lebih layak dan aman digunakan
3. Identitas visual toko mulai terbentuk melalui garis list warna khas Madani Sejahtera Mart, spanduk, dan backdrop yang telah terpasang$q$, $q$Belum ada sosialisasi kepada UMKM Binaan Wilayah Kandolo terkait mekanisme titip/jual produk di toko Madani Sejahtera Mart$q$, $q$Akan dijadwalkan sosialisasi ke UMKM Binaan sebelum toko beroperasi$q$, 0, null, 56),
  (2026, 8, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan, Suka Damai dan Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$20 Juli 2026$q$, $q$kegiatan :
1. Monitoring Perkembangan Tanaman Padi Organik di Lahan Bapak Kondo dan Lahan Wisata Sawah Desa Teluk Pandan 
2. Diskusi Terkait Sistem Pengairan Lahan Padi Organik di Desa Teluk Pandan
3. Diskusi Terkait Persiapan Sertifikasi Lahan Padi Organik 
Result :
1. Terlaksana melakukan monitoring perkembangan organik dengan luas lahan secara Keseluruhan 1,8 Ha, dengan usia padi 40 hari setelah tanam 
2. Terlaksana Melakukan diskusi terkait sistem pengairan lahan padi organik bersama UMKM Padi Organik.
3. Terlaksana melakukan diskusi terkait persiapan sertifikasi lahan padi organik, yang dilaksana pada bulan oktober 2026, UMKM Padi organik bersama Tim LPB akan melakukan persiapan tempat dan administrasi dalam mendukung kegiatan sertifikasi padi organik.$q$, $q$1. Berdasarkan monitoring perkembang tanaman padi organik, pertumbuhan kurang optimal hal ini dikarenakan musim kemaru sehingga sumber air yang menjadi sumber pengairan lahan padi organik sudah berkurang sehingga tidak bisa melakukan pengeairan.

2. Lahan Padi Organik Milik Bapak Amin di Desa Suka Damai dan Lahan Padi Organik Desa Danau Redan Belum Melakukan Pengolahan Lahan Karena Masih Menunggu Curah Hujan.$q$, $q$Tim LPB terus melakukan pendampingan budidaya padi organik serta diskusi dengan UMKM Padi Organik dalam mengatasi kekurangan air dengnan menggunakan agrigel agar tanaman padi tetap tumbuh optimal.$q$, 871167, null, 57),
  (2026, 9, null, $q$Kemandirian UMKM$q$, $q$MN$q$, $q$Done$q$, $q$Kemandirian UMKM$q$, $q$Rumah UMKM Ratu Food - Dwi Listiani$q$, $q$Sutarjo, Adit YDBA & Team LPB$q$, $q$Januari - September 2026$q$, $q$Kegiatan :
1. Kemandirian UMKM sebanyak 6 UMKM 
Result :
1. Terlaksana proses asessment kemandirian bersama bpk sutarjo via zoom 
2. terlaksana genba di rumah produksi Ratu Food - Dwi Listiani Bontang 
3. UMKM yang sudah di asessment kemandirian sebanyak 6 UMKM Kuliner 
4. Sumirah,Rejeki 3 Anak, Raja Olah, Rumah Madu Kelulut Santan, Pempek Yuk Unie dan Ratu Food$q$, null, null, 8500, $q$8500
sudah di trf ke rek YBDA$q$, 58),
  (2026, 9, null, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kampung Nelayan Tihi-Tihi Kel,Bontang Lestari$q$, $q$Team LPB & UMKM All Sektor$q$, $q$26 September 2026$q$, $q$kegiatan :
1. Pendampingan Intens Budidaya Rumput Laut Visit ke-9
- Kunjungan ke lokasi budidaya rumput laut 

Result :
1. Terlaksana, pendampingan visit ke-9 terkait : 
- Kunjungan ke lokasi rumput laut bapak samal dan bapak indra ( baru penurunan bibit) 
- Sharing persiapan pelatihan optimalisasi produksi melalui kondisi alam bersama UMKM 
- Pemesanan produk rumput laut putih untuk umkm kuliner di kota bontang$q$, $q$Penurunan bibit baru$q$, $q$melakukan pembibitan untuk mengejar moment kenaikan harga rumput laut yang sekarang Rp.28.000$q$, 5828400, null, 59),
  (2026, 9, null, $q$Sertifikasi Halal$q$, $q$MN$q$, $q$Working on it$q$, $q$Sertifikasi Halal$q$, $q$Kantor LPB Pabeta$q$, $q$Ibu Dewi Setia Lestari  & Team LPB$q$, $q$1-30 September 2026$q$, $q$Kegiatan :
1. Pendampingan sertifikasi halal 3 UMKM (Syarifuddin, Intan dan Berkah Usaha)
Result :
1. Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal.
2. Terlaksana proses input data di akun sihalal
3. UMKM yang telah difasilitasi Halal (13 UMKM):
a. Moeda Karya Nusantara
b. 2Nay
c. Oma Eza
d. Pempek Bu Yoppi
e. Mekar Mandiri
f. Haderah
g. kletak-kletik
h. dapur istri mang sur 
i. Serasan Sekate 
j. Tn. Fisher 
k. Warung 3 R
l. Risky Bahara
m. Dapur Mbakyu Retno
n. Berkah Usaha
o. Syarifuddin
p. Intan$q$, $q$4 UMKM belum difasilitasi halal$q$, $q$melakukan koordinasi umkm yang ingin membuat atau memperpanjang halal nya dan mengisi di google form yang sudah di siapkan oleh tim LPB Pabeta dan dilakukan monitoring terkait kelengkapan berkas yang mana nanti akan di kunjungin 4 UMKM setiap bulannya$q$, 2109700, null, 60),
  (2026, 9, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-30 September 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern
3. Koprasi Pamandiri

Result : sebanyak 81 UMKM sudah terfasilitasi
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp 7.879.000
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak Rp 1.743.750
3. Terlaksana pemasaran koprasi pamandiri sebanyak Rp. 160.000

YTD : Rp 384.397.800$q$, $q$Beberapa produk sudah masuk ajuan ke toko retail$q$, $q$administrasi produk sudah masuk ke HO Era Mart Samarinda dan masih di cek untuk kelengkapan dokumennya$q$, 4159879, null, 61),
  (2026, 9, null, $q$Pelatihan People Management (HRD)$q$, $q$RS$q$, $q$Done$q$, $q$Pelatihan People Management (HRD)$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Instruktur (Seprinaldi), Team CSR Pama Indo & Team LPB$q$, $q$29 September 2026$q$, $q$Kegiatan :
1, Rekrument yang tepat
2, Komunikasi Efektif dan Kepemimpinan
3, KPI
4, Regulation dan Remuneration
5, Simulasi OCAI

Result :
1, Terlaksana Pelatihan People Management (HRD) yang dihadiri oleh16 UMKM yang sudah memiliki karyawan ditempat usahanya. 

CSI kegiatan   : 3,87
CSI Materi      : 3,88
CSI Fasilitas   : 3,86
CSI Instruktur : 3,89$q$, $q$Permasalahan UMKM Terkait pengelolaan karyawan di tempat usaha berbeda-beda sesuai dengan kondisi usaha masing-masing sehingga penerapan materi pelatihan memerlukan penanganan yang spesifik$q$, $q$Melaksanakan program pendampingan berkelanjutan pada tahun 2027 yang disesuaikan dengan permasalahan dan kebutuhan masing-masing UMKM Binaan.$q$, 24000, null, 62),
  (2026, 9, null, $q$Temu Rutin$q$, $q$MD$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor Desa Santan Tengah$q$, $q$Team LPB & UMKM All Sektor$q$, $q$21 September 2026$q$, $q$kegiatan :
1. Pengumuman Juara Lomba Business Plan Terkait Produk Manisan Buah 
2, Diskusi Terkait Keberlanjutan Produk Manisan Buah 
3, Diskusi Rencana Program Tahun 2027

Result :
1. Terlaksana Melakukan Pengumunan Juara Lomba  Business Plan dengan mendapatkan hadi Alat ukur kemanisan, kemasan dan Ph.
2.Terlaksana diskusi produk manisan buah, 4 UMKM berkomitmen melakukan produksi manisan buah di bualan Oktober 2026.
3. Terlaksana diskusi rencana program tahun 2027, dengan salah satu agendan programnya, UMKM Santan mengharapakan kegiatan Banchmark ke rumah produksi UMKM Bontang.$q$, $q$Beberapa UMKM Kuliner santan belum terfasilitasi NIB$q$, $q$Melakukan pendampingan pembuatan NIB bagi UMKM Binaan$q$, 1577161, null, 63),
  (2026, 9, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan, Suka Damai dan Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$12 September 2026$q$, $q$kegiatan :
1. Monitoring Perkembangan Tanaman Padi Organik di Lahan Bapak Kondo dan Lahan Wisata Sawah Desa Teluk Pandan 
2. Instalasi Pipa Saluran lahan padi organik di wisata teluk pandan
3. Diskusi terkait keberlanjutan budidaya padi organik dan persiapan sertifikasi bulan oktober tahun 2026
Result :
1. Terlaksana melakukan monitoring perkembangan organik dengan luas lahan secara Keseluruhan 1,98 Ha, dengan usia padi 70 hari setelah tanam, dengan hasil pertumbuhan padi organik belum optimal (gagal panen), karena kekeringan.
2. Terlaksana Melakukan Instalasi Pipa Saluran lahan padi organik di wisata teluk pandan.
3. Terlaksana melakukan diskusi terkait keberlanjutan budidaya padi organik dan persiapan sertifikasi lahan padi organik, yang dilaksana pada tanggal 14 oktober 2026, UMKM Padi organik bersama Tim LPB akan melakukan persiapan tempat dan administrasi dalam mendukung kegiatan sertifikasi padi organik.$q$, $q$1. Berdasarkan monitoring perkembang tanaman padi organik, pertumbuhan kurang optimal hal ini dikarenakan musim kemaru sehingga sumber air yang menjadi sumber pengairan lahan padi organik sudah berkurang sehingga tidak bisa melakukan pengeairan.

2. Lahan Padi Organik Milik Bapak Amin di Desa Suka Damai dan Lahan Padi Organik Desa Danau Redan Belum Melakukan Pengolahan Lahan Karena Masih Menunggu Curah Hujan.$q$, $q$Tim LPB berkolaborasi dengan pemerintah Desa melakukan pemasangan pipa di wisata sawah teluk pandan$q$, 1147167, null, 64),
  (2026, 9, null, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Done$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB, Petani Jahe Merah, Instruktur Pak Hartanto$q$, $q$September 2026$q$, $q$Kegiatan :
1. Evaluasi dan review menyeluruh terhadap seluruh tahapan pendampingan Budidaya Jahe Merah MT 2 bersama anggota Kelompok Tani Hutan (KTH) Karya Bersama Polmas, mencakup penyiapan lahan, penerapan SOP budidaya, hasil monitoring bersama instruktur praktisi, keberhasilan panen perdana, hingga kepastian rantai pasok melalui MoU dengan UMKM Dapur Jamu Ibu
2. Penyusunan rencana keberlanjutan (sustainability plan) program Budidaya Jahe Merah pasca pendampingan intensif empat kali kunjungan
3. Pengujian mutu hasil panen Jahe Merah di laboratorium untuk mengukur kandungan 6-Gingerol sebagai penanda kualitas rimpang

Result :
1. Kegiatan review/evaluasi telah terlaksana pada 16 September 2026. Tim LPB PAMA Bessai Berinta bersama anggota KTH Karya Bersama Polmas meninjau kembali perkembangan budidaya sejak Visit 1 hingga Visit 3. Hasil evaluasi menunjukkan adanya peningkatan kapasitas teknis serta komitmen yang kuat dari para petani binaan
2. Telah dirumuskan rencana strategis keberlanjutan maupun program pembinaan kedepan untuk KTH Karya Bersama Polmas. Contoh seperti : Pelatihan Persiapan Sertifikasi Prima 3 maupun Pendampingan Sertifikasi Prima 3 dan juga Fasilitasi Pemasaran untuk Hasil Panen Komoditi Pertanian. 
3. Hasil uji laboratorium menunjukkan kandungan 6-Gingerol pada rimpang Jahe Merah hasil panen petani binaan sebesar 0,89%, sebagai indikator mutu yang mendukung kesiapan produk untuk diserap mitra pemasaran maupun pabrik jamu herbal$q$, $q$Musim kemarau menyebabkan sumber air di sekitar lahan tidak mencukupi kebutuhan penyiraman tanaman Jahe Merah, sehingga petani terpaksa membeli air menggunakan tandon secara mandiri guna menjaga kelembaban tanah dan keberlangsungan tanaman$q$, $q$Tim LPB bersama petani akan mengkaji opsi penyediaan sumber air alternatif yang lebih berkelanjutan untuk musim kemarau berikutnya yaitu dengan melakukan penampungan air hujan serta mendorong penerapan mulsa alang-alang secara konsisten di seluruh lahan guna mengurangi frekuensi dan volume kebutuhan air selama musim kemarau$q$, 900, null, 65),
  (2026, 9, null, $q$Pendampingan Optimalisasi Intensif Branding dan Akses Pasar Produk Aren$q$, $q$RS$q$, $q$Done$q$, $q$Pendampingan Optimalisasi Intensif Branding dan Akses Pasar Produk Aren (Toko Pusat Oleh-Oleh Kandolo)$q$, $q$Desa Kandolo$q$, $q$Team LPB, UMKM Kandolo$q$, $q$September 2026$q$, $q$Kegiatan :
1. Sosialisasi kepada UMKM Binaan Wilayah Kandolo mengenai mekanisme titip/jual produk di Madani Sejahtera Mart, mencakup skema konsinyasi maupun beli-putus, kesepakatan harga, dan alur pembayaran
2. Sosialisasi penggunaan Aplikasi Kartika Mart kepada karyawan yang bertugas menjaga toko, sebagai sistem pencatatan transaksi dan kasir Madani Sejahtera Mart
3. Penataan dan display produk UMKM Binaan pada rak dan etalase Madani Sejahtera Mart
4. Madani Sejahtera Mart mulai beroperasi dan melayani pengunjung

Result :
1. UMKM Binaan telah memahami dan menyepakati mekanisme titip/jual produk di Madani Sejahtera Mart, sehingga siap menitipkan produknya ke toko
2. Karyawan toko mampu mengoperasikan Aplikasi Kartika Mart untuk mencatat transaksi penjualan secara mandiri
3. Produk UMKM Binaan (kerupuk, olahan aren, dan oleh-oleh lainnya) telah tertata rapi di rak dan etalase toko
4. Madani Sejahtera Mart resmi mulai beroperasi menerima pengunjung dan transaksi harian$q$, $q$Grand Opening resmi Madani Sejahtera Mart belum dilaksanakan; operasional saat ini masih berjalan dalam skala terbatas (masa uji pasar)$q$, $q$Akan dijadwalkan pelaksanaan Grand Opening resmi setelah masa uji pasar dan akan dilaksanakan pada bulan oktober$q$, null, null, 66),
  (2026, 10, null, $q$Sertifikasi Halal$q$, $q$RS$q$, $q$Done$q$, $q$Sertifikasi Halal$q$, $q$Kantor LPB Pabeta$q$, $q$Ibu Dewi Setia Lestari, Handrini dan Indah Purnama Sari  & Team LPB$q$, $q$01 Februari -30 Oktober 2026$q$, $q$Kegiatan :
1. Pendampingan sertifikasi halal 20 UMKM
Result :
1. Terlaksana Proses Verifikasi alat dan bahan serta dapur produksi oleh pendamping halal.
2. Terlaksana proses input data di akun sihalal
3. UMKM yang telah difasilitasi Halal (20 UMKM):
a. Moeda Karya Nusantara
b. 2Nay
c. Oma Eza
d. Pempek Bu Yoppi
e. Mekar Mandiri
f. Haderah
g. kletak-kletik
h. dapur istri mang sur 
i. Serasan Sekate 
j. Tn. Fisher 
k. Warung 3 R
l. Risky Bahara
m. Dapur Mbakyu Retno
n. Berkah Usaha
o. Syarifuddin
p. Intan
q. Dapur Jamu Ibu
r. Qisbelian
s. Sekar Wangi
t. Lestari Wijaya$q$, null, null, 61700, null, 67),
  (2026, 10, null, $q$Pendampingan Sertifikasi Organik Aren$q$, $q$RS$q$, $q$Done$q$, $q$Pendampingan Perpanjangan Sertifikasi Organik Aren$q$, $q$Kebun Aren Sumirah, Devi Yuliana, Siti Nurina & Sitti Rahma Desa Kandolo, Kec. Teluk Pandan, Kab. Kutai Timur$q$, $q$UMKM Aren, Alif Khalifah (Instruktur Sertifikasi Organik), & Tim LPB$q$, $q$15-16 Oktober 2026$q$, $q$Kegiatan :
1. Penjelasan Alur dan Tujuan Audit Sertifikasi Organik
2. Pemeriksaan Kelengkapan Dokumen Sertifikasi Organik
3. Kunjungan Lapangan
4. Sidang Internal Dengan Instruktur Sertfikasi Terkait Hasil dan Temuan di Lapangan

Result :
1. Terlaksana Melakukan Kegiatan Sertifikasi Organik di Kebun Aren Sumirah, Devi Yuliana, Siti Nurina & Sitti Rahma Dengan Total luas lahan 5 Ha dan Hasil Petani Masih Komitmen Pada Budidaya Aren Organik, dan tidak ada temuan mayor maupun minor yang menjadi catatan untuk sertifikat organik aren. Semua dokumen yang dibutuhkan telah terkirim
2. CSI Pendampingan 4,0 ; CSI Instruktur : 4,0$q$, null, $q$Terlaksana dan Terkirim Ke Inofice$q$, null, null, 68),
  (2026, 10, null, $q$Optimalisasi Produksi melalui Teknik Budidaya sesuai dengan kondisi lingkungan$q$, $q$MN$q$, $q$Done$q$, $q$Pelatihan Optimalisasi Produksi melalui Teknik Budidaya sesuai dengan kondisi lingkungan$q$, $q$BPU Kampung Nelayan Tihi-Tihi$q$, $q$Instruktur (Dewi Embong Bulan), Universitas Mulawarman$q$, $q$09 Oktober 2026$q$, $q$Kegiatan :
1. Materi Budidaya Rumput Laut Berstandart SNI dengan Perlakuan Melihat Kondisi Lingkungan
2. Materi Penganggulangan Serangan Hama dan Kondisi Alam
3. Praktik Pengambilan Sample Kualitas Air 

Result :
1. Terlaksana Pelatihan Optimalisasi Produksi melalui Teknik Budidaya sesuai dengan kondisi lingkungan yang dihadiri oleh18 UMKM Perikanan Tihi-Tihi.
2. Praktik Kondisi Kualitas Air di Tihi-Tihi :
a. Suhu : 31
b. Salinitas : - ppt (alat eror)
c. PH :  7,8
d. Arus : - (keterbatasan alat)
e. Kedalaman rumput laut : 2 meter

CSI kegiatan   : 3,88
CSI Materi      : 3,85
CSI Fasilitas   : 3,91
CSI Instruktur : 3,90$q$, $q$UMKM terkendala di peralatan uji kualitas air sehingga belum bisa membaca secara keseluruhan tentang potensi hama yang akan menyerah rumput laut$q$, $q$Melaksanakan program pendampingan berkelanjutan pada tahun 2027 yang disesuaikan dengan permasalahan UMKM$q$, 16000, null, 69),
  (2026, 10, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 Oktober 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern
3. Koprasi Pamandiri
4. Fasilitasi pemasaran galeri sepinggan balikpapan 

Result : sebanyak 85 UMKM sudah terfasilitasi
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp 6.471.500
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak Rp 1.710.000
3. Terlaksana pemasaran koprasi pamandiri sebanyak Rp. 1.820.000
4. Terlaksana pemasaran galeri sepinggan balikpapan sebanyak Rp. 7.005.000

YTD : Rp  401.404.300$q$, $q$Belum mengirimkan sample produk ke Era Fresh HO Samarinda$q$, $q$Menunggu respon dari pihak Era Fresh HO Samarinda (Ibu Masrah) terkait jumlah produk dan alamat kantor terbaru$q$, 921167, null, 70),
  (2026, 10, null, $q$Expo HUT Kutim 2026$q$, $q$MN$q$, $q$Done$q$, $q$Expo HUT Kutim 2026$q$, $q$Lapangan Heliped Bukit Pelangi Kota Sangatta$q$, $q$Team CSR PAMA INDO, CSR KPCS, LPB Pabeta, LPB Pabanet, LKM, UMKM Mitra Binaan$q$, $q$12-18 Oktober 2026$q$, $q$Kegiatan :
1. Promosi brand UMKM Binaan 
2. Fasilitasi pemasaran 
3. Pengenalan produk unggulan 

Result : sebanyak 20 UMKM sudah terfasilitasi (Kuliner, pertanian,Rumput Laut)
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp 2.167.500$q$, null, null, 0, null, 71),
  (2026, 10, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan, Suka Damai dan Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$07 Oktober 2026$q$, $q$kegiatan :
1. Melakukan persiapan sertifikasi lahan padi organik melalui pengecekan kondisi lahan, kelengkapan administrasi, sarana dan prasarana, serta kesesuaian penerapan SOP budidaya dan pascapanen.
2. Melakukan diskusi bersama petani terkait persiapan musim tanam berikutnya.

Result :
1. Teridentifikasinya kebutuhan perbaikan dan kelengkapan lahan sebagai tindak lanjut persiapan sertifikasi organik.
2. Petani memahami tahapan persiapan lahan sebelum penanaman, khususnya pentingnya pengecekan pH tanah dan pemberian pupuk dasar organik agar memperbaiki struktur tanah.$q$, $q$Terjadinya gagal panen pada lahan padi organik Desa Teluk Pandan akibat waktu tanam yang bertepatan dengan musim kemarau sehingga ketersediaan air tidak mencukupi kebutuhan tanaman.$q$, $q$Melakukan penyesuaian kalender tanam bersama petani berdasarkan pola musim dan ketersediaan air agar fase pertumbuhan padi tidak bertepatan dengan puncak musim kemarau.$q$, 921167, null, 72),
  (2026, 10, null, $q$Pendampingan Sertifikasi Padi Organik$q$, $q$MD$q$, $q$Done$q$, $q$Pendampingan Sertifikasi Padi Organik$q$, $q$Desa Danau Redan, Desa Suka Damai dan Desa Teluk Pandan, Kec. Teluk Pandan, Kab. Kutai Timur$q$, $q$UMKM Padi Organik, Alif Khalifah (Instruktur Sertifikasi Organik), & Tim LPB$q$, $q$14-16 Oktober 2026$q$, $q$Kegiatan :
1. Penjelasan Alur dan Tujuan Audit Sertifikasi Organik
2. Pemeriksaan Kelengkapan Dokumen Sertifikasi Organik
3. Kunjungan Lapangan
4. Sidang Internal Dengan Instruktur Sertfikasi Terkait Hasil dan Temuan di Lapangan

Result :
1. Terlaksana Melakukan Kegiatan Sertifikasi Organik di lahan Bapak Rasyid, Bapak Biding, Bapak Amin, Bapak Syahrani, Bapak Marsuki, Bapak Kondo, Bapak Ruslan dan Bapak Kordin Dengan Total Luas Lahan 4,91 Ha, Dengan Hasil Petani Masih Komitmen Pada Budidaya Padi Organik, dan ada beberapa temuan yang dikategorikan temuan minor yang menjadi bahan evaluasi dan perbaikan. Semua dokumen yang dibutuhkan telah terkirim
2. CSI Pendampingan 4,0 ; CSI Instruktur : 4,0$q$, $q$Pada saat kegiatan sertifikasi padi organik ditemukan ketidaksesuaian terhadap SOP budidaya padi organik, yaitu adanya aktivitas pembakaran lahan pada lahan padi organik milik Bapak Amin.$q$, $q$Melakukan evaluasi dan pembinaan kepada petani terkait temuan pembakaran lahan serta membuat surat pernyataan komitmen untuk tidak mengulangi tindakan tersebut dan senantiasa mematuhi SOP budidaya padi organik.$q$, 0, null, 73),
  (2026, null, $q$April - Oktober 2026$q$, $q$Pendampingan Budidaya Jahe Merah Musim Tanam 2 (MT 2)$q$, $q$RS$q$, $q$Done$q$, $q$Pendampingan Budidaya Jahe Merah MT 2$q$, $q$Desa Suka Rahmat$q$, $q$Team LPB, Petani Jahe Merah, Instruktur Pak Hartanto & 10 Petani$q$, $q$April - Oktober 2026$q$, $q$Kegiatan :
1. Drop Benih Jahe Merah sebanyak 60 KG
2. Drop Fungisida dan juga bahan pembuatan POC (M-88, Ragi Tempe, Kotoran Hewan Sapi) untuk pemupukan pada budidaya jahe merah 
3. Sosialisasi Fasilitasi Pembiayaan di LKM KSPPS Berkah Sejahtera
4. Panen Jahe Merah Pak Parakkasi Bibit awal 18 Kg dengan hasil Panen 50 Kg di umur 6 Bulan
5. Pembahasan terkait Panen Raya Simbolis Petani Jahe Merah bersama pihak CSR di Bulan Juli dengan kondisi tanaman berumur 7 Bulan (merupakan fase terbaik Tanaman Jahe) dimana percobaan Pak Nasruddin panen 3 rumpun mencapai 2,1 Kg (1 Rumpun seberat 719 Gr) dan beliau memiliki 50 Rumpun. Estimasi hasil Panen Pak Nasruddin sejumlah 39 Kg. Bibit awal yang diterima sejumlah 7 Kg.
6. Fasilitasi Pembiayaan Petani Jahe Merah dalam mendukung proses budidaya ke Koperasi KSPPS Berkah Sejahtera
7. Panen Perdana Bersama Jahe Merah di lahan Kelompok Tani Hutan (KTH) Karya Bersama Polmas milik Pak Nasruddin, dihadiri oleh PT Indominco Mandiri, CSR PAMA Indo, Perangkat Desa, PPL Kehutanan, dan UMKM Dapur Jamu Ibu, sekaligus penandatanganan MoU jual beli hasil panen
8. Seremonial penyerahan bantuan bibit Jahe Merah dari PT Pamapersada Nusantara Site Indo kepada petani KTH Karya Bersama Polmas
9. Pendampingan Monitoring lahan demplot Jahe Merah bersama Instruktur Pak Hartanto (praktisi asal Tapin, Kalimantan Selatan) didampingi Tim LPB PAMA Bessai Berinta
10. Evaluasi dan review menyeluruh terhadap seluruh tahapan pendampingan Budidaya Jahe Merah MT 2 bersama anggota Kelompok Tani Hutan (KTH) Karya Bersama Polmas, mencakup penyiapan lahan, penerapan SOP budidaya, hasil monitoring bersama instruktur praktisi, keberhasilan panen perdana, hingga kepastian rantai pasok melalui MoU dengan UMKM Dapur Jamu Ibu
11. Penyusunan rencana keberlanjutan (sustainability plan) program Budidaya Jahe Merah pasca pendampingan intensif empat kali kunjungan
12. Pengujian mutu hasil panen Jahe Merah di laboratorium untuk mengukur kandungan 6-Gingerol sebagai penanda kualitas rimpang

Result :
1. Terlaksana Drop Benih Jahe Merah sebanyak 60 Kg 
2. Terlaksana Drop Fungisida dan juga bahan pembuatan POC (M-88, Ragi Tempe, Kotoran Hewan Sapi) untuk pemupukan pada budidaya jahe merah 
3. Terlaksana melakukan sosialisasi Fasilitasi Pembiayaan dengan pendaftaran anggota Koperasi sejumlah 6 Orang dan Proses Pengajuan Pembiayaan sebanyak 2 Orang
4. Melakukan pemasaran hasil panen jahe merah kepada UMKM Dapur Jamu Ibu sebanyak 28,5 Kg dengan harga per kilo Rp. 32.000. Total Rp. 912.000
5. Terfasilitasi 3 orang Petani dalam Pembiayaan yaitu :
a. Pak Usman
b. Pak Rais
c. Pak Parakkasi
6. Panen Perdana Bersama telah terlaksana pada tanggal 10 Agustus 2026 di lahan Pak Nasruddin, dihadiri oleh Bapak Agung (PT Indominco Mandiri), Bapak Sandi Chrisma Wardhana (CSR PAMA Indo), perwakilan Perangkat Desa, dan Ibu Endang Mustinah (PPL Kehutanan). Telah dilaksanakan penandatanganan MoU antara petani binaan LPB dengan UMKM Dapur Jamu Ibu selaku mitra yang siap menyerap hasil panen Jahe Merah
7. Terserahkan bantuan bibit Jahe Merah sebanyak 135 Kg dari PT Pamapersada Nusantara Site Indo kepada petani KTH Karya Bersama Polmas guna mendukung keberlanjutan budidaya pada musim tanam berikutnya
8. Kegiatan monitoring lahan telah terlaksana pada tanggal 30 Agustus 2026, dengan mengunjungi 10 (sepuluh) titik lahan demplot Jahe Merah milik petani, guna melihat perkembangan tanaman serta memberikan arahan teknis budidaya sesuai standar pada saat pelatihan
9. Kegiatan review/evaluasi telah terlaksana pada 16 September 2026. Tim LPB PAMA Bessai Berinta bersama anggota KTH Karya Bersama Polmas meninjau kembali perkembangan budidaya sejak Visit 1 hingga Visit 3. Hasil evaluasi menunjukkan adanya peningkatan kapasitas teknis serta komitmen yang kuat dari para petani binaan
10. Telah dirumuskan rencana strategis keberlanjutan maupun program pembinaan kedepan untuk KTH Karya Bersama Polmas. Contoh seperti : Pelatihan Persiapan Sertifikasi Prima 3 maupun Pendampingan Sertifikasi Prima 3 dan juga Fasilitasi Pemasaran untuk Hasil Panen Komoditi Pertanian. 
11. Hasil uji laboratorium menunjukkan kandungan 6-Gingerol pada rimpang Jahe Merah hasil panen petani binaan sebesar 0,89%, sebagai indikator mutu yang mendukung kesiapan produk untuk diserap mitra pemasaran maupun pabrik jamu herbal$q$, $q$Berdasarkan hasil monitoring lahan bersama Instruktur Pak Hartanto, ditemukan bahwa pada musim kemarau kelembaban tanah pada lahan Jahe Merah menurun, sehingga rimpang yang telah ditanam berisiko mengalami gembos (kopong/tidak padat) apabila tidak segera ditangani$q$, $q$1. Petani disarankan untuk memberikan mulsa alang-alang di sekitar tanaman guna menjaga kelembaban tanah dan mengurangi penguapan air akibat cuaca kemarau
2. Petani disarankan untuk meningkatkan interval/frekuensi penyiraman selama musim kemarau, agar kondisi tanah tetap lembab dan pertumbuhan rimpang Jahe Merah tetap optimal$q$, null, $q$Pembelian snack gorengan$q$, 74),
  (2026, null, $q$Jan-Oktober$q$, $q$Pendampingan Padi organik$q$, $q$MAR$q$, $q$Working on it$q$, $q$Pendampingan Pemutakhiran Budiday dan Pasca Panen Padi Organik (Intensifikasi)$q$, $q$Desa Teluk Pandan, Suka Damai & Danau Redan$q$, $q$Team LPB, CSR Pama Indo, Instruktur (Musmuliyadi), UMKM Padi Organik (Syahrani, M. Amin, Kondo, Kordin, Marsuki, Ruslan, Rasid, Biding)$q$, $q$Januari-Oktober 2026$q$, $q$kegiatan :
1. Pengolahan Lahan dan Pemurnian Benih Padi/Uji Bernas
2, Pendampingan Tanam Bersama Padi Organik 
3. Panen Bersama Padi Organik di Lahan Wisata Sawah Desa Teluk Pandan
4. Pendampingan  pengendalian gulma dan Hama Pada Tanaman Padi, Penyemprotan Pupuk Organik Cair (MOL Rebung dan MOL Bonggol Pisang)
5. Pendampingan Monitoring Lahan dan Perkembangan Pertumbuhan Padi Organik
6. Pendampingan Pembuatan Pupuk Kompos
7. Pendampingan proses ubinan Padi Organik
8. Pendampingan Panen Padi Organik
9. instalasi Mesin Pompa air Untuk Mendukung Budidaya Padi Organik
10. Pengolahan  Lahan Tahap Kedua 
11. Instalasi Pipa Saluran lahan padi organik di wisata teluk pandan
13. Diskusi terkait keberlanjutan budidaya padi organik dan Melakukan persiapan sertifikasi lahan padi organik melalui pengecekan kondisi lahan, kelengkapan administrasi, sarana dan prasarana, serta kesesuaian penerapan SOP budidaya dan pascapanen.

Result :
1,  Terlaksana Melakukan Pendampigan Visit 1, Terkait pengolahan lahan dan uji Bernas sesuai SOP Budidaya Padi Organik 
2, Terlaksana Melakukann Pendampingan Visit 2, Terkait Tanam Bersama Pad Organik dengan metode tanam benih lagsung (Tabela), dilahan kelompok tani Tunas Harapan Dengan Luas 3,8 Ha, Desa Danau Redan,
3. Terlaksana, Pendampingan Padi Organik dilahan kelompok Tani Tunas Harapan Desa Danau Redan, menunjukan adanya serangan hama ulat dan wereng yang menyebabkan daun menguning serta bulir padi menjadi putih dan tidak berisi, serangan ini terjadi pada fase generatif, sehingga pengendalian hama tidak dapat dilakukan secara optimal, kondisi tersebut berpotesi menyebabkann gagal panen,
4. Terlaksana melakukan pendampingan pengendalian gulma dan hama dan penyakit tanaman padi organik.
5. Terlaksana Pembuatan Pupuk Kompos Sebanyak 1,2 ton, Sebagai Penunjang Pertumbuhan Budidaya Padi Organik
6 Terlaksana melakukan pendampingan ubinan padi organi dilahan bapak Kondo dan Syahrani. 
7. Terlaksana melakukan pendampingan panen padi organik dengan produktivita 4,912/Ha
8. Terlaksana melakukan instalasi Mesin Pompa air Untuk Mendukung Budidaya Padi Organik dilahan Desa Teluk Pandan
9. Petani memahami tahapan persiapan lahan sebelum penanaman, khususnya pentingnya pengecekan pH tanah dan pemberian pupuk dasar organik agar memperbaiki struktur tanah.
10. Teridentifikasi kebutuhan perbaikan dan kelengkapan lahan sebagai tindak lanjut persiapan sertifikasi organik.$q$, null, null, null, $q$Budget Proses Pencairan$q$, 75),
  (2026, null, $q$Januari - September 2026$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$MN$q$, $q$Working on it$q$, $q$Pendampingan Intens Budidaya Rumput Laut$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$Januari - September 2026$q$, $q$kegiatan :
- Pendataan umkm baru 
- Kunjungan ke lokasi budidaya umkm 
- Pemberian jirigen sebagai alat budidaya rumput laut 
- Kelengkapan data panen rumput laut 
- Pengisian data produktivitas UMKM 
- Update HPP produk rumput laut UMKM  
- Kunjungan ke lokasi budidaya rumput laut 3 UMKM  
- Sharing kendala yang dihadapi bersama UMKM 
- Update data omset per Januari - September 2026  
- Pembuatan peta lahan budidaya rumput laut    
- Sharing kendala yang dihadapi bersama UMKM 
- Sharing proses penjemuran yang baik dan benar  

Result :
1. Terlaksana, pendampingan visit ke-1 terkait pendataan UMKM baru, update biodata UMKM dan data luasan serta omset UMKM, Pemberian jirigen dan kunjungan ke lokasi budidaya rumput laut , progress rumput laut posisi tanam 7 hari 
kegiatan :
1. Terlaksana, pendampingan Pengisian data produktivitas UMKM,Update HPP produk rumput laut UMKM,Kunjungan ke lokasi budidaya rumput laut 3 UMKM Bapak Yusriadi, Muslimin dan Leo dan Sharing kendala yang dihadapi bersama UMKM berupa keadaaan fasilitas yang kurang baik berupa tali dan pelampung
1, Terlaksana, pendampingan visit ke-3 terkait  :
-Update data omset per maret 2026 sebanyak 12 UMKM Yaitu 87,728,000 dengan rata-rata omset 7,310,667 
- Pembuatan peta lahan budidaya rumput laut di canva 
- Kunjungan ke lokasi petani sebanyak 3 UMKM (Bpk Adhy Murty, Arbain, Rahman)
- Kendala yang dihadapi serangan penyu dari titik atas atau lokasi lahan di atas dekar kompeyor indominco
1, Terlaksana, pendampingan visit ke-4 terkait  :
- Pembuatan peta lahan bersama UMKM Bpk Yusriadi dan bapak adhy  
- Kunjungan ke lokasi petani sebanyak 2 UMKM (Bpk Yusriadi dan Sahli N ) 
- Panen rumput laut sebanyak 270 Kg (kering) nominal Rp, 4,320,000 
- Kendala yang dihadapi serangan ikan kecil (bawis dan baronang) sehingga petani harus segera memanen rumput laut yang sudah masuk usia 45 hari 
- Pembuatan peta lahan budidaya rumput laut   
- Kunjungan ke lokasi budidaya rumput laut 1 UMKM  
- Sharing proses penjemuran yang baik dan benar    
- Kunjungan ke lokasi petani sebanyak 1 UMKM (Adhy Murthy) bersama Bapak Agil (YDBA) 
- Kunjungan ke penjemuran bpk yusriadi bersama Bapak Agil (YDBA) terkait sistem penjemuran yang baik dan benar 
- Kendala yang dihadapi serangan ikan kecil (bawis,baronang dan penyu) sehingga petani harus segera memanen rumput laut yang sudah masuk usia 45 hari 
- Sharing sistem penjualan melalui tengkulak yang berada di tihi-tihi
- Kunjungan ke lokasi rumput laut bapak Sahli N, Adi, arbain (terkena hama lapa-lapa akibat cuaca yang tidak menentu) 
- Memberikan penyerahan bantuan sarana dan prasarana kegiatan di tihi-tihi (jirigen dan tali) 
- Kunjungan ke lokasi rumput laut bapak muslimin dan bapak indra ( bibit rumput laut terhitung sedikit) 
- Sharing Knowladge terkait produk turunan yang berdaya tahan lama bersama owner Raja Olah ke UMKM Tihi-Tihi 
- Pemesanan produk rumput laut putih untuk umkm kuliner di kota bontang 
- Kunjungan ke lokasi rumput laut bapak samal dan bapak indra ( baru penurunan bibit) 
- Sharing persiapan pelatihan optimalisasi produksi melalui kondisi alam bersama UMKM 
- Pemesanan produk rumput laut putih untuk umkm kuliner di kota bontang$q$, $q$Beberapa UMKM belum memiliki pencatatan hasil omset dan perhitungan HPP produk mereka$q$, $q$Memberikan form pencatatan omset dan perhitungan HPP pada pendampingan visit ke-2 di bulan Februari 2026$q$, null, null, 76),
  (2026, 11, null, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$MN$q$, $q$Working on it$q$, $q$Fasilitasi Pemasaran ALL Sektor$q$, $q$Kantor LPB Pabeta$q$, $q$Team CSR Pama Indo & Team LPB$q$, $q$1-31 November 2026$q$, $q$Kegiatan :
1. Fasilitasi Pemasaran UMKM Mini Gallery
2. Fasilitasi Era Fresh Toko Retail Modern
3. Fasilitasi pemasaran galeri sepinggan balikpapan 

Result : sebanyak 85 UMKM sudah terfasilitasi
1. Terlaksana Pemasaran di Mini Gallery LPB Sebanyak Rp     5,499,000.00  
2. Terlaksana pemasaran Era Fresh Toko Retail Modern  sebanyak Rp   3,003,000.00 
3. Terlaksana pemasaran galeri sepinggan balikpapan sebanyak  Rp 4,908,000 

YTD : Rp  414.068.500$q$, $q$Belum mengirimkan sample produk ke Era Fresh HO Samarinda$q$, $q$Menunggu respon dari pihak Era Fresh HO Samarinda (Ibu Masrah) terkait jumlah produk dan alamat kantor terbaru$q$, 358379, null, 77),
  (2026, 11, null, $q$Temu Rutin$q$, $q$MD$q$, $q$Working on it$q$, $q$Temu Rutin UMKM$q$, $q$Kantor LPB Pama Bessai Berinta$q$, $q$Team LPB & UMKM All Sektor$q$, $q$20 November 2026$q$, $q$kegiatan :
1. Sosialisasi Pengenalan Aplikasi Pembukuan Sederhan Bagi UMKM Binaan
2. Sosialisasi Sistem Tabungan di Koperasi Persada Berkah Sejahtera.

Result :
1. Terlaksana Melakukan Kegiatan Sosialisasi Aplikasi Pembukuan Dengan Penyampaian Materi dan Praktik Langsung Cara Penggunaan Aplikasi. Dengan adanya praktik ini, UMKM dapat mengenal fitur-fitur aplikasi sekaligus memahami cara penerapannya dalam aktivitas operasional usaha sehari-hari.
2. Terlaksana Melakukan Sosialisasi Sistem Tabungan di Koperasi. Pada sesi ini, peserta mendapatkan informasi mengenai sistem tabungan koperasi, mekanisme penyimpanan dana, serta manfaat membangun kebiasaan menabung melalui lembaga koperasi.$q$, $q$Keikutsertaan UMKM dalam kegiatan sosialisasi aplikasi pembukuan sederhana masih rendah, yaitu hanya diikuti oleh 14 peserta$q$, $q$1. Menyampaikan informasi secara berkala melalui grup WhatsApp terkait aplikasi pembukuan sederhana dan tata cara penggunaannya.

2. Melakukan pendampingan dan tindak lanjut kepada UMKM agar lebih memahami serta dapat menggunakan aplikasi secara mandiri$q$, 1149866, null, 78),
  (2026, 11, null, $q$Pendampingan Padi Organik$q$, $q$MD$q$, $q$Done$q$, $q$Pendampingan Pemutakhiran Budidaya dan Pasca Panen Padi Organik$q$, $q$Desa Teluk Pandan, Suka Damai dan Danau Redan$q$, $q$Instruktur, Team LPB & UMKM Padi Organik$q$, $q$18 November 2026$q$, $q$kegiatan :
1. Melakukan Diskusi Terkait Keberlanjutan Budidaya Padi Organik

Result :
1. Terlaksana Melakukan Diskusi Terkait Keberlanjutan Budidaya Padi Organik, Dengan Kebutuhan Benih Padi Organik Sebanyak 15 kg/Petani. Sekema Budidaya Padi Organik Akan di Fokuskan Pada Demplot Pembibitan Padi Organik, Agar Petani Bisa Menghasilkan Benih yang Berkualitas dan Sesuai Dengan Prinsip Budidaya Padi Organik.$q$, $q$Petani Tidak Memiliki Stok Benih Padi Organik Untuk Budidaya Padi Organik Musim Berikutnya$q$, $q$Melakukan Kordinasi Dengan Aliksa Untuk Pemesan Benih Padi dan Berkordinasi Dengan PPL Setempat.$q$, 21167, null, 79);
