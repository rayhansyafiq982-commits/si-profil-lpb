'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase, catatLog, UMKM_KOLOM, ambilAksesToken, KATEGORI_PROGRAM, KELAS_OPSI, LEGALITAS_OPSI } from '../../../../lib/supabase';
import { useRole } from '../../../../lib/RoleContext';
import QRCode from 'qrcode';
import Icon from '../../../../components/Icon';
import { AField, FormAlert, pesanGagal, fokusGalatPertama } from '../../../../components/AdminForm';

const TAHUN_INI = new Date().getFullYear();
const cekTahun = (v) => { const t = Number(v); return Number.isInteger(t) && t >= 1990 && t <= TAHUN_INI + 1; };
const cekHp = (v) => !v || /^(\+62|62|0)8\d{7,12}$/.test(String(v).replace(/[\s-]/g, ''));

export default function UmkmDetail() {
  const { id } = useParams();
  const { isAdmin } = useRole();
  const [loading, setLoading] = useState(true);
  const [umkm, setUmkm] = useState(null);
  const [legalitas, setLegalitas] = useState([]);
  const [produk, setProduk] = useState([]);
  const [kemasan, setKemasan] = useState([]);
  const [kelas, setKelas] = useState([]);
  const [omzet, setOmzet] = useState([]);
  const [program, setProgram] = useState([]);
  const [log, setLog] = useState([]);
  const [statusList, setStatusList] = useState([]);
  const [savingStatus, setSavingStatus] = useState(false);
  const [aksiErr, setAksiErr] = useState('');

  const [showProgramForm, setShowProgramForm] = useState(false);
  const [newProgram, setNewProgram] = useState({ kategori: 'Pelatihan', nama_program: '', tahun: 2026, tanggal: '', status: 'Selesai' });

  const [filterTahunProgram, setFilterTahunProgram] = useState('semua');
  const [expandedProgram, setExpandedProgram] = useState({});
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [linkPribadi, setLinkPribadi] = useState('');

  async function toggleStatus() {
    if (!isAdmin) return;
    setSavingStatus(true);
    const statusTerbaru = [...statusList].sort((a, b) => b.tahun - a.tahun)[0]?.status;
    const statusBaru = statusTerbaru === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
    const { error } = await supabase.from('status_tahunan').upsert(
      { id_umkm: id, tahun: 2026, status: statusBaru },
      { onConflict: 'id_umkm,tahun' }
    );
    if (error) { setAksiErr(pesanGagal(error)); setSavingStatus(false); return; }
    setAksiErr('');
    await catatLog(id, 'Ubah Status', `Status ${umkm.nama_umkm} diubah jadi ${statusBaru}`);
    setSavingStatus(false);
    loadAll();
  }

  async function bagikanLink() {
    if (!isAdmin) return;
    const token = await ambilAksesToken(umkm.id_umkm);
    if (!token) { setAksiErr('Link pribadi tidak bisa diambil. Hanya akun admin yang boleh membagikan link.'); return; }
    const origin = window.location.origin;
    const link = `${origin}/f/${umkm.id_umkm}/${token}`;
    setLinkPribadi(link);
    const qr = await QRCode.toDataURL(link, { width: 320, margin: 1, color: { dark: '#0B3B3C', light: '#FFFFFF' } });
    setQrDataUrl(qr);
    setShowLinkBox(true);

    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('master_umkm').update({
      link_dibagikan_tanggal: new Date().toISOString(),
      link_dibagikan_oleh: user?.email || null,
    }).eq('id_umkm', id);
    await catatLog(id, 'Bagikan Link', `Link dibagikan oleh ${user?.email || 'Fasilitator'}`);
    loadAll();
  }

  const [showKelasForm, setShowKelasForm] = useState(false);
  const [newKelas, setNewKelas] = useState({ tahun: 2026, jenis_penilai: 'PAMA', kelas: 'Pemula' });

  const [editProfil, setEditProfil] = useState(false);
  const [profilForm, setProfilForm] = useState(null);
  const [savingProfil, setSavingProfil] = useState(false);
  const [profilErr, setProfilErr] = useState({});
  const [profilSaveErr, setProfilSaveErr] = useState('');
  const [legalSaveErr, setLegalSaveErr] = useState('');
  const [produkErr, setProdukErr] = useState('');
  const [kemasanErr, setKemasanErr] = useState('');
  const [pkSaveErr, setPkSaveErr] = useState('');
  const [kelasErr, setKelasErr] = useState('');
  const [kelasSaveErr, setKelasSaveErr] = useState('');
  const [programErr, setProgramErr] = useState({});
  const [programSaveErr, setProgramSaveErr] = useState('');

  const [editLegalitas, setEditLegalitas] = useState(false);
  const [legalitasChips, setLegalitasChips] = useState([]);
  const [catatanLegalitas, setCatatanLegalitas] = useState('');

  const [editProdukKemasan, setEditProdukKemasan] = useState(false);
  const [newProduk, setNewProduk] = useState({ nama_produk: '', kategori: '', varian: '' });
  const [newKemasan, setNewKemasan] = useState({ jenis_kemasan: '', ukuran: '' });

  function mulaiEditProfil() {
    if (!isAdmin) return;
    setProfilForm({ ...umkm });
    setProfilErr({});
    setProfilSaveErr('');
    setEditProfil(true);
  }

  function cekProfil(f = profilForm) {
    const e = {};
    if (!String(f.nama_umkm || '').trim()) e.nama_umkm = 'Nama UMKM wajib diisi.';
    if (f.tahun_masuk && !cekTahun(f.tahun_masuk)) e.tahun_masuk = `Tulis tahun 4 angka antara 1990 dan ${TAHUN_INI + 1}.`;
    if (!cekHp(f.no_hp)) e.no_hp = 'Nomor HP diawali 08 atau +62, 10–13 angka. Contoh: 0812 3456 7890.';
    return e;
  }
  function ubahProfil(key, value) {
    const baru = { ...profilForm, [key]: value };
    setProfilForm(baru);
    if (profilErr[key] && !cekProfil(baru)[key]) setProfilErr({ ...profilErr, [key]: undefined });
  }
  // Saat keluar kolom hanya cek format; kolom wajib yang kosong baru dilaporkan saat Simpan
  // (supaya pesan tidak muncul mendadak dan menggeser tombol Simpan yang sedang diklik).
  function blurProfil(key) {
    if (!String(profilForm[key] ?? '').trim()) return;
    setProfilErr((prev) => ({ ...prev, [key]: cekProfil()[key] }));
  }

  async function simpanProfil(ev) {
    ev?.preventDefault();
    if (!isAdmin || savingProfil) return;
    const e = cekProfil();
    setProfilErr(e);
    if (fokusGalatPertama(e, ['nama_umkm', 'no_hp', 'tahun_masuk'], 'ep-')) return;
    setSavingProfil(true);
    setProfilSaveErr('');
    const { akses_token, ...tanpaToken } = profilForm;
    const { error } = await supabase.from('master_umkm').update({
      ...tanpaToken,
      nama_umkm: profilForm.nama_umkm.trim(),
      tahun_masuk: profilForm.tahun_masuk ? parseInt(profilForm.tahun_masuk, 10) : null,
      updated_at: new Date().toISOString(),
    }).eq('id_umkm', id);
    if (error) { setProfilSaveErr(pesanGagal(error)); setSavingProfil(false); return; }
    await catatLog(id, 'Edit Profil (Admin)', 'Profil diperbarui oleh Fasilitator');
    setSavingProfil(false);
    setEditProfil(false);
    loadAll();
  }

  function mulaiEditLegalitas() {
    if (!isAdmin) return;
    setLegalitasChips(legalitas.filter((l) => l.jenis_legalitas).map((l) => l.jenis_legalitas));
    setCatatanLegalitas(legalitas.find((l) => l.catatan)?.catatan || '');
    setLegalSaveErr('');
    setEditLegalitas(true);
  }

  function toggleLegalitasChip(opsi) {
    setLegalitasChips((prev) => prev.includes(opsi) ? prev.filter((o) => o !== opsi) : [...prev, opsi]);
  }

  async function simpanLegalitas() {
    if (!isAdmin) return;
    setLegalSaveErr('');
    const hapus = await supabase.from('legalitas').delete().eq('id_umkm', id);
    if (hapus.error) { setLegalSaveErr(pesanGagal(hapus.error)); return; }
    if (legalitasChips.length > 0 || catatanLegalitas) {
      const rows = legalitasChips.length > 0
        ? legalitasChips.map((jenis) => ({ id_umkm: id, jenis_legalitas: jenis, catatan: catatanLegalitas || null }))
        : [{ id_umkm: id, jenis_legalitas: null, catatan: catatanLegalitas }];
      const { error } = await supabase.from('legalitas').insert(rows);
      if (error) { setLegalSaveErr(pesanGagal(error) + ' Pilihan legalitas di layar belum tersimpan; tekan Simpan lagi.'); return; }
    }
    await catatLog(id, 'Edit Legalitas (Admin)', 'Legalitas diperbarui oleh Fasilitator');
    setEditLegalitas(false);
    loadAll();
  }

  async function tambahProdukAdmin() {
    if (!isAdmin) return;
    if (!newProduk.nama_produk.trim()) { setProdukErr('Tulis nama produk dulu, mis. "Amplang ikan".'); document.getElementById('np-nama')?.focus(); return; }
    setProdukErr(''); setPkSaveErr('');
    const { error } = await supabase.from('produk').insert({ id_umkm: id, ...newProduk, nama_produk: newProduk.nama_produk.trim() });
    if (error) { setPkSaveErr(pesanGagal(error)); return; }
    await catatLog(id, 'Tambah Produk (Admin)', newProduk.nama_produk);
    setNewProduk({ nama_produk: '', kategori: '', varian: '' });
    loadAll();
  }
  async function hapusProduk(produkId) {
    if (!isAdmin) return;
    const { error } = await supabase.from('produk').delete().eq('id', produkId);
    if (error) { setPkSaveErr(pesanGagal(error)); return; }
    loadAll();
  }
  async function tambahKemasanAdmin() {
    if (!isAdmin) return;
    if (!newKemasan.jenis_kemasan.trim()) { setKemasanErr('Tulis jenis kemasan dulu, mis. "Standing pouch".'); document.getElementById('nk-jenis')?.focus(); return; }
    setKemasanErr(''); setPkSaveErr('');
    const { error } = await supabase.from('kemasan').insert({ id_umkm: id, ...newKemasan, jenis_kemasan: newKemasan.jenis_kemasan.trim() });
    if (error) { setPkSaveErr(pesanGagal(error)); return; }
    await catatLog(id, 'Tambah Kemasan (Admin)', newKemasan.jenis_kemasan);
    setNewKemasan({ jenis_kemasan: '', ukuran: '' });
    loadAll();
  }
  async function hapusKemasan(kemasanId) {
    if (!isAdmin) return;
    const { error } = await supabase.from('kemasan').delete().eq('id', kemasanId);
    if (error) { setPkSaveErr(pesanGagal(error)); return; }
    loadAll();
  }

  async function hapusProgram(programId) {
    if (!isAdmin) return;
    const { error } = await supabase.from('program_aktivitas').delete().eq('id', programId);
    if (error) { setAksiErr(pesanGagal(error)); return; }
    setAksiErr('');
    await catatLog(id, 'Hapus Program', `Program dihapus (id: ${programId})`);
    loadAll();
  }

  useEffect(() => { if (id) loadAll(); }, [id]);

  async function loadAll() {
    setLoading(true);
    const [u, l, p, k, kl, o, pr, lg, st] = await Promise.all([
      supabase.from('master_umkm').select(UMKM_KOLOM).eq('id_umkm', id).single(),
      supabase.from('legalitas').select('*').eq('id_umkm', id),
      supabase.from('produk').select('*').eq('id_umkm', id),
      supabase.from('kemasan').select('*').eq('id_umkm', id),
      supabase.from('kelas_kemandirian').select('*').eq('id_umkm', id).order('tahun'),
      supabase.from('omzet_bulanan').select('*').eq('id_umkm', id).order('tahun').order('bulan'),
      supabase.from('program_aktivitas').select('*').eq('id_umkm', id).order('tahun', { ascending: false }),
      supabase.from('log_perubahan').select('*').eq('id_umkm', id).order('created_at', { ascending: false }).limit(10),
      supabase.from('status_tahunan').select('*').eq('id_umkm', id).order('tahun'),
    ]);
    setUmkm(u.data);
    setLegalitas(l.data || []);
    setProduk(p.data || []);
    setKemasan(k.data || []);
    setKelas(kl.data || []);
    setOmzet(o.data || []);
    setProgram(pr.data || []);
    setLog(lg.data || []);
    setStatusList(st.data || []);
    setLoading(false);
  }

  async function tambahProgram(ev) {
    ev?.preventDefault();
    if (!isAdmin) return;
    const e = {};
    if (!newProgram.tahun || !cekTahun(newProgram.tahun)) e.tahun = `Tulis tahun 4 angka, mis. ${TAHUN_INI}.`;
    if (!newProgram.nama_program.trim()) e.nama_program = 'Tulis nama program, mis. "Sertifikasi Halal".';
    setProgramErr(e);
    if (fokusGalatPertama(e, ['tahun', 'nama_program'], 'npg-')) return;
    setProgramSaveErr('');
    const { error } = await supabase.from('program_aktivitas').insert({ id_umkm: id, ...newProgram, nama_program: newProgram.nama_program.trim(), sumber: 'Fasilitator' });
    if (error) { setProgramSaveErr(pesanGagal(error)); return; }
    await catatLog(id, 'Tambah Program', `${newProgram.kategori}: ${newProgram.nama_program}`);
    setNewProgram({ kategori: 'Pelatihan', nama_program: '', tahun: 2026, tanggal: '', status: 'Selesai' });
    setShowProgramForm(false);
    loadAll();
  }

  async function tambahKelas(ev) {
    ev?.preventDefault();
    if (!isAdmin) return;
    if (!cekTahun(newKelas.tahun)) { setKelasErr(`Tulis tahun 4 angka, mis. ${TAHUN_INI}.`); document.getElementById('nkl-tahun')?.focus(); return; }
    setKelasErr(''); setKelasSaveErr('');
    const { error } = await supabase.from('kelas_kemandirian').upsert({ id_umkm: id, ...newKelas }, { onConflict: 'id_umkm,tahun,jenis_penilai' });
    if (error) { setKelasSaveErr(pesanGagal(error)); return; }
    await catatLog(id, 'Update Kelas', `${newKelas.jenis_penilai} ${newKelas.tahun}: ${newKelas.kelas}`);
    setShowKelasForm(false);
    loadAll();
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-soft)' }}>Memuat...</div>;
  if (!umkm) return <div style={{ padding: 40 }}>UMKM tidak ditemukan.</div>;

  const omzetByYear = {};
  omzet.forEach((o) => {
    if (!omzetByYear[o.tahun]) omzetByYear[o.tahun] = [];
    omzetByYear[o.tahun].push(o);
  });

  const kelasByYear = {};
  kelas.forEach((k) => {
    if (!kelasByYear[k.tahun]) kelasByYear[k.tahun] = {};
    kelasByYear[k.tahun][k.jenis_penilai] = k.kelas;
  });

  const programFiltered = filterTahunProgram === 'semua' ? program : program.filter((p) => String(p.tahun) === String(filterTahunProgram));
  const programByKategori = {};
  KATEGORI_PROGRAM.forEach((k) => { programByKategori[k] = programFiltered.filter((p) => p.kategori === k); });

  const BULAN_SINGKAT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  function groupProgramByNama(items) {
    const groups = {};
    items.forEach((p) => {
      const key = p.nama_program;
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });
    return Object.entries(groups).map(([nama, entries]) => {
      const bulanList = entries
        .filter((e) => e.tanggal)
        .map((e) => BULAN_SINGKAT[new Date(e.tanggal).getMonth()])
        .filter((v, i, arr) => arr.indexOf(v) === i);
      return { nama, entries, count: entries.length, bulanLabel: bulanList.join(', ') };
    }).sort((a, b) => b.count - a.count);
  }

  return (
    <div className="muncul-wadah" style={{ maxWidth: 980, margin: '0 auto' }}>
      <Link href="/admin" className="no-print btn-ghost" style={{ display: 'inline-flex', marginBottom: 12 }}><Icon name="kembali" size={16} /> Kembali ke daftar</Link>
      <FormAlert pesan={aksiErr} />

      <div className="card" style={{ marginBottom: 20 }}>
        {!editProfil ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="id-mono">{umkm.id_umkm}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <h2 style={{ fontSize: 24 }}>{umkm.nama_umkm}</h2>
                {(() => {
                  const terbaru = [...statusList].sort((a, b) => b.tahun - a.tahun)[0];
                  if (!terbaru) return <span className="badge warn">Belum ada data</span>;
                  return (
                    <span className={`badge ${terbaru.status === 'Aktif' ? 'ok' : 'bad'}`}>
                      {terbaru.status}{terbaru.tahun !== 2026 && ` (${terbaru.tahun})`}
                    </span>
                  );
                })()}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-soft)', marginTop: 4 }}>
                {umkm.nama_pemilik && <>Pemilik: {umkm.nama_pemilik} · </>}
                {umkm.wilayah} · Bergabung {umkm.tahun_masuk || '-'}
              </div>
              {isAdmin && (
                <button className="btn-ghost no-print" style={{ marginTop: 6, fontSize: 11.5 }} onClick={toggleStatus} disabled={savingStatus}>
                  {savingStatus ? 'Menyimpan...' : <><Icon name="ulang" size={14} /> Ubah status Aktif / Tidak Aktif (tahun 2026)</>}
                </button>
              )}
            </div>
            <div style={{ textAlign: 'right', fontSize: 13, color: 'var(--ink-soft)' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name="telepon" size={14} /> {umkm.no_hp || 'Belum ada nomor'}</div>
              <div>{umkm.bidang_usaha} {umkm.spesialisasi && `· ${umkm.spesialisasi}`}</div>
              <div style={{ marginTop: 6 }}>
                {umkm.link_dibagikan_tanggal ? (
                  <span className="badge ok"><Icon name="centang" size={11} strokeWidth={2.6} style={{ verticalAlign: -1 }} /> Link dibagikan {new Date(umkm.link_dibagikan_tanggal).toLocaleDateString('id-ID')}</span>
                ) : (
                  <span className="badge warn"><Icon name="peringatan" size={11} style={{ verticalAlign: -1 }} /> Link belum pernah dibagikan</span>
                )}
              </div>
              {isAdmin && (
                <div className="no-print" style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button className="btn-secondary" style={{ fontSize: 12, padding: '8px 14px' }} onClick={mulaiEditProfil}><Icon name="pensil" size={15} /> Edit profil</button>
                  <button className="btn-secondary" style={{ fontSize: 12, padding: '8px 14px' }} onClick={bagikanLink}><Icon name="tautan" size={15} /> Bagikan link pribadi</button>
                  <Link href={`/admin/umkm/${id}/kartu`} className="btn-secondary" style={{ fontSize: 12, padding: '8px 14px', textDecoration: 'none' }}><Icon name="cetak" size={15} /> Cetak kartu</Link>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form className="no-print" onSubmit={simpanProfil} noValidate>
            <h4 style={{ fontSize: 15, marginBottom: 14 }}>Edit profil UMKM</h4>
            <FormAlert pesan={profilSaveErr} onCobaLagi={simpanProfil} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12 }}>
              <AField id="ep-nama_umkm" label="Nama UMKM" error={profilErr.nama_umkm}>
                {(a) => <input {...a} value={profilForm.nama_umkm || ''} onChange={(e) => ubahProfil('nama_umkm', e.target.value)} onBlur={() => blurProfil('nama_umkm')} autoComplete="organization" />}
              </AField>
              <AField id="ep-nama_pemilik" label="Nama pemilik" optional>
                {(a) => <input {...a} value={profilForm.nama_pemilik || ''} onChange={(e) => ubahProfil('nama_pemilik', e.target.value)} autoComplete="off" />}
              </AField>
              <AField id="ep-no_hp" label="No. HP" optional error={profilErr.no_hp}>
                {(a) => <input {...a} type="tel" inputMode="tel" value={profilForm.no_hp || ''} onChange={(e) => ubahProfil('no_hp', e.target.value)} onBlur={() => blurProfil('no_hp')} placeholder="0812 3456 7890" />}
              </AField>
              <AField id="ep-tahun_masuk" label="Tahun bergabung" optional error={profilErr.tahun_masuk}>
                {(a) => <input {...a} inputMode="numeric" maxLength={4} value={profilForm.tahun_masuk || ''} onChange={(e) => ubahProfil('tahun_masuk', e.target.value.replace(/\D/g, ''))} onBlur={() => blurProfil('tahun_masuk')} />}
              </AField>
              <AField id="ep-daerah" label="Daerah" optional hint="Kelurahan atau desa">
                {(a) => <input {...a} value={profilForm.daerah || ''} onChange={(e) => ubahProfil('daerah', e.target.value)} />}
              </AField>
              <AField id="ep-wilayah" label="Wilayah" optional hint="Kecamatan">
                {(a) => <input {...a} value={profilForm.wilayah || ''} onChange={(e) => ubahProfil('wilayah', e.target.value)} />}
              </AField>
              <AField id="ep-bidang_usaha" label="Bidang usaha" optional>
                {(a) => <input {...a} value={profilForm.bidang_usaha || ''} onChange={(e) => ubahProfil('bidang_usaha', e.target.value)} />}
              </AField>
              <AField id="ep-spesialisasi" label="Spesialisasi" optional>
                {(a) => <input {...a} value={profilForm.spesialisasi || ''} onChange={(e) => ubahProfil('spesialisasi', e.target.value)} />}
              </AField>
              <AField id="ep-produk_unggulan" label="Produk unggulan" optional style={{ gridColumn: '1 / -1' }}>
                {(a) => <input {...a} value={profilForm.produk_unggulan || ''} onChange={(e) => ubahProfil('produk_unggulan', e.target.value)} />}
              </AField>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" className="btn-secondary" onClick={() => setEditProfil(false)}>Batal</button>
              <button type="submit" className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onMouseDown={(e) => e.preventDefault()} disabled={savingProfil} aria-busy={savingProfil}>{savingProfil ? 'Menyimpan…' : 'Simpan perubahan'}</button>
            </div>
          </form>
        )}
        {showLinkBox && (
          <div className="no-print" style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 16, display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            {qrDataUrl && <img src={qrDataUrl} alt="QR" style={{ width: 140, height: 140, border: '1px solid var(--line)', borderRadius: 8 }} />}
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginBottom: 8 }}>
                Link permanen untuk <strong>{umkm.nama_umkm}</strong> update data sendiri — tidak bergantung nomor HP, tidak akan berubah meski nomor HP mereka ganti.
              </div>
              <div style={{ background: 'var(--cream)', padding: '10px 12px', borderRadius: 8, fontSize: 11.5, wordBreak: 'break-all', fontFamily: 'var(--font-mono), ui-monospace, monospace', marginBottom: 8 }}>
                {linkPribadi}
              </div>
              <button className="btn-primary" style={{ fontSize: 12.5, padding: '9px 14px' }} onClick={() => navigator.clipboard.writeText(linkPribadi)}><Icon name="salin" size={15} /> Salin link</button>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 20 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h4 style={{ fontSize: 15 }}>Legalitas</h4>
            {isAdmin && !editLegalitas && <button className="btn-ghost no-print" onClick={mulaiEditLegalitas}><Icon name="pensil" size={15} /> Edit</button>}
          </div>
          {!editLegalitas ? (
            <>
              {legalitas.length === 0 ? <div style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Belum ada data legalitas.</div> : (
                <div className="chip-row">{legalitas.filter((l) => l.jenis_legalitas).map((l, i) => <span key={i} className="chip on">{l.jenis_legalitas}</span>)}</div>
              )}
              {legalitas.find((l) => l.catatan) && (
                <div style={{ marginTop: 10, background: 'var(--gold-100)', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, color: '#6b4e10' }}>
                  <Icon name="catatan" size={14} style={{ verticalAlign: -2, marginRight: 4 }} />{legalitas.find((l) => l.catatan).catatan}
                </div>
              )}
            </>
          ) : (
            <div className="no-print">
              <FormAlert pesan={legalSaveErr} onCobaLagi={simpanLegalitas} />
              <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}>
                <legend className="sr-only">Jenis legalitas yang dimiliki</legend>
                <div className="chip-row">
                  {LEGALITAS_OPSI.map((opsi) => (
                    <button type="button" key={opsi} className={`chip ${legalitasChips.includes(opsi) ? 'on' : ''}`} aria-pressed={legalitasChips.includes(opsi)} style={{ cursor: 'pointer', fontFamily: 'inherit' }} onClick={() => toggleLegalitasChip(opsi)}>{opsi}</button>
                  ))}
                </div>
              </fieldset>
              <AField id="el-catatan" label="Catatan" optional>
                {(a) => <input {...a} value={catatanLegalitas} onChange={(e) => setCatatanLegalitas(e.target.value)} placeholder="mis. PIRT sedang proses perpanjangan" />}
              </AField>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-secondary" onClick={() => setEditLegalitas(false)}>Batal</button>
                <button type="button" className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={simpanLegalitas}>Simpan</button>
              </div>
            </div>
          )}
        </div>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h4 style={{ fontSize: 15 }}>Produk & Kemasan</h4>
            {isAdmin && !editProdukKemasan && <button className="btn-ghost no-print" onClick={() => setEditProdukKemasan(true)}><Icon name="pensil" size={15} /> Edit</button>}
          </div>
          {produk.length === 0 ? <div style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Belum ada data produk.</div> : (
            <ul className="item-list">
              {produk.map((p) => (
                <li key={p.id}>
                  <span>{p.nama_produk} {p.varian && <span className="muted">({p.varian})</span>}</span>
                  {editProdukKemasan && <button type="button" className="no-print btn-danger-link" onClick={() => hapusProduk(p.id)} aria-label={`Hapus produk ${p.nama_produk}`}>Hapus</button>}
                </li>
              ))}
            </ul>
          )}
          {kemasan.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--ink-soft)' }}>
              {kemasan.map((k) => (
                <div key={k.id} className="item-row">
                  <span>Kemasan: {k.jenis_kemasan}</span>
                  {editProdukKemasan && <button type="button" className="no-print btn-danger-link" onClick={() => hapusKemasan(k.id)} aria-label={`Hapus kemasan ${k.jenis_kemasan}`}>Hapus</button>}
                </div>
              ))}
            </div>
          )}
          {isAdmin && editProdukKemasan && (
            <div className="no-print" style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <FormAlert pesan={pkSaveErr} />
              <form onSubmit={(e) => { e.preventDefault(); tambahProdukAdmin(); }} noValidate style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                <AField id="np-nama" label="Produk baru" error={produkErr} style={{ flex: 1, marginBottom: 10 }}>
                  {(a) => <input {...a} value={newProduk.nama_produk} onChange={(e) => { setNewProduk({ ...newProduk, nama_produk: e.target.value }); if (produkErr && e.target.value.trim()) setProdukErr(''); }} placeholder="mis. Amplang ikan" />}
                </AField>
                <button type="submit" className="btn-secondary" style={{ marginTop: 24 }}><Icon name="tambah" size={15} /> Tambah</button>
              </form>
              <form onSubmit={(e) => { e.preventDefault(); tambahKemasanAdmin(); }} noValidate style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                <AField id="nk-jenis" label="Kemasan baru" error={kemasanErr} style={{ flex: 1, marginBottom: 10 }}>
                  {(a) => <input {...a} value={newKemasan.jenis_kemasan} onChange={(e) => { setNewKemasan({ ...newKemasan, jenis_kemasan: e.target.value }); if (kemasanErr && e.target.value.trim()) setKemasanErr(''); }} placeholder="mis. Standing pouch" />}
                </AField>
                <button type="submit" className="btn-secondary" style={{ marginTop: 24 }}><Icon name="tambah" size={15} /> Tambah</button>
              </form>
              <button type="button" className="btn-ghost" onClick={() => { setEditProdukKemasan(false); setProdukErr(''); setKemasanErr(''); setPkSaveErr(''); }}>Selesai edit</button>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h4 style={{ fontSize: 15 }}>Kelas Kemandirian</h4>
          {isAdmin && <button type="button" className="btn-ghost no-print" onClick={() => setShowKelasForm(!showKelasForm)} aria-expanded={showKelasForm}><Icon name="tambah" size={15} /> Update kelas</button>}
        </div>
        {isAdmin && showKelasForm && (
          <form className="no-print" onSubmit={tambahKelas} noValidate style={{ marginBottom: 14 }}>
            <FormAlert pesan={kelasSaveErr} onCobaLagi={tambahKelas} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <AField id="nkl-tahun" label="Tahun" error={kelasErr} style={{ margin: 0 }}>
                {(a) => <input {...a} inputMode="numeric" maxLength={4} value={newKelas.tahun || ''} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setNewKelas({ ...newKelas, tahun: v ? parseInt(v, 10) : '' }); if (kelasErr && cekTahun(v)) setKelasErr(''); }} style={{ width: 100 }} />}
              </AField>
              <AField id="nkl-penilai" label="Penilai" style={{ margin: 0 }}>
                {(a) => (
                  <select {...a} value={newKelas.jenis_penilai} onChange={(e) => setNewKelas({ ...newKelas, jenis_penilai: e.target.value })}>
                    <option value="PAMA">PAMA</option><option value="YDBA">YDBA</option>
                  </select>
                )}
              </AField>
              <AField id="nkl-kelas" label="Kelas" style={{ margin: 0 }}>
                {(a) => (
                  <select {...a} value={newKelas.kelas} onChange={(e) => setNewKelas({ ...newKelas, kelas: e.target.value })}>
                    {KELAS_OPSI.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                )}
              </AField>
              <button type="submit" className="btn-primary" style={{ marginTop: 24 }}>Simpan kelas</button>
            </div>
          </form>
        )}
        <table>
          <thead><tr><th>Tahun</th><th>PAMA</th><th>YDBA</th></tr></thead>
          <tbody>
            {Object.keys(kelasByYear).sort().map((tahun) => (
              <tr key={tahun}>
                <td>{tahun}</td>
                <td>{kelasByYear[tahun].PAMA ? <span className="badge ok">{kelasByYear[tahun].PAMA}</span> : '-'}</td>
                <td>{kelasByYear[tahun].YDBA ? <span className="badge ok">{kelasByYear[tahun].YDBA}</span> : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h4 style={{ fontSize: 15, marginBottom: 12 }}>Riwayat Omzet & Profit</h4>
        {Object.keys(omzetByYear).sort().reverse().map((tahun) => {
          const rows = omzetByYear[tahun].filter((r) => r.omzet !== null);
          if (rows.length === 0) return null;
          const totalOmzet = rows.reduce((s, r) => s + (r.omzet || 0), 0);
          const rataOmzet = totalOmzet / rows.length;
          const rowsProfit = rows.filter((r) => r.profit !== null);
          const totalProfit = rowsProfit.reduce((s, r) => s + (r.profit || 0), 0);
          const rataProfit = rowsProfit.length > 0 ? totalProfit / rowsProfit.length : null;
          return (
            <div key={tahun} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--teal-900)', marginBottom: 6 }}>
                {tahun} — Rata-rata Omzet Rp{Math.round(rataOmzet).toLocaleString('id-ID')}/bulan
                {rataProfit !== null && <span style={{ color: 'var(--sage)' }}> · Profit Rp{Math.round(rataProfit).toLocaleString('id-ID')}/bulan</span>}
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {rows.map((r) => (
                  <div key={r.bulan} title={`Bulan ${r.bulan}`} style={{ fontSize: 11, background: 'var(--cream)', border: '1px solid var(--line)', borderRadius: 6, padding: '4px 8px' }}>
                    <div>{r.bulan}: Rp{(r.omzet / 1000000).toFixed(1)}jt</div>
                    {r.profit !== null && <div style={{ color: 'var(--sage)' }}>Profit Rp{(r.profit / 1000000).toFixed(1)}jt</div>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {omzet.every((o) => o.omzet === null) && <div style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Belum ada data omzet.</div>}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <h4 style={{ fontSize: 15 }}>Program Aktivitas</h4>
          <div className="no-print" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select aria-label="Saring program menurut tahun" value={filterTahunProgram} onChange={(e) => setFilterTahunProgram(e.target.value)} style={{ padding: '7px 10px', border: '1.4px solid var(--line)', borderRadius: 8, fontSize: 12.5 }}>
              <option value="semua">Semua Tahun</option>
              {[...new Set(program.map((p) => p.tahun))].sort((a, b) => b - a).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            {isAdmin && <button type="button" className="btn-ghost" onClick={() => setShowProgramForm(!showProgramForm)} aria-expanded={showProgramForm}><Icon name="tambah" size={15} /> Catat program</button>}
          </div>
        </div>
        {isAdmin && showProgramForm && (
          <form className="no-print" onSubmit={tambahProgram} noValidate style={{ marginBottom: 14 }}>
            <FormAlert pesan={programSaveErr} onCobaLagi={tambahProgram} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <AField id="npg-tahun" label="Tahun" error={programErr.tahun} style={{ margin: 0 }}>
                {(a) => <input {...a} inputMode="numeric" maxLength={4} value={newProgram.tahun || ''} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setNewProgram({ ...newProgram, tahun: v ? parseInt(v, 10) : '' }); if (programErr.tahun && cekTahun(v)) setProgramErr({ ...programErr, tahun: undefined }); }} style={{ width: 100 }} />}
              </AField>
              <AField id="npg-kategori" label="Kategori" style={{ margin: 0 }}>
                {(a) => (
                  <select {...a} value={newProgram.kategori} onChange={(e) => setNewProgram({ ...newProgram, kategori: e.target.value })}>
                    {KATEGORI_PROGRAM.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                )}
              </AField>
              <AField id="npg-nama_program" label="Nama program" error={programErr.nama_program} style={{ margin: 0, flex: 1, minWidth: 180 }}>
                {(a) => <input {...a} value={newProgram.nama_program} onChange={(e) => { setNewProgram({ ...newProgram, nama_program: e.target.value }); if (programErr.nama_program && e.target.value.trim()) setProgramErr({ ...programErr, nama_program: undefined }); }} />}
              </AField>
              <AField id="npg-tanggal" label="Tanggal" optional style={{ margin: 0 }}>
                {(a) => (
                  <input {...a} type="date" value={newProgram.tanggal} onChange={(e) => {
                    const tgl = e.target.value;
                    const tahunDariTanggal = tgl ? parseInt(tgl.slice(0, 4), 10) : newProgram.tahun;
                    setNewProgram({ ...newProgram, tanggal: tgl, tahun: tahunDariTanggal });
                  }} />
                )}
              </AField>
              <button type="submit" className="btn-primary" style={{ marginTop: 24 }}>Simpan program</button>
            </div>
          </form>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 12 }}>
          {KATEGORI_PROGRAM.map((kat) => (
            <div key={kat} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{kat}</div>
              {programByKategori[kat].length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Belum ada.</div>
              ) : groupProgramByNama(programByKategori[kat]).map((g, i) => {
                const groupKey = kat + '|' + g.nama;
                const isOpen = expandedProgram[groupKey];
                return (
                  <div key={groupKey} style={{ padding: '5px 0', borderTop: i > 0 ? '1px solid var(--line)' : 'none' }}>
                    {(() => {
                      const label = (
                        <span style={{ fontSize: 12 }}>
                          {g.nama}
                          {g.count > 1 && <span style={{ color: 'var(--teal-500)', fontWeight: 700 }}> · {g.count}x</span>}
                          {g.bulanLabel && <span style={{ color: 'var(--ink-soft)' }}> ({g.bulanLabel})</span>}
                        </span>
                      );
                      return g.count === 1 ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                          {label}
                          {isAdmin && <button type="button" className="no-print btn-danger-link" onClick={() => hapusProgram(g.entries[0].id)} aria-label={`Hapus program ${g.nama}`}>Hapus</button>}
                        </div>
                      ) : (
                        <button type="button" className="row-toggle" aria-expanded={Boolean(isOpen)} onClick={() => setExpandedProgram({ ...expandedProgram, [groupKey]: !isOpen })}>
                          {label}
                          <Icon name="bawah" size={14} />
                        </button>
                      );
                    })()}
                    {isOpen && g.count > 1 && (
                      <div className="no-print" style={{ marginTop: 4, paddingLeft: 10, borderLeft: '2px solid var(--line)' }}>
                        {g.entries.map((e) => (
                          <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '3px 0', color: 'var(--ink-soft)' }}>
                            <span>{e.tanggal ? new Date(e.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : `Tahun ${e.tahun}`}</span>
                            {isAdmin && <button type="button" className="btn-danger-link" onClick={() => hapusProgram(e.id)} aria-label={`Hapus ${g.nama} ${e.tanggal || e.tahun}`}>Hapus</button>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {isAdmin && log.length > 0 && (
        <div className="card no-print">
          <h4 style={{ fontSize: 15, marginBottom: 10 }}>Riwayat Perubahan Terakhir</h4>
          <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
            {log.map((l, i) => (
              <div key={i} style={{ padding: '6px 0', borderTop: i > 0 ? '1px solid var(--line)' : 'none' }}>
                <strong>{l.aksi}</strong> — {l.detail} <span style={{ float: 'right' }}>{new Date(l.created_at).toLocaleString('id-ID')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
