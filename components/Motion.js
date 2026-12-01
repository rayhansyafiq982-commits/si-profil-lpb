'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function kurangiGerak() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** true satu frame setelah komponen tampil — dipakai supaya batang/meter tumbuh dari 0. */
export function useMounted() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return on;
}

/** Angka yang berjalan halus ke nilai baru (ease-out, ±700 ms). */
export function CountUp({ value, format = (v) => v, duration = 700 }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(target);
  const dari = useRef(0);
  const pertama = useRef(true);

  useEffect(() => {
    if (kurangiGerak()) { setShown(target); return undefined; }
    const awal = pertama.current ? 0 : dari.current;
    pertama.current = false;
    const t0 = performance.now();
    let id;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = awal + (target - awal) * e;
      dari.current = v;
      setShown(v);
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [target, duration]);

  return <>{format(shown)}</>;
}

/**
 * Kontrol segmen dengan penanda yang bergeser halus.
 * options: [{ value, label }]
 */
export function Segmented({ options, value, onChange, small = false, label }) {
  const wrap = useRef(null);
  const [thumb, setThumb] = useState(null);

  useIsoLayoutEffect(() => {
    const el = wrap.current?.querySelector(`[data-val="${value}"]`);
    if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options.length]);

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const el = wrap.current?.querySelector(`[data-val="${value}"]`);
      if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
    });
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [value]);

  return (
    <div ref={wrap} className={`seg ${small ? 'small' : ''}`} role="tablist" aria-label={label}>
      {thumb && <span className="seg-thumb" style={{ transform: `translateX(${thumb.left - 3}px)`, width: thumb.width }} />}
      {options.map((o) => (
        <button key={o.value} data-val={o.value} role="tab" aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Panel yang bisa dibuka-tutup dengan tinggi yang bergerak halus. */
export function Collapse({ open, children }) {
  return (
    <div className={`collapse ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="collapse-inner">{children}</div>
    </div>
  );
}
