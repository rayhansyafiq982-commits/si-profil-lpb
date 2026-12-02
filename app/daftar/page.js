'use client';

import UmkmForm from '../../components/UmkmForm';
import ProfilShell from '../../components/ProfilShell';

export default function DaftarPage() {
  return (
    <ProfilShell>
      <div className="pf-intro">
        <span className="pf-eyebrow">Calon mitra baru</span>
        <h1 className="pf-title">Daftar UMKM baru</h1>
        <p className="pf-lead">
          Isi data usaha Anda dalam lima langkah. Setelah selesai, Anda menerima link dan QR pribadi
          untuk memperbarui data kapan saja.
        </p>
      </div>
      <UmkmForm mode="baru" />
    </ProfilShell>
  );
}
