'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Halaman lama "Ringkasan Dampak" sudah diganti Dashboard.
export default function RingkasanLama() {
  const router = useRouter();
  useEffect(() => { router.replace('/admin/dashboard'); }, [router]);
  return null;
}
