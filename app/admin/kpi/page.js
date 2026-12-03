'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { useRole } from '../../../lib/RoleContext';
import { Segmented } from '../../../components/Motion';
import Icon from '../../../components/Icon';
import { LineChart, Legend } from '../../../components/Charts';
import { BATAS, pct, nilaiTeks, bobotTeks, Scorecard, KeyFigures, IndikatorBars, KomposisiBar, KontribusiBars } from '../../../components/KpiReport';
import { BULAN, BULAN_PANJANG, angka } from '../../../lib/format';

// Rumus sama dengan file "KPI LPB Pama Bessai Berinta" (form YDBA):
// skor baris = MIN(total / target, 125%) x bobot; QCD & transaksi online = rata-rata bulan yang > 0.
const RATA_RATA = new Set(['qcd', 'transaksi_online']);
const NAMA_KODE = {
  qcd: 'QCD Sektor Unggulan', transaksi_online: 'Persentase Transaksi Online',
  mandiri_ydba: 'UMKM Mandiri (YDBA)', mandiri_pama: 'UMKM Mandiri (PAMA)',
  naik_kelas_ydba: 'UMKM Naik Kelas (YDBA)', naik_kelas_pama: 'UMKM Naik Kelas (PAMA)',
  umkm_baru: 'UMKM Baru', umkm_aktif: 'UMKM Aktif', pelatihan: 'UMKM Aktif Pelatihan',
  pendampingan: 'UMKM Aktif Pendampingan', pemasaran: 'UMKM Difasilitasi Pemasaran', pembiayaan: 'UMKM Difasilitasi Pembiayaan',
};
const ASAL = {
  umkm_baru: 'tanggal bergabung UMKM', umkm_aktif: 'kegiatan pertama (pelatihan, pendampingan, pemasaran, atau pembiayaan)',
  pelatihan: 'pelatihan pertama', pendampingan: 'pendampingan pertama (bulan selesai)', pemasaran: 'fasilitasi pemasaran pertama',
  pembiayaan: 'pembiayaan pertama', mandiri_ydba: 'tanggal approved Mandiri YDBA', mandiri_pama: 'tanggal approved Mandiri PAMA',
  naik_kelas_ydba: 'tanggal approved naik kelas YDBA', naik_kelas_pama: 'tanggal approved naik kelas PAMA',
};
const KELAS = ['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'];
const TAHUN_INI = new Date().getFullYear();

// Bulan terakhir yang sudah berjalan (indeks 0..11) untuk tahun KPI; -1 bila tahun belum mulai.
const bulanBerjalan = (tahun) => (tahun < TAHUN_INI ? 11 : tahun > TAHUN_INI ? -1 : new Date().getMonth());
const ANGKA_KUNCI = ['umkm_aktif', 'umkm_baru', 'pelatihan', 'pendampingan', 'naik_kelas_ydba', 'mandiri_ydba'];
const LABEL_KUNCI = {
  umkm_aktif: 'UMKM aktif', umkm_baru: 'UMKM baru', pelatihan: 'Ikut pelatihan', pendampingan: 'Didampingi',
  naik_kelas_ydba: 'Naik kelas (YDBA)', mandiri_ydba: 'Mandiri (YDBA)',
};

function hitungBaris(ind, rincian, manual) {
  const bulan = Array(12).fill(0);
  if (RATA_RATA.has(ind.kode)) {
    manual.filter((m) => m.kode === ind.kode).forEach((m) => { bulan[m.bulan - 1] = Number(m.nilai); });
    const isi = bulan.filter((v) => v > 0);
    const total = isi.length ? isi.reduce((s, v) => s + v, 0) / isi.length : 0;
    return { bulan, total, tanpaBulan: 0 };
  }
  let tanpaBulan = 0;
  rincian.filter((r) => r.kode === ind.kode).forEach((r) => {
    if (r.bulan) bulan[r.bulan - 1] += 1; else tanpaBulan += 1;
  });
  return { bulan, total: bulan.reduce((s, v) => s + v, 0) + tanpaBulan, tanpaBulan };
}

function TabelKpi({ judul, sub, baris, detail, adminMode, onManual, onPilih, pilihan, simpanManual }) {
  const [ubah, setUbah] = useState(false);
  const adaManual = baris.some((b) => RATA_RATA.has(b.kode));
  const skorTotal = baris.reduce((s, b) => s + b.skor, 0);
  const bobotTotal = baris.reduce((s, b) => s + Number(b.bobot || 0), 0);
  const sel = (b, i, v) => {
    if (RATA_RATA.has(b.kode)) {
      if (adminMode && ubah) {
        return (
          <input aria-label={`${b.nama} ${BULAN_PANJANG[i]}`} className="kpi-input" inputMode="decimal"
            defaultValue={v ? String(v).replace('.', ',') : ''} placeholder="0"
            onBlur={(e) => onManual(b.kode, i + 1, e.target.value, e.target)} disabled={simpanManual} />
        );
      }
      return v ? nilaiTeks(v, '%') : <span className="kpi-nol">0</span>;
    }
    if (!v) return <span className="kpi-nol">0</span>;
    if (!onPilih) return v;
    const on = pilihan && pilihan.kode === b.kode && pilihan.bulan === i + 1;
    return (
      <button type="button" className={`kpi-angka ${on ? 'on' : ''}`} onClick={() => onPilih(b.kode, i + 1)}
        aria-label={`${v} UMKM ${b.nama} bulan ${BULAN_PANJANG[i]}, lihat nama`}>{v}</button>
    );
  };
  const totalSel = (b) => {
    if (RATA_RATA.has(b.kode)) return nilaiTeks(b.total, '%');
    if (!onPilih) return angka(b.total);
    const on = pilihan && pilihan.kode === b.kode && pilihan.bulan == null;
    return (
      <button type="button" className={`kpi-angka total ${on ? 'on' : ''}`} onClick={() => onPilih(b.kode, null)}
        aria-label={`${b.total} UMKM ${b.nama} sepanjang tahun, lihat nama`}>{angka(b.total)}</button>
    );
  };
  return (
    <section className="panel kpi-panel" aria-labelledby={`kpi-${judul}`}>
      <div className="panel-head">
        <div>
          <h2 id={`kpi-${judul}`}>Rincian bulanan KPI {judul}</h2>
          <p className="panel-sub">{sub}{onPilih && <span className="no-print"> Klik angka untuk melihat UMKM yang terhitung.</span>}</p>
        </div>
<div className="kpi-proy-aksi">
                  <div className="kpi-skor" aria-label={`Total achievement ${pct(skorTotal)}`}>
          <span>Total achievement</span>
          <strong className={skorTotal >= 1 ? 'ok' : skorTotal >= 0.8 ? 'warn' : 'bad'}>{pct(skorTotal)}</strong>
        </div>
          {adminMode && adaManual && (
            <button type="button" className={`${ubah ? 'btn-primary' : 'btn-secondary'} btn-sm no-print`} onClick={() => setUbah((u) => !u)} aria-pressed={ubah}>
              {ubah ? <><Icon name="centang" size={16} /> Selesai</> : <><Icon name="pensil" size={16} /> Ubah nilai manual</>}
            </button>
          )}
        </div>
      </div>
      {ubah && <p className="kpi-catatan no-print">Isi QCD / transaksi online per bulan (0–100), lalu pindah kolom; tersimpan otomatis.</p>}
      <div className="tbl-wrap">
        <table className="tbl dense kpi-tbl">
          <thead>
            <tr>
              <th scope="col" className="c-no">No</th><th scope="col" className="c-nama">Indikator</th><th scope="col" className="num c-bobot">Bobot</th>
              <th scope="col" className="num c-target">Target</th>
              {BULAN.map((m) => <th key={m} scope="col" className="num">{m}</th>)}
              <th scope="col" className="num c-total">Total</th><th scope="col" className="num c-kpi">KPI</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.kode}>
                <td>{b.nomor}</td>
                <th scope="row" className="kpi-nama">{b.nama}{RATA_RATA.has(b.kode) && <span className="kpi-tag">input manual</span>}</th>
                <td className="num">{bobotTeks(b.bobot)}</td>
                <td className="num">{nilaiTeks(b.target, b.satuan)} <span className="kpi-satuan">{b.satuan}</span></td>
                {b.bulan.map((v, i) => <td key={i} className="num">{sel(b, i, v)}</td>)}
                <td className="num kpi-total">{totalSel(b)}</td>
                <td className="num"><span className={`kpi-pct ${b.capai >= 1 ? 'ok' : b.capai >= 0.8 ? 'warn' : 'bad'}`}>{pct(b.skor)}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Total bobot {bobotTeks(bobotTotal)}</td>
              <td colSpan={15} className="num">Total achievement</td>
              <td className="num">{pct(skorTotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {detail && detail.length > 0 && (
        <>
          <div className="kpi-blok">
          <h3 className="kpi-subjudul">Detail UMKM Aktif</h3>
          <div className="tbl-wrap">
            <table className="tbl dense kpi-tbl">
              <thead>
                <tr>
                  <th scope="col" className="c-no">No</th><th scope="col" className="c-nama">Indikator</th><th scope="col" className="num c-target">Target</th>
                  {BULAN.map((m) => <th key={m} scope="col" className="num">{m}</th>)}
                  <th scope="col" className="num c-total">Total</th><th scope="col" className="num c-kpi">% Ach</th>
                </tr>
              </thead>
              <tbody>
                {detail.map((b) => (
                  <tr key={b.kode}>
                    <td>{b.nomor}</td>
                    <th scope="row" className="kpi-nama">{b.nama}</th>
                    <td className="num">{angka(b.target)} <span className="kpi-satuan">{b.satuan}</span></td>
                    {b.bulan.map((v, i) => <td key={i} className="num">{sel(b, i, v)}</td>)}
                    <td className="num kpi-total">{totalSel(b)}</td>
                    <td className="num"><span className={`kpi-pct ${b.capai >= 1 ? 'ok' : b.capai >= 0.8 ? 'warn' : 'bad'}`}>{pct(b.capai)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </section>
  );
}

// Nilai sampai bulan ke-m (indeks 0..11): jumlah untuk indikator hitungan, rata-rata bulan > 0 untuk QCD & transaksi online.
function nilaiSampai(kode, arr, m) {
  const s = arr.slice(0, m + 1);
  if (RATA_RATA.has(kode)) {
    const isi = s.filter((v) => v > 0);
    return isi.length ? isi.reduce((a, v) => a + v, 0) / isi.length : 0;
  }
  return s.reduce((a, v) => a + v, 0);
}
const skorKumulatif = (ind, arr, m) => Math.min(nilaiSampai(ind.kode, arr, m) / Number(ind.target), BATAS) * Number(ind.bobot || 0);

// Rencana (proyeksi) per baris + progress kumulatif proyeksi vs realisasi. Dipakai ringkasan & panel proyeksi.
function hitungProyeksi(baris, detail, proyeksi, tahun) {
  const bulanTerakhir = bulanBerjalan(tahun);
  const rencana = (ind) => {
    const arr = Array(12).fill(0);
    proyeksi.filter((p) => p.id_indikator === ind.id).forEach((p) => { arr[p.bulan - 1] = Number(p.nilai); });
    return arr;
  };
  const isi = (arr) => arr.some((v) => v > 0);
  const kini = (b, arr) => (isi(arr) && bulanTerakhir >= 0 ? nilaiSampai(b.kode, arr, bulanTerakhir) / Number(b.target) : null);
  const rows = baris.map((b) => {
    const arr = rencana(b);
    const total = nilaiSampai(b.kode, arr, 11);
    return { ...b, rencana: arr, totalRencana: total, rencanaKini: kini(b, arr), skorRencana: Math.min(total / Number(b.target), BATAS) * Number(b.bobot || 0) };
  });
  const rowsDetail = (detail || []).map((b) => {
    const arr = rencana(b);
    const total = nilaiSampai(b.kode, arr, 11);
    return { ...b, rencana: arr, totalRencana: total, rencanaKini: kini(b, arr), capaiRencana: total / Number(b.target) };
  });
  const kosong = rows.every((r) => r.totalRencana === 0) && rowsDetail.every((r) => r.totalRencana === 0);
  const proyKum = BULAN.map((_, m) => rows.reduce((a, r) => a + skorKumulatif(r, r.rencana, m), 0));
  const realKum = BULAN.map((_, m) => (m <= bulanTerakhir ? rows.reduce((a, r) => a + skorKumulatif(r, r.bulan, m), 0) : null));
  const totalRencana = rows.reduce((a, r) => a + r.skorRencana, 0);
  return { rows, rowsDetail, kosong, bulanTerakhir, proyKum, realKum, totalRencana, rencanaKini: kosong || bulanTerakhir < 0 ? null : proyKum[bulanTerakhir] };
}

function ProyeksiKpi({ judul, tahun, baris, detail, proyeksi, adminMode, onSimpan }) {
  const [ubah, setUbah] = useState(false);
  const { rows, rowsDetail, kosong, proyKum, realKum, totalRencana } = hitungProyeksi(baris, detail, proyeksi, tahun);
  const persen = (v) => `${Math.round(v * 100)}%`;

  const sel = (r, i) => {
    const v = r.rencana[i];
    if (ubah) {
      return (
        <input key={`${r.id}-${i}-${v}`} className="kpi-input" inputMode="decimal" aria-label={`Proyeksi ${r.nama} ${BULAN_PANJANG[i]}`}
          defaultValue={v ? String(v).replace('.', ',') : ''} placeholder="–"
          onBlur={(e) => onSimpan(r, i + 1, e.target.value, e.target)} />
      );
    }
    return v ? nilaiTeks(v, r.satuan) : <span className="kpi-nol">–</span>;
  };

  return (
    <section className="panel kpi-panel" aria-labelledby={`proy-${judul}`}>
      <div className="panel-head">
        <div>
          <h2 id={`proy-${judul}`}>Proyeksi progress KPI {judul}</h2>
          <p className="panel-sub">Rencana capaian per bulan (input LPB), dibandingkan dengan realisasi kumulatif.</p>
        </div>
        <div className="kpi-proy-aksi">
          <div className="kpi-skor" aria-label={`Proyeksi akhir tahun ${pct(totalRencana)}`}>
            <span>Proyeksi akhir tahun</span>
            <strong className="plan">{pct(totalRencana)}</strong>
          </div>
          {adminMode && (
            <button type="button" className={`${ubah ? 'btn-primary' : 'btn-secondary'} btn-sm no-print`} onClick={() => setUbah((u) => !u)} aria-pressed={ubah}>
              {ubah ? <><Icon name="centang" size={16} /> Selesai</> : <><Icon name="pensil" size={16} /> Ubah proyeksi</>}
            </button>
          )}
        </div>
      </div>
      {ubah && <p className="kpi-catatan no-print">Ketik angka lalu pindah kolom; tersimpan otomatis. Kosongkan untuk menghapus.</p>}
      {kosong && !ubah ? (
        <div className="empty-state">Proyeksi {judul} {tahun} belum diisi.{adminMode ? ' Pilih "Ubah proyeksi" untuk mengisinya.' : ''}</div>
      ) : (
        <>
          <div className="tbl-wrap">
            <table className="tbl dense kpi-tbl">
              <thead>
                <tr>
                  <th scope="col" className="c-no">No</th><th scope="col" className="c-nama">Indikator</th><th scope="col" className="num c-bobot">Bobot</th>
                  <th scope="col" className="num c-target">Target</th>
                  {BULAN.map((m) => <th key={m} scope="col" className="num">{m}</th>)}
                  <th scope="col" className="num c-total">Total</th><th scope="col" className="num c-kpi">KPI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.nomor}</td>
                    <th scope="row" className="kpi-nama">{r.nama}</th>
                    <td className="num">{bobotTeks(r.bobot)}</td>
                    <td className="num">{nilaiTeks(r.target, r.satuan)} <span className="kpi-satuan">{r.satuan}</span></td>
                    {BULAN.map((_, i) => <td key={i} className="num">{sel(r, i)}</td>)}
                    <td className="num kpi-total">{nilaiTeks(r.totalRencana, r.satuan)}</td>
                    <td className="num"><span className="kpi-pct plan">{pct(r.skorRencana)}</span></td>
                  </tr>
                ))}
                {rowsDetail.length > 0 && (
                  <tr className="kpi-sub-row"><th scope="rowgroup" colSpan={18}>Detail UMKM Aktif</th></tr>
                )}
                {rowsDetail.map((r) => (
                  <tr key={r.id}>
                    <td>{r.nomor}</td>
                    <th scope="row" className="kpi-nama">{r.nama}</th>
                    <td className="num"><span className="kpi-nol">–</span></td>
                    <td className="num">{angka(r.target)} <span className="kpi-satuan">{r.satuan}</span></td>
                    {BULAN.map((_, i) => <td key={i} className="num">{sel(r, i)}</td>)}
                    <td className="num kpi-total">{angka(r.totalRencana)}</td>
                    <td className="num"><span className="kpi-pct plan">{pct(r.capaiRencana)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="kpi-blok">
          <h3 className="kpi-subjudul">Progress kumulatif: proyeksi vs realisasi</h3>
          <div className="kpi-chart">
            <Legend items={[{ label: 'Proyeksi (rencana)', color: 'var(--plan)' }, { label: 'Realisasi', color: 'var(--accent)' }]} />
            <LineChart height={240} max={1.25} unitLabel="Progress KPI" format={persen} formatTooltip={(v) => pct(v)}
              series={[
                { name: 'Proyeksi', values: proyKum, color: 'var(--plan)' },
                { name: 'Realisasi', values: realKum, color: 'var(--accent)', area: true },
              ]} />
          </div>
          <div className="tbl-wrap">
            <table className="tbl dense kpi-tbl kpi-banding">
              <thead>
                <tr>
                  <th scope="col" className="c-nama">Progress KPI</th>
                  {BULAN.map((m) => <th key={m} scope="col" className="num">{m}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="kpi-nama"><span className="kpi-dot plan" aria-hidden="true" />Proyeksi</th>
                  {proyKum.map((v, i) => <td key={i} className="num">{pct(v)}</td>)}
                </tr>
                <tr>
                  <th scope="row" className="kpi-nama"><span className="kpi-dot real" aria-hidden="true" />Realisasi</th>
                  {realKum.map((v, i) => <td key={i} className="num">{v == null ? <span className="kpi-nol">–</span> : <strong>{pct(v)}</strong>}</td>)}
                </tr>
                <tr>
                  <th scope="row" className="kpi-nama">Selisih</th>
                  {realKum.map((v, i) => {
                    if (v == null) return <td key={i} className="num"><span className="kpi-nol">–</span></td>;
                    const d = v - proyKum[i];
                    return <td key={i} className="num"><span className={`kpi-pct ${d >= 0 ? 'ok' : 'bad'}`}>{d >= 0 ? '+' : '−'}{pct(Math.abs(d))}</span></td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </section>
  );
}

export default function KpiPage() {
  const { isAdmin } = useRole();
  const [tahun, setTahun] = useState(TAHUN_INI);
  const [tahunList, setTahunList] = useState([TAHUN_INI]);
  const [indikator, setIndikator] = useState([]);
  const [rincian, setRincian] = useState([]);
  const [manual, setManual] = useState([]);
  const [proyeksi, setProyeksi] = useState([]);
  const [kenaikan, setKenaikan] = useState([]);
  const [umkm, setUmkm] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState('');
  const [pesan, setPesan] = useState('');
  const [pilihan, setPilihan] = useState(null);
  const [aturTarget, setAturTarget] = useState(false);
  const [draft, setDraft] = useState({});
  const [sibuk, setSibuk] = useState(false);
  const [form, setForm] = useState({ id_umkm: '', jenis_penilai: 'YDBA', jenis: 'Naik Kelas', kelas_baru: 'Madya', tanggal: '' });
  const [cari, setCari] = useState('');
  const [formErr, setFormErr] = useState('');
  const [semuaKenaikan, setSemuaKenaikan] = useState(false);
  const [presentasi, setPresentasi] = useState(false);
  const [diperbarui, setDiperbarui] = useState(null);

  const muat = useCallback(async (t) => {
    setMemuat(true);
    setError('');
    const [ind, rin, man, ken, th] = await Promise.all([
      supabase.from('kpi_indikator').select('*').eq('tahun', t).order('laporan').order('grup').order('urutan'),
      supabase.rpc('kpi_rincian', { p_tahun: t }),
      supabase.from('kpi_nilai_manual').select('kode, bulan, nilai').eq('tahun', t),
      supabase.from('kelas_kenaikan').select('id, id_umkm, jenis_penilai, jenis, kelas_baru, tanggal')
        .gte('tanggal', `${t}-01-01`).lte('tanggal', `${t}-12-31`).order('tanggal', { ascending: false }),
      supabase.from('kpi_indikator').select('tahun'),
    ]);
    const gagal = ind.error || rin.error || man.error || ken.error;
    if (gagal) { setError('Data KPI tidak bisa dimuat. Coba muat ulang halaman.'); setMemuat(false); return; }
    const ids = (ind.data || []).map((i) => i.id);
    const proy = ids.length ? await supabase.from('kpi_proyeksi').select('id_indikator, bulan, nilai').in('id_indikator', ids) : { data: [] };
    if (proy.error) { setError('Data KPI tidak bisa dimuat. Coba muat ulang halaman.'); setMemuat(false); return; }
    setProyeksi(proy.data || []);
    setIndikator(ind.data || []);
    setRincian(rin.data || []);
    setManual(man.data || []);
    setKenaikan(ken.data || []);
    const ada = [...new Set((th.data || []).map((x) => x.tahun))];
    setTahunList([...new Set([...ada, TAHUN_INI])].sort((a, b) => a - b));
    setDiperbarui(new Date());
    setMemuat(false);
  }, []);

  useEffect(() => { muat(tahun); setPilihan(null); setAturTarget(false); }, [tahun, muat]);

  useEffect(() => {
    supabase.from('master_umkm').select('id_umkm, nama_umkm, bidang_usaha, wilayah').order('nama_umkm')
      .then(({ data }) => setUmkm(data || []));
  }, []);

  const namaUmkm = useMemo(() => Object.fromEntries(umkm.map((u) => [u.id_umkm, u])), [umkm]);

  const laporan = useMemo(() => {
    const bangun = (lap, grup) => indikator.filter((i) => i.laporan === lap && i.grup === grup).map((i) => {
      const h = hitungBaris(i, rincian, manual);
      const capai = h.total / Number(i.target);
      return { ...i, ...h, capai, skor: Math.min(capai, BATAS) * Number(i.bobot || 0) };
    });
    return {
      ydba: bangun('YDBA', 'utama'), ydbaDetail: bangun('YDBA', 'detail'), pama: bangun('PAMA', 'utama'),
    };
  }, [indikator, rincian, manual]);

  const daftarPilihan = useMemo(() => {
    if (!pilihan) return [];
    return rincian.filter((r) => r.kode === pilihan.kode && (pilihan.bulan == null || r.bulan === pilihan.bulan))
      .map((r) => ({ ...r, ...(namaUmkm[r.id_umkm] || { nama_umkm: r.id_umkm }) }))
      .sort((a, b) => (a.bulan || 13) - (b.bulan || 13) || String(a.nama_umkm).localeCompare(String(b.nama_umkm)));
  }, [pilihan, rincian, namaUmkm]);

  function pilih(kode, bulan) {
    setPilihan((p) => (p && p.kode === kode && p.bulan === bulan ? null : { kode, bulan }));
    setTimeout(() => document.getElementById('kpi-rincian')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }

  async function simpanManual(kode, bulan, teks, el) {
    const bersih = String(teks).trim().replace(',', '.');
    const lama = manual.find((m) => m.kode === kode && m.bulan === bulan);
    if (bersih === '' || Number(bersih) === 0) {
      if (!lama) return;
      const { error: e } = await supabase.from('kpi_nilai_manual').delete().match({ tahun, kode, bulan });
      if (e) { setPesan('Nilai gagal dihapus. Coba lagi.'); return; }
      setManual((m) => m.filter((x) => !(x.kode === kode && x.bulan === bulan)));
      setPesan(`${NAMA_KODE[kode]} ${BULAN_PANJANG[bulan - 1]} dikosongkan.`);
      return;
    }
    const n = Number(bersih);
    if (!isFinite(n) || n < 0 || n > 100) {
      setPesan(`Isi ${NAMA_KODE[kode]} ${BULAN_PANJANG[bulan - 1]} dengan angka 0 sampai 100.`);
      if (el) el.value = lama ? String(lama.nilai).replace('.', ',') : '';
      el?.focus();
      return;
    }
    if (lama && Number(lama.nilai) === n) return;
    const { error: e } = await supabase.from('kpi_nilai_manual').upsert({ tahun, kode, bulan, nilai: n, diubah: new Date().toISOString() });
    if (e) { setPesan('Nilai gagal disimpan. Coba lagi.'); return; }
    setManual((m) => [...m.filter((x) => !(x.kode === kode && x.bulan === bulan)), { kode, bulan, nilai: n }]);
    setPesan(`${NAMA_KODE[kode]} ${BULAN_PANJANG[bulan - 1]} tersimpan: ${nilaiTeks(n, '%')}.`);
  }

  async function simpanProyeksi(ind, bulan, teks, el) {
    const bersih = String(teks).trim().replace(',', '.');
    const lama = proyeksi.find((p) => p.id_indikator === ind.id && p.bulan === bulan);
    const label = `Proyeksi ${ind.nama} ${BULAN_PANJANG[bulan - 1]}`;
    if (bersih === '' || Number(bersih) === 0) {
      if (!lama) return;
      const { error: e } = await supabase.from('kpi_proyeksi').delete().match({ id_indikator: ind.id, bulan });
      if (e) { setPesan(`${label} gagal dihapus. Coba lagi.`); return; }
      setProyeksi((p) => p.filter((x) => !(x.id_indikator === ind.id && x.bulan === bulan)));
      setPesan(`${label} dikosongkan.`);
      return;
    }
    const n = Number(bersih);
    const maks = ind.satuan === '%' ? 100 : 10000;
    if (!isFinite(n) || n < 0 || n > maks) {
      setPesan(`Isi ${label} dengan angka 0 sampai ${angka(maks)}.`);
      if (el) { el.value = lama ? String(lama.nilai).replace('.', ',') : ''; el.focus(); }
      return;
    }
    if (lama && Number(lama.nilai) === n) return;
    const { error: e } = await supabase.from('kpi_proyeksi').upsert({ id_indikator: ind.id, bulan, nilai: n, diubah: new Date().toISOString() });
    if (e) { setPesan(`${label} gagal disimpan. Coba lagi.`); return; }
    setProyeksi((p) => [...p.filter((x) => !(x.id_indikator === ind.id && x.bulan === bulan)), { id_indikator: ind.id, bulan, nilai: n }]);
    setPesan(`${label} tersimpan: ${nilaiTeks(n, ind.satuan)}.`);
  }

  function mulaiAturTarget() {
    setDraft(Object.fromEntries(indikator.map((i) => [i.id, {
      target: String(i.target).replace('.', ','), bobot: i.bobot == null ? '' : String(Number(i.bobot) * 100).replace('.', ','),
    }])));
    setAturTarget(true);
  }

  async function simpanTarget() {
    const ubah = [];
    for (const i of indikator) {
      const d = draft[i.id];
      const target = Number(String(d.target).replace(',', '.'));
      const bobot = i.grup === 'detail' ? null : Number(String(d.bobot).replace(',', '.')) / 100;
      if (!isFinite(target) || target <= 0) { setPesan(`Target ${i.nama} (${i.laporan}) harus lebih dari 0.`); return; }
      if (bobot != null && (!isFinite(bobot) || bobot < 0 || bobot > 1)) { setPesan(`Bobot ${i.nama} (${i.laporan}) harus 0 sampai 100%.`); return; }
      if (target !== Number(i.target) || (bobot != null && Math.abs(bobot - Number(i.bobot)) > 1e-9)) ubah.push({ id: i.id, target, bobot });
    }
    setSibuk(true);
    for (const u of ubah) {
      const { error: e } = await supabase.from('kpi_indikator').update({ target: u.target, ...(u.bobot != null ? { bobot: u.bobot } : {}) }).eq('id', u.id);
      if (e) { setSibuk(false); setPesan('Target gagal disimpan. Coba lagi.'); return; }
    }
    setSibuk(false);
    setAturTarget(false);
    setPesan(ubah.length ? `${ubah.length} target KPI ${tahun} tersimpan.` : 'Tidak ada target yang berubah.');
    muat(tahun);
  }

  async function buatTahun(baru) {
    const asal = Math.max(...tahunList.filter((t) => t < baru));
    if (!isFinite(asal)) return;
    setSibuk(true);
    const { data, error: e } = await supabase.from('kpi_indikator').select('laporan, grup, urutan, nomor, kode, nama, bobot, target, satuan').eq('tahun', asal);
    if (e || !data?.length) { setSibuk(false); setPesan(`KPI ${asal} tidak ditemukan untuk disalin.`); return; }
    const { error: e2 } = await supabase.from('kpi_indikator').insert(data.map((d) => ({ ...d, tahun: baru })));
    setSibuk(false);
    if (e2) { setPesan(`KPI ${baru} gagal dibuat. Coba lagi.`); return; }
    setPesan(`KPI ${baru} dibuat dari target ${asal}. Ubah target dan bobotnya lewat "Atur target".`);
    setTahunList((l) => [...new Set([...l, baru])].sort((a, b) => a - b));
    setTahun(baru);
  }

  const kandidat = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return [];
    return umkm.filter((u) => u.nama_umkm.toLowerCase().includes(q) || u.id_umkm.toLowerCase().includes(q)).slice(0, 8);
  }, [cari, umkm]);

  async function catatKenaikan(e) {
    e.preventDefault();
    setFormErr('');
    if (!form.id_umkm) { setFormErr('Pilih UMKM dulu.'); document.getElementById('kn-cari')?.focus(); return; }
    if (!form.tanggal) { setFormErr('Isi tanggal approved.'); document.getElementById('kn-tanggal')?.focus(); return; }
    if (Number(form.tanggal.slice(0, 4)) !== tahun) { setFormErr(`Tanggal approved harus di tahun ${tahun}. Pindah tahun di atas untuk mencatat tahun lain.`); document.getElementById('kn-tanggal')?.focus(); return; }
    const kelas = form.jenis === 'Mandiri' ? 'Mandiri' : form.kelas_baru;
    setSibuk(true);
    const { error: e2 } = await supabase.from('kelas_kenaikan').insert({ ...form, kelas_baru: kelas });
    setSibuk(false);
    if (e2) {
      setFormErr(e2.code === '23505' ? 'Kenaikan ini sudah tercatat di tanggal yang sama.' : 'Gagal menyimpan. Coba lagi.');
      return;
    }
    const nama = namaUmkm[form.id_umkm]?.nama_umkm || form.id_umkm;
    const dobel = kenaikan.some((k) => k.id_umkm === form.id_umkm && k.jenis === form.jenis && k.jenis_penilai === form.jenis_penilai);
    setPesan(`${nama}: ${form.jenis} ${form.jenis_penilai} (${kelas}) tercatat.${dobel ? ' UMKM ini sudah terhitung tahun ini, jadi KPI tidak bertambah.' : ''}`);
    setForm((f) => ({ ...f, id_umkm: '', tanggal: '' }));
    setCari('');
    muat(tahun);
  }

  async function hapusKenaikan(k) {
    const nama = namaUmkm[k.id_umkm]?.nama_umkm || k.id_umkm;
    if (!window.confirm(`Hapus catatan ${k.jenis} ${k.jenis_penilai} ${nama} (${k.tanggal})? Kelas UMKM tidak ikut berubah.`)) return;
    const { error: e } = await supabase.from('kelas_kenaikan').delete().eq('id', k.id);
    if (e) { setPesan('Catatan gagal dihapus. Coba lagi.'); return; }
    setPesan(`Catatan ${k.jenis} ${nama} dihapus.`);
    muat(tahun);
  }

  const tahunBaru = Math.max(...tahunList) + 1;
  const kosong = !memuat && indikator.length === 0;
  const edit = isAdmin && !presentasi;

  // Ringkasan eksekutif: proyeksi per laporan, angka kunci, periode & waktu data.
  const ringkas = useMemo(() => ({
    ydba: hitungProyeksi(laporan.ydba, laporan.ydbaDetail, proyeksi, tahun),
    pama: hitungProyeksi(laporan.pama, [], proyeksi, tahun),
  }), [laporan, proyeksi, tahun]);
  const angkaKunci = useMemo(() => {
    const semua = [...laporan.ydba, ...laporan.ydbaDetail, ...laporan.pama];
    return ANGKA_KUNCI.map((k) => semua.find((b) => b.kode === k)).filter(Boolean)
      .map((b) => ({ kode: b.kode, label: LABEL_KUNCI[b.kode], total: b.total, target: Number(b.target), satuan: b.satuan }));
  }, [laporan]);
  const bulanAkhir = bulanBerjalan(tahun);
  const bulanKini = bulanAkhir >= 0 ? BULAN_PANJANG[bulanAkhir] : 'Januari';
  const periode = bulanAkhir < 0 ? `Tahun ${tahun} (belum berjalan)` : bulanAkhir === 0 ? `Januari ${tahun}` : `Januari – ${BULAN_PANJANG[bulanAkhir]} ${tahun}`;
  const waktuData = diperbarui ? diperbarui.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const skorYdba = laporan.ydba.reduce((a, b) => a + b.skor, 0);
  const skorPama = laporan.pama.reduce((a, b) => a + b.skor, 0);

  return (
    <div className={`page kpi-page ${presentasi ? 'kpi-presentasi' : ''}`}>
      {/* Tabel KPI lebar: cetak landscape hanya di halaman ini (aturan @page global berlaku ke semua halaman). */}
      <style>{'@media print { @page { size: A4 landscape; margin: 12mm; } }'}</style>
      <header className="kr-cover">
        <div className="kr-cover-brand">
          <img src="/logo-master.png" alt="" width={48} height={48} />
          <div>
            <div className="eyebrow">LPB Pama Bessai Berinta</div>
            <h1>Laporan Capaian KPI {tahun}</h1>
            <p className="kr-cover-meta">
              <span><Icon name="target" size={14} /> Periode {periode}</span>
              {waktuData && <span><Icon name="ulang" size={14} /> Data per {waktuData}</span>}
              <span>Pelapor: YDBA &amp; PT Pamapersada Nusantara</span>
            </p>
          </div>
        </div>
        <div className="page-actions no-print">
          <Segmented label="Pilih tahun KPI" value={tahun} onChange={setTahun} options={tahunList.map((t) => ({ value: t, label: String(t) }))} />
          <button type="button" className={`${presentasi ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setPresentasi((v) => !v)} aria-pressed={presentasi}>
            <Icon name="mata" size={16} /> {presentasi ? 'Keluar mode presentasi' : 'Mode presentasi'}
          </button>
          <button className="btn-secondary btn-sm" onClick={() => window.print()}><Icon name="cetak" size={16} /> Unduh PDF</button>
        </div>
      </header>
      {edit && (
        <div className="kr-toolbar no-print">
          <span className="kr-muted">Alat fasilitator</span>
          {!aturTarget && !kosong && <button className="btn-ghost btn-sm" onClick={mulaiAturTarget}><Icon name="pensil" size={16} /> Atur target</button>}
          <button className="btn-ghost btn-sm" onClick={() => buatTahun(tahunBaru)} disabled={sibuk}><Icon name="tambah" size={16} /> Buat KPI {tahunBaru}</button>
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">{pesan}</p>
      {pesan && !presentasi && <div className="kpi-pesan no-print" role="presentation"><Icon name="info" size={16} /> {pesan}<button type="button" className="btn-ghost btn-sm" onClick={() => setPesan('')} aria-label="Tutup pesan"><Icon name="silang" size={14} /></button></div>}

      {error && <div className="empty-state">{error}</div>}
      {memuat && !error && <><div className="panel skeleton" style={{ height: 320 }} /><div className="panel skeleton" style={{ height: 380 }} /></>}

      {kosong && (
        <div className="panel empty-state">
          Target KPI {tahun} belum dibuat.
          {isAdmin && tahunList.some((t) => t < tahun) && (
            <div style={{ marginTop: 14 }}><button className="btn-primary" onClick={() => buatTahun(tahun)} disabled={sibuk}>Salin target dari KPI {Math.max(...tahunList.filter((t) => t < tahun))}</button></div>
          )}
        </div>
      )}

      {!memuat && !error && !kosong && aturTarget && edit && (
        <section className="panel" aria-labelledby="atur-target">
          <div className="panel-head">
            <div><h2 id="atur-target">Atur target KPI {tahun}</h2><p className="panel-sub">Bobot dalam persen. Total bobot tiap laporan sebaiknya 100%.</p></div>
          </div>
          {['YDBA', 'PAMA'].map((lap) => {
            const rows = indikator.filter((i) => i.laporan === lap);
            const totalBobot = rows.filter((i) => i.grup === 'utama').reduce((s, i) => s + Number(String(draft[i.id]?.bobot || 0).replace(',', '.')), 0);
            return (
              <div key={lap} className="tbl-wrap" style={{ marginBottom: 12 }}>
                <table className="tbl dense">
                  <thead><tr><th scope="col">{lap}</th><th scope="col">Indikator</th><th scope="col" className="num">Bobot (%)</th><th scope="col" className="num c-target">Target</th></tr></thead>
                  <tbody>
                    {rows.map((i) => (
                      <tr key={i.id}>
                        <td>{i.nomor}</td>
                        <th scope="row" className="kpi-nama">{i.nama}</th>
                        <td className="num">{i.grup === 'detail' ? '–' : (
                          <input className="kpi-input lebar" inputMode="decimal" aria-label={`Bobot ${i.nama} ${lap}`} value={draft[i.id]?.bobot ?? ''}
                            onChange={(e) => setDraft((d) => ({ ...d, [i.id]: { ...d[i.id], bobot: e.target.value } }))} />)}</td>
                        <td className="num"><input className="kpi-input lebar" inputMode="decimal" aria-label={`Target ${i.nama} ${lap}`} value={draft[i.id]?.target ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [i.id]: { ...d[i.id], target: e.target.value } }))} /> {i.satuan}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td colSpan={2}>Total bobot</td><td className="num">{totalBobot.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td><td /></tr></tfoot>
                </table>
              </div>
            );
          })}
          <div className="page-actions">
            <button className="btn-primary" onClick={simpanTarget} disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Simpan target'}</button>
            <button className="btn-secondary" onClick={() => setAturTarget(false)} disabled={sibuk}>Batal</button>
          </div>
        </section>
      )}

      {!memuat && !error && !kosong && (
        <>
          <section className="kr-summary" aria-labelledby="kr-ringkasan">
            <h2 id="kr-ringkasan" className="kr-section-title">Ringkasan eksekutif</h2>
            <div className="kr-cards muncul">
              <Scorecard id="sc-ydba" judul="YDBA" sumber="Yayasan Dharma Bhakti Astra · KPI Report YDBA" skor={skorYdba} baris={laporan.ydba}
                rencanaKini={ringkas.ydba.rencanaKini} rencanaAkhir={ringkas.ydba.kosong ? null : ringkas.ydba.totalRencana} bulanKini={bulanKini} href="#lap-ydba" />
              <Scorecard id="sc-pama" judul="PAMA" sumber="PT Pamapersada Nusantara · Laporan Pencapaian KPI" skor={skorPama} baris={laporan.pama}
                rencanaKini={ringkas.pama.rencanaKini} rencanaAkhir={ringkas.pama.kosong ? null : ringkas.pama.totalRencana} bulanKini={bulanKini} href="#lap-pama" />
            </div>
            <KeyFigures items={angkaKunci} />
          </section>

          <section id="lap-ydba" className="panel kpi-panel kr-lap" aria-labelledby="ib-ydba">
            <div className="panel-head">
              <div>
                <h2 id="ib-ydba">Skor KPI per indikator · YDBA</h2>
                <p className="panel-sub">Realisasi {periode}. Tiap indikator menyumbang skor sesuai bobotnya; batang yang lebih panjang berarti bobot lebih besar.</p>
              </div>
            </div>
            <KomposisiBar rows={ringkas.ydba.rows} total={skorYdba} />
            <KontribusiBars rows={ringkas.ydba.rows} bulanKini={bulanKini} />
            {ringkas.ydba.rowsDetail.length > 0 && (
              <div className="kpi-blok">
                <h3 className="kpi-subjudul">Rincian UMKM Aktif (tidak berbobot, tidak masuk total)</h3>
                <IndikatorBars rows={ringkas.ydba.rowsDetail} bulanKini={bulanKini} tampilBobot={false} />
              </div>
            )}
          </section>
          <TabelKpi judul="YDBA" sub="Sumber: KPI Report YDBA."
            baris={laporan.ydba} detail={laporan.ydbaDetail} adminMode={edit} onManual={simpanManual} onPilih={presentasi ? null : pilih} pilihan={pilihan} />
          <ProyeksiKpi judul="YDBA" tahun={tahun} baris={laporan.ydba} detail={laporan.ydbaDetail} proyeksi={proyeksi} adminMode={edit} onSimpan={simpanProyeksi} />

          <section id="lap-pama" className="panel kpi-panel kr-lap kr-break" aria-labelledby="ib-pama">
            <div className="panel-head">
              <div>
                <h2 id="ib-pama">Skor KPI per indikator · PAMA</h2>
                <p className="panel-sub">Realisasi {periode}. Tiap indikator menyumbang skor sesuai bobotnya; batang yang lebih panjang berarti bobot lebih besar.</p>
              </div>
            </div>
            <KomposisiBar rows={ringkas.pama.rows} total={skorPama} />
            <KontribusiBars rows={ringkas.pama.rows} bulanKini={bulanKini} />
          </section>
          <TabelKpi judul="PAMA" sub="Sumber: Laporan Pencapaian KPI PAMA."
            baris={laporan.pama} adminMode={edit} onManual={simpanManual} onPilih={presentasi ? null : pilih} pilihan={pilihan} />
          <ProyeksiKpi judul="PAMA" tahun={tahun} baris={laporan.pama} proyeksi={proyeksi} adminMode={edit} onSimpan={simpanProyeksi} />

          {pilihan && !presentasi && (
            <section id="kpi-rincian" className="panel kpi-ops" aria-labelledby="kpi-rincian-judul">
              <div className="panel-head">
                <div>
                  <h2 id="kpi-rincian-judul">{NAMA_KODE[pilihan.kode]} · {pilihan.bulan ? BULAN_PANJANG[pilihan.bulan - 1] : `Sepanjang ${tahun}`}</h2>
                  <p className="panel-sub">{angka(daftarPilihan.length)} UMKM, dihitung dari {ASAL[pilihan.kode]}.</p>
                </div>
                <button className="btn-ghost btn-sm no-print" onClick={() => setPilihan(null)}><Icon name="silang" size={14} /> Tutup</button>
              </div>
              <div className="tbl-wrap">
                <table className="tbl dense">
                  <thead><tr><th scope="col">ID</th><th scope="col">UMKM</th><th scope="col">Bidang</th><th scope="col">Wilayah</th><th scope="col">Bulan</th></tr></thead>
                  <tbody>
                    {daftarPilihan.map((r) => (
                      <tr key={r.id_umkm}>
                        <td><a className="id-mono" href={`/admin/umkm/${r.id_umkm}`}>{r.id_umkm}</a></td>
                        <td>{r.nama_umkm}</td><td>{r.bidang_usaha || '–'}</td><td>{r.wilayah || '–'}</td>
                        <td>{r.bulan ? BULAN_PANJANG[r.bulan - 1] : 'Tanpa tanggal'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="panel kpi-ops" aria-labelledby="kn-judul">
            <div className="panel-head">
              <div>
                <h2 id="kn-judul">Naik Kelas &amp; Mandiri {tahun}</h2>
                <p className="panel-sub">Approval yang dicatat di sini langsung masuk KPI dan mengubah kelas UMKM tahun itu. UMKM yang sudah terhitung tidak dihitung dua kali.</p>
              </div>
            </div>
            {edit && (
              <form className="kn-form no-print" onSubmit={catatKenaikan} noValidate>
                <div className="field kn-umkm">
                  <label htmlFor="kn-cari">UMKM</label>
                  {form.id_umkm ? (
                    <div className="kn-terpilih">
                      <span><span className="id-mono">{form.id_umkm}</span> {namaUmkm[form.id_umkm]?.nama_umkm}</span>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => { setForm((f) => ({ ...f, id_umkm: '' })); setTimeout(() => document.getElementById('kn-cari')?.focus(), 0); }}>Ganti</button>
                    </div>
                  ) : (
                    <>
                      <input id="kn-cari" type="search" autoComplete="off" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Ketik nama atau ID UMKM" aria-describedby={formErr ? 'kn-err' : undefined} />
                      {kandidat.length > 0 && (
                        <ul className="kn-saran" aria-label="Pilihan UMKM">
                          {kandidat.map((u) => (
                            <li key={u.id_umkm}><button type="button" onClick={() => { setForm((f) => ({ ...f, id_umkm: u.id_umkm })); setCari(''); }}>
                              <span className="id-mono">{u.id_umkm}</span> {u.nama_umkm} <span className="kpi-satuan">{u.wilayah || ''}</span>
                            </button></li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="kn-penilai">Penilai</label>
                  <select id="kn-penilai" value={form.jenis_penilai} onChange={(e) => setForm((f) => ({ ...f, jenis_penilai: e.target.value }))}>
                    <option>YDBA</option><option>PAMA</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="kn-jenis">Jenis</label>
                  <select id="kn-jenis" value={form.jenis} onChange={(e) => setForm((f) => ({ ...f, jenis: e.target.value }))}>
                    <option>Naik Kelas</option><option>Mandiri</option>
                  </select>
                </div>
                {form.jenis === 'Naik Kelas' && (
                  <div className="field">
                    <label htmlFor="kn-kelas">Naik ke kelas</label>
                    <select id="kn-kelas" value={form.kelas_baru} onChange={(e) => setForm((f) => ({ ...f, kelas_baru: e.target.value }))}>
                      {KELAS.filter((k) => k !== 'Mandiri' && k !== 'Pemula').map((k) => <option key={k}>{k}</option>)}
                    </select>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="kn-tanggal">Tanggal approved</label>
                  <input id="kn-tanggal" type="date" min={`${tahun}-01-01`} max={`${tahun}-12-31`} value={form.tanggal} onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))} />
                </div>
                <div className="kn-aksi">
                  <button className="btn-primary" type="submit" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Catat'}</button>
                </div>
                {formErr && <p id="kn-err" className="kn-err" role="alert">{formErr}</p>}
              </form>
            )}
            {kenaikan.length === 0 ? <div className="empty-state">Belum ada approval naik kelas atau mandiri di {tahun}.</div> : (
              <div className="tbl-wrap">
                <table className="tbl dense">
                  <thead><tr><th scope="col">Tanggal</th><th scope="col">UMKM</th><th scope="col">Penilai</th><th scope="col">Jenis</th><th scope="col">Kelas</th>{isAdmin && <th scope="col"><span className="sr-only">Aksi</span></th>}</tr></thead>
                  <tbody>
                    {(semuaKenaikan ? kenaikan : kenaikan.slice(0, 10)).map((k) => (
                      <tr key={k.id}>
                        <td>{new Date(k.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td><a href={`/admin/umkm/${k.id_umkm}`}>{namaUmkm[k.id_umkm]?.nama_umkm || k.id_umkm}</a></td>
                        <td>{k.jenis_penilai}</td><td>{k.jenis}</td><td>{k.kelas_baru}</td>
                        {isAdmin && <td className="num"><button className="btn-ghost btn-sm" onClick={() => hapusKenaikan(k)} aria-label={`Hapus catatan ${k.jenis} ${namaUmkm[k.id_umkm]?.nama_umkm || k.id_umkm}`}><Icon name="hapus" size={15} /></button></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {kenaikan.length > 10 && (
              <div className="no-print" style={{ marginTop: 12 }}>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setSemuaKenaikan((v) => !v)} aria-expanded={semuaKenaikan}>
                  {semuaKenaikan ? 'Tampilkan 10 terbaru' : `Tampilkan semua (${kenaikan.length})`}
                </button>
              </div>
            )}
          </section>

          <details className="panel kpi-cara kpi-ops">
            <summary>Cara menghitung</summary>
            <ul>
              <li><strong>Pelatihan, Pendampingan, Pemasaran, Pembiayaan:</strong> UMKM masuk di bulan kegiatan pertamanya tahun ini (bulan tanggal selesai bila diisi). Ikut lagi di bulan lain tidak menambah angka.</li>
              <li><strong>UMKM Aktif:</strong> UMKM yang ikut minimal satu dari empat kegiatan di atas, dihitung di bulan paling awal.</li>
              <li><strong>UMKM Baru:</strong> UMKM dengan tahun bergabung {tahun}, di bulan tanggal bergabungnya.</li>
              <li><strong>Naik Kelas &amp; Mandiri:</strong> dari catatan approval di atas, sekali per UMKM per penilai.</li>
              <li><strong>QCD &amp; Transaksi Online:</strong> diisi manual per bulan; totalnya rata-rata bulan yang terisi.</li>
              <li><strong>Proyeksi progress:</strong> rencana per bulan dari LPB. Progress kumulatif bulan X = jumlah KPI semua baris dihitung dari Januari sampai bulan X (QCD &amp; transaksi online memakai rata-rata), lalu dibandingkan dengan realisasi.</li>
              <li><strong>KPI tiap baris</strong> = (total ÷ target, maksimal 125%) × bobot. Total achievement = jumlah KPI semua baris.</li>
            </ul>
          </details>

          <footer className="kr-footer">
            <span>Laporan Capaian KPI {tahun} · LPB Pama Bessai Berinta</span>
            <span>Disusun otomatis dari SI-PROFIL{waktuData ? ` · data per ${waktuData}` : ''}</span>
          </footer>
        </>
      )}
    </div>
  );
}
