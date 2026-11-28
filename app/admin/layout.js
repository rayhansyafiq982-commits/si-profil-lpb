'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { RoleProvider } from '../../lib/RoleContext';

const MENU = [
  { href: '/admin', label: 'Rekap UMKM', icon: '🏠', exact: true },
  { href: '/admin/wilayah', label: 'Rekap Wilayah', icon: '🗺️' },
  { href: '/admin/program', label: 'Program', icon: '📋' },
  { href: '/admin/statistik', label: 'Statistik', icon: '📊' },
];

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [namaProfil, setNamaProfil] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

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
  if (checking) return <div style={{ padding: 60, textAlign: 'center', color: 'var(--ink-soft)' }}>Memeriksa sesi...</div>;
  if (!user) return null;

  const isAdmin = role === 'admin';
  const isViewer = role === 'viewer';
  const tampilNama = namaProfil || (user?.email || '').split('@')[0];
  const inisial = (tampilNama || '?').trim().charAt(0).toUpperCase();

  function aktif(item) {
    return item.exact ? pathname === item.href : pathname.startsWith(item.href);
  }

  return (
    <div className="app-shell">
      {/* Top bar khusus layar kecil */}
      <div className="no-print app-topbar">
        <button className="app-burger" onClick={() => setMenuOpen(true)} aria-label="Buka menu">☰</button>
        <span className="app-topbar-title">SI-PROFIL</span>
      </div>
      {menuOpen && <div className="no-print app-backdrop" onClick={() => setMenuOpen(false)} />}

      <aside className={`no-print app-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="side-brand">
          <img src="/logo-master.png" alt="Logo LPB" />
          <div>
            <div className="side-brand-name">SI-PROFIL</div>
            <div className="side-brand-sub">Dashboard Fasilitator</div>
          </div>
        </div>

        <div className="side-group">Umum</div>
        <nav className="side-nav">
          {MENU.map((item) => (
            <Link key={item.href} href={item.href} className={`side-link ${aktif(item) ? 'active' : ''}`}>
              <span className="side-ico">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div style={{ flex: 1 }} />

        {isViewer && <div className="side-viewer">👁 Mode lihat saja</div>}

        <div className="side-user">
          <div className="side-avatar">{inisial}</div>
          <div className="side-user-info">
            <div className="side-user-name">{tampilNama}</div>
            <div className="side-user-mail">{user?.email}</div>
          </div>
        </div>
        <button className="side-logout" onClick={logout}>↪ Keluar</button>
      </aside>

      <div className="app-main">
        {isViewer && (
          <div className="no-print viewer-banner">
            Anda login sebagai Tim CSR PAMA INDO — akses lihat saja, tidak bisa menambah/mengubah/menghapus data.
          </div>
        )}
        <main className="app-content">
          <RoleProvider value={{ role, isAdmin, isViewer }}>
            {children}
          </RoleProvider>
        </main>
      </div>
    </div>
  );
}
