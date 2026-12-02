'use client';

import { useState, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import ProfilShell from '../../../components/ProfilShell';
import Icon from '../../../components/Icon';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [lihatPassword, setLihatPassword] = useState(false);
  const [error, setError] = useState('');
  const [kosong, setKosong] = useState({});
  const [loading, setLoading] = useState(false);
  const emailRef = useRef(null);
  const passRef = useRef(null);
  const router = useRouter();
  const params = useSearchParams();

  async function handleLogin(e) {
    e.preventDefault();
    if (loading) return;
    // Kolom kosong dilaporkan saat tombol ditekan, bukan dengan menonaktifkan tombol.
    const k = { email: !email.trim(), password: !password };
    setKosong(k);
    if (k.email) { emailRef.current?.focus(); return; }
    if (k.password) { passRef.current?.focus(); return; }

    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (authError) {
      setError(authError.status && authError.status < 500 && authError.status !== 0
        ? 'Email atau password tidak cocok. Periksa huruf besar/kecil, lalu coba lagi.'
        : 'Server tidak bisa dihubungi. Periksa koneksi internet, lalu coba lagi.');
      passRef.current?.focus();
    } else {
      // Cegah open redirect: hanya izinkan path internal di bawah /admin.
      const tujuan = params.get('redirect') || '';
      const aman = /^\/admin(\/[\w\-\/\[\]]*)?$/.test(tujuan) ? tujuan : '/admin/dashboard';
      router.push(aman);
    }
  }

  return (
    <ProfilShell>
      <div style={{ maxWidth: 420, margin: '0 auto' }}>
        <div className="pf-intro">
          <span className="pf-eyebrow">Dashboard fasilitator</span>
          <h1 className="pf-title">Masuk</h1>
          <p className="pf-lead">Gunakan email dan password akun Fasilitator LPB Anda.</p>
        </div>

        <form onSubmit={handleLogin} className="pf-card" noValidate>
          {error && (
            <div className="pf-note bad" role="alert">
              <Icon name="peringatan" size={18} />
              <div className="pf-note-body">{error}</div>
            </div>
          )}
          <div className="pf-field">
            <label className="pf-label" htmlFor="login-email">Email</label>
            <input
              id="login-email" ref={emailRef} className="pf-input" type="email" inputMode="email" autoComplete="username"
              value={email} onChange={(e) => { setEmail(e.target.value); if (kosong.email) setKosong({ ...kosong, email: false }); }}
              aria-invalid={kosong.email ? 'true' : undefined} aria-describedby={kosong.email ? 'login-email-err' : undefined}
              autoFocus placeholder="nama@contoh.com"
            />
            {kosong.email && <div className="pf-error" id="login-email-err"><Icon name="peringatan" size={15} /> Tulis email akun Anda.</div>}
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="login-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password" ref={passRef} className="pf-input" type={lihatPassword ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={(e) => { setPassword(e.target.value); if (kosong.password) setKosong({ ...kosong, password: false }); }}
                aria-invalid={kosong.password ? 'true' : undefined} aria-describedby={kosong.password ? 'login-pass-err' : undefined}
                style={{ paddingRight: 52 }}
              />
              <button
                type="button" className="pf-eye" onClick={() => setLihatPassword((v) => !v)}
                aria-label={lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={lihatPassword}
              >
                <Icon name="mata" size={19} />
              </button>
            </div>
            {kosong.password && <div className="pf-error" id="login-pass-err"><Icon name="peringatan" size={15} /> Tulis password Anda.</div>}
          </div>
          <div className="pf-actions" style={{ marginTop: 8 }}>
            <button type="submit" className="pf-btn pf-btn-primary" disabled={loading} aria-busy={loading}>
              {loading ? <><span className="pf-spin" /> Memeriksa…</> : 'Masuk'}
            </button>
          </div>
        </form>
        <p className="pf-hint" style={{ textAlign: 'center', marginTop: 14 }}>
          Belum punya akun? Minta admin LPB menambahkan Anda di Supabase, menu Authentication → Users.
        </p>
      </div>
    </ProfilShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
