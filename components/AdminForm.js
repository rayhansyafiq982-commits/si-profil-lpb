'use client';

import { useEffect } from 'react';
import Icon from './Icon';

// Kolom isian admin: label terhubung lewat htmlFor/id, petunjuk dan galat
// terhubung lewat aria-describedby, galat ditandai aria-invalid.
// children berupa fungsi yang menerima atribut untuk input/select.
export function AField({ id, label, optional, hint, error, style, className = 'field', children }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className} style={style}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-opt"> (opsional)</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined })}
      {hint && !error && <div className="hint" id={`${id}-hint`}>{hint}</div>}
      {error && (
        <div className="field-error" id={`${id}-err`}>
          <Icon name="peringatan" size={14} /> {error}
        </div>
      )}
    </div>
  );
}

// Pesan galat untuk penyimpanan yang gagal. Isian tetap ada; ada tombol coba lagi.
export function FormAlert({ pesan, onCobaLagi }) {
  if (!pesan) return null;
  return (
    <div className="form-alert" role="alert">
      <Icon name="peringatan" size={17} />
      <div style={{ flex: 1 }}>{pesan}</div>
      {onCobaLagi && <button type="button" className="form-alert-btn" onClick={onCobaLagi}>Coba lagi</button>}
    </div>
  );
}

// Terjemahkan error Supabase ke kalimat yang bisa ditindaklanjuti.
export function pesanGagal(error) {
  if (!error) return '';
  if (!error.code) return 'Koneksi internet terputus atau lambat. Isian Anda masih ada, silakan coba lagi.';
  if (error.code === '42501') return 'Akun Anda tidak punya izin mengubah data ini. Minta admin LPB memeriksa peran akun Anda.';
  return `Server menolak perubahan (${error.message || error.code}). Isian Anda masih ada.`;
}

// Tutup dengan tombol Escape (untuk dialog).
export function useEscape(aktif, onTutup) {
  useEffect(() => {
    if (!aktif) return undefined;
    const h = (e) => { if (e.key === 'Escape') onTutup(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [aktif, onTutup]);
}

// Fokuskan kolom pertama yang galat, sesuai urutan kunci yang diberikan.
export function fokusGalatPertama(errors, urutan, prefix = '') {
  const k = urutan.find((x) => errors[x]);
  if (k) document.getElementById(prefix + k)?.focus();
  return Boolean(k);
}
