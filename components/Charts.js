'use client';

import { useEffect, useRef, useState } from 'react';
import { BULAN, rupiahSumbu, rupiah } from '../lib/format';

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

/**
 * Grafik garis bulanan (Jan–Des). Satu sumbu saja.
 * series: [{ name, values: number[12] (null = belum ada data), color, muted? }]
 */
export function LineChart({ series, height = 260, format = rupiahSumbu, formatTooltip = rupiah, unitLabel = 'Rupiah' }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const pad = { l: 52, r: 16, t: 22, b: 30 };
  const sempit = width > 0 && width < 520;
  const iw = Math.max(0, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const maxVal = niceMax(Math.max(1, ...series.flatMap((s) => s.values.filter((v) => v != null))));
  const x = (i) => pad.l + (iw * i) / 11;
  const y = (v) => pad.t + ih - (v / maxVal) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxVal);

  function path(values) {
    let d = '';
    let pen = false;
    values.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
      pen = true;
    });
    return d;
  }

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - pad.l) / iw) * 11);
    setHover(i >= 0 && i <= 11 ? i : null);
  }

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%' }}>
      {width > 0 && (
        <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img"
          aria-label={`Grafik garis: ${series.map((s) => s.name).join(' dan ')}`}>
          {ticks.map((t, k) => (
            <g key={k}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
              <text x={pad.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="chart-tick">{format(t)}</text>
            </g>
          ))}
          <text x={0} y={10} className="chart-tick">{unitLabel}</text>
          {BULAN.map((b, i) => ((sempit && i % 2) ? null : (
            <text key={b} x={x(i)} y={height - 8} textAnchor="middle" className="chart-tick">{b}</text>
          )))}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--ink-faint)" strokeWidth="1" />}
          {series.map((s) => (
            <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.map((s) => s.values.map((v, i) => (v == null ? null : (
            <circle key={s.name + i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 3.5} fill={s.color} stroke="var(--paper)" strokeWidth="2" />
          ))))}
        </svg>
      )}
      {hover != null && width > 0 && (
        <div className="chart-tooltip" style={{ left: Math.min(x(hover) + 12, width - 190), top: 8 }}>
          <div className="chart-tooltip-title">{BULAN[hover]}</div>
          {series.map((s) => (
            <div key={s.name} className="chart-tooltip-row">
              <span className="chart-key" style={{ background: s.color }} />
              <span style={{ flex: 1 }}>{s.name}</span>
              <strong>{s.values[hover] == null ? '–' : formatTooltip(s.values[hover])}</strong>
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
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const lewat = target > 0 && value >= target;
  return (
    <div className="meter" title={label}>
      <div className={`meter-fill ${lewat ? 'done' : ''}`} style={{ width: `${pct}%` }} />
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
  if (total === 0) return <div className="muted" style={{ fontSize: 12.5 }}>Belum ada penilaian.</div>;
  return (
    <div style={{ position: 'relative' }}>
      <div className="seg-bar" style={{ height }}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} style={{ flex: p.value, background: p.color }}
            onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} />
        ))}
      </div>
      {hover && (
        <div className="chart-tooltip" style={{ position: 'absolute', top: height + 6, left: 0 }}>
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
  return (
    <div className="bar-list">
      {items.map((it) => (
        <div key={it.label} className="bar-list-row" title={`${it.label}: ${format(it.value)}`}>
          <span className="bar-list-label">{it.label}</span>
          <div className="bar-list-track">
            <div className="bar-list-fill" style={{ width: `${(it.value / m) * 100}%`, background: color }} />
          </div>
          <span className="bar-list-value">{format(it.value)}</span>
        </div>
      ))}
    </div>
  );
}
