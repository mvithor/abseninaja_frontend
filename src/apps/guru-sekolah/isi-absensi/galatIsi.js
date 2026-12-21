// Galat rute bagian 71 menjadi satu bentuk untuk layar. Pesan penolakan server ditampilkan apa adanya (kata "siswa"
// disamakan menjadi "murid"); layar tidak menghitung ulang aturan.
import { adalahEndpointBelumAda, teksServerAman } from '../../../utils/hasilTidakPasti.js';

const DETIK_BAWAAN = 5;
const PESAN = {
  jaringan: 'Koneksi terputus atau server tidak menjawab. Isian masih ada di layar; periksa koneksi lalu coba lagi.',
  server: 'Server sedang bermasalah. Isian masih ada di layar; coba lagi sebentar.',
  akses: 'Akun ini tidak memiliki akses ke fitur ini.',
  roster: 'Daftar murid berubah. Periksa pilihan, lalu simpan lagi.',
  blokLama: 'Tujuan pembelajaran dan kegiatan jurnal lama ini tidak dapat diubah, jadi pilihannya dikembalikan ke yang tersimpan. Belum ada yang disimpan.',
  blokBerubah: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; periksa jamnya lalu simpan lagi.',
  umum: 'Permintaan ditolak server.',
  luarSemester: 'Jadwal ini tidak berada di semester aktif, jadi isian tidak dapat disimpan. Isian masih ada di layar.',
};

// Susunan jam blok berubah karena sebagian jam digantikan. Isi pesan harus sesuai kenyataan: `tersimpan` = pada putaran
// kirim itu server sudah menerima sebagian jam (kirim per jam), jadi "Tidak ada yang disimpan" tidak boleh ditulis.
const AWAL_BLOK = 'Susunan jam blok ini berubah karena sebagian jam digantikan.';
const hasilSimpan = (tersimpan) => (tersimpan ? 'Jam yang sudah diterima server tersimpan.' : 'Tidak ada yang disimpan.');
const BAGIAN = { absensi: 'Pilihan', jurnal: 'Isian' };

/** Sesudah jadwal dimuat ulang sesinya hanya dapat dilihat, jadi pesannya tidak mengajak menyimpan lagi. */
export const pesanBlokDigantikan = (bagian, tersimpan = false) => {
  const sisa = bagian === 'jurnal'
    ? 'Isian yang sudah diketik tetap tampil, tetapi tidak dapat dikirim karena sesi ini kini hanya dapat dilihat.'
    : 'Pilihan yang belum tersimpan dibuang karena sesi ini kini hanya dapat dilihat.';
  return `${AWAL_BLOK} ${hasilSimpan(tersimpan)} ${sisa}`;
};

/**
 * Sesudah jadwal dimuat ulang masih ada jam sah. Isian yang belum tersimpan dibuang. `formulir` false: tidak ada lagi jam
 * sah yang dapat diisi (semua sudah terisi), jadi pesan tidak menjanjikan formulir.
 */
export const pesanBlokSebagian = (bagian, { tersimpan = false, formulir = true } = {}) => {
  const sisa = formulir
    ? `${BAGIAN[bagian]} yang belum tersimpan dibuang; formulir kini hanya untuk jam yang masih dapat diisi.`
    : `${bagian === 'jurnal' ? 'Jurnal' : 'Absensi'} semua jam yang dapat diisi sudah terisi; jam yang digantikan hanya dapat dilihat.`;
  return `${AWAL_BLOK} ${hasilSimpan(tersimpan)} ${sisa}`;
};

// 409 BLOK_BERUBAH sesudah sebagian jam diterima server (kirim per jam): awalan pesan sudah menyebut jam yang tersimpan,
// jadi pesan ini tidak boleh menyatakan bahwa tidak ada yang disimpan.
export const PESAN_BLOK_BERUBAH_TERSIMPAN = 'Susunan jam blok ini berubah sejak jadwal dimuat. Periksa jamnya lalu simpan lagi.';

export const PESAN_BLOK_DIGANTIKAN = { absensi: pesanBlokDigantikan('absensi'), jurnal: pesanBlokDigantikan('jurnal') };
export const PESAN_BLOK_SEBAGIAN = { absensi: pesanBlokSebagian('absensi'), jurnal: pesanBlokSebagian('jurnal') };

// Penulisan pada jadwal semester lain memakai awalan pesan yang sama dengan jadwal yang hilang; pembacaannya tetap boleh.
// Teks dipakai bila server belum mengirim kodenya.
const diLuarSemester = (data) => data?.kode === 'JADWAL_BUKAN_SEMESTER_AKTIF'
  || /jadwal pelajaran tidak ditemukan pada semester aktif/i.test(data?.message ?? '');

/**
 * Rute absensi menjawab 404 bila jadwal itu bukan lagi milik akun ini (penugasan dicabut); rute yang belum tersedia
 * menjawab 404 tanpa pesan ini. Hanya untuk rute absensi: pilihan jurnal memakai pesan yang sama untuk bukan pembuat.
 */
export const jadwalHilang = (galat) => galat?.response?.status === 404 && !adalahEndpointBelumAda(galat)
  && /jadwal pelajaran tidak ditemukan/i.test(galat.response.data?.message ?? '')
  && !diLuarSemester(galat.response.data);

export const absensiTanpaAkses = (galat) => Boolean(galat) && (jadwalHilang(galat) || uraiGalat(galat).jenis === 'akses');

/**
 * 404 yang bisa berarti data dihapus ATAU penugasan dicabut (PUT absensi, detail dan ubah jurnal): layar memastikan hak
 * kelas lewat roster dulu. Bukan untuk pilihan jurnal, yang menjawab 404 juga bagi bukan pembuat.
 */
export const raguAkses = (galat) => galat?.response?.status === 404 && !adalahEndpointBelumAda(galat)
  && galat.response.data?.kode !== 'TP_TIDAK_DITEMUKAN';

export function uraiGalat(galat) {
  const respons = galat?.response;
  if (!respons) return { jenis: 'jaringan', pesan: PESAN.jaringan };
  const { status } = respons;
  const data = respons.data && typeof respons.data === 'object' ? respons.data : {};
  const kode = data.kode ?? null;
  const dariServer = teksServerAman(data.message ?? data.msg)?.replace(/\bsiswa\b/gi, 'murid');
  const hasil = (jenis, pesan = dariServer ?? PESAN.umum, lain = {}) => ({ jenis, kode, pesan, ...lain });

  if (status >= 500) return hasil('server', PESAN.server);
  if (status === 429) {
    const detik = Number(respons.headers?.['retry-after']);
    return hasil('sibuk', dariServer ?? 'Server sedang sibuk. Belum ada yang tersimpan.', { detik: detik > 0 ? Math.min(detik, 60) : DETIK_BAWAAN });
  }
  if (status === 409) {
    // Daftar sudah dimuat ulang oleh layar, jadi ajakan server untuk memuat ulang tidak ditampilkan.
    const tanpaAjakan = dariServer?.replace(/\s*Muat ulang daftar\.$/i, '');
    if (kode === 'SESI_DIGANTIKAN') return hasil('digantikan');
    if (kode === 'ABSENSI_SUDAH_BERBEDA') return hasil('berbeda', tanpaAjakan, { konflik: data.konflik ?? [] });
    if (kode === 'ABSENSI_BERBEDA') return hasil('usang', tanpaAjakan ?? 'Nilai tersimpan sudah berubah. Tidak ada yang disimpan.');
    if (kode === 'SISWA_TIDAK_AKTIF') return hasil('roster_berubah', PESAN.roster);
    if (kode === 'BLOK_LAMA_AMBIGU') return hasil('ditolak', PESAN.blokLama);
    if (kode === 'BLOK_BERUBAH' && Array.isArray(data.jadwal_ids)) return hasil('blok_berubah', PESAN.blokBerubah, { jadwalIds: data.jadwal_ids });
    if (kode === 'JURNAL_BERBEDA') return hasil('jurnal_usang');
    if (!kode && /jurnal .*sudah diisi/i.test(dariServer ?? '')) return hasil('jurnal_ada');
    return hasil('ditolak');
  }
  if (status === 404) {
    if (adalahEndpointBelumAda(galat)) return hasil('belum_ada', 'Pengisian absensi dilakukan lewat aplikasi ponsel.');
    if (diLuarSemester(data)) return hasil('ditolak', PESAN.luarSemester);
    return hasil(kode === 'TP_TIDAK_DITEMUKAN' ? 'pilihan' : 'ditolak');
  }
  if (status === 403) return kode === 'PILIHAN_BUKAN_PEMBUAT' ? hasil('bukan_pembuat') : hasil('akses', PESAN.akses);
  if (kode === 'PILIHAN_JURNAL_TIDAK_SAH') return hasil('pilihan');
  if (kode === 'STATUS_KEHADIRAN_TIDAK_VALID') return hasil('status');
  return hasil('ditolak');
}
