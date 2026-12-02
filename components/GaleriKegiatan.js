'use client';

import { useRef, useState, useEffect, useCallback } from 'react';

// Foto dokumentasi kegiatan 2026 dari Google Drive LPB, dipilih per sektor.
// Sudah dikonversi ke WebP dan data lokasi (GPS/EXIF) sudah dihapus.
// `besar` = lebar versi besar (untuk layar tajam dan tampilan penuh).
// `bentuk`: 'tegak' memakai dua baris di grid, 'lebar' memakai dua kolom.
export const FOTO_KEGIATAN = [
  { file: 'rumput-laut-panen', besar: 1200, w: 1200, h: 1600, bentuk: 'tegak', sektor: 'Rumput Laut', judul: 'Panen rumput laut bersama manajemen PAMA dan IMM', ket: 'Tihi-Tihi, Bontang · 2026' },
  { file: 'padi-kompos', besar: 1600, w: 1600, h: 1200, bentuk: 'lebar', pos: 'center 30%', sektor: 'Padi Organik', judul: 'Membuat pupuk kompos bersama kelompok tani', ket: 'Mei 2026' },
  { file: 'jahe-lahan', besar: 1200, w: 1200, h: 1600, bentuk: 'tegak', sektor: 'Jahe Merah', judul: 'Lahan jahe merah petani binaan', ket: 'Mei 2026' },
  { file: 'horti-semai', besar: 1156, w: 1156, h: 868, bentuk: 'lebar', pos: 'center 55%', sektor: 'Hortikultura', judul: 'Pelatihan menyemai bibit', ket: 'Juni 2026' },
  { file: 'peternakan-kurban', kecil: 720, besar: 720, w: 720, h: 1280, bentuk: 'tegak', sektor: 'Peternakan', judul: 'Pemasaran hewan kurban dari peternak binaan', ket: '2026' },
  { file: 'pemasaran-erafresh', besar: 1600, w: 1600, h: 1201, bentuk: 'lebar', pos: 'center 12%', sektor: 'Pemasaran', judul: 'Amplang UMKM binaan masuk ke Era Fresh', ket: 'Mei 2026' },
  { file: 'jahe-panen', besar: 1280, w: 1280, h: 960, sektor: 'Jahe Merah', judul: 'Panen jahe merah', ket: 'Mei 2026' },
  { file: 'pelatihan-bm', besar: 1600, w: 1600, h: 1201, bentuk: 'lebar', pos: 'center 40%', sektor: 'Pelatihan', judul: 'Pelatihan Basic Mentality untuk pelaku UMKM', ket: 'Mei 2026' },
  { file: 'aren-sertifikasi', kecil: 608, besar: 608, w: 608, h: 435, sektor: 'Gula Aren', judul: 'Pendampingan sertifikasi organik aren bersama LSO INOFICE', ket: 'Kandolo, Teluk Pandan · Oktober 2026' },
];

const src = (f, w) => `/kegiatan/${f}-${w}.webp`;
const kecil = (f) => f.kecil || 800;
const srcSet = (f) => (kecil(f) === f.besar ? `${src(f.file, f.besar)} ${f.besar}w` : `${src(f.file, kecil(f))} ${kecil(f)}w, ${src(f.file, f.besar)} ${f.besar}w`);

export default function GaleriKegiatan() {
  const dialogRef = useRef(null);
  const pembukaRef = useRef(null);
  const [aktif, setAktif] = useState(null);

  const buka = (i, el) => {
    pembukaRef.current = el;
    setAktif(i);
    dialogRef.current?.showModal();
  };
  const tutup = useCallback(() => dialogRef.current?.close(), []);
  const geser = useCallback((arah) => setAktif((i) => (i + arah + FOTO_KEGIATAN.length) % FOTO_KEGIATAN.length), []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return undefined;
    // Saat dialog tertutup (Esc, tombol Tutup, klik latar), fokus kembali ke foto yang dibuka.
    const onClose = () => { setAktif(null); pembukaRef.current?.focus(); };
    const onKey = (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); geser(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); geser(-1); }
    };
    d.addEventListener('close', onClose);
    d.addEventListener('keydown', onKey);
    return () => { d.removeEventListener('close', onClose); d.removeEventListener('keydown', onKey); };
  }, [geser]);

  const f = aktif != null ? FOTO_KEGIATAN[aktif] : null;

  return (
    <>
      <ul className="lp-galeri" aria-label="Foto dokumentasi kegiatan">
        {FOTO_KEGIATAN.map((foto, i) => (
          <li key={foto.file} className={`lp-galeri-item ${foto.bentuk || ''}`}>
            <button type="button" className="lp-galeri-btn" onClick={(e) => buka(i, e.currentTarget)}
              aria-label={`Perbesar foto: ${foto.judul}`}>
              <img
                src={src(foto.file, kecil(foto))} srcSet={srcSet(foto)}
                sizes="(max-width: 640px) 50vw, (max-width: 1100px) 34vw, 300px"
                width={foto.w} height={foto.h} alt="" loading="lazy" decoding="async"
                style={foto.pos ? { objectPosition: foto.pos } : undefined}
              />
              <span className="lp-galeri-cap">
                <span className="lp-galeri-sektor">{foto.sektor}</span>
                <span className="lp-galeri-judul">{foto.judul}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog ref={dialogRef} className="lp-lightbox" aria-labelledby="lb-judul" onClick={(e) => { if (e.target === dialogRef.current) tutup(); }}>
        {f && (
          <figure>
            <img src={src(f.file, f.besar)} width={f.w} height={f.h} alt={f.judul} />
            <figcaption>
              <span className="lp-galeri-sektor">{f.sektor}</span>
              <strong id="lb-judul">{f.judul}</strong>
              {f.ket && <span className="lb-ket">{f.ket}</span>}
              <span className="lb-hitung" aria-live="polite">{aktif + 1} dari {FOTO_KEGIATAN.length}</span>
            </figcaption>
          </figure>
        )}
        <div className="lb-nav">
          <button type="button" onClick={() => geser(-1)} aria-label="Foto sebelumnya"><span className="ms" aria-hidden="true">arrow_back</span></button>
          <button type="button" onClick={() => geser(1)} aria-label="Foto berikutnya"><span className="ms" aria-hidden="true">arrow_forward</span></button>
          <button type="button" className="lb-tutup" onClick={tutup}><span className="ms" aria-hidden="true">close</span> Tutup</button>
        </div>
      </dialog>
    </>
  );
}
