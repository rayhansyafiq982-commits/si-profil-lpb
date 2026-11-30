'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import './landing.css';

const PILAR = [
  { ico: 'school', warna: 'a', judul: 'Pelatihan', teks: 'Peningkatan kemampuan pelaku usaha lewat pelatihan yang dicatat per UMKM, dengan kehadiran yang bisa dipindai dari QR kartu mitra.', foot: 'Dicatat dan dilaporkan' },
  { ico: 'support_agent', warna: 'b', judul: 'Pendampingan', teks: 'Pendampingan rutin oleh fasilitator LPB, dengan catatan pendampingan bulanan dan pembaruan omzet usaha.', foot: 'Bersama fasilitator' },
  { ico: 'storefront', warna: 'c', judul: 'Pemasaran', teks: 'Dukungan untuk memperluas pasar produk binaan, dari etalase produk sampai kegiatan promosi bersama.', foot: 'Perluasan pasar' },
  { ico: 'account_balance_wallet', warna: 'd', judul: 'Pembiayaan', teks: 'Pencatatan dukungan pembiayaan bagi UMKM binaan yang siap naik kelas.', foot: 'Menuju mandiri' },
];

const FAQ = [
  { q: 'Bagaimana cara mendaftar sebagai UMKM binaan?', a: 'Tekan tombol "Mulai Formulir Pendaftaran" lalu isi lima langkah: profil usaha, legalitas, produk, kemasan, dan program pelatihan. Isian Anda tersimpan otomatis di perangkat, jadi bisa dilanjutkan bila terputus.' },
  { q: 'Setelah mendaftar, bagaimana saya memperbarui data?', a: 'Di akhir pendaftaran Anda menerima link pribadi dan QR. Buka link itu kapan saja untuk memperbarui data usaha dan mengisi omzet bulan berjalan, tanpa perlu password.' },
  { q: 'Link atau kartu saya hilang, apa yang harus dilakukan?', a: 'Hubungi fasilitator LPB Anda. Fasilitator dapat membagikan ulang link pribadi dan mencetak Kartu Mitra Binaan dengan QR.' },
  { q: 'Siapa yang bisa melihat data usaha saya?', a: 'Data usaha tidak ditampilkan untuk umum. Yang bisa melihatnya hanya tim LPB (mengelola data) dan tim CSR Pama (melihat saja), setelah login.' },
];

export default function LandingPage() {
  const router = useRouter();
  const [tautan, setTautan] = useState('');
  const [galat, setGalat] = useState('');

  function bukaData(e) {
    e.preventDefault();
    const cocok = tautan.match(/\/f\/([^/\s?#]+)\/([^/\s?#]+)/);
    if (!cocok) {
      setGalat('Tempel link pribadi lengkap dari Fasilitator LPB (berisi /f/…).');
      return;
    }
    setGalat('');
    router.push(`/f/${cocok[1]}/${cocok[2]}`);
  }

  return (
    <div className="lp">
      <header className="lp-head">
        <div className="lp-head-in">
          <div className="lp-brand">
            <div className="lp-logo"><img src="/logo-master.png" alt="Logo LPB" /></div>
            <div style={{ minWidth: 0 }}>
              <div className="lp-brand-name">SI-PROFIL <span className="lp-tag">BONTANG</span></div>
              <div className="lp-brand-sub">LPB Pama Bessai Berinta · Mitra Binaan</div>
            </div>
          </div>
          <nav className="lp-nav">
            <a className="on" href="#">Beranda</a>
            <a href="#tentang">Tentang LPB</a>
            <a href="#pembinaan">Metode Pembinaan</a>
            <a href="#faq">Pertanyaan Umum</a>
          </nav>
          <Link href="/admin/login" className="lp-btn-login">
            <span className="ms" style={{ fontSize: 18 }}>login</span>
            Masuk Fasilitator
          </Link>
        </div>
      </header>

      <main className="lp-main">
        <section className="sec" style={{ paddingBottom: 8 }}>
          <div className="wrap">
            <div className="lp-ribbon">
              <div className="lp-ribbon-l">
                <span className="ms" style={{ fontSize: 16, color: 'var(--primary)' }}>verified</span>
                <span>PORTAL RESMI LPB PAMA BESSAI BERINTA</span>
              </div>
              <div className="lp-ribbon-r">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><i className="lp-dot" /> DATA TAHUN 2026</span>
                <span>•</span>
                <span>KOTA BONTANG • KALIMANTAN TIMUR</span>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-hero">
          <div className="lp-blob1" />
          <div className="lp-blob2" />
          <div className="wrap lp-hero-in">
            <div className="lp-emblem">
              <span className="ms" style={{ fontSize: 18, color: 'var(--primary)' }}>account_balance</span>
              <span className="t">SI-PROFIL • LPB Pama Bessai Berinta</span>
              <span className="b">Aktif 2026</span>
            </div>
            <h1 className="lp-h1">Sistem Informasi Profil <em>UMKM Binaan</em></h1>
            <div className="lp-slogan-line"><span /><b>Beri Kail, Bukan Ikan</b><span /></div>
            <p className="lp-sub">
              Satu tempat untuk mencatat profil usaha, legalitas, produk, omzet bulanan, dan program pembinaan UMKM binaan LPB Pama Bessai Berinta di Kota Bontang.
            </p>

            <div className="lp-gate">
              <div className="lp-card big new">
                <div>
                  <div className="lp-pillrow">
                    <span className="lp-pill gold"><span className="ms">how_to_reg</span> Calon Mitra Baru</span>
                  </div>
                  <h2>Daftar sebagai UMKM Baru</h2>
                  <p className="d">Isi data usaha Anda dalam lima langkah. Setelah selesai, Anda menerima link dan QR pribadi untuk memperbarui data kapan saja.</p>
                  <div className="lp-checks">
                    <div><span className="ms">task_alt</span>Profil usaha</div>
                    <div><span className="ms">task_alt</span>Legalitas (PIRT, Halal, BPOM, NIB)</div>
                    <div><span className="ms">task_alt</span>Produk dan kemasan</div>
                    <div><span className="ms">task_alt</span>Program pelatihan</div>
                  </div>
                </div>
                <div>
                  <Link href="/daftar" className="lp-cta">
                    <span>Mulai Formulir Pendaftaran (5 Langkah)</span>
                    <span className="ms">arrow_forward</span>
                  </Link>
                  <div className="lp-hint">Isian tersimpan otomatis di perangkat Anda</div>
                </div>
              </div>

              <div className="lp-card big old">
                <div>
                  <div className="lp-pillrow">
                    <span className="lp-pill teal"><span className="ms">qr_code_scanner</span> Mitra Aktif</span>
                  </div>
                  <h2>Sudah Pernah Terdaftar?</h2>
                  <p className="d">Buka link pribadi dari Fasilitator LPB, atau pindai QR pada Kartu Mitra Binaan, untuk memperbarui data dan omzet bulanan Anda.</p>
                  <form className="lp-token" onSubmit={bukaData}>
                    <label htmlFor="tautan">Tempel Link Pribadi Anda</label>
                    <div className="lp-token-row">
                      <div className="lp-input-wrap">
                        <span className="ms">link</span>
                        <input id="tautan" className="lp-input" value={tautan} onChange={(e) => setTautan(e.target.value)} placeholder="https://…/f/UMKM-001/…" />
                      </div>
                      <button type="submit" className="lp-btn-teal">Buka Data</button>
                    </div>
                    {galat && <div className="lp-err">{galat}</div>}
                  </form>
                  <div className="lp-note">
                    <span className="ms">phone_android</span>
                    <div><b>Dari WhatsApp:</b> klik langsung link yang dikirim Fasilitator LPB. Tidak perlu password.</div>
                  </div>
                </div>
                <div className="lp-lost">
                  <span>Kartu hilang atau lupa link?</span>
                  <span className="k">Hubungi Fasilitator LPB <span className="ms" style={{ fontSize: 16 }}>chevron_right</span></span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="tentang" className="sec">
          <div className="wrap lp-about">
            <div className="lp-about-l">
              <span className="lp-pill gold" style={{ width: 'fit-content' }}><span className="ms">info</span> Tentang Kami</span>
              <h2>Apa itu LPB Pama Bessai Berinta?</h2>
              <p className="d">
                LPB (Lembaga Pengembangan Bisnis) Pama Bessai Berinta adalah lembaga pendamping yang membina pelaku UMKM di Kota Bontang, Kalimantan Timur. Tim fasilitator LPB mendata usaha, mendampingi langsung, dan melaporkan hasil pembinaan kepada tim CSR Pama.
              </p>
              <p className="d">Usaha binaan LPB tersebar di enam sektor:</p>
              <div className="lp-chips">
                {['Padi Organik', 'Kuliner', 'Jahe Merah', 'Rumput Laut', 'Peternakan', 'Kerajinan'].map((x) => <span key={x}>{x}</span>)}
              </div>
            </div>
            <div className="lp-slogan-card">
              <span className="ms" style={{ fontSize: 28, color: 'var(--primary-ct)' }}>phishing</span>
              <div className="k">Prinsip Kami</div>
              <h3>&ldquo;Beri Kail, Bukan Ikan&rdquo;</h3>
              <p>Bantuan sesaat habis dalam sehari. Karena itu LPB membekali pelaku usaha dengan kemampuan, legalitas, dan kebiasaan mencatat usaha, supaya mereka mampu berdiri sendiri dan terus berkembang.</p>
            </div>
          </div>
        </section>

        <section id="pembinaan" className="sec">
          <div className="wrap lp-edit">
            <div className="lp-edit-l">
              <span className="lp-pill teal" style={{ width: 'fit-content' }}><span className="ms">school</span> Metode Pembinaan</span>
              <h2>Seperti Apa Metode Pembinaannya?</h2>
              <p className="d">Pembinaan berjalan bertahap lewat empat jenis program. Setiap keikutsertaan tercatat di profil UMKM, dan tingkat kemandirian usaha dinilai setiap tahun.</p>
              <div className="lp-steps">
                <div className="lp-step"><div className="lp-step-n">1</div><div><b>Daftar</b><span>Isi formulir lima langkah.</span></div></div>
                <div className="lp-step"><div className="lp-step-n">2</div><div><b>Terima link dan QR pribadi</b><span>Dipakai untuk memperbarui data dan mencatat kehadiran.</span></div></div>
                <div className="lp-step"><div className="lp-step-n">3</div><div><b>Perbarui tiap bulan</b><span>Isi omzet bulan berjalan dan ikuti program pembinaan.</span></div></div>
              </div>
              <div className="lp-ladder">
                <div className="lp-ladder-t">Tangga kelas kemandirian</div>
                <div className="lp-ladder-r">
                  {['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'].map((x, i) => <span key={x} style={{ '--i': i }}>{x}</span>)}
                </div>
              </div>
            </div>
            <div className="lp-pillars">
              {PILAR.map((p, i) => (
                <div key={p.judul} className="lp-pillar">
                  <div>
                    <div className={`lp-ico ${p.warna}`}><span className="ms">{p.ico}</span></div>
                    <span className="k">Program 0{i + 1}</span>
                    <h3>{p.judul}</h3>
                    <p>{p.teks}</p>
                  </div>
                  <div className="f" style={{ color: ['var(--primary)', 'var(--secondary)', 'var(--tertiary)', 'var(--on-primary-ct)'][i] }}><i /> {p.foot}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="lp-faq-wrap">
          <div className="lp-faq-head">
            <span className="k">Panduan</span>
            <h2>Pertanyaan Seputar SI-PROFIL</h2>
            <p>Jawaban singkat untuk calon dan pelaku UMKM binaan.</p>
          </div>
          <div className="lp-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary><span>{f.q}</span><span className="ms">expand_more</span></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lp-portal">
          <div className="lp-portal-in">
            <div className="lp-portal-l">
              <div className="lp-portal-ico"><span className="ms" style={{ fontSize: 22 }}>admin_panel_settings</span></div>
              <div>
                <h4>Portal Khusus Fasilitator dan Pengelola LPB</h4>
                <p>Kelola data UMKM, catat program, dan lihat rekap serta statistik pembinaan.</p>
              </div>
            </div>
            <Link href="/admin/login" className="lp-portal-btn">
              <span className="ms" style={{ fontSize: 18 }}>lock</span>
              Masuk sebagai Fasilitator
            </Link>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="wrap lp-foot-in">
          <div>
            <div className="lp-foot-name">SI-PROFIL</div>
            <h5>Lembaga Pengembangan Bisnis (LPB) Pama Bessai Berinta</h5>
            <p style={{ maxWidth: 440 }}>Sistem informasi untuk mendata dan mendampingi UMKM binaan di Kota Bontang, Kalimantan Timur.</p>
          </div>
          <div>
            <h5>Tautan</h5>
            <nav>
              <Link href="/daftar">Daftar UMKM Baru</Link>
              <a href="#pembinaan">Program Pembinaan</a>
              <a href="#faq">Pertanyaan Umum</a>
              <Link href="/admin/login">Masuk Fasilitator</Link>
            </nav>
          </div>
          <div>
            <h5>Bantuan</h5>
            <p>Untuk link pribadi, kartu mitra, atau kendala data, hubungi Fasilitator LPB yang mendampingi Anda.</p>
          </div>
        </div>
        <div className="wrap lp-foot-bottom">© 2026 LPB Pama Bessai Berinta · Bontang, Kalimantan Timur</div>
      </footer>
    </div>
  );
}
