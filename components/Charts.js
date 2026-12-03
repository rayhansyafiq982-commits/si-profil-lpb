'use client';

import { useEffect, useRef, useState } from 'react';
import { BULAN, rupiahSumbu, rupiah } from '../lib/format';
import { useMounted } from './Motion';

// Lebar wadah, supaya SVG digambar sesuai ukuran asli (teks tidak ikut melar).
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

// Kurva halus yang tidak "melampaui" data (monotone cubic, Fritsch–Carlson).
function kurva(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const n = pts.length;
  const dx = [], dy = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b;
    if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i][0] + dx[i] / 3, c1y = pts[i][1] + (t[i] * dx[i]) / 3;
    const c2x = pts[i + 1][0] - dx[i] / 3, c2y = pts[i + 1][1] - (t[i + 1] * dx[i]) / 3;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
  }
  return d;
}

// Pecah deret menjadi potongan bersambung (null = putus).
function potongan(values) {
  const runs = [];
  let cur = [];
  values.forEach((v, i) => {
    if (v == null) { if (cur.length) runs.push(cur); cur = []; } else cur.push(i);
  });
  if (cur.length) runs.push(cur);
  return runs;
}

/**
 * Grafik garis bulanan (Jan–Des). Satu sumbu saja.
 * series: [{ name, values: number[12] (null = belum ada data), color, area? }]
 */
export function LineChart({ series, height = 260, format = rupiahSumbu, formatTooltip = rupiah, unitLabel = 'Rupiah', max }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const pad = { l: 52, r: 16, t: 22, b: 30 };
  const sempit = width > 0 && width < 520;
  const iw = Math.max(0, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const dataMax = Math.max(...series.flatMap((s) => s.values.filter((v) => v != null)), 0);
  const maxVal = max && dataMax <= max ? max : niceMax(Math.max(1, dataMax));
  const x = (i) => pad.l + (iw * i) / 11;
  const y = (v) => pad.t + ih - (v / maxVal) * ih;
  const langkah = max ? 5 : 4;
  const ticks = Array.from({ length: langkah + 1 }, (_, k) => (k / langkah) * maxVal);
  const kunci = series.map((s) => s.values.join(',')).join('|') + width;
  const gid = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - pad.l) / iw) * 11);
    setHover(i >= 0 && i <= 11 && series.some((s) => s.values[i] != null) ? i : null);
  }

  return (
    <div ref={ref} className="line-chart" style={{ position: 'relative', width: '100%', minHeight: height }}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img"
          aria-label={`Grafik garis: ${series.map((s) => s.name).join(' dan ')}`}>
          <defs>
            {series.filter((s) => s.area).map((s) => (
              <linearGradient key={s.name} id={`${gid}-${s.name}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((t, k) => (
            <g key={k}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" strokeDasharray={k === 0 ? undefined : '3 4'} />
              <text x={pad.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="chart-tick">{format(t)}</text>
            </g>
          ))}
          <text x={0} y={10} className="chart-tick">{unitLabel}</text>
          {BULAN.map((b, i) => ((sempit && i % 2) ? null : (
            <text key={b} x={x(i)} y={height - 8} textAnchor="middle" className={`chart-tick ${hover === i ? 'on' : ''}`}>{b}</text>
          )))}
          <line className="chart-cross" x1={0} x2={0} y1={pad.t} y2={pad.t + ih}
            style={{ transform: `translateX(${hover != null ? x(hover) : 0}px)`, opacity: hover != null ? 1 : 0 }} />
          <g key={kunci}>
            {series.map((s) => potongan(s.values).map((run, k) => {
              const pts = run.map((i) => [x(i), y(s.values[i])]);
              const d = kurva(pts);
              return (
                <g key={s.name + k}>
                  {s.area && pts.length > 1 && (
                    <path className="chart-area" d={`${d} L${pts[pts.length - 1][0]},${pad.t + ih} L${pts[0][0]},${pad.t + ih} Z`} fill={`url(#${gid}-${s.name})`} />
                  )}
                  <path className="chart-line" pathLength="1" d={d} fill="none" stroke={s.color} strokeWidth={s.area ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            }))}
          </g>
          {series.map((s) => s.values.map((v, i) => (v == null ? null : (
            <circle key={s.name + i} className="chart-dot" cx={x(i)} cy={y(v)} r={hover === i ? 5 : 0} fill={s.color} stroke="var(--paper)" strokeWidth="2" />
          ))))}
        </svg>
      )}
      {width > 0 && (
        <div className={`chart-tooltip ${hover != null ? 'show' : ''}`}
          style={{ transform: `translate(${hover != null ? Math.min(x(hover) + 14, width - 200) : 0}px, 8px)` }}>
          <div className="chart-tooltip-title">{hover != null ? BULAN[hover] : ''}</div>
          {series.map((s) => (
            <div key={s.name} className="chart-tooltip-row">
              <span className="chart-key" style={{ background: s.color }} />
              <span style={{ flex: 1 }}>{s.name}</span>
              <strong>{hover == null || s.values[hover] == null ? '–' : formatTooltip(s.values[hover])}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Legend({ items }) {
  return (
    <div className="chart-legend">
      {items.map((it) => (
        <span key={it.label} className="chart-legend-item">
          <span className="chart-key" style={{ background: it.color }} />{it.label}
        </span>
      ))}
    </div>
  );
}

/** Meter capaian: nilai terhadap target (fill = capaian, track = langkah lebih terang). */
export function Meter({ value, target, label }) {
  const on = useMounted();
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const lewat = target > 0 && value >= target;
  return (
    <div className="meter" title={label}>
      <div className={`meter-fill ${lewat ? 'done' : ''}`} style={{ width: `${on ? pct : 0}%` }} />
    </div>
  );
}

/**
 * Batang bertumpuk horizontal untuk satu kesatuan (mis. sebaran kelas kemandirian).
 * parts: [{ label, value, color }] — urutan dipertahankan.
 */
export function SegmentedBar({ parts, height = 14 }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const [hover, setHover] = useState(null);
  const on = useMounted();
  if (total === 0) return <div className="muted" style={{ fontSize: 12.5 }}>Belum ada penilaian.</div>;
  return (
    <div style={{ position: 'relative' }}>
      <div className="seg-bar" style={{ height }}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} style={{ flexGrow: on ? p.value : 0.0001, background: p.color }}
            onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} />
        ))}
      </div>
      {hover && (
        <div className="chart-tooltip show" style={{ top: height + 6, left: 0 }}>
          <div className="chart-tooltip-row">
            <span className="chart-key" style={{ background: hover.color }} />
            <span style={{ flex: 1 }}>{hover.label}</span>
            <strong>{hover.value} UMKM ({Math.round((hover.value / total) * 100)}%)</strong>
          </div>
        </div>
      )}
    </div>
  );
}

/** Daftar batang horizontal satu warna, nilai di ujung. */
export function BarList({ items, max, format = (v) => v, color = 'var(--chart-1)' }) {
  const m = max || Math.max(1, ...items.map((i) => i.value));
  const on = useMounted();
  return (
    <div className="bar-list">
      {items.map((it) => (
        <div key={it.label} className="bar-list-row" title={`${it.label}: ${format(it.value)}`}>
          <span className="bar-list-label">{it.label}</span>
          <div className="bar-list-track">
            <div className="bar-list-fill" style={{ width: `${on ? (it.value / m) * 100 : 0}%`, background: color }} />
          </div>
          <span className="bar-list-value">{format(it.value)}</span>
        </div>
      ))}
    </div>
  );
}
