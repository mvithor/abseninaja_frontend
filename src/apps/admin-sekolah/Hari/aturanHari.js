// Aturan murni menu Hari: pola mingguan dan baris lama bertanggal khusus. Tanpa React dan axios.
// Tanggal khusus baru hanya lewat Agenda Akademik (operasional.MD backend bagian 52).

export const KATEGORI_HARI = Object.freeze(['KBM', 'Ekstrakurikuler', 'Libur', 'Pulang Cepat']);
export const TIPE_HARI_POLA = Object.freeze(['Reguler', 'Akhir Pekan']);
/** 'Libur Khusus' selalu bertanggal, jadi hanya berlaku untuk baris lama. */
export const TIPE_HARI_LAMA = Object.freeze([...TIPE_HARI_POLA, 'Libur Khusus']);

export const adalahBarisLama = (hari) => Boolean(hari?.tanggal_khusus);

const DUA_BELAS_JAM = 12 * 60 * 60 * 1000;

/**
 * Tanggal kalender 'YYYY-MM-DD' dari `tanggal_khusus`, sama dengan cara server membacanya: tanggal UTC sesudah digeser
 * maju 12 jam (mencakup tengah malam UTC, WIB, WITA, dan WIT). Tidak bergantung zona peramban. null bila tak terbaca.
 */
export function tanggalLamaKeYMD(nilai) {
  if (!nilai) return null;
  const ms = new Date(nilai).getTime();
  return Number.isFinite(ms) ? new Date(ms + DUA_BELAS_JAM).toISOString().slice(0, 10) : null;
}

/** Pola mingguan (urutan server dipertahankan) dan baris lama (menurut tanggal). */
export function pisahkanHari(daftar) {
  const pola = [];
  const lama = [];
  for (const hari of daftar) (adalahBarisLama(hari) ? lama : pola).push(hari);
  lama.sort((a, b) => String(tanggalLamaKeYMD(a.tanggal_khusus)).localeCompare(String(tanggalLamaKeYMD(b.tanggal_khusus))));
  return { pola, lama };
}

/** Isian formulir Ubah dari jawaban GET. `tanggal_khusus` disimpan persis seperti dikirim server. */
export function isianUbahHari(data) {
  const tipeTidakBerlaku = data.tipe_hari === 'Libur Khusus' && !adalahBarisLama(data);
  return {
    nama_hari: data.nama_hari || '',
    kategori_hari: data.kategori_hari || '',
    tipe_hari: tipeTidakBerlaku ? '' : data.tipe_hari || '',
    deskripsi_hari: data.deskripsi_hari || '',
    is_aktif: data.is_aktif ?? '',
    tanggal_khusus: data.tanggal_khusus || null,
  };
}

/** Badan POST: hanya pola mingguan, tidak pernah `tanggal_khusus`. */
export function badanTambahHari(isian) {
  return {
    nama_hari: isian.nama_hari,
    kategori_hari: isian.kategori_hari,
    tipe_hari: isian.tipe_hari,
    deskripsi_hari: isian.deskripsi_hari,
    is_aktif: String(isian.is_aktif) === 'true',
  };
}

/**
 * Badan PUT. Baris lama mengirim ulang nilai tersimpan apa adanya: server versi lama mengosongkan tanggal yang tidak
 * dikirim, dan server baru menolak tanggal yang berbeda. Pola mingguan tidak mengirim bidang itu.
 */
export function badanUbahHari(isian) {
  return {
    ...badanTambahHari(isian),
    ...(adalahBarisLama(isian) ? { tanggal_khusus: isian.tanggal_khusus } : {}),
  };
}
