'use client';

import Icon from './Icon';
import { useMounted } from './Motion';
import { angka } from '../lib/format';

// Komponen tampilan laporan KPI (ringkasan eksekutif, siap presentasi & PDF).
export const BATAS = 1.25;

export const pct = (x, d = 1) => `${(Number(x || 0) * 100).toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: d })}%`;
export const nilaiTeks = (v, satuan) => (satuan === '%' ? Number(v || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : angka(v));
export const bobotTeks = (b) => `${(Number(b) * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

// Status capaian terhadap target tahunan (sama dengan ambang di form KPI).
export function statusCapai(c) {
  if (c >= 1) return { k: 'ok', label: 'Tercapai', icon: 'centang' };
  if (c >= 0.8) return { k: 'warn', label: 'Mendekati target', icon: 'tren' };
  return { k: 'bad', label: 'Belum tercapai', icon: 'target' };
}

// Status realisasi terhadap rencana (proyeksi) sampai bulan berjalan.
export function statusRencana(selisih) {
  if (selisih >= 0) return { k: 'ok', label: 'Sesuai rencana', icon: 'centang' };
  if (selisih >= -0.05) return { k: 'warn', label: 'Sedikit di bawah rencana', icon: 'tren' };
  return { k: 'bad', label: 'Di bawah rencana', icon: 'peringatan' };
}

export function StatusChip({ status, kecil = false }) {
  return (
    <span className={`kr-chip ${status.k} ${kecil ? 'kecil' : ''}`}>
      <Icon name={status.icon} size={kecil ? 12 : 14} strokeWidth={2.2} />{status.label}
    </span>
  );
}

/** Cincin capaian: penuh = 100% target. Di atas 100% cincin tetap penuh, angka yang bicara. */
export function Gauge({ value, tone = 'ok', size = 148, stroke = 13, children }) {
  const on = useMounted();
  const r = (size - stroke) / 2;
  const keliling = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(Number(value) || 0, 1));
  return (
    <div className="kr-gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--grid)" strokeWidth={stroke} />
        <circle className="kr-gauge-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--${tone === 'warn' ? 'plan' : tone === 'bad' ? 'bad' : 'good'})`}
          strokeWidth={stroke} strokeLinecap="round" strokeDasharray={keliling}
          strokeDashoffset={keliling * (1 - (on ? frac : 0))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="kr-gauge-isi">{children}</div>
    </div>
  );
}

/**
 * Kartu skor satu laporan (YDBA / PAMA).
 * rencanaKini: progress rencana kumulatif s.d. bulan berjalan (null bila proyeksi belum diisi).
 */
export function Scorecard({ id, judul, sumber, skor, baris, rencanaKini, rencanaAkhir, bulanKini, href }) {
  const st = statusCapai(skor);
  const tercapai = baris.filter((b) => b.capai >= 1).length;
  const selisih = rencanaKini == null ? null : skor - rencanaKini;
  const stRencana = selisih == null ? null : statusRencana(selisih);
  return (
    <article className="kr-card" aria-labelledby={`${id}-judul`}>
      <header className="kr-card-head">
        <div>
          <span className="kr-card-badge">{judul}</span>
          <h3 id={`${id}-judul`}>Total achievement KPI {judul}</h3>
          <p>{sumber}</p>
        </div>
        <StatusChip status={stRencana || st} />
      </header>
      <div className="kr-card-body">
        <Gauge value={skor} tone={st.k}>
          <strong>{pct(skor)}</strong>
          <span>dari target 100%</span>
        </Gauge>
        <dl className="kr-facts">
          <div>
            <dt>Indikator tercapai</dt>
            <dd><strong>{tercapai}</strong> dari {baris.length}</dd>
          </div>
          <div>
            <dt>Rencana s.d. {bulanKini}</dt>
            <dd>{rencanaKini == null ? <span className="kr-muted">Belum diisi</span> : <strong>{pct(rencanaKini)}</strong>}</dd>
          </div>
          <div>
            <dt>Selisih terhadap rencana</dt>
            <dd>{selisih == null ? <span className="kr-muted">–</span> : (
              <strong className={`kr-${stRencana.k}`}>{selisih >= 0 ? '+' : '−'}{pct(Math.abs(selisih))}</strong>
            )}</dd>
          </div>
          <div>
            <dt>Proyeksi akhir tahun</dt>
            <dd>{rencanaAkhir ? <strong>{pct(rencanaAkhir)}</strong> : <span className="kr-muted">Belum diisi</span>}</dd>
          </div>
        </dl>
      </div>
      {href && <a className="kr-card-link no-print" href={href}>Lihat rincian {judul} <Icon name="chevron" size={14} /></a>}
    </article>
  );
}

/** Angka kunci program: satu angka besar, nama, dan pembanding target. */
export function KeyFigures({ items }) {
  if (!items.length) return null;
  return (
    <ul className="kr-figures" aria-label="Angka kunci program">
      {items.map((it) => {
        const c = it.target ? it.total / it.target : 0;
        return (
          <li key={it.kode}>
            <span className="kr-fig-lbl">{it.label}</span>
            <strong className="kr-fig-val">{nilaiTeks(it.total, it.satuan)}{it.satuan === '%' ? '%' : ''}</strong>
            <span className="kr-fig-sub">target {nilaiTeks(it.target, it.satuan)}{it.satuan === '%' ? '%' : ` ${it.satuan}`} · {pct(c, 0)}</span>
            <span className="kr-fig-bar" aria-hidden="true"><span className={statusCapai(c).k} style={{ width: `${Math.min(c, 1) * 100}%` }} /></span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Capaian per indikator sebagai bullet bar: skala 0–125%, garis target di 100%,
 * penanda rencana s.d. bulan berjalan bila proyeksi diisi.
 */
export function IndikatorBars({ rows, bulanKini, tampilBobot = true }) {
  const on = useMounted();
  const pos = (c) => `${(Math.min(Math.max(c, 0), BATAS) / BATAS) * 100}%`;
  const adaRencana = rows.some((r) => r.rencanaKini != null);
  return (
    <div className="ib">
      <div className="ib-skala" aria-hidden="true">
        <span />
        <span className="ib-skala-track">
          <span style={{ left: '0%' }}>0%</span>
          <span style={{ left: pos(0.5) }}>50%</span>
          <span className="t" style={{ left: pos(1) }}>Target 100%</span>
          <span style={{ left: '100%' }}>125%</span>
        </span>
        <span />
      </div>
      <ol className="ib-list">
        {rows.map((r) => {
          const st = statusCapai(r.capai);
          return (
            <li key={r.kode} className="ib-row">
              <div className="ib-nama">
                <span className="ib-no">{r.nomor}</span>
                <span>
                  <span className="ib-judul">{r.nama}</span>
                  <span className="ib-meta">
                    {nilaiTeks(r.total, r.satuan)} dari {nilaiTeks(r.target, r.satuan)} {r.satuan}
                    {r.capai > BATAS && r.bobot != null && <> · dihitung {pct(BATAS, 0)}</>}
                    {tampilBobot && r.bobot != null && <> · bobot {bobotTeks(r.bobot)} · kontribusi {pct(r.skor)}</>}
                  </span>
                </span>
              </div>
              <div className="ib-track" role="img"
                aria-label={`${r.nama}: ${pct(r.capai, 0)} dari target${r.rencanaKini != null ? `, rencana s.d. ${bulanKini} ${pct(r.rencanaKini, 0)}` : ''}`}>
                <span className="ib-band" style={{ width: pos(1) }} />
                <span className={`ib-fill ${st.k}`} style={{ width: on ? pos(r.capai) : 0 }} />
                <span className="ib-target" style={{ left: pos(1) }} />
                {r.rencanaKini != null && <span className="ib-plan" style={{ left: pos(r.rencanaKini) }} />}
              </div>
              <div className="ib-nilai">
                <strong className={`kr-${st.k}`}>{pct(r.capai, 0)}</strong>
                <StatusChip status={st} kecil />
              </div>
            </li>
          );
        })}
      </ol>
      <div className="ib-legend">
        <span><i className="ib-key fill" /> Realisasi</span>
        <span><i className="ib-key target" /> Target tahunan</span>
        {adaRencana && <span><i className="ib-key plan" /> Rencana s.d. {bulanKini}</span>}
        {tampilBobot && <span className="kr-muted">Capaian di atas 125% dihitung 125% (sesuai rumus KPI).</span>}
      </div>
    </div>
  );
}

// Teks capaian, dengan catatan bila melewati batas rumus (125%).
export function capaianTeks(c) {
  return c > BATAS ? `${pct(c, 0)}, dihitung ${pct(BATAS, 0)}` : pct(c, 0);
}

/**
 * Komposisi Total Achievement: satu batang berisi kontribusi tiap indikator (lebar = skor berbobot).
 * Skala 0–125%, garis 100% = target total. Nomor indikator tertulis di segmen.
 */
export function KomposisiBar({ rows, total }) {
  const on = useMounted();
  const w = (v) => `${(Math.min(v, BATAS) / BATAS) * 100}%`;
  return (
    <div className="kb">
      <div className="kb-head">
        <span>Komposisi total achievement</span>
        <strong>{pct(total)}</strong>
      </div>
      <div className="kb-track" role="img"
        aria-label={`Total achievement ${pct(total)}, terdiri dari ${rows.map((r) => `${r.nama} ${pct(r.skor)}`).join(', ')}`}>
        {rows.map((r, i) => (
          <span key={r.kode} className={`kb-seg ${i % 2 ? 'b' : 'a'}`} style={{ width: on ? w(r.skor) : 0 }}
            title={`${r.nomor}. ${r.nama}: ${pct(r.skor)} dari bobot ${bobotTeks(r.bobot)}`}>
            <span>{r.nomor}</span>
          </span>
        ))}
        <span className="kb-target" style={{ left: w(1) }} />
      </div>
      <div className="kb-skala" aria-hidden="true">
        <span style={{ left: 0 }}>0%</span>
        <span style={{ left: w(0.5) }}>50%</span>
        <span className="t" style={{ left: w(1) }}>Target 100%</span>
        <span style={{ left: '100%' }}>125%</span>
      </div>
    </div>
  );
}

/**
 * Skor berbobot per indikator. Semua batang memakai skala yang sama (poin KPI),
 * jadi panjang lintasan = bobot × 125% (nilai maksimum), garis = bobot (100% target), isi = kontribusi.
 */
export function KontribusiBars({ rows, bulanKini }) {
  const on = useMounted();
  const skala = Math.max(...rows.map((r) => Number(r.bobot || 0)), 0.01) * BATAS;
  const w = (v) => `${(Math.max(v, 0) / skala) * 100}%`;
  const adaRencana = rows.some((r) => r.rencanaKini != null);
  return (
    <div className="ib kt">
      <div className="kt-kolom" aria-hidden="true">
        <span>Indikator</span><span>Kontribusi terhadap total achievement</span><span className="r">Skor / bobot</span>
      </div>
      <ol className="ib-list">
        {rows.map((r) => {
          const st = statusCapai(r.capai);
          const bobot = Number(r.bobot || 0);
          const rencana = r.rencanaKini == null ? null : Math.min(r.rencanaKini, BATAS) * bobot;
          return (
            <li key={r.kode} className="ib-row">
              <div className="ib-nama">
                <span className="ib-no">{r.nomor}</span>
                <span>
                  <span className="ib-judul">{r.nama}</span>
                  <span className="ib-meta">
                    {nilaiTeks(r.total, r.satuan)} dari {nilaiTeks(r.target, r.satuan)} {r.satuan} · capaian {capaianTeks(r.capai)}
                  </span>
                </span>
              </div>
              <div className="ib-track kt-track" role="img"
                aria-label={`${r.nama}: kontribusi ${pct(r.skor)} dari bobot ${bobotTeks(bobot)}`}>
                <span className="kt-lintas" style={{ width: w(bobot * BATAS) }} />
                <span className="kt-bobot" style={{ width: w(bobot) }} />
                <span className={`ib-fill ${st.k}`} style={{ width: on ? w(r.skor) : 0 }} />
                <span className="ib-target" style={{ left: w(bobot) }} />
                {rencana != null && <span className="ib-plan" style={{ left: w(rencana) }} />}
              </div>
              <div className="ib-nilai">
                <span className="kt-skor"><strong className={`kr-${st.k}`}>{pct(r.skor)}</strong><span> / {bobotTeks(bobot)}</span></span>
                <StatusChip status={st} kecil />
              </div>
            </li>
          );
        })}
      </ol>
      <div className="ib-legend">
        <span><i className="ib-key fill" /> Kontribusi (skor berbobot)</span>
        <span><i className="ib-key target" /> Bobot = skor penuh bila target 100%</span>
        <span><i className="ib-key lintas" /> Maksimum (capaian 125%)</span>
        {adaRencana && <span><i className="ib-key plan" /> Rencana s.d. {bulanKini}</span>}
      </div>
      <p className="kt-rumus">Skor = min(realisasi ÷ target, 125%) × bobot. Total achievement = jumlah skor semua indikator.</p>
    </div>
  );
}
