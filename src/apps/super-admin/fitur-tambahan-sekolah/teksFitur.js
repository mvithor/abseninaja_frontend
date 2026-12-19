// Teks layar Fitur Tambahan Sekolah. Server mengirim kunci fitur (`presensi_pegawai`) dan, untuk nonaktifkan dua tahap,
// kalimat teknis ("Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan."). Bagi super admin keduanya tidak
// relevan: nama fitur ditulis manusiawi dan kalimat tahap kedua dibuang.

export const KUNCI_PRESENSI_PEGAWAI = 'presensi_pegawai';

// Katalog label belum ada di response backend: ini humanisasi tampilan (underscore menjadi spasi, huruf awal kapital),
// bukan nama resmi fitur. Dipakai daftar fitur, alasan sakelar terkunci, dan semua kalimat di bawah ini.
export const namaFitur = (kunci = '') => String(kunci)
  .toLowerCase()
  .split('_')
  .map((kata) => (kata ? kata.charAt(0).toUpperCase() + kata.slice(1) : kata))
  .join(' ');

// Kunci bergaris bawah (`presensi_pegawai`) yang terselip dalam kalimat server. Kunci satu kata (`kantin`) sudah terbaca wajar.
const POLA_KUNCI = /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g;
const POLA_KALIMAT_KONFIRMASI = /\bconfirm\b/i;

/** Kunci fitur dalam kalimat server menjadi nama fitur. Kalimat lain diteruskan apa adanya. */
export const bahasaFitur = (teks) => (typeof teks === 'string' ? teks.replace(POLA_KUNCI, namaFitur) : teks);

/** Membuang kalimat yang menyuruh mengirim ulang dengan `confirm:true` (urusan tombol, bukan pembaca). */
const tanpaKalimatKonfirmasi = (teks) => teks
  .split(/(?<=[.!?])\s+/)
  .filter((kalimat) => !POLA_KALIMAT_KONFIRMASI.test(kalimat))
  .join(' ')
  .trim();

const AKIBAT_NONAKTIF = Object.freeze({
  [KUNCI_PRESENSI_PEGAWAI]: 'Presensi pegawai tidak dapat dipakai di sekolah ini selama fitur Presensi Pegawai nonaktif.',
});

/**
 * Isi dialog konfirmasi nonaktifkan fitur.
 * - Presensi pegawai: kalimat web sendiri; jumlah jurusan dan Kepala Jurusan tidak berkaitan dengan fitur ini, jadi tidak tampil.
 * - Fitur lain: kalimat server (kunci menjadi nama fitur, kalimat `confirm:true` dibuang) dan jumlah jurusan seperti semula.
 */
export function isiKonfirmasiNonaktif(fiturKey, pesanServer) {
  const akibat = AKIBAT_NONAKTIF[fiturKey];
  const nama = namaFitur(fiturKey);
  if (akibat) return { pesan: akibat, tampilkanJurusan: false };
  const bersih = typeof pesanServer === 'string' ? tanpaKalimatKonfirmasi(bahasaFitur(pesanServer)) : '';
  return { pesan: bersih || `Fitur ${nama} akan dinonaktifkan.`, tampilkanJurusan: true };
}

/** Pesan sukses atau galat dari server untuk alert: kunci internal menjadi nama fitur; `cadangan` bila server tidak mengirim teks. */
export const pesanFiturServer = (teks, cadangan) => (typeof teks === 'string' && teks.trim() ? bahasaFitur(teks) : cadangan);

/** Nama fitur untuk daftar "Perlu aktif dulu" dan "Nonaktifkan dulu" pada galat 409. */
export const daftarNamaFitur = (kunci) => (Array.isArray(kunci) ? kunci.map(namaFitur).join(', ') : '');
