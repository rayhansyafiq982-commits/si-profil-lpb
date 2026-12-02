import Link from 'next/link';
import Icon from './Icon';
import '../app/profil-form.css';

// Kerangka halaman publik untuk formulir profil UMKM (Daftar & Link Pribadi):
// header tetap dengan logo + tautan kembali, lalu kolom isi yang sempit.
export default function ProfilShell({ children, backHref = '/', backLabel = 'Beranda' }) {
  return (
    <div className="pf">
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
      <main className="pf-main">{children}</main>
    </div>
  );
}
