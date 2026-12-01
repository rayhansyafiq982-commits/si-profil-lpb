'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../../lib/supabase';
import { LineChart, Legend, Meter, SegmentedBar, BarList } from '../../../components/Charts';
import Icon from '../../../components/Icon';
import { BULAN, BULAN_PANJANG, angka, rupiahRingkas, persen, selisihPersen } from '../../../lib/format';

const KATEGORI = ['Pelatihan', 'Pendampingan', 'Pemasaran', 'Pembiayaan', 'Lainnya'];
const KELAS = ['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'];
// Urutan kelas = ordinal → satu hue, terang ke gelap.
const WARNA_KELAS = { Pemula: '#cfe3e1', Madya: '#8bbfba', 'Pra Mandiri': '#3f8f8a', Mandiri: '#0f5257' };
const STATUS_LABEL = { 'Sudah Terlaksana': 'Selesai', 'Sedang Berjalan': 'Berjalan', 'Belum Terlaksana': 'Rencana' };
const STATUS_KELAS = { 'Sudah Terlaksana': 'ok', 'Sedang Berjalan': 'info', 'Belum Terlaksana': 'plan' };

function rentangBulan(idx) {
  if (!idx.length) return '';
  const a = BULAN[idx[0]];
  const b = BULAN[idx[idx.length - 1]];
  return a === b ? a : `${a}–${b}`;
}

function Delta({ nilai, satuan = '%', label }) {
  if (nilai == null || !isFinite(nilai)) return <span className="stat-delta neutral">{label || 'belum ada pembanding'}</span>;
  const naik = nilai > 0.05;
  const turun = nilai < -0.05;
  const teks = satuan === '%' ? persen(Math.abs(nilai)) : angka(Math.abs(nilai));
  return (
    <span className={`stat-delta ${naik ? 'up' : turun ? 'down' : 'neutral'}`}>
      {naik ? '▲' : turun ? '▼' : '■'} {teks} {label}
    </span>
  );
}

function Stat({ label, value, delta, sub }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {delta}
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default function RingkasanDampak() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tahun, setTahun] = useState(2026);
  const [penilai, setPenilai] = useState('PAMA');

  useEffect(() => {
    supabase.rpc('ringkasan_dampak').then(({ data: d, error: e }) => {
      if (e) setError('Data ringkasan tidak bisa dimuat. Coba muat ulang halaman.');
      else setData(d);
    });
  }, []);

  const tahunOpsi = useMemo(() => {
    if (!data) return [];
    // Tahun yang punya data program (peserta atau rencana). 2024 belum punya data program, jadi tidak ditampilkan.
    return data.tahunan
      .filter((t) => t.peserta_unik > 0 || data.program.some((p) => p.tahun === t.tahun))
      .map((t) => t.tahun);
  }, [data]);

  const r = useMemo(() => {
    if (!data) return null;
    const cur = data.tahunan.find((t) => t.tahun === tahun);
    const prev = data.tahunan.find((t) => t.tahun === tahun - 1);
    const maxLapor = Math.max(0, ...cur.umkm_bulan);
    // Bulan "sebanding" = bulan yang sudah dilaporkan sedikitnya separuh UMKM; bulan berjalan yang baru sedikit laporannya tidak ikut dibandingkan.
    const sebanding = cur.umkm_bulan.map((n, i) => (maxLapor > 0 && n >= maxLapor * 0.5 ? i : null)).filter((i) => i != null);
    const belumLengkap = cur.umkm_bulan.map((n, i) => (n > 0 && !sebanding.includes(i) ? i : null)).filter((i) => i != null);
    const jumlah = (arr, idx) => idx.reduce((s, i) => s + Number(arr[i] || 0), 0);
    const omzetCur = jumlah(cur.omzet_bulan, sebanding);
    const omzetPrev = prev ? jumlah(prev.omzet_bulan, sebanding) : 0;
    const profitCur = jumlah(cur.profit_bulan, sebanding);
    const laporCur = jumlah(cur.umkm_bulan, sebanding);
    const laporPrev = prev ? jumlah(prev.umkm_bulan, sebanding) : 0;
    const rataCur = laporCur ? omzetCur / laporCur : 0;
    const rataPrev = laporPrev ? omzetPrev / laporPrev : 0;
    const naik = data.naik_kelas.find((n) => n.ke === tahun && n.penilai === penilai);
    const program = data.program.filter((p) => p.tahun === tahun);
    const programSelesai = program.filter((p) => p.status === 'Sudah Terlaksana').length;
    const targetTotal = program.reduce((s, p) => s + (p.target || 0), 0);
    const kelasDi = (t) => KELAS.map((k) => ({
      label: k, color: WARNA_KELAS[k],
      value: data.kelas.filter((x) => x.tahun === t && x.penilai === penilai && x.kelas === k).reduce((s, x) => s + x.n, 0),
    }));
    return {
      cur, prev, sebanding, belumLengkap, omzetCur, omzetPrev, profitCur, rataCur, rataPrev, naik,
      program, programSelesai, targetTotal, kelasCur: kelasDi(tahun), kelasPrev: kelasDi(tahun - 1),
      berjalan: cur.umkm_omzet > 0 || cur.peserta_unik > 0,
    };
  }, [data, tahun, penilai]);

  function unduhProgram() {
    const header = ['Tahun', 'Kategori', 'Program', 'Sektor', 'Lokasi', 'Status', 'Target UMKM', 'UMKM Peserta'];
    const rows = r.program.map((p) => [p.tahun, p.kategori, p.nama, p.sektor || '', p.lokasi || '', p.status, p.target ?? '', p.peserta]);
    const csv = [header, ...rows].map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `SI-PROFIL_capaian_program_${tahun}.csv`;
    a.click();
  }

  if (error) return <div className="empty-state">{error}</div>;
  if (!data || !r) {
    return (
      <div className="page">
        <div className="skeleton-pulse" style={{ height: 28, width: 240, borderRadius: 8, marginBottom: 20 }} />
        <div className="stat-grid">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="stat skeleton-pulse" style={{ height: 112 }} />)}</div>
      </div>
    );
  }

  const { cur, prev } = r;
  const periode = rentangBulan(r.sebanding);
  const grupProgram = KATEGORI.map((k) => ({ kategori: k, items: r.program.filter((p) => p.kategori === k) })).filter((g) => g.items.length);
  const L = data.kelengkapan;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Laporan untuk CSR PAMA</div>
          <h1>Ringkasan Dampak {tahun}</h1>
          <p className="page-sub">
            Perkembangan UMKM binaan LPB Pama Bessai Berinta. Angka diambil langsung dari database SI-PROFIL
            {' '}· diperbarui {new Date(data.dibuat).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.
          </p>
        </div>
        <div className="page-actions no-print">
          <div className="segmented" role="tablist" aria-label="Pilih tahun">
            {tahunOpsi.map((t) => (
              <button key={t} role="tab" aria-selected={t === tahun} className={t === tahun ? 'on' : ''} onClick={() => setTahun(t)}>{t}</button>
            ))}
          </div>
          <button className="btn-secondary btn-sm" onClick={() => window.print()}><Icon name="cetak" size={16} /> Simpan PDF</button>
        </div>
      </header>

      {!r.berjalan ? (
        <>
          <div className="callout">
            <Icon name="info" size={18} />
            <div>
              <strong>Tahun {tahun} belum berjalan.</strong> Di bawah ini rencana program {tahun} (AP &amp; Budget LPB {tahun} Plan B).
              Capaian akan terisi otomatis begitu fasilitator mencatat peserta di menu Program.
            </div>
          </div>
          <div className="stat-grid four">
            <Stat label="Program direncanakan" value={angka(r.program.length)} sub={`${grupProgram.map((g) => `${g.items.length} ${g.kategori.toLowerCase()}`).join(' · ')}`} />
            <Stat label="Target keikutsertaan UMKM" value={angka(r.targetTotal)} sub="Jumlah target peserta seluruh program" />
            <Stat label="UMKM binaan saat ini" value={angka(cur.terdaftar)} sub={`Aktif ${tahun - 1}: ${angka(prev?.aktif)} UMKM`} />
            <Stat label="Sektor yang dibina" value={angka(new Set(r.program.map((p) => p.sektor).filter((s) => s && s !== 'Umum')).size)}
              sub={[...new Set(r.program.map((p) => p.sektor).filter((s) => s && s !== 'Umum'))].join(', ') + ', plus program umum lintas sektor'} />
          </div>
        </>
      ) : (
        <>
          <div className="stat-grid">
            <Stat label="UMKM binaan" value={angka(cur.terdaftar)} sub={`${angka(cur.baru)} UMKM baru bergabung di ${tahun}`} />
            <Stat label="UMKM aktif" value={angka(cur.aktif)}
              delta={<Delta nilai={prev?.aktif ? cur.aktif - prev.aktif : null} satuan="n" label={`UMKM vs ${tahun - 1}`} />}
              sub="Ikut minimal satu program di tahun ini" />
            <Stat label={`Omzet UMKM ${periode}`} value={rupiahRingkas(r.omzetCur)}
              delta={<Delta nilai={selisihPersen(r.omzetCur, r.omzetPrev)} label={`vs ${periode} ${tahun - 1}`} />}
              sub={`Estimasi laba ${rupiahRingkas(r.profitCur)}`} />
            <Stat label="Rata-rata omzet per UMKM" value={`${rupiahRingkas(r.rataCur)}/bln`}
              delta={<Delta nilai={selisihPersen(r.rataCur, r.rataPrev)} label={`vs ${tahun - 1}`} />}
              sub={`${angka(cur.umkm_omzet)} UMKM melaporkan omzet`} />
            <Stat label={`UMKM naik kelas (${penilai})`} value={r.naik ? angka(r.naik.naik) : '–'}
              sub={r.naik ? `dari ${angka(r.naik.naik + r.naik.tetap + r.naik.turun)} UMKM yang dinilai di ${tahun - 1} dan ${tahun}` : 'Belum ada penilaian dua tahun berturut-turut'} />
            <Stat label="Program terlaksana" value={`${r.programSelesai}/${r.program.length}`}
              sub={`${angka(cur.keikutsertaan)} kali keikutsertaan UMKM`} />
          </div>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Tren omzet bulanan</h2>
                <p className="panel-sub">Total omzet seluruh UMKM yang melapor, {tahun} dibanding {tahun - 1}.</p>
              </div>
              <Legend items={[{ label: String(tahun), color: 'var(--chart-1)' }, { label: String(tahun - 1), color: 'var(--chart-muted)' }]} />
            </div>
            <LineChart unitLabel="Rupiah (M = miliar)" series={[
              { name: String(tahun - 1), color: 'var(--chart-muted)', values: (prev?.omzet_bulan || []).map((v) => (v > 0 ? Number(v) : null)) },
              { name: String(tahun), color: 'var(--chart-1)', values: cur.omzet_bulan.map((v, i) => (r.sebanding.includes(i) ? Number(v) : null)) },
            ]} />
            {r.belumLengkap.length > 0 && (
              <p className="footnote">
                {r.belumLengkap.map((i) => BULAN_PANJANG[i]).join(', ')} {tahun} belum ditampilkan karena laporan omzetnya belum lengkap
                ({r.belumLengkap.map((i) => `${cur.umkm_bulan[i]} UMKM`).join(', ')}).
              </p>
            )}
          </section>

          <div className="grid-2">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Kelas kemandirian</h2>
                  <p className="panel-sub">Sebaran kelas {tahun - 1} dan {tahun}, dari Pemula sampai Mandiri.</p>
                </div>
                <div className="segmented small no-print">
                  {['PAMA', 'YDBA'].map((p) => <button key={p} className={p === penilai ? 'on' : ''} onClick={() => setPenilai(p)}>{p}</button>)}
                </div>
              </div>
              {[{ t: tahun - 1, parts: r.kelasPrev }, { t: tahun, parts: r.kelasCur }].map(({ t, parts }) => (
                <div key={t} className="kelas-row">
                  <div className="kelas-row-head">
                    <span>{t}</span>
                    <span className="muted">{angka(parts.reduce((s, p) => s + p.value, 0))} UMKM dinilai</span>
                  </div>
                  <SegmentedBar parts={parts} />
                </div>
              ))}
              <Legend items={KELAS.map((k) => ({ label: k, color: WARNA_KELAS[k] }))} />
              {r.naik && (
                <div className="mini-stats">
                  <div><strong>{r.naik.naik}</strong><span>naik kelas</span></div>
                  <div><strong>{r.naik.tetap}</strong><span>tetap</span></div>
                  <div><strong>{r.naik.turun}</strong><span>turun</span></div>
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Partisipasi program</h2>
                  <p className="panel-sub">Jumlah UMKM berbeda yang ikut tiap jenis program di {tahun}.</p>
                </div>
              </div>
              <BarList
                items={['Pelatihan', 'Pendampingan', 'Pemasaran', 'Pembiayaan'].map((k) => ({ label: k, value: cur.per_kategori?.[k]?.umkm || 0 }))}
                format={(v) => `${angka(v)} UMKM`}
              />
              <div className="mini-stats">
                <div><strong>{angka(cur.peserta_unik)}</strong><span>UMKM ikut program</span></div>
                <div><strong>{angka(cur.keikutsertaan)}</strong><span>total keikutsertaan</span></div>
              </div>
            </section>
          </div>
        </>
      )}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{r.berjalan ? `Capaian ${r.program.length} program ${tahun}` : `Rencana ${r.program.length} program ${tahun}`}</h2>
            <p className="panel-sub">{r.berjalan ? 'Jumlah UMKM peserta dibanding target di rencana program (AP).' : 'Target peserta tiap program sesuai AP & Budget.'}</p>
          </div>
          <button className="btn-ghost btn-sm no-print" onClick={unduhProgram}><Icon name="unduh" size={16} /> Unduh Excel</button>
        </div>
        {r.program.length === 0 ? (
          <div className="empty-state">Belum ada daftar program resmi untuk {tahun}.</div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                {r.berjalan
                  ? <tr><th>Program</th><th>Sektor</th><th>Status</th><th className="num">Peserta / target</th><th style={{ width: '22%' }}>Capaian</th></tr>
                  : <tr><th>Program</th><th>Sektor</th><th>Status</th><th className="num">Target peserta</th></tr>}
              </thead>
              <tbody>
                {grupProgram.map((g) => [
                  <tr key={g.kategori} className="tbl-group"><td colSpan={r.berjalan ? 5 : 4}>{g.kategori} · {g.items.length} program</td></tr>,
                  ...g.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="cell-main">{p.nama}</div>
                        {p.lokasi && <div className="cell-sub">{p.lokasi}</div>}
                      </td>
                      <td>{p.sektor || '–'}</td>
                      <td><span className={`pill ${STATUS_KELAS[p.status] || ''}`}>{STATUS_LABEL[p.status] || p.status}</span></td>
                      {r.berjalan ? (
                        <>
                          <td className="num">{angka(p.peserta)} / {p.target ?? '–'}</td>
                          <td>{p.target ? <Meter value={p.peserta} target={p.target} label={`${p.peserta} dari ${p.target}`} /> : <span className="muted" style={{ fontSize: 12 }}>Target tidak dalam jumlah UMKM</span>}</td>
                        </>
                      ) : (
                        <td className="num">{p.target ? `${angka(p.target)} UMKM` : '–'}</td>
                      )}
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Kelengkapan data</h2>
              <p className="panel-sub">Berapa dari {angka(L.umkm)} UMKM yang sudah punya data ini. Grafik yang datanya belum lengkap belum mewakili seluruh binaan.</p>
            </div>
          </div>
          <div className="kv-list">
            {[
              ['Omzet bulanan', L.omzet], ['Kelas kemandirian', L.kelas], ['Tenaga kerja', L.tenaga_kerja],
              ['Produk', L.produk], ['Legalitas', L.legalitas], ['Link pribadi dibagikan', L.link],
            ].map(([k, v]) => (
              <div key={k} className="kv-row">
                <span>{k}</span>
                <Meter value={v} target={L.umkm} />
                <span className="num">{angka(v)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Cara membaca angka</h2></div></div>
          <dl className="glossary">
            <dt>UMKM aktif</dt><dd>UMKM yang mengikuti minimal satu program LPB (pelatihan, pendampingan, pemasaran, atau pembiayaan) di tahun yang sama.</dd>
            <dt>Omzet dan pembanding</dt><dd>Hanya bulan yang sudah dilaporkan sedikitnya separuh UMKM yang dijumlahkan, lalu dibandingkan dengan bulan yang sama tahun sebelumnya.</dd>
            <dt>Estimasi laba</dt><dd>Dihitung dari omzet dengan persentase per bidang: Kuliner 60%, Pertanian 40%, Peternakan 30%. Bidang lain belum punya persentase sehingga tidak ikut dihitung.</dd>
            <dt>Kelas kemandirian</dt><dd>Pemula, Madya, Pra Mandiri, Mandiri. Dinilai terpisah oleh PAMA dan YDBA. “Naik kelas” membandingkan UMKM yang dinilai di dua tahun berturut-turut.</dd>
          </dl>
        </section>
      </div>

      <p className="footnote no-print">Butuh daftar UMKM per program atau per wilayah? Buka <Link href="/admin/program">Program</Link> atau <Link href="/admin/wilayah">Rekap Wilayah</Link>.</p>
    </div>
  );
}
