import Link from 'next/link';
import Icon from './Icon';
import MitraLogos from './MitraLogos';
import '../app/profil-form.css';

// Kerangka halaman publik untuk formulir profil UMKM (Daftar & Link Pribadi):
// header tetap dengan logo + tautan kembali, lalu kolom isi yang sempit.
export default function ProfilShell({ children, backHref = '/', backLabel = 'Beranda' }) {
  return (
    <div className="pf">
      <a href="#isi" className="skip-link">Lewati ke isi</a>
      <header className="pf-head">
        <div className="pf-head-in">
          <Link href="/" className="pf-brand" aria-label="SI-PROFIL, ke beranda">
            <span className="pf-logo"><img src="/logo-master.png" alt="" /></span>
            <span style={{ minWidth: 0 }}>
              <span className="pf-brand-name" style={{ display: 'block' }}>SI-PROFIL</span>
              <span className="pf-brand-sub" style={{ display: 'block' }}>LPB Pama Bessai Berinta · Mitra Binaan</span>
            </span>
          </Link>
          {backHref && (
            <Link href={backHref} className="pf-back">
              <Icon name="kembali" size={16} /> {backLabel}
            </Link>
          )}
        </div>
      </header>
      <main className="pf-main" id="isi" tabIndex={-1}>{children}</main>
      <footer className="pf-foot">
        <MitraLogos kecil />
        <p>© 2026 LPB Pama Bessai Berinta · Bontang, Kalimantan Timur</p>
      </footer>
    </div>
  );
}
