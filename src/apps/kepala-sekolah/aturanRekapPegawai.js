// Angka ringkasan rekap pegawai. Null bukan nol: bidang yang tidak dikirim server tetap null.
export const angkaRekap = (ringkasan, kunci) => (Number.isFinite(ringkasan?.[kunci]) ? ringkasan[kunci] : null);
export const susunHadirPegawai = (ringkasan) => {
  const hadir = angkaRekap(ringkasan, 'HADIR');
  const terlambat = angkaRekap(ringkasan, 'TERLAMBAT');
  const total = angkaRekap(ringkasan, 'total');
  const semua = hadir === null && terlambat === null ? null : (hadir ?? 0) + (terlambat ?? 0);
  return { hadir: semua, terlambat, total, persen: semua !== null && total > 0 ? Math.round((semua / total) * 1000) / 10 : null };
};

export const PESAN_KOSONG_SEBELUM_MULAI = 'Tidak ada catatan presensi untuk tanggal ini.';
export const PESAN_KOSONG_TANPA_PEGAWAI = 'Belum ada pegawai aktif untuk tanggal ini.';

/**
 * Kalimat "presensi baru dicatat mulai ..." (`keterangan`) tampil SEKALI. Tempatnya di bawah angka ringkasan, yang
 * menampilkannya bila angka hadirnya kosong ("-"); hanya bila ringkasan memakai angka, kalimat itu pindah ke daftar.
 */
export function tempatKeteranganRekap(keterangan, ringkasan) {
  if (!keterangan) return { ringkasan: null, daftar: null };
  return susunHadirPegawai(ringkasan).persen === null ? { ringkasan: keterangan, daftar: null } : { ringkasan: null, daftar: keterangan };
}

/** Isi keadaan kosong daftar tanpa pegawai: kalimat keterangan sudah tampil di ringkasan, jadi tidak diulang. */
export const pesanDaftarKosong = (daftarKeterangan, adaKeterangan) => (
  daftarKeterangan ?? (adaKeterangan ? PESAN_KOSONG_SEBELUM_MULAI : PESAN_KOSONG_TANPA_PEGAWAI)
);
