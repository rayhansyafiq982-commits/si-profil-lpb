// Logo mitra pendukung program: PAMA, Yayasan Astra (YDBA) dan SATU Indonesia.
// Tinggi tiap logo diatur terpisah supaya bobot visualnya seimbang
// (Yayasan Astra berbentuk tulisan memanjang, dua lainnya berbentuk lambang).
const LOGO = [
  { src: 'pama', alt: 'PAMA, member of ASTRA', w: 125, h: 160, tinggi: 64 },
  { src: 'yayasan-astra', alt: 'Yayasan Astra, Yayasan Dharma Bhakti Astra', w: 276, h: 53, tinggi: 34 },
  { src: 'satu-indonesia', alt: 'SATU Indonesia, Semangat Astra Terpadu untuk Indonesia', w: 315, h: 160, tinggi: 64 },
];

export default function MitraLogos({ label = 'Didukung oleh', kecil = false, className = '' }) {
  const skala = kecil ? 0.78 : 1;
  return (
    <div className={`mitra ${kecil ? 'mitra-kecil' : ''} ${className}`}>
      {label && <span className="mitra-label">{label}</span>}
      <ul className="mitra-list">
        {LOGO.map((l) => {
          const h = Math.round(l.tinggi * skala);
          const w = Math.round((l.w / l.h) * h);
          return (
            <li key={l.src}>
              <picture>
                <source srcSet={`/mitra/${l.src}.webp`} type="image/webp" />
                <img src={`/mitra/${l.src}.png`} alt={l.alt} width={w} height={h} loading="lazy" decoding="async" />
              </picture>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
