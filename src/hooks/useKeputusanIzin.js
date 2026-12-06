// Satu aturan untuk keputusan izin murid dan pegawai (`PUT .../perizinan-siswa|pegawai/:id`): satu PUT sekaligus,
// jeda sesudah 429, dan pesan yang menetap. Tidak pernah mengirim ulang sendiri.
import { useEffect, useRef, useState } from 'react';
import { bacaRetryAfterDetik, JEDA_ULANG_BAWAAN_DETIK } from '../utils/galatUnggah.js';
import { klasifikasiHasilTidakPasti, teksServerAman } from '../utils/hasilTidakPasti.js';

export const PESAN_IZIN_SIBUK = 'Data absensi izin ini sedang diproses permintaan lain. Coba lagi beberapa detik lagi.';
export const PESAN_IZIN_BELUM_PASTI = 'Hasil keputusan belum dapat dipastikan. Periksa status izin pada daftar sebelum mengirim lagi.';
export const PESAN_IZIN_GAGAL = 'Terjadi kesalahan saat memperbarui data perizinan';

/**
 * - `sibuk` (429): tidak ada yang tertulis; permintaan yang sama aman diulang sesudah `jedaDetik`.
 * - `belum_pasti` (tanpa jawaban, semua 5xx): keputusan dapat saja sudah tersimpan. Aturannya sama dengan
 *   `klasifikasiHasilTidakPasti`; kedua controller izin menjalankan `findOne` sesudah commit, sehingga 500 pun
 *   dapat tiba sesudah keputusan, efek absensi, dan notifikasi tersimpan.
 * - `ditolak` (selain itu): pesan server atau kalimat umum.
 */
export function analisisGalatKeputusan(galat) {
  const respons = galat?.response;
  if (respons?.status === 429) {
    return {
      jenis: 'sibuk',
      teks: teksServerAman(respons.data?.msg) ?? PESAN_IZIN_SIBUK,
      jedaDetik: bacaRetryAfterDetik(respons.headers) ?? JEDA_ULANG_BAWAAN_DETIK,
    };
  }
  if (klasifikasiHasilTidakPasti(galat).hasilTidakPasti) return { jenis: 'belum_pasti', teks: PESAN_IZIN_BELUM_PASTI };
  if (!respons) return { jenis: 'ditolak', teks: PESAN_IZIN_GAGAL };
  const { data } = respons;
  const rincian = Array.isArray(data?.errors) ? data.errors.join(', ') : '';
  return { jenis: 'ditolak', teks: rincian || (teksServerAman(data?.msg) ?? PESAN_IZIN_GAGAL) };
}

export default function useKeputusanIzin() {
  const [pesan, setPesan] = useState(null);
  const [dijeda, setDijeda] = useState(false);
  // Kunci lewat ref supaya klik atau Enter kedua sebelum render ulang sudah tertahan.
  const memprosesRef = useRef(false);
  const timerRef = useRef(null);
  const terpasangRef = useRef(true);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  /** `false` bila kiriman lain masih berjalan atau jeda belum habis. */
  const mulai = () => {
    if (memprosesRef.current || timerRef.current !== null) return false;
    memprosesRef.current = true;
    setPesan(null);
    return true;
  };

  const selesai = () => { memprosesRef.current = false; };

  /** Menampilkan pesan menetap untuk hasil `analisisGalatKeputusan`; 429 sekaligus memulai jeda. */
  const catat = (hasil) => {
    if (!terpasangRef.current) return;
    setPesan(hasil);
    if (hasil.jenis !== 'sibuk') return;
    setDijeda(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setDijeda(false);
    }, hasil.jedaDetik * 1000);
  };

  return {
    pesan,
    dijeda,
    mulai,
    selesai,
    catat,
    tutup: () => setPesan(null),
    terpasang: () => terpasangRef.current,
  };
}
