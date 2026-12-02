'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase, catatLog, KATEGORI_PROGRAM } from '../lib/supabase';
import Icon from './Icon';
import { AField, useEscape } from './AdminForm';

export default function ScanKehadiran({ umkmList, daftarProgram, onSelesai }) {
  const [mode, setMode] = useState('setup'); // 'setup' | 'scanning'
  const [kategori, setKategori] = useState('Pelatihan');
  const [namaProgram, setNamaProgram] = useState('');
  const [namaProgramPilihan, setNamaProgramPilihan] = useState('');
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));

  const [tercatat, setTercatat] = useState([]); // {id_umkm, nama_umkm, waktu}
  const [pesan, setPesan] = useState(null); // {tipe: 'ok'|'warn'|'error', teks}
  const [cariManual, setCariManual] = useState('');
  const [errNama, setErrNama] = useState('');
  useEscape(mode === 'setup', onSelesai);
  useEffect(() => { document.getElementById('sk-nama')?.focus(); }, []);
  const scannerRef = useRef(null);
  const sudahDicatatRef = useRef(new Set());

  const namaMap = {};
  umkmList.forEach((u) => { namaMap[u.id_umkm] = u.nama_umkm; });

  useEffect(() => {
    if (mode !== 'scanning') return;
    let html5QrCode;
    let batal = false;

    (async () => {
      // Muat data yang sudah tercatat sebelumnya untuk sesi ini (kalau melanjutkan sesi lama)
      const { data: sudahAda } = await supabase
        .from('program_aktivitas').select('id_umkm')
        .eq('kategori', kategori).eq('nama_program', namaProgram.trim()).eq('tanggal', tanggal);
      (sudahAda || []).forEach((r) => sudahDicatatRef.current.add(r.id_umkm));

      if (batal) return;
      const { Html5Qrcode } = await import('html5-qrcode');
      html5QrCode = new Html5Qrcode('qr-reader-area');
      scannerRef.current = html5QrCode;
      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => prosesHasilScan(decodedText),
          () => {} // abaikan frame yang belum ketemu QR, ini dipanggil terus-menerus
        );
      } catch (e) {
        setPesan({ tipe: 'error', teks: 'Gagal buka kamera. Pastikan izin kamera diaktifkan untuk browser ini.' });
      }
    })();

    return () => {
      batal = true;
      if (html5QrCode) {
        html5QrCode.stop().then(() => html5QrCode.clear()).catch(() => {});
      }
    };
  }, [mode]);

  async function prosesHasilScan(decodedText) {
    const match = decodedText.match(/\/f\/(UMKM-\d+)\//);
    if (!match) {
      setPesan({ tipe: 'error', teks: 'QR tidak dikenali — ini bukan link pribadi SI-PROFIL.' });
      if (navigator.vibrate) navigator.vibrate(200);
      return;
    }
    const idUmkm = match[1];
    const nama = namaMap[idUmkm];
    if (!nama) {
      setPesan({ tipe: 'error', teks: `${idUmkm} tidak ditemukan di data UMKM.` });
      return;
    }
    if (sudahDicatatRef.current.has(idUmkm)) {
      setPesan({ tipe: 'warn', teks: `${nama} sudah tercatat sebelumnya di sesi ini — dilewati.` });
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      return;
    }
    await simpanKehadiran(idUmkm, nama);
  }

  async function simpanKehadiran(idUmkm, nama) {
    sudahDicatatRef.current.add(idUmkm);
    const { error } = await supabase.from('program_aktivitas').insert({
      id_umkm: idUmkm, kategori, nama_program: namaProgram.trim(),
      tahun: parseInt(tanggal.slice(0, 4), 10), tanggal, sumber: 'Fasilitator',
    });
    if (error) {
      sudahDicatatRef.current.delete(idUmkm);
      setPesan({ tipe: 'error', teks: `${nama} belum tercatat: ${error.code ? error.message : 'koneksi terputus'}. Scan ulang atau cari manual.` });
      return;
    }
    catatLog(idUmkm, 'Catat Kehadiran (Scan)', `${kategori}: ${namaProgram.trim()}`);
    setTercatat((prev) => [{ id_umkm: idUmkm, nama_umkm: nama, waktu: new Date() }, ...prev]);
    setPesan({ tipe: 'ok', teks: `${nama} berhasil dicatat` });
    if (navigator.vibrate) navigator.vibrate(80);
  }

  const cariHasil = cariManual.trim()
    ? umkmList.filter((u) =>
        (u.nama_umkm.toLowerCase().includes(cariManual.toLowerCase()) || u.id_umkm.toLowerCase().includes(cariManual.toLowerCase()))
        && !sudahDicatatRef.current.has(u.id_umkm)
      ).slice(0, 8)
    : [];

  function mulaiScan(ev) {
    ev?.preventDefault();
    if (!namaProgram.trim()) {
      setErrNama(namaProgramPilihan === '__lainnya__' ? 'Ketik nama program dulu.' : 'Pilih program dulu, atau pilih "Lainnya" untuk mengetik nama baru.');
      document.getElementById(namaProgramPilihan === '__lainnya__' ? 'sk-nama-manual' : 'sk-nama')?.focus();
      return;
    }
    setErrNama('');
    sudahDicatatRef.current = new Set();
    setTercatat([]);
    setPesan(null);
    setMode('scanning');
  }

  function selesai() {
    setMode('setup');
    onSelesai();
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(11,59,60,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: 16 }}>
      <div className="card" role="dialog" aria-modal="true" aria-labelledby="sk-judul" style={{ maxWidth: 480, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
        {mode === 'setup' ? (
          <form onSubmit={mulaiScan} noValidate>
            <h3 id="sk-judul" style={{ fontSize: 17, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="kamera" size={18} /> Scan kehadiran program</h3>
            <p style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginBottom: 16 }}>Isi info sesi dulu, lalu scan QR atau link pribadi tiap UMKM yang hadir. Kehadiran langsung tercatat tanpa perlu mencari nama satu per satu.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 10, marginBottom: 10 }}>
              <AField id="sk-kategori" label="Kategori" style={{ margin: 0 }}>
                {(a) => (
                  <select {...a} value={kategori} onChange={(e) => { setKategori(e.target.value); setNamaProgramPilihan(''); setNamaProgram(''); }}>
                    {KATEGORI_PROGRAM.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                )}
              </AField>
              <AField id="sk-tanggal" label="Tanggal" style={{ margin: 0 }}>
                {(a) => <input {...a} type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />}
              </AField>
            </div>
            <AField id="sk-nama" label="Nama program" error={namaProgramPilihan === '__lainnya__' ? '' : errNama}>
              {(a) => (
                <select
                  {...a}
                  value={namaProgramPilihan}
                  onChange={(e) => {
                    setNamaProgramPilihan(e.target.value);
                    setNamaProgram(e.target.value === '__lainnya__' ? '' : e.target.value);
                    if (e.target.value && e.target.value !== '__lainnya__') setErrNama('');
                  }}
                >
                  <option value="">Pilih program</option>
                  {(daftarProgram || []).filter((p) => p.kategori === kategori).map((p) => (
                    <option key={p.nama} value={p.nama}>{p.nama}{p.status ? ` (${p.status})` : ''}</option>
                  ))}
                  <option value="__lainnya__">Lainnya, ketik manual</option>
                </select>
              )}
            </AField>
            {namaProgramPilihan === '__lainnya__' && (
              <AField id="sk-nama-manual" label="Nama program baru" error={errNama}>
                {(a) => <input {...a} value={namaProgram} onChange={(e) => { setNamaProgram(e.target.value); if (e.target.value.trim()) setErrNama(''); }} placeholder="mis. Pelatihan Pengemasan Produk" />}
              </AField>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn-secondary" onClick={onSelesai}>Batal</button>
              <button type="submit" className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}><Icon name="kamera" size={16} /> Mulai scan</button>
            </div>
          </form>
        ) : (
          <>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--teal-900)' }}>{namaProgram} <span className="badge ok">{kategori}</span></div>
              <div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{new Date(tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            </div>

            <div id="qr-reader-area" style={{ width: '100%', borderRadius: 12, overflow: 'hidden', background: '#000', minHeight: 240 }} />

            {pesan && (
              <div role={pesan.tipe === 'error' ? 'alert' : 'status'} style={{
                marginTop: 10, padding: '10px 14px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                background: pesan.tipe === 'ok' ? '#e4eee3' : pesan.tipe === 'warn' ? 'var(--gold-100)' : '#f6deda',
                color: pesan.tipe === 'ok' ? '#3f5c3b' : pesan.tipe === 'warn' ? '#6b4e10' : '#9c3b26',
              }}>
                {pesan.teks}
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <label htmlFor="sk-cari" style={{ fontSize: 12, fontWeight: 700, color: 'var(--teal-900)', display: 'block', marginBottom: 5 }}>UMKM belum punya QR? Cari manual</label>
              <input id="sk-cari" value={cariManual} onChange={(e) => setCariManual(e.target.value)} placeholder="Nama atau ID UMKM" style={{ width: '100%', padding: '10px 12px', border: '1.4px solid var(--line)', borderRadius: 8, fontSize: 14 }} />
              {cariHasil.length > 0 && (
                <div style={{ marginTop: 6, border: '1.4px solid var(--line)', borderRadius: 8, overflow: 'hidden' }}>
                  {cariHasil.map((u) => (
                    <button type="button" key={u.id_umkm} className="pick-row" onClick={() => { simpanKehadiran(u.id_umkm, u.nama_umkm); setCariManual(''); }}
                      aria-label={`Catat kehadiran ${u.nama_umkm}`}>
                      {u.nama_umkm} <span style={{ color: 'var(--ink-soft)' }}>({u.wilayah || '-'})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--teal-900)', marginBottom: 6 }}>Sudah tercatat ({tercatat.length})</div>
              <div style={{ maxHeight: 140, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {tercatat.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Belum ada yang di-scan.</div>
                ) : tercatat.map((t, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '5px 8px', background: 'var(--cream)', borderRadius: 6 }}>
                    <span>{t.nama_umkm}</span>
                    <span style={{ color: 'var(--ink-soft)' }}>{t.waktu.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
              </div>
            </div>

            <button className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={selesai}><Icon name="centang" size={16} /> Selesai ({tercatat.length} tercatat)</button>
          </>
        )}
      </div>
    </div>
  );
}
