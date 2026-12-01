// Aturan isian ubah pendaftaran: apa yang dianggap berubah dan apa yang dikirim.

export const TEKS_BENTUK_KOSONG = 'Belum diisi';

/**
 * Nilai tampil dan badan kiriman. `pilihan` hanya memuat bidang yang disentuh (null = belum disentuh), sehingga bidang
 * lain mengikuti nilai server dan tidak pernah ikut terkirim.
 */
export function susunIsian(tersimpan, pilihan) {
  const statusLama = tersimpan.status_id ?? '';
  const bentukLama = tersimpan.bentuk_pendidikan_kode || '';
  const status = pilihan.status_id ?? statusLama;
  const bentuk = pilihan.bentuk ?? bentukLama;
  const badan = {
    ...(status !== '' && Number(status) !== Number(statusLama) ? { status_id: Number(status) } : {}),
    // Server tidak pernah mengosongkan bentuk, jadi teks kosong tidak dikirim.
    ...(bentuk !== '' && bentuk !== bentukLama ? { bentuk_pendidikan_kode: bentuk } : {}),
  };
  return { status, bentuk, bentukLama, badan };
}

/** "Nama (kode)" untuk satu bentuk; nama diambil dari pilihan server atau relasi pada baris sekolah. */
export function labelBentuk(kode, daftar, tersimpan) {
  if (!kode) return TEKS_BENTUK_KOSONG;
  const nama = daftar.find((b) => b.kode === kode)?.nama
    ?? (tersimpan.bentuk_pendidikan_kode === kode ? tersimpan.BentukPendidikan?.nama : null);
  return nama ? `${nama} (${kode})` : kode;
}
