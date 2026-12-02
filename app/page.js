'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import './landing.css';
import MitraLogos from '../components/MitraLogos';
import GaleriKegiatan from '../components/GaleriKegiatan';

const BAGIAN = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'tentang', label: 'Tentang LPB' },
  { id: 'pembinaan', label: 'Metode Pembinaan' },
  { id: 'kegiatan', label: 'Kegiatan' },
  { id: 'faq', label: 'Pertanyaan Umum' },
];

const PILAR = [
  { ico: 'school', warna: 'a', judul: 'Pelatihan', teks: 'Peningkatan kemampuan pelaku usaha lewat pelatihan yang dicatat per UMKM, dengan kehadiran yang bisa dipindai dari QR kartu mitra.', foot: 'Dicatat dan dilaporkan' },
  { ico: 'support_agent', warna: 'b', judul: 'Pendampingan', teks: 'Pendampingan rutin oleh fasilitator LPB, dengan catatan pendampingan bulanan dan pembaruan omzet usaha.', foot: 'Bersama fasilitator' },
  { ico: 'storefront', warna: 'c', judul: 'Pemasaran', teks: 'Dukungan untuk memperluas pasar produk binaan, dari etalase produk sampai kegiatan promosi bersama.', foot: 'Perluasan pasar' },
  { ico: 'account_balance_wallet', warna: 'd', judul: 'Pembiayaan', teks: 'Pencatatan dukungan pembiayaan bagi UMKM binaan yang siap naik kelas.', foot: 'Menuju mandiri' },
];
const WARNA_FOOT = ['var(--primary)', 'var(--secondary)', 'var(--tertiary)', 'var(--on-primary-ct)'];

const FAQ = [
  { q: 'Bagaimana cara mendaftar sebagai UMKM binaan?', a: 'Tekan tombol "Mulai Formulir Pendaftaran" lalu isi lima langkah: profil usaha, legalitas, produk, kemasan, dan program pelatihan. Isian Anda tersimpan otomatis di perangkat, jadi bisa dilanjutkan bila terputus.' },
  { q: 'Setelah mendaftar, bagaimana saya memperbarui data?', a: 'Di akhir pendaftaran Anda menerima link pribadi dan QR. Buka link itu kapan saja untuk memperbarui data usaha dan mengisi omzet bulan berjalan, tanpa perlu password.' },
  { q: 'Link atau kartu saya hilang, apa yang harus dilakukan?', a: 'Hubungi fasilitator LPB Anda. Fasilitator dapat membagikan ulang link pribadi dan mencetak Kartu Mitra Binaan dengan QR.' },
  { q: 'Siapa yang bisa melihat data usaha saya?', a: 'Data usaha tidak ditampilkan untuk umum. Yang bisa melihatnya hanya tim LPB (mengelola data) dan tim CSR Pama (melihat saja), setelah login.' },
];

export default function LandingPage() {
  const [aktif, setAktif] = useState('beranda');

  // Menu atas mengikuti bagian yang sedang dibaca
  useEffect(() => {
    const elemen = BAGIAN.map((b) => document.getElementById(b.id)).filter(Boolean);
    const pengamat = new IntersectionObserver(
      (entri) => {
        entri.forEach((e) => { if (e.isIntersecting) setAktif(e.target.id); });
      },
      { rootMargin: '-35% 0px -60% 0px', threshold: 0 }
    );
    elemen.forEach((el) => pengamat.observe(el));
    return () => pengamat.disconnect();
  }, []);

  return (
    <div className="lp">
      <a href="#isi" className="skip-link">Lewati ke isi</a>
      <header className="lp-head">
        <div className="wrap">
          <a href="#beranda" className="lp-brand">
            <div className="lp-logo"><img src="/logo-master.png" alt="Logo LPB" /></div>
            <div style={{ minWidth: 0 }}>
              <div className="lp-brand-name">SI-PROFIL <span className="lp-tag">BONTANG</span></div>
              <div className="lp-brand-sub">LPB Pama Bessai Berinta · Mitra Binaan</div>
            </div>
          </a>
          <nav className="lp-nav">
            {BAGIAN.map((b) => (
              <a key={b.id} href={`#${b.id}`} className={aktif === b.id ? 'on' : ''} onClick={() => setAktif(b.id)}>{b.label}</a>
            ))}
          </nav>
          <Link href="/admin/login" className="lp-btn-login">
            <span className="ms" aria-hidden="true">login</span>
            <span className="lp-login-panjang">Masuk Fasilitator</span>
            <span className="lp-login-pendek">Masuk</span>
          </Link>
        </div>
      </header>

      <main className="lp-main" id="isi" tabIndex={-1}>
        <section id="beranda" className="lp-hero">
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

            <div className="lp-reg">
              <span className="lp-pill gold"><span className="ms">how_to_reg</span> Calon Mitra Baru</span>
              <h2>Daftar sebagai UMKM Baru</h2>
              <p className="d">Isi data usaha Anda dalam lima langkah. Setelah selesai, Anda menerima link dan QR pribadi untuk memperbarui data kapan saja.</p>
              <div className="lp-checks">
                <div><span className="ms">task_alt</span>Profil usaha</div>
                <div><span className="ms">task_alt</span>Legalitas (PIRT, Halal, BPOM, NIB)</div>
                <div><span className="ms">task_alt</span>Produk dan kemasan</div>
                <div><span className="ms">task_alt</span>Program pelatihan</div>
              </div>
              <Link href="/daftar" className="lp-cta">
                <span>Mulai Formulir Pendaftaran (5 Langkah)</span>
                <span className="ms">arrow_forward</span>
              </Link>
              <div className="lp-hint">Isian tersimpan otomatis di perangkat Anda</div>
            </div>
          </div>
        </section>

        <section className="lp-mitra" aria-label="Mitra pendukung">
          <div className="wrap">
            <MitraLogos />
          </div>
        </section>

        <section id="tentang" className="sec" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="lp-head-block">
              <span className="lp-pill gold"><span className="ms">info</span> Tentang Kami</span>
              <h2>Apa itu LPB Pama Bessai Berinta?</h2>
            </div>
            <div className="lp-about">
              <div className="lp-about-l">
                <p>
                  LPB (Lembaga Pengembangan Bisnis) Pama Bessai Berinta adalah lembaga pendamping yang membina pelaku UMKM di Kota Bontang, Kalimantan Timur. Tim fasilitator LPB mendata usaha, mendampingi langsung, dan melaporkan hasil pembinaan kepada tim CSR Pama.
                </p>
                <div className="lbl">Enam sektor binaan</div>
                <div className="lp-chips">
                  {['Padi Organik', 'Kuliner', 'Jahe Merah', 'Rumput Laut', 'Peternakan', 'Kerajinan'].map((x) => <span key={x}>{x}</span>)}
                </div>
              </div>
              <div className="lp-slogan-card">
                <span className="ms" style={{ fontSize: 30, color: 'var(--primary-ct)' }}>phishing</span>
                <div className="k">Prinsip Kami</div>
                <h3>&ldquo;Beri Kail, Bukan Ikan&rdquo;</h3>
                <p>Bantuan sesaat habis dalam sehari. Karena itu LPB membekali pelaku usaha dengan kemampuan, legalitas, dan kebiasaan mencatat usaha, supaya mereka mampu berdiri sendiri dan terus berkembang.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="pembinaan" className="sec lp-band">
          <div className="wrap">
            <div className="lp-head-block">
              <span className="lp-pill teal"><span className="ms">school</span> Metode Pembinaan</span>
              <h2>Seperti Apa Metode Pembinaannya?</h2>
              <p>Pembinaan berjalan bertahap lewat empat jenis program. Setiap keikutsertaan tercatat di profil UMKM, dan tingkat kemandirian usaha dinilai setiap tahun.</p>
            </div>
            <div className="lp-pillars">
              {PILAR.map((p, i) => (
                <div key={p.judul} className="lp-pillar">
                  <div className={`lp-ico ${p.warna}`}><span className="ms">{p.ico}</span></div>
                  <span className="k">Program 0{i + 1}</span>
                  <h3>{p.judul}</h3>
                  <p>{p.teks}</p>
                  <div className="f" style={{ color: WARNA_FOOT[i] }}><i /> {p.foot}</div>
                </div>
              ))}
            </div>
            <div className="lp-flow">
              <div className="lp-box">
                <h4>Alur keikutsertaan</h4>
                <div className="lp-steps">
                  <div className="lp-step"><div className="lp-step-n">1</div><div><b>Daftar</b><span>Isi formulir lima langkah.</span></div></div>
                  <div className="lp-step"><div className="lp-step-n">2</div><div><b>Terima link dan QR pribadi</b><span>Dipakai untuk memperbarui data dan mencatat kehadiran.</span></div></div>
                  <div className="lp-step"><div className="lp-step-n">3</div><div><b>Perbarui tiap bulan</b><span>Isi omzet bulan berjalan dan ikuti program pembinaan.</span></div></div>
                </div>
              </div>
              <div className="lp-box">
                <h4>Tangga kelas kemandirian</h4>
                <p className="cap">Dinilai setiap tahun, dari Pemula hingga Mandiri.</p>
                <div className="lp-ladder-r">
                  {['Pemula', 'Madya', 'Pra Mandiri', 'Mandiri'].map((x, i) => <span key={x} style={{ '--i': i }}>{x}</span>)}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="kegiatan" className="sec">
          <div className="wrap">
            <div className="lp-head-block">
              <span className="lp-pill gold"><span className="ms">photo_camera</span> Dokumentasi</span>
              <h2>Kegiatan di Lapangan</h2>
              <p>Kegiatan pelatihan, pendampingan, dan pemasaran bersama UMKM binaan di Bontang dan Kutai Timur sepanjang 2026. Ketuk foto untuk melihat lebih besar.</p>
            </div>
            <GaleriKegiatan />
          </div>
        </section>

        <section id="faq" className="sec">
          <div className="wrap lp-faq-wrap">
            <div className="lp-head-block">
              <span className="lp-pill gold"><span className="ms">help</span> Panduan</span>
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
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="wrap lp-foot-in">
          <div>
            <div className="lp-foot-name">SI-PROFIL</div>
            <h5>Lembaga Pengembangan Bisnis (LPB) Pama Bessai Berinta</h5>
            <p style={{ maxWidth: 420 }}>Sistem informasi untuk mendata dan mendampingi UMKM binaan di Kota Bontang, Kalimantan Timur.</p>
          </div>
          <div>
            <h5>Tautan</h5>
            <nav>
              <Link href="/daftar">Daftar UMKM Baru</Link>
              <a href="#pembinaan">Metode Pembinaan</a>
              <a href="#faq">Pertanyaan Umum</a>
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
