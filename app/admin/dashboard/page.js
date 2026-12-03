'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { LineChart, Legend, Meter, SegmentedBar, BarList } from '../../../components/Charts';
import { CountUp, Segmented, Collapse } from '../../../components/Motion';
import Icon from '../../../components/Icon';
import { BULAN, angka, rupiahRingkas, persen, selisihPersen } from '../../../lib/format';

const TAHUN = [2025, 2026, 2027];
const KATEGORI = ['Pelatihan', 'Pendampingan', 'Pemasaran', 'Pembiayaan', 'Lainnya'];
const KELAS = ['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'];
const KELAS_KEY = { Pemula: 'pemula', Madya: 'madya', 'Pra Mandiri': 'pra_mandiri', Mandiri: 'mandiri' };
// Kelas berurutan → satu hue, terang ke gelap.
const WARNA_KELAS = { Pemula: '#cfe3e1', Madya: '#8bbfba', 'Pra Mandiri': '#3f8f8a', Mandiri: '#0f5257' };
const STATUS_LABEL = { 'Sudah Terlaksana': 'Selesai', 'Sedang Berjalan': 'Berjalan', 'Belum Terlaksana': 'Rencana' };
const STATUS_KELAS = { 'Sudah Terlaksana': 'ok', 'Sedang Berjalan': 'info', 'Belum Terlaksana': 'plan' };
const WARNA_ONLINE = '#177a7e';
const WARNA_OFFLINE = '#c0841a';

function rentang(idx) {
  if (!idx.length) return '';
  const a = BULAN[idx[0]];
  const b = BULAN[idx[idx.length - 1]];
  return a === b ? a : `${a}–${b}`;
}

function Delta({ nilai, satuan = '%', label }) {
  if (nilai == null || !isFinite(nilai)) return null;
  const naik = nilai > 0.05;
  const turun = nilai < -0.05;
  const teks = satuan === '%' ? persen(Math.abs(nilai)) : angka(Math.abs(nilai));
  return (
    <span className={`stat-delta ${naik ? 'up' : turun ? 'down' : 'neutral'}`}>
      {naik ? '▲' : turun ? '▼' : '■'} {teks} {label}
    </span>
  );
}

function Kpi({ label, icon, num, fmt = angka, value, delta, sub, info }) {
  return (
    <div className="stat" title={info}>
      <div className="stat-top">
        <div className="stat-label">{label}{info && <Icon name="info" size={13} style={{ marginLeft: 4, verticalAlign: -2, opacity: 0.5 }} />}</div>
        {icon && <span className="stat-icon"><Icon name={icon} size={17} /></span>}
      </div>
      <div className="stat-value">{num != null ? <CountUp value={num} format={fmt} /> : value}</div>
      {delta}
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default function DashboardCSR() {
  const [cache, setCache] = useState({});
  const [error, setError] = useState('');
  const [tahun, setTahun] = useState(2026);
  const [penilai, setPenilai] = useState('PAMA');
  const [tampil, setTampil] = useState(null);
  const [bukaProgram, setBukaProgram] = useState(false);
  const d = cache[tahun] || tampil;
  const memuat = !cache[tahun];

  // Ambil tahun terpilih dulu, lalu tahun lain di belakang layar supaya pindah tab terasa instan.
  useEffect(() => {
    let batal = false;
    const ambil = (t) => supabase.rpc('dashboard_csr', { p_tahun: t }).then(({ data, error: e }) => {
      if (batal) return;
      if (e) { if (t === 2026) setError('Data dashboard tidak bisa dimuat. Coba muat ulang halaman.'); return; }
      setCache((c) => ({ ...c, [t]: data }));
    });
    ambil(2026).then(() => TAHUN.filter((t) => t !== 2026).forEach(ambil));
    return () => { batal = true; };
  }, []);

  useEffect(() => { if (cache[tahun]) setTampil(cache[tahun]); }, [cache, tahun]);

  const r = useMemo(() => {
    if (!d) return null;
    const bulan = d.bulan || [];
    const maxLapor = Math.max(0, ...bulan.map((b) => b.umkm));
    // Bulan sebanding = sudah dilaporkan sedikitnya separuh UMKM (bulan berjalan yang baru sedikit laporannya tidak ikut).
    const sebanding = bulan.map((b, i) => (maxLapor > 0 && b.umkm >= maxLapor * 0.5 ? i : null)).filter((i) => i != null);
    const jml = (key) => sebanding.reduce((s, i) => s + Number(bulan[i][key] || 0), 0);
    const omzet = jml('omzet');
    const omzetLalu = jml('omzet_lalu');
    const laba = jml('profit');
    const pas = d.partisipasi || {};
    const program = d.program || [];
    const selesai = program.filter((p) => p.status === 'Sudah Terlaksana').length;
    const kelasKini = KELAS.map((k) => ({
      label: k, color: WARNA_KELAS[k],
      value: (d.kelas || []).filter((x) => x.tahun === d.tahun && x.penilai === penilai && x.kelas === k).reduce((s, x) => s + x.n, 0),
    }));
    const kanal = (d.kanal || []).filter((k) => Number(k.nilai) > 0);
    const pb = d.penjualan_bulanan || [];
    const seri = (kn) => BULAN.map((_, i) => {
      const row = pb.find((x) => x.bulan === i + 1 && x.kanal === kn);
      return row ? Number(row.nominal) : null;
    });
    const online = seri('Online');
    const offline = seri('Offline');
    const totalJual = pb.reduce((s, x) => s + Number(x.nominal || 0), 0);
    const bulanJual = [...new Set(pb.map((x) => x.bulan))].sort((a, b) => a - b).map((b) => b - 1);
    const kluster = (d.kluster || []).filter((k) => k.umkm > 0);
    return {
      sebanding, omzet, omzetLalu, laba, pas, program, selesai, kelasKini, kanal, online, offline, totalJual, bulanJual, kluster,
      naik: (d.naik_kelas || {})[penilai],
      targetTotal: program.reduce((s, p) => s + (p.target || 0), 0),
      berjalan: maxLapor > 0 || (d.peserta_unik || 0) > 0,
      belumLengkap: bulan.map((b, i) => (b.umkm > 0 && !sebanding.includes(i) ? i : null)).filter((i) => i != null),
    };
  }, [d, penilai]);

  function unduhProgram() {
    const header = ['Tahun', 'Kategori', 'Program', 'Sektor', 'Status', 'Target UMKM', 'UMKM Peserta'];
    const rows = r.program.map((p) => [d.tahun, p.kategori, p.nama, p.sektor || '', p.status, p.target ?? '', p.peserta]);
    const csv = [header, ...rows].map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `SI-PROFIL_program_${d.tahun}.csv`;
    a.click();
  }

  const tabs = (
    <div className="page-actions no-print">
      <Segmented label="Pilih tahun" value={tahun} onChange={setTahun} options={TAHUN.map((t) => ({ value: t, label: String(t) }))} />
      <button className="btn-secondary btn-sm" onClick={() => window.print()}><Icon name="cetak" size={16} /> PDF</button>
    </div>
  );

  if (error) return <div className="empty-state">{error}</div>;
  if (!d || !r) {
    return (
      <div className="page">
        <header className="page-head"><div><div className="eyebrow">Dashboard CSR PAMA</div><h1>Kinerja UMKM Binaan {tahun}</h1></div>{tabs}</header>
        <div className="stat-grid six">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="stat skeleton" style={{ height: 112 }} />)}</div>
        <div className="dash-row"><div className="panel skeleton" style={{ height: 330 }} /><div className="panel skeleton" style={{ height: 330 }} /></div>
      </div>
    );
  }

  const th = d.tahun;
  const periode = rentang(r.sebanding);
  const totalKelas = r.kelasKini.reduce((s, k) => s + k.value, 0);
  const grupProgram = KATEGORI.map((k) => ({ kategori: k, items: r.program.filter((p) => p.kategori === k) })).filter((g) => g.items.length);
  const tot = r.kluster.reduce((a, k) => {
    a.umkm += k.umkm; a.aktif += k.aktif;
    KELAS.forEach((kl) => { a[KELAS_KEY[kl]] += k[KELAS_KEY[kl]]; });
    return a;
  }, { umkm: 0, aktif: 0, pemula: 0, madya: 0, pra_mandiri: 0, mandiri: 0 });
  const L = d.kelengkapan || {};
  const diperbarui = new Date(d.dibuat).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="page dash">
      <header className="page-head">
        <div>
          <div className="eyebrow">Dashboard CSR PAMA</div>
          <h1>Kinerja UMKM Binaan {th}{memuat && <span className="spinner" aria-label="Memuat" />}</h1>
          <p className="page-sub">LPB Pama Bessai Berinta · data per {diperbarui}</p>
        </div>
        {tabs}
      </header>

      <div className={`dash-body ${memuat ? 'is-loading' : ''}`} key={th}>

      {!r.berjalan ? (
        <>
          <div className="stat-grid four">
            <Kpi label="Program direncanakan" icon="program" num={r.program.length} fmt={(v) => angka(Math.round(v))}
              sub={grupProgram.map((g) => `${g.items.length} ${g.kategori.toLowerCase()}`).join(' · ')} />
            <Kpi label="Target keikutsertaan" icon="target" num={r.targetTotal} fmt={(v) => `${angka(Math.round(v))} UMKM`} sub="AP & Budget Plan B" />
            <Kpi label="UMKM binaan" icon="umkm" num={d.umkm.terdaftar} fmt={(v) => angka(Math.round(v))} />
            <Kpi label={`UMKM aktif ${th - 1}`} icon="aktif" num={d.umkm.aktif_lalu} fmt={(v) => angka(Math.round(v))} sub="Basis awal tahun" />
          </div>
        </>
      ) : (
        <div className="stat-grid six">
          <Kpi label="UMKM binaan" icon="umkm" num={d.umkm.terdaftar} fmt={(v) => angka(Math.round(v))} sub={`+${angka(d.umkm.baru)} baru di ${th}`} />
          <Kpi label="UMKM aktif" icon="aktif" num={d.umkm.aktif} fmt={(v) => angka(Math.round(v))} info="Ikut minimal satu program di tahun ini"
            delta={<Delta nilai={d.umkm.aktif_lalu ? d.umkm.aktif - d.umkm.aktif_lalu : null} satuan="n" label={`vs ${th - 1}`} />} />
          <Kpi label={`Omzet ${periode}`} icon="tren" num={r.omzet} fmt={rupiahRingkas}
            info={`Total omzet UMKM yang melapor, ${periode} ${th}`}
            delta={<Delta nilai={selisihPersen(r.omzet, r.omzetLalu)} label={`vs ${th - 1}`} />} />
          <Kpi label={`Laba ${periode}`} icon="koin" num={r.laba} fmt={rupiahRingkas}
            info="Estimasi laba memakai standar persentase laba per kluster"
            sub={r.omzet ? `Margin ${persen((r.laba / r.omzet) * 100, 0)}` : null} />
          <Kpi label="Penjualan difasilitasi" icon="toko" value={r.pas.Pemasaran?.nilai ? rupiahRingkas(r.pas.Pemasaran.nilai) : `${angka(r.pas.Pemasaran?.umkm || 0)} UMKM`}
            info="Nilai transaksi lewat kanal pemasaran LPB (galeri, event, pembeli korporat)"
            sub={r.pas.Pemasaran?.nilai ? `${angka(r.pas.Pemasaran.umkm)} UMKM` : 'Nilai belum tercatat'} />
          <Kpi label="Pembiayaan" icon="dompet" value={r.pas.Pembiayaan?.nilai ? rupiahRingkas(r.pas.Pembiayaan.nilai) : `${angka(r.pas.Pembiayaan?.umkm || 0)} UMKM`}
            sub={r.pas.Pembiayaan?.nilai ? `${angka(r.pas.Pembiayaan.umkm)} UMKM` : 'Nilai belum tercatat'} />
        </div>
      )}

      {r.berjalan && (
        <div className="dash-row">
          <section className="panel">
            <div className="panel-head">
              <h2>Omzet bulanan</h2>
              <Legend items={[{ label: String(th), color: 'var(--chart-1)' }, { label: String(th - 1), color: 'var(--chart-muted)' }]} />
            </div>
            <LineChart height={240} unitLabel="Rp (M = miliar)" series={[
              { name: String(th - 1), color: 'var(--chart-muted)', values: d.bulan.map((b) => (b.omzet_lalu > 0 ? Number(b.omzet_lalu) : null)) },
              { name: String(th), color: 'var(--chart-1)', area: true, values: d.bulan.map((b, i) => (r.sebanding.includes(i) ? Number(b.omzet) : null)) },
            ]} />
            {r.belumLengkap.length > 0 && (
              <p className="footnote">{r.belumLengkap.map((i) => BULAN[i]).join(', ')} belum tampil: baru {r.belumLengkap.map((i) => d.bulan[i].umkm).join(', ')} UMKM melapor.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Kelas kemandirian</h2>
              <div className="no-print"><Segmented small label="Penilai" value={penilai} onChange={setPenilai} options={[{ value: 'PAMA', label: 'PAMA' }, { value: 'YDBA', label: 'YDBA' }]} /></div>
            </div>
            <SegmentedBar parts={r.kelasKini} height={18} />
            <div key={penilai} className="kelas-grid muncul">
              {r.kelasKini.map((k) => (
                <div key={k.label}>
                  <span className="chart-key" style={{ background: k.color }} />
                  <span className="kelas-nama">{k.label}</span>
                  <strong>{angka(k.value)}</strong>
                  <span className="muted">{totalKelas ? persen((k.value / totalKelas) * 100, 0) : '–'}</span>
                </div>
              ))}
            </div>
            <div className="mini-stats">
              <div><strong className="txt-good">{r.naik ? angka(r.naik.naik) : '–'}</strong><span>Naik kelas</span></div>
              <div><strong>{r.naik ? angka(r.naik.tetap) : '–'}</strong><span>Tetap</span></div>
              <div><strong className="txt-bad">{r.naik ? angka(r.naik.turun) : '–'}</strong><span>Turun</span></div>
            </div>
            <p className="footnote">{angka(totalKelas)} UMKM dinilai {th}{r.naik ? ` · naik/turun dari ${angka(r.naik.naik + r.naik.tetap + r.naik.turun)} UMKM yang dinilai ${th - 1} & ${th}` : ''}</p>
          </section>
        </div>
      )}

      {r.berjalan && r.kluster.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>Profil per kluster</h2><span className="muted small">Kelas = penilaian PAMA {th}</span></div>
          <div className="tbl-wrap">
            <table className="tbl dense">
              <thead>
                <tr>
                  <th>Kluster</th>
                  <th className="num">UMKM</th>
                  <th className="num">Aktif</th>
                  {KELAS.map((k) => <th key={k} className="num"><span className="chart-key" style={{ background: WARNA_KELAS[k], marginRight: 5 }} />{k}</th>)}
                  <th className="num">Omzet/bln</th>
                  <th className="num">Laba/bln</th>
                </tr>
              </thead>
              <tbody>
                {r.kluster.map((k) => (
                  <tr key={k.kluster}>
                    <td className="cell-main">{k.kluster}</td>
                    <td className="num">{angka(k.umkm)}</td>
                    <td className="num">{angka(k.aktif)}</td>
                    {KELAS.map((kl) => <td key={kl} className="num">{k[KELAS_KEY[kl]] || <span className="muted">–</span>}</td>)}
                    <td className="num">{k.omzet_rata ? rupiahRingkas(k.omzet_rata) : '–'}</td>
                    <td className="num">{k.profit_rata ? rupiahRingkas(k.profit_rata) : '–'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{angka(tot.umkm)}</td>
                  <td className="num">{angka(tot.aktif)}</td>
                  {KELAS.map((kl) => <td key={kl} className="num">{angka(tot[KELAS_KEY[kl]])}</td>)}
                  <td className="num" colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="footnote">Omzet dan laba = rata-rata per UMKM per bulan, {th}.</p>
        </section>
      )}

      {r.berjalan && (r.kanal.length > 0 || r.totalJual > 0) && (
        <div className="grid-2">
          {r.kanal.length > 0 && (
            <section className="panel">
              <div className="panel-head"><h2>Penjualan per kanal LPB</h2><span className="muted small">{rupiahRingkas(r.kanal.reduce((s, k) => s + Number(k.nilai), 0))}</span></div>
              <BarList items={r.kanal.slice(0, 7).map((k) => ({ label: k.kanal.replace(/ - Bontang$/, ''), value: Number(k.nilai) }))} format={rupiahRingkas} />
              <p className="footnote">Dari pencatatan transaksi program Pemasaran {th}.</p>
            </section>
          )}
          {r.totalJual > 0 && (
            <section className="panel">
              <div className="panel-head">
                <h2>Penjualan online &amp; offline</h2>
                <Legend items={[{ label: 'Online', color: WARNA_ONLINE }, { label: 'Offline', color: WARNA_OFFLINE }]} />
              </div>
              <LineChart height={210} unitLabel="Rp" series={[
                { name: 'Online', color: WARNA_ONLINE, values: r.online },
                { name: 'Offline', color: WARNA_OFFLINE, values: r.offline },
              ]} />
              <p className="footnote">Total {rentang(r.bulanJual)}: {rupiahRingkas(r.totalJual)} · sumber laporan bulanan ke PAMA.</p>
            </section>
          )}
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>{!r.program.length ? `Keikutsertaan program ${th}` : r.berjalan ? `Program ${th} · ${r.selesai}/${r.program.length} selesai` : `Rencana program ${th}`}</h2>
          {r.program.length > 0 && <button className="btn-ghost btn-sm no-print" onClick={unduhProgram}><Icon name="unduh" size={16} /> Unduh</button>}
        </div>
        {r.program.length === 0 ? (
          Object.keys(r.pas).length ? (
            <div className="prog-sum">
              {KATEGORI.filter((k) => r.pas[k]).map((k) => (
                <div key={k} className="prog-sum-item">
                  <div className="prog-sum-head"><span>{k}</span><strong>{angka(r.pas[k].umkm)}</strong></div>
                  <div className="prog-sum-sub">UMKM ikut{r.pas[k].nilai ? ` · ${rupiahRingkas(r.pas[k].nilai)}` : ''}</div>
                </div>
              ))}
            </div>
          ) : <div className="empty-state">Daftar program {th} belum diinput.</div>
        ) : (
          <>
            <div className="prog-sum">
              {grupProgram.map((g) => {
                const sel = g.items.filter((p) => p.status === 'Sudah Terlaksana').length;
                const pes = g.items.reduce((a, p) => a + (p.peserta || 0), 0);
                const tgt = g.items.reduce((a, p) => a + (p.target || 0), 0);
                return (
                  <div key={g.kategori} className="prog-sum-item">
                    <div className="prog-sum-head"><span>{g.kategori}</span><strong>{r.berjalan ? `${sel}/${g.items.length}` : g.items.length}</strong></div>
                    {r.berjalan ? <Meter value={sel} target={g.items.length} label={`${sel} dari ${g.items.length} selesai`} /> : null}
                    <div className="prog-sum-sub">{r.berjalan ? `${angka(pes)} peserta · target ${angka(tgt)}` : `Target ${angka(tgt)} UMKM`}</div>
                  </div>
                );
              })}
            </div>
            <div className="prog-detail">
              {r.berjalan && (
                <button type="button" className={`prog-toggle no-print ${bukaProgram ? 'open' : ''}`} aria-expanded={bukaProgram} onClick={() => setBukaProgram((v) => !v)}>
                  <Icon name="chevron" size={16} /> {bukaProgram ? 'Sembunyikan' : 'Lihat'} rincian {r.program.length} program
                </button>
              )}
              <Collapse open={bukaProgram || !r.berjalan}>
              <div className="tbl-wrap">
                <table className="tbl dense">
                  <thead>
                    <tr><th>Program</th><th>Sektor</th><th>Status</th><th className="num">{r.berjalan ? 'Peserta/target' : 'Target'}</th>{r.berjalan && <th style={{ width: '18%' }} />}</tr>
                  </thead>
                  <tbody>
                    {grupProgram.map((g) => [
                      <tr key={g.kategori} className="tbl-group"><td colSpan={r.berjalan ? 5 : 4}>{g.kategori} · {g.items.length}</td></tr>,
                      ...g.items.map((p) => (
                        <tr key={p.id}>
                          <td className="cell-main">{p.nama}</td>
                          <td>{p.sektor || '–'}</td>
                          <td><span className={`pill ${STATUS_KELAS[p.status] || ''}`}>{STATUS_LABEL[p.status] || p.status}</span></td>
                          <td className="num">{r.berjalan ? `${angka(p.peserta)} / ${p.target ?? '–'}` : (p.target ? angka(p.target) : '–')}</td>
                          {r.berjalan && <td>{p.target ? <Meter value={p.peserta} target={p.target} label={`${p.peserta} dari ${p.target}`} /> : null}</td>}
                        </tr>
                      )),
                    ])}
                  </tbody>
                </table>
              </div>
              </Collapse>
            </div>
          </>
        )}
      </section>

      {r.berjalan && (
        <p className="data-footer reveal">
          Kelengkapan data {th}: omzet {angka(L.omzet)} UMKM · kelas PAMA {angka(L.kelas_pama)} · kelas YDBA {angka(L.kelas_ydba)} · dari {angka(L.umkm)} UMKM terdaftar
        </p>
      )}
      </div>
    </div>
  );
}
