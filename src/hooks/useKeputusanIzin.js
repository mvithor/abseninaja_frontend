// Satu aturan untuk keputusan izin murid dan pegawai (`PUT .../perizinan-siswa|pegawai/:id`): satu PUT sekaligus,
// jeda sesudah 429, dan pesan yang menetap. Tidak pernah mengirim ulang sendiri.
import { useCallback, useEffect, useRef, useState } from 'react';
import { bacaRetryAfterDetik, JEDA_ULANG_BAWAAN_DETIK } from '../utils/galatUnggah.js';
import { klasifikasiHasilTidakPasti, teksServerAman } from '../utils/hasilTidakPasti.js';
import { adalahTanpaSemesterAktif, PESAN_SEMESTER_KOSONG } from '../utils/semesterKosong.js';

export const PESAN_IZIN_SIBUK = 'Data absensi izin ini sedang diproses permintaan lain. Coba lagi beberapa detik lagi.';
export const PESAN_IZIN_BELUM_PASTI = 'Hasil keputusan belum dapat dipastikan. Periksa status izin pada daftar sebelum mengirim lagi.';
export const PESAN_IZIN_GAGAL = 'Terjadi kesalahan saat memperbarui data perizinan';
// Penolakan 400 yang kalimatnya ditulis di sini supaya menyebut apa yang perlu dilakukan.
export const PESAN_KODE_IZIN = Object.freeze({
  CATATAN_TERLALU_PANJANG: 'Catatan paling banyak 500 karakter. Pendekkan dulu sebelum menyimpan.',
  CATATAN_TIDAK_VALID: 'Catatan tidak dapat diterima server. Tulis ulang sebagai teks biasa lalu simpan lagi.',
});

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
  if (adalahTanpaSemesterAktif(galat)) return { jenis: 'ditolak', teks: PESAN_SEMESTER_KOSONG };
  const { data } = respons;
  if (Object.hasOwn(PESAN_KODE_IZIN, data?.kode ?? '')) return { jenis: 'ditolak', teks: PESAN_KODE_IZIN[data.kode] };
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
  // Sasaran (id izin) yang keputusannya sudah dijawab 200. Tetap terkunci sampai pemanggil melepasnya, supaya
  // klik sebelum daftar atau halaman berganti tidak membalik keputusan dan mengirim notifikasi kedua.
  const tersimpanRef = useRef(new Set());
  const [, setVersiTersimpan] = useState(0);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  /** `false` bila kiriman lain masih berjalan, jeda belum habis, atau keputusan untuk `sasaran` sudah tersimpan. */
  const mulai = (sasaran) => {
    if (memprosesRef.current || timerRef.current !== null || tersimpanRef.current.has(sasaran)) return false;
    memprosesRef.current = true;
    setPesan(null);
    return true;
  };

  const selesai = () => { memprosesRef.current = false; };

  /** Dipanggil pada jawaban 200: `sasaran` terkunci sampai `lepasSelain` tidak lagi menemukannya. */
  const berhasil = (sasaran) => {
    tersimpanRef.current.add(sasaran);
    if (terpasangRef.current) setVersiTersimpan((v) => v + 1);
  };

  /** Melepas kunci sasaran yang tidak ada di `masih` (mis. izin yang sudah keluar dari daftar Menunggu). */
  const lepasSelain = useCallback((masih) => {
    let berubah = false;
    tersimpanRef.current.forEach((sasaran) => {
      if (!masih.has(sasaran)) {
        tersimpanRef.current.delete(sasaran);
        berubah = true;
      }
    });
    if (berubah && terpasangRef.current) setVersiTersimpan((v) => v + 1);
  }, []);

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
    berhasil,
    tersimpan: (sasaran) => tersimpanRef.current.has(sasaran),
    lepasSelain,
    catat,
    tutup: () => setPesan(null),
    terpasang: () => terpasangRef.current,
  };
}
