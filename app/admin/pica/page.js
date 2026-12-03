'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { useRole } from '../../../lib/RoleContext';
import { BULAN, BULAN_PANJANG, angka, rupiah, rupiahRingkas } from '../../../lib/format';
import Icon from '../../../components/Icon';
import { AField, FormAlert, pesanGagal, useEscape, fokusGalatPertama } from '../../../components/AdminForm';

// PICA = Problem Identification & Corrective Action. Satu baris = satu kegiatan program
// dalam satu bulan, berisi hasil kegiatan, masalah yang ditemukan dan tindakan perbaikannya.
// Data awal dipindahkan dari sheet "PICA" di spreadsheet LPB 2026.

const STATUS = {
  'Done': { label: 'Selesai', cls: 'ok' },
  'Working on it': { label: 'Berjalan', cls: 'warn' },
  'Stuck': { label: 'Terkendala', cls: 'bad' },
};
const STATUS_URUT = ['Working on it', 'Done', 'Stuck'];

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

function teksBudget(p) {
  if (p.sisa_budget !== null && p.sisa_budget !== undefined) return rupiah(p.sisa_budget);
  return p.catatan_budget || '—';
}

export default function PicaPage() {
  const { isAdmin } = useRole();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [rows, setRows] = useState([]);
  const [tim, setTim] = useState({});
  const [rencana, setRencana] = useState([]);
  const [tahun, setTahun] = useState(2026);
  const [periode, setPeriode] = useState(null); // 1..12 | 'rekap' | 'semua'
  const [cari, setCari] = useState('');
  const [fPic, setFPic] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [form, setForm] = useState(null); // null | {} (baru) | baris (ubah)
  const [hapus, setHapus] = useState(null);
  const [hapusErr, setHapusErr] = useState('');
  const [menghapus, setMenghapus] = useState(false);
  const [presentasi, setPresentasi] = useState(false);
  const pembukaRef = useRef(null);
  const periodeBerikut = useRef(null);

  const muat = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    const [p, t, r] = await Promise.all([
      supabase.from('pica').select('*').order('tahun').order('urutan').order('id'),
      supabase.from('tim_lpb').select('inisial, nama, jabatan'),
      supabase.from('program_rencana').select('nama_program, tahun'),
    ]);
    if (p.error) setLoadErr(pesanGagal(p.error));
    setRows(p.data || []);
    const m = {};
    (t.data || []).forEach((x) => { m[x.inisial] = x; });
    setTim(m);
    setRencana(r.data || []);
    setLoading(false);
  }, []);

  useEffect(() => { muat(); }, [muat]);

  const tahunTersedia = useMemo(() => {
    const s = new Set(rows.map((r) => r.tahun));
    s.add(2026);
    return [...s].sort((a, b) => a - b);
  }, [rows]);

  const rowsTahun = useMemo(() => rows.filter((r) => r.tahun === tahun), [rows, tahun]);

  // Bulan terakhir yang punya data jadi pilihan awal: itulah yang dibahas di review bulan ini.
  useEffect(() => {
    if (loading) return;
    if (periodeBerikut.current !== null) { setPeriode(periodeBerikut.current); periodeBerikut.current = null; return; }
    const bulanAda = rowsTahun.filter((r) => r.bulan).map((r) => r.bulan);
    setPeriode(bulanAda.length ? Math.max(...bulanAda) : 'semua');
  }, [loading, tahun]); // eslint-disable-line react-hooks/exhaustive-deps

  const hitungBulan = useMemo(() => {
    const c = {};
    rowsTahun.forEach((r) => { const k = r.bulan || 'rekap'; c[k] = (c[k] || 0) + 1; });
    return c;
  }, [rowsTahun]);

  // Satu orang bisa tercatat dengan dua kode di sheet (Markus: MAR dan MD). Avatar memakai
  // kode terpendek orang itu, sehingga Muhammad Nurhan (MN) dan Markus Nandus (MD) tidak tertukar.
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

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const list = rowsTahun.filter((r) => {
      if (periode === 'rekap' && r.bulan) return false;
      if (typeof periode === 'number' && r.bulan !== periode) return false;
      if (fPic && (namaPic(r.pic) || '—') !== fPic) return false;
      if (fStatus && r.status !== fStatus) return false;
      if (q) {
        const teks = [r.program, r.topik, r.lokasi, r.peserta, r.problem, r.corrective_action, r.hasil, namaPic(r.pic)].join(' ').toLowerCase();
        if (!teks.includes(q)) return false;
      }
      return true;
    });
    return list.sort((a, b) => (a.bulan || 13) - (b.bulan || 13) || a.urutan - b.urutan || a.id - b.id);
  }, [rowsTahun, periode, cari, fPic, fStatus, namaPic]);

  const ringkas = useMemo(() => {
    const s = { total: tersaring.length, Done: 0, 'Working on it': 0, Stuck: 0, budget: 0, adaBudget: 0, adaProblem: 0 };
    tersaring.forEach((r) => {
      s[r.status] = (s[r.status] || 0) + 1;
      if (r.sisa_budget !== null && r.sisa_budget !== undefined) { s.budget += Number(r.sisa_budget); s.adaBudget += 1; }
      if (r.problem) s.adaProblem += 1;
    });
    return s;
  }, [tersaring]);

  // Kelompokkan per bulan saat menampilkan "Semua".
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

  const judulPeriode = periode === 'semua' ? 'Semua bulan' : periode === 'rekap' ? 'Rekap beberapa bulan' : periode ? BULAN_PANJANG[periode - 1] : '';
  const adaFilter = Boolean(cari.trim() || fPic || fStatus);

  const programSaran = useMemo(() => {
    const s = new Set(rows.map((r) => r.program));
    rencana.filter((r) => r.tahun === tahun).forEach((r) => s.add(r.nama_program));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [rows, rencana, tahun]);

  function bukaForm(baris, e) {
    pembukaRef.current = e?.currentTarget || null;
    setForm(baris || {});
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
    const { error } = await supabase.from('pica').delete().eq('id', hapus.id);
    setMenghapus(false);
    if (error) { setHapusErr(pesanGagal(error)); return; }
    setRows((rs) => rs.filter((r) => r.id !== hapus.id));
    setHapus(null);
  }

  function tersimpan(baris) {
    setRows((rs) => {
      const ada = rs.some((r) => r.id === baris.id);
      return ada ? rs.map((r) => (r.id === baris.id ? baris : r)) : [...rs, baris];
    });
    if (baris.tahun !== tahun) { periodeBerikut.current = baris.bulan || 'rekap'; setTahun(baris.tahun); }
    else setPeriode(baris.bulan || 'rekap');
    setForm(null);
    requestAnimationFrame(() => document.getElementById(`pica-${baris.id}`)?.focus());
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

  const pilihanPeriode = [
    ...BULAN.map((b, i) => ({ k: i + 1, label: b, panjang: BULAN_PANJANG[i], n: hitungBulan[i + 1] || 0 })),
    ...(hitungBulan.rekap ? [{ k: 'rekap', label: 'Rekap', panjang: 'Rekap beberapa bulan', n: hitungBulan.rekap }] : []),
    { k: 'semua', label: 'Semua', panjang: 'Semua bulan', n: rowsTahun.length },
  ];

  return (
    <div className="page pica-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Review bulanan</div>
          <h1>PICA {judulPeriode && periode !== 'semua' ? `${judulPeriode} ` : ''}{tahun}</h1>
          <p className="page-sub">Problem Identification &amp; Corrective Action: hasil kegiatan, masalah yang ditemukan, dan tindakan perbaikan tiap program.</p>
        </div>
        <div className="page-actions no-print">
          <div className="segmented" role="group" aria-label="Pilih tahun">
            {tahunTersedia.map((t) => (
              <button key={t} type="button" aria-pressed={t === tahun} className={t === tahun ? 'on' : ''} onClick={() => setTahun(t)}>{t}</button>
            ))}
          </div>
          <button type="button" className="btn-secondary" onClick={() => window.print()}><Icon name="cetak" size={16} /> Cetak</button>
          <button type="button" className="btn-secondary" onClick={bukaPresentasi} disabled={tersaring.length === 0}
            title={tersaring.length === 0 ? 'Tidak ada PICA untuk dipresentasikan pada pilihan ini' : undefined}>
            <Icon name="layar" size={16} /> Mode presentasi
          </button>
          {isAdmin && <button type="button" className="btn-primary" onClick={(e) => bukaForm(null, e)}><Icon name="tambah" size={16} /> Tambah PICA</button>}
        </div>
      </header>

      <FormAlert pesan={loadErr} onCobaLagi={muat} />

      <nav className="pica-bulan no-print" aria-label="Pilih bulan">
        {pilihanPeriode.map((o) => (
          <button key={o.k} type="button" className={`pica-bulan-btn ${periode === o.k ? 'on' : ''} ${o.n === 0 ? 'kosong' : ''}`}
            aria-pressed={periode === o.k} aria-label={`${o.panjang}, ${o.n} PICA`} onClick={() => setPeriode(o.k)}>
            <span>{o.label}</span>
            <span className="pica-bulan-n" aria-hidden="true">{o.n}</span>
          </button>
        ))}
      </nav>

      <div className="stat-grid four">
        <div className="stat">
          <div className="stat-label">PICA {judulPeriode.toLowerCase()}</div>
          <div className="stat-value">{angka(ringkas.total)}</div>
          <div className="stat-sub">{ringkas.adaProblem} dengan problem tercatat</div>
        </div>
        <div className="stat">
          <div className="stat-label">Selesai</div>
          <div className="stat-value" style={{ color: 'var(--good)' }}>{angka(ringkas.Done)}</div>
          <div className="stat-sub">{ringkas.total ? Math.round((ringkas.Done / ringkas.total) * 100) : 0}% dari PICA yang tampil</div>
        </div>
        <div className="stat">
          <div className="stat-label">Masih berjalan</div>
          <div className="stat-value" style={{ color: '#8a4f14' }}>{angka(ringkas['Working on it'] + ringkas.Stuck)}</div>
          <div className="stat-sub">{ringkas.Stuck ? `${ringkas.Stuck} terkendala` : 'Tidak ada yang terkendala'}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Total sisa budget</div>
          <div className="stat-value">{rupiahRingkas(ringkas.budget)}</div>
          <div className="stat-sub">Dari {ringkas.adaBudget} kegiatan yang mencatat angka</div>
        </div>
      </div>

      <div className="pica-toolbar no-print">
        <label htmlFor="pica-cari" className="sr-only">Cari PICA</label>
        <input id="pica-cari" className="search-input" type="search" value={cari} onChange={(e) => setCari(e.target.value)}
          placeholder="Cari program, lokasi, problem…" />
        <label htmlFor="pica-pic" className="sr-only">Saring PIC</label>
        <select id="pica-pic" value={fPic} onChange={(e) => setFPic(e.target.value)}>
          <option value="">Semua PIC</option>
          {daftarPic.map((n) => <option key={n} value={n}>{n === '—' ? 'Belum ada PIC' : n}</option>)}
        </select>
        <label htmlFor="pica-status" className="sr-only">Saring status</label>
        <select id="pica-status" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">Semua status</option>
          {STATUS_URUT.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
        </select>
        {adaFilter && <button type="button" className="btn-ghost btn-sm" onClick={() => { setCari(''); setFPic(''); setFStatus(''); }}>Hapus saringan</button>}
      </div>

      <p className="sr-only" aria-live="polite">{tersaring.length} PICA ditampilkan</p>

      {tersaring.length === 0 ? (
        <div className="panel empty-state">
          {adaFilter
            ? <>Tidak ada PICA yang cocok dengan saringan. <button type="button" className="btn-ghost btn-sm" onClick={() => { setCari(''); setFPic(''); setFStatus(''); }}>Hapus saringan</button></>
            : <>Belum ada PICA untuk {judulPeriode.toLowerCase()} {tahun}.{isAdmin && <> <button type="button" className="btn-ghost btn-sm" onClick={(e) => bukaForm(null, e)}>Tambah PICA</button></>}</>}
        </div>
      ) : (
        kelompok.map((g) => (
          <section key={g.k} className="pica-grup" aria-labelledby={`grup-${g.k}`}>
            {(periode === 'semua' || kelompok.length > 1) && (
              <h2 id={`grup-${g.k}`} className="pica-grup-judul">{g.judul} <span>{g.items.length} PICA</span></h2>
            )}
            {periode !== 'semua' && kelompok.length === 1 && <h2 id={`grup-${g.k}`} className="sr-only">{g.judul}</h2>}
            <div className="pica-list">
              {g.items.map((p) => (
                <PicaCard key={p.id} p={p} pic={pic(p.pic)} isAdmin={isAdmin}
                  onUbah={(e) => bukaForm(p, e)} onHapus={(e) => { pembukaRef.current = e.currentTarget; setHapus(p); }} />
              ))}
            </div>
          </section>
        ))
      )}

      {form && (
        <PicaForm awal={form} tim={tim} programSaran={programSaran} tahunAwal={tahun}
          bulanAwal={typeof periode === 'number' ? periode : null} rows={rows} onTutup={tutupForm} onTersimpan={tersimpan} />
      )}

      {hapus && (
        <div className="pica-overlay" onClick={() => !menghapus && tutupHapus()}>
          <div className="card pica-dialog" role="alertdialog" aria-modal="true" aria-labelledby="hapus-judul" aria-describedby="hapus-isi"
            style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h3 id="hapus-judul" style={{ fontSize: 17, marginBottom: 8 }}>Hapus PICA ini?</h3>
            <p id="hapus-isi" style={{ fontSize: 13.5, color: 'var(--ink-soft)', margin: '0 0 14px', lineHeight: 1.55 }}>
              <strong style={{ color: 'var(--ink)' }}>{hapus.program}</strong> ({labelPeriode(hapus)} {hapus.tahun}) akan dihapus permanen beserta hasil, problem dan corrective action-nya.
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
        <Presentasi items={tersaring} judul={judulPeriode} tahun={tahun} ringkas={ringkas} pic={pic} onTutup={tutupPresentasi} />
      )}
    </div>
  );
}

function PicBadge({ pic }) {
  const { nama, kode } = pic;
  return (
    <span className="pica-pic" title={nama ? `PIC: ${nama} (${kode})` : 'PIC belum ditentukan'}>
      <span className="pica-avatar" aria-hidden="true" style={nama ? { background: warnaPic(nama), color: '#fff' } : undefined}>{kode || '?'}</span>
      <span>{nama || 'Belum ada PIC'}</span>
    </span>
  );
}

function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, cls: '' };
  return <span className={`badge ${s.cls} pica-status`}>{s.label}</span>;
}

function PicaCard({ p, pic, isAdmin, onUbah, onHapus }) {
  const [buka, setBuka] = useState(false);
  const { kegiatan, result } = useMemo(() => pisahHasil(p.hasil), [p.hasil]);
  const idHasil = `hasil-${p.id}`;
  return (
    <article className="pica-card" id={`pica-${p.id}`} tabIndex={-1} aria-labelledby={`judul-${p.id}`}>
      <header className="pica-card-head">
        <div className="pica-card-titel">
          <div className="pica-card-meta">
            <span className="pica-periode">{labelPeriode(p)} {p.tahun}</span>
            <StatusBadge status={p.status} />
          </div>
          <h3 id={`judul-${p.id}`}>{p.program}</h3>
          {p.topik && p.topik !== p.program && <p className="pica-topik">{p.topik}</p>}
        </div>
        <div className="pica-card-kanan">
          <PicBadge pic={pic} />
          {isAdmin && (
            <div className="pica-aksi no-print">
              <button type="button" className="btn-ghost btn-sm" onClick={onUbah} aria-label={`Ubah PICA ${p.program}`} title="Ubah"><Icon name="pensil" size={16} /></button>
              <button type="button" className="btn-ghost btn-sm pica-hapus" onClick={onHapus} aria-label={`Hapus PICA ${p.program}`} title="Hapus"><Icon name="hapus" size={16} /></button>
            </div>
          )}
        </div>
      </header>

      <div className="pica-pc">
        <div className="pica-pi">
          <div className="pica-pc-label"><span className="pica-tag pi">PI</span> Problem identification</div>
          {p.problem ? <p>{p.problem}</p> : <p className="pica-nihil">Tidak ada problem yang dicatat.</p>}
        </div>
        <div className="pica-ca">
          <div className="pica-pc-label"><span className="pica-tag ca">CA</span> Corrective action</div>
          {p.corrective_action ? <p>{p.corrective_action}</p> : <p className="pica-nihil">{p.problem ? 'Corrective action belum diisi.' : 'Tidak diperlukan.'}</p>}
        </div>
      </div>

      <footer className="pica-card-foot">
        <dl className="pica-fakta">
          {p.lokasi && <div><dt>Lokasi</dt><dd>{p.lokasi}</dd></div>}
          {p.tanggal_kegiatan && <div><dt>Tanggal</dt><dd>{p.tanggal_kegiatan}</dd></div>}
          {p.peserta && <div className="lebar"><dt>Peserta</dt><dd>{p.peserta}</dd></div>}
          <div><dt>Sisa budget</dt><dd className={p.sisa_budget === null || p.sisa_budget === undefined ? 'catatan' : 'angka'}>{teksBudget(p)}</dd></div>
          {p.lampiran_url && <div><dt>Lampiran</dt><dd><a href={p.lampiran_url} target="_blank" rel="noopener noreferrer">Buka lampiran <Icon name="tautan" size={13} /></a></dd></div>}
        </dl>
        {p.hasil && (
          <button type="button" className="pica-toggle no-print" aria-expanded={buka} aria-controls={idHasil} onClick={() => setBuka((v) => !v)}>
            {buka ? 'Sembunyikan hasil kegiatan' : 'Lihat hasil kegiatan'} <Icon name="bawah" size={15} style={{ transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
          </button>
        )}
      </footer>
      {p.hasil && (
        <div id={idHasil} className={`pica-hasil ${buka ? '' : 'tutup'}`}>
          {kegiatan && <div><h4>Kegiatan</h4><p>{kegiatan}</p></div>}
          <div><h4>Hasil</h4><p>{result}</p></div>
        </div>
      )}
    </article>
  );
}

/* ---------- Form tambah / ubah ---------- */

const KOLOM_URUT = ['program', 'periode_teks', 'sisa_budget', 'lampiran_url'];

function PicaForm({ awal, tim, programSaran, tahunAwal, bulanAwal, rows, onTutup, onTersimpan }) {
  const baru = !awal.id;
  const [v, setV] = useState(() => ({
    tahun: awal.tahun || tahunAwal,
    bulan: baru ? (bulanAwal || new Date().getMonth() + 1) : (awal.bulan || ''),
    periode_teks: awal.periode_teks || '',
    program: awal.program || '',
    pic: awal.pic || '',
    status: awal.status || 'Working on it',
    topik: awal.topik || '',
    lokasi: awal.lokasi || '',
    peserta: awal.peserta || '',
    tanggal_kegiatan: awal.tanggal_kegiatan || '',
    hasil: awal.hasil || '',
    problem: awal.problem || '',
    corrective_action: awal.corrective_action || '',
    sisa_budget: awal.sisa_budget === null || awal.sisa_budget === undefined ? '' : String(Math.round(awal.sisa_budget)),
    catatan_budget: awal.catatan_budget || '',
    lampiran_url: awal.lampiran_url || '',
  }));
  const [err, setErr] = useState({});
  const [saveErr, setSaveErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [kotor, setKotor] = useState(false);

  const tutup = useCallback(() => {
    if (kotor && !window.confirm('Perubahan belum disimpan. Tutup formulir dan buang perubahan?')) return;
    onTutup();
  }, [kotor, onTutup]);
  useEscape(!saving, tutup);
  useEffect(() => { document.getElementById('pf-program')?.focus(); }, []);

  function set(k, val) {
    setV((s) => ({ ...s, [k]: val }));
    setKotor(true);
    if (err[k]) setErr((e) => ({ ...e, [k]: undefined }));
  }

  // Satu nama bisa punya dua kode inisial di sheet (MAR dan MD); tampilkan kodenya agar jelas.
  const opsiPic = useMemo(() => Object.values(tim).sort((a, b) => a.nama.localeCompare(b.nama) || a.inisial.localeCompare(b.inisial)), [tim]);

  async function simpan(e) {
    e?.preventDefault();
    const galat = {};
    if (!v.program.trim()) galat.program = 'Isi nama program.';
    if (!v.bulan && !v.periode_teks.trim()) galat.periode_teks = 'Untuk rekap, tulis rentang bulannya, mis. "Januari - Oktober".';
    if (v.sisa_budget !== '' && !/^\d+$/.test(v.sisa_budget)) galat.sisa_budget = 'Tulis angka rupiah saja tanpa titik, mis. 921167.';
    if (v.lampiran_url.trim() && !/^https?:\/\//i.test(v.lampiran_url.trim())) galat.lampiran_url = 'Tautan harus diawali https://';
    setErr(galat);
    if (fokusGalatPertama(galat, KOLOM_URUT, 'pf-')) return;

    const kosong = (x) => (x.trim() ? x.trim() : null);
    const data = {
      tahun: Number(v.tahun),
      bulan: v.bulan ? Number(v.bulan) : null,
      periode_teks: v.bulan ? null : kosong(v.periode_teks),
      program: v.program.trim(),
      pic: v.pic || null,
      status: v.status,
      topik: kosong(v.topik),
      lokasi: kosong(v.lokasi),
      peserta: kosong(v.peserta),
      tanggal_kegiatan: kosong(v.tanggal_kegiatan),
      hasil: kosong(v.hasil),
      problem: kosong(v.problem),
      corrective_action: kosong(v.corrective_action),
      sisa_budget: v.sisa_budget === '' ? null : Number(v.sisa_budget),
      catatan_budget: kosong(v.catatan_budget),
      lampiran_url: kosong(v.lampiran_url),
      updated_at: new Date().toISOString(),
    };
    setSaving(true); setSaveErr('');
    let res;
    if (baru) {
      data.urutan = rows.reduce((m, r) => Math.max(m, r.urutan || 0), 0) + 1;
      res = await supabase.from('pica').insert(data).select().single();
    } else {
      res = await supabase.from('pica').update(data).eq('id', awal.id).select().single();
    }
    setSaving(false);
    if (res.error) { setSaveErr(pesanGagal(res.error)); return; }
    onTersimpan(res.data);
  }

  const tahunOpsi = [];
  for (let t = 2024; t <= new Date().getFullYear() + 1; t += 1) tahunOpsi.push(t);
  if (!tahunOpsi.includes(Number(v.tahun))) tahunOpsi.push(Number(v.tahun));

  return (
    <div className="pica-overlay" onClick={() => !saving && tutup()}>
      <form className="card pica-dialog pica-form" role="dialog" aria-modal="true" aria-labelledby="pf-judul" onSubmit={simpan} noValidate onClick={(e) => e.stopPropagation()}>
        <div className="pica-form-head">
          <h3 id="pf-judul">{baru ? 'Tambah PICA' : 'Ubah PICA'}</h3>
          <button type="button" className="btn-ghost btn-sm" onClick={tutup} aria-label="Tutup formulir"><Icon name="silang" size={17} /></button>
        </div>
        <FormAlert pesan={saveErr} onCobaLagi={simpan} />

        <AField id="pf-program" label="Program" error={err.program}>
          {(a) => <input {...a} list="pf-program-saran" value={v.program} onChange={(e) => set('program', e.target.value)} placeholder="mis. Pendampingan Padi Organik" autoComplete="off" />}
        </AField>
        <datalist id="pf-program-saran">{programSaran.map((n) => <option key={n} value={n} />)}</datalist>

        <div className="pica-form-grid">
          <AField id="pf-tahun" label="Tahun">
            {(a) => <select {...a} value={v.tahun} onChange={(e) => set('tahun', e.target.value)}>{tahunOpsi.map((t) => <option key={t} value={t}>{t}</option>)}</select>}
          </AField>
          <AField id="pf-bulan" label="Bulan">
            {(a) => (
              <select {...a} value={v.bulan} onChange={(e) => set('bulan', e.target.value)}>
                {BULAN_PANJANG.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
                <option value="">Rekap beberapa bulan</option>
              </select>
            )}
          </AField>
          <AField id="pf-status" label="Status">
            {(a) => (
              <select {...a} value={v.status} onChange={(e) => set('status', e.target.value)}>
                {STATUS_URUT.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </select>
            )}
          </AField>
          <AField id="pf-pic" label="PIC">
            {(a) => (
              <select {...a} value={v.pic} onChange={(e) => set('pic', e.target.value)}>
                <option value="">Belum ditentukan</option>
                {opsiPic.map((t) => <option key={t.inisial} value={t.inisial}>{t.nama} ({t.inisial})</option>)}
              </select>
            )}
          </AField>
        </div>
        {!v.bulan && (
          <AField id="pf-periode_teks" label="Rentang periode rekap" error={err.periode_teks}>
            {(a) => <input {...a} value={v.periode_teks} onChange={(e) => set('periode_teks', e.target.value)} placeholder="mis. Januari - Oktober 2026" />}
          </AField>
        )}

        <AField id="pf-topik" label="Topik kegiatan" optional>
          {(a) => <input {...a} value={v.topik} onChange={(e) => set('topik', e.target.value)} />}
        </AField>
        <div className="pica-form-grid dua">
          <AField id="pf-lokasi" label="Lokasi" optional>
            {(a) => <input {...a} value={v.lokasi} onChange={(e) => set('lokasi', e.target.value)} />}
          </AField>
          <AField id="pf-tanggal" label="Tanggal kegiatan" optional hint="Boleh rentang, mis. 12-18 Oktober 2026">
            {(a) => <input {...a} value={v.tanggal_kegiatan} onChange={(e) => set('tanggal_kegiatan', e.target.value)} />}
          </AField>
        </div>
        <AField id="pf-peserta" label="Peserta" optional>
          {(a) => <input {...a} value={v.peserta} onChange={(e) => set('peserta', e.target.value)} placeholder="mis. Team LPB & UMKM Padi Organik" />}
        </AField>
        <AField id="pf-hasil" label="Hasil kegiatan" optional hint='Tulis "Kegiatan :" lalu "Result :" agar hasil tampil terpisah saat presentasi.'>
          {(a) => <textarea {...a} rows={6} value={v.hasil} onChange={(e) => set('hasil', e.target.value)} />}
        </AField>
        <div className="pica-form-grid dua">
          <AField id="pf-problem" label="Problem identification (PI)" optional>
            {(a) => <textarea {...a} rows={4} value={v.problem} onChange={(e) => set('problem', e.target.value)} />}
          </AField>
          <AField id="pf-ca" label="Corrective action (CA)" optional>
            {(a) => <textarea {...a} rows={4} value={v.corrective_action} onChange={(e) => set('corrective_action', e.target.value)} />}
          </AField>
        </div>
        <div className="pica-form-grid dua">
          <AField id="pf-sisa_budget" label="Sisa budget (Rp)" optional error={err.sisa_budget} hint={v.sisa_budget ? rupiah(v.sisa_budget) : 'Kosongkan bila belum ada angka'}>
            {(a) => <input {...a} inputMode="numeric" value={v.sisa_budget} onChange={(e) => set('sisa_budget', e.target.value.replace(/[^\d]/g, ''))} />}
          </AField>
          <AField id="pf-catatan_budget" label="Catatan budget" optional hint='mis. "Budget proses pencairan"'>
            {(a) => <input {...a} value={v.catatan_budget} onChange={(e) => set('catatan_budget', e.target.value)} />}
          </AField>
        </div>
        <AField id="pf-lampiran_url" label="Tautan lampiran" optional error={err.lampiran_url} hint="Tautan folder foto/dokumen di Google Drive">
          {(a) => <input {...a} type="url" value={v.lampiran_url} onChange={(e) => set('lampiran_url', e.target.value)} placeholder="https://drive.google.com/…" />}
        </AField>

        <div className="pica-form-aksi">
          <button type="button" className="btn-secondary" onClick={tutup} disabled={saving}>Batal</button>
          <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
            <Icon name="simpan" size={16} /> {saving ? 'Menyimpan…' : baru ? 'Simpan PICA' : 'Simpan perubahan'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Mode presentasi ---------- */

function Presentasi({ items, judul, tahun, ringkas, pic, onTutup }) {
  const [i, setI] = useState(0);
  const [layarPenuh, setLayarPenuh] = useState(false);
  const akarRef = useRef(null);
  const sentuh = useRef(null);
  const total = items.length + 1; // +1 sampul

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

  const p = i > 0 ? items[i - 1] : null;
  const periodeTeks = judul === 'Semua bulan' ? `Januari – Desember ${tahun}` : `${judul} ${tahun}`;

  return (
    <div className="pres" role="dialog" aria-modal="true" aria-label={`Presentasi PICA ${periodeTeks}`} ref={akarRef} tabIndex={-1}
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
          <span>PICA · {periodeTeks}</span>
        </div>
        <div className="pres-bar-kanan">
          <span className="pres-hitung" aria-live="polite">{i === 0 ? 'Sampul' : `${i} / ${items.length}`}</span>
          <button type="button" className="pres-ikon" onClick={toggleLayarPenuh} aria-label={layarPenuh ? 'Keluar dari layar penuh' : 'Layar penuh'} title={layarPenuh ? 'Keluar dari layar penuh' : 'Layar penuh'}>
            <Icon name="layar" size={18} />
          </button>
          <button type="button" className="pres-ikon" onClick={onTutup} aria-label="Tutup presentasi (Esc)" title="Tutup (Esc)"><Icon name="silang" size={18} /></button>
        </div>
      </div>
      <div className="pres-progres" aria-hidden="true"><span style={{ width: `${((i + 1) / total) * 100}%` }} /></div>

      <div className="pres-isi" key={i}>
        {p ? <SlidePica p={p} pic={pic(p.pic)} /> : (
          <div className="pres-sampul">
            <div className="pres-eyebrow">Review bulanan LPB</div>
            <h2>Problem Identification &amp; Corrective Action</h2>
            <div className="pres-sampul-periode">{periodeTeks}</div>
            <div className="pres-angka">
              <div><b>{ringkas.total}</b><span>PICA</span></div>
              <div><b>{ringkas.Done}</b><span>Selesai</span></div>
              <div><b>{ringkas['Working on it'] + ringkas.Stuck}</b><span>Masih berjalan</span></div>
              <div><b>{rupiahRingkas(ringkas.budget)}</b><span>Total sisa budget</span></div>
            </div>
            <ol className="pres-daftar">
              {items.slice(0, 14).map((x, k) => (
                <li key={x.id}>
                  <button type="button" onClick={() => setI(k + 1)}>
                    <span className="pres-daftar-judul">{x.program}</span>
                    <span className="pres-daftar-meta">{judul === 'Semua bulan' || !x.bulan ? `${labelPeriode(x, true)} · ` : ''}{pic(x.pic).nama || 'Belum ada PIC'}</span>
                  </button>
                </li>
              ))}
              {items.length > 14 && <li className="pres-daftar-lagi">dan {items.length - 14} PICA lainnya</li>}
            </ol>
          </div>
        )}
      </div>

      <div className="pres-nav">
        <button type="button" onClick={mundur} disabled={i === 0} aria-label="Slide sebelumnya"><Icon name="kembali" size={20} /> Sebelumnya</button>
        <span className="pres-petunjuk">Gunakan tombol ← → untuk berpindah, Esc untuk keluar</span>
        <button type="button" onClick={maju} disabled={i === total - 1} aria-label="Slide berikutnya">Berikutnya <Icon name="chevron" size={20} /></button>
      </div>
    </div>
  );
}

function SlidePica({ p, pic }) {
  const { kegiatan, result } = pisahHasil(p.hasil);
  const tanpaPc = !p.problem && !p.corrective_action;
  // Teks hasil yang panjang (mis. daftar 20 UMKM) diperkecil agar muat tanpa banyak menggulir.
  const panjang = result.length + kegiatan.length;
  const ukuran = panjang > 1400 ? 'sangat-panjang' : panjang > 650 ? 'panjang' : '';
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
        <section className={`pres-hasil ${ukuran}`} aria-label="Hasil kegiatan" tabIndex={0}>
          <h3>Hasil kegiatan</h3>
          {result ? <p className="pres-result">{result}</p> : <p className="pica-nihil">Belum ada hasil yang dicatat.</p>}
          {kegiatan && (
            <>
              <h4>Kegiatan</h4>
              <p className="pres-kegiatan">{kegiatan}</p>
            </>
          )}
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

      <dl className="pres-fakta">
        <div><dt>Lokasi</dt><dd>{p.lokasi || '—'}</dd></div>
        <div><dt>Tanggal</dt><dd>{p.tanggal_kegiatan || '—'}</dd></div>
        <div className="lebar"><dt>Peserta</dt><dd>{p.peserta || '—'}</dd></div>
        <div><dt>Sisa budget</dt><dd>{teksBudget(p)}</dd></div>
      </dl>
    </div>
  );
}
