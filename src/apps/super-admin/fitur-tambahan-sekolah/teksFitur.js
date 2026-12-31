// Teks layar Fitur Tambahan Sekolah. Server mengirim kunci fitur (`presensi_pegawai`) dan, untuk nonaktifkan dua tahap,
// kalimat teknis ("Kirim ulang permintaan ini dengan confirm:true untuk melanjutkan."). Bagi super admin keduanya tidak
// relevan: nama fitur ditulis manusiawi dan kalimat tahap kedua dibuang.

import { formatRupiah } from '../../admin-kantin/kantin.js';

export const KUNCI_PRESENSI_PEGAWAI = 'presensi_pegawai';
export const KUNCI_FITUR_KANTIN = 'kantin';

// Katalog label belum ada di response backend: ini humanisasi tampilan (underscore menjadi spasi, huruf awal kapital),
// bukan nama resmi fitur. Dipakai daftar fitur, alasan sakelar terkunci, dan semua kalimat di bawah ini.
export const namaFitur = (kunci = '') => String(kunci)
  .toLowerCase()
  .split('_')
  .map((kata) => (kata ? kata.charAt(0).toUpperCase() + kata.slice(1) : kata))
  .join(' ');

const POLA_KALIMAT_KONFIRMASI = /\bconfirm\b/i;

const lolosRegex = (teks) => teks.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Kunci fitur bergaris bawah yang dikenal (kunci di data fitur halaman, `dependencies`, dan fitur yang sedang diubah)
 * dalam kalimat server menjadi nama fitur. Token lain, seperti nama sekolah, email, jalur, atau kode galat, tidak diubah.
 * Kunci satu kata (`kantin`) sudah terbaca wajar dan tidak diubah. Tanpa lookbehind (Safari lama).
 */
export function bahasaFitur(teks, kunciDikenal = []) {
  if (typeof teks !== 'string') return teks;
  const kunci = [...new Set([...kunciDikenal].filter((k) => typeof k === 'string' && k.includes('_')))]
    .sort((a, b) => b.length - a.length);
  if (kunci.length === 0) return teks;
  // Tidak menempel pada huruf, angka, @, / atau titik di depan, dan tidak diikuti huruf, angka, @ atau /.
  const pola = new RegExp(`(^|[^\\w@/.-])(${kunci.map(lolosRegex).join('|')})(?![\\w@/-])`, 'g');
  return teks.replace(pola, (_semua, awal, kunciCocok) => `${awal}${namaFitur(kunciCocok)}`);
}

/** Membelah kalimat sesudah . ! atau ? tanpa lookbehind; tanda baca tetap pada kalimatnya. */
const pecahKalimat = (teks) => {
  const bagian = teks.split(/([.!?])\s+/);
  const kalimat = [];
  for (let i = 0; i < bagian.length; i += 2) kalimat.push(bagian[i] + (bagian[i + 1] ?? ''));
  return kalimat;
};

/** Membuang kalimat yang menyuruh mengirim ulang dengan `confirm:true` (urusan tombol, bukan pembaca). */
const tanpaKalimatKonfirmasi = (teks) => pecahKalimat(teks)
  .filter((kalimat) => !POLA_KALIMAT_KONFIRMASI.test(kalimat))
  .join(' ')
  .trim();

const AKIBAT_NONAKTIF = Object.freeze({
  // Dikonfirmasi backend dari kode rilis. Tidak ditambah klaim lain (data yang dibuat saat fitur mati, tampilan tertentu).
  [KUNCI_PRESENSI_PEGAWAI]: 'Selama fitur nonaktif, presensi pegawai tidak dapat dipakai dan angkanya tidak ditampilkan. '
    + 'Catatan presensi dan koreksi yang sudah ada tidak dihapus dan akan tampil kembali saat fitur diaktifkan.',
});

export const KALIMAT_TETAP_BERJALAN_KANTIN = 'Pengembalian saldo, pencairan, dan riwayat tetap berjalan sesudah Kantin dimatikan.';

/**
 * Isi dialog konfirmasi nonaktifkan fitur.
 * - Presensi pegawai: kalimat web sendiri; jumlah jurusan dan Kepala Jurusan tidak berkaitan dengan fitur ini, jadi tidak tampil.
 * - Kantin: kalimat server; angka dampaknya sendiri (`rincianDampakKantin`), bukan jumlah jurusan. `catatan` (apa yang tetap
 *   berjalan) hanya ada bila server tidak mengirim kalimat, supaya tidak berulang.
 * - Fitur lain: kalimat server (kunci menjadi nama fitur, kalimat `confirm:true` dibuang) dan jumlah jurusan seperti semula.
 */
export function isiKonfirmasiNonaktif(fiturKey, pesanServer, kunciDikenal = []) {
  const akibat = AKIBAT_NONAKTIF[fiturKey];
  const nama = namaFitur(fiturKey);
  if (akibat) return { pesan: akibat, tampilkanJurusan: false };
  const bersih = typeof pesanServer === 'string' ? tanpaKalimatKonfirmasi(bahasaFitur(pesanServer, [fiturKey, ...kunciDikenal])) : '';
  const kantin = fiturKey === KUNCI_FITUR_KANTIN;
  return {
    pesan: bersih || `Fitur ${nama} akan dinonaktifkan.`,
    tampilkanJurusan: !kantin,
    ...(kantin && !bersih && { catatan: KALIMAT_TETAP_BERJALAN_KANTIN }),
  };
}

const BARIS_DAMPAK_KANTIN = Object.freeze([
  { kunci: 'jumlah_dompet_bersaldo', label: 'Dompet murid yang masih bersaldo' },
  { kunci: 'total_saldo_murid', label: 'Total saldo murid', format: formatRupiah },
  { kunci: 'jumlah_pencairan_belum_selesai', label: 'Pencairan belum selesai' },
  { kunci: 'jumlah_pengembalian_belum_selesai', label: 'Pengembalian saldo belum selesai' },
  { kunci: 'jumlah_tagihan_belum_dibayar', label: 'Tagihan isi saldo belum dibayar' },
  { kunci: 'jumlah_tagihan_perlu_refund', label: 'Tagihan isi saldo perlu refund' },
]);

/** Dompet yang dibekukan ikut dihitung server di pratinjau, tetapi tidak dikirim di daftar pengembalian saldo tunai. */
export const KALIMAT_DOMPET_DIBEKUKAN = 'Angka dompet dan total saldo termasuk dompet yang dibekukan, yang tidak muncul di daftar pengembalian saldo tunai.';

/** Bilangan bulat tak negatif dari server (angka atau deretan digit); selain itu null, supaya tidak pernah tampil sebagai 0. */
const bilanganServer = (nilai) => {
  const angka = typeof nilai === 'string' && /^\d+$/.test(nilai) ? Number(nilai) : nilai;
  return Number.isSafeInteger(angka) && angka >= 0 ? angka : null;
};

/** Enam angka pratinjau mematikan kantin; bidang yang tidak ada atau tidak terbaca tampil "tidak diketahui". */
export const rincianDampakKantin = (jawaban) => BARIS_DAMPAK_KANTIN.map(({ kunci, label, format }) => {
  const angka = bilanganServer(jawaban?.[kunci]);
  let nilai = 'tidak diketahui';
  if (angka !== null) nilai = format ? format(angka) : angka.toLocaleString('id-ID');
  return { kunci, label, nilai };
});

const KALIMAT_SEKOLAH_MANDIRI = 'Sekolah ini berjenis LAD mandiri, sehingga fiturnya tetap dan tidak dapat diubah dari menu ini.';

/** Kalimat untuk galat 409 `SEKOLAH_MANDIRI` (kalimat server bila ada); null untuk galat lain. */
export const pesanSekolahMandiri = (galat) => {
  const badan = galat?.response?.data;
  if (badan?.kode !== 'SEKOLAH_MANDIRI') return null;
  return typeof badan.msg === 'string' && badan.msg.trim() ? badan.msg : KALIMAT_SEKOLAH_MANDIRI;
};

/** Pesan sukses atau galat dari server untuk alert: kunci internal menjadi nama fitur; `cadangan` bila server tidak mengirim teks. */
export const pesanFiturServer = (teks, cadangan, kunciDikenal = []) => (
  typeof teks === 'string' && teks.trim() ? bahasaFitur(teks, kunciDikenal) : cadangan
);

/** Kunci fitur yang dikenal layar: fitur di daftar halaman, dependensinya, dan fitur yang sedang diubah. */
export const kunciFiturDikenal = (fiturList, ...tambahan) => [
  ...(Array.isArray(fiturList) ? fiturList.flatMap((f) => [f?.fitur_key, ...(Array.isArray(f?.dependencies) ? f.dependencies : [])]) : []),
  ...tambahan.flat(),
].filter((k) => typeof k === 'string');

/** Nama fitur untuk daftar "Perlu aktif dulu" dan "Nonaktifkan dulu" pada galat 409. */
export const daftarNamaFitur = (kunci) => (Array.isArray(kunci) ? kunci.map(namaFitur).join(', ') : '');
