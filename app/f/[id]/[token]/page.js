'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import UmkmForm from '../../../../components/UmkmForm';
import ProfilShell from '../../../../components/ProfilShell';
import Icon from '../../../../components/Icon';

export default function LinkPribadiPage() {
  const { id, token } = useParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [gagalMuat, setGagalMuat] = useState(false);

  useEffect(() => { loadData(); }, [id, token]);

  async function loadData() {
    setLoading(true);
    setGagalMuat(false);
    setNotFound(false);

    let hasil, error;
    try {
      ({ data: hasil, error } = await supabase.rpc('get_umkm_mandiri', {
        p_id_umkm: id,
        p_token: token,
      }));
    } catch (e) {
      // Gangguan jaringan: bedakan dari link yang memang tidak valid.
      setGagalMuat(true);
      setLoading(false);
      return;
    }

    // supabase-js tidak melempar saat jaringan putus; error-nya datang tanpa kode Postgres.
    if (error && !error.code) {
      setGagalMuat(true);
      setLoading(false);
      return;
    }

    if (error || !hasil) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    // token tidak pernah dikirim balik oleh server (tidak lagi ada di kolom umkm);
    // kita sisipkan kembali dari URL agar UmkmForm tetap bisa memakainya saat submit.
    setData({
      umkm: { ...hasil.umkm, akses_token: token },
      legalitas: hasil.legalitas || [],
      produk: hasil.produk || [],
      kemasan: hasil.kemasan || [],
      omzetRiwayat: hasil.omzet_bulanan || [],
    });
    setLoading(false);
  }

  if (loading) {
    return (
      <ProfilShell>
        <div aria-busy="true" aria-live="polite">
          <span className="sr-only">Memuat data UMKM…</span>
          <div className="pf-skel" style={{ width: 150, height: 24, borderRadius: 999 }} />
          <div className="pf-skel" style={{ width: '70%', height: 38, margin: '14px 0 10px' }} />
          <div className="pf-skel" style={{ width: '90%', height: 16, marginBottom: 28 }} />
          <div className="pf-skel" style={{ height: 420, borderRadius: 16 }} />
        </div>
      </ProfilShell>
    );
  }

  if (gagalMuat) {
    return (
      <ProfilShell>
        <div className="pf-card pf-empty" role="alert">
          <div className="pf-empty-ico"><Icon name="peringatan" size={26} /></div>
          <h1 className="pf-card-title">Data belum bisa dimuat</h1>
          <p className="pf-card-sub" style={{ maxWidth: 380, margin: '8px auto 20px' }}>
            Koneksi internet sedang terputus atau lambat. Link Anda tetap berlaku — coba lagi sebentar lagi.
          </p>
          <button type="button" className="pf-btn pf-btn-primary" style={{ flex: 'none' }} onClick={loadData}>Coba lagi</button>
        </div>
      </ProfilShell>
    );
  }

  if (notFound) {
    return (
      <ProfilShell>
        <div className="pf-card pf-empty">
          <div className="pf-empty-ico"><Icon name="kunci" size={26} /></div>
          <h1 className="pf-card-title">Link tidak valid</h1>
          <p className="pf-card-sub" style={{ maxWidth: 400, margin: '8px auto 0' }}>
            Link ini tidak ditemukan atau sudah tidak berlaku. Hubungi Fasilitator LPB yang mendampingi Anda
            untuk mendapatkan link pribadi yang baru.
          </p>
        </div>
      </ProfilShell>
    );
  }

  return (
    <ProfilShell>
      <div className="pf-intro">
        <span className="pf-eyebrow">Link pribadi · {data.umkm.id_umkm}</span>
        <h1 className="pf-title">{data.umkm.nama_umkm || 'Profil UMKM'}</h1>
        <p className="pf-lead">Periksa dan perbarui data usaha Anda, lalu catat omzet bulan ini di langkah terakhir.</p>
      </div>
      <UmkmForm mode="update" existingData={data} />
    </ProfilShell>
  );
}
