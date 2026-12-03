'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { RoleProvider } from '../../lib/RoleContext';
import Icon from '../../components/Icon';

const MENU = [
  {
    grup: 'Laporan',
    items: [
      { href: '/admin/dashboard', label: 'Dashboard', icon: 'ringkasan' },
      { href: '/admin/kpi', label: 'KPI', icon: 'target' },
      { href: '/admin/pica', label: 'PICA', icon: 'catatan' },
      { href: '/admin/statistik', label: 'Statistik', icon: 'statistik' },
      { href: '/admin/wilayah', label: 'Rekap Wilayah', icon: 'wilayah' },
    ],
  },
  {
    grup: 'Data',
    items: [
      { href: '/admin', label: 'Data UMKM', icon: 'umkm', exact: true },
      { href: '/admin/program', label: 'Program', icon: 'program' },
    ],
  },
];

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [namaProfil, setNamaProfil] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  // Menu samping bisa diciutkan jadi ikon saja (layar lebar); pilihan diingat di browser ini.
  const [ciut, setCiut] = useState(false);
  useEffect(() => {
    try { setCiut(localStorage.getItem('sidebar-ciut') === '1'); } catch {}
  }, []);
  function toggleCiut() {
    setCiut((v) => {
      try { localStorage.setItem('sidebar-ciut', v ? '0' : '1'); } catch {}
      return !v;
    });
  }

  useEffect(() => {
    if (pathname === '/admin/login') { setChecking(false); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push('/admin/login?redirect=' + pathname);
        setChecking(false);
        return;
      }
      setUser(data.session.user);
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, nama')
        .eq('id', data.session.user.id)
        .single();
      setRole(profile?.role || 'viewer'); // kalau profil tidak ketemu, anggap paling aman: viewer
      setNamaProfil(profile?.nama || '');
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session && pathname !== '/admin/login') router.push('/admin/login');
    });
    return () => listener.subscription.unsubscribe();
  }, [pathname]);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  async function logout() {
    await supabase.auth.signOut();
    router.push('/admin/login');
  }

  if (pathname === '/admin/login') return children;
  if (checking) return <div className="app-loading">Memeriksa sesi…</div>;
  if (!user) return null;

  const isAdmin = role === 'admin';
  const isViewer = role === 'viewer';
  const tampilNama = namaProfil || (user?.email || '').split('@')[0];
  const inisial = (tampilNama || '?').trim().charAt(0).toUpperCase();

  function aktif(item) {
    return item.exact ? pathname === item.href : pathname.startsWith(item.href);
  }

  return (
    <div className={`app-shell ${ciut ? 'side-ciut' : ''}`}>
      <a href="#isi" className="skip-link no-print">Lewati ke isi</a>
      {/* Top bar khusus layar kecil */}
      <div className="no-print app-topbar">
        <button className="app-burger" onClick={() => setMenuOpen(true)} aria-label="Buka menu"><Icon name="menu" size={22} /></button>
        <span className="app-topbar-title">SI-PROFIL</span>
      </div>
      {menuOpen && <div className="no-print app-backdrop" onClick={() => setMenuOpen(false)} />}

      <aside className={`no-print app-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="side-brand">
          <img src="/logo-master.png" alt="Logo LPB" />
          <div className="side-brand-teks">
            <div className="side-brand-name">SI-PROFIL</div>
            <div className="side-brand-sub">{isViewer ? 'Portal CSR PAMA' : 'Dashboard Fasilitator'}</div>
          </div>
        </div>
        <button type="button" className="side-ciut-btn" onClick={toggleCiut} aria-pressed={ciut}
          aria-label={ciut ? 'Tampilkan menu' : 'Sembunyikan menu'} title={ciut ? 'Tampilkan menu' : 'Sembunyikan menu'}>
          <Icon name={ciut ? 'chevron' : 'kembali'} size={16} />
          <span className="side-label">Sembunyikan menu</span>
        </button>

        {MENU.map((g) => (
          <div key={g.grup}>
            <div className="side-group">{g.grup}</div>
            <nav className="side-nav">
              {g.items.map((item) => (
                <Link key={item.href} href={item.href} className={`side-link ${aktif(item) ? 'active' : ''}`} aria-current={aktif(item) ? 'page' : undefined}
                  title={ciut ? item.label : undefined} aria-label={ciut ? item.label : undefined}>
                  <Icon name={item.icon} size={18} />
                  <span className="side-label">{item.label}</span>
                </Link>
              ))}
            </nav>
          </div>
        ))}

        <div style={{ flex: 1 }} />

        {isViewer && <div className="side-viewer" title="Akses lihat saja"><Icon name="mata" size={15} /> <span className="side-label">Akses lihat saja</span></div>}

        <div className="side-user">
          <div className="side-avatar">{inisial}</div>
          <div className="side-user-info">
            <div className="side-user-name">{tampilNama}</div>
            <div className="side-user-mail">{user?.email}</div>
          </div>
        </div>
        <button className="side-logout" onClick={logout} title={ciut ? 'Keluar' : undefined} aria-label={ciut ? 'Keluar' : undefined}><Icon name="keluar" size={16} /> <span className="side-label">Keluar</span></button>
      </aside>

      <div className="app-main">
        <main className="app-content" id="isi" tabIndex={-1}>
          <RoleProvider value={{ role, isAdmin, isViewer }}>
            {children}
          </RoleProvider>
        </main>
      </div>
    </div>
  );
}
