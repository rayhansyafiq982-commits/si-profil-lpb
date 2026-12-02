'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase, catatLog, KATEGORI_PROGRAM } from '../../../lib/supabase';
import ScanKehadiran from '../../../components/ScanKehadiran';
import { fetchAll } from '../../../lib/fetchAll';
import { useRole } from '../../../lib/RoleContext';

export default function ProgramManagement() {
  const { isAdmin } = useRole();
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState([]);
  const [programRencana, setProgramRencana] = useState([]);
  const [umkmList, setUmkmList] = useState([]);
  const [tahunPilih, setTahunPilih] = useState(2026);
  const [expandedProgram, setExpandedProgram] = useState({});

  const [showForm, setShowForm] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [formKategori, setFormKategori] = useState('Pelatihan');
  const [formNama, setFormNama] = useState('');
  const [formTanggal, setFormTanggal] = useState('');
  const [formTahun, setFormTahun] = useState(2026);
  const [cariUmkm, setCariUmkm] = useState('');
  const [dipilih, setDipilih] = useState(new Set());
  const [saving, setSaving] = useState(false);
  const [rencanaAktif, setRencanaAktif] = useState(null);
  const [hapusRencanaId, setHapusRencanaId] = useState(null);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [pRows, u, r] = await Promise.all([
      fetchAll(() => supabase.from('program_aktivitas').select('id, id_umkm, kategori, nama_program, tahun, tanggal, sumber').order('tanggal', { ascending: false }).order('id')),
      supabase.from('master_umkm').select('id_umkm, nama_umkm, wilayah').order('nama_umkm'),
      supabase.from('program_rencana').select('*').order('tahun').order('kategori').order('nama_program'),
    ]);
    setProgram(pRows || []);
    setUmkmList(u.data || []);
    setProgramRencana(r.data || []);
    setLoading(false);
  }

  const tahunTersedia = useMemo(() => {
    const set = new Set(program.map((p) => p.tahun));
    programRencana.forEach((r) => set.add(r.tahun));
    set.add(2026);
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [program, programRencana]);

  const rencanaTahunIni = useMemo(() => programRencana.filter((r) => r.tahun === tahunPilih), [programRencana, tahunPilih]);

  const namaMap = useMemo(() => {
    const m = {};
    umkmList.forEach((u) => { m[u.id_umkm] = u.nama_umkm; });
    return m;
  }, [umkmList]);

  const programTahunIni = useMemo(() => program.filter((p) => p.tahun === tahunPilih), [program, tahunPilih]);

  const daftarProgramGabungan = useMemo(() => {
    const dariRencana = programRencana.map((r) => ({ kategori: r.kategori, nama: r.nama_program, status: r.status }));
    const namaSudahAda = new Set(dariRencana.map((d) => d.kategori + '|' + d.nama));
    const dariRiwayat = [];
    const seen = new Set();
    program.forEach((p) => {
      const key = p.kategori + '|' + p.nama_program;
      if (!namaSudahAda.has(key) && !seen.has(key)) {
        seen.add(key);
        dariRiwayat.push({ kategori: p.kategori, nama: p.nama_program, status: null });
      }
    });
    return [...dariRencana, ...dariRiwayat].sort((a, b) => a.nama.localeCompare(b.nama));
  }, [programRencana, program]);

  const groupedByKategori = useMemo(() => {
    const result = {};
    KATEGORI_PROGRAM.forEach((kat) => {
      const items = programTahunIni.filter((p) => p.kategori === kat);
      const byNama = {};
      items.forEach((p) => {
        if (!byNama[p.nama_program]) byNama[p.nama_program] = [];
        byNama[p.nama_program].push(p);
      });
      result[kat] = Object.entries(byNama).map(([nama, semuaRows]) => {
        // Satu UMKM bisa punya >1 baris untuk program yang sama (mis. data impor KPI + input manual) — tampilkan tiap UMKM sekali saja.
        const rowTerlihat = new Map();
        semuaRows.forEach((r) => {
          const existing = rowTerlihat.get(r.id_umkm);
          if (!existing || (r.tanggal && (!existing.tanggal || r.tanggal > existing.tanggal))) {
            rowTerlihat.set(r.id_umkm, r);
          }
        });
        const rows = Array.from(rowTerlihat.values());
        return {
          nama, rows, count: rows.length,
          tanggalTerbaru: rows.map((r) => r.tanggal).filter(Boolean).sort().reverse()[0],
        };
      }).sort((a, b) => b.count - a.count);
    });
    return result;
  }, [programTahunIni]);

  // Program resmi per tahun = daftar program_rencana (dari AP & Budget LPB); jumlah dihitung dari sini, bukan dari riwayat peserta.
  const adaDaftarResmi = rencanaTahunIni.length > 0;
  const totalProgramTahunIni = adaDaftarResmi
    ? rencanaTahunIni.length
    : Object.values(groupedByKategori).reduce((s, arr) => s + arr.length, 0);
  const jumlahBerjalan = rencanaTahunIni.filter((r) => r.status === 'Sedang Berjalan').length;
  const jumlahSelesai = rencanaTahunIni.filter((r) => r.status === 'Sudah Terlaksana').length;
  const jumlahRencana = rencanaTahunIni.filter((r) => r.status === 'Belum Terlaksana').length;
  const jumlahPesertaProgram = (kategori, nama) => {
    const g = (groupedByKategori[kategori] || []).find((x) => x.nama === nama);
    return g ? g.count : 0;
  };
  const totalPesertaTahunIni = programTahunIni.length;

  const umkmTersaring = useMemo(() => {
    if (!cariUmkm.trim()) return umkmList.slice(0, 50);
    const q = cariUmkm.toLowerCase();
    return umkmList.filter((u) => u.nama_umkm.toLowerCase().includes(q) || u.id_umkm.toLowerCase().includes(q) || (u.wilayah || '').toLowerCase().includes(q)).slice(0, 50);
  }, [cariUmkm, umkmList]);

  function toggleUmkm(id) {
    const next = new Set(dipilih);
    if (next.has(id)) next.delete(id); else next.add(id);
    setDipilih(next);
  }

  function bukaForm(rencana) {
    setFormKategori(rencana ? rencana.kategori : 'Pelatihan');
    setFormNama(rencana ? rencana.nama_program : '');
    setFormTanggal('');
    setFormTahun(rencana ? rencana.tahun : tahunPilih);
    setCariUmkm('');
    setDipilih(new Set());
    setRencanaAktif(rencana || null);
    setShowForm(true);
  }

  async function simpanProgram() {
    if (!formNama.trim() || dipilih.size === 0) return;
    setSaving(true);
    const rows = Array.from(dipilih).map((id_umkm) => ({
      id_umkm, kategori: formKategori, nama_program: formNama.trim(),
      tahun: formTahun, tanggal: formTanggal || null, sumber: 'Fasilitator',
    }));
    await supabase.from('program_aktivitas').insert(rows);
    await Promise.all(
      Array.from(dipilih).map((id_umkm) => catatLog(id_umkm, 'Tambah Program', `${formKategori}: ${formNama.trim()} (ditambahkan massal)`))
    );
    if (rencanaAktif && rencanaAktif.status !== 'Sedang Berjalan') {
      await supabase.from('program_rencana').update({ status: 'Sudah Terlaksana', updated_at: new Date().toISOString() }).eq('id', rencanaAktif.id);
    } else if (rencanaAktif) {
      // Program berulang (Pendampingan bulanan) — cukup catat waktu pencatatan terakhir, status tetap "Sedang Berjalan"
      await supabase.from('program_rencana').update({ updated_at: new Date().toISOString() }).eq('id', rencanaAktif.id);
    }
    setSaving(false);
    setShowForm(false);
    setRencanaAktif(null);
    loadAll();
  }

  async function hapusRencana(id) {
    const r = programRencana.find((x) => x.id === id);
    if (!window.confirm(`Hapus program "${r?.nama_program || ''}" dari rencana ${r?.tahun || ''}? Tindakan ini tidak bisa dibatalkan.`)) return;
    setHapusRencanaId(id);
    await supabase.from('program_rencana').delete().eq('id', id);
    loadAll();
    setHapusRencanaId(null);
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-soft)' }}>Memuat data program...</div>;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Kelola</div>
          <h1>Program Pembinaan {tahunPilih}</h1>
          <p className="page-sub">Daftar program resmi per tahun beserta UMKM yang mengikutinya.</p>
        </div>
        <div className="page-actions">
          <div className="segmented" role="tablist" aria-label="Pilih tahun">
            {[...tahunTersedia].sort((a, b) => a - b).map((t) => (
              <button key={t} role="tab" aria-selected={t === tahunPilih} className={t === tahunPilih ? 'on' : ''} onClick={() => setTahunPilih(t)}>{t}</button>
            ))}
          </div>
          {isAdmin && <button className="btn-secondary" onClick={() => setShowScan(true)}>Scan kehadiran</button>}
          {isAdmin && <button className="btn-primary" onClick={() => bukaForm(null)}>+ Catat program</button>}
        </div>
      </header>

      <div className="stat-grid five">
        <div className="stat"><div className="stat-label">Program {tahunPilih}</div><div className="stat-value">{totalProgramTahunIni}</div></div>
        <div className="stat"><div className="stat-label">Sudah terlaksana</div><div className="stat-value">{jumlahSelesai}</div></div>
        <div className="stat"><div className="stat-label">Sedang berjalan</div><div className="stat-value">{jumlahBerjalan}</div></div>
        <div className="stat"><div className="stat-label">Belum terlaksana</div><div className="stat-value">{jumlahRencana}</div></div>
        <div className="stat"><div className="stat-label">Keikutsertaan UMKM</div><div className="stat-value">{totalPesertaTahunIni}</div></div>
      </div>

      {adaDaftarResmi && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h4 style={{ fontSize: 15, marginBottom: 4 }}>Daftar {rencanaTahunIni.length} Program {tahunPilih}</h4>
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 12 }}>Mengikuti AP &amp; Budget LPB {tahunPilih}. Angka di kanan: UMKM peserta tercatat / target.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
            {KATEGORI_PROGRAM.concat(['Lainnya']).map((kat) => {
              const items = rencanaTahunIni.filter((r) => r.kategori === kat);
              if (items.length === 0) return null;
              return (
                <div key={kat}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--teal-900)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 6 }}>{kat} ({items.length})</div>
                  {items.map((r) => (
                    <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: '1px solid var(--line)' }}>
                      <span style={{ fontSize: 12.5 }}>{r.nama_program}{r.sektor && <span style={{ color: 'var(--ink-faint)', fontSize: 11.5 }}> · {r.sektor}</span>}</span>
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                        <span style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{jumlahPesertaProgram(r.kategori, r.nama_program)}{r.target_umkm ? ` / ${r.target_umkm}` : ''} UMKM</span>
                        <span className={r.status === 'Sudah Terlaksana' ? 'badge ok' : 'badge'} style={{ fontSize: 10.5 }}>{r.status === 'Sudah Terlaksana' ? 'Sudah' : r.status === 'Sedang Berjalan' ? 'Berjalan' : 'Belum'}</span>
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isAdmin && rencanaTahunIni.filter((r) => r.status === 'Sedang Berjalan').length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--teal-500)' }}>
          <h4 style={{ fontSize: 15, marginBottom: 4 }}>Program sedang berjalan</h4>
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 12 }}>Klik "Catat peserta" tiap kali ada UMKM yang ikut — daftar ini tidak hilang setelah dicatat, karena program masih berlangsung.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {rencanaTahunIni.filter((r) => r.status === 'Sedang Berjalan').map((r, i) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderTop: i > 0 ? '1px solid var(--line)' : 'none' }}>
                <div>
                  <span style={{ fontSize: 13 }}>{r.nama_program}</span>
                  {r.updated_at && <span style={{ fontSize: 10.5, color: 'var(--ink-soft)', marginLeft: 8 }}>terakhir dicatat {new Date(r.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>}
                </div>
                <button className="btn-ghost" style={{ fontSize: 10.5, padding: '4px 8px', flexShrink: 0 }} onClick={() => bukaForm(r)}>Catat peserta</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {isAdmin && rencanaTahunIni.filter((r) => r.status === 'Belum Terlaksana').length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h4 style={{ fontSize: 15, marginBottom: 4 }}>Program direncanakan — belum terlaksana</h4>
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 12 }}>Checklist program yang sudah direncanakan tapi belum ada pesertanya. Klik "Tandai Terlaksana" begitu program benar-benar berjalan, lalu pilih UMKM yang ikut.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 8 }}>
            {KATEGORI_PROGRAM.concat(['Lainnya']).map((kat) => {
              const items = rencanaTahunIni.filter((r) => r.kategori === kat && r.status === 'Belum Terlaksana');
              if (items.length === 0) return null;
              return (
                <div key={kat}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>{kat}</div>
                  {items.map((r) => (
                    <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: '1px solid var(--line)' }}>
                      <span style={{ fontSize: 12.5 }}>{r.nama_program}</span>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button className="btn-ghost" style={{ fontSize: 10.5, padding: '4px 8px' }} onClick={() => bukaForm(r)}>Tandai terlaksana</button>
                        <button onClick={() => hapusRencana(r.id)} disabled={hapusRencanaId === r.id} style={{ background: 'none', border: 'none', color: 'var(--clay)', fontSize: 10.5, cursor: 'pointer' }}>Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
        {KATEGORI_PROGRAM.map((kat) => (
          <div key={kat} className="card">
            <h4 style={{ fontSize: 15, marginBottom: 12 }}>{kat}</h4>
            {groupedByKategori[kat].length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Belum ada program {kat.toLowerCase()} di tahun {tahunPilih}.</div>
            ) : groupedByKategori[kat].map((g, i) => {
              const key = kat + '|' + g.nama;
              const isOpen = expandedProgram[key];
              return (
                <div key={key} style={{ padding: '8px 0', borderTop: i > 0 ? '1px solid var(--line)' : 'none' }}>
                  <div onClick={() => setExpandedProgram({ ...expandedProgram, [key]: !isOpen })} style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{g.nama}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{g.count} UMKM {g.tanggalTerbaru && `· terakhir ${new Date(g.tanggalTerbaru).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`}</div>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{isOpen ? '▲' : '▼'}</span>
                  </div>
                  {isOpen && (
                    <div style={{ marginTop: 6, paddingLeft: 10, borderLeft: '2px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {g.rows.map((r) => (
                        <span key={r.id_umkm} className="badge ok" style={{ fontSize: 10.5 }}>{namaMap[r.id_umkm] || r.id_umkm}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(11,59,60,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 }} onClick={() => { setShowForm(false); setRencanaAktif(null); }}>
          <div className="card" style={{ maxWidth: 560, width: '100%', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 17, marginBottom: 16 }}>{rencanaAktif ? (rencanaAktif.status === 'Sedang Berjalan' ? 'Catat peserta program berjalan' : 'Tandai program terlaksana') : 'Catat program baru'}</h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10, marginBottom: 12 }}>
              <div className="field" style={{ margin: 0 }}>
                <label>Kategori</label>
                <select value={formKategori} onChange={(e) => setFormKategori(e.target.value)}>
                  {KATEGORI_PROGRAM.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label>Tahun</label>
                <input type="number" value={formTahun} onChange={(e) => setFormTahun(parseInt(e.target.value) || tahunPilih)} />
              </div>
            </div>
            <div className="field"><label>Nama Program</label><input value={formNama} onChange={(e) => setFormNama(e.target.value)} placeholder="mis. Pelatihan Digital Marketing Dasar" /></div>
            <div className="field"><label>Tanggal (opsional)</label><input type="date" value={formTanggal} onChange={(e) => {
              const tgl = e.target.value;
              setFormTanggal(tgl);
              if (tgl) setFormTahun(parseInt(tgl.slice(0, 4), 10));
            }} /></div>

            <div className="field">
              <label>Pilih UMKM yang ikut ({dipilih.size} dipilih)</label>
              <input value={cariUmkm} onChange={(e) => setCariUmkm(e.target.value)} placeholder="Cari nama, ID atau wilayah" aria-label="Cari UMKM peserta" style={{ marginBottom: 8 }} />
              <div style={{ maxHeight: 220, overflowY: 'auto', border: '1.4px solid var(--line)', borderRadius: 8, padding: 8 }}>
                {umkmTersaring.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)', padding: 8 }}>Tidak ada UMKM cocok.</div>
                ) : umkmTersaring.map((u) => (
                  <label key={u.id_umkm} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12.5, cursor: 'pointer' }}>
                    <input type="checkbox" checked={dipilih.has(u.id_umkm)} onChange={() => toggleUmkm(u.id_umkm)} />
                    <span>{u.nama_umkm} <span style={{ color: 'var(--ink-soft)' }}>({u.wilayah || '-'})</span></span>
                  </label>
                ))}
              </div>
              {cariUmkm.trim() === '' && <div style={{ fontSize: 10.5, color: 'var(--ink-soft)', marginTop: 4 }}>Menampilkan 50 UMKM pertama — ketik untuk mencari yang lain.</div>}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button className="btn-secondary" onClick={() => { setShowForm(false); setRencanaAktif(null); }}>Batal</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={simpanProgram} disabled={saving || !formNama.trim() || dipilih.size === 0}>
                {saving ? 'Menyimpan...' : `Simpan untuk ${dipilih.size} UMKM`}
              </button>
            </div>
          </div>
        </div>
      )}

      {showScan && (
        <ScanKehadiran umkmList={umkmList} daftarProgram={daftarProgramGabungan} onSelesai={() => { setShowScan(false); loadAll(); }} />
      )}
    </div>
  );
}
