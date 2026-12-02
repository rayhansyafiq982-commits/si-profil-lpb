'use client';

import { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { supabase, LEGALITAS_OPSI } from '../lib/supabase';
import Icon from './Icon';

const BIDANG_OPSI = ['Kuliner', 'Pertanian', 'Peternakan', 'Perikanan', 'Kerajinan', 'Jasa', 'Lainnya'];
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

// Terima "12.000.000", "12000000", "Rp 12 000 000" atau "12,5" (desimal) lalu kembalikan angka.
function parseRupiah(raw) {
  if (raw == null) return NaN;
  let s = String(raw).replace(/rp/gi, '').replace(/\s/g, '');
  if (!s) return NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return parseFloat(s);
}
const rupiah = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

function nilaiAwal(existingData) {
  const u = existingData?.umkm || {};
  return {
    profil: {
      nama_umkm: u.nama_umkm || '',
      nama_pemilik: u.nama_pemilik || '',
      no_hp: u.no_hp || '',
      daerah: u.daerah || '',
      wilayah: u.wilayah || '',
      tahun_masuk: u.tahun_masuk || '',
      bidang_usaha: u.bidang_usaha || '',
      spesialisasi: u.spesialisasi || '',
      produk_unggulan: u.produk_unggulan || '',
    },
    legalitasChips: (existingData?.legalitas || []).map((l) => l.jenis_legalitas).filter((v) => LEGALITAS_OPSI.includes(v)),
    catatanLegalitas: (existingData?.legalitas || []).find((l) => l.catatan)?.catatan || '',
    produkList: existingData?.produk?.length ? existingData.produk : [{ nama_produk: '', kategori: '', varian: '' }],
    kemasanList: existingData?.kemasan?.length ? existingData.kemasan : [{ jenis_kemasan: '', ukuran: '' }],
    pelatihanList: [''],
  };
}

// Satu kolom isian dengan label, petunjuk dan pesan galat yang terhubung lewat aria-describedby.
function Field({ id, label, optional, required, hint, error, children }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="pf-field">
      <label className="pf-label" htmlFor={id}>
        {label}
        {optional && <span className="pf-opt">(opsional)</span>}
        {required && <span className="pf-req">Wajib</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined })}
      {hint && <div className="pf-hint" id={`${id}-hint`}>{hint}</div>}
      {error && (
        <div className="pf-error" id={`${id}-err`}>
          <Icon name="peringatan" size={15} /> {error}
        </div>
      )}
    </div>
  );
}

export default function UmkmForm({ mode, existingData }) {
  // mode: 'baru' | 'update'
  const isUpdate = mode === 'update';
  const LANGKAH = isUpdate
    ? ['Profil', 'Legalitas', 'Produk', 'Kemasan', 'Omzet']
    : ['Profil', 'Legalitas', 'Produk', 'Kemasan', 'Pelatihan'];

  const awal = nilaiAwal(existingData);
  const [step, setStep] = useState(1);
  const [stepTerjauh, setStepTerjauh] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selesai, setSelesai] = useState(false);
  const [hasilLink, setHasilLink] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [tersalin, setTersalin] = useState(false);
  const [errors, setErrors] = useState({});

  const [profil, setProfil] = useState(awal.profil);
  const [legalitasChips, setLegalitasChips] = useState(awal.legalitasChips);
  const [catatanLegalitas, setCatatanLegalitas] = useState(awal.catatanLegalitas);
  const [produkList, setProdukList] = useState(awal.produkList);
  const [kemasanList, setKemasanList] = useState(awal.kemasanList);
  const [pelatihanList, setPelatihanList] = useState(awal.pelatihanList);

  const now = new Date();
  const bulanIni = now.getMonth() + 1;
  const tahunIni = now.getFullYear();
  const [omzetInput, setOmzetInput] = useState('');
  const [profitInput, setProfitInput] = useState('');
  const riwayatOmzet = existingData?.omzetRiwayat || [];

  const judulRef = useRef(null);

  // Honeypot anti-bot: field ini disembunyikan dari mata manusia lewat CSS,
  // tapi bot yang isi form otomatis biasanya tetap mengisinya.
  const [honeypot, setHoneypot] = useState('');

  // Simpan draft otomatis ke perangkat ini supaya isian tidak hilang kalau sinyal putus di tengah jalan.
  const draftKey = `siprofil_draft_${mode}_${existingData?.umkm?.id_umkm || 'baru'}`;
  const [draftDipulihkan, setDraftDipulihkan] = useState(false);
  const [draftTersimpan, setDraftTersimpan] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const d = JSON.parse(saved);
        if (!d.diubah) { localStorage.removeItem(draftKey); return; }
        if (d.profil) setProfil(d.profil);
        if (d.legalitasChips) setLegalitasChips(d.legalitasChips);
        if (d.catatanLegalitas) setCatatanLegalitas(d.catatanLegalitas);
        if (d.produkList) setProdukList(d.produkList);
        if (d.kemasanList) setKemasanList(d.kemasanList);
        if (d.pelatihanList) setPelatihanList(d.pelatihanList);
        if (d.step) { setStep(d.step); setStepTerjauh(d.stepTerjauh || d.step); }
        setDraftDipulihkan(true);
      }
    } catch (e) { /* abaikan kalau localStorage tidak tersedia */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selesai) return;
    // Draf hanya disimpan setelah ada yang benar-benar diubah, supaya kunjungan kosong
    // tidak memunculkan pesan "isian dipulihkan" di kunjungan berikutnya.
    const isi = { profil, legalitasChips, catatanLegalitas, produkList, kemasanList, pelatihanList };
    const a = nilaiAwal(existingData);
    const diubah = step > 1 || JSON.stringify(isi) !== JSON.stringify({ profil: a.profil, legalitasChips: a.legalitasChips, catatanLegalitas: a.catatanLegalitas, produkList: a.produkList, kemasanList: a.kemasanList, pelatihanList: a.pelatihanList });
    if (!diubah) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ ...isi, step, stepTerjauh, diubah: true }));
      setDraftTersimpan(true);
    } catch (e) { /* abaikan kalau localStorage penuh/tidak tersedia */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, profil, legalitasChips, catatanLegalitas, produkList, kemasanList, pelatihanList]);

  function hapusDraft() {
    try { localStorage.removeItem(draftKey); } catch (e) {}
  }

  function mulaiDariAwal() {
    hapusDraft();
    const a = nilaiAwal(existingData);
    setProfil(a.profil); setLegalitasChips(a.legalitasChips); setCatatanLegalitas(a.catatanLegalitas);
    setProdukList(a.produkList); setKemasanList(a.kemasanList); setPelatihanList(a.pelatihanList);
    setStep(1); setStepTerjauh(1); setErrors({}); setDraftDipulihkan(false);
  }

  // Pindah langkah: gulir ke atas dan pindahkan fokus ke judul langkah supaya pembaca layar ikut.
  function keLangkah(n) {
    setStep(n);
    setStepTerjauh((s) => Math.max(s, n));
    setError('');
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      judulRef.current?.focus({ preventScroll: true });
    });
  }

  // ---- Validasi profil (saat keluar kolom & saat lanjut) ----
  function cekProfil(p = profil) {
    const e = {};
    if (!p.nama_umkm.trim()) e.nama_umkm = 'Tulis nama usaha Anda, mis. "Keripik Bu Sari".';
    if (p.tahun_masuk) {
      const t = Number(p.tahun_masuk);
      if (!Number.isInteger(t) || t < 1990 || t > tahunIni) e.tahun_masuk = `Tulis tahun 4 angka antara 1990 dan ${tahunIni}, mis. 2023.`;
    }
    const hp = String(p.no_hp || '').replace(/[\s-]/g, '');
    if (hp && !/^(\+62|62|0)8\d{7,12}$/.test(hp)) e.no_hp = 'Nomor HP diawali 08 atau +62, 10–13 angka. Contoh: 0812 3456 7890.';
    return e;
  }
  // Saat keluar kolom hanya cek format; kolom wajib kosong baru dilaporkan saat Lanjut.
  function blurProfil(key) {
    if (!String(profil[key] ?? '').trim()) return;
    const e = cekProfil();
    setErrors((prev) => ({ ...prev, [key]: e[key] }));
  }
  function ubahProfil(key, value) {
    const baru = { ...profil, [key]: value };
    setProfil(baru);
    // Saat mengetik hanya menghapus galat yang sudah tampil, tidak menambah galat baru.
    if (errors[key] && !cekProfil(baru)[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }
  function lanjutDariProfil() {
    const e = cekProfil();
    setErrors(e);
    const pertama = ['nama_umkm', 'no_hp', 'tahun_masuk'].find((k) => e[k]);
    if (pertama) {
      document.getElementById(`pf-${pertama}`)?.focus();
      return;
    }
    keLangkah(2);
  }

  function toggleLegalitas(opsi) {
    setLegalitasChips((prev) => {
      if (opsi === 'Belum ada') return prev.includes(opsi) ? [] : ['Belum ada'];
      const tanpaBelum = prev.filter((o) => o !== 'Belum ada');
      return tanpaBelum.includes(opsi) ? tanpaBelum.filter((o) => o !== opsi) : [...tanpaBelum, opsi];
    });
  }
  function updateProduk(i, field, value) {
    setProdukList((prev) => prev.map((p, idx) => idx === i ? { ...p, [field]: value } : p));
  }
  function updateKemasan(i, field, value) {
    setKemasanList((prev) => prev.map((p, idx) => idx === i ? { ...p, [field]: value } : p));
  }
  function updatePelatihan(i, value) {
    setPelatihanList((prev) => prev.map((p, idx) => idx === i ? value : p));
  }

  const omzetAngka = parseRupiah(omzetInput);
  const profitAngka = parseRupiah(profitInput);
  const omzetKecil = omzetAngka > 0 && omzetAngka < 1000;

  async function submitSemua({ lewatiOmzet = false } = {}) {
    if (loading) return;
    if (honeypot) {
      // Kemungkinan besar bot — hentikan diam-diam tanpa kasih tahu detail deteksinya.
      setSelesai(true);
      return;
    }
    const kirimOmzet = isUpdate && !lewatiOmzet && (omzetInput || profitInput);
    setLoading(true);
    setError('');
    try {
      // Semua penulisan data (profil, legalitas, produk, kemasan, omzet, pendaftaran baru)
      // lewat satu fungsi database (RPC) yang memvalidasi akses_token di server.
      const { data: hasil, error: rpcErr } = await supabase.rpc('submit_umkm_mandiri', {
        p_id_umkm: existingData?.umkm?.id_umkm || null,
        p_token: existingData?.umkm?.akses_token || null,
        p_is_baru: !isUpdate,
        p_profil: profil,
        p_legalitas: { chips: legalitasChips, catatan: catatanLegalitas },
        p_produk: produkList,
        p_kemasan: kemasanList,
        p_pelatihan: !isUpdate ? pelatihanList : null,
        p_omzet: kirimOmzet
          ? {
              omzet: Number.isFinite(omzetAngka) ? String(omzetAngka) : '',
              profit: Number.isFinite(profitAngka) ? String(profitAngka) : '',
            }
          : null,
      });
      if (rpcErr) throw rpcErr;

      const finalId = hasil.id_umkm;
      const finalToken = hasil.akses_token;

      if (!isUpdate) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const link = `${origin}/f/${finalId}/${finalToken}`;
        setHasilLink(link);
        const qr = await QRCode.toDataURL(link, { width: 320, margin: 1, color: { dark: '#0B3B3C', light: '#FFFFFF' } });
        setQrDataUrl(qr);
      }

      setSelesai(true);
      hapusDraft();
      window.scrollTo({ top: 0 });
    } catch (e) {
      const offline = !e?.code;
      setError(offline
        ? 'Koneksi internet terputus atau lambat. Isian Anda tetap tersimpan di perangkat ini.'
        : 'Server menolak data: ' + (e.message || 'alasan tidak diketahui') + '. Isian Anda tetap tersimpan di perangkat ini.');
    }
    setLoading(false);
  }

  async function salinLink() {
    try {
      await navigator.clipboard.writeText(hasilLink);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2500);
    } catch (e) { /* clipboard tidak tersedia: link tetap bisa disalin manual */ }
  }

  // =================== Layar selesai ===================
  if (selesai) {
    return (
      <div className="pf-card pf-done" role="status">
        <div className="pf-done-ico"><Icon name="centang" size={30} strokeWidth={2.4} /></div>
        <h2 className="pf-card-title">{isUpdate ? 'Data berhasil diperbarui' : 'Pendaftaran berhasil'}</h2>
        <p className="pf-card-sub" style={{ maxWidth: 420, margin: '8px auto 0' }}>
          Terima kasih, data <strong>{profil.nama_umkm}</strong> sudah {isUpdate ? 'diperbarui' : 'terdaftar'}.
          {isUpdate ? ' Kembali ke link ini setiap bulan untuk mencatat omzet.' : ' Simpan link pribadi di bawah ini.'}
        </p>

        {hasilLink && (
          <div className="pf-link-card">
            <div className="pf-section-title" style={{ marginBottom: 4 }}>Link pribadi UMKM ini</div>
            <p className="pf-hint" style={{ marginTop: 0 }}>
              Ini kunci permanen untuk memperbarui data kapan saja, tidak bergantung nomor HP. Simpan atau foto QR-nya.
            </p>
            {qrDataUrl && <img src={qrDataUrl} alt={`QR code link pribadi ${profil.nama_umkm}`} className="pf-qr" />}
            <div className="pf-link">{hasilLink}</div>
            <div className="pf-link-actions">
              <button type="button" className="pf-btn pf-btn-secondary" onClick={salinLink}>
                <Icon name={tersalin ? 'centang' : 'salin'} size={17} /> {tersalin ? 'Link tersalin' : 'Salin link'}
              </button>
              {qrDataUrl && (
                <a className="pf-btn pf-btn-secondary" href={qrDataUrl} download={`QR-${profil.nama_umkm || 'UMKM'}.png`}>
                  <Icon name="unduh" size={17} /> Unduh QR
                </a>
              )}
            </div>
            <span className="sr-only" aria-live="polite">{tersalin ? 'Link tersalin' : ''}</span>
          </div>
        )}

        {!isUpdate && (
          <button type="button" className="pf-btn pf-btn-secondary" style={{ marginTop: 20 }} onClick={() => window.location.reload()}>
            <Icon name="tambah" size={17} /> Daftarkan UMKM lain
          </button>
        )}
      </div>
    );
  }

  // =================== Formulir ===================
  const tombolKembali = (n) => (
    <button type="button" className="pf-btn pf-btn-secondary" onClick={() => keLangkah(n)}>
      <Icon name="kembali" size={17} /> Kembali
    </button>
  );
  const judul = (n, teks, sub) => (
    <div className="pf-card-head">
      <div className="pf-card-k">Langkah {n} dari {LANGKAH.length}</div>
      <h2 className="pf-card-title" ref={judulRef} tabIndex={-1}>{teks}</h2>
      {sub && <p className="pf-card-sub">{sub}</p>}
    </div>
  );

  return (
    <div>
      {/* Honeypot anti-bot — tidak terlihat manusia, bot form-filler biasanya tetap mengisi ini */}
      <input
        type="text" name="website" value={honeypot} onChange={(e) => setHoneypot(e.target.value)}
        style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
        tabIndex={-1} autoComplete="off" aria-hidden="true"
      />

      {draftDipulihkan && (
        <div className="pf-note info">
          <Icon name="simpan" size={18} />
          <div className="pf-note-body">Isian yang belum terkirim dari kunjungan sebelumnya sudah dipulihkan.</div>
          <button type="button" className="pf-note-link" onClick={mulaiDariAwal}>Mulai dari awal</button>
        </div>
      )}

      <ol className="pf-steps" aria-label="Langkah pengisian">
        {LANGKAH.map((label, i) => {
          const n = i + 1;
          const kelas = n === step ? 'now' : n < step || n <= stepTerjauh ? 'done' : '';
          const bisaKlik = n !== step && n <= stepTerjauh && !(n > 1 && Object.keys(cekProfil()).length);
          return (
            <li key={label} className={`pf-step ${kelas}`}>
              <span className="pf-step-bar" />
              <button
                type="button" className="pf-step-btn" data-click={bisaKlik ? '1' : '0'}
                onClick={() => bisaKlik && keLangkah(n)} disabled={!bisaKlik}
                aria-current={n === step ? 'step' : undefined}
              >
                <span className="pf-step-n">{kelas === 'done' ? <Icon name="centang" size={11} strokeWidth={3} /> : n}</span>
                <span className="pf-step-label">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {error && (
        <div className="pf-note bad" role="alert">
          <Icon name="peringatan" size={18} />
          <div className="pf-note-body"><strong>Data belum tersimpan</strong>{error}</div>
          <button type="button" className="pf-note-link" onClick={() => submitSemua()}>Coba lagi</button>
        </div>
      )}

      {step === 1 && (
        <form className="pf-card" noValidate onSubmit={(e) => { e.preventDefault(); lanjutDariProfil(); }}>
          {judul(1, 'Profil usaha', 'Hanya nama usaha yang wajib. Kolom lain boleh dilengkapi sekarang atau nanti lewat link pribadi.')}

          <Field id="pf-nama_umkm" label="Nama usaha" required error={errors.nama_umkm}>
            {(a) => <input {...a} className="pf-input" value={profil.nama_umkm} onChange={(e) => ubahProfil('nama_umkm', e.target.value)} onBlur={() => blurProfil('nama_umkm')} autoComplete="organization" placeholder="mis. Keripik Bu Sari" />}
          </Field>
          <div className="pf-grid">
            <Field id="pf-nama_pemilik" label="Nama pemilik" optional>
              {(a) => <input {...a} className="pf-input" value={profil.nama_pemilik} onChange={(e) => ubahProfil('nama_pemilik', e.target.value)} autoComplete="name" />}
            </Field>
            <Field id="pf-no_hp" label="Nomor WhatsApp" optional error={errors.no_hp} hint="Hanya untuk dihubungi Fasilitator.">
              {(a) => <input {...a} className="pf-input" type="tel" inputMode="tel" autoComplete="tel" value={profil.no_hp} onChange={(e) => ubahProfil('no_hp', e.target.value)} onBlur={() => blurProfil('no_hp')} placeholder="0812 3456 7890" />}
            </Field>
          </div>

          <div className="pf-section">
            <div className="pf-section-title">Lokasi & usaha</div>
            <div className="pf-grid">
              <Field id="pf-daerah" label="Daerah" optional hint="Kelurahan atau desa">
                {(a) => <input {...a} className="pf-input" value={profil.daerah} onChange={(e) => ubahProfil('daerah', e.target.value)} />}
              </Field>
              <Field id="pf-wilayah" label="Wilayah" optional hint="Kecamatan">
                {(a) => <input {...a} className="pf-input" value={profil.wilayah} onChange={(e) => ubahProfil('wilayah', e.target.value)} />}
              </Field>
              <Field id="pf-bidang_usaha" label="Bidang usaha" optional>
                {(a) => (
                  <select {...a} className="pf-input" value={profil.bidang_usaha} onChange={(e) => ubahProfil('bidang_usaha', e.target.value)}>
                    <option value="">Pilih bidang usaha</option>
                    {BIDANG_OPSI.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                )}
              </Field>
              <Field id="pf-tahun_masuk" label="Tahun bergabung" optional error={errors.tahun_masuk}>
                {(a) => <input {...a} className="pf-input" inputMode="numeric" maxLength={4} value={profil.tahun_masuk} onChange={(e) => ubahProfil('tahun_masuk', e.target.value.replace(/\D/g, ''))} onBlur={() => blurProfil('tahun_masuk')} placeholder={String(tahunIni)} />}
              </Field>
            </div>
            <Field id="pf-spesialisasi" label="Spesialisasi" optional>
              {(a) => <input {...a} className="pf-input" value={profil.spesialisasi} onChange={(e) => ubahProfil('spesialisasi', e.target.value)} placeholder="mis. Olahan ikan laut" />}
            </Field>
            <Field id="pf-produk_unggulan" label="Produk unggulan" optional>
              {(a) => <input {...a} className="pf-input" value={profil.produk_unggulan} onChange={(e) => ubahProfil('produk_unggulan', e.target.value)} placeholder="mis. Amplang ikan tenggiri" />}
            </Field>
          </div>

          <div className="pf-actions">
            <button type="submit" className="pf-btn pf-btn-primary" onMouseDown={(e) => e.preventDefault()}>Lanjut ke legalitas</button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="pf-card">
          {judul(2, 'Legalitas', 'Pilih semua izin yang sudah dimiliki. Lewati jika belum ada.')}
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 18px' }}>
            <legend className="pf-label">Izin yang dimiliki</legend>
            <div className="pf-chips">
              {LEGALITAS_OPSI.map((opsi) => (
                <button
                  key={opsi} type="button" className="pf-chip" aria-pressed={legalitasChips.includes(opsi)}
                  onClick={() => toggleLegalitas(opsi)}
                >
                  <Icon name="centang" size={15} strokeWidth={2.6} /> {opsi}
                </button>
              ))}
            </div>
          </fieldset>
          <Field id="pf-catatan" label="Catatan legalitas" optional>
            {(a) => <input {...a} className="pf-input" value={catatanLegalitas} onChange={(e) => setCatatanLegalitas(e.target.value)} placeholder="mis. PIRT sedang proses perpanjangan" />}
          </Field>
          <div className="pf-actions">
            {tombolKembali(1)}
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => keLangkah(3)}>Lanjut ke produk</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="pf-card">
          {judul(3, 'Produk', 'Tulis produk yang dijual. Tambahkan sebanyak yang perlu.')}
          {produkList.map((p, i) => (
            <div key={i} className="pf-item">
              <div className="pf-item-head">
                <span className="pf-item-title">Produk {i + 1}</span>
                {produkList.length > 1 && (
                  <button type="button" className="pf-item-del" onClick={() => setProdukList(produkList.filter((_, idx) => idx !== i))} aria-label={`Hapus produk ${i + 1}`}>
                    <Icon name="hapus" size={15} /> Hapus
                  </button>
                )}
              </div>
              <Field id={`pf-produk-${i}`} label="Nama produk">
                {(a) => <input {...a} className="pf-input" value={p.nama_produk || ''} onChange={(e) => updateProduk(i, 'nama_produk', e.target.value)} placeholder="mis. Amplang ikan" />}
              </Field>
              <div className="pf-grid">
                <Field id={`pf-kategori-${i}`} label="Kategori" optional>
                  {(a) => <input {...a} className="pf-input" value={p.kategori || ''} onChange={(e) => updateProduk(i, 'kategori', e.target.value)} placeholder="mis. Makanan ringan" />}
                </Field>
                <Field id={`pf-varian-${i}`} label="Varian" optional>
                  {(a) => <input {...a} className="pf-input" value={p.varian || ''} onChange={(e) => updateProduk(i, 'varian', e.target.value)} placeholder="mis. Original, pedas" />}
                </Field>
              </div>
            </div>
          ))}
          <button type="button" className="pf-add" onClick={() => setProdukList([...produkList, { nama_produk: '', kategori: '', varian: '' }])}>
            <Icon name="tambah" size={17} /> Tambah produk
          </button>
          <div className="pf-actions">
            {tombolKembali(2)}
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => keLangkah(4)}>Lanjut ke kemasan</button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="pf-card">
          {judul(4, 'Kemasan', 'Jenis dan ukuran kemasan yang dipakai.')}
          {kemasanList.map((k, i) => (
            <div key={i} className="pf-item">
              <div className="pf-item-head">
                <span className="pf-item-title">Kemasan {i + 1}</span>
                {kemasanList.length > 1 && (
                  <button type="button" className="pf-item-del" onClick={() => setKemasanList(kemasanList.filter((_, idx) => idx !== i))} aria-label={`Hapus kemasan ${i + 1}`}>
                    <Icon name="hapus" size={15} /> Hapus
                  </button>
                )}
              </div>
              <div className="pf-grid">
                <Field id={`pf-kemasan-${i}`} label="Jenis kemasan">
                  {(a) => <input {...a} className="pf-input" value={k.jenis_kemasan || ''} onChange={(e) => updateKemasan(i, 'jenis_kemasan', e.target.value)} placeholder="mis. Standing pouch" />}
                </Field>
                <Field id={`pf-ukuran-${i}`} label="Ukuran" optional>
                  {(a) => <input {...a} className="pf-input" value={k.ukuran || ''} onChange={(e) => updateKemasan(i, 'ukuran', e.target.value)} placeholder="mis. 250 gram" />}
                </Field>
              </div>
            </div>
          ))}
          <button type="button" className="pf-add" onClick={() => setKemasanList([...kemasanList, { jenis_kemasan: '', ukuran: '' }])}>
            <Icon name="tambah" size={17} /> Tambah kemasan
          </button>
          <div className="pf-actions">
            {tombolKembali(3)}
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => keLangkah(5)}>
              {isUpdate ? 'Lanjut ke omzet' : 'Lanjut ke pelatihan'}
            </button>
          </div>
        </div>
      )}

      {step === 5 && !isUpdate && (
        <div className="pf-card">
          {judul(5, 'Program pelatihan', 'Pelatihan yang pernah atau sedang diikuti. Kosongkan jika belum ada.')}
          {pelatihanList.map((nama, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <Field id={`pf-pelatihan-${i}`} label={`Nama pelatihan ${i + 1}`} optional>
                  {(a) => <input {...a} className="pf-input" value={nama} onChange={(e) => updatePelatihan(i, e.target.value)} placeholder="mis. Higiene & sertifikasi PIRT" />}
                </Field>
              </div>
              {pelatihanList.length > 1 && (
                <button type="button" className="pf-item-del" style={{ marginTop: 34 }} onClick={() => setPelatihanList(pelatihanList.filter((_, idx) => idx !== i))} aria-label={`Hapus pelatihan ${i + 1}`}>
                  <Icon name="hapus" size={16} />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="pf-add" onClick={() => setPelatihanList([...pelatihanList, ''])}>
            <Icon name="tambah" size={17} /> Tambah pelatihan
          </button>
          <div className="pf-actions">
            {tombolKembali(4)}
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => submitSemua()} disabled={loading} aria-busy={loading}>
              {loading ? <><span className="pf-spin" /> Mengirim…</> : 'Kirim pendaftaran'}
            </button>
          </div>
        </div>
      )}

      {step === 5 && isUpdate && (
        <div className="pf-card">
          {judul(5, `Omzet ${BULAN[bulanIni - 1]} ${tahunIni}`, 'Catat pendapatan kotor bulan ini. Lewati jika belum ada angkanya.')}
          <div className="pf-grid">
            <Field id="pf-omzet" label="Omzet (Rp)" optional hint={!omzetKecil && !(omzetAngka >= 1000) ? 'Tulis angka penuh, mis. 12000000 untuk 12 juta.' : undefined}>
              {(a) => <input {...a} className="pf-input" inputMode="decimal" value={omzetInput} onChange={(e) => setOmzetInput(e.target.value)} placeholder="12000000" />}
            </Field>
            <Field id="pf-profit" label="Keuntungan (Rp)" optional>
              {(a) => <input {...a} className="pf-input" inputMode="decimal" value={profitInput} onChange={(e) => setProfitInput(e.target.value)} placeholder="7200000" />}
            </Field>
          </div>
          {omzetAngka >= 1000 && <div className="pf-money" style={{ marginTop: -10, marginBottom: 14 }}>Omzet tercatat: {rupiah(omzetAngka)}</div>}
          {omzetKecil && (
            <div className="pf-warn" role="status" style={{ marginTop: -8, marginBottom: 14 }}>
              <Icon name="peringatan" size={17} />
              <div>
                {omzetInput} rupiah kelihatan kecil sekali. Maksudnya {rupiah(omzetAngka * 1e6)}?{' '}
                <button type="button" onClick={() => setOmzetInput(String(Math.round(omzetAngka * 1e6)))}>Ubah jadi {rupiah(omzetAngka * 1e6)}</button>
                <div style={{ marginTop: 2, opacity: 0.85 }}>Jika memang benar, data tetap bisa disimpan.</div>
              </div>
            </div>
          )}

          {riwayatOmzet.length > 0 && (
            <div className="pf-section" style={{ marginTop: 4 }}>
              <div className="pf-section-title">Riwayat omzet tercatat</div>
              <div className="pf-history">
                {riwayatOmzet.map((r, i) => (
                  <div key={i} className="pf-history-row">
                    <span>{BULAN[r.bulan - 1]} {r.tahun}</span>
                    <span>{r.omzet != null ? rupiah(Number(r.omzet)) : '–'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pf-actions">
            {tombolKembali(4)}
            <button type="button" className="pf-btn pf-btn-primary" onClick={() => submitSemua()} disabled={loading} aria-busy={loading}>
              {loading ? <><span className="pf-spin" /> Menyimpan…</> : 'Simpan perubahan'}
            </button>
          </div>
          <button type="button" className="pf-btn pf-btn-secondary" style={{ width: '100%', marginTop: 10, fontWeight: 600 }} onClick={() => submitSemua({ lewatiOmzet: true })} disabled={loading}>
            Simpan tanpa omzet
          </button>
        </div>
      )}

      {draftTersimpan && (
        <div className="pf-saved" aria-live="polite">
          <Icon name="centang" size={14} strokeWidth={2.4} /> Draf tersimpan otomatis di perangkat ini
        </div>
      )}
    </div>
  );
}
