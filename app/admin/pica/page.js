'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { useRole } from '../../../lib/RoleContext';
import { BULAN, BULAN_PANJANG, angka, rupiah } from '../../../lib/format';
import Icon from '../../../components/Icon';
import { AField, FormAlert, pesanGagal, useEscape, fokusGalatPertama } from '../../../components/AdminForm';

// PICA = Problem Identification & Corrective Action. Satu baris = satu kegiatan (kunjungan)
// program dalam satu bulan, berisi hasil kegiatan, masalah yang ditemukan dan tindakan
// perbaikannya. Data awal dipindahkan dari sheet "PICA" di spreadsheet LPB 2026.
// Tiap PICA bisa ditautkan ke program resmi (program_rencana); kunjungan-kunjungan satu
// program lalu bisa dirangkum jadi satu PICA utuh di tampilan "Per program".

const STATUS = {
  'Done': { label: 'Selesai', cls: 'ok' },
  'Working on it': { label: 'Berjalan', cls: 'warn' },
  'Stuck': { label: 'Terkendala', cls: 'bad' },
};
const STATUS_URUT = ['Working on it', 'Done', 'Stuck'];
const KATEGORI_URUT = ['Pendampingan', 'Pelatihan', 'Pemasaran', 'Pembiayaan', 'Lainnya'];
const BUCKET = 'pica-foto';
const MAKS_FOTO_SEKALI = 12;

// Teks hasil di sheet biasanya berbentuk "Kegiatan : ... Result : ...". Pisahkan supaya
// hasil (result) bisa ditonjolkan saat presentasi.
function pisahHasil(t) {
  if (!t) return { kegiatan: '', result: '' };
  const m = t.match(/^[ \t]*result[ \t]*:?[ \t]*/im);
  if (!m) return { kegiatan: '', result: t.trim() };
  return {
    kegiatan: t.slice(0, m.index).replace(/^\s*kegiatan\s*:?\s*/i, '').trim(),
    result: t.slice(m.index + m[0].length).trim(),
  };
}

function labelPeriode(p, pendek = false) {
  if (p.bulan) return (pendek ? BULAN : BULAN_PANJANG)[p.bulan - 1];
  return p.periode_teks || 'Rekap';
}

// Warna avatar tetap per orang supaya mudah dikenali saat presentasi.
const WARNA_PIC = ['#0f5257', '#8a4f14', '#5b4a9c', '#2f7a4b', '#9c3b26', '#1f5f8b'];
function warnaPic(nama) {
  let h = 0;
  for (const c of nama || '') h = (h * 31 + c.charCodeAt(0)) % 997;
  return WARNA_PIC[h % WARNA_PIC.length];
}

const adaAngka = (v) => v !== null && v !== undefined;
function teksBudget(p) {
  if (adaAngka(p.sisa_budget)) return rupiah(p.sisa_budget);
  return p.catatan_budget || '—';
}

const normal = (s) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Rangkaian bulan jadi teks ringkas: [2,3,7] -> "Feb, Mar, Jul"
function daftarBulan(list) {
  return list.map((b) => BULAN[b - 1]).join(', ');
}

// Kecilkan foto di browser sebelum diunggah: sisi terpanjang 1600 px, JPEG kualitas 0,82.
// Foto HP 4-8 MB biasanya jadi 200-500 KB, cukup tajam untuk layar presentasi.
async function kecilkanFoto(file, maks = 1600) {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * skala);
  const h = Math.round(bmp.height * skala);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return new Promise((ok, gagal) => c.toBlob((b) => (b ? ok(b) : gagal(new Error('Foto tidak bisa diproses'))), 'image/jpeg', 0.82));
}

export default function PicaPage() {
  const { isAdmin } = useRole();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [info, setInfo] = useState('');
  const [rows, setRows] = useState([]);
  const [tim, setTim] = useState({});
  const [rencana, setRencana] = useState([]);
  const [foto, setFoto] = useState({}); // pica_id -> [{id, path, url, keterangan}]
  const [tahun, setTahun] = useState(2026);
  const [tampilan, setTampilan] = useState('bulan'); // 'bulan' | 'program'
  const [periode, setPeriode] = useState(null); // 1..12 | 'rekap' | 'semua'
  const [cari, setCari] = useState('');
  const [fPic, setFPic] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [form, setForm] = useState(null); // null | {} (baru) | baris (ubah)
  const [hapus, setHapus] = useState(null);
  const [hapusErr, setHapusErr] = useState('');
  const [menghapus, setMenghapus] = useState(false);
  const [presentasi, setPresentasi] = useState(false);
  const [lihatFoto, setLihatFoto] = useState(null); // {fotos, i}
  const [impor, setImpor] = useState(false);
  const [menyiapkanCetak, setMenyiapkanCetak] = useState(false);

  // Foto dimuat lazy; sebelum cetak/PDF semua foto dimuat dulu supaya tidak tercetak kosong.
  useEffect(() => {
    const muatSemua = () => document.querySelectorAll('.pica-page img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
    window.addEventListener('beforeprint', muatSemua);
    return () => window.removeEventListener('beforeprint', muatSemua);
  }, []);
  async function cetak() {
    setMenyiapkanCetak(true);
    const imgs = [...document.querySelectorAll('.pica-page img')];
    imgs.forEach((i) => { i.loading = 'eager'; });
    const tunggu = imgs.filter((i) => !i.complete).map((i) => new Promise((ok) => { i.addEventListener('load', ok, { once: true }); i.addEventListener('error', ok, { once: true }); }));
    await Promise.race([Promise.all(tunggu), new Promise((ok) => setTimeout(ok, 6000))]);
    setMenyiapkanCetak(false);
    window.print();
  }
  const pembukaRef = useRef(null);
  const periodeBerikut = useRef(null);

  const muatFoto = useCallback(async () => {
    const { data, error } = await supabase.from('pica_foto').select('id, pica_id, path, keterangan, urutan').order('urutan').order('id');
    if (error || !data?.length) { setFoto({}); return; }
    const { data: tanda } = await supabase.storage.from(BUCKET).createSignedUrls(data.map((f) => f.path), 60 * 60 * 6);
    const url = {};
    (tanda || []).forEach((t) => { if (t.signedUrl) url[t.path] = t.signedUrl; });
    const m = {};
    data.forEach((f) => { (m[f.pica_id] = m[f.pica_id] || []).push({ ...f, url: url[f.path] || null }); });
    setFoto(m);
  }, []);

  const muat = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    const [p, t, r] = await Promise.all([
      supabase.from('pica').select('*').order('tahun').order('urutan').order('id'),
      supabase.from('tim_lpb').select('inisial, nama, jabatan'),
      supabase.from('program_rencana').select('id, nama_program, kategori, tahun').order('kategori').order('nama_program'),
      muatFoto(),
    ]);
    if (p.error) setLoadErr(pesanGagal(p.error));
    setRows(p.data || []);
    const m = {};
    (t.data || []).forEach((x) => { m[x.inisial] = x; });
    setTim(m);
    setRencana(r.data || []);
    setLoading(false);
  }, [muatFoto]);

  useEffect(() => { muat(); }, [muat]);

  const rencanaMap = useMemo(() => {
    const m = {};
    rencana.forEach((r) => { m[r.id] = r; });
    return m;
  }, [rencana]);

  const tahunTersedia = useMemo(() => {
    // Tahun yang sudah punya PICA, daftar program AP & Budget, atau tahun berjalan: supaya
    // PICA tahun baru (mis. 2027) bisa langsung dibuat walau belum ada isinya.
    const s = new Set(rows.map((r) => r.tahun));
    rencana.forEach((r) => s.add(r.tahun));
    s.add(new Date().getFullYear());
    return [...s].sort((a, b) => a - b);
  }, [rows, rencana]);

  const rowsTahun = useMemo(() => rows.filter((r) => r.tahun === tahun), [rows, tahun]);

  // Tahun berjalan selalu dibuka di bulan berjalan, walau belum ada isinya: yang
  // dibahas di review adalah bulan ini. Tahun lain dibuka di bulan terakhir yang berisi.
  useEffect(() => {
    if (loading) return;
    if (periodeBerikut.current !== null) { setPeriode(periodeBerikut.current); periodeBerikut.current = null; return; }
    const kini = new Date();
    if (tahun === kini.getFullYear()) { setPeriode(kini.getMonth() + 1); return; }
    const bulanAda = rowsTahun.filter((r) => r.bulan).map((r) => r.bulan);
    setPeriode(bulanAda.length ? Math.max(...bulanAda) : 'semua');
  }, [loading, tahun]); // eslint-disable-line react-hooks/exhaustive-deps

  const hitungBulan = useMemo(() => {
    const c = {};
    rowsTahun.forEach((r) => { const k = r.bulan || 'rekap'; c[k] = (c[k] || 0) + 1; });
    return c;
  }, [rowsTahun]);

  // Avatar memakai kode PIC (RM, MN, MD, RS, NS) supaya Muhammad Nurhan dan Markus Nandus
  // tidak tertukar; bila satu orang punya beberapa kode, dipakai yang terpendek.
  const kodeUtama = useMemo(() => {
    const m = {};
    Object.values(tim).forEach((t) => { const k = m[t.nama]; if (!k || t.inisial.length < k.length) m[t.nama] = t.inisial; });
    return m;
  }, [tim]);
  const namaPic = useCallback((kode) => (kode && tim[kode]?.nama) || null, [tim]);
  const pic = useCallback((kode) => { const nama = namaPic(kode); return { nama, kode: nama ? kodeUtama[nama] : null }; }, [namaPic, kodeUtama]);

  const daftarPic = useMemo(() => {
    const s = new Set(rowsTahun.map((r) => namaPic(r.pic) || '—'));
    return [...s].sort((a, b) => (a === '—') - (b === '—') || a.localeCompare(b));
  }, [rowsTahun, namaPic]);

  const cocokCari = useCallback((r, q) => {
    const teks = [r.program, rencanaMap[r.id_rencana]?.nama_program, r.topik, r.lokasi, r.peserta, r.problem, r.corrective_action, r.hasil, namaPic(r.pic)].join(' ').toLowerCase();
    return teks.includes(q);
  }, [rencanaMap, namaPic]);

  /* ----- Tampilan per bulan ----- */
  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const list = rowsTahun.filter((r) => {
      if (periode === 'rekap' && r.bulan) return false;
      if (typeof periode === 'number' && r.bulan !== periode) return false;
      if (fPic && (namaPic(r.pic) || '—') !== fPic) return false;
      if (fStatus && r.status !== fStatus) return false;
      if (q && !cocokCari(r, q)) return false;
      return true;
    });
    return list.sort((a, b) => (a.bulan || 13) - (b.bulan || 13) || a.urutan - b.urutan || a.id - b.id);
  }, [rowsTahun, periode, cari, fPic, fStatus, namaPic, cocokCari]);

  const ringkas = useMemo(() => {
    const s = { total: tersaring.length, Done: 0, 'Working on it': 0, Stuck: 0, budget: 0, adaBudget: 0, adaProblem: 0 };
    tersaring.forEach((r) => {
      s[r.status] = (s[r.status] || 0) + 1;
      if (adaAngka(r.sisa_budget)) { s.budget += Number(r.sisa_budget); s.adaBudget += 1; }
      if (r.problem) s.adaProblem += 1;
    });
    return s;
  }, [tersaring]);

  const kelompok = useMemo(() => {
    const g = [];
    tersaring.forEach((r) => {
      const k = r.bulan || 'rekap';
      let last = g[g.length - 1];
      if (!last || last.k !== k) { last = { k, judul: r.bulan ? BULAN_PANJANG[r.bulan - 1] : 'Rekap beberapa bulan', items: [] }; g.push(last); }
      last.items.push(r);
    });
    return g;
  }, [tersaring]);

  /* ----- Tampilan per program: kunjungan satu program dirangkum jadi satu PICA ----- */
  const sampaiBulan = tampilan === 'program' && typeof periode === 'number' ? periode : null;
  const semuaProgram = useMemo(() => {
    const g = new Map();
    rowsTahun.forEach((r) => {
      if (sampaiBulan && (!r.bulan || r.bulan > sampaiBulan)) return;
      const ren = rencanaMap[r.id_rencana];
      const key = ren ? `r${ren.id}` : `n${normal(r.program)}`;
      if (!g.has(key)) g.set(key, { key, nama: ren ? ren.nama_program : r.program, kategori: ren?.kategori || null, id_rencana: ren?.id || null, semua: [] });
      g.get(key).semua.push(r);
    });
    return [...g.values()].map((x) => {
      // Baris rekap dari sheet (tanpa bulan) sudah merangkum kunjungan bulanan, jadi tidak
      // dihitung lagi. Dipakai hanya bila program itu tidak punya baris bulanan sama sekali.
      const bulanan = x.semua.filter((r) => r.bulan).sort((a, b) => a.bulan - b.bulan || a.urutan - b.urutan);
      const kunjungan = bulanan.length ? bulanan : x.semua;
      const akhir = kunjungan[kunjungan.length - 1];
      const pics = [...new Set(kunjungan.map((r) => r.pic).filter(Boolean).map((k) => namaPic(k)).filter(Boolean))];
      let budget = 0; let adaBudget = 0;
      kunjungan.forEach((r) => { if (adaAngka(r.sisa_budget)) { budget += Number(r.sisa_budget); adaBudget += 1; } });
      const fotos = kunjungan.flatMap((r) => (foto[r.id] || []).map((f) => ({ ...f, bulan: r.bulan })));
      return {
        ...x,
        kunjungan,
        bulan: [...new Set(bulanan.map((r) => r.bulan))],
        statusAkhir: akhir.status,
        pics,
        budget, adaBudget,
        problem: kunjungan.filter((r) => r.problem || r.corrective_action),
        fotos,
        rekap: x.semua.filter((r) => !r.bulan && bulanan.length),
      };
    });
  }, [rowsTahun, rencanaMap, namaPic, foto, sampaiBulan]);

  const programTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaProgram.filter((g) => {
      if (fStatus && g.statusAkhir !== fStatus) return false;
      if (fPic && !(fPic === '—' ? g.kunjungan.some((r) => !namaPic(r.pic)) : g.pics.includes(fPic))) return false;
      if (q && !normal(g.nama).includes(q) && !g.kunjungan.some((r) => cocokCari(r, q))) return false;
      return true;
    }).sort((a, b) => {
      const ka = KATEGORI_URUT.indexOf(a.kategori); const kb = KATEGORI_URUT.indexOf(b.kategori);
      return (ka < 0 ? 99 : ka) - (kb < 0 ? 99 : kb) || b.kunjungan.length - a.kunjungan.length || a.nama.localeCompare(b.nama);
    });
  }, [semuaProgram, cari, fPic, fStatus, namaPic, cocokCari]);

  const ringkasProgram = useMemo(() => {
    const s = { total: programTersaring.length, kunjungan: 0, selesai: 0, berjalan: 0, budget: 0, adaBudget: 0, adaProblem: 0 };
    programTersaring.forEach((g) => {
      s.kunjungan += g.kunjungan.length;
      if (g.statusAkhir === 'Done') s.selesai += 1; else s.berjalan += 1;
      s.budget += g.budget; s.adaBudget += g.adaBudget;
      if (g.problem.length) s.adaProblem += 1;
    });
    return s;
  }, [programTersaring]);

  const modeProgram = tampilan === 'program';
  const judulPeriode = modeProgram ? (sampaiBulan ? `Januari – ${BULAN_PANJANG[sampaiBulan - 1]}` : 'Januari – Desember') : periode === 'semua' ? 'Semua bulan' : periode === 'rekap' ? 'Rekap beberapa bulan' : periode ? BULAN_PANJANG[periode - 1] : '';
  const adaFilter = Boolean(cari.trim() || fPic || fStatus);
  const kosongkanSaringan = () => { setCari(''); setFPic(''); setFStatus(''); };
  const jumlahTampil = modeProgram ? programTersaring.length : tersaring.length;

  // Di tampilan program, "Rekap" tidak berlaku; pilihan bulan berarti "sampai bulan itu".
  const periodeEfektif = modeProgram && periode === 'rekap' ? 'semua' : (periode ?? 'semua');
  const urutanBulan = ['semua', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, ...(!modeProgram && hitungBulan.rekap ? ['rekap'] : [])];
  const posisi = urutanBulan.indexOf(periodeEfektif);
  const bisaGeser = (d) => posisi + d >= 0 && posisi + d < urutanBulan.length;
  const geserBulan = (d) => { if (bisaGeser(d)) setPeriode(urutanBulan[posisi + d]); };
  // Bulan berisi terdekat sebelum bulan yang dipilih, untuk tautan cepat di tampilan kosong.
  const bulanSebelumnyaAda = typeof periodeEfektif === 'number'
    ? Object.keys(hitungBulan).filter((k) => /^\d+$/.test(k) && Number(k) < periodeEfektif).map(Number).sort((a, b) => b - a)[0]
    : undefined;
  const kunciEfek = `${tahun}|${periodeEfektif}|${tampilan}|${fPic}|${fStatus}`;
  const labelFilter = modeProgram
    ? (typeof periodeEfektif === 'number' ? `Januari – ${BULAN_PANJANG[periodeEfektif - 1]} ${tahun}` : `Tahun ${tahun}`)
    : `${judulPeriode} ${tahun}`;

  function bukaForm(baris, e, awalan) {
    pembukaRef.current = e?.currentTarget || null;
    setInfo('');
    setForm(baris || awalan || {});
  }
  const tutupForm = useCallback(() => {
    setForm(null);
    requestAnimationFrame(() => pembukaRef.current?.focus());
  }, []);

  const tutupHapus = useCallback(() => {
    setHapus(null); setHapusErr('');
    requestAnimationFrame(() => pembukaRef.current?.focus());
  }, []);
  useEscape(Boolean(hapus) && !menghapus, tutupHapus);

  async function lakukanHapus() {
    setMenghapus(true); setHapusErr('');
    const paths = (foto[hapus.id] || []).map((f) => f.path);
    const { error } = await supabase.from('pica').delete().eq('id', hapus.id);
    if (!error && paths.length) await supabase.storage.from(BUCKET).remove(paths);
    setMenghapus(false);
    if (error) { setHapusErr(pesanGagal(error)); return; }
    setRows((rs) => rs.filter((r) => r.id !== hapus.id));
    setFoto((m) => { const n = { ...m }; delete n[hapus.id]; return n; });
    setHapus(null);
  }

  async function tersimpan(baris, peringatan) {
    setRows((rs) => {
      const ada = rs.some((r) => r.id === baris.id);
      return ada ? rs.map((r) => (r.id === baris.id ? baris : r)) : [...rs, baris];
    });
    if (!modeProgram) {
      if (baris.tahun !== tahun) { periodeBerikut.current = baris.bulan || 'rekap'; setTahun(baris.tahun); }
      else setPeriode(baris.bulan || 'rekap');
    } else if (baris.tahun !== tahun) setTahun(baris.tahun);
    setForm(null);
    setInfo(peringatan || '');
    await muatFoto();
    requestAnimationFrame(() => document.getElementById(modeProgram ? `kunjungan-${baris.id}` : `pica-${baris.id}`)?.focus());
  }

  function bukaPresentasi(e) {
    pembukaRef.current = e.currentTarget;
    setPresentasi(true);
  }
  const tutupPresentasi = useCallback(() => {
    setPresentasi(false);
    requestAnimationFrame(() => pembukaRef.current?.focus());
  }, []);

  if (loading) return <div className="app-loading" style={{ minHeight: 240 }}>Memuat PICA…</div>;

  const ubahProps = (p) => ({
    onUbah: (e) => bukaForm(p, e),
    onHapus: (e) => { pembukaRef.current = e.currentTarget; setHapus(p); },
  });

  return (
    <div className="page pica-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Review bulanan</div>
          <h1>{modeProgram ? `Rangkuman PICA ${tahun}` : `PICA ${judulPeriode && periode !== 'semua' ? `${judulPeriode} ` : ''}${tahun}`}</h1>
          <p className="page-sub">
            {modeProgram
              ? 'Semua kunjungan satu program dirangkum jadi satu PICA utuh: perjalanan kegiatan, masalah, dan tindakan perbaikannya.'
              : 'Problem Identification & Corrective Action: hasil kegiatan, masalah yang ditemukan, dan tindakan perbaikan tiap program.'}
          </p>
        </div>
        <div className="page-actions no-print">
          <button type="button" className="btn-secondary" onClick={cetak} disabled={menyiapkanCetak} aria-busy={menyiapkanCetak}><Icon name="cetak" size={16} /> {menyiapkanCetak ? 'Menyiapkan…' : 'Cetak'}</button>
          <button type="button" className="btn-secondary" onClick={bukaPresentasi} disabled={jumlahTampil === 0}
            title={jumlahTampil === 0 ? 'Tidak ada PICA untuk dipresentasikan pada pilihan ini' : undefined}>
            <Icon name="layar" size={16} /> Mode presentasi
          </button>
          {isAdmin && <button type="button" className="btn-secondary" onClick={(e) => { pembukaRef.current = e.currentTarget; setImpor(true); }}><Icon name="kamera" size={16} /> Impor foto</button>}
          {isAdmin && <button type="button" className="btn-primary" onClick={(e) => bukaForm(null, e)}><Icon name="tambah" size={16} /> Tambah PICA</button>}
        </div>
      </header>

      <FormAlert pesan={loadErr} onCobaLagi={muat} />
      {info && <div className="pica-info" role="status"><Icon name="info" size={16} /> <span>{info}</span><button type="button" className="btn-ghost btn-sm" onClick={() => setInfo('')} aria-label="Tutup pesan"><Icon name="silang" size={15} /></button></div>}

      <section className="pica-filter no-print" aria-label="Saring PICA">
        <div className="pica-filter-atas">
          <div className="segmented" role="group" aria-label="Cara menampilkan PICA">
            <button type="button" aria-pressed={!modeProgram} className={!modeProgram ? 'on' : ''} onClick={() => setTampilan('bulan')}>Per bulan</button>
            <button type="button" aria-pressed={modeProgram} className={modeProgram ? 'on' : ''} onClick={() => setTampilan('program')}>Per program</button>
          </div>
          <span className="pica-filter-ket" aria-live="polite">
            Menampilkan <b>{jumlahTampil}</b> {modeProgram ? 'program' : 'PICA'} · {labelFilter}
            {adaFilter && <> · <button type="button" className="pica-link" onClick={kosongkanSaringan}>Hapus saringan</button></>}
          </span>
        </div>
        <div className="pica-filter-grid">
          <div className="pica-f">
            <label htmlFor="pica-tahun">Tahun</label>
            <select id="pica-tahun" value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>
              {tahunTersedia.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="pica-f pica-f-bulan">
            <label htmlFor="pica-bulan">{modeProgram ? 'Sampai bulan' : 'Bulan'}</label>
            <div className="pica-bulan-ctl">
              <button type="button" onClick={() => geserBulan(-1)} disabled={!bisaGeser(-1)} aria-label="Bulan sebelumnya"><Icon name="kembali" size={17} /></button>
              <select id="pica-bulan" value={String(periodeEfektif)} onChange={(e) => { const x = e.target.value; setPeriode(/^\d+$/.test(x) ? Number(x) : x); }}>
                <option value="semua">{modeProgram ? 'Sepanjang tahun' : `Semua bulan (${rowsTahun.length})`}</option>
                {BULAN_PANJANG.map((b, i) => (
                  <option key={b} value={i + 1}>{modeProgram ? `s.d. ${b}` : `${b} (${hitungBulan[i + 1] || 0})`}</option>
                ))}
                {!modeProgram && hitungBulan.rekap ? <option value="rekap">Rekap beberapa bulan ({hitungBulan.rekap})</option> : null}
              </select>
              <button type="button" onClick={() => geserBulan(1)} disabled={!bisaGeser(1)} aria-label="Bulan berikutnya"><Icon name="chevron" size={17} /></button>
            </div>
          </div>
          <div className="pica-f">
            <label htmlFor="pica-pic">PIC</label>
            <select id="pica-pic" value={fPic} onChange={(e) => setFPic(e.target.value)}>
              <option value="">Semua PIC</option>
              {daftarPic.map((n) => <option key={n} value={n}>{n === '—' ? 'Belum ada PIC' : n}</option>)}
            </select>
          </div>
          <div className="pica-f">
            <label htmlFor="pica-status">{modeProgram ? 'Status terakhir' : 'Status'}</label>
            <select id="pica-status" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
              <option value="">Semua status</option>
              {STATUS_URUT.map((x) => <option key={x} value={x}>{STATUS[x].label}</option>)}
            </select>
          </div>
          <div className="pica-f pica-f-cari">
            <label htmlFor="pica-cari">Cari</label>
            <input id="pica-cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Program, lokasi, problem…" />
          </div>
        </div>
      </section>

      {modeProgram ? (
        <div key={`stat-${kunciEfek}`} className="stat-grid pica-stat muncul">
          <div className="stat"><div className="stat-label">Program</div><div className="stat-value">{angka(ringkasProgram.total)}</div><div className="stat-sub">{angka(ringkasProgram.kunjungan)} kunjungan/kegiatan</div></div>
          <div className="stat"><div className="stat-label">Selesai</div><div className="stat-value" style={{ color: 'var(--good)' }}>{angka(ringkasProgram.selesai)}</div><div className="stat-sub">Menurut status kunjungan terakhir</div></div>
          <div className="stat"><div className="stat-label">Masih berjalan</div><div className="stat-value" style={{ color: '#8a4f14' }}>{angka(ringkasProgram.berjalan)}</div><div className="stat-sub">{ringkasProgram.adaProblem} program punya problem tercatat</div></div>
        </div>
      ) : (
        <div key={`stat-${kunciEfek}`} className="stat-grid pica-stat muncul">
          <div className="stat"><div className="stat-label">PICA {judulPeriode.toLowerCase()}</div><div className="stat-value">{angka(ringkas.total)}</div><div className="stat-sub">{ringkas.adaProblem} dengan problem tercatat</div></div>
          <div className="stat"><div className="stat-label">Selesai</div><div className="stat-value" style={{ color: 'var(--good)' }}>{angka(ringkas.Done)}</div><div className="stat-sub">{ringkas.total ? Math.round((ringkas.Done / ringkas.total) * 100) : 0}% dari PICA yang tampil</div></div>
          <div className="stat"><div className="stat-label">Masih berjalan</div><div className="stat-value" style={{ color: '#8a4f14' }}>{angka(ringkas['Working on it'] + ringkas.Stuck)}</div><div className="stat-sub">{ringkas.Stuck ? `${ringkas.Stuck} terkendala` : 'Tidak ada yang terkendala'}</div></div>
        </div>
      )}

      <p className="sr-only" aria-live="polite">{jumlahTampil} {modeProgram ? 'program' : 'PICA'} ditampilkan</p>

      {jumlahTampil === 0 ? (
        <div key={`kosong-${kunciEfek}`} className="panel empty-state">
          {adaFilter
            ? <>Tidak ada {modeProgram ? 'program' : 'PICA'} yang cocok dengan saringan. <button type="button" className="btn-ghost btn-sm" onClick={kosongkanSaringan}>Hapus saringan</button></>
            : typeof periodeEfektif === 'number' && !modeProgram
              ? (
                <div className="pica-kosong">
                  <p className="pica-kosong-judul">Belum ada PICA untuk {judulPeriode} {tahun}.</p>
                  <p className="pica-kosong-sub">
                    {tahun === new Date().getFullYear() && periodeEfektif === new Date().getMonth() + 1
                      ? 'Ini bulan berjalan. PICA yang dicatat bulan ini akan tampil di sini.'
                      : 'Tidak ada kunjungan atau kegiatan yang dicatat pada bulan ini.'}
                  </p>
                  <div className="pica-kosong-aksi">
                    {isAdmin && <button type="button" className="btn-primary btn-sm" onClick={(e) => bukaForm(null, e)}><Icon name="tambah" size={15} /> Tambah PICA {judulPeriode}</button>}
                    {bulanSebelumnyaAda && <button type="button" className="btn-ghost btn-sm" onClick={() => setPeriode(bulanSebelumnyaAda)}>Lihat {BULAN_PANJANG[bulanSebelumnyaAda - 1]} ({hitungBulan[bulanSebelumnyaAda]} PICA)</button>}
                  </div>
                </div>
              )
              : <>Belum ada PICA untuk {modeProgram ? '' : `${judulPeriode.toLowerCase()} `}{tahun}.{isAdmin && <> <button type="button" className="btn-ghost btn-sm" onClick={(e) => bukaForm(null, e)}>Tambah PICA</button></>}</>}
        </div>
      ) : modeProgram ? (
        <div key={`program-${kunciEfek}`} className="pica-list muncul">
          {programTersaring.map((g) => (
            <ProgramCard key={g.key} g={g} pic={pic} isAdmin={isAdmin} foto={foto}
              onFoto={(fotos, i) => setLihatFoto({ fotos, i })} ubahProps={ubahProps}
              onTambah={(e) => bukaForm(null, e, { id_rencana: g.id_rencana, program: g.id_rencana ? undefined : g.nama })} />
          ))}
        </div>
      ) : (
        <div key={`bulan-${kunciEfek}`}>{kelompok.map((g) => (
          <section key={g.k} className="pica-grup" aria-labelledby={`grup-${g.k}`}>
            {(periode === 'semua' || kelompok.length > 1)
              ? <h2 id={`grup-${g.k}`} className="pica-grup-judul">{g.judul} <span>{g.items.length} PICA</span></h2>
              : <h2 id={`grup-${g.k}`} className="sr-only">{g.judul}</h2>}
            <div className="pica-list muncul">
              {g.items.map((p) => (
                <PicaCard key={p.id} p={p} pic={pic(p.pic)} isAdmin={isAdmin} fotos={foto[p.id] || []}
                  programResmi={rencanaMap[p.id_rencana]?.nama_program}
                  onFoto={(i) => setLihatFoto({ fotos: foto[p.id], i })} {...ubahProps(p)} />
              ))}
            </div>
          </section>
        ))}</div>
      )}

      {form && (
        <PicaForm awal={form} tim={tim} rencana={rencana} rencanaMap={rencanaMap} tahunAwal={tahun}
          bulanAwal={typeof periode === 'number' && !modeProgram ? periode : null} rows={rows} fotoAwal={form.id ? foto[form.id] || [] : []}
          onTutup={tutupForm} onTersimpan={tersimpan} />
      )}

      {hapus && (
        <div className="pica-overlay" onClick={() => !menghapus && tutupHapus()}>
          <div className="card pica-dialog" role="alertdialog" aria-modal="true" aria-labelledby="hapus-judul" aria-describedby="hapus-isi"
            style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h3 id="hapus-judul" style={{ fontSize: 17, marginBottom: 8 }}>Hapus PICA ini?</h3>
            <p id="hapus-isi" style={{ fontSize: 13.5, color: 'var(--ink-soft)', margin: '0 0 14px', lineHeight: 1.55 }}>
              <strong style={{ color: 'var(--ink)' }}>{hapus.program}</strong> ({labelPeriode(hapus)} {hapus.tahun}) akan dihapus permanen beserta hasil, problem, corrective action
              {(foto[hapus.id] || []).length ? ` dan ${foto[hapus.id].length} foto dokumentasinya` : ''}.
            </p>
            <FormAlert pesan={hapusErr} onCobaLagi={lakukanHapus} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-secondary" onClick={tutupHapus} autoFocus disabled={menghapus}>Batal</button>
              <button type="button" className="btn-danger" onClick={lakukanHapus} disabled={menghapus} aria-busy={menghapus}>
                <Icon name="hapus" size={16} /> {menghapus ? 'Menghapus…' : 'Hapus PICA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {presentasi && (
        <Presentasi
          judul={modeProgram ? `Rangkuman per program · ${judulPeriode} ${tahun}` : `${judulPeriode === 'Semua bulan' ? `Januari – Desember` : judulPeriode} ${tahun}`}
          sampulJudul={modeProgram ? 'Rangkuman PICA per Program' : 'Problem Identification & Corrective Action'}
          angkaSampul={modeProgram
            ? [[ringkasProgram.total, 'Program'], [ringkasProgram.kunjungan, 'Kunjungan'], [ringkasProgram.berjalan, 'Masih berjalan']]
            : [[ringkas.total, 'PICA'], [ringkas.Done, 'Selesai'], [ringkas['Working on it'] + ringkas.Stuck, 'Masih berjalan']]}
          slides={modeProgram
            ? programTersaring.map((g) => ({
              key: g.key, judul: g.nama, meta: `${g.kunjungan.length} kunjungan · ${g.pics.join(', ') || 'Belum ada PIC'}`,
              render: (bukaFoto) => <SlideProgram g={g} pic={pic} bukaFoto={bukaFoto} />,
            }))
            : tersaring.map((p) => ({
              key: p.id, judul: p.program,
              meta: `${periode === 'semua' || !p.bulan ? `${labelPeriode(p, true)} · ` : ''}${namaPic(p.pic) || 'Belum ada PIC'}`,
              render: (bukaFoto) => <SlidePica p={p} pic={pic(p.pic)} fotos={foto[p.id] || []} bukaFoto={bukaFoto} />,
            }))}
          onTutup={tutupPresentasi} />
      )}

      {lihatFoto && <Lightbox fotos={lihatFoto.fotos} awal={lihatFoto.i} onTutup={() => setLihatFoto(null)} />}
      {impor && <ImporFoto rows={rows} foto={foto} onSelesai={muatFoto}
        onTutup={(hasil) => {
          setImpor(false);
          if (hasil?.berhasil) setInfo(`${hasil.berhasil} foto dokumentasi berhasil diimpor.`);
          requestAnimationFrame(() => pembukaRef.current?.focus());
        }} />}
    </div>
  );
}

/* ---------- Impor foto massal ---------- */

// Nama file menentukan PICA tujuan: "pica-<id>-<nomor>.jpg" (mis. pica-33-0.jpg).
// Dipakai untuk memindahkan dokumentasi dari sheet PICA sekaligus, tanpa unggah satu per satu.
const POLA_IMPOR = /(?:^|\/)pica-(\d+)-(\d+)\.(jpe?g|png|webp)$/i;
const TIPE_FOTO = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// Pembaca ZIP sederhana (tanpa pustaka): mendukung entri tersimpan (stored) dan deflate.
async function bacaZip(file) {
  const buf = await file.arrayBuffer();
  const dv = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(`${file.name} bukan file ZIP yang valid.`);
  const jumlah = dv.getUint16(eocd + 10, true);
  let pos = dv.getUint32(eocd + 16, true);
  const dekode = new TextDecoder();
  const hasil = [];
  for (let n = 0; n < jumlah; n++) {
    if (dv.getUint32(pos, true) !== 0x02014b50) break;
    const metode = dv.getUint16(pos + 10, true);
    const ukuran = dv.getUint32(pos + 20, true);
    const pNama = dv.getUint16(pos + 28, true);
    const pEkstra = dv.getUint16(pos + 30, true);
    const pKomen = dv.getUint16(pos + 32, true);
    const lokal = dv.getUint32(pos + 42, true);
    const nama = dekode.decode(new Uint8Array(buf, pos + 46, pNama));
    pos += 46 + pNama + pEkstra + pKomen;
    if (!POLA_IMPOR.test(nama)) continue;
    const mulai = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true);
    const data = new Blob([buf.slice(mulai, mulai + ukuran)]);
    let isi;
    if (metode === 0) isi = data;
    else if (metode === 8 && typeof DecompressionStream !== 'undefined') isi = await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else throw new Error(`Format kompresi di ${file.name} tidak didukung. Ekstrak dulu lalu pilih foto-fotonya.`);
    hasil.push({ nama, blob: isi });
  }
  return hasil;
}

function ImporFoto({ rows, foto, onTutup, onSelesai }) {
  const [rencana, setRencana] = useState(null); // {grup:[{p, item:[]}], lewat:[], sudah:n}
  const [membaca, setMembaca] = useState(false);
  const [galat, setGalat] = useState('');
  const [jalan, setJalan] = useState(null); // {selesai, total, gagal:[]}
  const [beres, setBeres] = useState(null);
  const sibuk = membaca || (jalan && !beres);
  const tutup = useCallback(() => { if (!sibuk) onTutup(beres); }, [sibuk, onTutup, beres]);
  useEscape(true, tutup);

  async function pilih(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setMembaca(true); setGalat(''); setRencana(null); setBeres(null); setJalan(null);
    try {
      const entri = [];
      for (const f of files) {
        if (/\.zip$/i.test(f.name) || f.type === 'application/zip' || f.type === 'application/x-zip-compressed') entri.push(...await bacaZip(f));
        else entri.push({ nama: f.name, blob: f });
      }
      const byId = {};
      rows.forEach((r) => { byId[r.id] = r; });
      const grup = {};
      const lewat = [];
      let sudah = 0;
      entri.forEach(({ nama, blob }) => {
        const m = nama.match(POLA_IMPOR);
        const p = m && byId[Number(m[1])];
        if (!p) { lewat.push(nama.split('/').pop()); return; }
        const ext = m[3].toLowerCase() === 'jpeg' ? 'jpg' : m[3].toLowerCase();
        const path = `${p.tahun}/${p.id}/impor-${Number(m[2])}.${ext}`;
        if ((foto[p.id] || []).some((f) => f.path === path)) { sudah++; return; }
        const g = (grup[p.id] = grup[p.id] || { p, item: [] });
        if (!g.item.some((x) => x.path === path)) g.item.push({ path, blob, no: Number(m[2]), tipe: TIPE_FOTO[ext] });
      });
      const list = Object.values(grup).sort((a, b) => (a.p.tahun - b.p.tahun) || ((a.p.urutan ?? 0) - (b.p.urutan ?? 0)));
      list.forEach((g) => g.item.sort((a, b) => a.no - b.no));
      setRencana({ grup: list, lewat, sudah });
    } catch (er) {
      setGalat(er.message || 'File tidak bisa dibaca.');
    }
    setMembaca(false);
  }

  async function unggah() {
    const tugas = [];
    rencana.grup.forEach((g) => {
      const awal = (foto[g.p.id] || []).length;
      g.item.forEach((it, k) => tugas.push({ ...it, pica_id: g.p.id, urutan: awal + k }));
    });
    const gagal = [];
    let selesai = 0;
    setJalan({ selesai, total: tugas.length, gagal });
    let idx = 0;
    async function pekerja() {
      while (idx < tugas.length) {
        const t = tugas[idx++];
        try {
          let blob = t.blob;
          let tipe = t.tipe;
          if (blob.size > 4.5 * 1024 * 1024) { blob = await kecilkanFoto(blob); tipe = 'image/jpeg'; }
          // Isi ZIP tidak membawa tipe file; tanpa ini Storage menolaknya sebagai application/octet-stream.
          if (blob.type !== tipe) blob = new Blob([blob], { type: tipe });
          const up = await supabase.storage.from(BUCKET).upload(t.path, blob, { contentType: tipe, upsert: false });
          if (up.error && !/exist|duplicate/i.test(up.error.message || '')) throw up.error;
          const { error } = await supabase.from('pica_foto').upsert({ pica_id: t.pica_id, path: t.path, urutan: t.urutan }, { onConflict: 'path', ignoreDuplicates: true });
          if (error) throw error;
        } catch (er) {
          gagal.push({ path: t.path, pesan: pesanGagal(er) });
        }
        selesai++;
        setJalan({ selesai, total: tugas.length, gagal: [...gagal] });
      }
    }
    await Promise.all([pekerja(), pekerja(), pekerja()]);
    setBeres({ berhasil: tugas.length - gagal.length, gagal });
    onSelesai();
  }

  const totalFoto = rencana ? rencana.grup.reduce((n, g) => n + g.item.length, 0) : 0;
  return (
    <div className="pica-overlay" onClick={tutup}>
      <div className="card pica-dialog pica-impor" role="dialog" aria-modal="true" aria-labelledby="impor-judul" onClick={(e) => e.stopPropagation()}>
        <div className="pica-form-head">
          <h3 id="impor-judul">Impor foto dokumentasi</h3>
          <button type="button" className="btn-ghost btn-sm" onClick={tutup} aria-label="Tutup" disabled={sibuk}><Icon name="silang" size={17} /></button>
        </div>
        <p className="pica-impor-intro">
          Pilih file ZIP atau beberapa foto sekaligus. Setiap foto masuk otomatis ke PICA sesuai nama filenya
          (<code>pica-ID-nomor.jpg</code>). Foto yang sudah pernah diimpor akan dilewati.
        </p>
        {!jalan && (
          <label className="pica-impor-pilih">
            <input type="file" accept=".zip,application/zip,image/jpeg,image/png,image/webp" multiple onChange={pilih} disabled={membaca} />
            <Icon name="unduh" size={18} /> <span>{membaca ? 'Membaca file…' : rencana ? 'Pilih file lain' : 'Pilih ZIP atau foto'}</span>
          </label>
        )}
        <FormAlert pesan={galat} />
        {rencana && !jalan && (
          <div className="pica-impor-ringkas" role="status">
            {totalFoto > 0
              ? <p><strong>{totalFoto} foto</strong> siap diimpor ke <strong>{rencana.grup.length} PICA</strong>.</p>
              : <p>Tidak ada foto baru untuk diimpor.</p>}
            {rencana.sudah > 0 && <p className="hint">{rencana.sudah} foto sudah ada, dilewati.</p>}
            {rencana.lewat.length > 0 && <p className="hint">{rencana.lewat.length} file tidak cocok dengan PICA mana pun dan dilewati: {rencana.lewat.slice(0, 4).join(', ')}{rencana.lewat.length > 4 ? '…' : ''}</p>}
            {totalFoto > 0 && (
              <ul className="pica-impor-daftar">
                {rencana.grup.map((g) => (
                  <li key={g.p.id}>
                    <span className="pica-impor-bln">{labelPeriode(g.p, true)} {g.p.tahun}</span>
                    <span className="pica-impor-prog">{g.p.program}</span>
                    <span className="pica-impor-n">{g.item.length} foto</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {jalan && (
          <div className="pica-impor-jalan" role="status" aria-live="polite">
            <div className="pica-impor-bar" aria-hidden="true"><span style={{ width: `${Math.round((jalan.selesai / Math.max(1, jalan.total)) * 100)}%` }} /></div>
            <p>{beres
              ? `${beres.berhasil} dari ${jalan.total} foto berhasil diimpor.`
              : `Mengunggah ${jalan.selesai} dari ${jalan.total} foto…`}</p>
            {jalan.gagal.length > 0 && (
              <p className="pica-impor-gagal">{jalan.gagal.length} foto gagal: {jalan.gagal[0].pesan}{beres ? ' Pilih file yang sama lagi untuk mencoba ulang; foto yang sudah masuk akan dilewati.' : ''}</p>
            )}
          </div>
        )}
        <div className="pica-form-aksi">
          {beres
            ? <button type="button" className="btn-primary" onClick={tutup} autoFocus>Selesai</button>
            : <>
                <button type="button" className="btn-secondary" onClick={tutup} disabled={sibuk}>Batal</button>
                <button type="button" className="btn-primary" onClick={unggah} disabled={sibuk || !totalFoto} aria-busy={Boolean(jalan)}>
                  <Icon name="kamera" size={16} /> {jalan ? 'Mengunggah…' : totalFoto ? `Impor ${totalFoto} foto` : 'Impor foto'}
                </button>
              </>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Komponen kecil ---------- */

function PicBadge({ pic }) {
  const { nama, kode } = pic;
  return (
    <span className="pica-pic" title={nama ? `PIC: ${nama} (${kode})` : 'PIC belum ditentukan'}>
      <span className="pica-avatar" aria-hidden="true" style={nama ? { background: warnaPic(nama), color: '#fff' } : undefined}>{kode || '?'}</span>
      <span>{nama || 'Belum ada PIC'}</span>
    </span>
  );
}

function StatusBadge({ status, awalan = '' }) {
  const s = STATUS[status] || { label: status, cls: '' };
  return <span className={`badge ${s.cls} pica-status`}>{awalan}{s.label}</span>;
}

// Deret foto kecil; klik untuk memperbesar.
function FotoStrip({ fotos, onBuka, maks = 5, besar = false }) {
  if (!fotos?.length) return null;
  const tampil = fotos.slice(0, maks);
  const sisa = fotos.length - tampil.length;
  return (
    <ul className={`pica-foto-strip ${besar ? 'besar' : ''}`} aria-label={`${fotos.length} foto dokumentasi`}>
      {tampil.map((f, i) => (
        <li key={f.id}>
          <button type="button" onClick={() => onBuka(i)} aria-label={`Perbesar foto ${i + 1} dari ${fotos.length}${f.keterangan ? `: ${f.keterangan}` : ''}`}>
            {f.url ? <img src={f.url} alt="" loading="lazy" /> : <span className="pica-foto-rusak">Foto tidak tersedia</span>}
            {i === tampil.length - 1 && sisa > 0 && <span className="pica-foto-lagi">+{sisa}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function PcBlok({ p, kecil = false }) {
  return (
    <div className={`pica-pc ${kecil ? 'kecil' : ''}`}>
      <div className="pica-pi">
        <div className="pica-pc-label"><span className="pica-tag pi">PI</span> Problem identification</div>
        {p.problem ? <p>{p.problem}</p> : <p className="pica-nihil">Tidak ada problem yang dicatat.</p>}
      </div>
      <div className="pica-ca">
        <div className="pica-pc-label"><span className="pica-tag ca">CA</span> Corrective action</div>
        {p.corrective_action ? <p>{p.corrective_action}</p> : <p className="pica-nihil">{p.problem ? 'Corrective action belum diisi.' : 'Tidak diperlukan.'}</p>}
      </div>
    </div>
  );
}

function AksiAdmin({ judul, onUbah, onHapus }) {
  return (
    <div className="pica-aksi no-print">
      <button type="button" className="btn-ghost btn-sm" onClick={onUbah} aria-label={`Ubah PICA ${judul}`} title="Ubah"><Icon name="pensil" size={16} /></button>
      <button type="button" className="btn-ghost btn-sm pica-hapus" onClick={onHapus} aria-label={`Hapus PICA ${judul}`} title="Hapus"><Icon name="hapus" size={16} /></button>
    </div>
  );
}

// Isi kartu mengikuti urutan kalimat PICA di sheet: periode, siapa yang terlibat,
// kegiatan, hasil kegiatan, baru problem identification & corrective action.
const BATAS_RINGKAS = 9; // baris kegiatan + hasil sebelum dipotong
function perkiraanBaris(t) {
  return (t || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 80)), 0);
}

function PicaCard({ p, pic, isAdmin, fotos, programResmi, onFoto, onUbah, onHapus }) {
  const [buka, setBuka] = useState(false);
  const { kegiatan, result } = useMemo(() => pisahHasil(p.hasil), [p.hasil]);
  const panjang = perkiraanBaris(kegiatan) + perkiraanBaris(result) > BATAS_RINGKAS;
  const idIsi = `isi-${p.id}`;
  const periode = `${labelPeriode(p)} ${p.tahun}`;
  return (
    <article className="pica-card" id={`pica-${p.id}`} tabIndex={-1} aria-labelledby={`judul-${p.id}`}>
      <header className="pica-card-head">
        <div className="pica-card-titel">
          <div className="pica-card-meta">
            <StatusBadge status={p.status} />
            {programResmi && normal(programResmi) !== normal(p.program) && <span className="pica-resmi" title="Program resmi AP & Budget">Program: {programResmi}</span>}
          </div>
          <h3 id={`judul-${p.id}`}>{p.program}</h3>
          {p.topik && p.topik !== p.program && <p className="pica-topik">{p.topik}</p>}
        </div>
        {isAdmin && <div className="pica-card-kanan"><AksiAdmin judul={p.program} onUbah={onUbah} onHapus={onHapus} /></div>}
      </header>

      <dl className="pica-alur">
        <div className="pica-alur-baris">
          <dt>Periode</dt>
          <dd>
            <span className="pica-tgl">{p.tanggal_kegiatan || periode}</span>
            {p.tanggal_kegiatan && !p.tanggal_kegiatan.includes(String(p.tahun)) && <span className="pica-redup"> · {periode}</span>}
            {p.lokasi && <span className="pica-lokasi"><Icon name="wilayah" size={14} /> {p.lokasi}</span>}
          </dd>
        </div>
        <div className="pica-alur-baris">
          <dt>Yang terlibat</dt>
          <dd className="pica-terlibat">
            <PicBadge pic={pic} />
            {p.peserta && <span>{p.peserta}</span>}
          </dd>
        </div>
        <div id={idIsi} className={`pica-alur-isi ${panjang && !buka ? 'ringkas' : ''}`}>
          <div className="pica-alur-baris">
            <dt>Kegiatan</dt>
            <dd>{kegiatan ? <p>{kegiatan}</p> : <p className="pica-nihil">{result ? 'Lihat hasil kegiatan.' : 'Belum dicatat.'}</p>}</dd>
          </div>
          <div className="pica-alur-baris">
            <dt>Hasil kegiatan</dt>
            <dd>{result ? <p>{result}</p> : <p className="pica-nihil">Belum ada hasil yang dicatat.</p>}</dd>
          </div>
        </div>
      </dl>
      {panjang && (
        <button type="button" className="pica-toggle no-print" aria-expanded={buka} aria-controls={idIsi} onClick={() => setBuka((v) => !v)}>
          {buka ? 'Ringkas kegiatan & hasil' : 'Baca selengkapnya'} <Icon name="bawah" size={15} style={{ transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
        </button>
      )}

      <PcBlok p={p} />

      <footer className="pica-card-foot">
        {fotos.length > 0 && <div className="pica-foto-wrap"><div className="pica-pc-label">Dokumentasi · {fotos.length} foto</div><FotoStrip fotos={fotos} onBuka={onFoto} maks={6} /></div>}
        <dl className="pica-fakta">
          <div><dt>Sisa budget</dt><dd className={adaAngka(p.sisa_budget) ? 'angka' : 'catatan'}>{teksBudget(p)}</dd></div>
          {p.lampiran_url && <div><dt>Lampiran</dt><dd><a href={p.lampiran_url} target="_blank" rel="noopener noreferrer">Buka lampiran <Icon name="tautan" size={13} /></a></dd></div>}
        </dl>
      </footer>
    </article>
  );
}

// Garis waktu Jan-Des: titik terisi = ada kunjungan di bulan itu.
function GarisBulan({ bulan, status, besar = false }) {
  const set = new Set(bulan);
  return (
    <ol className={`pica-garis ${besar ? 'besar' : ''}`} aria-label={bulan.length ? `Kunjungan di bulan ${bulan.map((b) => BULAN_PANJANG[b - 1]).join(', ')}` : 'Belum ada kunjungan bulanan'}>
      {BULAN.map((b, i) => {
        const ada = set.has(i + 1);
        return (
          <li key={b} className={ada ? `ada ${status?.[i + 1] === 'Done' ? 'selesai' : ''}` : ''} aria-hidden="true">
            <span className="titik" />
            <span className="lbl">{b}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ProgramCard({ g, pic, isAdmin, foto, onFoto, ubahProps, onTambah }) {
  const [buka, setBuka] = useState(false);
  const statusBulan = useMemo(() => { const m = {}; g.kunjungan.forEach((r) => { if (r.bulan) m[r.bulan] = r.status; }); return m; }, [g.kunjungan]);
  const pcTerakhir = g.problem[g.problem.length - 1];
  const idDetail = `detail-${g.key}`;
  return (
    <article className="pica-card pica-prog" aria-labelledby={`judul-${g.key}`}>
      <header className="pica-card-head">
        <div className="pica-card-titel">
          <div className="pica-card-meta">
            {g.kategori ? <span className="pica-periode">{g.kategori}</span> : <span className="pica-periode manual">Judul manual</span>}
            <StatusBadge status={g.statusAkhir} />
          </div>
          <h3 id={`judul-${g.key}`}>{g.nama}</h3>
          <p className="pica-topik">
            {g.kunjungan.length} kunjungan{g.bulan.length ? ` · ${daftarBulan(g.bulan)}` : ''}
            {g.rekap.length > 0 && ' · rekap dari sheet tidak dihitung ulang'}
          </p>
        </div>
        <div className="pica-card-kanan pica-pics">
          {g.pics.length ? g.pics.map((n) => <PicBadge key={n} pic={pic(Object.keys(pic).length ? g.kunjungan.find((r) => pic(r.pic).nama === n)?.pic : null)} />) : <PicBadge pic={{ nama: null }} />}
          {isAdmin && <button type="button" className="btn-ghost btn-sm no-print" onClick={onTambah}><Icon name="tambah" size={15} /> Kunjungan</button>}
        </div>
      </header>

      <GarisBulan bulan={g.bulan} status={statusBulan} />

      <div className="pica-prog-angka">
        <div><b>{g.kunjungan.length}</b><span>Kunjungan</span></div>
        <div><b>{g.problem.filter((r) => r.problem).length}</b><span>Problem tercatat</span></div>
        <div><b>{g.adaBudget ? rupiah(g.budget) : '—'}</b><span>Total sisa budget</span></div>
        <div><b>{g.fotos.length}</b><span>Foto</span></div>
      </div>

      {pcTerakhir ? (
        <div className="pica-prog-pc">
          <div className="pica-pc-label">PI & CA terbaru · {labelPeriode(pcTerakhir)}</div>
          <PcBlok p={pcTerakhir} />
        </div>
      ) : <p className="pica-nihil" style={{ margin: '12px 0 0', fontSize: 13 }}>Tidak ada problem yang dicatat di semua kunjungan.</p>}

      {g.fotos.length > 0 && <div className="pica-foto-wrap"><FotoStrip fotos={g.fotos} onBuka={(i) => onFoto(g.fotos, i)} maks={6} /></div>}

      <div className="pica-card-foot" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="pica-toggle no-print" aria-expanded={buka} aria-controls={idDetail} onClick={() => setBuka((v) => !v)}>
          {buka ? 'Sembunyikan rincian kunjungan' : `Lihat rincian ${g.kunjungan.length} kunjungan`} <Icon name="bawah" size={15} style={{ transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
        </button>
      </div>

      <ol id={idDetail} className={`pica-kunjungan ${buka ? '' : 'tutup'}`}>
        {g.kunjungan.map((r) => {
          const { kegiatan, result } = pisahHasil(r.hasil);
          const fotos = foto[r.id] || [];
          return (
            <li key={r.id} id={`kunjungan-${r.id}`} tabIndex={-1}>
              <div className="pica-kunjungan-head">
                <div>
                  <span className="pica-periode">{labelPeriode(r)}</span>
                  <StatusBadge status={r.status} />
                  <div className="pica-kunjungan-judul">{r.topik || r.program}</div>
                  <div className="pica-kunjungan-meta">{[r.tanggal_kegiatan, r.lokasi, pic(r.pic).nama, adaAngka(r.sisa_budget) ? `Sisa ${rupiah(r.sisa_budget)}` : r.catatan_budget].filter(Boolean).join(' · ')}</div>
                </div>
                {isAdmin && <AksiAdmin judul={`${r.program} ${labelPeriode(r)}`} {...ubahProps(r)} />}
              </div>
              {(result || kegiatan) && <p className="pica-kunjungan-hasil">{result || kegiatan}</p>}
              {(r.problem || r.corrective_action) && <PcBlok p={r} kecil />}
              {fotos.length > 0 && <FotoStrip fotos={fotos} onBuka={(i) => onFoto(fotos, i)} />}
            </li>
          );
        })}
      </ol>
    </article>
  );
}

/* ---------- Penampil foto ---------- */

function Lightbox({ fotos, awal = 0, onTutup }) {
  const [i, setI] = useState(awal);
  const ref = useRef(null);
  const n = fotos.length;
  useEffect(() => {
    const sebelum = document.activeElement;
    ref.current?.focus();
    // Ditangkap lebih dulu (capture) agar Esc/panah tidak ikut menggerakkan presentasi di belakangnya.
    const h = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); onTutup(); }
      else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); e.preventDefault(); setI((x) => (x + 1) % n); }
      else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); e.preventDefault(); setI((x) => (x - 1 + n) % n); }
    };
    window.addEventListener('keydown', h, true);
    return () => { window.removeEventListener('keydown', h, true); sebelum?.focus?.(); };
  }, [n, onTutup]);
  const f = fotos[i];
  return (
    <div className="pica-lightbox" role="dialog" aria-modal="true" aria-label={`Foto ${i + 1} dari ${n}`} ref={ref} tabIndex={-1} onClick={onTutup}>
      <div className="pica-lightbox-isi" onClick={(e) => e.stopPropagation()}>
        {f?.url ? <img src={f.url} alt={f.keterangan || `Foto dokumentasi ${i + 1}`} /> : <div className="pica-foto-rusak">Foto tidak tersedia</div>}
        <div className="pica-lightbox-bar">
          <span>{f?.bulan ? `${BULAN_PANJANG[f.bulan - 1]} · ` : ''}{i + 1} / {n}{f?.keterangan ? ` · ${f.keterangan}` : ''}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {n > 1 && <button type="button" onClick={() => setI((x) => (x - 1 + n) % n)} aria-label="Foto sebelumnya"><Icon name="kembali" size={18} /></button>}
            {n > 1 && <button type="button" onClick={() => setI((x) => (x + 1) % n)} aria-label="Foto berikutnya"><Icon name="chevron" size={18} /></button>}
            <button type="button" onClick={onTutup} aria-label="Tutup foto"><Icon name="silang" size={18} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Form tambah / ubah ---------- */

const KOLOM_URUT = ['periode_teks', 'program', 'sisa_budget', 'lampiran_url', 'foto'];

// Kebalikan pisahHasil: simpan dengan pola "Kegiatan : ... Result : ..." seperti di sheet.
function gabungHasil(kegiatan, result) {
  const k = (kegiatan || '').trim();
  const r = (result || '').trim();
  if (!k) return r || null;
  return `Kegiatan :\n${k}\n\nResult :\n${r}`.trim();
}
const MANUAL = 'manual';

function PicaForm({ awal, tim, rencana, rencanaMap, tahunAwal, bulanAwal, rows, fotoAwal, onTutup, onTersimpan }) {
  const baru = !awal.id;
  const [v, setV] = useState(() => {
    const t = Number(awal.tahun || tahunAwal);
    const sekarang = new Date();
    // Bulan awal: bulan yang sedang dilihat; bila tidak ada, bulan ini (tahun berjalan) atau Januari (tahun lain).
    const bulanBaru = bulanAwal || (t === sekarang.getFullYear() ? sekarang.getMonth() + 1 : 1);
    const { kegiatan, result } = pisahHasil(awal.hasil);
    return {
    tahun: t,
    bulan: baru ? bulanBaru : (awal.bulan || ''),
    kegiatan,
    result,
    periode_teks: awal.periode_teks || '',
    pilihProgram: awal.id_rencana ? String(awal.id_rencana) : (awal.program ? MANUAL : ''),
    program: awal.program || '',
    pic: awal.pic || '',
    status: awal.status || 'Working on it',
    topik: awal.topik || '',
    lokasi: awal.lokasi || '',
    peserta: awal.peserta || '',
    tanggal_kegiatan: awal.tanggal_kegiatan || '',
    problem: awal.problem || '',
    corrective_action: awal.corrective_action || '',
    sisa_budget: adaAngka(awal.sisa_budget) ? String(Math.round(awal.sisa_budget)) : '',
    catatan_budget: awal.catatan_budget || '',
    lampiran_url: awal.lampiran_url || '',
    };
  });
  const [catatan, setCatatan] = useState(''); // info alur: program disesuaikan / isian otomatis
  const otomatis = useRef({}); // nilai yang diisi otomatis, boleh ditimpa saat program diganti
  const [fotoLama, setFotoLama] = useState(fotoAwal);
  const [fotoHapus, setFotoHapus] = useState([]);
  const [fotoBaru, setFotoBaru] = useState([]); // [{file, url, keterangan}]
  const [err, setErr] = useState({});
  const [saveErr, setSaveErr] = useState('');
  const [saving, setSaving] = useState('');
  const [kotor, setKotor] = useState(false);
  const inputFotoRef = useRef(null);

  // Lepaskan pratinjau foto dari memori saat form ditutup.
  const fotoBaruRef = useRef(fotoBaru);
  fotoBaruRef.current = fotoBaru;
  useEffect(() => () => fotoBaruRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const tutup = useCallback(() => {
    if (kotor && !window.confirm('Perubahan belum disimpan. Tutup formulir dan buang perubahan?')) return;
    onTutup();
  }, [kotor, onTutup]);
  useEscape(!saving, tutup);
  useEffect(() => { document.getElementById(baru ? 'pf-tahun' : 'pf-program')?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function set(k, val) {
    setV((s) => ({ ...s, [k]: val }));
    setKotor(true);
    const kunci = k === 'pilihProgram' ? 'program' : k;
    if (err[kunci]) setErr((e) => ({ ...e, [kunci]: undefined }));
  }

  const opsiPic = useMemo(() => Object.values(tim).sort((a, b) => a.nama.localeCompare(b.nama)), [tim]);

  // Program resmi tahun yang dipilih, dikelompokkan per kategori.
  const grupRencana = useMemo(() => {
    const list = rencana.filter((r) => r.tahun === Number(v.tahun));
    const g = {};
    list.forEach((r) => { (g[r.kategori || 'Lainnya'] = g[r.kategori || 'Lainnya'] || []).push(r); });
    return Object.entries(g).sort((a, b) => {
      const ia = KATEGORI_URUT.indexOf(a[0]); const ib = KATEGORI_URUT.indexOf(b[0]);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [rencana, v.tahun]);
  const adaRencana = grupRencana.length > 0;
  const manual = v.pilihProgram === MANUAL;
  const jumlahRencana = grupRencana.reduce((n, [, l]) => n + l.length, 0);

  // Semua kunjungan sebelumnya dari program yang sama (lintas tahun: dicocokkan lewat nama resmi).
  const riwayatProgram = useCallback((idRencana) => {
    const nama = normal(rencanaMap[idRencana]?.nama_program);
    return rows
      .filter((x) => x.id !== awal.id && (x.id_rencana === idRencana || (nama && (normal(x.program) === nama || normal(rencanaMap[x.id_rencana]?.nama_program) === nama))))
      .sort((a, b) => (b.tahun - a.tahun) || ((b.bulan || 0) - (a.bulan || 0)) || (b.id - a.id));
  }, [rows, rencanaMap, awal.id]);

  // Jumlah kunjungan tahun terpilih per program resmi, untuk label di daftar pilihan.
  const kunjunganTahun = useMemo(() => {
    const c = {};
    rows.forEach((x) => { if (x.tahun === Number(v.tahun) && x.id_rencana && x.id !== awal.id) c[x.id_rencana] = (c[x.id_rencana] || 0) + 1; });
    return c;
  }, [rows, v.tahun, awal.id]);

  function gantiTahun(nilai) {
    const t = Number(nilai);
    const n = { ...v, tahun: t };
    setCatatan('');
    if (v.pilihProgram && v.pilihProgram !== MANUAL) {
      const lama = rencanaMap[v.pilihProgram];
      if (lama && lama.tahun !== t) {
        const sama = rencana.find((r) => r.tahun === t && normal(r.nama_program) === normal(lama.nama_program));
        n.pilihProgram = sama ? String(sama.id) : '';
        setCatatan(sama ? `Program disesuaikan ke daftar AP & Budget ${t}.` : `“${lama.nama_program}” tidak ada di daftar ${t}. Pilih ulang programnya.`);
      }
    }
    setV(n);
    setKotor(true);
  }

  function gantiProgram(nilai) {
    const n = { ...v, pilihProgram: nilai };
    setCatatan('');
    if (err.program) setErr((e) => ({ ...e, program: undefined }));
    setKotor(true);
    if (baru && nilai && nilai !== MANUAL) {
      const riwayat = riwayatProgram(Number(nilai));
      const akhir = riwayat[0];
      const auto = {};
      const diisi = [];
      const kosongAtauOtomatis = (k) => !v[k] || v[k] === otomatis.current[k];
      if (akhir) {
        [['pic', 'PIC'], ['lokasi', 'lokasi'], ['peserta', 'peserta']].forEach(([k, label]) => {
          if (kosongAtauOtomatis(k) && akhir[k]) { n[k] = akhir[k]; auto[k] = akhir[k]; diisi.push(label); }
        });
      } else {
        ['pic', 'lokasi', 'peserta'].forEach((k) => { if (v[k] && v[k] === otomatis.current[k]) n[k] = ''; });
      }
      otomatis.current = auto;
      const keN = riwayat.filter((x) => x.tahun === Number(v.tahun) && x.bulan).length + 1;
      const bagian = [];
      if (akhir) bagian.push(`Kunjungan ke-${keN} tahun ${v.tahun}.`);
      if (diisi.length) bagian.push(`${diisi.join(', ').replace(/^./, (c) => c.toUpperCase())} diisi dari kunjungan ${labelPeriode(akhir)} ${akhir.tahun}; ubah bila perlu.`);
      setCatatan(bagian.join(' '));
    }
    setV(n);
  }

  function pilihFoto(e) {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    const ruang = MAKS_FOTO_SEKALI - fotoBaru.length;
    const dipakai = files.slice(0, Math.max(0, ruang));
    setFotoBaru((s) => [...s, ...dipakai.map((file) => ({ file, url: URL.createObjectURL(file), keterangan: '' }))]);
    setKotor(true);
    setErr((x) => ({ ...x, foto: files.length > dipakai.length ? `Maksimal ${MAKS_FOTO_SEKALI} foto sekali simpan. ${files.length - dipakai.length} foto tidak ditambahkan.` : undefined }));
  }

  async function simpan(e) {
    e?.preventDefault();
    const galat = {};
    if (!v.pilihProgram) galat.program = adaRencana ? 'Pilih program, atau pilih "Tulis judul sendiri".' : 'Isi nama program.';
    else if (manual && !v.program.trim()) galat.program = 'Tulis judul program.';
    if (!v.bulan && !v.periode_teks.trim()) galat.periode_teks = 'Untuk rekap, tulis rentang bulannya, mis. "Januari - Oktober".';
    if (v.sisa_budget !== '' && !/^\d+$/.test(v.sisa_budget)) galat.sisa_budget = 'Tulis angka rupiah saja tanpa titik, mis. 921167.';
    if (v.lampiran_url.trim() && !/^https?:\/\//i.test(v.lampiran_url.trim())) galat.lampiran_url = 'Tautan harus diawali https://';
    setErr(galat);
    if (fokusGalatPertama(galat, KOLOM_URUT, 'pf-')) return;

    // Judul: bila memilih program resmi, pakai namanya. Judul lama dari sheet dipertahankan
    // selama programnya tidak diganti.
    const idRencana = manual ? null : Number(v.pilihProgram);
    let program = v.program.trim();
    if (!manual) program = (!baru && awal.id_rencana === idRencana && awal.program) ? awal.program : rencanaMap[idRencana]?.nama_program || program;

    const kosong = (x) => (x.trim() ? x.trim() : null);
    const data = {
      tahun: Number(v.tahun),
      bulan: v.bulan ? Number(v.bulan) : null,
      periode_teks: v.bulan ? null : kosong(v.periode_teks),
      program,
      id_rencana: idRencana,
      pic: v.pic || null,
      status: v.status,
      topik: kosong(v.topik),
      lokasi: kosong(v.lokasi),
      peserta: kosong(v.peserta),
      tanggal_kegiatan: kosong(v.tanggal_kegiatan),
      hasil: gabungHasil(v.kegiatan, v.result),
      problem: kosong(v.problem),
      corrective_action: kosong(v.corrective_action),
      sisa_budget: v.sisa_budget === '' ? null : Number(v.sisa_budget),
      catatan_budget: kosong(v.catatan_budget),
      lampiran_url: kosong(v.lampiran_url),
      updated_at: new Date().toISOString(),
    };
    setSaving('Menyimpan…'); setSaveErr('');
    let res;
    if (baru) {
      data.urutan = rows.reduce((m, r) => Math.max(m, r.urutan || 0), 0) + 1;
      res = await supabase.from('pica').insert(data).select().single();
    } else {
      res = await supabase.from('pica').update(data).eq('id', awal.id).select().single();
    }
    if (res.error) { setSaving(''); setSaveErr(pesanGagal(res.error)); return; }
    const baris = res.data;

    // Foto: hapus yang ditandai, lalu unggah yang baru. PICA sudah tersimpan; kegagalan foto
    // dilaporkan tanpa membatalkan isian lain.
    const masalah = [];
    if (fotoHapus.length) {
      const target = fotoAwal.filter((f) => fotoHapus.includes(f.id));
      const { error } = await supabase.from('pica_foto').delete().in('id', fotoHapus);
      if (error) masalah.push(`${fotoHapus.length} foto gagal dihapus`);
      else await supabase.storage.from(BUCKET).remove(target.map((f) => f.path));
    }
    let gagalUnggah = 0;
    const urutAwal = fotoLama.length;
    for (let k = 0; k < fotoBaru.length; k += 1) {
      setSaving(`Mengunggah foto ${k + 1} dari ${fotoBaru.length}…`);
      try {
        const blob = await kecilkanFoto(fotoBaru[k].file);
        const path = `${baris.tahun}/${baris.id}/${Date.now()}-${k}.jpg`;
        const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw up.error;
        const ins = await supabase.from('pica_foto').insert({ pica_id: baris.id, path, keterangan: fotoBaru[k].keterangan.trim() || null, urutan: urutAwal + k });
        if (ins.error) { await supabase.storage.from(BUCKET).remove([path]); throw ins.error; }
      } catch {
        gagalUnggah += 1;
      }
    }
    if (gagalUnggah) masalah.push(`${gagalUnggah} dari ${fotoBaru.length} foto gagal diunggah (periksa koneksi lalu tambahkan lagi lewat Ubah)`);
    setSaving('');
    onTersimpan(baris, masalah.length ? `PICA tersimpan, tetapi ${masalah.join(' dan ')}.` : '');
  }

  const tahunOpsi = [];
  for (let t = 2024; t <= new Date().getFullYear() + 1; t += 1) tahunOpsi.push(t);
  if (!tahunOpsi.includes(Number(v.tahun))) tahunOpsi.push(Number(v.tahun));
  const jumlahFoto = fotoLama.length + fotoBaru.length;

  return (
    <div className="pica-overlay" onClick={() => !saving && tutup()}>
      <form className="card pica-dialog pica-form" role="dialog" aria-modal="true" aria-labelledby="pf-judul" onSubmit={simpan} noValidate onClick={(e) => e.stopPropagation()}>
        <div className="pica-form-head">
          <h3 id="pf-judul">{baru ? 'Tambah PICA' : 'Ubah PICA'}</h3>
          <button type="button" className="btn-ghost btn-sm" onClick={tutup} aria-label="Tutup formulir" disabled={Boolean(saving)}><Icon name="silang" size={17} /></button>
        </div>
        <FormAlert pesan={saveErr} onCobaLagi={simpan} />

        <h4 className="pica-form-bagian">Periode</h4>
        <div className="pica-form-grid dua">
          <AField id="pf-tahun" label="Tahun">
            {(a) => <select {...a} value={v.tahun} onChange={(e) => gantiTahun(e.target.value)}>{tahunOpsi.map((t) => <option key={t} value={t}>{t}</option>)}</select>}
          </AField>
          <AField id="pf-bulan" label="Bulan kunjungan">
            {(a) => (
              <select {...a} value={v.bulan} onChange={(e) => set('bulan', e.target.value)}>
                {BULAN_PANJANG.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
                <option value="">Rekap beberapa bulan</option>
              </select>
            )}
          </AField>
        </div>
        {!v.bulan && (
          <AField id="pf-periode_teks" label="Rentang periode rekap" error={err.periode_teks}>
            {(a) => <input {...a} value={v.periode_teks} onChange={(e) => set('periode_teks', e.target.value)} placeholder={`mis. Januari - Oktober ${v.tahun}`} />}
          </AField>
        )}
        <div className="pica-form-grid dua">
          <AField id="pf-tanggal" label="Tanggal kegiatan" optional hint={`Boleh rentang, mis. 12-18 ${BULAN_PANJANG[(Number(v.bulan) || 1) - 1]} ${v.tahun}`}>
            {(a) => <input {...a} value={v.tanggal_kegiatan} onChange={(e) => set('tanggal_kegiatan', e.target.value)} />}
          </AField>
          <AField id="pf-lokasi" label="Lokasi" optional>
            {(a) => <input {...a} value={v.lokasi} onChange={(e) => set('lokasi', e.target.value)} />}
          </AField>
        </div>

        <h4 className="pica-form-bagian">Program</h4>
        <AField id="pf-program" label={`Program AP & Budget ${v.tahun}`} error={!manual ? err.program : undefined}
          hint={adaRencana ? `${jumlahRencana} program resmi tahun ${v.tahun}. Pilih "Tulis judul sendiri" bila tidak ada di daftar.` : `Belum ada daftar program AP & Budget ${v.tahun}; tulis judulnya sendiri.`}>
          {(a) => (
            <select {...a} value={v.pilihProgram} onChange={(e) => gantiProgram(e.target.value)}>
              <option value="">{adaRencana ? 'Pilih program…' : 'Tidak ada daftar program tahun ini'}</option>
              {grupRencana.map(([kat, list]) => (
                <optgroup key={kat} label={kat}>
                  {list.map((r) => <option key={r.id} value={r.id}>{r.nama_program}{kunjunganTahun[r.id] ? ` · ${kunjunganTahun[r.id]} kunjungan` : ''}</option>)}
                </optgroup>
              ))}
              {/* Program resmi tahun lain yang sedang tertaut tetap ditampilkan */}
              {v.pilihProgram && v.pilihProgram !== MANUAL && !rencana.some((r) => String(r.id) === v.pilihProgram && r.tahun === Number(v.tahun)) && rencanaMap[v.pilihProgram] && (
                <option value={v.pilihProgram}>{rencanaMap[v.pilihProgram].nama_program} ({rencanaMap[v.pilihProgram].tahun})</option>
              )}
              <option value={MANUAL}>Tulis judul sendiri…</option>
            </select>
          )}
        </AField>
        {manual && (
          <AField id="pf-program-manual" label="Judul program" error={err.program} hint="Kunjungan dengan judul yang sama persis akan dirangkum jadi satu program.">
            {(a) => <input {...a} value={v.program} onChange={(e) => set('program', e.target.value)} placeholder="mis. Lomba 5R & QCC" autoComplete="off" />}
          </AField>
        )}
        {!manual && !baru && awal.program && v.pilihProgram === String(awal.id_rencana) && normal(awal.program) !== normal(rencanaMap[awal.id_rencana]?.nama_program) && (
          <p className="hint" style={{ margin: '-8px 0 14px' }}>Judul di kartu tetap “{awal.program}” (dari sheet).</p>
        )}
        {catatan && <p className="pica-form-catatan" role="status"><Icon name="info" size={15} /> <span>{catatan}</span></p>}
        <div className="pica-form-grid dua">
          <AField id="pf-topik" label="Topik kegiatan" optional hint="mis. Visit ke-2: monitoring lahan">
            {(a) => <input {...a} value={v.topik} onChange={(e) => set('topik', e.target.value)} />}
          </AField>
          <AField id="pf-status" label="Status">
            {(a) => (
              <select {...a} value={v.status} onChange={(e) => set('status', e.target.value)}>
                {STATUS_URUT.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </select>
            )}
          </AField>
        </div>

        <h4 className="pica-form-bagian">Yang terlibat</h4>
        <div className="pica-form-grid dua">
          <AField id="pf-pic" label="PIC">
            {(a) => (
              <select {...a} value={v.pic} onChange={(e) => set('pic', e.target.value)}>
                <option value="">Belum ditentukan</option>
                {opsiPic.map((t) => <option key={t.inisial} value={t.inisial}>{t.nama} ({t.inisial})</option>)}
              </select>
            )}
          </AField>
          <AField id="pf-peserta" label="Peserta" optional>
            {(a) => <input {...a} value={v.peserta} onChange={(e) => set('peserta', e.target.value)} placeholder="mis. Team LPB & UMKM Padi Organik" />}
          </AField>
        </div>

        <h4 className="pica-form-bagian">Kegiatan &amp; hasil</h4>
        <AField id="pf-kegiatan" label="Kegiatan" optional hint="Apa saja yang dilakukan, satu per baris.">
          {(a) => <textarea {...a} rows={4} value={v.kegiatan} onChange={(e) => set('kegiatan', e.target.value)} placeholder={'1. …\n2. …'} />}
        </AField>
        <AField id="pf-result" label="Hasil kegiatan" optional hint="Hasil yang dicapai; bagian ini ditonjolkan saat presentasi.">
          {(a) => <textarea {...a} rows={5} value={v.result} onChange={(e) => set('result', e.target.value)} placeholder={'1. Terlaksana …\n2. …'} />}
        </AField>

        <h4 className="pica-form-bagian">PICA</h4>
        <div className="pica-form-grid dua">
          <AField id="pf-problem" label="Problem identification (PI)" optional>
            {(a) => <textarea {...a} rows={4} value={v.problem} onChange={(e) => set('problem', e.target.value)} />}
          </AField>
          <AField id="pf-ca" label="Corrective action (CA)" optional>
            {(a) => <textarea {...a} rows={4} value={v.corrective_action} onChange={(e) => set('corrective_action', e.target.value)} />}
          </AField>
        </div>

        <h4 className="pica-form-bagian">Dokumentasi &amp; budget</h4>
        <fieldset className="pica-form-foto" aria-describedby={err.foto ? 'pf-foto-err' : 'pf-foto-hint'}>
          <legend>Dokumentasi foto <span className="field-opt">(opsional)</span></legend>
          <div className="pica-form-foto-grid">
            {fotoLama.map((f) => (
              <figure key={f.id}>
                {f.url ? <img src={f.url} alt={f.keterangan || 'Foto tersimpan'} /> : <span className="pica-foto-rusak">Foto</span>}
                <button type="button" className="pica-foto-x" onClick={() => { setFotoLama((s) => s.filter((x) => x.id !== f.id)); setFotoHapus((s) => [...s, f.id]); setKotor(true); }} aria-label="Hapus foto ini" title="Hapus foto"><Icon name="silang" size={14} /></button>
              </figure>
            ))}
            {fotoBaru.map((f, k) => (
              <figure key={f.url} className="baru">
                <img src={f.url} alt={`Foto baru ${k + 1}`} />
                <span className="pica-foto-tag">Baru</span>
                <button type="button" className="pica-foto-x" onClick={() => { URL.revokeObjectURL(f.url); setFotoBaru((s) => s.filter((x) => x.url !== f.url)); }} aria-label={`Batalkan foto baru ${k + 1}`} title="Batalkan"><Icon name="silang" size={14} /></button>
                <label className="sr-only" htmlFor={`pf-ket-${k}`}>Keterangan foto baru {k + 1}</label>
                <input id={`pf-ket-${k}`} className="pica-foto-ket" value={f.keterangan} placeholder="Keterangan (opsional)"
                  onChange={(e) => { const val = e.target.value; setFotoBaru((s) => s.map((x) => (x.url === f.url ? { ...x, keterangan: val } : x))); }} />
              </figure>
            ))}
            <button type="button" id="pf-foto" className="pica-foto-tambah" onClick={() => inputFotoRef.current?.click()}>
              <Icon name="kamera" size={22} />
              <span>{jumlahFoto ? 'Tambah foto' : 'Pilih atau ambil foto'}</span>
            </button>
          </div>
          <input ref={inputFotoRef} type="file" accept="image/*" multiple hidden onChange={pilihFoto} />
          {err.foto
            ? <div className="field-error" id="pf-foto-err"><Icon name="peringatan" size={14} /> {err.foto}</div>
            : <div className="hint" id="pf-foto-hint">Foto dikecilkan otomatis sebelum diunggah. Di HP bisa langsung memotret dengan kamera.</div>}
          {fotoHapus.length > 0 && <div className="hint">{fotoHapus.length} foto akan dihapus saat disimpan.</div>}
        </fieldset>

        <div className="pica-form-grid dua">
          <AField id="pf-sisa_budget" label="Sisa budget (Rp)" optional error={err.sisa_budget} hint={v.sisa_budget ? rupiah(v.sisa_budget) : 'Kosongkan bila belum ada angka'}>
            {(a) => <input {...a} inputMode="numeric" value={v.sisa_budget} onChange={(e) => set('sisa_budget', e.target.value.replace(/[^\d]/g, ''))} />}
          </AField>
          <AField id="pf-catatan_budget" label="Catatan budget" optional hint='mis. "Budget proses pencairan"'>
            {(a) => <input {...a} value={v.catatan_budget} onChange={(e) => set('catatan_budget', e.target.value)} />}
          </AField>
        </div>
        <AField id="pf-lampiran_url" label="Tautan dokumen lain" optional error={err.lampiran_url} hint="mis. folder Google Drive berisi daftar hadir atau laporan PDF">
          {(a) => <input {...a} type="url" value={v.lampiran_url} onChange={(e) => set('lampiran_url', e.target.value)} placeholder="https://drive.google.com/…" />}
        </AField>

        <div className="pica-form-aksi">
          <button type="button" className="btn-secondary" onClick={tutup} disabled={Boolean(saving)}>Batal</button>
          <button type="submit" className="btn-primary" disabled={Boolean(saving)} aria-busy={Boolean(saving)}>
            <Icon name="simpan" size={16} /> {saving || (baru ? 'Simpan PICA' : 'Simpan perubahan')}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Mode presentasi ---------- */

function Presentasi({ judul, sampulJudul, angkaSampul, slides, onTutup }) {
  const [i, setI] = useState(0);
  const [layarPenuh, setLayarPenuh] = useState(false);
  const [lihatFoto, setLihatFoto] = useState(null);
  const akarRef = useRef(null);
  const sentuh = useRef(null);
  const total = slides.length + 1; // +1 sampul

  const maju = useCallback(() => setI((x) => Math.min(x + 1, total - 1)), [total]);
  const mundur = useCallback(() => setI((x) => Math.max(x - 1, 0)), []);

  useEffect(() => {
    const el = akarRef.current;
    el?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Coba langsung layar penuh; kalau browser menolak, tetap tampil sebagai lapisan penuh.
    el?.requestFullscreen?.().catch(() => {});
    const onFs = () => setLayarPenuh(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const h = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      // Spasi pada tombol yang sedang terfokus sudah menekan tombol itu sendiri.
      if (e.key === ' ' && e.target.closest?.('button')) return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); maju(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); mundur(); }
      else if (e.key === 'Home') { e.preventDefault(); setI(0); }
      else if (e.key === 'End') { e.preventDefault(); setI(total - 1); }
      else if (e.key === 'Escape') { onTutup(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [maju, mundur, total, onTutup]);

  function toggleLayarPenuh() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else akarRef.current?.requestFullscreen?.().catch(() => {});
  }

  const slide = i > 0 ? slides[i - 1] : null;
  const bukaFoto = (fotos, k) => setLihatFoto({ fotos, i: k });

  return (
    <div className="pres" role="dialog" aria-modal="true" aria-label={`Presentasi PICA ${judul}`} ref={akarRef} tabIndex={-1}
      onTouchStart={(e) => { sentuh.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (sentuh.current === null) return;
        const dx = e.changedTouches[0].clientX - sentuh.current;
        sentuh.current = null;
        if (Math.abs(dx) > 60) { if (dx < 0) maju(); else mundur(); }
      }}>
      <div className="pres-bar">
        <div className="pres-brand">
          <img src="/logo-master.png" alt="" />
          <span>PICA · {judul}</span>
        </div>
        <div className="pres-bar-kanan">
          <span className="pres-hitung" aria-live="polite">{i === 0 ? 'Sampul' : `${i} / ${slides.length}`}</span>
          <button type="button" className="pres-ikon" onClick={toggleLayarPenuh} aria-label={layarPenuh ? 'Keluar dari layar penuh' : 'Layar penuh'} title={layarPenuh ? 'Keluar dari layar penuh' : 'Layar penuh'}>
            <Icon name="layar" size={18} />
          </button>
          <button type="button" className="pres-ikon" onClick={onTutup} aria-label="Tutup presentasi (Esc)" title="Tutup (Esc)"><Icon name="silang" size={18} /></button>
        </div>
      </div>
      <div className="pres-progres" aria-hidden="true"><span style={{ width: `${((i + 1) / total) * 100}%` }} /></div>

      <div className="pres-isi" key={i}>
        {slide ? slide.render(bukaFoto) : (
          <div className="pres-sampul">
            <div className="pres-eyebrow">Review bulanan LPB</div>
            <h2>{sampulJudul}</h2>
            <div className="pres-sampul-periode">{judul}</div>
            <div className="pres-angka">
              {angkaSampul.map(([nilai, label]) => <div key={label}><b>{nilai}</b><span>{label}</span></div>)}
            </div>
            <ol className="pres-daftar">
              {slides.slice(0, 14).map((s, k) => (
                <li key={s.key}>
                  <button type="button" onClick={() => setI(k + 1)}>
                    <span className="pres-daftar-judul">{s.judul}</span>
                    <span className="pres-daftar-meta">{s.meta}</span>
                  </button>
                </li>
              ))}
              {slides.length > 14 && <li className="pres-daftar-lagi">dan {slides.length - 14} lainnya</li>}
            </ol>
          </div>
        )}
      </div>

      <div className="pres-nav">
        <button type="button" onClick={mundur} disabled={i === 0} aria-label="Slide sebelumnya"><Icon name="kembali" size={20} /> Sebelumnya</button>
        <span className="pres-petunjuk">Gunakan tombol ← → untuk berpindah, Esc untuk keluar</span>
        <button type="button" onClick={maju} disabled={i === total - 1} aria-label="Slide berikutnya">Berikutnya <Icon name="chevron" size={20} /></button>
      </div>

      {lihatFoto && <Lightbox fotos={lihatFoto.fotos} awal={lihatFoto.i} onTutup={() => setLihatFoto(null)} />}
    </div>
  );
}

function ukuranTeks(panjang) {
  return panjang > 1400 ? 'sangat-panjang' : panjang > 650 ? 'panjang' : '';
}

function SlidePica({ p, pic, fotos, bukaFoto }) {
  const { kegiatan, result } = pisahHasil(p.hasil);
  const tanpaPc = !p.problem && !p.corrective_action;
  // Teks hasil yang panjang (mis. daftar 20 UMKM) diperkecil agar muat tanpa banyak menggulir.
  const ukuran = ukuranTeks(result.length + kegiatan.length);
  return (
    <div className="pres-slide">
      <div className="pres-slide-head">
        <div>
          <div className="pres-eyebrow">{labelPeriode(p)} {p.tahun}</div>
          <h2>{p.program}</h2>
          {p.topik && p.topik !== p.program && <p className="pres-topik">{p.topik}</p>}
        </div>
        <div className="pres-slide-badge">
          <StatusBadge status={p.status} />
          <PicBadge pic={pic} />
        </div>
      </div>

      <div className={`pres-grid ${tanpaPc ? 'tanpa-pc' : ''}`}>
        <section className={`pres-hasil ${ukuran}`} aria-label="Kegiatan dan hasil" tabIndex={0}>
          <dl className="pres-alur">
            <div><dt>Periode</dt><dd>{p.tanggal_kegiatan || `${labelPeriode(p)} ${p.tahun}`}{p.lokasi ? ` · ${p.lokasi}` : ''}</dd></div>
            <div><dt>Yang terlibat</dt><dd>{[pic.nama ? `${pic.nama} (PIC)` : '', p.peserta].filter(Boolean).join(' · ') || '—'}</dd></div>
          </dl>
          {kegiatan && (
            <>
              <h3>Kegiatan</h3>
              <p className="pres-kegiatan">{kegiatan}</p>
            </>
          )}
          <h3>Hasil kegiatan</h3>
          {result ? <p className="pres-result">{result}</p> : <p className="pica-nihil">Belum ada hasil yang dicatat.</p>}
        </section>
        <div className="pres-pc">
          <section className="pres-pi">
            <h3><span className="pica-tag pi">PI</span> Problem identification</h3>
            <p>{p.problem || <span className="pica-nihil">Tidak ada problem yang dicatat.</span>}</p>
          </section>
          <section className="pres-ca">
            <h3><span className="pica-tag ca">CA</span> Corrective action</h3>
            <p>{p.corrective_action || <span className="pica-nihil">{p.problem ? 'Corrective action belum diisi.' : 'Tidak diperlukan.'}</span>}</p>
          </section>
        </div>
      </div>

      <div className="pres-kaki">
        <dl className="pres-fakta">
          <div><dt>Sisa budget</dt><dd>{teksBudget(p)}</dd></div>
        </dl>
        {fotos.length > 0 && <FotoStrip fotos={fotos} onBuka={(k) => bukaFoto(fotos, k)} maks={4} besar />}
      </div>
    </div>
  );
}

function SlideProgram({ g, pic, bukaFoto }) {
  const statusBulan = {};
  g.kunjungan.forEach((r) => { if (r.bulan) statusBulan[r.bulan] = r.status; });
  const panjang = g.kunjungan.reduce((n, r) => n + pisahHasil(r.hasil).result.length, 0);
  return (
    <div className="pres-slide prog">
      <div className="pres-slide-head">
        <div>
          <div className="pres-eyebrow">{g.kategori || 'Program'} · {g.kunjungan.length} kunjungan{g.bulan.length ? ` · ${daftarBulan(g.bulan)}` : ''}</div>
          <h2>{g.nama}</h2>
        </div>
        <div className="pres-slide-badge">
          <StatusBadge status={g.statusAkhir} awalan="Terakhir: " />
          {g.pics.map((n) => <PicBadge key={n} pic={pic(g.kunjungan.find((r) => pic(r.pic).nama === n)?.pic)} />)}
        </div>
      </div>

      <GarisBulan bulan={g.bulan} status={statusBulan} besar />

      <div className={`pres-grid ${g.problem.length ? '' : 'tanpa-pc'}`}>
        <section className={`pres-hasil ${ukuranTeks(panjang)}`} aria-label="Perjalanan kegiatan" tabIndex={0}>
          <h3>Perjalanan kegiatan</h3>
          <ol className="pres-timeline">
            {g.kunjungan.map((r) => {
              const { kegiatan, result } = pisahHasil(r.hasil);
              return (
                <li key={r.id}>
                  <div className="pres-tl-bulan">{labelPeriode(r, true)}</div>
                  <div>
                    <div className="pres-tl-judul">{r.topik || r.program}{r.tanggal_kegiatan ? <span> · {r.tanggal_kegiatan}</span> : null}</div>
                    <p className="pres-result">{result || kegiatan || '—'}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <div className="pres-pc-list" tabIndex={0} aria-label="Problem dan corrective action">
          <h3>Problem &amp; corrective action</h3>
          {g.problem.length ? g.problem.map((r) => (
            <div key={r.id} className="pres-pc-item">
              <div className="pres-tl-bulan">{labelPeriode(r, true)}</div>
              <div className="pres-pi"><h3><span className="pica-tag pi">PI</span></h3><p>{r.problem || <span className="pica-nihil">—</span>}</p></div>
              <div className="pres-ca"><h3><span className="pica-tag ca">CA</span></h3><p>{r.corrective_action || <span className="pica-nihil">Belum diisi.</span>}</p></div>
            </div>
          )) : <p className="pica-nihil">Tidak ada problem yang dicatat di semua kunjungan.</p>}
        </div>
      </div>

      <div className="pres-kaki">
        <dl className="pres-fakta">
          <div><dt>Kunjungan</dt><dd>{g.kunjungan.length}</dd></div>
          <div><dt>Problem tercatat</dt><dd>{g.problem.filter((r) => r.problem).length}</dd></div>
          <div><dt>Total sisa budget</dt><dd>{g.adaBudget ? rupiah(g.budget) : '—'}</dd></div>
        </dl>
        {g.fotos.length > 0 && <FotoStrip fotos={g.fotos} onBuka={(k) => bukaFoto(g.fotos, k)} maks={5} besar />}
      </div>
    </div>
  );
}
