// Aturan murni menu dan halaman Kantin menurut sakelar `kantin` sekolah. Server tetap memutuskan akses: sakelar mati
// menolak penjualan dan isi saldo (403 FITUR_TIDAK_AKTIF), sedangkan pencairan dan riwayat tetap berjalan.
import { adaFiturAktif, fiturDinyatakanMati } from '../../utils/sekolahSesi.js';

export const FITUR_KANTIN = 'kantin';
export const PESAN_KANTIN_MATI = 'Kantin belum diaktifkan untuk sekolah ini.';
export const PENJELASAN_RIWAYAT_KANTIN = 'Pencairan dan riwayat transaksi tetap dapat dibuka.';

/**
 * 'mati': sesi menyatakan sakelar mati. 'aktif': kunci ada di larik fitur terakhir, termasuk larik tersimpan yang belum
 * dikonfirmasi konteks (menu sekolah aktif tidak hilang sesudah muat ulang atau saat konteks gagal). 'belum': tidak diketahui.
 */
export const sakelarKantin = (user) => {
  if (fiturDinyatakanMati(user, FITUR_KANTIN)) return 'mati';
  return adaFiturAktif(user?.fiturAktif, FITUR_KANTIN) ? 'aktif' : 'belum';
};

/**
 * Mode menu kantin akun pegawai: 'aktif' (semua), 'riwayat' (pencairan dan riwayat saja), 'mati' (tidak ada).
 * `adaRiwayat`: sekolah punya unit kantin (hanya ditanyakan untuk admin sekolah saat sakelar mati). Akun admin kantin
 * selalu tertaut unit, jadi portalnya paling sedikit 'riwayat'. Yang belum diketahui tidak menampilkan butir yang
 * mungkin harus ditarik lagi: butir hanya bertambah begitu jawabannya tiba.
 */
export const modeKantin = (user, adaRiwayat = false) => {
  const sakelar = sakelarKantin(user);
  if (sakelar === 'aktif') return 'aktif';
  if (user?.role === 'admin kantin') return 'riwayat';
  return sakelar === 'mati' && adaRiwayat ? 'riwayat' : 'mati';
};

/** Jawaban daftar unit kantin: sekolah pernah memakai kantin bila punya paling sedikit satu unit. */
export const adaUnitKantin = (data) => Number(data?.pagination?.total ?? data?.items?.length ?? 0) > 0;

/** Jawaban `profile/nama-anak` sudah tiba dan tidak satu pun anak sekolahnya menyalakan kantin. */
export const semuaAnakMati = (jawaban) => (
  Array.isArray(jawaban?.data) && jawaban.data.every((anak) => anak?.kantinAktif === false)
);

/**
 * Jawaban `pengembalian/anak` memuat semua anak lulus atau pindah. Yang perlu diurus hanya yang masih bersaldo atau
 * sudah pernah mengajukan pengembalian.
 */
export const adaPengembalian = (data) => (
  Array.isArray(data?.items)
  && data.items.some((anak) => Number(anak?.saldo) > 0 || Boolean(anak?.pengembalian_terakhir))
);

/** Portal wali: ada anak yang sekolahnya menyalakan kantin (jawaban `profile/nama-anak`). */
export const adaAnakBerkantin = (jawaban) => (
  Array.isArray(jawaban?.data) && jawaban.data.some((anak) => anak?.kantinAktif === true)
);
