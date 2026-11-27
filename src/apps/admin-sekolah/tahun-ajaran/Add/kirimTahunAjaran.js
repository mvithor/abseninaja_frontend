/**
 * Keputusan murni pengiriman form tambah tahun ajaran (tanpa React/MUI/axios, diuji dengan `node --test`).
 */

export const PESAN_TAHUN_AJARAN_HASIL_TIDAK_PASTI = (
  'Hasil penyimpanan tahun ajaran belum dapat dipastikan karena koneksi terputus atau sistem tidak menjawab. '
  + 'Periksa daftar tahun ajaran sebelum menyimpan lagi.'
);

export const PESAN_BAWAAN_TAMBAH_TAHUN_AJARAN = 'Terjadi kesalahan saat menambahkan data tahun ajaran';

/**
 * Mutasi langsung dicoba walau luring: tanpa ini TanStack menjeda mutasi tanpa pesan lalu mengirimnya sendiri
 * saat daring kembali.
 */
export const OPSI_MUTASI_TAHUN_AJARAN = Object.freeze({ networkMode: 'always' });

/**
 * Isian dan tombol Simpan terkunci selama permintaan berjalan, sesudah berhasil (sampai pindah halaman),
 * dan sejak klik pertama sebelum render berikutnya (`kunciKirim`), agar tidak terkirim dua kali.
 */
export function tahunAjaranTerkunci({ sedangMengirim = false, sudahBerhasil = false, kunciKirim = false } = {}) {
  return Boolean(sedangMengirim || sudahBerhasil || kunciKirim);
}

const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);
const objekBiasa = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

/**
 * Pesan galat simpan tahun ajaran: tanpa respons atau 5xx tanpa badan JSON = hasil belum pasti (server mungkin
 * sudah menyimpan); 5xx dengan badan JSON = pesan bawaan (bukan "Internal Server Error"); selain itu `errors[]`
 * (teks atau objek `msg`/`message`), lalu `msg`, `message`, pesan bawaan. Pesan teknis berisi kata server diganti.
 */
export function pesanGalatTahunAjaran(galat, { pesanBawaan = PESAN_BAWAAN_TAMBAH_TAHUN_AJARAN } = {}) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = objekBiasa(respons?.data) ? respons.data : null;
  if ((objekBiasa(galat) && !respons) || (status !== null && status >= 500 && !data)) {
    return { tidakPasti: true, pesan: PESAN_TAHUN_AJARAN_HASIL_TIDAK_PASTI };
  }
  if (status !== null && status >= 500) return { tidakPasti: false, pesan: pesanBawaan };
  const daftar = Array.isArray(data?.errors)
    ? data.errors.map((e) => teks(e) ?? (objekBiasa(e) ? teks(e.msg) ?? teks(e.message) : null)).filter(Boolean)
    : [];
  const pesan = (daftar.length > 0 ? daftar.join(', ') : null)
    ?? teks(data?.msg)
    ?? teks(data?.message)
    ?? pesanBawaan;
  return { tidakPasti: false, pesan: /server/i.test(pesan) ? pesanBawaan : pesan };
}

export const PESAN_MUAT_TAHUN_AJARAN = 'Data tahun ajaran belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.';
export const PESAN_MUAT_TAHUN_AJARAN_JARINGAN = (
  'Data tahun ajaran belum dapat dimuat karena koneksi bermasalah. Periksa koneksi lalu muat ulang halaman.'
);

/**
 * Pesan galat MEMUAT detail tahun ajaran (hanya membaca, jadi tidak ada "hasil belum pasti"). Teks teknis
 * (`error.message`, "Internal Server Error", "Endpoint not found") tidak pernah tampil: hanya `msg` lalu `message`
 * dari jawaban bukan 5xx.
 */
export function pesanGalatMuatTahunAjaran(galat) {
  const respons = galat?.response;
  if (!respons) return PESAN_MUAT_TAHUN_AJARAN_JARINGAN;
  if (typeof respons.status === 'number' && respons.status >= 500) return PESAN_MUAT_TAHUN_AJARAN;
  const pesan = teks(respons.data?.msg) ?? teks(respons.data?.message);
  return pesan && !/server/i.test(pesan) ? pesan : PESAN_MUAT_TAHUN_AJARAN;
}

/** Sesudah tambah berhasil kembali ke daftar tahun ajaran sesudah jeda (timer dibersihkan bila layar ditinggalkan). */
export function navigasiSesudahTambahTahunAjaran(berhasil) {
  return berhasil ? { alamat: '/dashboard/admin-sekolah/tahun-ajaran', tundaMs: 3000 } : null;
}
